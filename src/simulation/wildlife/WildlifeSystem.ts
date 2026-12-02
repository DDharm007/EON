import { getAnimalSpeciesKey, learnFromOutcome } from '../ai/AgentKnowledge';
import { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/SeededRandom';
import { directionFromVector, isPositionClear } from '../navigation/Steering';
import {
  AgentState,
  AmbientCreatureState,
  SimulationClockSnapshot,
  TrackMark,
  WeatherKind,
  WildlifeKind,
  WildlifeState,
  WorldObject,
} from '../types';
import { TILE_SIZE, WORLD_HEIGHT_PX, WORLD_WIDTH_PX, WorldMap } from '../world/WorldMap';
import { getDefaultPhysicalForKind } from '../world/WorldObjects';

interface WildlifeSpawnSpec {
  id: string;
  kind: WildlifeKind;
  label: string;
  tileX: number;
  tileY: number;
  speed: number;
}

const INITIAL_WILDLIFE_SPECS: readonly WildlifeSpawnSpec[] = [
  { id: 'boar-1', kind: 'prey_boar', label: 'Wild Boar', tileX: 14, tileY: 18, speed: 34 },
  { id: 'boar-2', kind: 'prey_boar', label: 'Wild Boar', tileX: 46, tileY: 36, speed: 34 },
  { id: 'deer-1', kind: 'prey_deer', label: 'Forest Gazelle', tileX: 28, tileY: 34, speed: 44 },
  { id: 'deer-2', kind: 'prey_deer', label: 'Forest Gazelle', tileX: 9, tileY: 26, speed: 44 },
  { id: 'deer-3', kind: 'prey_deer', label: 'Meadow Gazelle', tileX: 34, tileY: 62, speed: 46 },
  { id: 'rabbit-1', kind: 'prey_rabbit', label: 'Grassland Hare', tileX: 24, tileY: 56, speed: 50 },
  { id: 'rabbit-2', kind: 'prey_rabbit', label: 'Scrub Hare', tileX: 62, tileY: 44, speed: 50 },
  { id: 'tapir-1', kind: 'prey_tapir', label: 'Riverbank Tapir', tileX: 64, tileY: 54, speed: 32 },
  { id: 'tapir-2', kind: 'prey_tapir', label: 'Lake Tapir', tileX: 88, tileY: 42, speed: 32 },
  { id: 'cat-1', kind: 'predator_cat', label: 'Saber-Tooth Stalker', tileX: 54, tileY: 41, speed: 46 },
  { id: 'hyena-1', kind: 'predator_hyena', label: 'Cave Hyena', tileX: 50, tileY: 32, speed: 42 },
  { id: 'wolf-1', kind: 'predator_wolf', label: 'Dire Wolf', tileX: 78, tileY: 64, speed: 45 },
];

const MAX_DYNAMIC_TRACKS = 110;

const SPECIES_MAX_POP: Record<WildlifeKind, number> = {
  prey_boar: 3,
  prey_deer: 4,
  prey_rabbit: 3,
  prey_tapir: 2,
  predator_cat: 1,
  predator_hyena: 2,
  predator_wolf: 2,
};
const MAX_WILDLIFE_TOTAL = 17;

interface WildlifeBioState {
  gestationTimer: number;
  reproduceCooldown: number;
  growthAge: number;
}

export class WildlifeSystem {
  private animals: WildlifeState[] = [];
  private ambient: AmbientCreatureState[] = [];
  private tracks: TrackMark[] = [];
  private trackCooldowns = new Map<string, number>();
  private bioStates = new Map<string, WildlifeBioState>();
  private lifecycleCheckTimer = 0;
  private nextCarcassId = 1;
  private nextOffspringId = 1;

  constructor(map: WorldMap, rng: SeededRandom) {
    this.reset(map, rng);
  }

  reset(map: WorldMap, rng: SeededRandom): void {
    this.nextCarcassId = 1;
    this.nextOffspringId = 1;
    this.lifecycleCheckTimer = 0;
    this.tracks = [];
    this.trackCooldowns.clear();
    this.bioStates.clear();

    this.animals = INITIAL_WILDLIFE_SPECS.map((spec, idx) => {
      const safe = this.findSafeOutdoorTile(map, spec.tileX, spec.tileY);
      const wx = safe.x * TILE_SIZE + TILE_SIZE / 2;
      const wy = safe.y * TILE_SIZE + TILE_SIZE / 2;
      this.bioStates.set(spec.id, {
        gestationTimer: 0,
        reproduceCooldown: rng.range(18, 42),
        growthAge: 180,
      });
      return {
        id: spec.id,
        kind: spec.kind,
        role: spec.kind.startsWith('predator') ? 'predator' : 'prey',
        label: spec.label,
        x: wx,
        y: wy,
        vx: 0,
        vy: 0,
        facing: rng.chance(0.5) ? 'left' : 'right',
        state: 'wandering',
        speed: spec.speed,
        alive: true,
        respawnTimer: 0,
        targetId: null,
        stateTimer: rng.range(1.5, 4.5),
        hunger: rng.range(15, 45),
        thirst: rng.range(10, 40),
        homeX: wx,
        homeY: wy,
        goalX: wx,
        goalY: wy,
        sex: idx % 2 === 0 ? 'male' : 'female',
        lifeStage: 'adult',
        ageScale: 1.0,
      };
    });

    this.ambient = [];
    // Overhead soaring birds
    for (let i = 0; i < 8; i++) {
      const bx = rng.range(80, WORLD_WIDTH_PX - 80);
      const by = rng.range(120, WORLD_HEIGHT_PX - 80);
      const angle = rng.range(0, Math.PI * 2);
      this.ambient.push({
        id: `bird-${i + 1}`,
        kind: 'bird',
        x: bx,
        y: by,
        vx: Math.cos(angle) * 28,
        vy: Math.sin(angle) * 20,
        altitude: rng.range(28, 48),
        phase: rng.range(0, Math.PI * 2),
        homeX: bx,
        homeY: by,
        active: true,
      });
    }
    // Daytime insects near water & flora
    for (let i = 0; i < 14; i++) {
      const ix = rng.range(90, WORLD_WIDTH_PX - 90);
      const iy = rng.range(140, WORLD_HEIGHT_PX - 70);
      this.ambient.push({
        id: `insect-${i + 1}`,
        kind: 'insect',
        x: ix,
        y: iy,
        vx: 0,
        vy: 0,
        altitude: rng.range(4, 12),
        phase: rng.range(0, Math.PI * 2),
        homeX: ix,
        homeY: iy,
        active: true,
      });
    }
    // Dusk / Night fireflies
    for (let i = 0; i < 12; i++) {
      const fx = rng.range(90, WORLD_WIDTH_PX - 90);
      const fy = rng.range(160, WORLD_HEIGHT_PX - 70);
      this.ambient.push({
        id: `firefly-${i + 1}`,
        kind: 'firefly',
        x: fx,
        y: fy,
        vx: 0,
        vy: 0,
        altitude: rng.range(6, 16),
        phase: rng.range(0, Math.PI * 2),
        homeX: fx,
        homeY: fy,
        active: false,
      });
    }
    // Small ground critters (frogs near mud/water, lizards in rocks)
    for (let i = 0; i < 6; i++) {
      const tx = rng.int(8, map.width - 8);
      const ty = rng.int(12, map.height - 8);
      const safe = this.findSafeOutdoorTile(map, tx, ty);
      const cx = safe.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = safe.y * TILE_SIZE + TILE_SIZE / 2;
      this.ambient.push({
        id: `critter-${i + 1}`,
        kind: 'critter',
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        altitude: 0,
        phase: rng.range(0, Math.PI * 2),
        homeX: cx,
        homeY: cy,
        active: true,
      });
    }
  }

  private findSafeOutdoorTile(map: WorldMap, tx: number, ty: number): { x: number; y: number } {
    for (let r = 0; r <= 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (map.isWalkable(nx, ny)) {
            const p = map.tileToWorldCenter(nx, ny);
            if (!map.isInCave(p.x, p.y)) {
              return { x: nx, y: ny };
            }
          }
        }
      }
    }
    return { x: 24, y: 31 };
  }

  getAnimals(): WildlifeState[] {
    return this.animals;
  }

  getAmbientCreatures(): AmbientCreatureState[] {
    return this.ambient;
  }

  getTracks(): TrackMark[] {
    return this.tracks;
  }

  recordTrack(
    id: string,
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: TrackMark['kind'],
    map: WorldMap,
    simSeconds: number,
  ): void {
    const speed = Math.hypot(vx, vy);
    if (speed < 4) return;
    const prevTime = this.trackCooldowns.get(id) ?? -10;
    if (simSeconds - prevTime < 1.8) return;

    const tile = map.getTileAtWorld(x, y);
    if (tile !== 'MUD_BANK' && tile !== 'SHORE' && tile !== 'DIRT_PATH' && tile !== 'ROCKY_GROUND') {
      return;
    }

    this.trackCooldowns.set(id, simSeconds);
    this.tracks.push({
      x,
      y,
      angle: Math.atan2(vy, vx),
      kind,
      createdSimTime: simSeconds,
    });
    if (this.tracks.length > MAX_DYNAMIC_TRACKS) {
      this.tracks.shift();
    }
  }

  getNearestPredator(x: number, y: number, maxDist: number): WildlifeState | null {
    let best: WildlifeState | null = null;
    let bestD = maxDist;
    for (const w of this.animals) {
      if (!w.alive || w.role !== 'predator') continue;
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }

  getNearestPrey(x: number, y: number, maxDist: number): WildlifeState | null {
    let best: WildlifeState | null = null;
    let bestD = maxDist;
    for (const w of this.animals) {
      if (!w.alive || w.role !== 'prey') continue;
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }

  scarePredator(predatorId: string, awayFromX: number, awayFromY: number): void {
    const pred = this.animals.find((a) => a.id === predatorId);
    if (!pred) return;
    pred.state = 'fleeing';
    pred.stateTimer = 10;
    pred.targetId = null;
    const dx = pred.x - awayFromX;
    const dy = pred.y - awayFromY;
    const mag = Math.hypot(dx, dy) || 1;
    pred.goalX = pred.x + (dx / mag) * 140;
    pred.goalY = pred.y + (dy / mag) * 140;
  }

  killPreyAndSpawnCarcass(
    preyId: string,
    objects: WorldObject[],
    map: WorldMap,
  ): WorldObject | null {
    const prey = this.animals.find((a) => a.id === preyId && a.alive);
    if (!prey) return null;
    prey.alive = false;
    prey.respawnTimer = 85;
    prey.vx = 0;
    prey.vy = 0;

    const tile = map.worldToTile(prey.x, prey.y);
    const carcass: WorldObject = {
      id: `carcass-${this.nextCarcassId++}`,
      kind: 'meat_carcass',
      speciesKey: 'food:meat',
      label: `Hunted ${prey.label} Meat`,
      x: prey.x,
      y: prey.y,
      tileX: tile.x,
      tileY: tile.y,
      interactRadius: 24,
      collidable: false,
      footprintTiles: [],
      interactive: true,
      quantity: prey.kind === 'prey_rabbit' ? 1 : 2,
      maxQuantity: prey.kind === 'prey_rabbit' ? 1 : 2,
      regrowTimer: 0,
      occupiedBy: null,
      active: true,
      insideCave: false,
      freshness: 220,
      biome: map.getBiome(tile.x, tile.y),
      physical: getDefaultPhysicalForKind('meat_carcass'),
    };
    objects.push(carcass);
    return carcass;
  }

  private stepWildlifeLifecycle(
    animal: WildlifeState,
    dt: number,
    runCourtship: boolean,
    map: WorldMap,
    rng: SeededRandom,
    eventBus: EventBus,
    clock: SimulationClockSnapshot,
  ): void {
    let bio = this.bioStates.get(animal.id);
    if (!bio) {
      bio = { gestationTimer: 0, reproduceCooldown: 30, growthAge: 180 };
      this.bioStates.set(animal.id, bio);
    }

    if (bio.reproduceCooldown > 0) {
      bio.reproduceCooldown = Math.max(0, bio.reproduceCooldown - dt);
    }

    if (animal.lifeStage === 'juvenile') {
      bio.growthAge += dt;
      animal.ageScale = Math.min(1.0, (animal.ageScale ?? 0.65) + 0.003 * dt);
      if (animal.ageScale >= 0.98) {
        animal.ageScale = 1.0;
        animal.lifeStage = 'adult';
      }
      return;
    }

    if (bio.gestationTimer > 0) {
      bio.gestationTimer -= dt;
      if (bio.gestationTimer <= 0) {
        bio.gestationTimer = 0;
        this.deliverWildlifeOffspring(animal, map, rng, eventBus, clock);
      }
      return;
    }

    if (
      !runCourtship ||
      animal.sex !== 'female' ||
      bio.reproduceCooldown > 0 ||
      animal.hunger > 75 ||
      animal.thirst > 75 ||
      animal.state === 'fleeing' ||
      animal.state === 'chasing' ||
      this.animals.length >= MAX_WILDLIFE_TOTAL
    ) {
      return;
    }

    let sameCount = 0;
    let mate: WildlifeState | null = null;
    for (const candidate of this.animals) {
      if (!candidate.alive || candidate.kind !== animal.kind) continue;
      sameCount++;
      if (
        !mate &&
        candidate.id !== animal.id &&
        candidate.sex === 'male' &&
        candidate.lifeStage !== 'juvenile' &&
        Math.hypot(candidate.x - animal.x, candidate.y - animal.y) <= 44
      ) {
        const mBio = this.bioStates.get(candidate.id);
        if (!mBio || mBio.reproduceCooldown <= 0) {
          mate = candidate;
        }
      }
    }

    if (sameCount >= SPECIES_MAX_POP[animal.kind] || !mate || !rng.chance(0.25)) return;

    bio.gestationTimer = 42;
    bio.reproduceCooldown = 140;
    const mBio = this.bioStates.get(mate.id);
    if (mBio) mBio.reproduceCooldown = 140;
  }

  private deliverWildlifeOffspring(
    mother: WildlifeState,
    map: WorldMap,
    rng: SeededRandom,
    eventBus: EventBus,
    clock: SimulationClockSnapshot,
  ): void {
    let aliveSame = 0;
    for (const a of this.animals) {
      if (a.alive && a.kind === mother.kind) aliveSame++;
    }
    if (aliveSame >= SPECIES_MAX_POP[mother.kind] || this.animals.length >= MAX_WILDLIFE_TOTAL) return;

    const tile = map.worldToTile(mother.x, mother.y);
    const safe = this.findSafeOutdoorTile(map, tile.x, tile.y);
    const sx = safe.x * TILE_SIZE + TILE_SIZE / 2;
    const sy = safe.y * TILE_SIZE + TILE_SIZE / 2;
    const childId = `${mother.kind}-offspring-${this.nextOffspringId++}`;
    this.bioStates.set(childId, {
      gestationTimer: 0,
      reproduceCooldown: 90,
      growthAge: 0,
    });
    const child: WildlifeState = {
      id: childId,
      kind: mother.kind,
      role: mother.role,
      label: mother.label,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      facing: rng.chance(0.5) ? 'left' : 'right',
      state: 'wandering',
      speed: mother.speed * 0.9,
      alive: true,
      respawnTimer: 0,
      targetId: null,
      stateTimer: rng.range(2, 5),
      hunger: 25,
      thirst: 20,
      homeX: mother.homeX,
      homeY: mother.homeY,
      goalX: mother.x + rng.range(-18, 18),
      goalY: mother.y + rng.range(-18, 18),
      sex: rng.chance(0.5) ? 'male' : 'female',
      lifeStage: 'juvenile',
      ageScale: 0.65,
    };
    this.animals.push(child);
    eventBus.emit(
      clock,
      'wildlife',
      `A young ${mother.label.toLowerCase()} emerged in the wilds.`,
      undefined,
      undefined,
      child.id,
    );
  }

  update(
    dt: number,
    agents: readonly AgentState[],
    objects: WorldObject[],
    map: WorldMap,
    rng: SeededRandom,
    eventBus: EventBus,
    clock: SimulationClockSnapshot,
    weather: WeatherKind = 'clear',
  ): void {
    const simTime = clock.elapsedSimSeconds;
    const isNight = clock.hour >= 20 || clock.hour < 5;

    // Fade tracks older than 120 sim seconds
    while (this.tracks.length > 0 && simTime - this.tracks[0].createdSimTime > 120) {
      this.tracks.shift();
    }

    this.lifecycleCheckTimer += dt;
    const runCourtship = this.lifecycleCheckTimer >= 2.5;
    if (runCourtship) {
      this.lifecycleCheckTimer = 0;
    }

    const animalCount = this.animals.length;
    for (let i = 0; i < animalCount; i++) {
      const animal = this.animals[i];
      if (!animal.alive) {
        animal.respawnTimer -= dt;
        if (animal.respawnTimer <= 0) {
          animal.alive = true;
          animal.x = animal.homeX;
          animal.y = animal.homeY;
          animal.state = 'wandering';
          animal.stateTimer = 3;
          animal.hunger = 30;
          animal.thirst = 20;
          animal.goalX = animal.homeX;
          animal.goalY = animal.homeY;
        }
        continue;
      }

      animal.stateTimer -= dt;
      animal.hunger = Math.min(100, animal.hunger + dt * 0.28);
      animal.thirst = Math.min(100, animal.thirst + dt * 0.24);
      this.stepWildlifeLifecycle(animal, dt, runCourtship, map, rng, eventBus, clock);

      if (animal.role === 'prey') {
        this.updatePrey(animal, agents, objects, map, rng, dt, weather);
        this.recordTrack(animal.id, animal.x, animal.y, animal.vx, animal.vy, 'herbivore', map, simTime);
      } else {
        this.updatePredator(animal, agents, objects, map, rng, eventBus, clock, dt, weather);
        this.recordTrack(animal.id, animal.x, animal.y, animal.vx, animal.vy, 'predator', map, simTime);
      }
    }

    this.updateAmbientWildlife(dt, agents, map, rng, isNight, weather);
  }

  private findNearbyWaterDestination(
    x: number,
    y: number,
    objects: readonly WorldObject[],
    map: WorldMap,
  ): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = 260;
    for (const obj of objects) {
      if (!obj.active) continue;
      if (obj.kind === 'water_spot' || obj.kind === 'spring_pool') {
        const d = Math.hypot(obj.x - x, obj.y - y);
        if (d < bestD) {
          bestD = d;
          best = { x: obj.x, y: obj.y };
        }
      }
    }
    if (best) return best;

    const tile = map.worldToTile(x, y);
    for (let r = 2; r <= 12; r += 2) {
      for (let dy = -r; dy <= r; dy += 2) {
        for (let dx = -r; dx <= r; dx += 2) {
          const nx = tile.x + dx;
          const ny = tile.y + dy;
          const t = map.getTile(nx, ny);
          if ((t === 'SHALLOW_WATER' || t === 'SHORE' || t === 'MUD_BANK') && map.isWalkable(nx, ny)) {
            return map.tileToWorldCenter(nx, ny);
          }
        }
      }
    }
    return null;
  }

  private updatePrey(
    prey: WildlifeState,
    agents: readonly AgentState[],
    objects: readonly WorldObject[],
    map: WorldMap,
    rng: SeededRandom,
    dt: number,
    weather: WeatherKind,
  ): void {
    // Check for nearby predator or sprinting hominin
    let threat: { x: number; y: number } | null = null;
    const detectRange = weather === 'storm' ? 72 : 90;
    for (const other of this.animals) {
      if (other.alive && other.role === 'predator' && Math.hypot(other.x - prey.x, other.y - prey.y) < detectRange) {
        threat = other;
        break;
      }
    }
    if (!threat) {
      for (const ag of agents) {
        const d = Math.hypot(ag.x - prey.x, ag.y - prey.y);
        if (d < (ag.posture === 'run' || ag.activity === 'hunt_prey' || ag.activity === 'confront' ? 78 : 44)) {
          threat = ag;
          break;
        }
      }
    }

    if (threat) {
      prey.state = 'fleeing';
      prey.stateTimer = 2.6;
      const dx = prey.x - threat.x;
      const dy = prey.y - threat.y;
      const mag = Math.hypot(dx, dy) || 1;
      prey.goalX = prey.x + (dx / mag) * 110;
      prey.goalY = prey.y + (dy / mag) * 110;
    } else if (prey.state === 'drinking') {
      prey.vx = 0;
      prey.vy = 0;
      prey.thirst = Math.max(0, prey.thirst - dt * 18);
      if (prey.stateTimer <= 0 || prey.thirst <= 10) {
        prey.state = 'wandering';
        prey.stateTimer = rng.range(3, 6);
      }
      return;
    } else if (prey.thirst > 65) {
      const waterGoal = this.findNearbyWaterDestination(prey.x, prey.y, objects, map);
      if (waterGoal) {
        prey.goalX = waterGoal.x;
        prey.goalY = waterGoal.y;
        if (Math.hypot(waterGoal.x - prey.x, waterGoal.y - prey.y) < 18) {
          prey.state = 'drinking';
          prey.stateTimer = rng.range(2.5, 4.5);
          return;
        }
      }
    } else if (prey.stateTimer <= 0) {
      if (prey.state === 'grazing') {
        prey.hunger = Math.max(0, prey.hunger - 30);
        prey.state = 'wandering';
        prey.stateTimer = rng.range(3, 6);
        const angle = rng.range(0, Math.PI * 2);
        prey.goalX = prey.homeX + Math.cos(angle) * rng.range(45, 145);
        prey.goalY = prey.homeY + Math.sin(angle) * rng.range(35, 115);
      } else {
        prey.state = 'grazing';
        prey.stateTimer = rng.range(3.5, 7);
      }
    }

    if (prey.state === 'grazing') {
      prey.hunger = Math.max(0, prey.hunger - dt * 8);
      prey.vx = 0;
      prey.vy = 0;
      return;
    }

    const mult = prey.state === 'fleeing' ? 1.55 : 0.72;
    this.moveAnimalToward(prey, prey.goalX, prey.goalY, prey.speed * mult, map, dt, false);
  }

  private updatePredator(
    pred: WildlifeState,
    agents: readonly AgentState[],
    objects: WorldObject[],
    map: WorldMap,
    rng: SeededRandom,
    eventBus: EventBus,
    clock: SimulationClockSnapshot,
    dt: number,
    weather: WeatherKind,
  ): void {
    if (pred.state === 'fleeing' && pred.stateTimer > 0) {
      this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 1.45, map, dt, false);
      return;
    }

    // Active campfires OR multiple armed hominins standing together deter solo predators
    for (const obj of objects) {
      if (obj.kind === 'campfire' && obj.active && (obj.fuel ?? 0) > 0) {
        if (Math.hypot(obj.x - pred.x, obj.y - pred.y) < 78) {
          this.scarePredator(pred.id, obj.x, obj.y);
          return;
        }
      }
    }

    let armedCount = 0;
    let firstArmedAgent: AgentState | null = null;
    for (const ag of agents) {
      if (!ag.inCave && ag.hasTool && Math.hypot(ag.x - pred.x, ag.y - pred.y) < 92) {
        armedCount++;
        if (!firstArmedAgent) firstArmedAgent = ag;
      }
    }
    if (armedCount >= 2 && firstArmedAgent) {
      this.scarePredator(pred.id, firstArmedAgent.x, firstArmedAgent.y);
      return;
    }

    if (pred.state === 'drinking') {
      pred.vx = 0;
      pred.vy = 0;
      pred.thirst = Math.max(0, pred.thirst - dt * 16);
      if (pred.stateTimer <= 0 || pred.thirst <= 12) {
        pred.state = 'wandering';
        pred.stateTimer = rng.range(3, 6);
      }
      return;
    }

    // Never target hominins safely inside the cave; elevated terrain reduces stalk ambush range!
    let nearestOutdoorAgent: AgentState | null = null;
    let bestAgentDist = weather === 'storm' ? 88 : 115;
    if (pred.lifeStage !== 'juvenile') {
      for (const ag of agents) {
        if (ag.inCave || map.isInCave(ag.x, ag.y)) continue;
        // Fire warmth nearby protects hominins from ambush
        const nearFire = objects.some(
          (o) => o.kind === 'campfire' && o.active && Math.hypot(o.x - ag.x, o.y - ag.y) < 82,
        );
        if (nearFire) continue;
        const agTile = map.worldToTile(ag.x, ag.y);
        const onHighGround =
          map.getElevation(agTile.x, agTile.y) >= 0.55 ||
          map.getBiome(agTile.x, agTile.y) === 'rocky_hills';
        const effectiveRange = onHighGround ? bestAgentDist * 0.72 : bestAgentDist;
        const d = Math.hypot(ag.x - pred.x, ag.y - pred.y);
        if (d < effectiveRange) {
          bestAgentDist = d;
          nearestOutdoorAgent = ag;
        }
      }
    }

    if (nearestOutdoorAgent) {
      const wasStalking = pred.state === 'stalking' || pred.state === 'chasing';
      pred.state = bestAgentDist < 68 ? 'chasing' : 'stalking';
      pred.targetId = nearestOutdoorAgent.id;
      pred.goalX = nearestOutdoorAgent.x;
      pred.goalY = nearestOutdoorAgent.y;
      if (!wasStalking) {
        eventBus.emit(
          clock,
          'wildlife',
          `A ${pred.label.toLowerCase()} prowls near ${nearestOutdoorAgent.name}!`,
          nearestOutdoorAgent.id,
          nearestOutdoorAgent.name,
          pred.id,
        );
      }
      const mult = pred.state === 'chasing' ? 1.15 : 0.78;
      this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * mult, map, dt, false);
      if (bestAgentDist < 17 && nearestOutdoorAgent.damageCooldown <= 0) {
        nearestOutdoorAgent.health = Math.max(0, nearestOutdoorAgent.health - 24);
        nearestOutdoorAgent.damageCooldown = 4.5;
        nearestOutdoorAgent.needs.safety = Math.max(0, nearestOutdoorAgent.needs.safety - 35);
        nearestOutdoorAgent.expressionKey = 'F';
        nearestOutdoorAgent.expressionState = 'Fearful';
        nearestOutdoorAgent.reactionTimer = 2.6;
        // Experiential trauma learning: agent remembers this predator species is dangerous!
        learnFromOutcome(
          nearestOutdoorAgent,
          'confront',
          getAnimalSpeciesKey(pred),
          {
            hunger: 0,
            thirst: 0,
            energy: -8,
            safety: -35,
            social: 0,
            curiosity: -10,
            health: -24,
            discoveredSpecial: `danger of ${pred.label}`,
          },
          clock.elapsedSimSeconds,
        );
        eventBus.emit(
          clock,
          'danger',
          `${nearestOutdoorAgent.name} was mauled by a ${pred.label.toLowerCase()}!`,
          nearestOutdoorAgent.id,
          nearestOutdoorAgent.name,
          pred.id,
          'major',
        );
      }
      return;
    }

    // Scavenger hyena & wolf feed on unattended outdoor carcasses as well as offered/abandoned bodies
    if (pred.kind === 'predator_hyena' || pred.kind === 'predator_wolf') {
      const carcass =
        pred.hunger > 35
          ? objects.find(
              (o) =>
                o.kind === 'meat_carcass' &&
                o.active &&
                o.quantity > 0 &&
                !o.occupiedBy &&
                !map.isInCave(o.x, o.y) &&
                Math.hypot(o.x - pred.x, o.y - pred.y) < 170,
            )
          : undefined;
      if (carcass) {
        pred.state = 'scavenging';
        pred.goalX = carcass.x;
        pred.goalY = carcass.y;
        if (Math.hypot(carcass.x - pred.x, carcass.y - pred.y) < 20) {
          pred.vx = 0;
          pred.vy = 0;
          carcass.quantity = Math.max(0, carcass.quantity - dt * 0.25);
          pred.hunger = Math.max(0, pred.hunger - dt * 14);
          if (carcass.quantity <= 0) {
            carcass.active = false;
          }
          return;
        }
        this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 0.9, map, dt, false);
        return;
      }
    }

    if (pred.kind === 'predator_hyena') {
      const body = objects.find(
        (o) =>
          o.kind === 'fallen_body' &&
          o.active &&
          (o.offeredToScavengers || o.abandoned) &&
          !map.isInCave(o.x, o.y),
      );
      if (body) {
        pred.state = 'scavenging';
        pred.goalX = body.x;
        pred.goalY = body.y;
        const bodyDist = Math.hypot(body.x - pred.x, body.y - pred.y);
        if (bodyDist < 20) {
          body.quantity -= dt * 0.2;
          pred.vx = 0;
          pred.vy = 0;
          if (body.quantity <= 0) {
            body.kind = 'animal_bones';
            body.label = `Remains of ${body.deceasedName ?? 'ancestor'}`;
            body.quantity = 1;
            body.active = true;
            body.occupiedBy = null;
            eventBus.emit(
              clock,
              'wildlife',
              `The cave hyena claimed ${body.deceasedName ?? 'the fallen'}'s remains in the glade.`,
              undefined,
              undefined,
              body.id,
            );
          }
          return;
        }
        this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 0.88, map, dt, false);
        return;
      }
    }

    // Drink when thirsty
    if (pred.thirst > 72) {
      const waterGoal = this.findNearbyWaterDestination(pred.x, pred.y, objects, map);
      if (waterGoal) {
        pred.goalX = waterGoal.x;
        pred.goalY = waterGoal.y;
        if (Math.hypot(waterGoal.x - pred.x, waterGoal.y - pred.y) < 18) {
          pred.state = 'drinking';
          pred.stateTimer = rng.range(2.5, 4.0);
          return;
        }
        this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 0.8, map, dt, false);
        return;
      }
    }

    // Stalk outdoor prey when hungry
    const prey = this.getNearestPrey(pred.x, pred.y, 145);
    if (prey) {
      pred.state = 'stalking';
      pred.goalX = prey.x;
      pred.goalY = prey.y;
      if (Math.hypot(prey.x - pred.x, prey.y - pred.y) < 16) {
        this.killPreyAndSpawnCarcass(prey.id, objects, map);
        pred.hunger = Math.max(0, pred.hunger - 50);
        pred.state = 'grazing';
        pred.stateTimer = 8;
        return;
      }
      this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 0.95, map, dt, false);
      return;
    }

    if (pred.stateTimer <= 0) {
      pred.state = 'wandering';
      pred.stateTimer = rng.range(4, 8);
      const angle = rng.range(0, Math.PI * 2);
      pred.goalX = pred.homeX + Math.cos(angle) * rng.range(45, 160);
      pred.goalY = pred.homeY + Math.sin(angle) * rng.range(35, 120);
    }

    if (pred.state === 'grazing') {
      pred.vx = 0;
      pred.vy = 0;
      return;
    }

    this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 0.7, map, dt, false);
  }

  private updateAmbientWildlife(
    dt: number,
    agents: readonly AgentState[],
    map: WorldMap,
    rng: SeededRandom,
    isNight: boolean,
    weather: WeatherKind,
  ): void {
    for (const c of this.ambient) {
      c.phase += dt * 3.4;

      if (c.kind === 'bird') {
        c.active = weather !== 'storm';
        if (!c.active) continue;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (rng.chance(0.015)) {
          const turn = rng.range(-0.5, 0.5);
          const nx = c.vx * Math.cos(turn) - c.vy * Math.sin(turn);
          const ny = c.vx * Math.sin(turn) + c.vy * Math.cos(turn);
          c.vx = nx;
          c.vy = ny;
        }
        if (c.x < 24) c.x = WORLD_WIDTH_PX - 32;
        if (c.x > WORLD_WIDTH_PX - 24) c.x = 32;
        if (c.y < 96) c.y = WORLD_HEIGHT_PX - 32;
        if (c.y > WORLD_HEIGHT_PX - 24) c.y = 104;
      } else if (c.kind === 'insect') {
        c.active = !isNight && weather !== 'rain' && weather !== 'storm';
        if (!c.active) continue;
        c.x = c.homeX + Math.sin(c.phase * 0.8) * 14;
        c.y = c.homeY + Math.cos(c.phase * 1.1) * 10;
      } else if (c.kind === 'firefly') {
        c.active = isNight && weather !== 'storm';
        if (!c.active) continue;
        c.x = c.homeX + Math.sin(c.phase * 0.55) * 18;
        c.y = c.homeY + Math.cos(c.phase * 0.75) * 12;
      } else if (c.kind === 'critter') {
        c.active = weather !== 'storm';
        if (!c.active) continue;
        // Scurry away from approaching agents
        let startled = false;
        for (const ag of agents) {
          const d = Math.hypot(ag.x - c.x, ag.y - c.y);
          if (d < 42 && d > 0.1) {
            c.vx = ((c.x - ag.x) / d) * 38;
            c.vy = ((c.y - ag.y) / d) * 38;
            startled = true;
            break;
          }
        }
        if (!startled && rng.chance(0.04)) {
          const a = rng.range(0, Math.PI * 2);
          c.vx = Math.cos(a) * 12;
          c.vy = Math.sin(a) * 12;
        } else if (!startled) {
          c.vx *= 0.9;
          c.vy *= 0.9;
        }
        const nx = c.x + c.vx * dt;
        const ny = c.y + c.vy * dt;
        if (isPositionClear(map, nx, ny, 3) && !map.isInCave(nx, ny)) {
          c.x = nx;
          c.y = ny;
        } else {
          c.vx = -c.vx;
          c.vy = -c.vy;
        }
      }
    }
  }

  private moveAnimalToward(
    animal: WildlifeState,
    tx: number,
    ty: number,
    speed: number,
    map: WorldMap,
    dt: number,
    allowCave: boolean,
  ): void {
    const dx = tx - animal.x;
    const dy = ty - animal.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      animal.vx = 0;
      animal.vy = 0;
      return;
    }

    const nx = (dx / dist) * speed * dt;
    const ny = (dy / dist) * speed * dt;
    const nextX = animal.x + nx;
    const nextY = animal.y + ny;

    let finalX = animal.x;
    let finalY = animal.y;

    if (isPositionClear(map, nextX, animal.y, 6) && (allowCave || !map.isInCave(nextX, animal.y))) {
      finalX = nextX;
    }
    if (isPositionClear(map, finalX, nextY, 6) && (allowCave || !map.isInCave(finalX, nextY))) {
      finalY = nextY;
    }

    animal.vx = (finalX - animal.x) / Math.max(dt, 0.0001);
    animal.vy = (finalY - animal.y) / Math.max(dt, 0.0001);
    animal.x = finalX;
    animal.y = finalY;

    if (Math.hypot(animal.vx, animal.vy) > 2) {
      animal.facing = directionFromVector(animal.vx, animal.vy, animal.facing);
    } else {
      animal.stateTimer = 0; // pick new wander goal if blocked
    }
  }
}
