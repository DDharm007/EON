import { FACIAL_EXPRESSIONS, ProtoKey } from '../communication/PrimalLanguage';
import { AgentState, FacialExpression, WeatherKind, WorldObject } from '../types';
import { WorldMap } from '../world/WorldMap';

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

export function updateAgentNeeds(
  agent: AgentState,
  allAgents: readonly AgentState[],
  objects: readonly WorldObject[],
  dt: number,
  isNight: boolean,
  predatorNear: boolean,
  weather: WeatherKind = 'clear',
  map?: WorldMap,
): void {
  const n = agent.needs;

  const isResting = (agent.activity === 'sleep' || agent.activity === 'rest_ground') && agent.phase === 'acting';
  const activityLoad =
    agent.phase === 'moving' ? (agent.posture === 'run' ? 1.45 : 1.18) : isResting ? 0.45 : 0.85;

  n.hunger = clamp(n.hunger + 0.30 * activityLoad * dt);
  const rainThirstFactor = weather === 'rain' || weather === 'storm' ? 0.85 : 1.0;
  n.thirst = clamp(n.thirst + 0.25 * activityLoad * rainThirstFactor * dt);

  let underTreeCanopy = false;
  let nearBuiltShelter = false;
  let nearFireWarmth = false;
  let scorchedByFire = false;
  let shelterRecovery = 6.8;
  for (const obj of objects) {
    if (!obj.active) continue;
    const dx = obj.x - agent.x;
    const dy = obj.y - agent.y;
    if (dx > 85 || dx < -85 || dy > 85 || dy < -85) {
      if (obj.id === agent.targetObjectId && obj.physical.restRecovery > 0) {
        shelterRecovery = obj.physical.restRecovery;
      }
      continue;
    }
    const d2 = dx * dx + dy * dy;
    if (obj.kind === 'campfire' && (obj.fuel ?? 0) > 0) {
      if (d2 < 85 * 85) nearFireWarmth = true;
      if (d2 < 10 * 10) scorchedByFire = true;
    } else if ((obj.kind === 'leaf_shelter' || obj.kind === 'cave_shelter') && d2 < 36 * 36) {
      nearBuiltShelter = true;
    } else if (
      (obj.kind === 'banyan_tree' || obj.kind === 'tree' || obj.kind === 'fruit_tree') &&
      d2 < 52 * 52
    ) {
      underTreeCanopy = true;
    }
    if (obj.id === agent.targetObjectId && obj.physical.restRecovery > 0) {
      shelterRecovery = obj.physical.restRecovery;
    }
  }

  let onHighGround = false;
  if (map && !agent.inCave) {
    const t = map.worldToTile(agent.x, agent.y);
    const biome = map.getBiome(t.x, t.y);
    const tile = map.getTile(t.x, t.y);
    onHighGround =
      map.getElevation(t.x, t.y) >= 0.55 ||
      biome === 'rocky_hills' ||
      tile === 'ROCKY_GROUND';
  }

  const shelteredFromRain = agent.inCave || nearFireWarmth || nearBuiltShelter || underTreeCanopy;
  const weatherEnergyDrain =
    shelteredFromRain ? 0 : weather === 'storm' ? 0.28 : weather === 'rain' ? 0.14 : 0;

  if (isResting) {
    const onShelter = agent.activity === 'sleep' && agent.targetObjectId !== null;
    const recovery = onShelter ? shelterRecovery : 4.2;
    n.energy = clamp(n.energy + recovery * dt);
  } else if (agent.posture === 'run') {
    n.energy = clamp(n.energy - (1.0 + weatherEnergyDrain) * dt);
  } else {
    n.energy = clamp(n.energy - (0.34 + weatherEnergyDrain + (agent.sicknessTimer > 0 ? 0.35 : 0)) * dt);
  }

  if (
    (agent.activity === 'inspect_object' ||
      agent.activity === 'inspect_stone' ||
      agent.activity === 'touch_examine' ||
      agent.activity === 'experiment' ||
      agent.activity === 'observe_peer' ||
      agent.activity === 'craft_tool' ||
      agent.activity === 'explore') &&
    agent.phase === 'acting'
  ) {
    n.curiosity = clamp(n.curiosity - 4.8 * dt);
  } else {
    n.curiosity = clamp(n.curiosity + 0.68 * agent.personality.curiosityWeight * dt);
  }

  let nearbyPeers = 0;
  for (const other of allAgents) {
    if (other.id === agent.id) continue;
    if (Math.hypot(other.x - agent.x, other.y - agent.y) < 92) {
      nearbyPeers++;
    }
  }

  if (
    (agent.activity === 'socialize' ||
      agent.activity === 'vocalize' ||
      agent.activity === 'yell_call' ||
      agent.activity === 'give_item' ||
      agent.activity === 'share_food' ||
      agent.activity === 'reproduce') &&
    agent.phase === 'acting'
  ) {
    n.social = clamp(n.social + 6.2 * dt);
  } else if (nearbyPeers > 0) {
    n.social = clamp(n.social - 0.14 * dt);
  } else {
    n.social = clamp(n.social - 0.45 * dt);
  }

  // Physical environmental safety effects: shelter enclosure, fire warmth/light, peer company, weather, predators
  const inShelter = agent.inCave;
  let safetyDelta = 0;
  if (inShelter) safetyDelta += nearFireWarmth ? 2.6 : isNight ? 1.1 : 1.7;
  if (nearBuiltShelter && !inShelter) safetyDelta += 1.4;
  if (onHighGround && !inShelter) safetyDelta += 0.7;
  if (nearFireWarmth) safetyDelta += 2.4;
  if (inShelter && !nearFireWarmth && (isNight || weather === 'storm')) {
    safetyDelta -= 0.45 * agent.personality.cautionWeight;
  }
  if (underTreeCanopy && !inShelter) safetyDelta += 0.35;
  if (nearbyPeers > 0) safetyDelta += 0.9;
  if (agent.hasTool) safetyDelta += 0.4;
  if (predatorNear && !inShelter) safetyDelta -= onHighGround ? 4.8 : 7.5;
  if (scorchedByFire) {
    safetyDelta -= 6.0;
    if (agent.damageCooldown <= 0) {
      agent.health = Math.max(0, agent.health - 6);
      agent.damageCooldown = 1.5;
    }
  }
  if (!inShelter && !nearFireWarmth && nearbyPeers === 0) {
    safetyDelta -= 0.9 * agent.personality.cautionWeight;
  }
  if (!inShelter && !nearFireWarmth && isNight) {
    safetyDelta -= 1.25 * agent.personality.cautionWeight;
  }
  if (!shelteredFromRain && weather === 'storm') {
    safetyDelta -= 1.45 * agent.personality.cautionWeight;
  } else if (!shelteredFromRain && weather === 'rain') {
    safetyDelta -= 0.45 * agent.personality.cautionWeight;
  }
  if (agent.reactionTimer > 0) safetyDelta -= 1.2;
  if (agent.sicknessTimer > 0) safetyDelta -= 1.1;

  n.safety = clamp(n.safety + safetyDelta * dt);
}

export function mapProtoToLegacyExpression(key: ProtoKey): FacialExpression {
  switch (key) {
    case 'B':
    case 'E':
    case 'J':
    case 'W':
    case 'Z':
      return 'happy';
    case 'C':
    case 'O':
    case 'Y':
      return 'curious';
    case 'M':
    case 'U':
      return 'confused';
    case 'P':
      return 'angry';
    case 'F':
    case 'N':
      return 'afraid';
    case 'A':
    case 'S':
      return 'surprised';
    case 'D':
    case 'G':
    case 'H':
    case 'L':
      return 'sad';
    case 'T':
    case 'X':
      return 'tired';
    case 'K':
    case 'R':
    case 'V':
      return 'focused';
    default:
      return 'neutral';
  }
}

export function deriveExpressionKey(agent: AgentState): ProtoKey {
  if (agent.reactionTimer > 0) {
    return agent.expressionKey;
  }

  const n = agent.needs;

  if (agent.activity === 'flee_predator' || agent.activity === 'retreat') return 'F';
  if (agent.activity === 'deter_predator' || agent.activity === 'confront') return 'P';
  if (agent.sicknessTimer > 0) return 'U';
  if (n.safety < 20) return 'F';
  if (n.energy < 10) return 'X';
  if (n.hunger > 85 || n.thirst > 85) return 'D';
  if (n.safety < 38) return agent.personality.cautionWeight > 1.1 ? 'N' : 'A';
  if (n.energy < 25) return 'T';
  if (n.hunger > 65 || n.thirst > 68) return 'H';
  if (n.social < 20) return 'L';

  switch (agent.activity) {
    case 'sleep':
    case 'rest_ground':
      return 'Q';
    case 'mourn_abandon':
    case 'offer_scavengers':
    case 'bury_dead':
    case 'visit_grave':
      return 'G';
    case 'reproduce':
      return 'B';
    case 'eat_food':
    case 'consume':
      return 'E';
    case 'share_food':
    case 'give_item':
      return 'B';
    case 'socialize':
    case 'vocalize':
      return n.social > 60 && n.curiosity > 50 ? 'J' : 'W';
    case 'yell_call':
      return n.safety < 35 ? 'A' : 'W';
    case 'observe_peer':
      return 'O';
    case 'inspect_stone':
    case 'inspect_object':
    case 'touch_examine':
      return agent.personality.experimentWeight > 1.2 ? 'K' : 'C';
    case 'craft_tool':
    case 'experiment':
    case 'kindle_fire':
    case 'build_shelter':
    case 'hunt_prey':
      return 'K';
    case 'harvest_berries':
    case 'dig_roots':
    case 'forage_nuts':
      return n.curiosity > 55 ? 'E' : 'Y';
    case 'explore':
      return n.energy > 65 && n.curiosity > 60 ? 'Z' : 'C';
    case 'drink_water':
      return 'R';
    case 'react_sound':
      return 'S';
    default:
      if (n.curiosity > 65) return 'C';
      return 'I';
  }
}

export function deriveBaselineExpression(agent: AgentState): FacialExpression {
  const key = deriveExpressionKey(agent);
  agent.expressionKey = key;
  agent.expressionState = FACIAL_EXPRESSIONS[key].state;
  return mapProtoToLegacyExpression(key);
}
