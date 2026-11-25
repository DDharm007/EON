import { FACIAL_EXPRESSIONS, ProtoKey } from '../communication/PrimalLanguage';
import { AgentState, FacialExpression, WorldObject } from '../types';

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
): void {
  const n = agent.needs;

  const activityLoad =
    agent.phase === 'moving' ? 1.2 : agent.posture === 'sleep' ? 0.45 : 0.88;
  n.hunger = clamp(n.hunger + 0.48 * activityLoad * dt);

  if (agent.activity === 'sleep' && agent.phase === 'acting') {
    n.energy = clamp(n.energy + 6.8 * dt);
  } else if (agent.posture === 'run') {
    n.energy = clamp(n.energy - 1.05 * dt);
  } else {
    n.energy = clamp(n.energy - 0.36 * dt);
  }

  if (
    (agent.activity === 'inspect_object' ||
      agent.activity === 'inspect_stone' ||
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
      agent.activity === 'share_food' ||
      agent.activity === 'reproduce') &&
    agent.phase === 'acting'
  ) {
    n.social = clamp(n.social + 6.5 * dt);
  } else if (nearbyPeers > 0) {
    n.social = clamp(n.social - 0.14 * dt);
  } else {
    n.social = clamp(n.social - 0.45 * dt);
  }

  // Safety relies on rocky cave shelter, group proximity, and having a chipped stone tool (no controlled fire yet!)
  const inShelter = agent.inCave;
  let safetyDelta = 0;
  if (inShelter) safetyDelta += 2.2;
  if (nearbyPeers > 0) safetyDelta += 0.9;
  if (agent.hasTool) safetyDelta += 0.5;
  if (predatorNear && !inShelter) safetyDelta -= 7.5;
  if (!inShelter && nearbyPeers === 0) safetyDelta -= 0.95 * agent.personality.cautionWeight;
  if (!inShelter && isNight) safetyDelta -= 1.3 * agent.personality.cautionWeight;
  if (agent.reactionTimer > 0) safetyDelta -= 1.5;

  n.safety = clamp(n.safety + safetyDelta * dt);
  void objects;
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

  if (agent.activity === 'flee_predator') return 'F';
  if (agent.activity === 'deter_predator') return 'P';
  if (n.safety < 20) return 'F';
  if (n.energy < 10) return 'X';
  if (n.hunger > 85) return 'D';
  if (n.safety < 38) return agent.personality.cautionWeight > 1.1 ? 'N' : 'A';
  if (n.energy < 25) return 'T';
  if (n.hunger > 65) return 'H';
  if (n.social < 20) return 'L';

  switch (agent.activity) {
    case 'sleep':
      return 'Q';
    case 'mourn_abandon':
    case 'offer_scavengers':
    case 'bury_dead':
    case 'visit_grave':
      return 'G';
    case 'reproduce':
      return 'B';
    case 'eat_food':
      return 'E';
    case 'share_food':
      return 'B';
    case 'socialize':
      return n.social > 60 && n.curiosity > 50 ? 'J' : 'W';
    case 'observe_peer':
      return 'O';
    case 'inspect_stone':
    case 'inspect_object':
      return agent.personality.experimentWeight > 1.2 ? 'K' : 'C';
    case 'craft_tool':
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
