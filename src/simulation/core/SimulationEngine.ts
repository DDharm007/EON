import {
  deriveBaselineExpression,
  mapProtoToLegacyExpression,
  updateAgentNeeds,
} from '../ai/NeedsSystem';
import { IAgentBrain, UtilityPersonalityBrain } from '../ai/AgentBrain';
import { FOUNDING_PAIR, OFFSPRING_TEMPLATES } from '../characters/CharacterDefinitions';
import {
  AgentDecision,
  FACIAL_EXPRESSIONS,
  resolveDecision,
} from '../communication/PrimalLanguage';
import { InteractionSystem } from '../interactions/InteractionSystem';
import { Pathfinder } from '../navigation/Pathfinder';
import {
  directionFromVector,
  separateOverlappingAgents,
  stepAgentMovement,
  turnToward,
} from '../navigation/Steering';
import {
  AgentPlan,
  AgentState,
  CharacterDefinition,
  SimulationConfig,
  SimulationSnapshot,
  SimulationSpeed,
  TribeMilestones,
  WorldObject,
} from '../types';
import { WildlifeSystem } from '../wildlife/WildlifeSystem';
import { createInitialWorldObjects } from '../world/WorldObjects';
import { TILE_SIZE, WorldMap } from '../world/WorldMap';
import { EventBus } from './EventBus';
import { SeededRandom } from './SeededRandom';
import { DEFAULT_SIMULATION_DURATION_SECONDS, SimulationClock } from './SimulationClock';

export const FIXED_DT = 0.05;
const MAX_SUBSTEPS_PER_FRAME = 25;

export class SimulationEngine {
  readonly map: WorldMap;
  readonly pathfinder: Pathfinder;
  readonly eventBus: EventBus;
  readonly clock: SimulationClock;
  readonly wildlife: WildlifeSystem;

  private rng: SeededRandom;
  private brain: IAgentBrain;
  private interactions: InteractionSystem;
  private objects: WorldObject[];
  private agents: AgentState[];
  private milestones: TribeMilestones;
  private selectedAgentId: string | null = 'kai';
  private accumulator = 0;
  private ambientEventTimer = 22;
  private respawnCheckTimer = 0;
  private nextBodyId = 1;
  private nextTemplateIndex = 0;
  private config: SimulationConfig;

  constructor(
    config: Partial<SimulationConfig> = {},
    brain: IAgentBrain = new UtilityPersonalityBrain(),
  ) {
    this.config = {
      maxDurationSeconds: config.maxDurationSeconds ?? DEFAULT_SIMULATION_DURATION_SECONDS,
      seed: config.seed ?? 4021,
    };

    this.rng = new SeededRandom(this.config.seed);
    this.map = new WorldMap(this.config.seed);
    this.pathfinder = new Pathfinder(this.map);
    this.eventBus = new EventBus();
    this.clock = new SimulationClock(this.config.maxDurationSeconds);
    this.brain = brain;
    this.interactions = new InteractionSystem();
    this.objects = createInitialWorldObjects(this.map);
    this.wildlife = new WildlifeSystem(this.map, this.rng);
    this.milestones = this.createEmptyMilestones();
    this.agents = this.spawnFoundingPair();

    this.eventBus.emit(
      this.clock.getSnapshot(),
      'system',
      'Dawn of the hominins: Kai and Ara awaken in the wild valley with no tools, no fire, and untamed beasts nearby.',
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
    openingDecision: AgentDecision | null,
    idx: number,
  ): AgentState {
    const resolved = openingDecision ? resolveDecision(openingDecision) : null;
    const expKey = openingDecision?.expression ?? 'I';

    return {
      id: def.id,
      code: def.code,
      name: def.name,
      sex: def.sex,
      generation,
      ageScale,
      hasTool: false,
      health: 100,
      ageSeconds: initialAgeSeconds,
      maxLifespanSeconds,
      damageCooldown: 0,
      gestationTimer: 0,
      reproduceCooldown: generation > 1 ? 65 : 0,
      personality: { ...def.personality },
      visual: { ...def.visual },
      x,
      y,
      vx: 0,
      vy: 0,
      walkSpeed: def.walkSpeed,
      runSpeed: def.runSpeed,
      facing: idx === 0 ? 'right' : idx === 1 ? 'left' : 'down',
      posture: idx === 0 ? 'communicate' : idx === 1 ? 'crouch' : 'idle',
      expression: mapProtoToLegacyExpression(expKey),
      expressionKey: expKey,
      expressionState: FACIAL_EXPRESSIONS[expKey].state,
      gesture: idx === 0 ? 'wave' : 'none',
      carrying: null,
      needs: { ...def.initialNeeds },
      activity: 'idle',
      activityLabel: resolved?.utterance
        ? `Speaking "${resolved.utterance.raw}"`
        : 'Alert in the wilds',
      goalLabel: generation === 1 ? 'Bond, forage & survive' : 'Learn from parents',
      phase: 'deciding',
      targetObjectId: null,
      targetAgentId: null,
      targetWildlifeId: null,
      path: [],
      pathIndex: 0,
      actionTimer: 0,
      actionDuration: 2,
      decisionCooldown: 0.4 + idx * 0.4,
      reactionTimer: openingDecision ? 2.5 : 0,
      speechText: resolved?.utterance?.raw ?? null,
      speechQuantity: openingDecision?.quantity ?? null,
      speechTimer: resolved?.utterance ? 4.2 : 0,
      lastUtterance: resolved?.utterance ?? null,
      lastDecision: openingDecision,
      recentTargets: [],
      lastStepStuckTime: 0,
      lastProgressX: x,
      lastProgressY: y,
      inCave: this.map.isInCave(x, y),
    };
  }

  private spawnFoundingPair(): AgentState[] {
    this.nextTemplateIndex = 0;
    const openingDecisions: Array<AgentDecision | null> = [
      { action: 'K', resource: 'F', quantity: '2', addressing: 'J', expression: 'E' },
      { action: 'Y', resource: 'G', quantity: '1', addressing: 'J', expression: 'W' },
    ];
    return FOUNDING_PAIR.map((def, idx) => {
      const safeTile = this.map.isWalkable(def.spawnTile.x, def.spawnTile.y)
        ? def.spawnTile
        : this.pathfinder.findNearestWalkableTile(def.spawnTile.x, def.spawnTile.y) ?? { x: 22, y: 23 };
      const x = safeTile.x * TILE_SIZE + TILE_SIZE / 2;
      const y = safeTile.y * TILE_SIZE + TILE_SIZE / 2;
      const maxLifespan = idx === 0 ? 520 : 840;
      return this.createAgentFromDef(
        def,
        x,
        y,
        1,
        1.0,
        180,
        maxLifespan,
        openingDecisions[idx] ?? null,
        idx,
      );
    });
  }

  private spawnOffspringNear(
    mother: AgentState,
    clockSnap: ReturnType<SimulationClock['getSnapshot']>,
  ): void {
    if (this.agents.length >= 6) return;
    const template = OFFSPRING_TEMPLATES[this.nextTemplateIndex % OFFSPRING_TEMPLATES.length];
    this.nextTemplateIndex += 1;

    const existingIds = new Set(this.agents.map((a) => a.id));
    const uniqueId = existingIds.has(template.id)
      ? `${template.id}-${this.milestones.births + 1}`
      : template.id;

    const motherTile = this.map.worldToTile(mother.x, mother.y);
    const spawnTile =
      this.pathfinder.findNearestWalkableTile(motherTile.x, motherTile.y) ?? motherTile;
    const sx = spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    const sy = spawnTile.y * TILE_SIZE + TILE_SIZE / 2;

    const child = this.createAgentFromDef(
      { ...template, id: uniqueId },
      sx,
      sy,
      mother.generation + 1,
      0.76,
      0,
      1150,
      { action: 'G', resource: 'J', quantity: '1', expression: 'J' },
      this.agents.length,
    );
    this.agents.push(child);
    this.milestones.births += 1;

    this.eventBus.emit(
      clockSnap,
      'social',
      `${child.name} (Gen ${child.generation}) was born to ${mother.name}! Tribe population is now ${this.agents.length}.`,
      child.id,
      child.name,
    );
  }

  private handleAgentDeath(
    deceased: AgentState,
    cause: string,
    clockSnap: ReturnType<SimulationClock['getSnapshot']>,
  ): void {
    this.interactions.releaseReservations(deceased, this.objects);
    this.agents = this.agents.filter((a) => a.id !== deceased.id);
    this.milestones.deaths += 1;

    const tile = this.map.worldToTile(deceased.x, deceased.y);
    const bodyObj: WorldObject = {
      id: `body-${this.nextBodyId++}`,
      kind: 'fallen_body',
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
    };
    this.objects.push(bodyObj);

    for (const survivor of this.agents) {
      survivor.expressionKey = 'G';
      survivor.expressionState = FACIAL_EXPRESSIONS.G.state;
      survivor.expression = mapProtoToLegacyExpression('G');
      survivor.reactionTimer = 3.5;
    }

    if (this.selectedAgentId === deceased.id) {
      this.selectedAgentId = this.agents[0]?.id ?? null;
    }

    this.eventBus.emit(
      clockSnap,
      'system',
      `${deceased.name} passed away (${cause}).`,
      deceased.id,
      deceased.name,
      bodyObj.id,
    );

    // Check cultural evolution triggers
    if (
      this.milestones.funeraryStage === 'scavenger_offering' &&
      this.milestones.toolsCrafted >= 1 &&
      (this.milestones.scavengerOfferings >= 1 || this.milestones.deaths >= 2)
    ) {
      this.milestones.funeraryStage = 'burial';
      this.eventBus.emit(
        clockSnap,
        'system',
        'Cultural evolution: armed with stone tools, the tribe begins burying their dead beneath stone cairns.',
      );
    }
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

  private stepFixed(dt: number): void {
    const completedNow = this.clock.advance(dt);
    const clockSnap = this.clock.getSnapshot();
    const isNight = clockSnap.hour >= 20 || clockSnap.hour < 5;

    this.wildlife.update(
      dt,
      this.agents,
      this.objects,
      this.map,
      this.rng,
      this.eventBus,
      clockSnap,
    );
    this.updateEnvironment(dt, isNight);

    // Iterate over a snapshot copy so births or deaths safely mutate this.agents
    for (const agent of [...this.agents]) {
      agent.ageSeconds += dt;
      if (agent.damageCooldown > 0) {
        agent.damageCooldown = Math.max(0, agent.damageCooldown - dt);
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

      const predNear =
        !agent.inCave && this.wildlife.getNearestPredator(agent.x, agent.y, 105) !== null;
      updateAgentNeeds(agent, this.agents, this.objects, dt, isNight, predNear);

      // Health updates (starvation / old age / healing)
      let deathCause: string | null = null;
      if (agent.needs.hunger >= 99) {
        agent.health = Math.max(0, agent.health - 2.4 * dt);
        if (agent.health <= 0) deathCause = 'starvation';
      } else if (agent.ageSeconds >= agent.maxLifespanSeconds) {
        agent.health = Math.max(0, agent.health - 5.0 * dt);
        if (agent.health <= 0) deathCause = 'old age';
      } else if (agent.needs.hunger < 70 && agent.health < 100) {
        agent.health = Math.min(100, agent.health + 0.65 * dt);
      }
      if (agent.health <= 0) {
        this.handleAgentDeath(agent, deathCause ?? 'predator wounds', clockSnap);
        continue;
      }

      if (
        predNear &&
        agent.activity !== 'flee_predator' &&
        agent.activity !== 'deter_predator' &&
        agent.phase !== 'deciding'
      ) {
        this.interactions.releaseReservations(agent, this.objects);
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
          });
          this.applyPlan(agent, plan);
        }
      } else if (agent.phase === 'moving') {
        const isRunning = agent.posture === 'run';
        if (agent.targetAgentId) {
          const peer = this.agents.find((a) => a.id === agent.targetAgentId);
          if (peer && Math.hypot(peer.x - agent.x, peer.y - agent.y) < 26) {
            agent.path = [];
            agent.pathIndex = 0;
            this.enterActingPhase(agent, clockSnap);
            continue;
          }
        }
        if (agent.targetWildlifeId) {
          const animal = this.wildlife.getAnimals().find((w) => w.id === agent.targetWildlifeId);
          if (animal && animal.alive && Math.hypot(animal.x - agent.x, animal.y - agent.y) < 28) {
            agent.path = [];
            agent.pathIndex = 0;
            this.enterActingPhase(agent, clockSnap);
            continue;
          }
        }

        const moveState = stepAgentMovement(agent, this.agents, this.map, dt, isRunning);
        if (moveState === 'arrived') {
          this.enterActingPhase(agent, clockSnap);
        } else if (moveState === 'stuck') {
          this.interactions.releaseReservations(agent, this.objects);
          agent.phase = 'deciding';
          agent.activity = 'idle';
          agent.posture = 'idle';
          agent.decisionCooldown = 0.5;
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
          });
          agent.phase = 'deciding';
          agent.decisionCooldown = this.rng.range(0.4, 1.2);
        }
      }

      if (agent.reactionTimer <= 0 && agent.phase !== 'acting') {
        agent.expression = deriveBaselineExpression(agent);
      }
    }

    separateOverlappingAgents(this.agents, this.map);

    if (completedNow) {
      this.eventBus.emit(
        this.clock.getSnapshot(),
        'system',
        'Simulation duration reached. The primordial chronicle pauses here.',
      );
    }
  }

  private applyPlan(agent: AgentState, plan: AgentPlan): void {
    this.interactions.releaseReservations(agent, this.objects);

    agent.activity = plan.activity;
    agent.goalLabel = plan.goalLabel;
    agent.targetObjectId = plan.targetObjectId ?? null;
    agent.targetAgentId = plan.targetAgentId ?? null;
    agent.targetWildlifeId = plan.targetWildlifeId ?? null;
    agent.actionDuration = plan.duration;
    agent.actionTimer = 0;
    agent.lastStepStuckTime = 0;
    agent.lastProgressX = agent.x;
    agent.lastProgressY = agent.y;

    const dest = plan.destination;
    if (!dest) {
      this.enterActingPhase(agent, this.clock.getSnapshot());
      return;
    }

    const dist = Math.hypot(dest.x - agent.x, dest.y - agent.y);
    if (dist <= 18) {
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
      agent.phase = 'deciding';
      agent.activity = 'idle';
      agent.posture = 'idle';
      agent.decisionCooldown = 0.7;
      return;
    }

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
    });
  }

  private updateEnvironment(dt: number, isNight: boolean): void {
    this.respawnCheckTimer += dt;
    if (this.respawnCheckTimer >= 5) {
      this.respawnCheckTimer = 0;
      for (const obj of this.objects) {
        if (
          (obj.kind === 'berry_bush' || obj.kind === 'wild_roots' || obj.kind === 'wild_nuts') &&
          obj.quantity < obj.maxQuantity
        ) {
          obj.regrowTimer += 5;
          if (obj.regrowTimer >= 45) {
            obj.regrowTimer = 0;
            obj.quantity = Math.min(obj.maxQuantity, obj.quantity + 1);
          }
        } else if ((obj.kind === 'stone' || obj.kind === 'branch') && !obj.active) {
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
      this.ambientEventTimer = this.rng.range(26, 44);
      const awake = this.agents.filter((a) => a.posture !== 'sleep');
      if (awake.length > 0) {
        const reactor = this.rng.pick(awake);
        const stimuli = isNight
          ? ['a distant predator growl', 'rustling leaves in the dark', 'a twig snapping outside']
          : ['rustling foliage in the thicket', 'a startled bird flight', 'distant hoofbeats'];
        const stimulus = this.rng.pick(stimuli);

        const alertKey = reactor.personality.cautionWeight > 1.1 ? 'F' : 'S';
        const alertRes = resolveDecision({
          action: 'D',
          resource: 'V',
          quantity: '1',
          expression: alertKey,
        });
        reactor.expressionKey = alertRes.expression.key;
        reactor.expressionState = alertRes.expression.state;
        reactor.expression = mapProtoToLegacyExpression(alertRes.expression.key);
        reactor.reactionTimer = 2.6;
        reactor.lastUtterance = alertRes.utterance;
        reactor.speechText = alertRes.utterance?.raw ?? 'Dun-Vel Ta!';
        reactor.speechQuantity = '1';
        reactor.speechTimer = 2.6;
        if (reactor.phase !== 'moving') {
          reactor.posture = 'startle';
          reactor.gesture = 'raise_hand';
        }
        turnToward(reactor, 36 * TILE_SIZE, 20 * TILE_SIZE);

        this.eventBus.emit(
          this.clock.getSnapshot(),
          'environment',
          `${reactor.name} reacted to ${stimulus}: "${reactor.speechText}"`,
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

  reset(maxDurationSeconds?: number): void {
    this.accumulator = 0;
    this.ambientEventTimer = 22;
    this.respawnCheckTimer = 0;
    this.nextBodyId = 1;
    this.rng = new SeededRandom(this.config.seed);
    this.clock.reset(maxDurationSeconds);
    this.eventBus.clear();
    this.map.recomputeBaseWalkability();
    this.objects = createInitialWorldObjects(this.map);
    this.wildlife.reset(this.map, this.rng);
    this.milestones = this.createEmptyMilestones();
    this.agents = this.spawnFoundingPair();
    this.selectedAgentId = 'kai';

    this.eventBus.emit(
      this.clock.getSnapshot(),
      'system',
      'Simulation reset. Kai and Ara begin anew with no tools or fire.',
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

  getSnapshot(): SimulationSnapshot {
    return {
      clock: this.clock.getSnapshot(),
      agents: this.agents.map((a) => ({
        ...a,
        needs: { ...a.needs },
        personality: { ...a.personality },
        visual: { ...a.visual },
      })),
      objects: this.objects.map((o) => ({
        id: o.id,
        kind: o.kind,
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
      })),
      wildlife: this.wildlife.getAnimals().map((w) => ({ ...w })),
      milestones: { ...this.milestones },
      events: [...this.eventBus.getEvents()],
      selectedAgentId: this.selectedAgentId,
      population: this.agents.length,
    };
  }
}
