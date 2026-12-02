import { getAnimalSpeciesKey, getHuntingExperience } from '../ai/AgentKnowledge';
import { SeededRandom } from '../core/SeededRandom';
import { AgentState, CarriedItemType, WeatherKind, WildlifeState, WorldObject, WorldObjectPhysical } from '../types';
import { WildlifeSystem } from '../wildlife/WildlifeSystem';
import { WorldMap } from './WorldMap';
import { makeObject } from './WorldObjects';

export interface ConsumptionOutcome {
  consumed: boolean;
  message: string;
  sickened: boolean;
  nourished: boolean;
  hydrated: boolean;
}

export interface CombinationOutcome {
  eventType: 'tool' | 'fire' | 'shelter' | 'fuel' | 'cook' | 'forage' | 'craft' | 'none';
  message: string;
  createdObject?: WorldObject;
}

export const CARRIED_PHYSICAL: Record<Exclude<CarriedItemType, null>, WorldObjectPhysical> = {
  berry: { nutrition: 38, hydration: 8, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'berry', hard: false, flammable: true },
  fruit: { nutrition: 44, hydration: 12, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'fruit', hard: false, flammable: false },
  root: { nutrition: 42, hydration: 6, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'root', hard: false, flammable: false },
  nut: { nutrition: 42, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'nut', hard: false, flammable: true },
  mushroom: { nutrition: 34, hydration: 6, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'mushroom', hard: false, flammable: false },
  meat: { nutrition: 62, hydration: 5, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'meat', hard: false, flammable: false },
  stone: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'stone', hard: true, flammable: false },
  flint: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'flint', hard: true, flammable: false },
  stone_tool: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'stone_tool', hard: true, flammable: false },
  branch: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'branch', hard: false, flammable: true },
  leaves: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 1.5, warmth: 2, portableItem: 'leaves', hard: false, flammable: true },
  mud: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'mud', hard: false, flammable: false },
  reeds: { nutrition: 0, hydration: 2, toxicity: 0, restRecovery: 0.5, warmth: 0, portableItem: 'reeds', hard: false, flammable: true },
  bone: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'bone', hard: true, flammable: false },
  body: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'body', hard: false, flammable: false },
};

export function applyConsumptionPhysics(
  agent: AgentState,
  targetObj?: WorldObject,
  map?: WorldMap,
): ConsumptionOutcome {
  // 1. Direct consumption from an environmental object (water, spring, bush, fruit tree, mushroom, carcass)
  if (targetObj && targetObj.active && targetObj.quantity > 0) {
    const p = targetObj.physical;
    if (p.toxicity > 0) {
      targetObj.quantity -= 1;
      agent.sicknessTimer = Math.max(agent.sicknessTimer, 18);
      agent.health = Math.max(0, agent.health - Math.round(p.toxicity * 0.45));
      agent.needs.energy = Math.max(0, agent.needs.energy - 10);
      agent.needs.safety = Math.max(0, agent.needs.safety - 16);
      return {
        consumed: true,
        sickened: true,
        nourished: false,
        hydrated: false,
        message: `${agent.name} tasted ${targetObj.label} and grew ill from its toxins!`,
      };
    }

    if (p.hydration > 0 && p.nutrition <= 4) {
      agent.needs.thirst = Math.max(0, agent.needs.thirst - p.hydration);
      agent.needs.energy = Math.min(100, agent.needs.energy + 4);
      if (targetObj.kind === 'spring_pool') {
        targetObj.quantity = Math.max(1, targetObj.quantity - 1);
      }
      return {
        consumed: true,
        sickened: false,
        nourished: false,
        hydrated: true,
        message: `${agent.name} drank clear water at ${targetObj.label}.`,
      };
    }

    if (p.nutrition > 0) {
      targetObj.quantity -= 1;
      if (targetObj.kind === 'meat_carcass' && targetObj.quantity <= 0) {
        targetObj.active = false;
      }
      const needsToolEfficiency =
        targetObj.kind === 'wild_nuts' ||
        targetObj.kind === 'tuber_patch' ||
        targetObj.kind === 'meat_carcass';
      const bareHandedPenalty = needsToolEfficiency && !agent.hasTool;
      const effectiveNutrition = bareHandedPenalty ? Math.max(12, Math.round(p.nutrition * 0.55)) : p.nutrition;
      agent.needs.hunger = Math.max(0, agent.needs.hunger - effectiveNutrition);
      agent.needs.thirst = Math.max(0, agent.needs.thirst - p.hydration);
      agent.needs.energy = bareHandedPenalty
        ? Math.max(0, agent.needs.energy - 3)
        : Math.min(100, agent.needs.energy + (needsToolEfficiency ? 8 : 6));
      return {
        consumed: true,
        sickened: false,
        nourished: true,
        hydrated: p.hydration > 0,
        message: bareHandedPenalty
          ? `${agent.name} struggled bare-handed with ${targetObj.label} and salvaged a small bite.`
          : `${agent.name} ate directly from ${targetObj.label}.`,
      };
    }

    return {
      consumed: false,
      sickened: false,
      nourished: false,
      hydrated: false,
      message: `${agent.name} tried biting ${targetObj.label}, but it was inedible.`,
    };
  }

  // 2. River/lake edge water physics: standing on SHORE, MUD_BANK, or SHALLOW_WATER allows drinking
  if (!targetObj && agent.targetSpeciesKey === 'env:water' && map) {
    const tile = map.worldToTile(agent.x, agent.y);
    const t = map.getTile(tile.x, tile.y);
    if (t === 'SHORE' || t === 'MUD_BANK' || t === 'SHALLOW_WATER') {
      agent.needs.thirst = Math.max(0, agent.needs.thirst - 58);
      agent.needs.energy = Math.min(100, agent.needs.energy + 4);
      return {
        consumed: true,
        sickened: false,
        nourished: false,
        hydrated: true,
        message: `${agent.name} drank clear water from the shoreline.`,
      };
    }
  }

  // 3. Consuming an item currently carried in hand
  if (agent.carrying) {
    const p = CARRIED_PHYSICAL[agent.carrying];
    if (p.nutrition > 0 || p.hydration > 0) {
      const foodName = agent.carrying;
      agent.needs.hunger = Math.max(0, agent.needs.hunger - p.nutrition);
      agent.needs.thirst = Math.max(0, agent.needs.thirst - p.hydration);
      agent.needs.energy = Math.min(100, agent.needs.energy + 7);
      agent.carrying = agent.hasTool ? 'stone_tool' : null;
      agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
      return {
        consumed: true,
        sickened: false,
        nourished: true,
        hydrated: p.hydration > 0,
        message: `${agent.name} ate carried ${foodName}.`,
      };
    }
    return {
      consumed: false,
      sickened: false,
      nourished: false,
      hydrated: false,
      message: `${agent.name} tested carried ${agent.carrying}, finding it inedible.`,
    };
  }

  return {
    consumed: false,
    sickened: false,
    nourished: false,
    hydrated: false,
    message: `${agent.name} found nothing edible to consume.`,
  };
}

function isHardKnappingMaterial(item: CarriedItemType): boolean {
  return item === 'stone' || item === 'flint';
}

function isHardKnappingTarget(kind: WorldObject['kind']): boolean {
  return kind === 'stone' || kind === 'flint_deposit' || kind === 'large_rock';
}

function isFlammableFuel(item: CarriedItemType): boolean {
  return item === 'branch' || item === 'leaves' || item === 'reeds';
}

export function applyCombinationPhysics(
  agent: AgentState,
  targetObj: WorldObject | undefined,
  objects: WorldObject[],
  map: WorldMap,
  nextIdCounter: () => number,
): CombinationOutcome {
  if (!targetObj || !targetObj.active) {
    return { eventType: 'none', message: `${agent.name} experimented empty-handed.` };
  }

  const carried = agent.carrying;

  // 1. Hard stone / flint + stone / flint_deposit / large_rock => Flaked Sharp Stone Tool
  if ((isHardKnappingMaterial(carried) || (!carried && !agent.hasTool)) && isHardKnappingTarget(targetObj.kind)) {
    if (targetObj.kind === 'stone') {
      targetObj.active = false;
      targetObj.quantity = 0;
      targetObj.occupiedBy = null;
    } else if (targetObj.kind === 'flint_deposit' && targetObj.quantity > 0) {
      targetObj.quantity -= 1;
    }
    agent.hasTool = true;
    agent.carrying = 'stone_tool';
    agent.carriedSpeciesKey = 'mat:stone_tool';
    return {
      eventType: 'tool',
      message: `${agent.name} struck stone against ${targetObj.label} and chipped a sharp edge!`,
    };
  }

  // 1b. Animal bone + stone/flint/large_rock => Sharp Bone Implement
  if (
    ((carried === 'bone' && isHardKnappingTarget(targetObj.kind)) ||
      ((isHardKnappingMaterial(carried) || carried === 'stone_tool') && targetObj.kind === 'animal_bones')) &&
    !agent.hasTool
  ) {
    agent.hasTool = true;
    agent.carrying = 'stone_tool';
    agent.carriedSpeciesKey = 'mat:stone_tool';
    return {
      eventType: 'tool',
      message: `${agent.name} shaped bone against stone into a sharp point!`,
    };
  }

  // 2. Hard flint/stone/tool + Dry Branch/Leaves/Dead Tree/Leaf Hollow => Spark & Campfire
  if (
    ((isHardKnappingMaterial(carried) || carried === 'stone_tool') &&
      (targetObj.kind === 'branch' ||
        targetObj.kind === 'dry_leaves' ||
        targetObj.kind === 'dead_tree' ||
        targetObj.kind === 'leaf_shelter')) ||
    (isFlammableFuel(carried) && isHardKnappingTarget(targetObj.kind))
  ) {
    const nearbyFire = objects.find(
      (o) => o.kind === 'campfire' && o.active && Math.hypot(o.x - targetObj.x, o.y - targetObj.y) < 110,
    );
    if (!nearbyFire) {
      if (targetObj.kind === 'branch') {
        targetObj.active = false;
        targetObj.quantity = 0;
        targetObj.occupiedBy = null;
      } else if (targetObj.kind === 'dry_leaves' || targetObj.kind === 'dead_tree') {
        targetObj.quantity = Math.max(0, targetObj.quantity - 1);
      }
      if (isFlammableFuel(carried)) {
        agent.carrying = agent.hasTool ? 'stone_tool' : null;
        agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
      }
      const tile = map.worldToTile(targetObj.x, targetObj.y);
      const fireObj = makeObject(`campfire-${nextIdCounter()}`, 'campfire', 'Sparked Campfire', tile.x, tile.y, {
        speciesKey: 'env:fire',
        interactRadius: 30,
        fuel: 145,
        insideCave: map.isInCave(targetObj.x, targetObj.y),
        biome: map.getBiome(tile.x, tile.y),
      });
      objects.push(fireObj);
      return {
        eventType: 'fire',
        createdObject: fireObj,
        message: `${agent.name} struck sparks into dry tinder and ignited a flickering fire!`,
      };
    }
  }

  // 3. Branch/Leaves/Reeds + Campfire => Refuel fire
  if (isFlammableFuel(carried) && targetObj.kind === 'campfire') {
    targetObj.fuel = Math.min(240, (targetObj.fuel ?? 80) + 75);
    agent.carrying = agent.hasTool ? 'stone_tool' : null;
    agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
    return {
      eventType: 'fuel',
      message: `${agent.name} fed ${carried} into the fire, brightening its warmth.`,
    };
  }

  // 4. Food + Campfire => Roasted / Seared Meal (higher nourishment)
  if (
    (carried === 'meat' || carried === 'root' || carried === 'mushroom' || carried === 'fruit') &&
    targetObj.kind === 'campfire'
  ) {
    const baseNut = CARRIED_PHYSICAL[carried].nutrition;
    agent.needs.hunger = Math.max(0, agent.needs.hunger - (baseNut + 14));
    agent.needs.energy = Math.min(100, agent.needs.energy + 12);
    agent.carrying = agent.hasTool ? 'stone_tool' : null;
    agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
    return {
      eventType: 'cook',
      message: `${agent.name} roasted ${carried} over the fire and ate warmly.`,
    };
  }

  // 5. Fallen Log inspection/prying => hidden grubs or dry branch (stone tool extracts cleanly)
  if (targetObj.kind === 'fallen_log' && targetObj.quantity > 0) {
    targetObj.quantity -= 1;
    if (targetObj.hiddenYield === 'grubs' || agent.needs.hunger > 45) {
      const grubGain = agent.hasTool ? 28 : 12;
      agent.needs.hunger = Math.max(0, agent.needs.hunger - grubGain);
      agent.needs.energy = agent.hasTool
        ? Math.min(100, agent.needs.energy + 4)
        : Math.max(0, agent.needs.energy - 5);
      return {
        eventType: 'forage',
        message: agent.hasTool
          ? `${agent.name} pried open ${targetObj.label} with a stone tool and harvested rich bark grubs!`
          : `${agent.name} scraped ${targetObj.label} bare-handed for a few small bark grubs.`,
      };
    }
    agent.carrying = 'branch';
    agent.carriedSpeciesKey = 'mat:dry_branch';
    return {
      eventType: 'forage',
      message: `${agent.name} pulled a sturdy dry branch from ${targetObj.label}.`,
    };
  }

  // 6. Branch/Leaves/Reeds + Branch/Leaves/Reeds => Woven Shelter Hollow
  if (
    isFlammableFuel(carried) &&
    (targetObj.kind === 'branch' || targetObj.kind === 'dry_leaves' || targetObj.kind === 'reed_clump')
  ) {
    const nearbyShelter = objects.find(
      (o) =>
        (o.kind === 'leaf_shelter' || o.kind === 'cave_shelter') &&
        o.active &&
        Math.hypot(o.x - targetObj.x, o.y - targetObj.y) < 75,
    );
    if (!nearbyShelter) {
      if (targetObj.kind === 'branch') {
        targetObj.active = false;
        targetObj.quantity = 0;
      } else {
        targetObj.quantity = Math.max(0, targetObj.quantity - 1);
      }
      targetObj.occupiedBy = null;
      agent.carrying = agent.hasTool ? 'stone_tool' : null;
      agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
      const tile = map.worldToTile(targetObj.x, targetObj.y);
      const shelterObj = makeObject(
        `shelter-built-${nextIdCounter()}`,
        'leaf_shelter',
        'Woven Branch Hollow',
        tile.x,
        tile.y,
        {
          speciesKey: 'obj:leaf_hollow',
          interactRadius: 24,
          insideCave: map.isInCave(targetObj.x, targetObj.y),
          biome: map.getBiome(tile.x, tile.y),
        },
      );
      objects.push(shelterObj);
      return {
        eventType: 'shelter',
        createdObject: shelterObj,
        message: `${agent.name} wove branches and foliage into a sheltered resting hollow.`,
      };
    }
  }

  // 7. Mud + Leaf Shelter => Reinforced Warm Shelter
  if (carried === 'mud' && targetObj.kind === 'leaf_shelter') {
    targetObj.physical.restRecovery = Math.min(9.5, targetObj.physical.restRecovery + 1.2);
    targetObj.physical.warmth = Math.min(18, targetObj.physical.warmth + 4);
    agent.carrying = agent.hasTool ? 'stone_tool' : null;
    agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
    return {
      eventType: 'craft',
      message: `${agent.name} packed clay mud around ${targetObj.label} to block drafts.`,
    };
  }

  return {
    eventType: 'none',
    message: `${agent.name} tested ${carried ?? 'hands'} against ${targetObj.label} without lasting change.`,
  };
}

export interface WildlifeContactResult {
  outcome: 'hunted' | 'deterred' | 'mauled' | 'escaped';
  message: string;
  cooperatingPeerIds: string[];
}

export function applyWildlifeContactPhysics(
  agent: AgentState,
  animal: WildlifeState,
  objects: WorldObject[],
  map: WorldMap,
  wildlife: WildlifeSystem,
  allAgents: readonly AgentState[] = [],
  rng?: SeededRandom,
): WildlifeContactResult {
  const dist = Math.hypot(animal.x - agent.x, animal.y - agent.y);
  if (!animal.alive || dist > 64) {
    agent.needs.energy = Math.max(0, agent.needs.energy - 4);
    return {
      outcome: 'escaped',
      message: `${animal.label} slipped out of reach.`,
      cooperatingPeerIds: [],
    };
  }

  const allies = allAgents.filter(
    (peer) =>
      peer.id !== agent.id &&
      peer.posture !== 'sleep' &&
      Math.hypot(peer.x - animal.x, peer.y - animal.y) <= 95,
  );
  const activeHunterAllies = allies.filter(
    (p) =>
      p.activity === 'confront' ||
      p.activity === 'hunt_prey' ||
      p.activity === 'deter_predator' ||
      p.hasTool,
  ).length;
  const allyIds = allies.map((p) => p.id);
  const exp = getHuntingExperience(agent, getAnimalSpeciesKey(animal));

  if (animal.role === 'prey') {
    // Armed hunters at close sharp-stone strike distance bring down prey reliably;
    // bare-handed or distant lunges depend on experience, stealth, agility, and group cooperation
    if (agent.hasTool && dist <= 34) {
      wildlife.killPreyAndSpawnCarcass(animal.id, objects, map);
      agent.carrying = 'meat';
      agent.carriedSpeciesKey = 'food:meat';
      return {
        outcome: 'hunted',
        message:
          allyIds.length > 0
            ? `${agent.name} and ${allies.map((a) => a.name).join(', ')} brought down a ${animal.label.toLowerCase()} together!`
            : `${agent.name} brought down a ${animal.label.toLowerCase()}!`,
        cooperatingPeerIds: allyIds,
      };
    }

    const baseEase =
      (animal.kind === 'prey_rabbit'
        ? 0.28
        : animal.kind === 'prey_deer'
          ? 0.24
          : animal.kind === 'prey_boar'
            ? 0.26
            : 0.36) * (agent.hasTool ? 1.0 : 0.55);
    const toolBonus = agent.hasTool ? 0.38 : 0;
    const expBonus = Math.min(0.28, exp.trials * 0.07);
    const allyBonus = Math.min(0.45, allies.length * 0.22 + activeHunterAllies * 0.14);
    const rangePenalty = dist > 38 ? 0.22 : dist > 26 ? 0.08 : 0;
    const fatiguePenalty = agent.needs.energy < 25 || agent.health < 40 ? 0.15 : 0;
    const stealthBonus = agent.posture !== 'run' ? 0.1 : 0;
    const successProb = Math.max(
      0.06,
      Math.min(0.95, baseEase + toolBonus + expBonus + allyBonus + stealthBonus - rangePenalty - fatiguePenalty),
    );
    const roll = rng ? rng.next() : 0.45;

    if (roll < successProb) {
      wildlife.killPreyAndSpawnCarcass(animal.id, objects, map);
      agent.carrying = 'meat';
      agent.carriedSpeciesKey = 'food:meat';
      return {
        outcome: 'hunted',
        message:
          allyIds.length > 0
            ? `${agent.name} worked with ${allies.map((a) => a.name).join(', ')} to catch a ${animal.label.toLowerCase()}!`
            : `${agent.name} cornered and caught a ${animal.label.toLowerCase()}!`,
        cooperatingPeerIds: allyIds,
      };
    }

    agent.needs.energy = Math.max(0, agent.needs.energy - (agent.hasTool ? 6 : 10));
    if (!agent.hasTool && allies.length === 0 && dist <= 34 && (animal.kind === 'prey_boar' || animal.kind === 'prey_deer')) {
      agent.health = Math.max(0, agent.health - 9);
      agent.needs.safety = Math.max(0, agent.needs.safety - 14);
      return {
        outcome: 'mauled',
        message: `${agent.name} tried tackling a ${animal.label.toLowerCase()} bare-handed without a tool and took a bruise!`,
        cooperatingPeerIds: [],
      };
    }

    return {
      outcome: 'escaped',
      message: `${animal.label} bounded away from ${agent.name}.`,
      cooperatingPeerIds: [],
    };
  }

  // Predator encounter: tools, campfire warmth, and group allies deter predators; solo unarmed is mauled
  const nearFire = objects.some(
    (o) => o.kind === 'campfire' && o.active && (o.fuel ?? 0) > 0 && Math.hypot(o.x - agent.x, o.y - agent.y) < 92,
  );
  if (agent.hasTool || nearFire || allies.length >= 2) {
    wildlife.scarePredator(animal.id, agent.x, agent.y);
    if (!agent.hasTool && !nearFire) {
      // Unarmed group stand can still leave a light scratch on the front defender
      agent.health = Math.max(0, agent.health - 5);
    }
    return {
      outcome: 'deterred',
      message:
        allyIds.length > 0
          ? `${agent.name} and ${allies.map((a) => a.name).join(', ')} stood together and drove off ${animal.label}!`
          : `${agent.name} drove off ${animal.label}${nearFire ? ' near the fire' : ' with a sharp stone tool'}!`,
      cooperatingPeerIds: allyIds,
    };
  }

  agent.health = Math.max(0, agent.health - 18);
  agent.needs.safety = Math.max(0, agent.needs.safety - 25);
  return {
    outcome: 'mauled',
    message: `${agent.name} was clawed while confronting ${animal.label} alone without a tool!`,
    cooperatingPeerIds: [],
  };
}

export function stepWorldFirePhysics(
  objects: WorldObject[],
  dt: number,
  weather: WeatherKind = 'clear',
): void {
  for (const obj of objects) {
    if (obj.kind === 'campfire' && obj.active) {
      const weatherDrain =
        obj.insideCave
          ? 1.0
          : weather === 'storm'
            ? 1.85
            : weather === 'rain'
              ? 1.45
              : weather === 'windy'
                ? 1.2
                : 1.0;
      obj.fuel = Math.max(0, (obj.fuel ?? 0) - dt * 0.45 * weatherDrain);
      if (obj.fuel <= 0) {
        obj.active = false;
        obj.quantity = 0;
      }
    } else if (obj.kind === 'meat_carcass' && obj.active) {
      obj.freshness = (obj.freshness ?? 220) - dt;
      if (obj.freshness <= 0) {
        obj.active = false;
        obj.quantity = 0;
        obj.occupiedBy = null;
      }
    }
  }
}
