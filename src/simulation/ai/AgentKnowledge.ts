import { ProtoKey } from '../communication/PrimalLanguage';
import {
  ActivityType,
  AgentKnowledgeState,
  AgentNeeds,
  AgentState,
  BiomeType,
  ExperienceBelief,
  ObservedPeerAction,
  RememberedPlace,
  WeatherKind,
  WildlifeState,
  WorldObject,
} from '../types';
import { WorldMap } from '../world/WorldMap';
import { recordAgentMemory } from './AgentMemory';

export const MAX_SPATIAL_MEMORY = 96;
export const MAX_BELIEFS = 96;
export const MAX_OBSERVED_ACTIONS = 20;
export const MAX_REMEMBERED_PLACES = 28;
export const MAX_LEARNED_BEHAVIORS = 36;

export interface OutcomeDeltas {
  hunger: number;
  thirst: number;
  energy: number;
  safety: number;
  social: number;
  curiosity: number;
  health: number;
  discoveredSpecial?: string;
}

export function createEmptyKnowledgeState(): AgentKnowledgeState {
  return {
    perceivedEntityIds: [],
    spatialMemory: {},
    beliefs: {},
    peerTrust: {},
    observedActions: [],
    discoveredWords: {},
    exploredCells: {},
    discoveredBiomes: {},
    rememberedPlaces: {},
    learnedBehaviors: [],
    vocalCounts: {},
    discoveriesCount: 0,
  };
}

export function getAnimalSpeciesKey(animal: WildlifeState): string {
  return `wild:${animal.kind}`;
}

export function getBeliefKey(action: ActivityType, speciesKey: string): string {
  return `${action}::${speciesKey}`;
}

export function getBelief(
  agent: AgentState,
  action: ActivityType,
  speciesKey: string,
): ExperienceBelief | undefined {
  return agent.knowledge.beliefs[getBeliefKey(action, speciesKey)];
}

/**
 * Computes learned hunting/combat familiarity strictly from this individual's
 * recorded experience on the target species (and generalized prey encounters).
 */
export function getHuntingExperience(
  agent: AgentState,
  speciesKey: string,
): { trials: number; combatTrials: number; avgHealthDelta: number; avgSafetyDelta: number } {
  const confront = getBelief(agent, 'confront', speciesKey);
  const hunt = getBelief(agent, 'hunt_prey', speciesKey);
  const deter = getBelief(agent, 'deter_predator', speciesKey);
  const combatTrials = (confront?.trials ?? 0) + (hunt?.trials ?? 0) + (deter?.trials ?? 0);

  let totalWildTrials = combatTrials;
  for (const b of Object.values(agent.knowledge.beliefs)) {
    if (
      b.speciesKey !== speciesKey &&
      b.speciesKey.startsWith('wild:') &&
      (b.action === 'confront' || b.action === 'hunt_prey')
    ) {
      totalWildTrials += Math.min(3, b.trials);
    }
  }

  return {
    trials: totalWildTrials,
    combatTrials,
    avgHealthDelta: hunt?.avgHealthDelta ?? confront?.avgHealthDelta ?? 0,
    avgSafetyDelta: hunt?.avgSafetyDelta ?? confront?.avgSafetyDelta ?? 0,
  };
}

function classifyRememberedPlace(obj: WorldObject): RememberedPlace['category'] | null {
  if (obj.kind === 'cave_shelter' || obj.kind === 'leaf_shelter') return 'cave';
  if (obj.kind === 'water_spot' || obj.kind === 'spring_pool') return 'water';
  if (obj.kind === 'campfire') return 'landmark';
  if (
    obj.kind === 'berry_bush' ||
    obj.kind === 'fruit_tree' ||
    obj.kind === 'mushroom_patch' ||
    obj.kind === 'wild_roots' ||
    obj.kind === 'tuber_patch' ||
    obj.kind === 'wild_nuts' ||
    obj.kind === 'flint_deposit' ||
    obj.kind === 'fallen_log'
  ) {
    return 'resource';
  }
  return null;
}

/**
 * Updates an agent's sensory perception from nearby objects, wildlife, and peers.
 * Agents start with zero global knowledge and only remember what enters sensory range.
 */
export function updateAgentPerception(
  agent: AgentState,
  objects: readonly WorldObject[],
  wildlife: readonly WildlifeState[],
  agents: readonly AgentState[],
  simSeconds: number,
  isNight: boolean,
  weather: WeatherKind = 'clear',
  map?: WorldMap,
): void {
  let baseVision = isNight ? 94 : 155;
  if (weather === 'storm') baseVision = Math.min(baseVision, 108);
  else if (weather === 'rain') baseVision = Math.min(baseVision, 126);

  if (map && !isNight && weather !== 'storm') {
    const t = map.worldToTile(agent.x, agent.y);
    const biome = map.getBiome(t.x, t.y);
    if (map.getElevation(t.x, t.y) >= 0.55 || biome === 'rocky_hills' || biome === 'rocky_terrain') {
      baseVision += 22;
    }
  }

  const nearFire = objects.some(
    (o) => o.kind === 'campfire' && o.active && Math.hypot(o.x - agent.x, o.y - agent.y) < 88,
  );
  const visionRadius = nearFire ? Math.max(baseVision, 130) : baseVision;

  const perceivedIds: string[] = [];
  const knowledge = agent.knowledge;

  // Mark current 64px exploration sector and biome as visited
  const sectorKey = `${Math.floor(agent.x / 64)},${Math.floor(agent.y / 64)}`;
  knowledge.exploredCells[sectorKey] = simSeconds;

  if (map) {
    const curBiome: BiomeType = map.getBiomeAtWorld(agent.x, agent.y);
    if (curBiome !== 'horizon' && knowledge.discoveredBiomes[curBiome] === undefined) {
      knowledge.discoveredBiomes[curBiome] = simSeconds;
    }
  }

  for (const obj of objects) {
    if (!obj.interactive && obj.kind !== 'campfire') continue;
    if (!obj.active && knowledge.spatialMemory[obj.id]) {
      knowledge.spatialMemory[obj.id].alive = false;
      continue;
    }
    if (!obj.active) continue;

    const dist = Math.hypot(obj.x - agent.x, obj.y - agent.y);
    // Wall occlusion: cannot perceive deep cave items from outdoors or vice versa at long range
    if (obj.insideCave !== agent.inCave && dist > 86) continue;
    if (dist > visionRadius) continue;

    perceivedIds.push(obj.id);
    knowledge.spatialMemory[obj.id] = {
      id: obj.id,
      category: 'object',
      speciesKey: obj.speciesKey,
      label: obj.label,
      x: obj.x,
      y: obj.y,
      lastSeenSimTime: simSeconds,
      alive: obj.quantity > 0,
    };

    const placeCat = classifyRememberedPlace(obj);
    if (placeCat && obj.quantity > 0) {
      const placeBiome: BiomeType =
        obj.biome ?? (map ? map.getBiomeAtWorld(obj.x, obj.y) : 'forest_clearing');
      knowledge.rememberedPlaces[obj.id] = {
        id: obj.id,
        label: obj.label,
        category: placeCat,
        biome: placeBiome,
        x: obj.x,
        y: obj.y,
        simTime: simSeconds,
      };
    }
  }

  for (const animal of wildlife) {
    const dist = Math.hypot(animal.x - agent.x, animal.y - agent.y);
    if (!animal.alive) {
      if (knowledge.spatialMemory[animal.id]) {
        knowledge.spatialMemory[animal.id].alive = false;
      }
      continue;
    }
    if (dist > visionRadius + 16) continue;

    perceivedIds.push(animal.id);
    knowledge.spatialMemory[animal.id] = {
      id: animal.id,
      category: 'wildlife',
      speciesKey: getAnimalSpeciesKey(animal),
      label: animal.label,
      x: animal.x,
      y: animal.y,
      lastSeenSimTime: simSeconds,
      alive: true,
    };
  }

  for (const peer of agents) {
    if (peer.id === agent.id) continue;
    const dist = Math.hypot(peer.x - agent.x, peer.y - agent.y);
    if (dist > visionRadius + 20) continue;

    perceivedIds.push(peer.id);
    knowledge.spatialMemory[peer.id] = {
      id: peer.id,
      category: 'agent',
      speciesKey: 'agent:hominin',
      label: peer.name,
      x: peer.x,
      y: peer.y,
      lastSeenSimTime: simSeconds,
      alive: true,
    };

    // Observational learning: witness what nearby peers are actively doing and their apparent expression
    if (peer.phase === 'acting' && dist <= 140) {
      const targetSpecies = peer.targetSpeciesKey ?? 'env:self';
      const apparentOutcome: ObservedPeerAction['apparentOutcome'] =
        peer.sicknessTimer > 0 || peer.expression === 'afraid' || peer.expression === 'sad'
          ? 'negative'
          : peer.expression === 'happy' || peer.expression === 'focused'
            ? 'positive'
            : 'neutral';
      recordObservedPeerAction(agent, {
        peerId: peer.id,
        peerName: peer.name,
        activity: peer.activity,
        targetSpeciesKey: targetSpecies,
        apparentOutcome,
        observedAtSimTime: simSeconds,
      });
    }
  }

  knowledge.perceivedEntityIds = perceivedIds;
  pruneBoundedSpatialMemory(knowledge);
  pruneBoundedPlaces(knowledge);
}

function recordObservedPeerAction(agent: AgentState, obs: ObservedPeerAction): void {
  const existing = agent.knowledge.observedActions[0];
  if (
    existing &&
    existing.peerId === obs.peerId &&
    existing.activity === obs.activity &&
    existing.targetSpeciesKey === obs.targetSpeciesKey &&
    obs.observedAtSimTime - existing.observedAtSimTime < 5
  ) {
    existing.apparentOutcome = obs.apparentOutcome;
    return;
  }

  agent.knowledge.observedActions.unshift(obs);
  if (agent.knowledge.observedActions.length > MAX_OBSERVED_ACTIONS) {
    agent.knowledge.observedActions.length = MAX_OBSERVED_ACTIONS;
  }
}

function pruneBoundedSpatialMemory(knowledge: AgentKnowledgeState): void {
  const keys = Object.keys(knowledge.spatialMemory);
  if (keys.length <= MAX_SPATIAL_MEMORY) return;

  // Preserve remembered water, shelter, and food landmarks longer than incidental sightings
  keys.sort((a, b) => {
    const aImportant = knowledge.rememberedPlaces[a] ? 1 : 0;
    const bImportant = knowledge.rememberedPlaces[b] ? 1 : 0;
    if (aImportant !== bImportant) return aImportant - bImportant;
    return knowledge.spatialMemory[a].lastSeenSimTime - knowledge.spatialMemory[b].lastSeenSimTime;
  });
  const removeCount = keys.length - MAX_SPATIAL_MEMORY;
  for (let i = 0; i < removeCount; i++) {
    delete knowledge.spatialMemory[keys[i]];
  }
}

function pruneBoundedPlaces(knowledge: AgentKnowledgeState): void {
  const keys = Object.keys(knowledge.rememberedPlaces);
  if (keys.length <= MAX_REMEMBERED_PLACES) return;

  keys.sort(
    (a, b) => knowledge.rememberedPlaces[a].simTime - knowledge.rememberedPlaces[b].simTime,
  );
  const removeCount = keys.length - MAX_REMEMBERED_PLACES;
  for (let i = 0; i < removeCount; i++) {
    delete knowledge.rememberedPlaces[keys[i]];
  }
}

function addLearnedBehavior(agent: AgentState, behavior: string): void {
  if (!agent.knowledge.learnedBehaviors.includes(behavior)) {
    agent.knowledge.learnedBehaviors.unshift(behavior);
    if (agent.knowledge.learnedBehaviors.length > MAX_LEARNED_BEHAVIORS) {
      agent.knowledge.learnedBehaviors.length = MAX_LEARNED_BEHAVIORS;
    }
  }
}

/**
 * Updates an agent's individual experiential belief from the physiological and physical
 * outcome of an action it actually performed.
 */
export function learnFromOutcome(
  agent: AgentState,
  action: ActivityType,
  speciesKey: string,
  deltas: OutcomeDeltas,
  simSeconds: number,
): void {
  const key = getBeliefKey(action, speciesKey);
  const existing = agent.knowledge.beliefs[key];
  const prevTrials = existing?.trials ?? 0;
  const nextTrials = prevTrials + 1;
  const alpha = prevTrials === 0 ? 1 : Math.max(0.25, 1 / nextTrials);

  const blend = (prev: number, next: number) => prev * (1 - alpha) + next * alpha;

  const updated: ExperienceBelief = {
    action,
    speciesKey,
    trials: nextTrials,
    avgHungerDelta: blend(existing?.avgHungerDelta ?? 0, deltas.hunger),
    avgThirstDelta: blend(existing?.avgThirstDelta ?? 0, deltas.thirst),
    avgEnergyDelta: blend(existing?.avgEnergyDelta ?? 0, deltas.energy),
    avgSafetyDelta: blend(existing?.avgSafetyDelta ?? 0, deltas.safety),
    avgSocialDelta: blend(existing?.avgSocialDelta ?? 0, deltas.social),
    avgCuriosityDelta: blend(existing?.avgCuriosityDelta ?? 0, deltas.curiosity),
    avgHealthDelta: blend(existing?.avgHealthDelta ?? 0, deltas.health),
    lastTriedSimTime: simSeconds,
  };

  agent.knowledge.beliefs[key] = updated;
  pruneBoundedBeliefs(agent.knowledge);

  if (prevTrials === 0) {
    const meaningfulPositive =
      deltas.hunger <= -12 ||
      deltas.thirst <= -18 ||
      deltas.energy >= 12 ||
      deltas.safety >= 10 ||
      deltas.social >= 12 ||
      Boolean(deltas.discoveredSpecial);
    const meaningfulHarm = deltas.health <= -5 || deltas.safety <= -12;

    if (meaningfulPositive || meaningfulHarm) {
      agent.knowledge.discoveriesCount += 1;
      const summary = deltas.discoveredSpecial
        ? `Discovered ${deltas.discoveredSpecial}`
        : meaningfulHarm
          ? `Learned danger from ${action} on ${speciesKey}`
          : `Learned ${action} on ${speciesKey} helps survival`;
      addLearnedBehavior(agent, summary);
      recordAgentMemory(agent, {
        simSeconds,
        kind: meaningfulHarm ? 'threat' : 'resource',
        summary,
        targetId: speciesKey,
        x: agent.x,
        y: agent.y,
      });
    }
  }
}

function pruneBoundedBeliefs(knowledge: AgentKnowledgeState): void {
  const keys = Object.keys(knowledge.beliefs);
  if (keys.length <= MAX_BELIEFS) return;

  keys.sort(
    (a, b) => knowledge.beliefs[a].lastTriedSimTime - knowledge.beliefs[b].lastTriedSimTime,
  );
  const removeCount = keys.length - MAX_BELIEFS;
  for (let i = 0; i < removeCount; i++) {
    delete knowledge.beliefs[keys[i]];
  }
}

export function computeOutcomeDeltas(
  preNeeds: AgentNeeds,
  preHealth: number,
  postNeeds: AgentNeeds,
  postHealth: number,
  discoveredSpecial?: string,
): OutcomeDeltas {
  return {
    hunger: postNeeds.hunger - preNeeds.hunger,
    thirst: postNeeds.thirst - preNeeds.thirst,
    energy: postNeeds.energy - preNeeds.energy,
    safety: postNeeds.safety - preNeeds.safety,
    social: postNeeds.social - preNeeds.social,
    curiosity: postNeeds.curiosity - preNeeds.curiosity,
    health: postHealth - preHealth,
    discoveredSpecial,
  };
}

export function adjustPeerTrust(agent: AgentState, peerId: string, delta: number): void {
  const prev = agent.knowledge.peerTrust[peerId] ?? 0;
  agent.knowledge.peerTrust[peerId] = Math.max(-1, Math.min(1, prev + delta));
}

export function maybeLearnSharedWord(
  agent: AgentState,
  peer: AgentState,
  conceptKey: string,
  protoKey: ProtoKey,
): void {
  const trust = agent.knowledge.peerTrust[peer.id] ?? 0;
  if (trust >= 0.15 && !agent.knowledge.discoveredWords[conceptKey]) {
    agent.knowledge.discoveredWords[conceptKey] = protoKey;
    agent.knowledge.discoveriesCount += 1;
  }
}
