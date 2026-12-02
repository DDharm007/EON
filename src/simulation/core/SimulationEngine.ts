import {
  createEmptyKnowledgeState,
  getAnimalSpeciesKey,
  getBelief,
} from '../ai/AgentKnowledge';
import {
  markTargetUnreachable,
  pruneExpiredUnreachables,
  recordAgentMemory,
} from '../ai/AgentMemory';
import { EmergentAgentBrain, IAgentBrain } from '../ai/AgentBrain';
import { readAIProviderConfigFromEnv, ResilientAIProvider } from '../ai/AIProvider';
import { ACTIVE_MULTI_BRAIN_POOL, HybridAgentBrain } from '../ai/HybridAgentBrain';
import {
  deriveBaselineExpression,
  mapProtoToLegacyExpression,
  updateAgentNeeds,
} from '../ai/NeedsSystem';
import {
  EXTRA_INDIVIDUAL_TEMPLATES,
  FOUNDING_PAIR,
  OFFSPRING_TEMPLATES,
} from '../characters/CharacterDefinitions';
import { FACIAL_EXPRESSIONS } from '../communication/PrimalLanguage';
import { InteractionSystem } from '../interactions/InteractionSystem';
import { Pathfinder } from '../navigation/Pathfinder';
import {
  directionFromVector,
  separateOverlappingAgents,
  stepAgentMovement,
} from '../navigation/Steering';
import {
  ActionLifecycleEvent,
  AgentBrainAssignment,
  AgentPlan,
  AgentState,
  CharacterDefinition,
  CommunicationRecord,
  SimulationConfig,
  SimulationSnapshot,
  SimulationSpeed,
  TribeMilestones,
  WeatherKind,
  WorldObject,
} from '../types';
import { MonitoringRegistry } from '../monitoring/MonitoringRegistry';
import { MonitoringSystemReport } from '../monitoring/types';
import { WildlifeSystem } from '../wildlife/WildlifeSystem';
import { WeatherSystem } from '../world/WeatherSystem';
import { createInitialWorldObjects } from '../world/WorldObjects';
import { stepWorldFirePhysics } from '../world/WorldPhysics';
import { TILE_SIZE, WorldMap } from '../world/WorldMap';
import { EventBus } from './EventBus';
import { SeededRandom } from './SeededRandom';
import { DEFAULT_SIMULATION_DURATION_SECONDS, SimulationClock } from './SimulationClock';

export const FIXED_DT = 0.05;
const MAX_SUBSTEPS_PER_FRAME = 25;
const MAX_COMM_LOG = 120;

export class SimulationEngine {
  readonly map: WorldMap;
  readonly pathfinder: Pathfinder;
  readonly eventBus: EventBus;
  readonly clock: SimulationClock;
  readonly wildlife: WildlifeSystem;
  readonly weather: WeatherSystem;
  readonly monitors: MonitoringRegistry;

  private rng: SeededRandom;
  private brain: IAgentBrain;
  private interactions: InteractionSystem;
  private objects: WorldObject[];
  private agents: AgentState[];
  private milestones: TribeMilestones;
  private communicationLog: CommunicationRecord[] = [];
  private commListeners = new Set<(record: CommunicationRecord) => void>();
  private nextCommId = 1;
  private selectedAgentId: string | null = 'kai';
  private accumulator = 0;
  private ambientEventTimer = 22;
  private respawnCheckTimer = 0;
  private nextBodyId = 1;
  private nextDynamicObjId = 1;
  private nextTemplateIndex = 0;
  private nextUniqueOffspringSeq = 1;
  private usedAgentIds = new Set<string>();
  private shuffledBrainPool: AgentBrainAssignment[] = [];
  private config: SimulationConfig;

  constructor(
    config: Partial<SimulationConfig> = {},
    brain?: IAgentBrain,
  ) {
    this.config = {
      maxDurationSeconds: config.maxDurationSeconds ?? DEFAULT_SIMULATION_DURATION_SECONDS,
      seed: config.seed ?? 4021,
      initialPopulation: Math.max(1, Math.min(10, config.initialPopulation ?? 2)),
      agentBrains: config.agentBrains,
      useServerProxy: config.useServerProxy,
      aiEndpoint: config.aiEndpoint,
    };

    const envAi = readAIProviderConfigFromEnv();
    const resolvedBrain =
      brain ??
      (config.useServerProxy
        ? new HybridAgentBrain(
            new ResilientAIProvider({
              provider: 'server-proxy',
              upstreamProvider: 'gemini',
              model: 'gemini-3.5-flash-lite',
              endpoint: config.aiEndpoint ?? '/api/brain',
            }),
          )
        : envAi.provider !== 'local-utility'
          ? new HybridAgentBrain(new ResilientAIProvider(envAi))
          : new EmergentAgentBrain());

    this.rng = new SeededRandom(this.config.seed);
    this.map = new WorldMap(this.config.seed);
    this.pathfinder = new Pathfinder(this.map);
    this.eventBus = new EventBus();
    this.clock = new SimulationClock(this.config.maxDurationSeconds);
    this.brain = resolvedBrain;
    this.interactions = new InteractionSystem();
    this.objects = createInitialWorldObjects(this.map);
    this.wildlife = new WildlifeSystem(this.map, this.rng);
    this.weather = new WeatherSystem();
    this.weather.reset(this.rng);
    this.monitors = new MonitoringRegistry();
    this.eventBus.subscribe((event) => {
      if (event.actorId || (event.targetId && this.monitors.getMonitorForAgent(event.targetId))) {
        this.monitors.observeEvent(event);
      }
    });
    this.milestones = this.createEmptyMilestones();
    this.agents = this.spawnInitialAgents();
    this.registerInitialMonitors();

    this.eventBus.emit(
      this.clock.getSnapshot(),
      'system',
      `Dawn in PRIMORDIA: ${this.agents.length} naive hominins awaken in an unknown valley with no knowledge, tools, or fire.`,
      undefined,
      undefined,
      undefined,
      'major',
    );
  }

  private createEmptyMilestones(): TribeMilestones {
    return {
      reproduced: false,
      foragedWild: false,
      craftedTool: false,
      huntedOrSurvived: false,
      births: 0,
      toolsCrafted: 0,
      funeraryStage: 'abandon',
      deaths: 0,
      scavengerOfferings: 0,
      burials: 0,
    };
  }

  private createAgentFromDef(
    def: CharacterDefinition,
    x: number,
    y: number,
    generation: number,
    ageScale: number,
    initialAgeSeconds: number,
    maxLifespanSeconds: number,
    idx: number,
    visualTemplateId: string = def.id,
    brainAssignment?: AgentBrainAssignment,
    lineage?: { motherId?: string | null; fatherId?: string | null; createdAtSimSeconds?: number },
  ): AgentState {
    const expKey = 'I' as const;
    const configuredBrains = this.config.agentBrains;
    const assignedBrain =
      brainAssignment ??
      (configuredBrains && configuredBrains.length > 0
        ? configuredBrains[idx % configuredBrains.length]
        : this.config.useServerProxy
          ? (this.shuffledBrainPool.length > 0
              ? this.shuffledBrainPool[idx % this.shuffledBrainPool.length]
              : this.rng.pick(ACTIVE_MULTI_BRAIN_POOL))
          : undefined);

    this.usedAgentIds.add(def.id);

    const jitterNeed = (base: number, span: number, min: number, max: number) =>
      Math.max(min, Math.min(max, Math.round(base + this.rng.range(-span, span))));

    const initialNeeds =
      generation === 1
        ? {
            hunger: jitterNeed(def.initialNeeds.hunger, 6, 20, 44),
            thirst: jitterNeed(def.initialNeeds.thirst, 6, 20, 42),
            energy: jitterNeed(def.initialNeeds.energy, 5, 78, 95),
            safety: jitterNeed(def.initialNeeds.safety, 5, 68, 88),
            social: jitterNeed(def.initialNeeds.social, 8, 44, 68),
            curiosity: jitterNeed(def.initialNeeds.curiosity, 8, 54, 84),
          }
        : { ...def.initialNeeds };

    return {
      id: def.id,
      visualTemplateId,
      code: def.code,
      name: def.name,
      sex: def.sex,
      generation,
      ageScale,
      hasTool: false,
      health: 100,
      sicknessTimer: 0,
      ageSeconds: initialAgeSeconds,
      maxLifespanSeconds,
      damageCooldown: 0,
      gestationTimer: 0,
      reproduceCooldown: generation > 1 ? 65 : this.rng.range(45, 75),
      personality: { ...def.personality },
      visual: { ...def.visual },
      x,
      y,
      vx: 0,
      vy: 0,
      walkSpeed: def.walkSpeed,
      runSpeed: def.runSpeed,
      facing: this.rng.chance(0.5) ? 'right' : 'left',
      posture: 'idle',
      expression: mapProtoToLegacyExpression(expKey),
      expressionKey: expKey,
      expressionState: FACIAL_EXPRESSIONS[expKey].state,
      gesture: 'none',
      carrying: null,
      carriedSpeciesKey: null,
      needs: initialNeeds,
      activity: 'idle',
      activityLabel: 'Unfamiliar with surroundings',
      goalLabel: 'Perceive & learn',
      phase: 'deciding',
      targetObjectId: null,
      targetAgentId: null,
      targetWildlifeId: null,
      targetSpeciesKey: null,
      path: [],
      pathIndex: 0,
      actionTimer: 0,
      actionDuration: 2,
      decisionCooldown: this.rng.range(0.15, 0.95),
      reactionTimer: 0,
      speechText: null,
      speechQuantity: null,
      speechTimer: 0,
      lastUtterance: null,
      lastDecision: null,
      recentTargets: [],
      unreachableTargets: {},
      memory: [],
      inboxSignals: [],
      knowledge: createEmptyKnowledgeState(),
      repathCooldown: 0,
      lastStepStuckTime: 0,
      lastProgressX: x,
      lastProgressY: y,
      inCave: this.map.isInCave(x, y),
      brainAssignment: assignedBrain ? { ...assignedBrain } : undefined,
      motherId: lineage?.motherId ?? null,
      fatherId: lineage?.fatherId ?? null,
      gestationPartnerId: null,
      offspringIds: [],
      createdAtSimSeconds: lineage?.createdAtSimSeconds ?? 0,
    };
  }

  private registerInitialMonitors(): void {
    const clockSnap = this.clock.getSnapshot();
    for (const agent of this.agents) {
      this.monitors.registerAgent(
        agent,
        clockSnap,
        this.map.getBiomeAtWorld(agent.x, agent.y),
        'initial',
      );
    }
  }

  private pickVariedSpawnPoint(
    fallbackTile: { x: number; y: number },
    placed: Array<{ x: number; y: number }>,
    idx: number,
  ): { x: number; y: number } {
    const clearingAnchor = this.pathfinder.findNearestWalkableTile(24, 23) ?? fallbackTile;
    const clearingCenter = this.map.tileToWorldCenter(clearingAnchor.x, clearingAnchor.y);
    const predators = this.wildlife.getAnimals().filter((w) => w.role === 'predator');
    const anchor = placed[0];
    const minSep = idx <= 1 ? 96 : 40;

    for (let attempt = 0; attempt < 140; attempt++) {
      const tx = this.rng.int(4, this.map.width - 5);
      const ty = this.rng.int(7, this.map.height - 5);
      if (!this.map.isWalkable(tx, ty)) continue;
      const tileType = this.map.getTile(tx, ty);
      if (tileType === 'SHALLOW_WATER' || tileType === 'WATER') continue;

      const pt = this.map.tileToWorldCenter(tx, ty);
      if (placed.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < minSep)) continue;
      if (anchor && attempt < 100 && Math.hypot(pt.x - anchor.x, pt.y - anchor.y) > 360) continue;
      if (predators.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 220)) continue;
      if (this.pathfinder.findPath(pt, clearingCenter).length === 0) continue;

      return pt;
    }

    const safeTile = this.map.isWalkable(fallbackTile.x, fallbackTile.y)
      ? fallbackTile
      : this.pathfinder.findNearestWalkableTile(fallbackTile.x, fallbackTile.y) ?? { x: 22, y: 23 };
    return {
      x: safeTile.x * TILE_SIZE + TILE_SIZE / 2,
      y: safeTile.y * TILE_SIZE + TILE_SIZE / 2,
    };
  }

  private buildShuffledBrainPool(): AgentBrainAssignment[] {
    const brainRng = new SeededRandom(this.config.seed + 7919);
    const pool = ACTIVE_MULTI_BRAIN_POOL.map((b) => ({ ...b }));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = brainRng.int(0, i);
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool;
  }

  private spawnInitialAgents(): AgentState[] {
    this.nextTemplateIndex = 0;
    this.nextUniqueOffspringSeq = 1;
    this.usedAgentIds.clear();
    this.shuffledBrainPool = this.buildShuffledBrainPool();
    const pool: Array<CharacterDefinition & { visualTemplateId?: string }> = [
      ...FOUNDING_PAIR,
      ...OFFSPRING_TEMPLATES,
      ...EXTRA_INDIVIDUAL_TEMPLATES,
    ];
    const count = Math.max(1, Math.min(pool.length, this.config.initialPopulation ?? 2));
    const placed: Array<{ x: number; y: number }> = [];

    return pool.slice(0, count).map((def, idx) => {
      const spawnPt = this.pickVariedSpawnPoint(def.spawnTile, placed, idx);
      placed.push(spawnPt);
      const maxLifespan = 2400 + (idx % 4) * 180;
      return this.createAgentFromDef(
        def,
        spawnPt.x,
        spawnPt.y,
        1,
        1.0,
        180,
        maxLifespan,
        idx,
        def.visualTemplateId ?? def.id,
      );
    });
  }

  private spawnOffspringNear(
    mother: AgentState,
    clockSnap: ReturnType<SimulationClock['getSnapshot']>,
  ): void {
    if (this.agents.length >= 10) return;
    const unusedTemplate = OFFSPRING_TEMPLATES.find((t) => !this.usedAgentIds.has(t.id));
    const template =
      unusedTemplate ?? OFFSPRING_TEMPLATES[this.nextTemplateIndex % OFFSPRING_TEMPLATES.length];
    this.nextTemplateIndex += 1;

    let uniqueId = template.id;
    while (this.usedAgentIds.has(uniqueId)) {
      uniqueId = `${template.id}-${++this.nextUniqueOffspringSeq}`;
    }
    const uniqueCode =
      uniqueId === template.id
        ? template.code
        : `HOM-${String(this.usedAgentIds.size + 1).padStart(2, '0')}`;

    const motherTile = this.map.worldToTile(mother.x, mother.y);
    const spawnTile =
      this.pathfinder.findNearestWalkableTile(motherTile.x, motherTile.y) ?? motherTile;
    const sx = spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    const sy = spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
    const fatherId = mother.gestationPartnerId ?? null;
    mother.gestationPartnerId = null;

    const childBrain =
      this.config.agentBrains && this.config.agentBrains.length > 0
        ? this.config.agentBrains[this.agents.length % this.config.agentBrains.length]
        : this.config.useServerProxy
          ? this.rng.pick(ACTIVE_MULTI_BRAIN_POOL)
          : mother.brainAssignment;

    const child = this.createAgentFromDef(
      { ...template, id: uniqueId, code: uniqueCode },
      sx,
      sy,
      mother.generation + 1,
      0.76,
      0,
      1150,
      this.agents.length,
      template.id,
      childBrain,
      { motherId: mother.id, fatherId, createdAtSimSeconds: clockSnap.elapsedSimSeconds },
    );
    this.agents.push(child);
    this.milestones.births += 1;
    mother.offspringIds = [...(mother.offspringIds ?? []), child.id];
    if (fatherId) {
      const father = this.agents.find((a) => a.id === fatherId);
      if (father) {
        father.offspringIds = [...(father.offspringIds ?? []), child.id];
      }
    }

    this.monitors.registerNewborn(
      child,
      mother.id,
      fatherId,
      clockSnap,
      this.map.getBiomeAtWorld(child.x, child.y),
    );

    recordAgentMemory(mother, {
      simSeconds: clockSnap.elapsedSimSeconds,
      kind: 'milestone',
      summary: `Gave birth to ${child.name}`,
      targetId: child.id,
    });

    this.eventBus.emit(
      clockSnap,
      'reproduction',
      `${child.name} (Gen ${child.generation}) was born to ${mother.name}! Tribe population is now ${this.agents.length}.`,
      child.id,
      child.name,
      undefined,
      'major',
    );
  }

  private handleAgentDeath(
    deceased: AgentState,
    cause: string,
    clockSnap: ReturnType<SimulationClock['getSnapshot']>,
  ): void {
    this.monitors.markAgentDeceased(
      deceased,
      cause,
      clockSnap,
      this.map.getBiomeAtWorld(deceased.x, deceased.y),
    );
    this.brain.forgetAgent?.(deceased.id);
    this.interactions.releasePeerBond(deceased, this.agents);
    this.interactions.releaseReservations(deceased, this.objects);
    this.agents = this.agents.filter((a) => a.id !== deceased.id);
    this.milestones.deaths += 1;

    const tile = this.map.worldToTile(deceased.x, deceased.y);
    const bodyObj: WorldObject = {
      id: `body-${this.nextBodyId++}`,
      kind: 'fallen_body',
      speciesKey: 'env:fallen_body',
      label: `Fallen ${deceased.name}`,
      x: deceased.x,
      y: deceased.y,
      tileX: tile.x,
      tileY: tile.y,
      interactRadius: 26,
      collidable: false,
      footprintTiles: [],
      interactive: true,
      quantity: 1,
      maxQuantity: 1,
      regrowTimer: 0,
      occupiedBy: null,
      active: true,
      insideCave: this.map.isInCave(deceased.x, deceased.y),
      deceasedName: deceased.name,
      offeredToScavengers: false,
      physical: {
        nutrition: 0,
        hydration: 0,
        toxicity: 0,
        restRecovery: 0,
        warmth: 0,
        portableItem: null,
        hard: false,
        flammable: false,
      },
    };
    this.objects.push(bodyObj);

    if (this.selectedAgentId === deceased.id) {
      this.selectedAgentId = this.agents[0]?.id ?? null;
    }

    this.eventBus.emit(
      clockSnap,
      'death',
      `${deceased.name} passed away (${cause}).`,
      deceased.id,
      deceased.name,
      bodyObj.id,
      'major',
    );
  }

  stepFrame(realDeltaSeconds: number): void {
    if (this.clock.getStatus() !== 'running') {
      return;
    }

    const clampedRealDt = Math.min(0.1, Math.max(0, realDeltaSeconds));
    const simDelta = clampedRealDt * this.clock.getSpeed();
    this.accumulator += simDelta;

    let substeps = 0;
    while (this.accumulator + 1e-9 >= FIXED_DT && substeps < MAX_SUBSTEPS_PER_FRAME) {
      this.stepFixed(FIXED_DT);
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
      substeps++;
      if (this.clock.getStatus() !== 'running') {
        this.accumulator = 0;
        break;
      }
    }
  }

  stepSimSeconds(simSeconds: number): void {
    let remaining = simSeconds;
    while (remaining > 0.0001 && this.clock.getStatus() === 'running') {
      const dt = Math.min(FIXED_DT, remaining);
      this.stepFixed(dt);
      remaining -= dt;
    }
  }

  subscribeCommunications(listener: (record: CommunicationRecord) => void): () => void {
    this.commListeners.add(listener);
    return () => {
      this.commListeners.delete(listener);
    };
  }

  private recordCommunication = (rec: Omit<CommunicationRecord, 'id'>): void => {
    const fullRecord: CommunicationRecord = {
      id: this.nextCommId++,
      ...rec,
    };
    this.communicationLog.unshift(fullRecord);
    if (this.communicationLog.length > MAX_COMM_LOG) {
      this.communicationLog.length = MAX_COMM_LOG;
    }
    this.monitors.observeCommunication(fullRecord);
    for (const listener of this.commListeners) {
      listener(fullRecord);
    }
  };

  private handleActionLifecycle = (ev: ActionLifecycleEvent): void => {
    this.monitors.observeActionLifecycle(ev);
  };

  private stepFixed(dt: number): void {
    const completedNow = this.clock.advance(dt);
    const clockSnap = this.clock.getSnapshot();
    const isNight = clockSnap.hour >= 20 || clockSnap.hour < 5;

    this.weather.update(dt, this.rng, clockSnap, this.eventBus);
    const curWeather = this.weather.getKind();

    this.wildlife.update(
      dt,
      this.agents,
      this.objects,
      this.map,
      this.rng,
      this.eventBus,
      clockSnap,
      curWeather,
    );
    this.updateEnvironment(dt, isNight, curWeather);

    // Iterate over a snapshot copy so births or deaths safely mutate this.agents
    for (const agent of [...this.agents]) {
      agent.ageSeconds += dt;
      if (agent.damageCooldown > 0) {
        agent.damageCooldown = Math.max(0, agent.damageCooldown - dt);
      }
      if (agent.sicknessTimer > 0) {
        agent.sicknessTimer = Math.max(0, agent.sicknessTimer - dt);
      }
      if (agent.reactionTimer > 0) {
        agent.reactionTimer = Math.max(0, agent.reactionTimer - dt);
      }
      if (agent.speechTimer > 0) {
        agent.speechTimer = Math.max(0, agent.speechTimer - dt);
        if (agent.speechTimer <= 0) {
          agent.speechText = null;
          agent.speechQuantity = null;
        }
      }
      if (agent.reproduceCooldown > 0) {
        agent.reproduceCooldown = Math.max(0, agent.reproduceCooldown - dt);
      }
      if (agent.generation > 1 && agent.ageScale < 0.96) {
        agent.ageScale = Math.min(0.96, agent.ageScale + 0.0012 * dt);
      }
      if (agent.gestationTimer > 0) {
        agent.gestationTimer -= dt;
        if (agent.gestationTimer <= 0) {
          agent.gestationTimer = 0;
          this.spawnOffspringNear(agent, clockSnap);
        }
      }

      const nearbyPred = !agent.inCave ? this.wildlife.getNearestPredator(agent.x, agent.y, 105) : null;
      const predNear = nearbyPred !== null;
      updateAgentNeeds(agent, this.agents, this.objects, dt, isNight, predNear, curWeather, this.map);

      // Health updates (starvation / dehydration / sickness / old age / healing)
      let deathCause: string | null = null;
      if (agent.needs.hunger >= 99) {
        agent.health = Math.max(0, agent.health - 2.4 * dt);
        if (agent.health <= 0) deathCause = 'starvation';
      } else if (agent.needs.thirst >= 99) {
        agent.health = Math.max(0, agent.health - 2.4 * dt);
        if (agent.health <= 0) deathCause = 'dehydration';
      } else if (agent.sicknessTimer > 0) {
        agent.health = Math.max(0, agent.health - 0.65 * dt);
        if (agent.health <= 0) deathCause = 'poisoning';
      } else if (agent.ageSeconds >= agent.maxLifespanSeconds) {
        agent.health = Math.max(0, agent.health - 5.0 * dt);
        if (agent.health <= 0) deathCause = 'old age';
      } else if (agent.needs.hunger < 70 && agent.needs.thirst < 70 && agent.health < 100) {
        agent.health = Math.min(100, agent.health + 0.65 * dt);
      }
      if (agent.health <= 0) {
        this.handleAgentDeath(agent, deathCause ?? 'predator wounds', clockSnap);
        continue;
      }

      // Only interrupt to flee/reassess if this agent has ALREADY learned that predator species is dangerous!
      const learnedPredThreat = nearbyPred
        ? (getBelief(agent, 'confront', getAnimalSpeciesKey(nearbyPred))?.avgHealthDelta ?? 0) < -3
        : false;
      if (
        learnedPredThreat &&
        agent.activity !== 'retreat' &&
        agent.activity !== 'flee_predator' &&
        agent.activity !== 'deter_predator' &&
        agent.phase !== 'deciding'
      ) {
        this.interactions.releasePeerBond(agent, this.agents);
        this.interactions.releaseReservations(agent, this.objects);
        agent.targetObjectId = null;
        agent.targetAgentId = null;
        agent.targetWildlifeId = null;
        agent.targetSpeciesKey = null;
        agent.phase = 'deciding';
        agent.decisionCooldown = 0;
      }

      if (agent.phase === 'deciding') {
        agent.decisionCooldown -= dt;
        if (agent.decisionCooldown <= 0) {
          const plan = this.brain.decideNextAction(agent, {
            agents: this.agents,
            objects: this.objects,
            wildlife: this.wildlife.getAnimals(),
            milestones: this.milestones,
            map: this.map,
            rng: this.rng,
            isNight,
            weather: curWeather,
            simSeconds: clockSnap.elapsedSimSeconds,
          });
          this.applyPlan(agent, plan);
        }
      } else if (agent.phase === 'moving') {
        const isRunning = agent.posture === 'run';
        if (agent.repathCooldown > 0) {
          agent.repathCooldown = Math.max(0, agent.repathCooldown - dt);
        }

        if (agent.targetAgentId) {
          const peer = this.agents.find((a) => a.id === agent.targetAgentId);
          if (
            !peer ||
            peer.posture === 'sleep' ||
            peer.activity === 'flee_predator' ||
            peer.activity === 'deter_predator'
          ) {
            this.abortMovingToDecide(agent, clockSnap.elapsedSimSeconds, false);
            continue;
          }
          if (Math.hypot(peer.x - agent.x, peer.y - agent.y) < 26) {
            agent.path = [];
            agent.pathIndex = 0;
            this.enterActingPhase(agent, clockSnap);
            continue;
          }
          if (!this.repathMovingTarget(agent, peer.x, peer.y)) {
            this.abortMovingToDecide(agent, clockSnap.elapsedSimSeconds, true);
            continue;
          }
        } else if (
          (agent.activity === 'hunt_prey' ||
            agent.activity === 'confront' ||
            agent.activity === 'deter_predator') &&
          agent.targetWildlifeId
        ) {
          const animal = this.wildlife.getAnimals().find((w) => w.id === agent.targetWildlifeId);
          if (!animal || !animal.alive) {
            this.abortMovingToDecide(agent, clockSnap.elapsedSimSeconds, false);
            continue;
          }
          if (Math.hypot(animal.x - agent.x, animal.y - agent.y) < 28) {
            agent.path = [];
            agent.pathIndex = 0;
            this.enterActingPhase(agent, clockSnap);
            continue;
          }
          if (!this.repathMovingTarget(agent, animal.x, animal.y)) {
            this.abortMovingToDecide(agent, clockSnap.elapsedSimSeconds, true);
            continue;
          }
        }

        const moveState = stepAgentMovement(agent, this.agents, this.map, dt, isRunning);
        this.wildlife.recordTrack(
          agent.id,
          agent.x,
          agent.y,
          agent.vx,
          agent.vy,
          'agent',
          this.map,
          clockSnap.elapsedSimSeconds,
        );
        if (moveState === 'arrived') {
          this.enterActingPhase(agent, clockSnap);
        } else if (moveState === 'stuck') {
          this.abortMovingToDecide(agent, clockSnap.elapsedSimSeconds, true);
        }
      } else if (agent.phase === 'acting') {
        this.interactions.tickAction(agent, dt, {
          agents: this.agents,
          objects: this.objects,
          wildlife: this.wildlife,
          milestones: this.milestones,
          map: this.map,
          eventBus: this.eventBus,
          clock: clockSnap,
          rng: this.rng,
          weather: curWeather,
          nextDynamicId: () => this.nextDynamicObjId++,
          onCommunication: this.recordCommunication,
          onActionLifecycle: this.handleActionLifecycle,
        });

        if (agent.actionTimer >= agent.actionDuration) {
          this.interactions.completeAction(agent, {
            agents: this.agents,
            objects: this.objects,
            wildlife: this.wildlife,
            milestones: this.milestones,
            map: this.map,
            eventBus: this.eventBus,
            clock: clockSnap,
            rng: this.rng,
            weather: curWeather,
            nextDynamicId: () => this.nextDynamicObjId++,
            onCommunication: this.recordCommunication,
            onActionLifecycle: this.handleActionLifecycle,
          });
          agent.phase = 'deciding';
          agent.decisionCooldown = this.rng.range(0.35, 1.0);
        }
      }

      if (agent.reactionTimer <= 0 && agent.phase !== 'acting') {
        agent.expression = deriveBaselineExpression(agent);
      }
    }

    separateOverlappingAgents(this.agents, this.map);
    this.monitors.observeTick(this.agents, clockSnap, (x, y) => this.map.getBiomeAtWorld(x, y));

    if (completedNow) {
      this.eventBus.emit(
        this.clock.getSnapshot(),
        'system',
        'Simulation duration reached. The primordial chronicle pauses here.',
      );
      this.monitors.finalizeAll(this.agents, this.clock.getSnapshot(), (x, y) =>
        this.map.getBiomeAtWorld(x, y),
      );
    }
  }

  private abortMovingToDecide(agent: AgentState, simSeconds: number, markFailed: boolean): void {
    if (markFailed) {
      const failedId = agent.targetObjectId ?? agent.targetAgentId ?? agent.targetWildlifeId;
      if (failedId) {
        markTargetUnreachable(agent, failedId, simSeconds);
      }
    }
    this.interactions.releaseReservations(agent, this.objects);
    agent.phase = 'deciding';
    agent.activity = 'idle';
    agent.posture = 'idle';
    agent.targetObjectId = null;
    agent.targetAgentId = null;
    agent.targetWildlifeId = null;
    agent.path = [];
    agent.pathIndex = 0;
    agent.decisionCooldown = 0.5;
  }

  private repathMovingTarget(agent: AgentState, targetX: number, targetY: number): boolean {
    if (agent.repathCooldown > 0) return true;
    const pathEnd = agent.path[agent.path.length - 1];
    if (pathEnd && Math.hypot(targetX - pathEnd.x, targetY - pathEnd.y) <= 24) {
      return true;
    }

    agent.repathCooldown = 0.45;
    const startTile = this.map.worldToTile(agent.x, agent.y);
    const goalTile = this.map.worldToTile(targetX, targetY);
    let safeGoal = { x: targetX, y: targetY };
    if (!this.map.isWalkable(goalTile.x, goalTile.y)) {
      const adj = this.pathfinder.findNearestWalkableTile(goalTile.x, goalTile.y, startTile);
      if (adj) safeGoal = this.map.tileToWorldCenter(adj.x, adj.y);
    }
    const newPath = this.pathfinder.findPath({ x: agent.x, y: agent.y }, safeGoal);
    if (newPath.length === 0) return false;
    agent.path = newPath;
    agent.pathIndex = 0;
    return true;
  }

  private applyPlan(agent: AgentState, plan: AgentPlan): void {
    this.interactions.releasePeerBond(agent, this.agents);
    this.interactions.releaseReservations(agent, this.objects);

    agent.activity = plan.activity;
    agent.goalLabel = plan.goalLabel;
    agent.targetObjectId = plan.targetObjectId ?? null;
    agent.targetAgentId = plan.targetAgentId ?? null;
    agent.targetWildlifeId = plan.targetWildlifeId ?? null;
    agent.targetSpeciesKey = plan.targetSpeciesKey ?? null;
    agent.actionDuration = plan.duration;
    agent.actionTimer = 0;
    agent.repathCooldown = 0;
    agent.lastStepStuckTime = 0;
    agent.lastProgressX = agent.x;
    agent.lastProgressY = agent.y;

    const reserveExclusiveTarget = () => {
      if (!agent.targetObjectId) return;
      const obj = this.objects.find((o) => o.id === agent.targetObjectId);
      if (
        obj &&
        (obj.kind === 'leaf_shelter' ||
          obj.kind === 'cave_shelter' ||
          obj.kind === 'stone' ||
          obj.kind === 'fallen_body' ||
          (obj.kind === 'meat_carcass' && obj.quantity <= 1)) &&
        !obj.occupiedBy
      ) {
        obj.occupiedBy = agent.id;
      }
    };

    const dest = plan.destination;
    if (!dest) {
      reserveExclusiveTarget();
      this.enterActingPhase(agent, this.clock.getSnapshot());
      return;
    }

    const dist = Math.hypot(dest.x - agent.x, dest.y - agent.y);
    if (dist <= 18) {
      reserveExclusiveTarget();
      this.enterActingPhase(agent, this.clock.getSnapshot());
      return;
    }

    const startTile = this.map.worldToTile(agent.x, agent.y);
    const goalTile = this.map.worldToTile(dest.x, dest.y);
    let safeGoal = dest;
    if (!this.map.isWalkable(goalTile.x, goalTile.y)) {
      const adj = this.pathfinder.findNearestWalkableTile(goalTile.x, goalTile.y, startTile);
      if (adj) {
        safeGoal = this.map.tileToWorldCenter(adj.x, adj.y);
      }
    }

    const path = this.pathfinder.findPath({ x: agent.x, y: agent.y }, safeGoal);
    if (path.length === 0) {
      const failedId = agent.targetObjectId ?? agent.targetAgentId ?? agent.targetWildlifeId;
      if (failedId) {
        markTargetUnreachable(agent, failedId, this.clock.getElapsedSeconds());
      }
      agent.phase = 'deciding';
      agent.activity = 'idle';
      agent.posture = 'idle';
      agent.targetObjectId = null;
      agent.targetAgentId = null;
      agent.targetWildlifeId = null;
      agent.targetSpeciesKey = null;
      agent.decisionCooldown = 0.7;
      return;
    }

    reserveExclusiveTarget();
    agent.path = path;
    agent.pathIndex = 0;
    agent.phase = 'moving';
    agent.posture = plan.run ? 'run' : 'walk';
    agent.gesture = agent.carrying ? 'hold' : 'none';
    agent.activityLabel = `Heading to ${plan.goalLabel.toLowerCase()}`;
    agent.facing = directionFromVector(path[0].x - agent.x, path[0].y - agent.y, agent.facing);
  }

  private enterActingPhase(
    agent: AgentState,
    clockSnap: ReturnType<SimulationClock['getSnapshot']>,
  ): void {
    agent.phase = 'acting';
    agent.vx = 0;
    agent.vy = 0;
    agent.actionTimer = 0;
    this.interactions.beginAction(agent, {
      agents: this.agents,
      objects: this.objects,
      wildlife: this.wildlife,
      milestones: this.milestones,
      map: this.map,
      eventBus: this.eventBus,
      clock: clockSnap,
      rng: this.rng,
      weather: this.weather.getKind(),
      nextDynamicId: () => this.nextDynamicObjId++,
      onCommunication: this.recordCommunication,
      onActionLifecycle: this.handleActionLifecycle,
    });
  }

  private updateEnvironment(dt: number, isNight: boolean, weather: WeatherKind = 'clear'): void {
    stepWorldFirePhysics(this.objects, dt, weather);

    this.respawnCheckTimer += dt;
    if (this.respawnCheckTimer >= 5) {
      this.respawnCheckTimer = 0;
      const now = this.clock.getElapsedSeconds();
      for (const ag of this.agents) {
        pruneExpiredUnreachables(ag, now);
      }

      this.objects = this.objects.filter(
        (obj) =>
          !(
            (obj.kind === 'meat_carcass' || obj.kind === 'campfire') &&
            (!obj.active || obj.quantity <= 0)
          ),
      );

      const wetBoost = weather === 'rain' || weather === 'storm' ? 8 : 5;
      for (const obj of this.objects) {
        if (
          (obj.kind === 'berry_bush' ||
            obj.kind === 'fruit_tree' ||
            obj.kind === 'toxic_plant' ||
            obj.kind === 'wild_roots' ||
            obj.kind === 'tuber_patch' ||
            obj.kind === 'wild_nuts' ||
            obj.kind === 'mushroom_patch' ||
            obj.kind === 'toxic_mushroom' ||
            obj.kind === 'flower_patch' ||
            obj.kind === 'reed_clump' ||
            obj.kind === 'dry_leaves' ||
            obj.kind === 'fallen_log' ||
            obj.kind === 'dead_tree' ||
            obj.kind === 'mud_patch' ||
            obj.kind === 'spring_pool' ||
            obj.kind === 'flint_deposit') &&
          obj.quantity < obj.maxQuantity
        ) {
          const isFloraOrWater =
            obj.kind !== 'flint_deposit' && obj.kind !== 'dead_tree' && obj.kind !== 'fallen_log';
          obj.regrowTimer += isFloraOrWater ? wetBoost : 5;
          const threshold = obj.regrowInterval ?? 45;
          if (obj.regrowTimer >= threshold) {
            obj.regrowTimer = 0;
            obj.quantity = Math.min(obj.maxQuantity, obj.quantity + 1);
          }
        } else if ((obj.kind === 'stone' || obj.kind === 'branch' || obj.kind === 'animal_bones') && !obj.active) {
          obj.regrowTimer += 5;
          if (obj.regrowTimer >= 65) {
            obj.regrowTimer = 0;
            obj.active = true;
            obj.quantity = 1;
          }
        }
      }
    }

    this.ambientEventTimer -= dt;
    if (this.ambientEventTimer <= 0) {
      this.ambientEventTimer = this.rng.range(28, 48);
      const awake = this.agents.filter((a) => a.posture !== 'sleep');
      if (awake.length > 0) {
        const reactor = this.rng.pick(awake);
        const stimuli = isNight
          ? ['a distant howl in the dark', 'rustling brush nearby', 'a snapping twig outside']
          : ['rustling foliage in the thicket', 'a startled bird flight', 'distant hoofbeats'];
        const stimulus = this.rng.pick(stimuli);

        reactor.expressionKey = 'S';
        reactor.expressionState = FACIAL_EXPRESSIONS.S.state;
        reactor.expression = mapProtoToLegacyExpression('S');
        reactor.reactionTimer = 2.0;
        if (reactor.phase !== 'moving') {
          reactor.posture = 'look_around';
        }

        this.eventBus.emit(
          this.clock.getSnapshot(),
          'exploration',
          `${reactor.name} noticed ${stimulus}.`,
          reactor.id,
          reactor.name,
        );
      }
    }
  }

  play(): void {
    this.clock.play();
  }

  pause(): void {
    this.clock.pause();
  }

  resume(): void {
    this.clock.resume();
  }

  togglePlay(): void {
    this.clock.togglePlay();
  }

  setSpeed(speed: SimulationSpeed): void {
    this.clock.setSpeed(speed);
  }

  reset(maxDurationSeconds?: number, nextSeed?: number): void {
    this.accumulator = 0;
    this.ambientEventTimer = 22;
    this.respawnCheckTimer = 0;
    this.nextBodyId = 1;
    this.nextDynamicObjId = 1;
    this.nextCommId = 1;
    this.communicationLog = [];
    for (const ag of this.agents) {
      this.brain.forgetAgent?.(ag.id);
    }
    this.rng = new SeededRandom(nextSeed ?? this.config.seed);
    this.clock.reset(maxDurationSeconds);
    this.eventBus.clear();
    this.map.recomputeBaseWalkability();
    this.objects = createInitialWorldObjects(this.map);
    this.wildlife.reset(this.map, this.rng);
    this.weather.reset(this.rng);
    this.milestones = this.createEmptyMilestones();
    this.monitors.reset();
    this.agents = this.spawnInitialAgents();
    this.registerInitialMonitors();
    this.selectedAgentId = this.agents[0]?.id ?? null;

    this.eventBus.emit(
      this.clock.getSnapshot(),
      'system',
      `Simulation reset. ${this.agents.length} naive hominins awaken with no knowledge, tools, or fire.`,
      undefined,
      undefined,
      undefined,
      'major',
    );
  }

  selectAgent(agentId: string | null): void {
    this.selectedAgentId = agentId;
  }

  getSelectedAgentId(): string | null {
    return this.selectedAgentId;
  }

  getAgents(): readonly AgentState[] {
    return this.agents;
  }

  getObjects(): readonly WorldObject[] {
    return this.objects;
  }

  assignAgentBrain(agentId: string, assignment: AgentBrainAssignment): boolean {
    const ag = this.agents.find((a) => a.id === agentId);
    if (!ag) return false;
    ag.brainAssignment = { ...assignment };
    return true;
  }

  getBrainMetrics() {
    if (this.brain instanceof HybridAgentBrain) {
      return this.brain.getMetrics();
    }
    return { provider: null, fallbackCount: 0, pendingRequests: 0 };
  }

  getMonitoringReport(): MonitoringSystemReport {
    return this.monitors.getReport();
  }

  dispose(): void {
    if (this.brain instanceof HybridAgentBrain) {
      this.brain.dispose();
    }
  }

  getSnapshot(): SimulationSnapshot {
    const clockSnap = this.clock.getSnapshot();
    return {
      clock: clockSnap,
      agents: this.agents.map((a) => ({
        ...a,
        needs: { ...a.needs },
        personality: { ...a.personality },
        visual: { ...a.visual },
        knowledge: {
          ...a.knowledge,
          perceivedEntityIds: [...a.knowledge.perceivedEntityIds],
          spatialMemory: { ...a.knowledge.spatialMemory },
          beliefs: { ...a.knowledge.beliefs },
          peerTrust: { ...a.knowledge.peerTrust },
          observedActions: [...a.knowledge.observedActions],
          discoveredWords: { ...a.knowledge.discoveredWords },
          exploredCells: { ...a.knowledge.exploredCells },
          discoveredBiomes: { ...a.knowledge.discoveredBiomes },
          rememberedPlaces: { ...a.knowledge.rememberedPlaces },
          learnedBehaviors: [...a.knowledge.learnedBehaviors],
          vocalCounts: { ...a.knowledge.vocalCounts },
        },
      })),
      objects: this.objects.map((o) => ({
        id: o.id,
        kind: o.kind,
        speciesKey: o.speciesKey,
        label: o.label,
        x: o.x,
        y: o.y,
        quantity: o.quantity,
        maxQuantity: o.maxQuantity,
        fuel: o.fuel,
        storedFood: o.storedFood,
        storedStones: o.storedStones,
        storedBranches: o.storedBranches,
        occupiedBy: o.occupiedBy,
        active: o.active,
        insideCave: o.insideCave,
        biome: o.biome,
        variant: o.variant,
      })),
      wildlife: this.wildlife.getAnimals().map((w) => ({ ...w })),
      ambientWildlife: this.wildlife.getAmbientCreatures().map((c) => ({ ...c })),
      tracks: [...this.wildlife.getTracks()],
      weather: this.weather.getSnapshot(clockSnap),
      milestones: { ...this.milestones },
      events: [...this.eventBus.getEvents()],
      communicationLog: [...this.communicationLog],
      selectedAgentId: this.selectedAgentId,
      population: this.agents.length,
    };
  }
}
