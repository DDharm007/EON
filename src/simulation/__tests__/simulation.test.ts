import { describe, expect, it } from 'vitest';
import {
  buildUtterance,
  digitVisualCue,
  FACIAL_EXPRESSIONS,
  PROTO_DIGITS,
  PROTO_KEYS,
  PROTO_LEXICON,
  resolveDecision,
} from '../communication/PrimalLanguage';
import { SimulationEngine } from '../core/SimulationEngine';
import { WORLD_HEIGHT_PX, WORLD_WIDTH_PX } from '../world/WorldMap';

describe('PROJECT EON — Dawn of Hominins Simulation', () => {
  it('generates an untamed valley with wild fruits, roots, nuts, raw stones, leaf shelter, and zero controlled fire/tools', () => {
    const engine = new SimulationEngine();
    const { map } = engine;
    const objects = engine.getObjects();
    const wildlife = engine.wildlife.getAnimals();

    let caveFloorCount = 0;
    let waterCount = 0;
    let grassCount = 0;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.getTile(x, y);
        if (t === 'CAVE_FLOOR' || t === 'CAVE_SHADOW_FLOOR') caveFloorCount++;
        if (t === 'WATER') waterCount++;
        if (t === 'GRASS') grassCount++;
      }
    }

    expect(caveFloorCount).toBeGreaterThan(200);
    expect(waterCount).toBeGreaterThan(60);
    expect(grassCount).toBeGreaterThan(800);
    expect(map.getFootprints().length).toBeGreaterThan(0);

    // Zero controlled fire, zero stitched beds, zero pre-made tools
    expect(objects.some((o) => o.kind === 'campfire')).toBe(false);
    expect(objects.some((o) => o.kind === 'stone_tools')).toBe(false);
    expect(objects.some((o) => o.kind === 'storage_area')).toBe(false);

    // Wild food & raw materials
    expect(objects.filter((o) => o.kind === 'leaf_shelter')).toHaveLength(2);
    expect(objects.filter((o) => o.kind === 'berry_bush')).toHaveLength(4);
    expect(objects.filter((o) => o.kind === 'wild_roots')).toHaveLength(4);
    expect(objects.filter((o) => o.kind === 'wild_nuts')).toHaveLength(3);
    expect(objects.filter((o) => o.kind === 'stone')).toHaveLength(5);
    expect(objects.filter((o) => o.kind === 'branch')).toHaveLength(4);
    expect(objects.filter((o) => o.kind === 'water_spot')).toHaveLength(2);

    // Food animals (prey) + predators
    expect(wildlife.filter((w) => w.role === 'prey').length).toBeGreaterThanOrEqual(3);
    expect(wildlife.filter((w) => w.role === 'predator').length).toBeGreaterThanOrEqual(2);
  });

  it('paths cleanly from cave interior to wild fruit trees and river shore without wall clipping', () => {
    const engine = new SimulationEngine();
    const shelter = engine.getObjects().find((o) => o.kind === 'leaf_shelter')!;
    const fruitTree = engine.getObjects().find((o) => o.kind === 'berry_bush')!;
    const water = engine.getObjects().find((o) => o.kind === 'water_spot')!;

    const start = { x: shelter.x, y: shelter.y };
    const pathToFruit = engine.pathfinder.findPath(start, { x: fruitTree.x, y: fruitTree.y + 18 });
    const pathToWater = engine.pathfinder.findPath(start, { x: water.x, y: water.y });

    expect(pathToFruit.length).toBeGreaterThan(0);
    expect(pathToWater.length).toBeGreaterThan(0);

    for (const pt of [...pathToFruit, ...pathToWater]) {
      expect(engine.map.isWorldWalkable(pt.x, pt.y)).toBe(true);
    }
  });

  it('starts with ONLY TWO founding earliest human ancestors (Kai & Ara) with no tools', () => {
    const engine = new SimulationEngine();
    const agents = engine.getAgents();

    expect(agents).toHaveLength(2);
    expect(agents.map((a) => a.name)).toEqual(['Kai', 'Ara']);
    for (const a of agents) {
      expect(a.hasTool).toBe(false);
      expect(a.health).toBe(100);
      expect(engine.map.isWorldWalkable(a.x, a.y)).toBe(true);
    }
    expect(Math.hypot(agents[0].x - agents[1].x, agents[0].y - agents[1].y)).toBeGreaterThanOrEqual(16);
  });

  it('evolves across reproduction, wild foraging, tool crafting, mortality, and funerary rites over 30-min 10x run', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 1800, seed: 4021 });
    engine.setSpeed(10);

    const observedActivities = new Set<string>();
    const observedPostures = new Set<string>();
    const observedExpressionKeys = new Set<string>();
    const observedSpeech = new Set<string>();

    for (let step = 0; step < 1800; step++) {
      engine.stepFrame(0.1);
      for (const agent of engine.getAgents()) {
        expect(Number.isFinite(agent.x)).toBe(true);
        expect(Number.isFinite(agent.y)).toBe(true);
        expect(agent.x).toBeGreaterThan(0);
        expect(agent.y).toBeGreaterThan(0);
        expect(agent.x).toBeLessThan(WORLD_WIDTH_PX);
        expect(agent.y).toBeLessThan(WORLD_HEIGHT_PX);
        expect(engine.map.isWorldWalkable(agent.x, agent.y)).toBe(true);

        observedActivities.add(agent.activity);
        observedPostures.add(agent.posture);
        observedExpressionKeys.add(agent.expressionKey);
        if (agent.speechText) observedSpeech.add(agent.speechText);
      }

      for (const animal of engine.wildlife.getAnimals()) {
        if (!animal.alive) continue;
        expect(engine.map.isWorldWalkable(animal.x, animal.y)).toBe(true);
        if (animal.role === 'predator') {
          expect(engine.map.isInCave(animal.x, animal.y)).toBe(false);
        }
      }
    }

    const snap = engine.getSnapshot();
    expect(snap.clock.status).toBe('completed');
    expect(snap.clock.elapsedSimSeconds).toBe(1800);
    expect(snap.milestones.reproduced).toBe(true);
    expect(snap.milestones.births).toBeGreaterThanOrEqual(1);
    expect(snap.milestones.foragedWild).toBe(true);
    expect(snap.milestones.craftedTool).toBe(true);
    expect(snap.milestones.toolsCrafted).toBeGreaterThanOrEqual(1);
    expect(snap.milestones.deaths).toBeGreaterThanOrEqual(1);
    expect(snap.milestones.funeraryStage).not.toBe('abandon');
    expect(observedActivities.size).toBeGreaterThanOrEqual(5);
    expect(observedPostures.has('bond_embrace')).toBe(true);
    expect(observedExpressionKeys.size).toBeGreaterThanOrEqual(5);
    expect(observedSpeech.size).toBeGreaterThanOrEqual(3);
    expect(snap.events.length).toBeGreaterThan(15);
  }, 25000);

  it('resolves complete A-Z Primal Language lexicon, 0-9 counting digits, and 26 expressions', () => {
    expect(Object.keys(PROTO_LEXICON)).toHaveLength(26);
    expect(Object.keys(FACIAL_EXPRESSIONS)).toHaveLength(26);
    expect(Object.keys(PROTO_DIGITS)).toHaveLength(10);
    for (const k of PROTO_KEYS) {
      expect(PROTO_LEXICON[k].root.length).toBeGreaterThan(0);
      expect(FACIAL_EXPRESSIONS[k].state.length).toBeGreaterThan(0);
    }

    const utt = buildUtterance('K', 'F', '3');
    expect(utt.raw).toBe('Ka-Fru Tri!');
    expect(utt.translation).toBe('I find 3 fruit!');

    const resolved = resolveDecision({
      action: 'K',
      resource: 'F',
      quantity: '3',
      expression: 'E',
      addressing: 'J',
    });
    expect(resolved.utterance?.raw).toBe('Jen, Ka-Fru Tri!');
    expect(resolved.expression.state).toBe('Excited');

    expect(digitVisualCue('7')).toEqual({
      gesture: 'open hand + 2 fingers other hand',
      pips: 5,
      overflowHand: true,
    });
  });

  it('supports pause, resume, speed changes, reset, and custom configurable duration', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 120, seed: 77 });
    engine.setSpeed(5);
    engine.stepFrame(0.1);
    const tAfterRun = engine.clock.getElapsedSeconds();
    expect(tAfterRun).toBeCloseTo(0.5, 4);

    engine.pause();
    expect(engine.clock.getStatus()).toBe('paused');
    engine.stepFrame(0.1);
    expect(engine.clock.getElapsedSeconds()).toBeCloseTo(tAfterRun, 4);

    engine.resume();
    expect(engine.clock.getStatus()).toBe('running');
    engine.stepFrame(0.1);
    expect(engine.clock.getElapsedSeconds()).toBeGreaterThan(tAfterRun);

    engine.reset(90);
    expect(engine.clock.getElapsedSeconds()).toBe(0);
    expect(engine.clock.getMaxDurationSeconds()).toBe(90);
    expect(engine.getAgents()).toHaveLength(2);

    engine.stepSimSeconds(95);
    expect(engine.clock.getStatus()).toBe('completed');
    expect(engine.clock.getElapsedSeconds()).toBe(90);
  });
});
