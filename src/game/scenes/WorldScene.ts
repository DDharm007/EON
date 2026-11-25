import Phaser from 'phaser';
import { SimulationEngine } from '../../simulation/core/SimulationEngine';
import {
  AgentState,
  SimulationSnapshot,
  WildlifeState,
  WorldObjectSnapshot,
} from '../../simulation/types';
import { TILE_SIZE, WORLD_HEIGHT_PX, WORLD_WIDTH_PX } from '../../simulation/world/WorldMap';
import { CameraController } from '../camera/CameraController';
import { CharacterRenderer } from '../entities/CharacterRenderer';
import { WildlifeRenderer } from '../entities/WildlifeRenderer';

export interface WorldBridge {
  engine: SimulationEngine;
  onSnapshot: (snapshot: SimulationSnapshot) => void;
  onFollowChange: (agentId: string | null) => void;
  registerCameraControls: (controls: {
    focusCave: () => void;
    resetCamera: () => void;
    followAgent: (agentId: string | null) => void;
  }) => void;
}

export class WorldScene extends Phaser.Scene {
  private bridge!: WorldBridge;
  private cameraController!: CameraController;
  private characterRenderers = new Map<string, CharacterRenderer>();
  private wildlifeRenderers = new Map<string, WildlifeRenderer>();
  private objectSprites = new Map<string, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
  private objectKinds = new Map<string, string>();
  private nightTint!: Phaser.GameObjects.Rectangle;
  private snapshotTimer = 0;
  private elapsedVisualTime = 0;

  constructor() {
    super({ key: 'WorldScene' });
  }

  create(): void {
    this.bridge = this.registry.get('worldBridge') as WorldBridge;
    const { engine } = this.bridge;

    this.renderTerrain();
    this.renderRiverRipples();
    this.renderFootprints();
    this.syncWorldObjects(engine.getObjects());
    this.syncCharacters(engine.getAgents());
    this.syncWildlife(engine.wildlife.getAnimals());
    this.createAtmosphereLayers();

    this.cameraController = new CameraController(this, (followId) => {
      this.bridge.onFollowChange(followId);
    });

    this.bridge.registerCameraControls({
      focusCave: () => this.cameraController.focusCave(),
      resetCamera: () => this.cameraController.resetCamera(),
      followAgent: (id) => this.cameraController.setFollowAgent(id),
    });

    this.bridge.onSnapshot(engine.getSnapshot());
  }

  private renderTerrain(): void {
    const bg = this.add.image(0, 0, 'world_terrain_bg');
    bg.setOrigin(0, 0);
    bg.setDepth(0);
  }

  private renderRiverRipples(): void {
    const { map } = this.bridge.engine;
    for (let y = 28; y < map.height - 1; y += 3) {
      for (let x = 1; x < 42; x += 5) {
        if (map.getTile(x, y) === 'WATER' && map.getTile(x + 1, y) === 'WATER') {
          const ripple = this.add.sprite(
            x * TILE_SIZE + 8,
            y * TILE_SIZE + 8,
            'fx_river_ripple',
            (x + y) % 3,
          );
          ripple.play({ key: 'river_ripple_anim', startFrame: (x + y) % 3 });
          ripple.setDepth(2);
        }
      }
    }
  }

  private renderFootprints(): void {
    const prints = this.bridge.engine.map.getFootprints();
    for (const fp of prints) {
      const img = this.add.image(fp.x, fp.y, 'obj_footprint');
      img.setRotation(fp.angle);
      img.setAlpha(0.65);
      img.setDepth(3);
    }
  }

  private createObjectSprite(
    obj: Pick<WorldObjectSnapshot, 'id' | 'kind' | 'x' | 'y'>,
  ): Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | null {
    const wx = Math.round(obj.x);
    const wy = Math.round(obj.y);

    if (obj.kind === 'berry_bush') {
      const fruitTree = this.add.sprite(wx, wy - 22, 'obj_berry_bush', 0);
      fruitTree.setDepth(wy + 4);
      return fruitTree;
    }
    if (obj.kind === 'wild_roots') {
      const roots = this.add.sprite(wx, wy, 'obj_wild_roots', 0);
      roots.setDepth(wy - 4);
      return roots;
    }
    if (obj.kind === 'wild_nuts') {
      const nuts = this.add.sprite(wx, wy, 'obj_wild_nuts', 0);
      nuts.setDepth(wy - 2);
      return nuts;
    }

    let key: string | null = null;
    let yOffset = 0;
    let depthOffset = 0;

    switch (obj.kind) {
      case 'banyan_tree':
        key = 'obj_banyan_tree';
        yOffset = -44;
        depthOffset = 6;
        break;
      case 'giant_fern':
        key = 'obj_giant_fern';
        yOffset = -8;
        depthOffset = 2;
        break;
      case 'river_rock':
        key = 'obj_river_rock';
        depthOffset = -wy + 4;
        break;
      case 'leaf_shelter':
        key = 'obj_leaf_shelter';
        depthOffset = -14;
        break;
      case 'animal_bones':
        key = 'obj_bones';
        break;
      case 'meat_carcass':
        key = 'obj_meat_carcass';
        depthOffset = -4;
        break;
      case 'fallen_body':
        key = 'obj_fallen_body';
        depthOffset = -6;
        break;
      case 'grave_mound':
        key = 'obj_grave_mound';
        depthOffset = -2;
        break;
      case 'stone':
        key = 'obj_stone';
        break;
      case 'branch':
        key = 'obj_branch';
        break;
      case 'tree':
        key = 'obj_tree';
        yOffset = -18;
        depthOffset = 4;
        break;
      case 'boulder':
        key = 'obj_boulder';
        yOffset = -6;
        break;
      case 'bush':
        key = 'obj_bush';
        yOffset = -3;
        break;
      case 'fern':
        key = 'obj_fern';
        break;
      default:
        break;
    }

    if (!key) return null;
    const img = this.add.image(wx, wy + yOffset, key);
    img.setDepth(wy + depthOffset);
    return img;
  }

  private syncWorldObjects(objects: ReadonlyArray<WorldObjectSnapshot>): void {
    const liveIds = new Set(objects.map((o) => o.id));
    for (const [id, sprite] of this.objectSprites) {
      if (!liveIds.has(id)) {
        sprite.destroy();
        this.objectSprites.delete(id);
        this.objectKinds.delete(id);
      }
    }

    for (const obj of objects) {
      let sprite = this.objectSprites.get(obj.id);
      const prevKind = this.objectKinds.get(obj.id);
      if (sprite && prevKind !== obj.kind) {
        sprite.destroy();
        this.objectSprites.delete(obj.id);
        sprite = undefined;
      }

      if (!sprite) {
        const created = this.createObjectSprite(obj);
        if (!created) continue;
        sprite = created;
        this.objectSprites.set(obj.id, sprite);
        this.objectKinds.set(obj.id, obj.kind);
      }

      if (obj.kind === 'fallen_body' || obj.kind === 'meat_carcass') {
        sprite.setPosition(Math.round(obj.x), Math.round(obj.y));
        sprite.setDepth(Math.round(obj.y) - 4);
        sprite.setVisible(obj.active && obj.quantity > 0);
      } else if (obj.kind === 'stone' || obj.kind === 'branch' || obj.kind === 'food_pile') {
        sprite.setVisible(obj.active && obj.quantity > 0);
      } else if (
        (obj.kind === 'berry_bush' || obj.kind === 'wild_roots' || obj.kind === 'wild_nuts') &&
        sprite instanceof Phaser.GameObjects.Sprite
      ) {
        sprite.setFrame(obj.quantity > 0 ? 0 : 1);
      }
    }
  }

  private syncCharacters(agents: ReadonlyArray<AgentState>): void {
    const liveIds = new Set(agents.map((a) => a.id));
    for (const [id, renderer] of this.characterRenderers) {
      if (!liveIds.has(id)) {
        renderer.destroy();
        this.characterRenderers.delete(id);
      }
    }

    const selectedId = this.bridge.engine.getSelectedAgentId();
    for (const agent of agents) {
      let renderer = this.characterRenderers.get(agent.id);
      if (!renderer) {
        renderer = new CharacterRenderer(this, agent, (id, doubleClick) => {
          if (this.cameraController.wasDragGesture()) return;
          this.bridge.engine.selectAgent(id);
          if (doubleClick) {
            this.cameraController.setFollowAgent(id);
          }
          this.bridge.onSnapshot(this.bridge.engine.getSnapshot());
        });
        this.characterRenderers.set(agent.id, renderer);
      }
      renderer.sync(agent, agent.id === selectedId, this.elapsedVisualTime);
    }
  }

  private syncWildlife(animals: ReadonlyArray<WildlifeState>): void {
    const liveIds = new Set(animals.map((a) => a.id));
    for (const [id, renderer] of this.wildlifeRenderers) {
      if (!liveIds.has(id)) {
        renderer.destroy();
        this.wildlifeRenderers.delete(id);
      }
    }

    for (const animal of animals) {
      let renderer = this.wildlifeRenderers.get(animal.id);
      if (!renderer) {
        renderer = new WildlifeRenderer(this, animal);
        this.wildlifeRenderers.set(animal.id, renderer);
      }
      renderer.sync(animal);
    }
  }

  private createAtmosphereLayers(): void {
    this.nightTint = this.add.rectangle(
      WORLD_WIDTH_PX / 2,
      WORLD_HEIGHT_PX / 2,
      WORLD_WIDTH_PX,
      WORLD_HEIGHT_PX,
      0x141724,
      0,
    );
    this.nightTint.setDepth(990);
  }

  update(_time: number, deltaMs: number): void {
    const realDt = Math.min(0.1, deltaMs / 1000);
    const { engine } = this.bridge;
    const speed = engine.clock.getSpeed();
    const isRunning = engine.clock.getStatus() === 'running';

    this.elapsedVisualTime += realDt * (isRunning ? Math.min(3, speed) : 0.4);

    engine.stepFrame(realDt);

    this.syncWorldObjects(engine.getObjects());
    this.syncCharacters(engine.getAgents());
    this.syncWildlife(engine.wildlife.getAnimals());
    this.updateAtmosphere();

    this.cameraController.update(realDt, (id) => {
      const found = engine.getAgents().find((a) => a.id === id);
      return found ? { x: Math.round(found.x), y: Math.round(found.y) } : null;
    });

    this.snapshotTimer += realDt;
    if (this.snapshotTimer >= 0.1) {
      this.snapshotTimer = 0;
      this.bridge.onSnapshot(engine.getSnapshot());
    }
  }

  private updateAtmosphere(): void {
    const clock = this.bridge.engine.clock.getSnapshot();
    const hourFloat = clock.hour + clock.minute / 60;
    let darkness = 0;
    if (hourFloat >= 19 && hourFloat <= 22) {
      darkness = ((hourFloat - 19) / 3) * 0.32;
    } else if (hourFloat > 22 || hourFloat < 5) {
      darkness = 0.32;
    } else if (hourFloat >= 5 && hourFloat < 7) {
      darkness = (1 - (hourFloat - 5) / 2) * 0.32;
    }
    this.nightTint.setFillStyle(0x131722, darkness);
  }
}
