import { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/SeededRandom';
import { directionFromVector, isPositionClear } from '../navigation/Steering';
import {
  AgentState,
  SimulationClockSnapshot,
  WildlifeKind,
  WildlifeState,
  WorldObject,
} from '../types';
import { TILE_SIZE, WorldMap } from '../world/WorldMap';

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
  { id: 'cat-1', kind: 'predator_cat', label: 'Saber-Tooth Stalker', tileX: 54, tileY: 41, speed: 46 },
  { id: 'hyena-1', kind: 'predator_hyena', label: 'Cave Hyena', tileX: 50, tileY: 32, speed: 42 },
];

export class WildlifeSystem {
  private animals: WildlifeState[] = [];
  private nextCarcassId = 1;

  constructor(map: WorldMap, rng: SeededRandom) {
    this.reset(map, rng);
  }

  reset(map: WorldMap, rng: SeededRandom): void {
    this.nextCarcassId = 1;
    this.animals = INITIAL_WILDLIFE_SPECS.map((spec) => {
      const safe = this.findSafeOutdoorTile(map, spec.tileX, spec.tileY);
      const wx = safe.x * TILE_SIZE + TILE_SIZE / 2;
      const wy = safe.y * TILE_SIZE + TILE_SIZE / 2;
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
        homeX: wx,
        homeY: wy,
        goalX: wx,
        goalY: wy,
      };
    });
  }

  private findSafeOutdoorTile(map: WorldMap, tx: number, ty: number): { x: number; y: number } {
    for (let r = 0; r <= 6; r++) {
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
      label: `Hunted ${prey.label} Meat`,
      x: prey.x,
      y: prey.y,
      tileX: tile.x,
      tileY: tile.y,
      interactRadius: 24,
      collidable: false,
      footprintTiles: [],
      interactive: true,
      quantity: 2,
      maxQuantity: 2,
      regrowTimer: 0,
      occupiedBy: null,
      active: true,
      insideCave: false,
    };
    objects.push(carcass);
    return carcass;
  }

  update(
    dt: number,
    agents: readonly AgentState[],
    objects: WorldObject[],
    map: WorldMap,
    rng: SeededRandom,
    eventBus: EventBus,
    clock: SimulationClockSnapshot,
  ): void {
    for (const animal of this.animals) {
      if (!animal.alive) {
        animal.respawnTimer -= dt;
        if (animal.respawnTimer <= 0) {
          animal.alive = true;
          animal.x = animal.homeX;
          animal.y = animal.homeY;
          animal.state = 'wandering';
          animal.stateTimer = 3;
          animal.goalX = animal.homeX;
          animal.goalY = animal.homeY;
        }
        continue;
      }

      animal.stateTimer -= dt;

      if (animal.role === 'prey') {
        this.updatePrey(animal, agents, map, rng, dt);
      } else {
        this.updatePredator(animal, agents, objects, map, rng, eventBus, clock, dt);
      }
    }
  }

  private updatePrey(
    prey: WildlifeState,
    agents: readonly AgentState[],
    map: WorldMap,
    rng: SeededRandom,
    dt: number,
  ): void {
    // Check for nearby predator or sprinting hominin
    let threat: { x: number; y: number } | null = null;
    for (const other of this.animals) {
      if (other.alive && other.role === 'predator' && Math.hypot(other.x - prey.x, other.y - prey.y) < 88) {
        threat = other;
        break;
      }
    }
    if (!threat) {
      for (const ag of agents) {
        const d = Math.hypot(ag.x - prey.x, ag.y - prey.y);
        if (d < (ag.posture === 'run' || ag.activity === 'hunt_prey' ? 76 : 44)) {
          threat = ag;
          break;
        }
      }
    }

    if (threat) {
      prey.state = 'fleeing';
      prey.stateTimer = 2.4;
      const dx = prey.x - threat.x;
      const dy = prey.y - threat.y;
      const mag = Math.hypot(dx, dy) || 1;
      prey.goalX = prey.x + (dx / mag) * 90;
      prey.goalY = prey.y + (dy / mag) * 90;
    } else if (prey.stateTimer <= 0) {
      if (prey.state === 'grazing') {
        prey.state = 'wandering';
        prey.stateTimer = rng.range(3, 6);
        const angle = rng.range(0, Math.PI * 2);
        prey.goalX = prey.homeX + Math.cos(angle) * rng.range(30, 110);
        prey.goalY = prey.homeY + Math.sin(angle) * rng.range(25, 85);
      } else {
        prey.state = 'grazing';
        prey.stateTimer = rng.range(3.5, 7);
      }
    }

    if (prey.state === 'grazing') {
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
  ): void {
    if (pred.state === 'fleeing' && pred.stateTimer > 0) {
      this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 1.45, map, dt, false);
      return;
    }

    // Never target hominins safely inside the cave!
    let nearestOutdoorAgent: AgentState | null = null;
    let bestAgentDist = 115;
    for (const ag of agents) {
      if (ag.inCave || map.isInCave(ag.x, ag.y)) continue;
      const d = Math.hypot(ag.x - pred.x, ag.y - pred.y);
      if (d < bestAgentDist) {
        bestAgentDist = d;
        nearestOutdoorAgent = ag;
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
          'environment',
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
        eventBus.emit(
          clock,
          'environment',
          `${nearestOutdoorAgent.name} was mauled by a ${pred.label.toLowerCase()}!`,
          nearestOutdoorAgent.id,
          nearestOutdoorAgent.name,
          pred.id,
        );
      }
      return;
    }

    // Scavenger hyena feeds on offered or abandoned fallen bodies outdoors
    if (pred.kind === 'predator_hyena') {
      const body = objects.find(
        (o) => o.kind === 'fallen_body' && o.active && !map.isInCave(o.x, o.y),
      );
      if (body) {
        pred.state = 'stalking';
        pred.goalX = body.x;
        pred.goalY = body.y;
        const bodyDist = Math.hypot(body.x - pred.x, body.y - pred.y);
        if (bodyDist < 20) {
          body.quantity -= dt * 0.2;
          pred.vx = 0;
          pred.vy = 0;
          if (body.quantity <= 0) {
            body.active = false;
            body.kind = 'animal_bones';
            body.label = `Remains of ${body.deceasedName ?? 'ancestor'}`;
            body.active = true;
            eventBus.emit(
              clock,
              'environment',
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

    // Otherwise stalk outdoor prey occasionally
    const prey = this.getNearestPrey(pred.x, pred.y, 130);
    if (prey) {
      pred.state = 'stalking';
      pred.goalX = prey.x;
      pred.goalY = prey.y;
      if (Math.hypot(prey.x - pred.x, prey.y - pred.y) < 16) {
        this.killPreyAndSpawnCarcass(prey.id, objects, map);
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
      pred.goalX = pred.homeX + Math.cos(angle) * rng.range(40, 130);
      pred.goalY = pred.homeY + Math.sin(angle) * rng.range(30, 95);
    }

    if (pred.state === 'grazing') {
      pred.vx = 0;
      pred.vy = 0;
      return;
    }

    this.moveAnimalToward(pred, pred.goalX, pred.goalY, pred.speed * 0.7, map, dt, false);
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
