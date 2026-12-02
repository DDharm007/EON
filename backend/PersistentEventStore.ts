import fs from 'node:fs';
import path from 'node:path';
import type { MonitorObservationRecord, MonitoringSystemReport } from '../src/simulation/monitoring/types';
import type {
  AgentState,
  CommunicationRecord,
  SimEvent,
  SimulationSnapshot,
  WorldObjectSnapshot,
} from '../src/simulation/types';

export interface PersistedCivilizationEvent {
  seq: number;
  simSeconds: number;
  day: number;
  timeFormatted: string;
  realTimestamp: string;
  realElapsedMs: number;
  agentId: string | null;
  agentName: string | null;
  monitorId: string | null;
  eventType: string;
  category: string;
  importance: 'normal' | 'major';
  description: string;
  involvedAgentIds: string[];
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  outcome: string;
}

export interface ResourceSummarySnapshot {
  totalObjects: number;
  activeObjects: number;
  activeCampfires: number;
  shelters: number;
  fallenBodies: number;
  graveMounds: number;
  edibleSourcesRemainingQty: number;
  waterSourcesRemainingQty: number;
  stoneAndFlintRemainingQty: number;
  woodAndLeavesRemainingQty: number;
  wildlifeAliveTotal: number;
  wildlifePreyAlive: number;
  wildlifePredatorsAlive: number;
}

export interface CheckpointSnapshot {
  checkpointLabel: string;
  checkpointMinute: number;
  realTimestamp: string;
  realElapsedSeconds: number;
  simSeconds: number;
  day: number;
  timeFormatted: string;
  speed: number;
  status: string;
  populationAlive: number;
  birthsTotal: number;
  deathsTotal: number;
  toolsCrafted: number;
  milestones: SimulationSnapshot['milestones'];
  resources: ResourceSummarySnapshot;
  monitoringIntegrity: {
    totalAgentsTracked: number;
    totalMonitorsCreated: number;
    activeMonitors: number;
    preservedDeceasedMonitors: number;
    oneToOneMappingsValid: boolean;
    totalRecordsLogged: number;
    totalIsolationViolationsRejected: number;
    agentToMonitorMap: Record<string, string>;
  };
  agents: Array<{
    id: string;
    name: string;
    code: string;
    sex: 'male' | 'female';
    generation: number;
    ageSeconds: number;
    health: number;
    energy: number;
    hunger: number;
    thirst: number;
    safety: number;
    social: number;
    curiosity: number;
    activity: string;
    goalLabel: string;
    hasTool: boolean;
    carrying: string | null;
    inCave: boolean;
    x: number;
    y: number;
    discoveriesCount: number;
    beliefCount: number;
    wordCount: number;
    offspringIds: string[];
    peerTrust: Record<string, number>;
  }>;
}

export interface ExperimentRunMetadata {
  runId: string;
  startedAtIso: string;
  endedAtIso?: string;
  plannedDurationRealSeconds: number;
  actualDurationRealSeconds?: number;
  speed: number;
  seed: number;
  initialPopulation: number;
  endpointUrl?: string;
  brainCapabilities: {
    hasGemini: boolean;
    hasCloudflareAi: boolean;
    hasGroq: boolean;
    hasOpenRouter: boolean;
    geminiModels: string[];
  } | null;
  brainMetrics?: Record<string, unknown>;
}

export interface FinalExperimentDossier {
  metadata: ExperimentRunMetadata;
  finalSnapshot: SimulationSnapshot;
  monitoringReport: MonitoringSystemReport;
  checkpoints: CheckpointSnapshot[];
  events: PersistedCivilizationEvent[];
  communications: Array<CommunicationRecord & { realTimestamp: string; monitorId: string | null }>;
}

export function summarizeWorldResources(
  objects: readonly WorldObjectSnapshot[],
  wildlife: SimulationSnapshot['wildlife'],
): ResourceSummarySnapshot {
  let activeObjects = 0;
  let activeCampfires = 0;
  let shelters = 0;
  let fallenBodies = 0;
  let graveMounds = 0;
  let edibleSourcesRemainingQty = 0;
  let waterSourcesRemainingQty = 0;
  let stoneAndFlintRemainingQty = 0;
  let woodAndLeavesRemainingQty = 0;

  for (const o of objects) {
    if (o.active) activeObjects += 1;
    if (o.kind === 'campfire' && o.active) activeCampfires += 1;
    if ((o.kind === 'leaf_shelter' || o.kind === 'cave_shelter') && o.active) shelters += 1;
    if (o.kind === 'fallen_body' && o.active) fallenBodies += 1;
    if (o.kind === 'grave_mound' && o.active) graveMounds += 1;
    if (
      o.active &&
      (o.kind === 'berry_bush' ||
        o.kind === 'fruit_tree' ||
        o.kind === 'wild_roots' ||
        o.kind === 'tuber_patch' ||
        o.kind === 'wild_nuts' ||
        o.kind === 'mushroom_patch' ||
        o.kind === 'meat_carcass' ||
        o.kind === 'food_pile')
    ) {
      edibleSourcesRemainingQty += Math.max(0, o.quantity);
    }
    if (o.active && (o.kind === 'water_spot' || o.kind === 'spring_pool')) {
      waterSourcesRemainingQty += Math.max(0, o.quantity);
    }
    if (o.active && (o.kind === 'stone' || o.kind === 'flint_deposit')) {
      stoneAndFlintRemainingQty += Math.max(0, o.quantity);
    }
    if (o.active && (o.kind === 'branch' || o.kind === 'dry_leaves' || o.kind === 'fallen_log')) {
      woodAndLeavesRemainingQty += Math.max(0, o.quantity);
    }
  }

  let wildlifePreyAlive = 0;
  let wildlifePredatorsAlive = 0;
  for (const w of wildlife) {
    if (!w.alive) continue;
    if (w.role === 'prey') wildlifePreyAlive += 1;
    else wildlifePredatorsAlive += 1;
  }

  return {
    totalObjects: objects.length,
    activeObjects,
    activeCampfires,
    shelters,
    fallenBodies,
    graveMounds,
    edibleSourcesRemainingQty,
    waterSourcesRemainingQty,
    stoneAndFlintRemainingQty,
    woodAndLeavesRemainingQty,
    wildlifeAliveTotal: wildlifePreyAlive + wildlifePredatorsAlive,
    wildlifePreyAlive,
    wildlifePredatorsAlive,
  };
}

export class PersistentEventStore {
  readonly runDir: string;
  readonly monitorsDir: string;
  readonly checkpointsDir: string;
  readonly eventsFilePath: string;
  readonly monitorRecordsFilePath: string;
  readonly communicationsFilePath: string;
  readonly finalDossierFilePath: string;

  private readonly startEpochMs: number;
  private eventSeq = 1;
  private readonly eventsBuffer: PersistedCivilizationEvent[] = [];
  private readonly communicationsBuffer: Array<
    CommunicationRecord & { realTimestamp: string; monitorId: string | null }
  > = [];
  private readonly checkpoints: CheckpointSnapshot[] = [];

  constructor(runDir: string, startEpochMs = Date.now()) {
    this.runDir = path.resolve(runDir);
    this.monitorsDir = path.join(this.runDir, 'monitors');
    this.checkpointsDir = path.join(this.runDir, 'checkpoints');
    this.eventsFilePath = path.join(this.runDir, 'events.jsonl');
    this.monitorRecordsFilePath = path.join(this.runDir, 'monitor-records.jsonl');
    this.communicationsFilePath = path.join(this.runDir, 'communications.jsonl');
    this.finalDossierFilePath = path.join(this.runDir, 'final-dossier.json');
    this.startEpochMs = startEpochMs;

    fs.mkdirSync(this.runDir, { recursive: true });
    fs.mkdirSync(this.monitorsDir, { recursive: true });
    fs.mkdirSync(this.checkpointsDir, { recursive: true });
  }

  appendSimEvent(
    event: SimEvent,
    monitorId: string | null,
    agentSnapshot: AgentState | undefined,
    realTimestamp = new Date().toISOString(),
  ): PersistedCivilizationEvent {
    const involved = [event.actorId, event.targetId].filter(
      (id): id is string => typeof id === 'string' && id.length > 0,
    );
    const persisted: PersistedCivilizationEvent = {
      seq: this.eventSeq++,
      simSeconds: event.simSeconds,
      day: event.day,
      timeFormatted: event.timeFormatted,
      realTimestamp,
      realElapsedMs: Math.max(0, Date.now() - this.startEpochMs),
      agentId: event.actorId ?? null,
      agentName: event.actorName ?? null,
      monitorId,
      eventType: `sim_event:${event.category}`,
      category: event.category,
      importance: event.importance ?? 'normal',
      description: event.message,
      involvedAgentIds: Array.from(new Set(involved)),
      beforeState: null,
      afterState: agentSnapshot
        ? {
            health: Number(agentSnapshot.health.toFixed(2)),
            energy: Number(agentSnapshot.needs.energy.toFixed(2)),
            hunger: Number(agentSnapshot.needs.hunger.toFixed(2)),
            thirst: Number(agentSnapshot.needs.thirst.toFixed(2)),
            safety: Number(agentSnapshot.needs.safety.toFixed(2)),
            social: Number(agentSnapshot.needs.social.toFixed(2)),
            activity: agentSnapshot.activity,
            inCave: agentSnapshot.inCave,
            hasTool: agentSnapshot.hasTool,
            carrying: agentSnapshot.carrying,
          }
        : null,
      outcome: event.category,
    };
    this.eventsBuffer.push(persisted);
    fs.appendFileSync(this.eventsFilePath, `${JSON.stringify(persisted)}\n`, 'utf8');
    return persisted;
  }

  appendMonitorRecord(record: MonitorObservationRecord): void {
    const line = `${JSON.stringify(record)}\n`;
    fs.appendFileSync(this.monitorRecordsFilePath, line, 'utf8');
    const safeMonitorFile = record.monitorId.replace(/[^a-zA-Z0-9_-]/g, '_');
    fs.appendFileSync(path.join(this.monitorsDir, `${safeMonitorFile}.jsonl`), line, 'utf8');

    // Mirror meaningful non-sample lifecycle/action/state records into unified events log
    const meaningfulCategories: ReadonlySet<string> = new Set([
      'agent_initialized',
      'agent_born',
      'action_completed',
      'action_cancelled',
      'resource_consumed',
      'resource_failed',
      'tool_acquired',
      'cooperation_event',
      'conflict_event',
      'reproduction_bonded',
      'gestation_started',
      'offspring_born',
      'discovery_made',
      'language_learned',
      'failure_observed',
      'agent_died',
      'monitor_finalized',
    ]);
    if (meaningfulCategories.has(record.eventType)) {
      const persisted: PersistedCivilizationEvent = {
        seq: this.eventSeq++,
        simSeconds: record.simSeconds,
        day: record.day,
        timeFormatted: record.timeFormatted,
        realTimestamp: record.realTimestamp,
        realElapsedMs: Math.max(0, Date.now() - this.startEpochMs),
        agentId: record.agentId,
        agentName: record.agentName,
        monitorId: record.monitorId,
        eventType: record.eventType,
        category: 'monitor_observation',
        importance:
          record.eventType === 'agent_born' ||
          record.eventType === 'agent_died' ||
          record.eventType === 'discovery_made' ||
          record.eventType === 'reproduction_bonded'
            ? 'major'
            : 'normal',
        description: record.description,
        involvedAgentIds: [...record.involvedAgentIds],
        beforeState: record.beforeState ? { ...record.beforeState } : null,
        afterState: record.afterState ? { ...record.afterState } : null,
        outcome: record.outcome,
      };
      this.eventsBuffer.push(persisted);
      fs.appendFileSync(this.eventsFilePath, `${JSON.stringify(persisted)}\n`, 'utf8');
    }
  }

  appendCommunication(
    record: CommunicationRecord,
    monitorId: string | null,
    realTimestamp = new Date().toISOString(),
  ): void {
    const entry = { ...record, realTimestamp, monitorId };
    this.communicationsBuffer.push(entry);
    fs.appendFileSync(this.communicationsFilePath, `${JSON.stringify(entry)}\n`, 'utf8');
  }

  saveCheckpoint(
    checkpointMinute: number,
    realElapsedSeconds: number,
    snapshot: SimulationSnapshot,
    monitoringReport: MonitoringSystemReport,
    realTimestamp = new Date().toISOString(),
  ): CheckpointSnapshot {
    const checkpointLabel = `${String(checkpointMinute).padStart(2, '0')}:00`;
    const cp: CheckpointSnapshot = {
      checkpointLabel,
      checkpointMinute,
      realTimestamp,
      realElapsedSeconds: Number(realElapsedSeconds.toFixed(2)),
      simSeconds: Number(snapshot.clock.elapsedSimSeconds.toFixed(2)),
      day: snapshot.clock.day,
      timeFormatted: snapshot.clock.timeFormatted,
      speed: snapshot.clock.speed,
      status: snapshot.clock.status,
      populationAlive: snapshot.population,
      birthsTotal: snapshot.milestones.births,
      deathsTotal: snapshot.milestones.deaths,
      toolsCrafted: snapshot.milestones.toolsCrafted,
      milestones: { ...snapshot.milestones },
      resources: summarizeWorldResources(snapshot.objects, snapshot.wildlife),
      monitoringIntegrity: {
        totalAgentsTracked: monitoringReport.totalAgentsTracked,
        totalMonitorsCreated: monitoringReport.totalMonitorsCreated,
        activeMonitors: monitoringReport.activeMonitors,
        preservedDeceasedMonitors: monitoringReport.preservedDeceasedMonitors,
        oneToOneMappingsValid: monitoringReport.oneToOneMappingsValid,
        totalRecordsLogged: monitoringReport.totalRecordsLogged,
        totalIsolationViolationsRejected: monitoringReport.totalIsolationViolationsRejected,
        agentToMonitorMap: { ...monitoringReport.agentToMonitorMap },
      },
      agents: snapshot.agents.map((a) => ({
        id: a.id,
        name: a.name,
        code: a.code,
        sex: a.sex,
        generation: a.generation,
        ageSeconds: Number(a.ageSeconds.toFixed(2)),
        health: Number(a.health.toFixed(2)),
        energy: Number(a.needs.energy.toFixed(2)),
        hunger: Number(a.needs.hunger.toFixed(2)),
        thirst: Number(a.needs.thirst.toFixed(2)),
        safety: Number(a.needs.safety.toFixed(2)),
        social: Number(a.needs.social.toFixed(2)),
        curiosity: Number(a.needs.curiosity.toFixed(2)),
        activity: a.activity,
        goalLabel: a.goalLabel,
        hasTool: a.hasTool,
        carrying: a.carrying,
        inCave: a.inCave,
        x: Number(a.x.toFixed(1)),
        y: Number(a.y.toFixed(1)),
        discoveriesCount: a.knowledge.discoveriesCount,
        beliefCount: Object.keys(a.knowledge.beliefs).length,
        wordCount: Object.keys(a.knowledge.discoveredWords).length,
        offspringIds: [...(a.offspringIds ?? [])],
        peerTrust: { ...a.knowledge.peerTrust },
      })),
    };

    this.checkpoints.push(cp);
    const cpPath = path.join(
      this.checkpointsDir,
      `checkpoint-${String(checkpointMinute).padStart(2, '0')}m.json`,
    );
    fs.writeFileSync(cpPath, JSON.stringify(cp, null, 2), 'utf8');
    return cp;
  }

  writeFinalDossier(
    metadata: ExperimentRunMetadata,
    finalSnapshot: SimulationSnapshot,
    monitoringReport: MonitoringSystemReport,
  ): FinalExperimentDossier {
    for (const dossier of monitoringReport.dossiers) {
      const safeMonitorFile = dossier.monitorId.replace(/[^a-zA-Z0-9_-]/g, '_');
      fs.writeFileSync(
        path.join(this.monitorsDir, `${safeMonitorFile}.dossier.json`),
        JSON.stringify(dossier, null, 2),
        'utf8',
      );
    }

    const fullDossier: FinalExperimentDossier = {
      metadata,
      finalSnapshot,
      monitoringReport,
      checkpoints: [...this.checkpoints],
      events: [...this.eventsBuffer],
      communications: [...this.communicationsBuffer],
    };
    fs.writeFileSync(this.finalDossierFilePath, JSON.stringify(fullDossier, null, 2), 'utf8');
    return fullDossier;
  }

  getEvents(limit?: number, agentId?: string): PersistedCivilizationEvent[] {
    const filtered = agentId
      ? this.eventsBuffer.filter((e) => e.agentId === agentId || e.involvedAgentIds.includes(agentId))
      : this.eventsBuffer;
    if (typeof limit === 'number' && limit > 0) {
      return filtered.slice(-limit);
    }
    return [...filtered];
  }

  getCheckpoints(): readonly CheckpointSnapshot[] {
    return this.checkpoints;
  }
}
