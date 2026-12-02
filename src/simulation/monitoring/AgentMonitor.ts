import { ActionLifecycleEvent, CommunicationRecord, SimEvent } from '../types';
import {
  AgentMonitorDossier,
  AgentObservationInput,
  MonitorCounters,
  MonitorLifecycleStatus,
  MonitorObservationRecord,
  MonitorObservationType,
  MonitorStateSnapshot,
  MonitorVitalSample,
} from './types';

function cloneStateSnapshot(s: MonitorStateSnapshot): MonitorStateSnapshot {
  return { ...s };
}

function createEmptyCounters(): MonitorCounters {
  return {
    decisionsObserved: 0,
    actionsCompleted: 0,
    actionsCancelled: 0,
    consumptionsNourished: 0,
    consumptionsHydrated: 0,
    consumptionsFailed: 0,
    poisonings: 0,
    toolsCrafted: 0,
    firesIgnited: 0,
    sheltersBuilt: 0,
    huntsSucceeded: 0,
    predatorsDeterred: 0,
    maulingsReceived: 0,
    communicationsSent: 0,
    communicationsReceived: 0,
    cooperationEvents: 0,
    conflictEvents: 0,
    failuresObserved: 0,
    reproductionBonds: 0,
    offspringBornCount: 0,
  };
}

/**
 * Isolated 1-to-1 observer sub-agent bound immutably to a single agentId.
 * Pure observer: never receives mutable world/agent references and strictly
 * rejects any observation payload belonging to a different agent.
 */
export class AgentMonitor {
  readonly monitorId: string;
  readonly agentId: string;

  private readonly agentCode: string;
  private readonly agentName: string;
  private readonly sex: 'male' | 'female';
  private readonly generation: number;
  private readonly motherId: string | null;
  private readonly fatherId: string | null;
  private readonly offspringIds: string[];
  private readonly personality: AgentObservationInput['personality'];
  private readonly brainAssignment: AgentObservationInput['brainAssignment'];
  private readonly spawnedAtSimSeconds: number;
  private readonly spawnedAtRealIso: string;
  private readonly initialAgeSeconds: number;
  private readonly maxLifespanSeconds: number;
  private readonly initialState: MonitorStateSnapshot;

  private latestState: MonitorStateSnapshot;
  private lastPeerTrust: Record<string, number>;
  private lastUnreachableCount: number;
  private lastSampleSimSeconds: number;
  private status: MonitorLifecycleStatus = 'active';
  private diedAtSimSeconds?: number;
  private diedAtRealIso?: string;
  private deathCause?: string;
  private finalizedAtSimSeconds?: number;
  private finalizedAtRealIso?: string;
  private isolationViolationsRejected = 0;
  private nextSequence = 1;
  private readonly counters: MonitorCounters = createEmptyCounters();
  private readonly records: MonitorObservationRecord[] = [];
  private readonly samples: MonitorVitalSample[] = [];
  private readonly onRecord?: (record: MonitorObservationRecord) => void;

  constructor(
    initialObs: AgentObservationInput,
    simSeconds: number,
    day: number,
    timeFormatted: string,
    realTimestamp: string,
    spawnKind: 'initial' | 'born',
    onRecord?: (record: MonitorObservationRecord) => void,
  ) {
    this.agentId = initialObs.id;
    this.monitorId = `mon-${initialObs.id}`;
    this.agentCode = initialObs.code;
    this.agentName = initialObs.name;
    this.sex = initialObs.sex;
    this.generation = initialObs.generation;
    this.motherId = initialObs.motherId;
    this.fatherId = initialObs.fatherId;
    this.offspringIds = [...initialObs.offspringIds];
    this.personality = { ...initialObs.personality };
    this.brainAssignment = initialObs.brainAssignment ? { ...initialObs.brainAssignment } : undefined;
    this.spawnedAtSimSeconds = simSeconds;
    this.spawnedAtRealIso = realTimestamp;
    this.initialAgeSeconds = initialObs.state.ageSeconds;
    this.maxLifespanSeconds = initialObs.maxLifespanSeconds;
    this.initialState = cloneStateSnapshot(initialObs.state);
    this.latestState = cloneStateSnapshot(initialObs.state);
    this.lastPeerTrust = { ...initialObs.peerTrust };
    this.lastUnreachableCount = initialObs.unreachableCount;
    this.lastSampleSimSeconds = simSeconds;
    this.onRecord = onRecord;

    const involved = [this.agentId];
    if (this.motherId) involved.push(this.motherId);
    if (this.fatherId) involved.push(this.fatherId);

    this.pushRecord({
      simSeconds,
      day,
      timeFormatted,
      realTimestamp,
      eventType: spawnKind === 'born' ? 'agent_born' : 'agent_initialized',
      description:
        spawnKind === 'born'
          ? `${this.agentName} (${this.agentId}, Gen ${this.generation}) was born and assigned dedicated monitor ${this.monitorId}.`
          : `${this.agentName} (${this.agentId}, Gen ${this.generation}) initialized at ${timeFormatted} with dedicated monitor ${this.monitorId}.`,
      involvedAgentIds: Array.from(new Set(involved)),
      beforeState: null,
      afterState: cloneStateSnapshot(initialObs.state),
      outcome: spawnKind === 'born' ? 'born_monitored' : 'initialized_monitored',
    });

    this.recordSample(initialObs, simSeconds, day, timeFormatted, realTimestamp);
  }

  private assertAssignedAgent(candidateAgentId: string, context: string): void {
    if (candidateAgentId !== this.agentId) {
      this.isolationViolationsRejected += 1;
      throw new Error(
        `Monitor isolation violation in ${this.monitorId} (${context}): expected ${this.agentId}, received ${candidateAgentId}`,
      );
    }
  }

  private pushRecord(
    entry: Omit<MonitorObservationRecord, 'sequence' | 'agentId' | 'agentName' | 'monitorId'>,
  ): void {
    const rec: MonitorObservationRecord = {
      sequence: this.nextSequence++,
      agentId: this.agentId,
      agentName: this.agentName,
      monitorId: this.monitorId,
      ...entry,
    };
    this.records.push(rec);
    this.onRecord?.(rec);
  }

  private recordSample(
    obs: AgentObservationInput,
    simSeconds: number,
    day: number,
    timeFormatted: string,
    realTimestamp: string,
  ): void {
    const s = obs.state;
    this.samples.push({
      simSeconds,
      day,
      timeFormatted,
      realTimestamp,
      health: Number(s.health.toFixed(2)),
      energy: Number(s.energy.toFixed(2)),
      hunger: Number(s.hunger.toFixed(2)),
      thirst: Number(s.thirst.toFixed(2)),
      safety: Number(s.safety.toFixed(2)),
      social: Number(s.social.toFixed(2)),
      curiosity: Number(s.curiosity.toFixed(2)),
      ageSeconds: Number(s.ageSeconds.toFixed(2)),
      x: Number(s.x.toFixed(1)),
      y: Number(s.y.toFixed(1)),
      inCave: s.inCave,
      biome: s.biome,
      activity: s.activity,
      discoveriesCount: s.discoveriesCount,
      beliefCount: s.beliefCount,
      wordCount: s.wordCount,
      peerTrust: { ...obs.peerTrust },
    });
    this.lastSampleSimSeconds = simSeconds;
  }

  getStatus(): MonitorLifecycleStatus {
    return this.status;
  }

  observeTick(
    obs: AgentObservationInput,
    simSeconds: number,
    day: number,
    timeFormatted: string,
    realTimestamp: string,
    sampleIntervalSimSeconds = 10,
  ): void {
    this.assertAssignedAgent(obs.id, 'observeTick');
    if (this.status !== 'active') return;

    const prev = this.latestState;
    const next = obs.state;

    if (obs.offspringIds.length > this.offspringIds.length) {
      for (const childId of obs.offspringIds) {
        if (!this.offspringIds.includes(childId)) {
          this.offspringIds.push(childId);
        }
      }
    }

    if (next.activity !== prev.activity || next.goalLabel !== prev.goalLabel) {
      this.counters.decisionsObserved += 1;
      const isDecision = next.phase === 'moving' || (next.phase === 'acting' && prev.phase === 'deciding');
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: isDecision ? 'decision_changed' : 'activity_changed',
        description: `${this.agentName} switched from ${prev.activity} ("${prev.goalLabel}") to ${next.activity} ("${next.goalLabel}").`,
        involvedAgentIds: [this.agentId],
        beforeState: {
          activity: prev.activity,
          phase: prev.phase,
          goalLabel: prev.goalLabel,
          energy: prev.energy,
          hunger: prev.hunger,
          thirst: prev.thirst,
        },
        afterState: {
          activity: next.activity,
          phase: next.phase,
          goalLabel: next.goalLabel,
          energy: next.energy,
          hunger: next.hunger,
          thirst: next.thirst,
        },
        outcome: 'behavior_updated',
      });
    }

    if (!prev.hasTool && next.hasTool) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'tool_acquired',
        description: `${this.agentName} acquired a sharp tool.`,
        involvedAgentIds: [this.agentId],
        beforeState: { hasTool: prev.hasTool, carrying: prev.carrying },
        afterState: { hasTool: next.hasTool, carrying: next.carrying },
        outcome: 'tool_equipped',
      });
    } else if (prev.carrying !== next.carrying) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'inventory_changed',
        description: `${this.agentName} carried item changed: ${prev.carrying ?? 'none'} -> ${next.carrying ?? 'none'}.`,
        involvedAgentIds: [this.agentId],
        beforeState: { carrying: prev.carrying },
        afterState: { carrying: next.carrying },
        outcome: next.carrying ? 'item_held' : 'item_released',
      });
    }

    if (prev.inCave !== next.inCave || prev.biome !== next.biome) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'environment_changed',
        description: `${this.agentName} moved to ${next.inCave ? 'cave shelter' : next.biome.replace(/_/g, ' ')}.`,
        involvedAgentIds: [this.agentId],
        beforeState: { inCave: prev.inCave, biome: prev.biome, x: prev.x, y: prev.y },
        afterState: { inCave: next.inCave, biome: next.biome, x: next.x, y: next.y },
        outcome: next.inCave ? 'entered_cave' : 'entered_biome',
      });
    }

    if ((prev.sicknessTimer <= 0 && next.sicknessTimer > 0) || (prev.sicknessTimer > 0 && next.sicknessTimer <= 0)) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'condition_changed',
        description:
          next.sicknessTimer > 0
            ? `${this.agentName} became ill/poisoned.`
            : `${this.agentName} recovered from illness.`,
        involvedAgentIds: [this.agentId],
        beforeState: { sicknessTimer: prev.sicknessTimer, health: prev.health },
        afterState: { sicknessTimer: next.sicknessTimer, health: next.health },
        outcome: next.sicknessTimer > 0 ? 'sickened' : 'recovered',
      });
    }

    if (prev.gestationTimer <= 0 && next.gestationTimer > 0) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'gestation_started',
        description: `${this.agentName} entered gestation.`,
        involvedAgentIds: [this.agentId],
        beforeState: { gestationTimer: prev.gestationTimer },
        afterState: { gestationTimer: next.gestationTimer },
        outcome: 'gestating',
      });
    }

    if (Math.abs(next.health - prev.health) >= 4 || (next.health < 30 && prev.health >= 30)) {
      const delta = next.health - prev.health;
      if (delta <= -10) {
        this.counters.conflictEvents += 1;
      }
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'health_changed',
        description: `${this.agentName} health ${delta >= 0 ? 'improved' : 'dropped'} (${prev.health.toFixed(1)} -> ${next.health.toFixed(1)}).`,
        involvedAgentIds: [this.agentId],
        beforeState: { health: prev.health, hunger: prev.hunger, thirst: prev.thirst },
        afterState: { health: next.health, hunger: next.hunger, thirst: next.thirst },
        outcome: delta >= 0 ? 'health_recovered' : 'health_damaged',
      });
    }

    if (next.wordCount > prev.wordCount) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'language_learned',
        description: `${this.agentName} expanded shared proto-vocabulary (${prev.wordCount} -> ${next.wordCount} concepts).`,
        involvedAgentIds: [this.agentId],
        beforeState: { wordCount: prev.wordCount },
        afterState: { wordCount: next.wordCount },
        outcome: 'vocabulary_grew',
      });
    }

    if (next.discoveriesCount > prev.discoveriesCount) {
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'discovery_made',
        description: `${this.agentName} recorded a personal discovery (total ${next.discoveriesCount}).`,
        involvedAgentIds: [this.agentId],
        beforeState: { discoveriesCount: prev.discoveriesCount, beliefCount: prev.beliefCount },
        afterState: { discoveriesCount: next.discoveriesCount, beliefCount: next.beliefCount },
        outcome: 'discovery_recorded',
      });
    }

    for (const [peerId, trust] of Object.entries(obs.peerTrust)) {
      const prevTrust = this.lastPeerTrust[peerId] ?? 0;
      if (Math.abs(trust - prevTrust) >= 0.04) {
        this.pushRecord({
          simSeconds,
          day,
          timeFormatted,
          realTimestamp,
          eventType: 'relationship_changed',
          description: `${this.agentName} trust toward ${peerId} shifted (${prevTrust.toFixed(2)} -> ${trust.toFixed(2)}).`,
          involvedAgentIds: [this.agentId, peerId],
          beforeState: { peerTrustCount: prev.peerTrustCount },
          afterState: { peerTrustCount: next.peerTrustCount },
          outcome: trust >= prevTrust ? 'trust_increased' : 'trust_decreased',
        });
      }
    }

    if (obs.unreachableCount > this.lastUnreachableCount) {
      this.counters.failuresObserved += 1;
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'failure_observed',
        description: `${this.agentName} encountered an unreachable destination or stalled path.`,
        involvedAgentIds: [this.agentId],
        beforeState: { activity: prev.activity, x: prev.x, y: prev.y },
        afterState: { activity: next.activity, x: next.x, y: next.y },
        outcome: 'navigation_failure',
      });
    }

    if (simSeconds - this.lastSampleSimSeconds >= sampleIntervalSimSeconds) {
      this.recordSample(obs, simSeconds, day, timeFormatted, realTimestamp);
    }

    this.latestState = cloneStateSnapshot(next);
    this.lastPeerTrust = { ...obs.peerTrust };
    this.lastUnreachableCount = obs.unreachableCount;
  }

  observeActionLifecycle(ev: ActionLifecycleEvent, realTimestamp: string): void {
    if (this.status !== 'active') return;
    if (ev.agentId === this.agentId) {
      if (ev.stage === 'cancelled') {
        this.counters.actionsCancelled += 1;
        this.counters.failuresObserved += 1;
        this.pushRecord({
          simSeconds: ev.simSeconds,
          day: ev.day,
          timeFormatted: ev.timeFormatted,
          realTimestamp,
          eventType: 'action_cancelled',
          description: ev.description,
          involvedAgentIds: [...ev.involvedAgentIds],
          beforeState: ev.beforeState,
          afterState: ev.afterState,
          outcome: ev.outcome,
        });
        return;
      }

      this.counters.actionsCompleted += 1;
      let eventType: MonitorObservationType = 'action_completed';

      if (ev.outcome === 'nourished') {
        this.counters.consumptionsNourished += 1;
        eventType = 'resource_consumed';
      } else if (ev.outcome === 'hydrated') {
        this.counters.consumptionsHydrated += 1;
        eventType = 'resource_consumed';
      } else if (ev.outcome === 'sickened') {
        this.counters.poisonings += 1;
        this.counters.failuresObserved += 1;
        eventType = 'resource_failed';
      } else if (ev.outcome === 'consume_failed' || ev.outcome === 'failed_unavailable') {
        this.counters.consumptionsFailed += 1;
        this.counters.failuresObserved += 1;
        eventType = 'resource_failed';
      } else if (ev.outcome === 'tool') {
        this.counters.toolsCrafted += 1;
        eventType = 'discovery_made';
      } else if (ev.outcome === 'fire') {
        this.counters.firesIgnited += 1;
        eventType = 'discovery_made';
      } else if (ev.outcome === 'shelter') {
        this.counters.sheltersBuilt += 1;
        eventType = 'discovery_made';
      } else if (ev.outcome === 'hunted') {
        this.counters.huntsSucceeded += 1;
        if (ev.involvedAgentIds.length > 1) {
          this.counters.cooperationEvents += 1;
          eventType = 'cooperation_event';
        }
      } else if (ev.outcome === 'deterred') {
        this.counters.predatorsDeterred += 1;
        this.counters.conflictEvents += 1;
        if (ev.involvedAgentIds.length > 1) {
          this.counters.cooperationEvents += 1;
          eventType = 'cooperation_event';
        } else {
          eventType = 'conflict_event';
        }
      } else if (ev.outcome === 'mauled') {
        this.counters.maulingsReceived += 1;
        this.counters.conflictEvents += 1;
        this.counters.failuresObserved += 1;
        eventType = 'conflict_event';
      } else if (ev.outcome === 'escaped' || ev.outcome === 'experiment_no_effect') {
        this.counters.failuresObserved += 1;
        eventType = 'failure_observed';
      } else if (ev.outcome === 'shared') {
        this.counters.cooperationEvents += 1;
        eventType = 'cooperation_event';
      } else if (ev.outcome === 'gestation_started') {
        this.counters.reproductionBonds += 1;
        this.counters.cooperationEvents += 1;
        eventType = 'reproduction_bonded';
      } else if (ev.outcome === 'socialized' || ev.outcome === 'observed_peer') {
        eventType = 'interaction_peer';
      }

      this.pushRecord({
        simSeconds: ev.simSeconds,
        day: ev.day,
        timeFormatted: ev.timeFormatted,
        realTimestamp,
        eventType,
        description: ev.description,
        involvedAgentIds: [...ev.involvedAgentIds],
        beforeState: ev.beforeState,
        afterState: ev.afterState,
        outcome: ev.outcome,
      });
      return;
    }

    if (ev.involvedAgentIds.includes(this.agentId)) {
      if (ev.stage !== 'completed') {
        return;
      }
      if (ev.outcome === 'shared' || ev.outcome === 'hunted' || ev.outcome === 'deterred') {
        this.counters.cooperationEvents += 1;
        this.pushRecord({
          simSeconds: ev.simSeconds,
          day: ev.day,
          timeFormatted: ev.timeFormatted,
          realTimestamp,
          eventType: 'cooperation_event',
          description: `${this.agentName} participated in cooperative ${ev.activity} initiated by ${ev.agentName}.`,
          involvedAgentIds: [...ev.involvedAgentIds],
          beforeState: null,
          afterState: cloneStateSnapshot(this.latestState),
          outcome: `peer_${ev.outcome}`,
        });
      } else if (ev.outcome === 'gestation_started') {
        this.counters.reproductionBonds += 1;
        this.pushRecord({
          simSeconds: ev.simSeconds,
          day: ev.day,
          timeFormatted: ev.timeFormatted,
          realTimestamp,
          eventType: 'reproduction_bonded',
          description: `${this.agentName} bonded with ${ev.agentName} (reproduction cycle initiated).`,
          involvedAgentIds: [...ev.involvedAgentIds],
          beforeState: null,
          afterState: cloneStateSnapshot(this.latestState),
          outcome: 'peer_bonded',
        });
      } else if (ev.outcome === 'socialized') {
        this.pushRecord({
          simSeconds: ev.simSeconds,
          day: ev.day,
          timeFormatted: ev.timeFormatted,
          realTimestamp,
          eventType: 'interaction_peer',
          description: `${this.agentName} engaged in social interaction with ${ev.agentName}.`,
          involvedAgentIds: [...ev.involvedAgentIds],
          beforeState: null,
          afterState: cloneStateSnapshot(this.latestState),
          outcome: 'peer_socialized',
        });
      }
      return;
    }

    this.isolationViolationsRejected += 1;
    throw new Error(
      `Monitor isolation violation in ${this.monitorId} (observeActionLifecycle): unrelated agent ${ev.agentId}`,
    );
  }

  observeCommunication(comm: CommunicationRecord, realTimestamp: string): void {
    if (this.status !== 'active') return;
    if (comm.speakerId === this.agentId) {
      this.counters.communicationsSent += 1;
      const involved = comm.listenerId ? [this.agentId, comm.listenerId] : [this.agentId];
      this.pushRecord({
        simSeconds: comm.simSeconds,
        day: Math.floor((6 * 60 + comm.simSeconds) / (24 * 60)) + 1,
        timeFormatted: comm.timeFormatted,
        realTimestamp,
        eventType: 'communication_sent',
        description: `${this.agentName} vocalized "${comm.rawSound}"${comm.translation ? ` (${comm.translation})` : ''}${comm.listenerName ? ` to ${comm.listenerName}` : ''}.`,
        involvedAgentIds: involved,
        beforeState: null,
        afterState: { social: this.latestState.social, expressionState: this.latestState.expressionState },
        outcome: comm.context ?? 'vocalized',
      });
      return;
    }

    if (comm.listenerId === this.agentId) {
      this.counters.communicationsReceived += 1;
      this.pushRecord({
        simSeconds: comm.simSeconds,
        day: Math.floor((6 * 60 + comm.simSeconds) / (24 * 60)) + 1,
        timeFormatted: comm.timeFormatted,
        realTimestamp,
        eventType: 'communication_received',
        description: `${this.agentName} heard "${comm.rawSound}" from ${comm.speakerName}.`,
        involvedAgentIds: [this.agentId, comm.speakerId],
        beforeState: null,
        afterState: { social: this.latestState.social },
        outcome: 'signal_received',
      });
      return;
    }

    this.isolationViolationsRejected += 1;
    throw new Error(
      `Monitor isolation violation in ${this.monitorId} (observeCommunication): unrelated speaker ${comm.speakerId}`,
    );
  }

  observeEvent(simEvent: SimEvent, realTimestamp: string): void {
    const isActor = simEvent.actorId === this.agentId;
    const isTarget = simEvent.targetId === this.agentId;
    if (!isActor && !isTarget) {
      this.isolationViolationsRejected += 1;
      throw new Error(
        `Monitor isolation violation in ${this.monitorId} (observeEvent): event #${simEvent.id} does not involve ${this.agentId}`,
      );
    }

    if (this.status !== 'active') return;
    if (
      simEvent.category === 'reproduction' &&
      isActor &&
      simEvent.message.includes('was born') &&
      this.records.some((r) => r.eventType === 'agent_born')
    ) {
      return;
    }

    const involved = [this.agentId];
    if (simEvent.actorId && simEvent.actorId !== this.agentId) involved.push(simEvent.actorId);
    if (simEvent.targetId && simEvent.targetId !== this.agentId && simEvent.category === 'social') {
      involved.push(simEvent.targetId);
    }

    let eventType: MonitorObservationType = 'interaction_peer';
    if (simEvent.category === 'danger') {
      eventType = 'conflict_event';
    } else if (simEvent.category === 'discovery') {
      eventType = 'discovery_made';
    } else if (simEvent.category === 'food') {
      eventType = 'resource_consumed';
    } else if (simEvent.category === 'reproduction') {
      eventType = 'reproduction_bonded';
    } else if (simEvent.category === 'death') {
      eventType = 'agent_died';
    }

    this.pushRecord({
      simSeconds: simEvent.simSeconds,
      day: simEvent.day,
      timeFormatted: simEvent.timeFormatted,
      realTimestamp,
      eventType,
      description: simEvent.message,
      involvedAgentIds: Array.from(new Set(involved)),
      beforeState: null,
      afterState: cloneStateSnapshot(this.latestState),
      outcome: simEvent.category,
    });
  }

  recordOffspringBorn(
    childId: string,
    childName: string,
    simSeconds: number,
    day: number,
    timeFormatted: string,
    realTimestamp: string,
  ): void {
    if (!this.offspringIds.includes(childId)) {
      this.offspringIds.push(childId);
    }
    this.counters.offspringBornCount += 1;
    this.pushRecord({
      simSeconds,
      day,
      timeFormatted,
      realTimestamp,
      eventType: 'offspring_born',
      description: `${this.agentName} became parent to newborn ${childName} (${childId}).`,
      involvedAgentIds: [this.agentId, childId],
      beforeState: { gestationTimer: this.latestState.gestationTimer },
      afterState: { gestationTimer: 0 },
      outcome: 'offspring_born',
    });
  }

  markDeceased(
    finalObs: AgentObservationInput,
    cause: string,
    simSeconds: number,
    day: number,
    timeFormatted: string,
    realTimestamp: string,
  ): void {
    this.assertAssignedAgent(finalObs.id, 'markDeceased');
    if (this.status === 'preserved_deceased') return;

    const prev = cloneStateSnapshot(this.latestState);
    this.latestState = cloneStateSnapshot(finalObs.state);
    this.lastPeerTrust = { ...finalObs.peerTrust };
    this.status = 'preserved_deceased';
    this.diedAtSimSeconds = simSeconds;
    this.diedAtRealIso = realTimestamp;
    this.deathCause = cause;

    this.recordSample(finalObs, simSeconds, day, timeFormatted, realTimestamp);
    this.pushRecord({
      simSeconds,
      day,
      timeFormatted,
      realTimestamp,
      eventType: 'agent_died',
      description: `${this.agentName} (${this.agentId}) died due to ${cause}. Complete record preserved by ${this.monitorId}.`,
      involvedAgentIds: [this.agentId],
      beforeState: prev,
      afterState: cloneStateSnapshot(finalObs.state),
      outcome: `deceased:${cause}`,
    });
  }

  finalize(
    obs: AgentObservationInput | null,
    simSeconds: number,
    day: number,
    timeFormatted: string,
    realTimestamp: string,
  ): void {
    if (obs) {
      this.assertAssignedAgent(obs.id, 'finalize');
      this.latestState = cloneStateSnapshot(obs.state);
      this.lastPeerTrust = { ...obs.peerTrust };
      if (this.status === 'active') {
        this.recordSample(obs, simSeconds, day, timeFormatted, realTimestamp);
      }
    }
    this.finalizedAtSimSeconds = simSeconds;
    this.finalizedAtRealIso = realTimestamp;
    if (this.status === 'active') {
      this.status = 'finalized_end';
      this.pushRecord({
        simSeconds,
        day,
        timeFormatted,
        realTimestamp,
        eventType: 'monitor_finalized',
        description: `Monitoring concluded at simulation end for ${this.agentName} (${this.agentId}); ${this.records.length} observations recorded.`,
        involvedAgentIds: [this.agentId],
        beforeState: null,
        afterState: cloneStateSnapshot(this.latestState),
        outcome: 'finalized_alive',
      });
    }
  }

  exportDossier(): AgentMonitorDossier {
    return {
      monitorId: this.monitorId,
      agentId: this.agentId,
      agentCode: this.agentCode,
      agentName: this.agentName,
      sex: this.sex,
      generation: this.generation,
      motherId: this.motherId,
      fatherId: this.fatherId,
      offspringIds: [...this.offspringIds],
      personality: { ...this.personality },
      brainAssignment: this.brainAssignment ? { ...this.brainAssignment } : undefined,
      spawnedAtSimSeconds: this.spawnedAtSimSeconds,
      spawnedAtRealIso: this.spawnedAtRealIso,
      initialAgeSeconds: this.initialAgeSeconds,
      maxLifespanSeconds: this.maxLifespanSeconds,
      status: this.status,
      diedAtSimSeconds: this.diedAtSimSeconds,
      diedAtRealIso: this.diedAtRealIso,
      deathCause: this.deathCause,
      finalizedAtSimSeconds: this.finalizedAtSimSeconds,
      finalizedAtRealIso: this.finalizedAtRealIso,
      isolationViolationsRejected: this.isolationViolationsRejected,
      initialState: cloneStateSnapshot(this.initialState),
      latestState: cloneStateSnapshot(this.latestState),
      finalPeerTrust: { ...this.lastPeerTrust },
      counters: { ...this.counters },
      records: this.records.map((r) => ({
        ...r,
        involvedAgentIds: [...r.involvedAgentIds],
        beforeState: r.beforeState ? { ...r.beforeState } : r.beforeState,
        afterState: r.afterState ? { ...r.afterState } : r.afterState,
      })),
      samples: this.samples.map((s) => ({ ...s, peerTrust: { ...s.peerTrust } })),
    };
  }
}
