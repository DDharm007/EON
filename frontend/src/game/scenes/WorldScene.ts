import Phaser from 'phaser';
import { SimulationEngine } from '../../../../src/simulation/core/SimulationEngine';
import {
  AgentState,
  AmbientCreatureState,
  SimulationSnapshot,
  TrackMark,
  WeatherSnapshot,
  WildlifeState,
  WorldObjectSnapshot,
} from '../../../../src/simulation/types';
import { TILE_SIZE, WORLD_HEIGHT_PX, WORLD_WIDTH_PX } from '../../../../src/simulation/world/WorldMap';
import { AmbientAudio } from '../audio/AmbientAudio';
import { CameraController } from '../camera/CameraController';
import { CharacterRenderer } from '../entities/CharacterRenderer';
import { WildlifeRenderer } from '../entities/WildlifeRenderer';

export interface ViewportRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorldBridge {
  engine: SimulationEngine;
  onSnapshot: (snapshot: SimulationSnapshot, viewport?: ViewportRect) => void;
  onFollowChange: (agentId: string | null) => void;
  registerCameraControls: (controls: {
    focusCave: () => void;
    resetCamera: () => void;
    followAgent: (agentId: string | null) => void;
    panToWorld: (wx: number, wy: number) => void;
  }) => void;
  registerAudioControls?: (controls: {
    toggleMute: () => boolean;
    isMuted: () => boolean;
  }) => void;
}

interface PooledParticle {
  sprite: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

const TREE_VARIANT_TEXTURES = ['obj_tree', 'obj_tree_palm', 'obj_tree_pine', 'obj_tree_willow'] as const;

export class WorldScene extends Phaser.Scene {
  private bridge!: WorldBridge;
  private cameraController!: CameraController;
  private audio = new AmbientAudio();

  private characterRenderers = new Map<string, CharacterRenderer>();
  private wildlifeRenderers = new Map<string, WildlifeRenderer>();
  private objectSprites = new Map<string, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
  private objectKinds = new Map<string, string>();
  private swayTargets: Array<{ sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; baseX: number; baseY: number; phase: number }> = [];

  private riverRipples: Phaser.GameObjects.Sprite[] = [];
  private trackPool: Phaser.GameObjects.Image[] = [];
  private ambientSprites = new Map<string, { main: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image; shadow?: Phaser.GameObjects.Image }>();
  private fireHalos: Phaser.GameObjects.Image[] = [];
  private rainPool: Phaser.GameObjects.Image[] = [];
  private leafPool: Phaser.GameObjects.Image[] = [];
  private emberPool: PooledParticle[] = [];
  private smokePool: PooledParticle[] = [];

  private nightTint!: Phaser.GameObjects.Rectangle;
  private flashOverlay!: Phaser.GameObjects.Rectangle;
  private snapshotTimer = 0;
  private elapsedVisualTime = 0;
  private fxSpawnTimer = 0;

  constructor() {
    super({ key: 'WorldScene' });
  }

  create(): void {
    this.bridge = this.registry.get('worldBridge') as WorldBridge;
    const { engine } = this.bridge;

    this.renderTerrain();
    this.renderRiverRipples();
    this.renderFootprints();
    this.initPools();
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
      panToWorld: (wx, wy) => this.cameraController.panToWorld(wx, wy),
    });

    this.bridge.registerAudioControls?.({
      toggleMute: () => this.audio.toggleMute(),
      isMuted: () => this.audio.isMuted(),
    });

    this.bridge.onSnapshot(engine.getSnapshot(), this.cameraController.getViewportRect());

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.audio.dispose();
      for (const renderer of this.characterRenderers.values()) renderer.destroy();
      for (const renderer of this.wildlifeRenderers.values()) renderer.destroy();
      for (const sprite of this.objectSprites.values()) sprite.destroy();
      for (const pair of this.ambientSprites.values()) {
        pair.main.destroy();
        pair.shadow?.destroy();
      }
      this.characterRenderers.clear();
      this.wildlifeRenderers.clear();
      this.objectSprites.clear();
      this.objectKinds.clear();
      this.ambientSprites.clear();
      this.swayTargets = [];
    });
  }

  private renderTerrain(): void {
    const bg = this.add.image(0, 0, 'world_terrain_bg');
    bg.setOrigin(0, 0);
    bg.setDepth(0);
  }

  private renderRiverRipples(): void {
    const { map } = this.bridge.engine;
    for (let y = 28; y < map.height - 2; y += 3) {
      for (let x = 1; x < map.width - 2; x += 5) {
        const t = map.getTile(x, y);
        if ((t === 'WATER' || t === 'SHALLOW_WATER') && map.getTile(x + 1, y) === t) {
          const ripple = this.add.sprite(
            x * TILE_SIZE + 8,
            y * TILE_SIZE + 8,
            'fx_river_ripple',
            (x + y) % 3,
          );
          ripple.play({ key: 'river_ripple_anim', startFrame: (x + y) % 3 });
          ripple.setDepth(2);
          if (t === 'SHALLOW_WATER') ripple.setAlpha(0.55);
          this.riverRipples.push(ripple);
        }
      }
    }
  }

  private renderFootprints(): void {
    const prints = this.bridge.engine.map.getFootprints();
    for (const fp of prints) {
      const img = this.add.image(fp.x, fp.y, 'obj_footprint');
      img.setRotation(fp.angle);
      img.setAlpha(0.58);
      img.setDepth(3);
    }
  }

  private initPools(): void {
    // Track marks pool
    for (let i = 0; i < 110; i++) {
      const img = this.add.image(0, 0, 'fx_track_agent');
      img.setDepth(3);
      img.setVisible(false);
      this.trackPool.push(img);
    }

    // Fire halos pool (max 8 active campfires)
    for (let i = 0; i < 8; i++) {
      const halo = this.add.image(0, 0, 'fx_fire_halo');
      halo.setDepth(992);
      halo.setBlendMode(Phaser.BlendModes.ADD);
      halo.setVisible(false);
      this.fireHalos.push(halo);
    }

    // Rain pool (camera-space/world-view particles)
    for (let i = 0; i < 85; i++) {
      const drop = this.add.image(0, 0, 'fx_rain_drop');
      drop.setDepth(980);
      drop.setVisible(false);
      this.rainPool.push(drop);
    }

    // Falling leaves pool
    for (let i = 0; i < 22; i++) {
      const leaf = this.add.image(0, 0, 'fx_leaf_particle');
      leaf.setDepth(970);
      leaf.setVisible(false);
      this.leafPool.push(leaf);
    }

    // Fire embers & smoke puffs
    for (let i = 0; i < 24; i++) {
      const spr = this.add.image(0, 0, 'fx_ember');
      spr.setDepth(975);
      spr.setVisible(false);
      this.emberPool.push({ sprite: spr, active: false, vx: 0, vy: 0, age: 0, life: 1 });
    }
    for (let i = 0; i < 16; i++) {
      const spr = this.add.image(0, 0, 'fx_smoke_puff', i % 3);
      spr.setDepth(974);
      spr.setVisible(false);
      this.smokePool.push({ sprite: spr, active: false, vx: 0, vy: 0, age: 0, life: 1 });
    }
  }

  private createObjectSprite(
    obj: Pick<WorldObjectSnapshot, 'id' | 'kind' | 'x' | 'y' | 'variant'>,
  ): Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | null {
    const wx = Math.round(obj.x);
    const wy = Math.round(obj.y);

    if (obj.kind === 'berry_bush') {
      const spr = this.add.sprite(wx, wy - 22, 'obj_berry_bush', 0);
      spr.setDepth(wy + 4);
      this.swayTargets.push({ sprite: spr, baseX: wx, baseY: wy - 22, phase: wx * 0.05 });
      return spr;
    }
    if (obj.kind === 'fruit_tree') {
      const spr = this.add.sprite(wx, wy - 24, 'obj_fruit_tree', 0);
      spr.setDepth(wy + 5);
      this.swayTargets.push({ sprite: spr, baseX: wx, baseY: wy - 24, phase: wx * 0.04 });
      return spr;
    }
    if (obj.kind === 'toxic_plant') {
      const spr = this.add.sprite(wx, wy - 4, 'obj_toxic_plant', 0);
      spr.setDepth(wy);
      return spr;
    }
    if (obj.kind === 'campfire') {
      const fire = this.add.sprite(wx, wy - 6, 'obj_campfire', 0);
      fire.play('campfire_burn');
      fire.setDepth(wy + 2);
      return fire;
    }
    if (obj.kind === 'wild_roots') {
      const spr = this.add.sprite(wx, wy, 'obj_wild_roots', 0);
      spr.setDepth(wy - 4);
      return spr;
    }
    if (obj.kind === 'tuber_patch') {
      const spr = this.add.sprite(wx, wy, 'obj_tuber_patch', 0);
      spr.setDepth(wy - 4);
      return spr;
    }
    if (obj.kind === 'wild_nuts') {
      const spr = this.add.sprite(wx, wy, 'obj_wild_nuts', 0);
      spr.setDepth(wy - 2);
      return spr;
    }
    if (obj.kind === 'mushroom_patch') {
      const spr = this.add.sprite(wx, wy, 'obj_mushroom_patch', 0);
      spr.setDepth(wy - 3);
      return spr;
    }
    if (obj.kind === 'toxic_mushroom') {
      const spr = this.add.sprite(wx, wy, 'obj_toxic_mushroom', 0);
      spr.setDepth(wy - 3);
      return spr;
    }
    if (obj.kind === 'flint_deposit') {
      const spr = this.add.sprite(wx, wy, 'obj_flint_deposit', 0);
      spr.setDepth(wy - 2);
      return spr;
    }
    if (obj.kind === 'fallen_log') {
      const spr = this.add.sprite(wx, wy, 'obj_fallen_log', 0);
      spr.setDepth(wy - 1);
      return spr;
    }
    if (obj.kind === 'dry_leaves') {
      const spr = this.add.sprite(wx, wy, 'obj_dry_leaves', 0);
      spr.setDepth(wy - 5);
      return spr;
    }
    if (obj.kind === 'mud_patch') {
      const spr = this.add.sprite(wx, wy, 'obj_mud_patch', 0);
      spr.setDepth(3);
      return spr;
    }
    if (obj.kind === 'flower_patch') {
      const spr = this.add.sprite(wx, wy, 'obj_flower_patch', 0);
      spr.setDepth(wy - 4);
      return spr;
    }
    if (obj.kind === 'reed_clump') {
      const spr = this.add.sprite(wx, wy - 4, 'obj_reed_clump', 0);
      spr.setDepth(wy + 1);
      this.swayTargets.push({ sprite: spr, baseX: wx, baseY: wy - 4, phase: wx * 0.07 });
      return spr;
    }
    if (obj.kind === 'dead_tree') {
      const spr = this.add.sprite(wx, wy - 16, 'obj_dead_tree', 0);
      spr.setDepth(wy + 3);
      return spr;
    }

    let key: string | null = null;
    let yOffset = 0;
    let depthOffset = 0;
    let shouldSway = false;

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
        shouldSway = true;
        break;
      case 'river_rock':
        key = 'obj_river_rock';
        depthOffset = -wy + 4;
        break;
      case 'leaf_shelter':
        key = 'obj_leaf_shelter';
        depthOffset = -14;
        break;
      case 'cave_shelter':
        key = 'obj_cave_shelter';
        depthOffset = -14;
        break;
      case 'spring_pool':
        key = 'obj_spring_pool';
        depthOffset = -wy + 4;
        break;
      case 'large_rock':
        key = 'obj_large_rock';
        yOffset = -6;
        break;
      case 'tree_root':
        key = 'obj_tree_root';
        depthOffset = -4;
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
        key = TREE_VARIANT_TEXTURES[(obj.variant ?? 0) % TREE_VARIANT_TEXTURES.length];
        yOffset = -18;
        depthOffset = 4;
        shouldSway = true;
        break;
      case 'boulder':
        key = 'obj_boulder';
        yOffset = -6;
        break;
      case 'bush':
        key = 'obj_bush';
        yOffset = -3;
        shouldSway = true;
        break;
      case 'fern':
        key = 'obj_fern';
        shouldSway = true;
        break;
      default:
        break;
    }

    if (!key) return null;
    const img = this.add.image(wx, wy + yOffset, key);
    img.setDepth(wy + depthOffset);
    if (shouldSway) {
      this.swayTargets.push({ sprite: img, baseX: wx, baseY: wy + yOffset, phase: wx * 0.05 + wy * 0.03 });
    }
    return img;
  }

  private syncWorldObjects(objects: ReadonlyArray<WorldObjectSnapshot>): void {
    const liveIds = new Set(objects.map((o) => o.id));
    for (const [id, sprite] of this.objectSprites) {
      if (!liveIds.has(id)) {
        this.swayTargets = this.swayTargets.filter((t) => t.sprite !== sprite);
        sprite.destroy();
        this.objectSprites.delete(id);
        this.objectKinds.delete(id);
      }
    }

    const wv = this.cameras.main.worldView;
    const minX = wv.x - 160;
    const maxX = wv.right + 160;
    const minY = wv.y - 160;
    const maxY = wv.bottom + 160;

    let haloIdx = 0;

    for (const obj of objects) {
      let sprite = this.objectSprites.get(obj.id);
      const prevKind = this.objectKinds.get(obj.id);
      if (sprite && prevKind !== obj.kind) {
        this.swayTargets = this.swayTargets.filter((t) => t.sprite !== sprite);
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

      const inView = obj.x >= minX && obj.x <= maxX && obj.y >= minY && obj.y <= maxY;
      const isVisible =
        inView &&
        (obj.kind === 'stone' ||
        obj.kind === 'branch' ||
        obj.kind === 'food_pile' ||
        obj.kind === 'campfire' ||
        obj.kind === 'fallen_body' ||
        obj.kind === 'meat_carcass' ||
        obj.kind === 'animal_bones'
          ? obj.active && obj.quantity > 0
          : obj.active);

      sprite.setVisible(isVisible);

      if (!isVisible) continue;

      if (obj.kind === 'fallen_body' || obj.kind === 'meat_carcass') {
        sprite.setPosition(Math.round(obj.x), Math.round(obj.y));
        sprite.setDepth(Math.round(obj.y) - 4);
      } else if (
        sprite instanceof Phaser.GameObjects.Sprite &&
        (obj.kind === 'berry_bush' ||
          obj.kind === 'fruit_tree' ||
          obj.kind === 'toxic_plant' ||
          obj.kind === 'wild_roots' ||
          obj.kind === 'tuber_patch' ||
          obj.kind === 'wild_nuts' ||
          obj.kind === 'mushroom_patch' ||
          obj.kind === 'toxic_mushroom' ||
          obj.kind === 'flint_deposit' ||
          obj.kind === 'fallen_log' ||
          obj.kind === 'dry_leaves' ||
          obj.kind === 'mud_patch' ||
          obj.kind === 'flower_patch' ||
          obj.kind === 'reed_clump' ||
          obj.kind === 'dead_tree')
      ) {
        sprite.setFrame(obj.quantity > 0 ? 0 : 1);
      }

      if (obj.kind === 'campfire' && haloIdx < this.fireHalos.length) {
        const halo = this.fireHalos[haloIdx++];
        const flicker = 0.92 + Math.sin(this.elapsedVisualTime * 9 + obj.x) * 0.08;
        halo.setPosition(Math.round(obj.x), Math.round(obj.y) - 4);
        halo.setScale(flicker);
        halo.setAlpha(0.7);
        halo.setVisible(true);
      }
    }

    for (let i = haloIdx; i < this.fireHalos.length; i++) {
      this.fireHalos[i].setVisible(false);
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
          this.bridge.onSnapshot(this.bridge.engine.getSnapshot(), this.cameraController.getViewportRect());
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

  private syncTracks(tracks: ReadonlyArray<TrackMark>, simSeconds: number): void {
    const wv = this.cameras.main.worldView;
    let idx = 0;
    for (const tr of tracks) {
      if (idx >= this.trackPool.length) break;
      if (tr.x < wv.x - 40 || tr.x > wv.right + 40 || tr.y < wv.y - 40 || tr.y > wv.bottom + 40) {
        continue;
      }
      const age = Math.max(0, simSeconds - tr.createdSimTime);
      const alpha = Math.max(0.08, 0.55 * (1 - age / 120));
      const img = this.trackPool[idx++];
      const texKey =
        tr.kind === 'predator'
          ? 'fx_track_predator'
          : tr.kind === 'herbivore'
            ? 'fx_track_herbivore'
            : 'fx_track_agent';
      if (img.texture.key !== texKey) img.setTexture(texKey);
      img.setPosition(Math.round(tr.x), Math.round(tr.y));
      img.setRotation(tr.angle);
      img.setAlpha(alpha);
      img.setVisible(true);
    }
    for (let i = idx; i < this.trackPool.length; i++) {
      this.trackPool[i].setVisible(false);
    }
  }

  private syncAmbientCreatures(creatures: ReadonlyArray<AmbientCreatureState>): void {
    const wv = this.cameras.main.worldView;
    for (const c of creatures) {
      let entry = this.ambientSprites.get(c.id);
      if (!entry) {
        if (c.kind === 'bird') {
          const main = this.add.sprite(c.x, c.y - c.altitude, 'fx_bird', 0);
          main.play('bird_fly');
          main.setDepth(960);
          const shadow = this.add.image(c.x, c.y, 'fx_bird_shadow');
          shadow.setDepth(4);
          entry = { main, shadow };
        } else if (c.kind === 'insect') {
          const main = this.add.sprite(c.x, c.y - c.altitude, 'fx_insect', 0);
          main.play('insect_flutter');
          main.setDepth(Math.round(c.y) + 12);
          entry = { main };
        } else if (c.kind === 'firefly') {
          const main = this.add.image(c.x, c.y - c.altitude, 'fx_firefly');
          main.setBlendMode(Phaser.BlendModes.ADD);
          main.setDepth(995);
          entry = { main };
        } else {
          const main = this.add.image(c.x, c.y, 'fx_critter');
          main.setDepth(Math.round(c.y));
          entry = { main };
        }
        this.ambientSprites.set(c.id, entry);
      }

      const inView = c.x >= wv.x - 80 && c.x <= wv.right + 80 && c.y >= wv.y - 80 && c.y <= wv.bottom + 80;
      const visible = c.active && inView;
      entry.main.setVisible(visible);
      entry.shadow?.setVisible(visible);
      if (!visible) continue;

      if (c.kind === 'bird') {
        entry.main.setPosition(Math.round(c.x), Math.round(c.y - c.altitude));
        entry.shadow?.setPosition(Math.round(c.x), Math.round(c.y));
      } else if (c.kind === 'firefly') {
        entry.main.setPosition(Math.round(c.x), Math.round(c.y - c.altitude));
        entry.main.setAlpha(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(c.phase * 2.2)));
      } else {
        entry.main.setPosition(Math.round(c.x), Math.round(c.y - c.altitude));
        entry.main.setDepth(Math.round(c.y) + 8);
      }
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

    this.flashOverlay = this.add.rectangle(
      WORLD_WIDTH_PX / 2,
      WORLD_HEIGHT_PX / 2,
      WORLD_WIDTH_PX,
      WORLD_HEIGHT_PX,
      0xdceaf5,
      0,
    );
    this.flashOverlay.setDepth(998);
  }

  private updateEnvironmentalFX(
    realDt: number,
    weather: WeatherSnapshot,
    objects: ReadonlyArray<WorldObjectSnapshot>,
  ): void {
    const wv = this.cameras.main.worldView;

    // 1. Cull river ripples outside view
    for (const r of this.riverRipples) {
      const inView = r.x >= wv.x - 40 && r.x <= wv.right + 40 && r.y >= wv.y - 40 && r.y <= wv.bottom + 40;
      r.setVisible(inView);
    }

    // 2. Subtle wind sway on visible trees, bushes & reeds
    const windAmp = 0.012 + weather.windStrength * 0.032;
    for (const item of this.swayTargets) {
      if (!item.sprite.visible) continue;
      item.sprite.setRotation(Math.sin(this.elapsedVisualTime * 2.1 + item.phase) * windAmp);
    }

    // 3. Pooled rain streaks during rain / storm
    const isRaining = weather.kind === 'rain' || weather.kind === 'storm';
    const rainCount = weather.kind === 'storm' ? 85 : weather.kind === 'rain' ? 48 : 0;
    for (let i = 0; i < this.rainPool.length; i++) {
      const drop = this.rainPool[i];
      if (!isRaining || i >= rainCount) {
        drop.setVisible(false);
        continue;
      }
      if (!drop.visible) {
        drop.setPosition(wv.x + Math.random() * wv.width, wv.y + Math.random() * wv.height);
        drop.setVisible(true);
      }
      drop.x -= (45 + weather.windStrength * 95) * realDt;
      drop.y += (260 + weather.intensity * 140) * realDt;
      if (drop.y > wv.bottom + 12 || drop.x < wv.x - 12) {
        drop.x = wv.x + Math.random() * (wv.width + 60);
        drop.y = wv.y - 10;
      }
      drop.setAlpha(0.35 + weather.intensity * 0.35);
    }

    // 4. Pooled drifting leaves during wind/clear
    const leafCount = weather.kind === 'windy' ? 20 : weather.kind === 'storm' ? 22 : 6;
    for (let i = 0; i < this.leafPool.length; i++) {
      const leaf = this.leafPool[i];
      if (i >= leafCount) {
        leaf.setVisible(false);
        continue;
      }
      if (!leaf.visible) {
        leaf.setPosition(wv.x + Math.random() * wv.width, wv.y + Math.random() * wv.height);
        leaf.setVisible(true);
      }
      leaf.x += (14 + weather.windStrength * 46) * realDt;
      leaf.y += (12 + Math.sin(this.elapsedVisualTime * 3 + i) * 6) * realDt;
      if (leaf.x > wv.right + 16 || leaf.y > wv.bottom + 16) {
        leaf.x = wv.x - 8;
        leaf.y = wv.y + Math.random() * wv.height;
      }
    }

    // 5. Pooled fire embers & smoke puffs from active campfires
    this.fxSpawnTimer -= realDt;
    if (this.fxSpawnTimer <= 0) {
      this.fxSpawnTimer = 0.28;
      for (const obj of objects) {
        if (obj.kind !== 'campfire' || !obj.active || obj.quantity <= 0) continue;
        if (obj.x < wv.x - 80 || obj.x > wv.right + 80 || obj.y < wv.y - 80 || obj.y > wv.bottom + 80) continue;
        const ember = this.emberPool.find((e) => !e.active);
        if (ember) {
          ember.active = true;
          ember.age = 0;
          ember.life = 0.9 + Math.random() * 0.6;
          ember.vx = (Math.random() - 0.5) * 14 + weather.windStrength * 12;
          ember.vy = -18 - Math.random() * 14;
          ember.sprite.setPosition(obj.x + (Math.random() - 0.5) * 8, obj.y - 10);
          ember.sprite.setVisible(true);
        }
        const smoke = this.smokePool.find((s) => !s.active);
        if (smoke && Math.random() < 0.6) {
          smoke.active = true;
          smoke.age = 0;
          smoke.life = 1.6 + Math.random() * 0.8;
          smoke.vx = (Math.random() - 0.5) * 8 + weather.windStrength * 16;
          smoke.vy = -14 - Math.random() * 8;
          smoke.sprite.setPosition(obj.x, obj.y - 16);
          smoke.sprite.setScale(0.75);
          smoke.sprite.setVisible(true);
        }
      }
    }

    for (const p of this.emberPool) {
      if (!p.active) continue;
      p.age += realDt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.setVisible(false);
      } else {
        p.sprite.x += p.vx * realDt;
        p.sprite.y += p.vy * realDt;
        p.sprite.setAlpha(1 - p.age / p.life);
      }
    }
    for (const p of this.smokePool) {
      if (!p.active) continue;
      p.age += realDt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.setVisible(false);
      } else {
        p.sprite.x += p.vx * realDt;
        p.sprite.y += p.vy * realDt;
        const frac = p.age / p.life;
        p.sprite.setScale(0.75 + frac * 0.7);
        p.sprite.setAlpha((1 - frac) * 0.45);
      }
    }
  }

  update(_time: number, deltaMs: number): void {
    const realDt = Math.min(0.1, deltaMs / 1000);
    const { engine } = this.bridge;
    const speed = engine.clock.getSpeed();
    const isRunning = engine.clock.getStatus() === 'running';

    this.elapsedVisualTime += realDt * (isRunning ? Math.min(3, speed) : 0.4);

    engine.stepFrame(realDt);

    const clockSnap = engine.clock.getSnapshot();
    const weatherSnap = engine.weather.getSnapshot(clockSnap);
    const objects = engine.getObjects();

    this.syncWorldObjects(objects);
    this.syncCharacters(engine.getAgents());
    this.syncWildlife(engine.wildlife.getAnimals());
    this.syncTracks(engine.wildlife.getTracks(), clockSnap.elapsedSimSeconds);
    this.syncAmbientCreatures(engine.wildlife.getAmbientCreatures());
    this.updateAtmosphere(weatherSnap);
    this.updateEnvironmentalFX(realDt, weatherSnap, objects);

    this.cameraController.update(realDt, (id) => {
      const found = engine.getAgents().find((a) => a.id === id);
      return found ? { x: Math.round(found.x), y: Math.round(found.y) } : null;
    });

    // Update ambient audio based on camera proximity to river/lake & campfires
    const wv = this.cameras.main.worldView;
    const camCenterX = wv.centerX;
    const camCenterY = wv.centerY;
    const nearWater = engine.map.getTileAtWorld(camCenterX, camCenterY) === 'WATER' ||
      engine.map.getTileAtWorld(camCenterX, camCenterY) === 'SHALLOW_WATER' ||
      engine.map.getTileAtWorld(camCenterX, camCenterY) === 'SHORE' ||
      engine.map.getTileAtWorld(camCenterX, camCenterY) === 'MUD_BANK'
      ? 1.0
      : 0.35;
    let nearFireFactor = 0;
    for (const o of objects) {
      if (o.kind === 'campfire' && o.active) {
        const d = Math.hypot(o.x - camCenterX, o.y - camCenterY);
        if (d < 220) nearFireFactor = Math.max(nearFireFactor, 1 - d / 220);
      }
    }
    this.audio.update(
      realDt,
      weatherSnap.kind,
      weatherSnap.windStrength,
      weatherSnap.dayPhase,
      nearWater,
      nearFireFactor,
    );

    this.snapshotTimer += realDt;
    if (this.snapshotTimer >= 0.1) {
      this.snapshotTimer = 0;
      this.bridge.onSnapshot(engine.getSnapshot(), this.cameraController.getViewportRect());
    }
  }

  private updateAtmosphere(weather: WeatherSnapshot): void {
    const clock = this.bridge.engine.clock.getSnapshot();
    const hourFloat = clock.hour + clock.minute / 60;
    let tintColor = 0x131722;
    let alpha = 0;

    if (hourFloat >= 5 && hourFloat < 7.5) {
      // Dawn: transition from night slate -> warm rose gold -> daylight
      const t = (hourFloat - 5) / 2.5;
      if (t < 0.5) {
        tintColor = 0x2c202a;
        alpha = 0.36 * (1 - t * 0.7);
      } else {
        tintColor = 0x704224;
        alpha = 0.14 * (1 - (t - 0.5) * 2);
      }
    } else if (hourFloat >= 17.5 && hourFloat < 20) {
      // Sunset: warm amber-ochre dusk -> night slate
      const t = (hourFloat - 17.5) / 2.5;
      if (t < 0.5) {
        tintColor = 0x6b381b;
        alpha = t * 0.34;
      } else {
        tintColor = 0x1e1d2b;
        alpha = 0.17 + (t - 0.5) * 0.42;
      }
    } else if (hourFloat >= 20 || hourFloat < 5) {
      tintColor = 0x101424;
      alpha = 0.38;
    }

    if (weather.kind === 'rain') {
      alpha = Math.max(alpha, 0.12) + 0.08;
      if (hourFloat >= 7.5 && hourFloat < 17.5) tintColor = 0x1c2733;
    } else if (weather.kind === 'storm') {
      alpha = Math.max(alpha, 0.22) + 0.12;
      if (hourFloat >= 7.5 && hourFloat < 17.5) tintColor = 0x151d29;
    }

    this.nightTint.setFillStyle(tintColor, Math.min(0.55, alpha));
    this.flashOverlay.setFillStyle(0xdceaf5, weather.lightningFlash * 0.38);
  }
}
