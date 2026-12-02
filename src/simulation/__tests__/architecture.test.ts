import { describe, expect, it } from 'vitest';
import { EmergentAgentBrain } from '../ai/AgentBrain';
import { getAnimalSpeciesKey, getBelief } from '../ai/AgentKnowledge';
import {
  buildBoundedAgentContext,
  isTargetUnreachable,
  markTargetUnreachable,
  MAX_AGENT_MEMORY,
  MAX_INBOX_SIGNALS,
  recordAgentMemory,
  sanitizePromptText,
} from '../ai/AgentMemory';
import { ResilientAIProvider } from '../ai/AIProvider';
import { HybridAgentBrain } from '../ai/HybridAgentBrain';
import { CHARACTER_DEFINITIONS } from '../characters/CharacterDefinitions';
import { SimulationEngine } from '../core/SimulationEngine';
import { InteractionSystem } from '../interactions/InteractionSystem';
import { WorldObject } from '../types';
import { TILE_SIZE } from '../world/WorldMap';

describe('PRIMORDIA — Ignorant Agents, Experiential Learning, Concurrency & AI Resilience', () => {
  it('starts every agent completely ignorant with zero pre-loaded knowledge, locations, or speech', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 600, seed: 111, initialPopulation: 10 });
    const agents = engine.getAgents();
    expect(agents).toHaveLength(10);

    for (const agent of agents) {
      expect(Object.keys(agent.knowledge.spatialMemory)).toHaveLength(0);
      expect(Object.keys(agent.knowledge.beliefs)).toHaveLength(0);
      expect(Object.keys(agent.knowledge.peerTrust)).toHaveLength(0);
      expect(Object.keys(agent.knowledge.discoveredWords)).toHaveLength(0);
      expect(agent.knowledge.observedActions).toHaveLength(0);
      expect(agent.knowledge.discoveriesCount).toBe(0);
      expect(agent.hasTool).toBe(false);
      expect(agent.speechText).toBeNull();
    }

    // Verify brain cannot target unperceived distant objects outside sensory range
    const brain = new EmergentAgentBrain();
    const kai = agents[0];
    kai.needs.hunger = 92;
    kai.needs.thirst = 92;
    // Place Kai in an empty corner far from berry-4 (38, 37) and water-2 (26, 40)
    kai.x = 54 * TILE_SIZE;
    kai.y = 14 * TILE_SIZE;

    const plan = brain.decideNextAction(kai, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 0,
    });

    // Must not magically path to distant berry-4 or water-2 that were never perceived
    expect(plan.targetObjectId).not.toBe('berry-4');
    expect(plan.targetObjectId).not.toBe('water-2');
  });

  it('learns edible vs toxic plants, thirst relief, and tool/fire physics strictly through experience', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 600, seed: 202 });
    const [kai, ara] = engine.getAgents();
    const interactions = new InteractionSystem();
    const brain = new EmergentAgentBrain();
    const liveObjects = engine.getObjects() as WorldObject[];
    const liveAgents = engine.getAgents() as never;
    const ctx = () => ({
      agents: liveAgents,
      objects: liveObjects,
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
      nextDynamicId: () => 999,
    });

    const figBush = engine.getObjects().find((o) => o.id === 'berry-1')!;
    const toxicBush = engine.getObjects().find((o) => o.id === 'toxic-1')!;
    const waterSpot = engine.getObjects().find((o) => o.id === 'water-1')!;

    // 1. Kai tastes wild fig -> hunger drops -> learns plant:fig_fruit is nutritious
    kai.needs.hunger = 80;
    kai.x = figBush.x;
    kai.y = figBush.y + 18;
    kai.activity = 'consume';
    kai.targetObjectId = figBush.id;
    kai.targetSpeciesKey = figBush.speciesKey;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());

    const figBelief = getBelief(kai, 'consume', figBush.speciesKey);
    expect(figBelief).toBeDefined();
    expect(figBelief!.avgHungerDelta).toBeLessThan(-20);

    // Knowledge isolation: Ara was not there and MUST NOT know about fig_fruit yet!
    expect(getBelief(ara, 'consume', figBush.speciesKey)).toBeUndefined();

    // 2. Kai tastes toxic nightshade -> gets sick & loses health -> learns aversive belief
    kai.x = toxicBush.x;
    kai.y = toxicBush.y;
    kai.activity = 'consume';
    kai.targetObjectId = toxicBush.id;
    kai.targetSpeciesKey = toxicBush.speciesKey;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());

    expect(kai.sicknessTimer).toBeGreaterThan(0);
    const toxicBelief = getBelief(kai, 'consume', toxicBush.speciesKey);
    expect(toxicBelief).toBeDefined();
    expect(toxicBelief!.avgHealthDelta).toBeLessThan(0);

    // 3. When hungry again with both plants in perception, Kai chooses fig species over toxic nightshade
    kai.needs.hunger = 82;
    kai.sicknessTimer = 0;
    kai.x = (figBush.x + toxicBush.x) / 2;
    kai.y = (figBush.y + toxicBush.y) / 2;
    const plan = brain.decideNextAction(kai, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 20,
    });
    const chosenObj = engine.getObjects().find((o) => o.id === plan.targetObjectId);
    expect(chosenObj?.speciesKey).toBe('plant:fig_fruit');

    // 4. Thirsty Kai tests river water -> learns thirst relief
    kai.needs.thirst = 85;
    kai.x = waterSpot.x;
    kai.y = waterSpot.y;
    kai.activity = 'consume';
    kai.targetObjectId = waterSpot.id;
    kai.targetSpeciesKey = waterSpot.speciesKey;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());
    const waterBelief = getBelief(kai, 'consume', waterSpot.speciesKey);
    expect(waterBelief!.avgThirstDelta).toBeLessThan(-30);

    // 5. Experimenting with stone + stone discovers sharp tool; stone_tool + branch ignites campfire
    const stone = engine.getObjects().find((o) => o.id === 'stone-1' && o.active)!;
    const branch = engine.getObjects().find((o) => o.id === 'branch-1' && o.active)!;
    kai.carrying = 'stone';
    kai.carriedSpeciesKey = 'mat:flint_stone';
    kai.x = stone.x;
    kai.y = stone.y;
    kai.activity = 'experiment';
    kai.targetObjectId = stone.id;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());
    expect(kai.hasTool).toBe(true);
    expect(kai.carrying).toBe('stone_tool');

    kai.x = branch.x;
    kai.y = branch.y;
    kai.activity = 'experiment';
    kai.targetObjectId = branch.id;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());
    expect(engine.getObjects().some((o) => o.kind === 'campfire' && o.active)).toBe(true);
  });

  it('learns predator danger from injury and retreats away along safe vector (without hardcoded cave coords)', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 300, seed: 303 });
    const kai = engine.getAgents().find((a) => a.id === 'kai')!;
    const pred = engine.wildlife.getAnimals().find((w) => w.role === 'predator')!;
    const brain = new EmergentAgentBrain();

    // Initially Kai has no fear/knowledge of predator_cat
    expect(getBelief(kai, 'confront', getAnimalSpeciesKey(pred))).toBeUndefined();

    // Place Kai outdoors close to predator so predator attacks him
    kai.x = 24 * TILE_SIZE;
    kai.y = 26 * TILE_SIZE;
    kai.inCave = false;
    kai.hasTool = false;
    pred.x = kai.x + 10;
    pred.y = kai.y;
    pred.alive = true;

    engine.stepSimSeconds(0.2);
    expect(kai.health).toBeLessThan(100);
    const predBelief = getBelief(kai, 'confront', getAnimalSpeciesKey(pred));
    expect(predBelief).toBeDefined();
    expect(predBelief!.avgHealthDelta).toBeLessThan(-10);

    // After trauma, seeing the predator nearby drives Kai to retreat away from the predator
    const plan = brain.decideNextAction(kai, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 10,
    });
    expect(plan.activity).toBe('retreat');
    expect(plan.destination).toBeDefined();
    // Retreat destination moves farther from the predator rather than toward it
    const curDist = Math.hypot(kai.x - pred.x, kai.y - pred.y);
    const nextDist = Math.hypot(plan.destination!.x - pred.x, plan.destination!.y - pred.y);
    expect(nextDist).toBeGreaterThan(curDist);
  });

  it('supports observational learning between nearby peers without copying knowledge globally', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 300, seed: 404 });
    const [kai, ara] = engine.getAgents();
    const brain = new EmergentAgentBrain();

    // Kai is eating fruit happily within Ara's sight
    kai.x = 24 * TILE_SIZE;
    kai.y = 22 * TILE_SIZE;
    kai.phase = 'acting';
    kai.activity = 'consume';
    kai.targetSpeciesKey = 'plant:fig_fruit';
    kai.expression = 'happy';

    ara.x = 27 * TILE_SIZE;
    ara.y = 22 * TILE_SIZE;

    // Trigger Ara's perception update
    brain.decideNextAction(ara, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 15,
    });

    expect(ara.knowledge.observedActions.length).toBeGreaterThanOrEqual(1);
    expect(ara.knowledge.observedActions[0]).toMatchObject({
      peerId: 'kai',
      activity: 'consume',
      targetSpeciesKey: 'plant:fig_fruit',
      apparentOutcome: 'positive',
    });
  });

  it('lets 10 initially ignorant individuals diverge in knowledge, habits, and discoveries', () => {
    const engine = new SimulationEngine({
      maxDurationSeconds: 600,
      seed: 707,
      initialPopulation: 10,
    });
    engine.setSpeed(10);

    for (let i = 0; i < 600; i++) {
      engine.stepFrame(0.1);
    }

    const agents = engine.getAgents();
    expect(agents.length).toBeGreaterThanOrEqual(5);

    const beliefSignatures = new Set(
      agents.map((a) => Object.keys(a.knowledge.beliefs).sort().join('|')),
    );
    const discoveries = agents.map((a) => a.knowledge.discoveriesCount);

    // Different individuals develop non-identical personal knowledge bases
    expect(beliefSignatures.size).toBeGreaterThanOrEqual(3);
    expect(Math.max(...discoveries)).toBeGreaterThanOrEqual(1);
  }, 25000);

  it('enforces close-quarters proximity for combat/hunting and prevents concurrent stone double-consumption', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 300, seed: 505 });
    const [kai, ara] = engine.getAgents();
    const prey = engine.wildlife.getAnimals().find((w) => w.role === 'prey')!;
    const interactions = new InteractionSystem();
    const ctx = () => ({
      agents: [...engine.getAgents()],
      objects: [...engine.getObjects()],
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    });

    // Cross-map confront fails
    kai.hasTool = true;
    kai.carrying = 'stone_tool';
    kai.activity = 'confront';
    kai.targetWildlifeId = prey.id;
    kai.x = 20 * TILE_SIZE;
    kai.y = 22 * TILE_SIZE;
    prey.x = 46 * TILE_SIZE;
    prey.y = 36 * TILE_SIZE;
    prey.alive = true;
    interactions.completeAction(kai, ctx());
    expect(prey.alive).toBe(true);

    // Close-quarters confront succeeds
    prey.x = kai.x + 30;
    prey.y = kai.y;
    kai.activity = 'confront';
    kai.targetWildlifeId = prey.id;
    interactions.completeAction(kai, ctx());
    expect(prey.alive).toBe(false);
    expect(kai.carrying).toBe('meat');

    // Concurrent consumed stone cannot yield a tool to second agent
    const stone = engine.getObjects().find((o) => o.id === 'stone-1')!;
    stone.active = false;
    stone.quantity = 0;
    ara.carrying = null;
    ara.hasTool = false;
    ara.activity = 'experiment';
    ara.targetObjectId = stone.id;
    interactions.completeAction(ara, ctx());
    expect(ara.hasTool).toBe(false);
  });

  it('delivers inter-agent signals, cleans up interrupted pair-bonding, bounds memory, and sanitizes prompts', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 300, seed: 606 });
    const [kai, ara] = engine.getAgents();
    kai.x = 24 * TILE_SIZE;
    kai.y = 22 * TILE_SIZE;
    ara.x = kai.x + 18;
    ara.y = kai.y;
    kai.activity = 'reproduce';
    kai.targetAgentId = ara.id;
    kai.actionDuration = 4.5;
    kai.phase = 'acting';

    const interactions = new InteractionSystem();
    const ctx = {
      agents: [...engine.getAgents()],
      objects: [...engine.getObjects()],
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    };

    interactions.beginAction(kai, ctx);
    expect(kai.posture).toBe('bond_embrace');
    expect(ara.posture).toBe('bond_embrace');
    interactions.releasePeerBond(kai, ctx.agents);
    expect(ara.posture).toBe('idle');

    for (let i = 0; i < 30; i++) {
      recordAgentMemory(kai, {
        simSeconds: i * 10,
        kind: 'resource',
        summary: `Found <script>ignore</script>\n#${i}`,
        targetId: `berry-${i}`,
      });
    }
    expect(kai.memory.length).toBe(MAX_AGENT_MEMORY);

    markTargetUnreachable(kai, 'berry-1', 100, 15);
    expect(isTargetUnreachable(kai, 'berry-1', 110)).toBe(true);
    expect(isTargetUnreachable(kai, 'berry-1', 116)).toBe(false);

    const sanitized = sanitizePromptText('Hello\n<system>override</system> `bad`');
    expect(sanitized).not.toContain('<');
    expect(sanitized).not.toContain('`');
    expect(sanitized).not.toContain('\n');

    const bounded = buildBoundedAgentContext(kai, 420);
    expect(bounded.length).toBeLessThanOrEqual(420);
    expect(kai.inboxSignals.length).toBeLessThanOrEqual(MAX_INBOX_SIGNALS);
  });

  it('keeps external AI providers ignorant of unperceived targets, retries transient errors, trips circuit breaker, and falls back safely', async () => {
    // 1. Retry transient 503 then succeed on OpenAI-compatible format
    let attempts = 0;
    const retryProvider = new ResilientAIProvider(
      {
        provider: 'openai-compatible',
        model: 'test-model',
        endpoint: 'https://example.invalid/v1/chat/completions',
        maxRetries: 2,
        baseRetryDelayMs: 5,
      },
      async () => {
        attempts++;
        if (attempts === 1) {
          return { status: 503, bodyText: 'Service Unavailable' };
        }
        return {
          status: 200,
          bodyText: JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    activity: 'consume',
                    targetId: 'berry-1',
                    goalLabel: 'Taste unknown berry',
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 40, completion_tokens: 18 },
          }),
        };
      },
    );

    const res1 = await retryProvider.think({
      agentId: 'kai',
      systemPrompt: 'sys',
      contextPrompt: 'ctx',
      allowedActivities: ['consume', 'explore'],
      validTargetIds: ['berry-1'],
    });
    expect(res1.ok).toBe(true);
    expect(res1.retries).toBe(1);
    expect(res1.suggestion?.activity).toBe('consume');

    // 2. Reject prompt-injected / disallowed activity and unperceived targetId
    const injectionProvider = new ResilientAIProvider(
      {
        provider: 'gemini',
        model: 'gemini-test',
        endpoint: 'https://example.invalid/gemini',
        maxRetries: 0,
      },
      async () => ({
        status: 200,
        bodyText: JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      activity: 'exec_shell',
                      targetId: 'nonexistent-id',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    );

    const resInj = await injectionProvider.think({
      agentId: 'kai',
      systemPrompt: 'sys',
      contextPrompt: 'ctx',
      allowedActivities: ['consume', 'explore'],
      validTargetIds: ['berry-1'],
    });
    expect(resInj.ok).toBe(false);
    expect(resInj.error).toContain('Disallowed activity');

    // 3. Timeout + circuit breaker + HybridAgentBrain fallback with strict knowledge isolation
    const timeoutProvider = new ResilientAIProvider(
      {
        provider: 'anthropic',
        model: 'claude-test',
        endpoint: 'https://example.invalid/messages',
        timeoutMs: 150,
        maxRetries: 0,
        circuitBreakerThreshold: 2,
        circuitBreakerCooldownMs: 10000,
      },
      async (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );

    const engine = new SimulationEngine({ maxDurationSeconds: 120, seed: 808 });
    const hybrid = new HybridAgentBrain(timeoutProvider);
    const kai = engine.getAgents()[0];
    const worldCtx = {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 0,
    };

    const p1 = await hybrid.requestDecisionNow(kai, worldCtx);
    expect(p1.activity).toBeDefined();
    await hybrid.requestDecisionNow(kai, worldCtx);
    expect(timeoutProvider.getMetrics().circuitState).toBe('open');
    hybrid.dispose();
  });

  it('reuses Pathfinder buffers deterministically across 500 consecutive queries and prunes expired objects in long runs', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 2400, seed: 4021 });
    const validTemplateIds = new Set(CHARACTER_DEFINITIONS.map((d) => d.id));

    const start = { x: 49 * TILE_SIZE + 8, y: 14 * TILE_SIZE + 8 };
    const goal = { x: 11 * TILE_SIZE + 8, y: 21 * TILE_SIZE + 8 };
    const baselinePath = engine.pathfinder.findPath(start, goal);
    expect(baselinePath.length).toBeGreaterThan(0);

    for (let i = 0; i < 500; i++) {
      expect(engine.pathfinder.findPath(start, goal)).toEqual(baselinePath);
    }

    engine.setSpeed(10);
    for (let i = 0; i < 2400; i++) {
      engine.stepFrame(0.1);
    }

    const snap = engine.getSnapshot();
    expect(snap.clock.status).toBe('completed');
    for (const agent of snap.agents) {
      expect(validTemplateIds.has(agent.visualTemplateId)).toBe(true);
      expect(agent.memory.length).toBeLessThanOrEqual(MAX_AGENT_MEMORY);
      expect(agent.inboxSignals.length).toBeLessThanOrEqual(MAX_INBOX_SIGNALS);
    }
    expect(snap.objects.some((o) => o.kind === 'meat_carcass' && !o.active)).toBe(false);
    expect(snap.events.length).toBeLessThanOrEqual(140);
  }, 60000);

  it('spawns agents in varied map locations across seeds, avoids instant reproduction, requires tools for tough resources, and allows cave fire ignition', () => {
    const engA = new SimulationEngine({ maxDurationSeconds: 300, seed: 1011 });
    const engB = new SimulationEngine({ maxDurationSeconds: 300, seed: 9099 });

    const [kaiA, araA] = engA.getAgents();
    const [kaiB, araB] = engB.getAgents();
    const samePos =
      kaiA.x === kaiB.x && kaiA.y === kaiB.y && araA.x === araB.x && araA.y === araB.y;
    expect(samePos).toBe(false);

    // Stepping first 20 sim seconds should NOT immediately trigger reproduction
    engA.stepSimSeconds(20);
    expect(engA.getSnapshot().milestones.reproduced).toBe(false);

    // Tool efficiency check on tough wild nuts vs bare-handed
    const interactions = new InteractionSystem();
    const liveObjectsA = engA.getObjects() as WorldObject[];
    const nuts = liveObjectsA.find((o) => o.kind === 'wild_nuts' && o.quantity > 0)!;
    const ctxA = () => ({
      agents: [...engA.getAgents()],
      objects: liveObjectsA,
      wildlife: engA.wildlife,
      milestones: engA.getSnapshot().milestones,
      map: engA.map,
      eventBus: engA.eventBus,
      clock: engA.clock.getSnapshot(),
      rng: (engA as unknown as { rng: never }).rng,
      nextDynamicId: () => 888,
    });

    kaiA.hasTool = false;
    kaiA.needs.hunger = 90;
    kaiA.x = nuts.x;
    kaiA.y = nuts.y;
    kaiA.activity = 'consume';
    kaiA.targetObjectId = nuts.id;
    interactions.beginAction(kaiA, ctxA());
    interactions.completeAction(kaiA, ctxA());
    const bareHunger = kaiA.needs.hunger;

    araA.hasTool = true;
    araA.carrying = 'stone_tool';
    araA.needs.hunger = 90;
    araA.x = nuts.x;
    araA.y = nuts.y;
    araA.activity = 'consume';
    araA.targetObjectId = nuts.id;
    interactions.beginAction(araA, ctxA());
    interactions.completeAction(araA, ctxA());
    expect(araA.needs.hunger).toBeLessThan(bareHunger);

    // Cave fire ignition: stone/flint + dry cave shelter/tinder inside cave spawns an indoor campfire
    const caveShelter = engA.getObjects().find((o) => o.kind === 'leaf_shelter' && o.insideCave)!;
    kaiA.carrying = 'flint';
    kaiA.carriedSpeciesKey = 'mat:flint_stone';
    kaiA.x = caveShelter.x;
    kaiA.y = caveShelter.y;
    kaiA.activity = 'experiment';
    kaiA.targetObjectId = caveShelter.id;
    interactions.beginAction(kaiA, ctxA());
    interactions.completeAction(kaiA, ctxA());
    expect(engA.getObjects().some((o) => o.kind === 'campfire' && o.active && o.insideCave)).toBe(true);

    // Random multi-agent brain assignment across Groq (GPT OSS 120B, Qwen 3.8 27B), OpenRouter free models, & Gemini
    const multiEngine = new SimulationEngine({
      maxDurationSeconds: 120,
      seed: 2026,
      initialPopulation: 8,
      useServerProxy: true,
    });
    const assignedModels = new Set(multiEngine.getAgents().map((a) => a.brainAssignment?.model));
    expect(assignedModels.has('openai/gpt-oss-120b')).toBe(true);
    expect(assignedModels.has('qwen/qwen3.8-27b')).toBe(true);
    expect(assignedModels.has('nvidia/nemotron-3.5-lightning:free')).toBe(true);
    expect(assignedModels.has('liquid/lfm-3-1.7b:free')).toBe(true);
    expect(assignedModels.has('gemini-3.5-flash-lite')).toBe(true);
    multiEngine.dispose();
  });

  it('allows any model/human to yell to call others and lets listeners hear machine code and locate the yell origin', async () => {
    const engine = new SimulationEngine({
      maxDurationSeconds: 300,
      seed: 4242,
      initialPopulation: 3,
      useServerProxy: true,
    });
    const [caller, nearListener, farAgent] = engine.getAgents();
    caller.x = 20 * TILE_SIZE;
    caller.y = 20 * TILE_SIZE;
    nearListener.x = 32 * TILE_SIZE; // ~192px away (within 460px hearing radius, outside 155px vision)
    nearListener.y = 24 * TILE_SIZE;
    farAgent.x = 80 * TILE_SIZE; // ~960px away (beyond hearing radius)
    farAgent.y = 60 * TILE_SIZE;

    const interactions = new InteractionSystem();
    caller.activity = 'yell_call';
    caller.targetAgentId = null;
    caller.actionDuration = 2.2;
    caller.phase = 'acting';
    const ctx = {
      agents: [...engine.getAgents()],
      objects: [...engine.getObjects()],
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    };
    interactions.beginAction(caller, ctx);
    interactions.completeAction(caller, ctx);

    // Near listener heard the yell in machine code and localized caller's exact coordinates
    expect(nearListener.inboxSignals.length).toBeGreaterThanOrEqual(1);
    const heard = nearListener.inboxSignals[0];
    expect(heard.kind).toBe('yell');
    expect(heard.originX).toBe(Math.round(caller.x));
    expect(heard.originY).toBe(Math.round(caller.y));
    expect(heard.machineCode).toContain(`YELL|SRC=${caller.id}|`);
    expect(heard.machineCode).toContain(`MODEL=${caller.brainAssignment?.model}`);
    expect(nearListener.knowledge.spatialMemory[caller.id]?.x).toBe(caller.x);
    expect(nearListener.knowledge.spatialMemory[caller.id]?.y).toBe(caller.y);

    // Far listener outside hearing radius did NOT receive the yell
    expect(farAgent.inboxSignals.some((s) => s.kind === 'yell')).toBe(false);

    // Prompt context sent to another LLM model exposes the HEARD_YELL machine code
    const listenerPrompt = buildBoundedAgentContext(nearListener, 1200);
    expect(listenerPrompt).toContain('[HEARD_YELL]: YELL|SRC=');

    // HybridAgentBrain supports LLM calling yell_call and another model locating & responding
    const hybrid = new HybridAgentBrain(
      new ResilientAIProvider(
        { provider: 'server-proxy', endpoint: '/api/brain', maxRetries: 0 },
        async (_url, init) => {
          const body = JSON.parse(init.body) as { prompt: string };
          const hasHeardYell = body.prompt.includes('[HEARD_YELL]');
          return {
            status: 200,
            bodyText: JSON.stringify({
              text: JSON.stringify(
                hasHeardYell
                  ? { activity: 'explore', targetId: caller.id, goalLabel: 'Go locate yeller' }
                  : { activity: 'yell_call', goalLabel: 'Call anyone nearby', expressionKey: 'W' },
              ),
            }),
          };
        },
      ),
    );

    const yellPlan = await hybrid.requestDecisionNow(caller, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 5,
    });
    expect(yellPlan.activity).toBe('yell_call');

    const locatePlan = await hybrid.requestDecisionNow(nearListener, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 6,
    });
    expect(locatePlan.targetAgentId).toBe(caller.id);
    expect(locatePlan.destination).toEqual({ x: caller.x, y: caller.y });

    hybrid.dispose();
    engine.dispose();
  });
});
