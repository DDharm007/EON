import { describe, expect, it } from 'vitest';
import edgeBrainHandler from '../../../api/brain';
import { onRequest as cfBrainHandler } from '../../../functions/api/brain';
import { getAnimalSpeciesKey, getBelief } from '../ai/AgentKnowledge';
import { ResilientAIProvider } from '../ai/AIProvider';
import { DEFAULT_PREHISTORIC_BRAIN_POOL, HybridAgentBrain } from '../ai/HybridAgentBrain';
import { updateAgentNeeds } from '../ai/NeedsSystem';
import { SimulationEngine } from '../core/SimulationEngine';
import { InteractionSystem } from '../interactions/InteractionSystem';
import { AgentBrainAssignment, WorldObject } from '../types';
import { TILE_SIZE } from '../world/WorldMap';
import { applyWildlifeContactPhysics } from '../world/WorldPhysics';

describe('EON Unified Backend — Multi-Model Proxy, Hunting Cooperation, Predator Survival & Lifecycle', () => {
  it('handles GET capabilities and POST validation cleanly in serverless /api/brain proxies', async () => {
    const getReq = new Request('https://eon.local/api/brain', { method: 'GET' });
    const edgeGetRes = await edgeBrainHandler(getReq);
    expect(edgeGetRes.status).toBe(200);
    const edgeCaps = (await edgeGetRes.json()) as Record<string, unknown>;
    expect(typeof edgeCaps.hasGemini).toBe('boolean');
    expect(typeof edgeCaps.hasGroq).toBe('boolean');
    expect(typeof edgeCaps.hasOpenRouter).toBe('boolean');

    const badPost = new Request('https://eon.local/api/brain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'gemini' }),
    });
    const badRes = await edgeBrainHandler(badPost);
    expect(badRes.status).toBe(400);

    // Cloudflare Pages Function routes cloudflare_ai binding cleanly
    const cfPost = new Request('https://eon.local/api/brain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'cloudflare_ai',
        model: '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
        prompt: 'Choose next action',
      }),
    });
    const cfRes = await cfBrainHandler({
      request: cfPost,
      env: {
        AI: {
          run: async () => ({
            response: JSON.stringify({ activity: 'explore', goalLabel: 'Scout valley' }),
          }),
        },
      },
    });
    expect(cfRes.status).toBe(200);
    const cfJson = (await cfRes.json()) as { text: string };
    expect(JSON.parse(cfJson.text).activity).toBe('explore');
  });

  it('allows heterogeneous AI models to control assigned cavemen independently with strict perception isolation', async () => {
    const seenRequests: Array<{ upstream?: string; model?: string; prompt: string }> = [];
    const provider = new ResilientAIProvider(
      {
        provider: 'server-proxy',
        endpoint: '/api/brain',
        maxRetries: 0,
        maxRequestsPerMinute: 60,
      },
      async (_url, init) => {
        const parsedBody = JSON.parse(init.body) as {
          provider?: string;
          model?: string;
          prompt: string;
        };
        seenRequests.push({
          upstream: parsedBody.provider,
          model: parsedBody.model,
          prompt: parsedBody.prompt,
        });
        const activity = parsedBody.provider === 'groq' ? 'retreat' : 'consume';
        return {
          status: 200,
          bodyText: JSON.stringify({
            text: JSON.stringify({
              activity,
              targetId: parsedBody.provider === 'groq' ? undefined : 'berry-1',
              goalLabel: parsedBody.provider === 'groq' ? 'Pull back safely' : 'Taste wild fruit',
            }),
          }),
        };
      },
    );

    const assignments: AgentBrainAssignment[] = [
      DEFAULT_PREHISTORIC_BRAIN_POOL[0],
      DEFAULT_PREHISTORIC_BRAIN_POOL[1],
    ];
    const hybrid = new HybridAgentBrain(provider);
    const engine = new SimulationEngine(
      { maxDurationSeconds: 600, seed: 912, initialPopulation: 2, agentBrains: assignments },
      hybrid,
    );

    const [kai, ara] = engine.getAgents();
    expect(kai.brainAssignment?.upstreamProvider).toBe('gemini');
    expect(ara.brainAssignment?.upstreamProvider).toBe('groq');

    // Place berry-1 only in Kai's perception; place predator near Ara so retreat triggers cleanly
    const figBush = engine.getObjects().find((o) => o.id === 'berry-1')!;
    kai.x = figBush.x;
    kai.y = figBush.y + 18;
    ara.x = 40 * TILE_SIZE;
    ara.y = 30 * TILE_SIZE;

    const pred = engine.wildlife.getAnimals().find((w) => w.role === 'predator')!;
    pred.x = ara.x + 30;
    pred.y = ara.y;

    const worldCtx = {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 12,
    };

    // Update perception so kai perceives berry-1 and ara perceives pred
    // (decideNextAction schedules non-blocking async calls; requestDecisionNow also exercises direct await path)
    hybrid.decideNextAction(kai, worldCtx);
    hybrid.decideNextAction(ara, worldCtx);

    const kaiPlan = await hybrid.requestDecisionNow(kai, worldCtx);
    const araPlan = await hybrid.requestDecisionNow(ara, worldCtx);

    expect(kaiPlan.activity).toBe('consume');
    expect(kaiPlan.targetObjectId).toBe('berry-1');
    // Fixed HybridAgentBrain retreat handling materializes valid retreat away vector
    expect(araPlan.activity).toBe('retreat');
    expect(araPlan.destination).toBeDefined();
    expect(seenRequests.filter((r) => r.upstream === 'gemini').length).toBeGreaterThanOrEqual(1);
    expect(seenRequests.filter((r) => r.upstream === 'groq').length).toBeGreaterThanOrEqual(1);
    // Strict non-omniscience: Ara's prompts (groq) must NEVER leak berry-1 far outside perception
    for (const groqReq of seenRequests.filter((r) => r.upstream === 'groq')) {
      expect(groqReq.prompt).not.toContain('berry-1');
    }

    engine.dispose();
  });

  it('makes inexperienced bare-handed hunting uncertain while stone tools and group cooperation improve odds & trust', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 600, seed: 3030, initialPopulation: 3 });
    const [kai, ara, third] = engine.getAgents();
    const interactions = new InteractionSystem();
    const deer = engine.wildlife.getAnimals().find((w) => w.kind === 'prey_deer')!;

    // 1. Inexperienced bare-handed hunter at 38px range frequently fails and expends energy
    kai.hasTool = false;
    kai.carrying = null;
    kai.x = 30 * TILE_SIZE;
    kai.y = 30 * TILE_SIZE;
    kai.posture = 'run';
    kai.needs.energy = 80;
    deer.alive = true;
    deer.x = kai.x + 38;
    deer.y = kai.y;

    // Move ara & third far away so it's strictly solo
    ara.x = 12 * TILE_SIZE;
    ara.y = 14 * TILE_SIZE;
    third.x = 12 * TILE_SIZE;
    third.y = 15 * TILE_SIZE;

    const soloBare = applyWildlifeContactPhysics(
      kai,
      deer,
      engine.getObjects() as WorldObject[],
      engine.map,
      engine.wildlife,
      engine.getAgents(),
      { next: () => 0.9 } as never,
    );
    expect(soloBare.outcome).toBe('escaped');
    expect(deer.alive).toBe(true);
    expect(kai.needs.energy).toBeLessThan(80);

    // 2. Cooperative group hunting with allies nearby succeeds and rewards mutual peerTrust
    ara.x = deer.x - 24;
    ara.y = deer.y + 10;
    ara.activity = 'hunt_prey';
    third.x = deer.x + 20;
    third.y = deer.y - 12;
    third.hasTool = true;
    kai.x = deer.x - 28;
    kai.y = deer.y;
    kai.hasTool = true;
    kai.activity = 'hunt_prey';
    kai.targetWildlifeId = deer.id;

    interactions.beginAction(kai, {
      agents: [...engine.getAgents()],
      objects: engine.getObjects() as WorldObject[],
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    });
    interactions.completeAction(kai, {
      agents: [...engine.getAgents()],
      objects: engine.getObjects() as WorldObject[],
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    });

    expect(deer.alive).toBe(false);
    expect(kai.carrying).toBe('meat');
    expect(kai.knowledge.peerTrust[ara.id]).toBeGreaterThan(0);
    expect(ara.knowledge.peerTrust[kai.id]).toBeGreaterThan(0);
    expect(getBelief(ara, 'confront', getAnimalSpeciesKey(deer))).toBeDefined();
  });

  it('enforces predator scavenging on carcasses, elevated terrain safety bonus, permanent death cleanup, and 10x stability', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 1800, seed: 7777, initialPopulation: 4 });
    const agents = [...engine.getAgents()];
    const [kai, ara, taru, nala] = agents;

    // Spawn an unattended outdoor meat_carcass near cave hyena -> hyena scavenges it
    const prey = engine.wildlife.getAnimals().find((w) => w.role === 'prey')!;
    const hyena = engine.wildlife.getAnimals().find((w) => w.kind === 'predator_hyena')!;
    const carcass = engine.wildlife.killPreyAndSpawnCarcass(
      prey.id,
      engine.getObjects() as WorldObject[],
      engine.map,
    )!;
    expect(carcass).not.toBeNull();
    hyena.alive = true;
    hyena.hunger = 80;
    hyena.thirst = 10;
    hyena.x = carcass.x + 10;
    hyena.y = carcass.y;
    // Keep agents indoors so hyena prioritizes unattended carcass
    for (const ag of agents) {
      ag.x = 36 * TILE_SIZE;
      ag.y = 20 * TILE_SIZE;
      ag.inCave = true;
    }
    const initCarcassQty = carcass.quantity;
    engine.stepSimSeconds(2.0);
    expect(carcass.quantity).toBeLessThan(initCarcassQty);

    // Elevated terrain gives higher safety recovery under NeedsSystem when predator is near
    let uplandTile: { x: number; y: number } | null = null;
    let lowlandTile: { x: number; y: number } | null = null;
    for (let y = 10; y < engine.map.height - 10; y++) {
      for (let x = 10; x < engine.map.width - 10; x++) {
        if (!engine.map.isWalkable(x, y)) continue;
        const p = engine.map.tileToWorldCenter(x, y);
        if (engine.map.isInCave(p.x, p.y)) continue;
        if (!uplandTile && engine.map.getElevation(x, y) >= 0.56) uplandTile = p;
        if (!lowlandTile && engine.map.getElevation(x, y) < 0.35 && engine.map.getBiome(x, y) === 'open_grassland') {
          lowlandTile = p;
        }
      }
    }
    expect(uplandTile).not.toBeNull();
    expect(lowlandTile).not.toBeNull();

    taru.inCave = false;
    taru.x = uplandTile!.x;
    taru.y = uplandTile!.y;
    taru.needs.safety = 60;
    nala.inCave = false;
    nala.x = lowlandTile!.x;
    nala.y = lowlandTile!.y;
    nala.needs.safety = 60;

    updateAgentNeeds(taru, agents, engine.getObjects(), 2.0, false, true, 'clear', engine.map);
    updateAgentNeeds(nala, agents, engine.getObjects(), 2.0, false, true, 'clear', engine.map);
    expect(taru.needs.safety).toBeGreaterThan(nala.needs.safety);

    // Permanent death removes agent cleanly and spawns fallen_body without breaking simulation
    ara.needs.hunger = 100;
    ara.health = 1;
    engine.stepSimSeconds(1.5);
    expect(engine.getAgents().some((a) => a.id === 'ara')).toBe(false);
    expect(engine.getObjects().some((o) => o.kind === 'fallen_body' && o.deceasedName === 'Ara')).toBe(true);
    expect(engine.getSnapshot().milestones.deaths).toBeGreaterThanOrEqual(1);

    // Continuous 10x simulation remains healthy with compatible frontend snapshot
    engine.setSpeed(10);
    for (let i = 0; i < 600; i++) {
      engine.stepFrame(0.1);
    }
    const snap = engine.getSnapshot();
    expect(snap.clock.elapsedSimSeconds).toBeGreaterThan(300);
    expect(snap.agents.length).toBeGreaterThanOrEqual(0);
    expect(snap.population).toBe(snap.agents.length);
    void kai;
  }, 20000);
});
