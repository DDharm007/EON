import { ProtoKey } from '../communication/PrimalLanguage';
import { AgentMemoryEntry, AgentSignal, AgentState, WeatherKind } from '../types';

export const MAX_AGENT_MEMORY = 16;
export const MAX_INBOX_SIGNALS = 8;
export const YELL_HEARING_RADIUS_OUTDOOR = 460;
export const YELL_HEARING_RADIUS_ATTENUATED = 300;
const TILE_PX = 16;

export function getCompassBearing(dx: number, dy: number): string {
  if (Math.hypot(dx, dy) < 1) return 'HERE';
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Canvas Y increases downward: -90 is North, 0 is East, 90 is South, +-180 is West
  if (deg >= -22.5 && deg < 22.5) return 'E';
  if (deg >= 22.5 && deg < 67.5) return 'SE';
  if (deg >= 67.5 && deg < 112.5) return 'S';
  if (deg >= 112.5 && deg < 157.5) return 'SW';
  if (deg >= -67.5 && deg < -22.5) return 'NE';
  if (deg >= -112.5 && deg < -67.5) return 'N';
  if (deg >= -157.5 && deg < -112.5) return 'NW';
  return 'W';
}

export function encodeYellMachineCode(params: {
  fromId: string;
  callerModel: string;
  originX: number;
  originY: number;
  bearing: string;
  distance: number;
  intent: string;
}): string {
  const tx = Math.floor(params.originX / TILE_PX);
  const ty = Math.floor(params.originY / TILE_PX);
  const px = Math.round(params.originX);
  const py = Math.round(params.originY);
  const safeModel = sanitizePromptText(params.callerModel).replace(/\|/g, '/');
  const safeIntent = sanitizePromptText(params.intent).replace(/\|/g, '/');
  return `YELL|SRC=${params.fromId}|MODEL=${safeModel}|LOC=${tx},${ty}|PX=${px},${py}|DIR=${params.bearing}|DIST=${Math.round(params.distance)}|INTENT=${safeIntent}`;
}

/**
 * Broadcasts an acoustic yell from a human/model to all other agents within hearing radius,
 * encoding the caller's model and acoustic origin in machine code and updating each listener's
 * spatialMemory so they can locate where the yell came from.
 */
export function broadcastAgentYell(
  caller: AgentState,
  allAgents: readonly AgentState[],
  simSeconds: number,
  weather: WeatherKind,
  intent: string,
  translation: string,
  actionKey: ProtoKey = 'W',
): AgentState[] {
  const callerModel = caller.brainAssignment?.model ?? 'local-utility';
  const heardBy: AgentState[] = [];

  for (const listener of allAgents) {
    if (listener.id === caller.id) continue;
    const dx = caller.x - listener.x;
    const dy = caller.y - listener.y;
    const distance = Math.hypot(dx, dy);
    const maxRadius =
      caller.inCave !== listener.inCave || weather === 'storm'
        ? YELL_HEARING_RADIUS_ATTENUATED
        : YELL_HEARING_RADIUS_OUTDOOR;
    if (distance > maxRadius) continue;

    const bearing = getCompassBearing(dx, dy);
    const machineCode = encodeYellMachineCode({
      fromId: caller.id,
      callerModel,
      originX: caller.x,
      originY: caller.y,
      bearing,
      distance,
      intent,
    });

    deliverAgentSignal(listener, {
      fromId: caller.id,
      fromName: caller.name,
      simSeconds,
      decision: { action: actionKey, expression: actionKey },
      translation,
      kind: 'yell',
      originX: Math.round(caller.x),
      originY: Math.round(caller.y),
      distance: Math.round(distance),
      bearing,
      callerModel,
      machineCode,
    });

    // Acoustic localization: listener learns the caller's coordinates from the direction & distance of the yell
    listener.knowledge.spatialMemory[caller.id] = {
      id: caller.id,
      category: 'agent',
      speciesKey: 'agent:hominin',
      label: caller.name,
      x: caller.x,
      y: caller.y,
      lastSeenSimTime: simSeconds,
      alive: true,
    };

    heardBy.push(listener);
  }

  return heardBy;
}

/**
 * Appends an episodic memory entry to an agent while bounding buffer size
 * and suppressing duplicate entries within a short time window.
 */
export function recordAgentMemory(agent: AgentState, entry: AgentMemoryEntry): void {
  const latest = agent.memory[0];
  if (
    latest &&
    latest.kind === entry.kind &&
    latest.targetId === entry.targetId &&
    latest.summary === entry.summary &&
    Math.abs(entry.simSeconds - latest.simSeconds) < 5
  ) {
    return;
  }

  agent.memory.unshift(entry);
  if (agent.memory.length > MAX_AGENT_MEMORY) {
    agent.memory.length = MAX_AGENT_MEMORY;
  }
}

/**
 * Delivers an inter-agent Primal Tongue signal to a peer's bounded inbox
 * and records high-priority survival warnings into episodic memory.
 */
export function deliverAgentSignal(recipient: AgentState, signal: AgentSignal): void {
  recipient.inboxSignals.unshift(signal);
  if (recipient.inboxSignals.length > MAX_INBOX_SIGNALS) {
    recipient.inboxSignals.length = MAX_INBOX_SIGNALS;
  }

  if (signal.kind === 'yell' && signal.machineCode) {
    recordAgentMemory(recipient, {
      simSeconds: signal.simSeconds,
      kind: signal.decision.action === 'D' ? 'threat' : 'social',
      summary: `Heard yell from ${signal.fromName} (${signal.bearing ?? '?'}, ${signal.distance ?? 0}px): ${signal.machineCode}`,
      targetId: signal.fromId,
      x: signal.originX,
      y: signal.originY,
    });
    return;
  }

  if (signal.decision.action === 'D' || signal.decision.resource === 'V') {
    recordAgentMemory(recipient, {
      simSeconds: signal.simSeconds,
      kind: 'threat',
      summary: `${signal.fromName} warned: ${signal.translation}`,
      targetId: signal.fromId,
    });
  } else {
    recordAgentMemory(recipient, {
      simSeconds: signal.simSeconds,
      kind: 'social',
      summary: `${signal.fromName} signaled: ${signal.translation}`,
      targetId: signal.fromId,
    });
  }
}

/**
 * Records a temporary cooldown for a target that failed pathfinding or stalled,
 * preventing infinite retry loops on unreachable destinations.
 */
export function markTargetUnreachable(
  agent: AgentState,
  targetId: string,
  nowSimSeconds: number,
  cooldownSeconds = 18,
): void {
  agent.unreachableTargets[targetId] = nowSimSeconds + cooldownSeconds;
  recordAgentMemory(agent, {
    simSeconds: nowSimSeconds,
    kind: 'failure',
    summary: `Could not reach target ${targetId}`,
    targetId,
  });
}

export function isTargetUnreachable(
  agent: AgentState,
  targetId: string | undefined | null,
  nowSimSeconds: number,
): boolean {
  if (!targetId) return false;
  const until = agent.unreachableTargets[targetId];
  return typeof until === 'number' && until > nowSimSeconds;
}

export function pruneExpiredUnreachables(agent: AgentState, nowSimSeconds: number): void {
  for (const key of Object.keys(agent.unreachableTargets)) {
    if (agent.unreachableTargets[key] <= nowSimSeconds) {
      delete agent.unreachableTargets[key];
    }
  }
}

/**
 * Builds a bounded, sanitized context summary for Stage-2 cognitive providers,
 * keeping estimated token count within the configured budget.
 */
export function buildBoundedAgentContext(
  agent: AgentState,
  maxChars = 1200,
): string {
  const recentMem = agent.memory
    .slice(0, 6)
    .map((m) => `- [${Math.floor(m.simSeconds)}s:${m.kind}] ${sanitizePromptText(m.summary)}`)
    .join('\n');
  const recentSignals = agent.inboxSignals
    .slice(0, 3)
    .map((s) =>
      s.kind === 'yell' && s.machineCode
        ? `- ${sanitizePromptText(s.fromName)} [HEARD_YELL]: ${sanitizePromptText(s.machineCode)}`
        : `- ${sanitizePromptText(s.fromName)}: ${sanitizePromptText(s.translation)}`,
    )
    .join('\n');

  const knownPlaces = Object.values(agent.knowledge.spatialMemory)
    .filter((m) => m.alive)
    .slice(0, 6)
    .map((m) => `${sanitizePromptText(m.label)} (${m.id})`)
    .join(', ');
  const learnedCount = Object.keys(agent.knowledge.beliefs).length;

  const raw = [
    `Agent: ${sanitizePromptText(agent.name)} (${agent.sex}, Gen ${agent.generation})`,
    `Archetype: ${sanitizePromptText(agent.personality.archetype)}`,
    `Needs: hunger=${Math.round(agent.needs.hunger)} thirst=${Math.round(agent.needs.thirst)} energy=${Math.round(agent.needs.energy)} safety=${Math.round(agent.needs.safety)} social=${Math.round(agent.needs.social)} curiosity=${Math.round(agent.needs.curiosity)}`,
    `State: health=${Math.round(agent.health)} sick=${agent.sicknessTimer > 0} hasTool=${agent.hasTool} carrying=${agent.carrying ?? 'none'} learnedExperiences=${learnedCount}`,
    knownPlaces ? `Personally Remembered Nearby/Seen: ${knownPlaces}` : 'Personally Remembered Nearby/Seen: none yet',
    recentSignals ? `Recent Peer Signals:\n${recentSignals}` : '',
    recentMem ? `Episodic Memory:\n${recentMem}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return raw.length > maxChars ? raw.slice(0, maxChars) : raw;
}

/**
 * Strips control characters and prompt-delimiter sequences from dynamic text
 * before embedding into any external LLM prompt context.
 */
export function sanitizePromptText(value: string): string {
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}
