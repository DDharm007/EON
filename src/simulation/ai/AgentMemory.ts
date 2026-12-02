import { AgentMemoryEntry, AgentSignal, AgentState } from '../types';

export const MAX_AGENT_MEMORY = 16;
export const MAX_INBOX_SIGNALS = 8;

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
    .map((s) => `- ${sanitizePromptText(s.fromName)}: ${sanitizePromptText(s.translation)}`)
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
