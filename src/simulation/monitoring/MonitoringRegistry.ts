import {
  ActionLifecycleEvent,
  AgentState,
  BiomeType,
  CommunicationRecord,
  SimEvent,
  SimulationClockSnapshot,
} from '../types';
import { AgentMonitor } from './AgentMonitor';
import {
  AgentMonitorDossier,
  AgentObservationInput,
  MonitorObservationRecord,
  MonitoringSystemReport,
} from './types';

export type MonitorRecordListener = (record: MonitorObservationRecord) => void;

export function buildAgentObservationInput(
  agent: AgentState,
  biome: BiomeType,
): AgentObservationInput {
  return {
    id: agent.id,
    code: agent.code,
    name: agent.name,
    sex: agent.sex,
    generation: agent.generation,
    motherId: agent.motherId ?? null,
    fatherId: agent.fatherId ?? null,
    offspringIds: [...(agent.offspringIds ?? [])],
    personality: { ...agent.personality },
    brainAssignment: agent.brainAssignment ? { ...agent.brainAssignment } : undefined,
    maxLifespanSeconds: agent.maxLifespanSeconds,
    peerTrust: { ...agent.knowledge.peerTrust },
    unreachableCount: Object.keys(agent.unreachableTargets).length,
    state: {
      health: agent.health,
      energy: agent.needs.energy,
      hunger: agent.needs.hunger,
      thirst: agent.needs.thirst,
      safety: agent.needs.safety,
      social: agent.needs.social,
      curiosity: agent.needs.curiosity,
      ageSeconds: agent.ageSeconds,
      ageScale: agent.ageScale,
      x: agent.x,
      y: agent.y,
      inCave: agent.inCave,
      biome,
      activity: agent.activity,
      phase: agent.phase,
      goalLabel: agent.goalLabel,
      posture: agent.posture,
      expressionState: agent.expressionState,
      hasTool: agent.hasTool,
      carrying: agent.carrying,
      sicknessTimer: agent.sicknessTimer,
      gestationTimer: agent.gestationTimer,
      discoveriesCount: agent.knowledge.discoveriesCount,
      beliefCount: Object.keys(agent.knowledge.beliefs).length,
      wordCount: Object.keys(agent.knowledge.discoveredWords).length,
      peerTrustCount: Object.keys(agent.knowledge.peerTrust).length,
    },
  };
}

/**
 * Central 1-to-1 monitoring registry creating and isolating one dedicated AgentMonitor
 * per individual agent (initial founders and every dynamically born offspring).
 */
export class MonitoringRegistry {
  private readonly monitorsByAgent = new Map<string, AgentMonitor>();
  private readonly agentByMonitor = new Map<string, string>();
  private readonly recordListeners = new Set<MonitorRecordListener>();
  private totalMonitorsCreated = 0;

  subscribeRecords(listener: MonitorRecordListener): () => void {
    this.recordListeners.add(listener);
    return () => {
      this.recordListeners.delete(listener);
    };
  }

  private dispatchRecord = (record: MonitorObservationRecord): void => {
    for (const listener of this.recordListeners) {
      listener(record);
    }
  };

  reset(): void {
    this.monitorsByAgent.clear();
    this.agentByMonitor.clear();
    this.totalMonitorsCreated = 0;
  }

  registerAgent(
    agent: AgentState,
    clock: SimulationClockSnapshot,
    biome: BiomeType,
    spawnKind: 'initial' | 'born',
    realTimestamp = new Date().toISOString(),
  ): AgentMonitor {
    const existing = this.monitorsByAgent.get(agent.id);
    if (existing) {
      throw new Error(`Duplicate monitor registration attempted for agent ${agent.id}`);
    }

    const obs = buildAgentObservationInput(agent, biome);
    const monitor = new AgentMonitor(
      obs,
      clock.elapsedSimSeconds,
      clock.day,
      clock.timeFormatted,
      realTimestamp,
      spawnKind,
      this.dispatchRecord,
    );

    if (this.agentByMonitor.has(monitor.monitorId)) {
      throw new Error(`Duplicate monitor ID collision: ${monitor.monitorId}`);
    }

    this.monitorsByAgent.set(agent.id, monitor);
    this.agentByMonitor.set(monitor.monitorId, agent.id);
    this.totalMonitorsCreated += 1;
    return monitor;
  }

  registerNewborn(
    child: AgentState,
    motherId: string,
    fatherId: string | null,
    clock: SimulationClockSnapshot,
    biome: BiomeType,
    realTimestamp = new Date().toISOString(),
  ): AgentMonitor {
    const monitor = this.registerAgent(child, clock, biome, 'born', realTimestamp);

    const motherMonitor = this.monitorsByAgent.get(motherId);
    motherMonitor?.recordOffspringBorn(
      child.id,
      child.name,
      clock.elapsedSimSeconds,
      clock.day,
      clock.timeFormatted,
      realTimestamp,
    );

    if (fatherId && fatherId !== motherId) {
      const fatherMonitor = this.monitorsByAgent.get(fatherId);
      fatherMonitor?.recordOffspringBorn(
        child.id,
        child.name,
        clock.elapsedSimSeconds,
        clock.day,
        clock.timeFormatted,
        realTimestamp,
      );
    }

    return monitor;
  }

  observeTick(
    agents: readonly AgentState[],
    clock: SimulationClockSnapshot,
    resolveBiome: (x: number, y: number) => BiomeType,
    realTimestamp = new Date().toISOString(),
  ): void {
    for (const agent of agents) {
      const monitor = this.monitorsByAgent.get(agent.id);
      if (!monitor) continue;
      const obs = buildAgentObservationInput(agent, resolveBiome(agent.x, agent.y));
      monitor.observeTick(
        obs,
        clock.elapsedSimSeconds,
        clock.day,
        clock.timeFormatted,
        realTimestamp,
      );
    }
  }

  observeActionLifecycle(
    ev: ActionLifecycleEvent,
    realTimestamp = new Date().toISOString(),
  ): void {
    const actorMonitor = this.monitorsByAgent.get(ev.agentId);
    actorMonitor?.observeActionLifecycle(ev, realTimestamp);

    for (const otherId of ev.involvedAgentIds) {
      if (otherId === ev.agentId) continue;
      const peerMonitor = this.monitorsByAgent.get(otherId);
      peerMonitor?.observeActionLifecycle(ev, realTimestamp);
    }
  }

  observeCommunication(
    comm: CommunicationRecord,
    realTimestamp = new Date().toISOString(),
  ): void {
    const speakerMonitor = this.monitorsByAgent.get(comm.speakerId);
    speakerMonitor?.observeCommunication(comm, realTimestamp);

    if (comm.listenerId && comm.listenerId !== comm.speakerId) {
      const listenerMonitor = this.monitorsByAgent.get(comm.listenerId);
      listenerMonitor?.observeCommunication(comm, realTimestamp);
    }
  }

  observeEvent(
    event: SimEvent,
    realTimestamp = new Date().toISOString(),
  ): void {
    if (event.actorId) {
      const actorMonitor = this.monitorsByAgent.get(event.actorId);
      actorMonitor?.observeEvent(event, realTimestamp);
    }
    if (event.targetId && event.targetId !== event.actorId) {
      const targetMonitor = this.monitorsByAgent.get(event.targetId);
      targetMonitor?.observeEvent(event, realTimestamp);
    }
  }

  markAgentDeceased(
    deceased: AgentState,
    cause: string,
    clock: SimulationClockSnapshot,
    biome: BiomeType,
    realTimestamp = new Date().toISOString(),
  ): void {
    const monitor = this.monitorsByAgent.get(deceased.id);
    if (!monitor) return;
    const obs = buildAgentObservationInput(deceased, biome);
    monitor.markDeceased(
      obs,
      cause,
      clock.elapsedSimSeconds,
      clock.day,
      clock.timeFormatted,
      realTimestamp,
    );
  }

  finalizeAll(
    livingAgents: readonly AgentState[],
    clock: SimulationClockSnapshot,
    resolveBiome: (x: number, y: number) => BiomeType,
    realTimestamp = new Date().toISOString(),
  ): MonitoringSystemReport {
    const livingById = new Map<string, AgentState>();
    for (const ag of livingAgents) {
      livingById.set(ag.id, ag);
    }

    for (const [agentId, monitor] of this.monitorsByAgent.entries()) {
      const ag = livingById.get(agentId);
      const obs = ag ? buildAgentObservationInput(ag, resolveBiome(ag.x, ag.y)) : null;
      monitor.finalize(
        obs,
        clock.elapsedSimSeconds,
        clock.day,
        clock.timeFormatted,
        realTimestamp,
      );
    }

    return this.getReport();
  }

  getMonitorForAgent(agentId: string): AgentMonitor | undefined {
    return this.monitorsByAgent.get(agentId);
  }

  getMonitorIdForAgent(agentId: string): string | undefined {
    return this.monitorsByAgent.get(agentId)?.monitorId;
  }

  getAllMonitors(): readonly AgentMonitor[] {
    return Array.from(this.monitorsByAgent.values());
  }

  verifyOneToOneIntegrity(): boolean {
    if (this.monitorsByAgent.size !== this.agentByMonitor.size) return false;
    if (this.monitorsByAgent.size !== this.totalMonitorsCreated) return false;
    for (const [agentId, monitor] of this.monitorsByAgent.entries()) {
      if (monitor.agentId !== agentId) return false;
      if (this.agentByMonitor.get(monitor.monitorId) !== agentId) return false;
    }
    return true;
  }

  getReport(): MonitoringSystemReport {
    const dossiers: AgentMonitorDossier[] = [];
    const agentToMonitorMap: Record<string, string> = {};
    let activeMonitors = 0;
    let preservedDeceasedMonitors = 0;
    let finalizedMonitors = 0;
    let totalRecordsLogged = 0;
    let totalIsolationViolationsRejected = 0;

    for (const [agentId, monitor] of this.monitorsByAgent.entries()) {
      const d = monitor.exportDossier();
      dossiers.push(d);
      agentToMonitorMap[agentId] = d.monitorId;
      totalRecordsLogged += d.records.length;
      totalIsolationViolationsRejected += d.isolationViolationsRejected;
      if (d.status === 'active') activeMonitors += 1;
      else if (d.status === 'preserved_deceased') preservedDeceasedMonitors += 1;
      else finalizedMonitors += 1;
    }

    return {
      totalAgentsTracked: this.monitorsByAgent.size,
      totalMonitorsCreated: this.totalMonitorsCreated,
      activeMonitors,
      preservedDeceasedMonitors,
      finalizedMonitors,
      oneToOneMappingsValid: this.verifyOneToOneIntegrity(),
      totalRecordsLogged,
      totalIsolationViolationsRejected,
      agentToMonitorMap,
      dossiers,
    };
  }
}
