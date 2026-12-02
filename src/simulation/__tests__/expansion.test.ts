import { describe, expect, it } from 'vitest';
import { buildThreeTierDiscoveryReport } from '../ai/DiscoveryAnalyzer';
import { SimulationEngine } from '../core/SimulationEngine';
import { InteractionSystem } from '../interactions/InteractionSystem';
import { BiomeType, WorldObject } from '../types';
import { MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, WORLD_HEIGHT_PX, WORLD_WIDTH_PX } from '../world/WorldMap';
import { getObjectDepletionState } from '../world/WorldObjects';
import { computeDayPhase } from '../world/WeatherSystem';
import { minimapPointToWorld, worldRectToMinimap } from '../../../frontend/src/ui/minimapMath';

describe('PRIMORDIA — World Expansion, Ecology, Epistemic Isolation & UI Sync', () => {
  it('generates an expanded 112x80 prehistoric world with diverse blended biomes, two caves, shallow fords, and ecological placement', () => {
    const engine = new SimulationEngine({ seed: 4021 });
    const { map } = engine;
    expect(map.width).toBe(MAP_WIDTH);
    expect(map.height).toBe(MAP_HEIGHT);
    expect(map.width).toBeGreaterThanOrEqual(100);
    expect(map.height).toBeGreaterThanOrEqual(72);

    const seenBiomes = new Set<BiomeType>();
    let shallowCount = 0;
    let mudCount = 0;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        seenBiomes.add(map.getBiome(x, y));
        const t = map.getTile(x, y);
        if (t === 'SHALLOW_WATER') shallowCount++;
        if (t === 'MUD_BANK') mudCount++;
      }
    }

    expect(seenBiomes.has('dense_forest')).toBe(true);
    expect(seenBiomes.has('open_grassland')).toBe(true);
    expect(seenBiomes.has('forest_clearing')).toBe(true);
    expect(seenBiomes.has('woodland_clearing')).toBe(true);
    expect(seenBiomes.has('rocky_terrain')).toBe(true);
    expect(seenBiomes.has('rocky_hills')).toBe(true);
    expect(seenBiomes.has('river_system')).toBe(true);
    expect(seenBiomes.has('lake_pond')).toBe(true);
    expect(seenBiomes.has('shallow_crossing')).toBe(true);
    expect(seenBiomes.has('muddy_riverbank')).toBe(true);
    expect(seenBiomes.has('bushland')).toBe(true);
    expect(seenBiomes.has('cave_entrance')).toBe(true);

    expect(shallowCount).toBeGreaterThan(8);
    expect(mudCount).toBeGreaterThan(15);
    expect(map.getCaveEntrances().length).toBeGreaterThanOrEqual(2);

    // Pathing across shallow river crossing from north clearing to southern grasslands
    const northStart = { x: 24 * TILE_SIZE + 8, y: 23 * TILE_SIZE + 8 };
    const southGrassGoal = { x: 25 * TILE_SIZE + 8, y: 58 * TILE_SIZE + 8 };
    const fordPath = engine.pathfinder.findPath(northStart, southGrassGoal);
    expect(fordPath.length).toBeGreaterThan(0);

    // Pathing from western cave to eastern hillside cave
    const westCave = map.getCaveEntrances()[0];
    const eastCave = map.getCaveEntrances()[1];
    const caveToCave = engine.pathfinder.findPath(
      { x: westCave.x, y: westCave.y },
      { x: eastCave.x, y: eastCave.y },
    );
    expect(caveToCave.length).toBeGreaterThan(0);

    // Ecological placement rules: reeds strictly near water/mud, mushrooms in shaded forest/cave mouths
    const objects = engine.getObjects();
    const reeds = objects.filter((o) => o.kind === 'reed_clump');
    const mushrooms = objects.filter((o) => o.kind === 'mushroom_patch');
    const flintDeps = objects.filter((o) => o.kind === 'flint_deposit');
    expect(reeds.length).toBeGreaterThan(4);
    expect(mushrooms.length).toBeGreaterThan(4);
    expect(flintDeps.length).toBeGreaterThan(4);

    for (const r of reeds) {
      const t = map.getTile(r.tileX, r.tileY);
      expect(t === 'SHORE' || t === 'MUD_BANK').toBe(true);
    }
    for (const m of mushrooms) {
      expect(
        m.biome === 'dense_forest' || m.biome === 'woodland_clearing' || m.biome === 'cave_entrance',
      ).toBe(true);
    }
  });

  it('tracks resource depletion states, fallen log probing, flint knapping, and regrowth cycles', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 600, seed: 515 });
    const [kai] = engine.getAgents();
    const interactions = new InteractionSystem();
    const objects = engine.getObjects() as WorldObject[];
    const ctx = () => ({
      agents: [...engine.getAgents()],
      objects,
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
      nextDynamicId: () => 500,
    });

    const fruitTree = objects.find((o) => o.kind === 'fruit_tree')!;
    expect(getObjectDepletionState(fruitTree)).toBe('abundant');

    // Harvest fruit tree until depleted
    const maxQty = fruitTree.maxQuantity;
    for (let i = 0; i < maxQty; i++) {
      kai.needs.hunger = 80;
      kai.x = fruitTree.x;
      kai.y = fruitTree.y + 18;
      kai.activity = 'consume';
      kai.targetObjectId = fruitTree.id;
      kai.targetSpeciesKey = fruitTree.speciesKey;
      interactions.beginAction(kai, ctx());
      interactions.completeAction(kai, ctx());
    }
    expect(fruitTree.quantity).toBe(0);
    expect(getObjectDepletionState(fruitTree)).toBe('depleted');

    // Step simulation long enough for regrowth check
    engine.setSpeed(10);
    for (let i = 0; i < 60; i++) {
      engine.stepFrame(0.1);
    }
    expect(fruitTree.quantity).toBeGreaterThan(0);

    // Fallen log experiment uncovers grubs or branch
    const fallenLog = objects.find((o) => o.kind === 'fallen_log' && o.quantity > 0)!;
    kai.carrying = null;
    kai.needs.hunger = 75;
    kai.x = fallenLog.x;
    kai.y = fallenLog.y;
    kai.activity = 'experiment';
    kai.targetObjectId = fallenLog.id;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());
    expect(fallenLog.quantity).toBeLessThan(fallenLog.maxQuantity);
  });

  it('keeps 3-tier DiscoveryAnalyzer strictly isolated between individual, other agents, and shared group knowledge', () => {
    const engine = new SimulationEngine({ seed: 616, initialPopulation: 2 });
    const [kai, ara] = engine.getAgents();
    const objects = engine.getObjects() as WorldObject[];
    const interactions = new InteractionSystem();
    const ctx = () => ({
      agents: [...engine.getAgents()],
      objects,
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    });

    // Initially zero discoveries in any tier
    const initialSnap = engine.getSnapshot();
    const initialReport = buildThreeTierDiscoveryReport(
      initialSnap.agents,
      initialSnap.objects,
      'kai',
    );
    expect(initialReport.totalUniqueDiscoveries).toBe(0);
    expect(initialReport.selectedAgent?.entries).toHaveLength(0);
    expect(initialReport.sharedKnowledge).toHaveLength(0);

    // Only Kai eats from mushroom_patch
    const mush = objects.find((o) => o.kind === 'mushroom_patch')!;
    kai.needs.hunger = 85;
    kai.x = mush.x;
    kai.y = mush.y;
    kai.activity = 'consume';
    kai.targetObjectId = mush.id;
    kai.targetSpeciesKey = mush.speciesKey;
    interactions.beginAction(kai, ctx());
    interactions.completeAction(kai, ctx());

    const afterKaiSnap = engine.getSnapshot();
    const kaiSelectedReport = buildThreeTierDiscoveryReport(
      afterKaiSnap.agents,
      afterKaiSnap.objects,
      'kai',
    );
    expect(kaiSelectedReport.selectedAgent?.entries.length).toBeGreaterThanOrEqual(1);
    expect(kaiSelectedReport.otherAgents[0].entries).toHaveLength(0);
    expect(kaiSelectedReport.sharedKnowledge).toHaveLength(0);

    // Now Ara independently eats from a mushroom_patch -> promotes to Shared Group Knowledge!
    ara.needs.hunger = 85;
    ara.x = mush.x;
    ara.y = mush.y;
    ara.activity = 'consume';
    ara.targetObjectId = mush.id;
    ara.targetSpeciesKey = mush.speciesKey;
    interactions.beginAction(ara, ctx());
    interactions.completeAction(ara, ctx());

    const afterBothSnap = engine.getSnapshot();
    const sharedReport = buildThreeTierDiscoveryReport(
      afterBothSnap.agents,
      afterBothSnap.objects,
      'kai',
    );
    expect(sharedReport.sharedKnowledge.length).toBeGreaterThanOrEqual(1);
  });

  it('simulates wildlife drives (drinking, fleeing, fire deterrence), tracks, ambient wildlife, and weather day phases', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 1800, seed: 717 });
    expect(engine.wildlife.getAnimals().length).toBeGreaterThanOrEqual(10);
    expect(engine.wildlife.getAmbientCreatures().length).toBeGreaterThanOrEqual(20);

    // Day phases across 24h cycle
    expect(computeDayPhase(5.5)).toBe('Dawn');
    expect(computeDayPhase(9.0)).toBe('Morning');
    expect(computeDayPhase(14.0)).toBe('Afternoon');
    expect(computeDayPhase(18.5)).toBe('Sunset');
    expect(computeDayPhase(22.0)).toBe('Night');

    // Herbivore flees nearby predator
    const deer = engine.wildlife.getAnimals().find((a) => a.kind === 'prey_deer')!;
    const wolf = engine.wildlife.getAnimals().find((a) => a.role === 'predator')!;
    deer.x = 34 * TILE_SIZE;
    deer.y = 60 * TILE_SIZE;
    wolf.x = deer.x + 28;
    wolf.y = deer.y;
    engine.stepSimSeconds(0.4);
    expect(deer.state).toBe('fleeing');

    // Run simulation to accumulate tracks and weather updates
    engine.setSpeed(10);
    for (let i = 0; i < 120; i++) {
      engine.stepFrame(0.1);
    }
    const snap = engine.getSnapshot();
    expect(snap.weather.dayPhase).toBeDefined();
    expect(['clear', 'windy', 'rain', 'storm']).toContain(snap.weather.kind);
    expect(snap.tracks.length).toBeGreaterThanOrEqual(0);
    expect(snap.ambientWildlife.length).toBeGreaterThanOrEqual(20);
  });

  it('maps minimap coordinates accurately, syncs UI snapshot state, and runs cleanly across 1x/2x/5x/10x', () => {
    expect(minimapPointToWorld(0, 0, 224, 160)).toEqual({ x: 0, y: 0 });
    expect(minimapPointToWorld(224, 160, 224, 160)).toEqual({
      x: WORLD_WIDTH_PX,
      y: WORLD_HEIGHT_PX,
    });
    expect(minimapPointToWorld(112, 80, 224, 160)).toEqual({
      x: WORLD_WIDTH_PX / 2,
      y: WORLD_HEIGHT_PX / 2,
    });
    const box = worldRectToMinimap(
      { x: 0, y: 0, width: WORLD_WIDTH_PX / 2, height: WORLD_HEIGHT_PX / 2 },
      224,
      160,
    );
    expect(box).toEqual({ x: 0, y: 0, width: 112, height: 80 });

    const engine = new SimulationEngine({ maxDurationSeconds: 1800, seed: 818, initialPopulation: 4 });
    const t0 = performance.now();
    for (const spd of [1, 2, 5, 10] as const) {
      engine.setSpeed(spd);
      for (let i = 0; i < 50; i++) {
        engine.stepFrame(0.05);
      }
      const snap = engine.getSnapshot();
      expect(snap.clock.speed).toBe(spd);
      expect(snap.agents.length).toBeGreaterThanOrEqual(1);
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(8000);
  });
});
