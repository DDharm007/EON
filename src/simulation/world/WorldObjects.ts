import { SeededRandom } from '../core/SeededRandom';
import { BiomeType, WorldObject, WorldObjectKind, WorldObjectPhysical } from '../types';
import { TILE_SIZE, WorldMap } from './WorldMap';

const DEFAULT_PHYSICAL_BY_KIND: Record<WorldObjectKind, WorldObjectPhysical> = {
  campfire: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0.4, warmth: 35, portableItem: null, hard: false, flammable: false },
  sleeping_area: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 6.5, warmth: 6, portableItem: null, hard: false, flammable: true },
  leaf_shelter: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 6.8, warmth: 8, portableItem: null, hard: false, flammable: true },
  cave_shelter: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 7.4, warmth: 10, portableItem: null, hard: true, flammable: false },
  storage_area: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: true, flammable: false },
  stone: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'stone', hard: true, flammable: false },
  flint_deposit: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'flint', hard: true, flammable: false },
  large_rock: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: true, flammable: false },
  branch: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'branch', hard: false, flammable: true },
  fallen_log: { nutrition: 14, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'branch', hard: false, flammable: true },
  dry_leaves: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 1.5, warmth: 2, portableItem: 'leaves', hard: false, flammable: true },
  mud_patch: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'mud', hard: false, flammable: false },
  stone_tools: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'stone_tool', hard: true, flammable: false },
  animal_bones: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'bone', hard: true, flammable: false },
  cave_painting: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: true, flammable: false },
  food_pile: { nutrition: 35, hydration: 4, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'berry', hard: false, flammable: false },
  berry_bush: { nutrition: 38, hydration: 8, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'berry', hard: false, flammable: true },
  fruit_tree: { nutrition: 44, hydration: 12, toxicity: 0, restRecovery: 0.4, warmth: 0, portableItem: 'fruit', hard: false, flammable: true },
  toxic_plant: { nutrition: 4, hydration: 2, toxicity: 28, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: true },
  wild_roots: { nutrition: 40, hydration: 6, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'root', hard: false, flammable: false },
  tuber_patch: { nutrition: 46, hydration: 8, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'root', hard: false, flammable: false },
  wild_nuts: { nutrition: 42, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'nut', hard: false, flammable: true },
  mushroom_patch: { nutrition: 34, hydration: 6, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'mushroom', hard: false, flammable: false },
  toxic_mushroom: { nutrition: 2, hydration: 2, toxicity: 32, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: false },
  flower_patch: { nutrition: 4, hydration: 4, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: true },
  reed_clump: { nutrition: 0, hydration: 4, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'reeds', hard: false, flammable: true },
  meat_carcass: { nutrition: 62, hydration: 5, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'meat', hard: false, flammable: false },
  fallen_body: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: false },
  grave_mound: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: true, flammable: false },
  water_spot: { nutrition: 0, hydration: 58, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: false },
  spring_pool: { nutrition: 0, hydration: 64, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: false },
  tree: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0.4, warmth: 0, portableItem: null, hard: false, flammable: true },
  dead_tree: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: 'branch', hard: false, flammable: true },
  tree_root: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0.2, warmth: 0, portableItem: null, hard: false, flammable: true },
  banyan_tree: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0.8, warmth: 0, portableItem: null, hard: false, flammable: true },
  giant_fern: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: true },
  river_rock: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: true, flammable: false },
  boulder: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: true, flammable: false },
  bush: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: true },
  fern: { nutrition: 0, hydration: 0, toxicity: 0, restRecovery: 0, warmth: 0, portableItem: null, hard: false, flammable: true },
};

export function getDefaultPhysicalForKind(kind: WorldObjectKind): WorldObjectPhysical {
  return { ...DEFAULT_PHYSICAL_BY_KIND[kind] };
}

export function getObjectDepletionState(obj: Pick<WorldObject, 'active' | 'quantity' | 'maxQuantity'>): 'abundant' | 'partial' | 'depleted' {
  if (!obj.active || obj.quantity <= 0) return 'depleted';
  if (obj.quantity < obj.maxQuantity) return 'partial';
  return 'abundant';
}

export function makeObject(
  id: string,
  kind: WorldObjectKind,
  label: string,
  tileX: number,
  tileY: number,
  options: {
    speciesKey?: string;
    interactRadius?: number;
    collidable?: boolean;
    footprintTiles?: Array<{ x: number; y: number }>;
    interactive?: boolean;
    quantity?: number;
    maxQuantity?: number;
    regrowInterval?: number;
    insideCave?: boolean;
    biome?: BiomeType;
    shade?: number;
    variant?: number;
    hiddenYield?: WorldObject['hiddenYield'];
    fuel?: number;
    physical?: Partial<WorldObjectPhysical>;
  } = {},
): WorldObject {
  const basePhys = getDefaultPhysicalForKind(kind);
  return {
    id,
    kind,
    speciesKey: options.speciesKey ?? `obj:${kind}`,
    label,
    tileX,
    tileY,
    x: tileX * TILE_SIZE + TILE_SIZE / 2,
    y: tileY * TILE_SIZE + TILE_SIZE / 2,
    interactRadius: options.interactRadius ?? 28,
    collidable: options.collidable ?? false,
    footprintTiles: options.footprintTiles ?? (options.collidable ? [{ x: tileX, y: tileY }] : []),
    interactive: options.interactive ?? true,
    quantity: options.quantity ?? 1,
    maxQuantity: options.maxQuantity ?? options.quantity ?? 1,
    regrowTimer: 0,
    regrowInterval: options.regrowInterval,
    fuel: options.fuel,
    occupiedBy: null,
    active: true,
    insideCave: options.insideCave ?? false,
    biome: options.biome,
    shade: options.shade,
    variant: options.variant ?? 0,
    hiddenYield: options.hiddenYield ?? null,
    physical: { ...basePhys, ...(options.physical ?? {}) },
  };
}

/**
 * Creates a completely untamed prehistoric valley with ZERO controlled fire,
 * ZERO houses/beds/storage, and ZERO pre-made tools—only wild fruits (including
 * toxic lookalikes and mushrooms), tubers, nuts, flint deposits, logs, leaves,
 * mud patches, natural springs, and cave shelters placed ecologically by biome.
 */
export function createInitialWorldObjects(map: WorldMap): WorldObject[] {
  const objects: WorldObject[] = [
    // Raw Natural Cave Leaf Resting Hollows (dry leaves on cave floor)
    makeObject('shelter-1', 'leaf_shelter', 'Dry Leaf Hollow (North)', 49, 14, {
      speciesKey: 'obj:leaf_hollow',
      interactRadius: 24,
      insideCave: true,
      biome: 'cave_interior',
    }),
    makeObject('shelter-2', 'leaf_shelter', 'Dry Leaf Hollow (East)', 51, 21, {
      speciesKey: 'obj:leaf_hollow',
      interactRadius: 24,
      insideCave: true,
      biome: 'cave_interior',
    }),

    // Wild Forest Fruit Trees (untamed wild fruits)
    makeObject('berry-1', 'berry_bush', 'Wild Fig Tree (West)', 11, 21, {
      speciesKey: 'plant:fig_fruit',
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 11, y: 21 }],
      quantity: 4,
      maxQuantity: 4,
      biome: 'dense_forest',
    }),
    makeObject('berry-2', 'berry_bush', 'Wild Fruit Tree (Grove)', 7, 17, {
      speciesKey: 'plant:fig_fruit',
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 7, y: 17 }],
      quantity: 4,
      maxQuantity: 4,
      biome: 'dense_forest',
    }),
    makeObject('berry-3', 'berry_bush', 'Wild Fruit Tree (Shore)', 16, 27, {
      speciesKey: 'plant:fig_fruit',
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 16, y: 27 }],
      quantity: 4,
      maxQuantity: 4,
      biome: 'forest_clearing',
    }),
    makeObject('berry-4', 'berry_bush', 'Wild Berry Thicket (South)', 38, 37, {
      speciesKey: 'plant:fig_fruit',
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 38, y: 37 }],
      quantity: 4,
      maxQuantity: 4,
      biome: 'bushland',
    }),

    // Poisonous Wild Flora (agents must discover toxicity through experience!)
    makeObject('toxic-1', 'toxic_plant', 'Mottled Nightshade', 20, 28, {
      speciesKey: 'plant:nightshade',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
      physical: { nutrition: 0, hydration: 0, toxicity: 28 },
    }),
    makeObject('toxic-2', 'toxic_plant', 'Bitter Pale Shrub', 34, 29, {
      speciesKey: 'plant:nightshade',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
      physical: { nutrition: 0, hydration: 0, toxicity: 24 },
    }),

    // Wild Roots, Tubers & Wild Vegetables
    makeObject('roots-1', 'wild_roots', 'Wild Tubers & Greens', 19, 18, {
      speciesKey: 'plant:wild_tuber',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('roots-2', 'wild_roots', 'Wild Root Patch', 29, 25, {
      speciesKey: 'plant:wild_tuber',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('roots-3', 'wild_roots', 'Riverbank Wild Bulbs', 18, 31, {
      speciesKey: 'plant:wild_tuber',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('roots-4', 'wild_roots', 'Glade Wild Shoots', 43, 30, {
      speciesKey: 'plant:wild_tuber',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),

    // Wild Nuts, Seeds & Bark Insects on Fallen Logs
    makeObject('nuts-1', 'wild_nuts', 'Wild Nuts & Bark Grubs', 22, 13, {
      speciesKey: 'plant:wild_nut',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('nuts-2', 'wild_nuts', 'Fallen Log Nuts & Insects', 14, 17, {
      speciesKey: 'plant:wild_nut',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('nuts-3', 'wild_nuts', 'Mossy Log Foraging', 32, 28, {
      speciesKey: 'plant:wild_nut',
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),

    // Raw Unshaped Flint Stones
    makeObject('stone-1', 'stone', 'Raw Flint Nodule', 27, 21, {
      speciesKey: 'mat:flint_stone',
      interactRadius: 22,
    }),
    makeObject('stone-2', 'stone', 'Riverbed Flint Cobble', 24, 29, {
      speciesKey: 'mat:flint_stone',
      interactRadius: 22,
    }),
    makeObject('stone-3', 'stone', 'Cave Mouth Chert Stone', 36, 20, {
      speciesKey: 'mat:flint_stone',
      interactRadius: 22,
      insideCave: true,
    }),
    makeObject('stone-4', 'stone', 'Cavern Quartz Stone', 43, 17, {
      speciesKey: 'mat:flint_stone',
      interactRadius: 22,
      insideCave: true,
    }),
    makeObject('stone-5', 'stone', 'West Clearing Flint', 15, 24, {
      speciesKey: 'mat:flint_stone',
      interactRadius: 22,
    }),

    // Fallen Deadwood Branches
    makeObject('branch-1', 'branch', 'Fallen Oak Branch', 31, 22, {
      speciesKey: 'mat:dry_branch',
      interactRadius: 22,
    }),
    makeObject('branch-2', 'branch', 'Banyan Deadwood', 21, 14, {
      speciesKey: 'mat:dry_branch',
      interactRadius: 22,
    }),
    makeObject('branch-3', 'branch', 'Thicket Stick', 14, 28, {
      speciesKey: 'mat:dry_branch',
      interactRadius: 22,
    }),
    makeObject('branch-4', 'branch', 'Cave Driftwood', 41, 22, {
      speciesKey: 'mat:dry_branch',
      interactRadius: 22,
      insideCave: true,
    }),

    // Natural Sun-Bleached Bones
    makeObject('bones-1', 'animal_bones', 'Old Predator Bones', 34, 17, {
      speciesKey: 'mat:bones',
      interactRadius: 24,
    }),
    makeObject('bones-2', 'animal_bones', 'Cave Marrow Bones', 46, 22, {
      speciesKey: 'mat:bones',
      interactRadius: 24,
      insideCave: true,
    }),

    // Riverbank Water Spots
    makeObject('water-1', 'water_spot', 'Stepped Mud Bank', 12, 33, {
      speciesKey: 'env:water',
      interactRadius: 26,
    }),
    makeObject('water-2', 'water_spot', 'Clear River Bend', 26, 40, {
      speciesKey: 'env:water',
      interactRadius: 26,
    }),

    // Hero Great Ancient Banyan Tree
    makeObject('banyan-main', 'banyan_tree', 'Great Ancient Banyan', 24, 10, {
      interactive: false,
      collidable: true,
      footprintTiles: [
        { x: 23, y: 10 },
        { x: 24, y: 10 },
        { x: 25, y: 10 },
      ],
      biome: 'woodland_clearing',
      shade: 1,
    }),
  ];

  // Ensure biome tags on core landmarks
  for (const obj of objects) {
    if (!obj.biome) {
      obj.biome = map.getBiome(obj.tileX, obj.tileY);
    }
  }

  // Ecological placement across the expanded 112x80 prehistoric valley
  const rng = new SeededRandom(map.seed + 909);
  const occupied = new Set<string>();
  for (const o of objects) {
    occupied.add(`${o.tileX},${o.tileY}`);
    for (const ft of o.footprintTiles) {
      occupied.add(`${ft.x},${ft.y}`);
    }
  }

  // Keep test and founding spawn corridors strictly unobstructed
  const reservedSafeCoords = [
    [21, 23],
    [25, 23],
    [24, 22],
    [27, 22],
    [24, 26],
    [54, 14],
    [49, 14],
    [36, 20],
    [86, 23],
  ];

  const isPlacementFree = (tx: number, ty: number, minSpacingTiles = 2): boolean => {
    if (!map.inBounds(tx, ty) || !map.isWalkable(tx, ty)) return false;
    const t = map.getTile(tx, ty);
    if (t === 'SHALLOW_WATER' || t === 'DIRT_PATH') return false;
    for (const [rx, ry] of reservedSafeCoords) {
      if (Math.hypot(tx - rx, ty - ry) <= 2.5) return false;
    }
    for (const o of objects) {
      if (Math.hypot(tx - o.tileX, ty - o.tileY) < minSpacingTiles) {
        return false;
      }
    }
    return !occupied.has(`${tx},${ty}`);
  };

  let ecoCounter = 1;
  const placeEcological = (
    count: number,
    biomes: readonly BiomeType[],
    tileFilter: ((tx: number, ty: number) => boolean) | null,
    minSpacing: number,
    builder: (tx: number, ty: number, idx: number, biome: BiomeType) => WorldObject,
  ) => {
    let placed = 0;
    for (let attempt = 0; attempt < count * 90 && placed < count; attempt++) {
      const tx = rng.int(3, map.width - 4);
      const ty = rng.int(7, map.height - 4);
      const biome = map.getBiome(tx, ty);
      if (!biomes.includes(biome)) continue;
      if (tileFilter && !tileFilter(tx, ty)) continue;
      if (!isPlacementFree(tx, ty, minSpacing)) continue;
      const obj = builder(tx, ty, ecoCounter++, biome);
      objects.push(obj);
      occupied.add(`${tx},${ty}`);
      for (const ft of obj.footprintTiles) {
        occupied.add(`${ft.x},${ft.y}`);
      }
      placed++;
    }
  };

  // Eastern Cave Shelters (natural rock alcoves inside eastern ridge cavern)
  const eastShelterCoords = [
    { tx: 93, ty: 18, label: 'East Cavern Leaf Bed' },
    { tx: 96, ty: 22, label: 'Deep Ridge Alcove' },
  ];
  for (const sc of eastShelterCoords) {
    if (map.isWalkable(sc.tx, sc.ty) && map.isInCave(sc.tx * TILE_SIZE + 8, sc.ty * TILE_SIZE + 8)) {
      objects.push(
        makeObject(`cave-shelter-${ecoCounter++}`, 'cave_shelter', sc.label, sc.tx, sc.ty, {
          speciesKey: 'obj:cave_shelter',
          interactRadius: 26,
          insideCave: true,
          biome: 'cave_interior',
        }),
      );
      occupied.add(`${sc.tx},${sc.ty}`);
    }
  }
  // Also add natural sheltered ledge in West Cavern
  objects.push(
    makeObject(`cave-shelter-${ecoCounter++}`, 'cave_shelter', 'West Cavern Alcove', 46, 15, {
      speciesKey: 'obj:cave_shelter',
      interactRadius: 26,
      insideCave: true,
      biome: 'cave_interior',
    }),
  );

  // Natural cave tinder & flint seams inside both caverns so shelter dwellers can spark cave fires
  placeEcological(
    4,
    ['cave_interior', 'cave_entrance'],
    null,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`cave-leaves-${idx}`, 'dry_leaves', 'Dry Cave Tinder', tx, ty, {
        speciesKey: 'mat:dry_leaves',
        interactRadius: 24,
        quantity: 2,
        maxQuantity: 2,
        regrowInterval: 55,
        insideCave: map.isInCave(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8),
        biome,
        variant: idx % 2,
      }),
  );

  placeEcological(
    3,
    ['cave_interior'],
    null,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`cave-flint-${idx}`, 'flint_deposit', 'Cavern Flint Seam', tx, ty, {
        speciesKey: 'mat:flint_deposit',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 70,
        insideCave: true,
        biome,
        variant: idx % 2,
      }),
  );

  // 1. Fruit-Bearing Trees (forest clearings, dense forest edges, woodland clearings)
  placeEcological(
    10,
    ['forest_clearing', 'woodland_clearing', 'dense_forest'],
    (tx, ty) => !map.isInCave(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8),
    4,
    (tx, ty, idx, biome) =>
      makeObject(`fruit-tree-${idx}`, 'fruit_tree', 'Wild Fruit Tree', tx, ty, {
        speciesKey: 'plant:wild_fruit',
        interactRadius: 30,
        collidable: true,
        footprintTiles: [{ x: tx, y: ty }],
        quantity: 4,
        maxQuantity: 4,
        regrowInterval: 45,
        biome,
        shade: 0.7,
        variant: idx % 3,
      }),
  );

  // 2. Shaded Forest Mushrooms (edible) & Spotted Toadstools (toxic) in dense forest / high moisture
  placeEcological(
    9,
    ['dense_forest', 'woodland_clearing', 'cave_entrance'],
    (tx, ty) => map.getMoisture(tx, ty) >= 0.45,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`mush-${idx}`, 'mushroom_patch', 'Shaded Forest Mushrooms', tx, ty, {
        speciesKey: 'plant:forest_mushroom',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 50,
        biome,
        shade: 0.8,
        variant: idx % 2,
      }),
  );

  placeEcological(
    6,
    ['dense_forest', 'bushland'],
    (tx, ty) => map.getMoisture(tx, ty) >= 0.4,
    4,
    (tx, ty, idx, biome) =>
      makeObject(`toadstool-${idx}`, 'toxic_mushroom', 'Spotted Red Toadstool', tx, ty, {
        speciesKey: 'plant:spotted_toadstool',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 55,
        biome,
        shade: 0.7,
        variant: idx % 2,
      }),
  );

  // 3. Wild Tuber Patches in open grasslands & clearings
  placeEcological(
    9,
    ['open_grassland', 'forest_clearing', 'woodland_clearing'],
    null,
    4,
    (tx, ty, idx, biome) =>
      makeObject(`tuber-${idx}`, 'tuber_patch', 'Wild Tuber Patch', tx, ty, {
        speciesKey: 'plant:deep_tuber',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 55,
        biome,
        variant: idx % 2,
      }),
  );

  // 4. Flint Deposits & Large Rocks in rocky terrain & rocky hills
  placeEcological(
    8,
    ['rocky_terrain', 'rocky_hills', 'cave_entrance'],
    null,
    4,
    (tx, ty, idx, biome) =>
      makeObject(`flint-dep-${idx}`, 'flint_deposit', 'Exposed Flint Seam', tx, ty, {
        speciesKey: 'mat:flint_deposit',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 70,
        biome,
        variant: idx % 2,
      }),
  );

  placeEcological(
    8,
    ['rocky_terrain', 'rocky_hills', 'open_grassland'],
    null,
    4,
    (tx, ty, idx, biome) =>
      makeObject(`large-rock-${idx}`, 'large_rock', 'Flat Anvil Stone', tx, ty, {
        speciesKey: 'mat:large_rock',
        interactRadius: 26,
        collidable: true,
        footprintTiles: [{ x: tx, y: ty }],
        quantity: 1,
        maxQuantity: 1,
        biome,
        variant: idx % 2,
      }),
  );

  // 5. Fallen Logs (contain hidden insects/grubs or dry wood!) & Dry Leaves
  placeEcological(
    9,
    ['dense_forest', 'woodland_clearing', 'bushland'],
    null,
    4,
    (tx, ty, idx, biome) =>
      makeObject(`log-${idx}`, 'fallen_log', 'Mossy Fallen Log', tx, ty, {
        speciesKey: 'mat:fallen_log',
        interactRadius: 26,
        quantity: 2,
        maxQuantity: 2,
        regrowInterval: 65,
        biome,
        hiddenYield: idx % 2 === 0 ? 'grubs' : 'branch',
        variant: idx % 2,
      }),
  );

  placeEcological(
    10,
    ['dense_forest', 'forest_clearing', 'woodland_clearing', 'bushland'],
    null,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`leaves-${idx}`, 'dry_leaves', 'Dry Leaf Drift', tx, ty, {
        speciesKey: 'mat:dry_leaves',
        interactRadius: 24,
        quantity: 2,
        maxQuantity: 2,
        regrowInterval: 50,
        biome,
        variant: idx % 2,
      }),
  );

  // 6. Mud Patches, Reeds & Natural Drinkable Springs along rivers & lakes
  placeEcological(
    9,
    ['muddy_riverbank', 'lake_pond'],
    (tx, ty) => map.getTile(tx, ty) === 'MUD_BANK' || map.getTile(tx, ty) === 'SHORE',
    3,
    (tx, ty, idx, biome) =>
      makeObject(`mud-${idx}`, 'mud_patch', 'Wet Clay Mudbank', tx, ty, {
        speciesKey: 'mat:clay_mud',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 40,
        biome,
        variant: idx % 2,
      }),
  );

  placeEcological(
    12,
    ['muddy_riverbank', 'lake_pond', 'shallow_crossing'],
    (tx, ty) => map.getTile(tx, ty) === 'SHORE' || map.getTile(tx, ty) === 'MUD_BANK',
    2,
    (tx, ty, idx, biome) =>
      makeObject(`reeds-${idx}`, 'reed_clump', 'Riverbank Reeds', tx, ty, {
        speciesKey: 'plant:river_reeds',
        interactRadius: 24,
        quantity: 3,
        maxQuantity: 3,
        regrowInterval: 45,
        biome,
        variant: idx % 2,
      }),
  );

  placeEcological(
    6,
    ['lake_pond', 'muddy_riverbank', 'woodland_clearing'],
    (tx, ty) =>
      map.getTile(tx, ty) === 'SHORE' ||
      map.getTile(tx, ty) === 'MUD_BANK' ||
      (tx >= 83 && tx <= 95 && ty >= 31 && ty <= 42),
    5,
    (tx, ty, idx, biome) =>
      makeObject(`spring-${idx}`, 'spring_pool', 'Clear Freshwater Edge', tx, ty, {
        speciesKey: 'env:fresh_spring',
        interactRadius: 28,
        quantity: 8,
        maxQuantity: 8,
        regrowInterval: 25,
        biome,
      }),
  );

  // 7. Wild Flowers in sunny clearings & open grasslands
  placeEcological(
    14,
    ['open_grassland', 'forest_clearing', 'woodland_clearing'],
    null,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`flower-${idx}`, 'flower_patch', 'Wild Prehistoric Blooms', tx, ty, {
        speciesKey: 'plant:wild_flower',
        interactRadius: 22,
        quantity: 2,
        maxQuantity: 2,
        regrowInterval: 40,
        biome,
        variant: idx % 3,
      }),
  );

  // 8. Scattered Animal Bones in predator hills & bushland
  placeEcological(
    4,
    ['rocky_terrain', 'bushland', 'open_grassland'],
    null,
    6,
    (tx, ty, idx, biome) =>
      makeObject(`bones-eco-${idx}`, 'animal_bones', 'Sun-Bleached Bones', tx, ty, {
        speciesKey: 'mat:bones',
        interactRadius: 24,
        quantity: 1,
        maxQuantity: 1,
        biome,
      }),
  );

  // 9. Canopy Trees, Dead Trees, Tree Roots, Boulders, Ferns & Shrubs across the landscape
  const fixedTrees: Array<[string, number, number, string, number]> = [
    ['tree-1', 4, 10, 'Horizon Amber Oak', 0],
    ['tree-2', 3, 22, 'Western Elder', 1],
    ['tree-3', 32, 9, 'Cliffside Pine', 2],
    ['tree-4', 44, 39, 'South Glade Alder', 0],
    ['tree-5', 58, 36, 'East Ridge Elm', 1],
    ['tree-6', 39, 44, 'South Bank Willow', 3],
  ];
  for (const [id, tx, ty, label, variant] of fixedTrees) {
    objects.push(
      makeObject(id, 'tree', label, tx, ty, {
        interactive: false,
        collidable: true,
        biome: map.getBiome(tx, ty),
        shade: 0.75,
        variant,
      }),
    );
    occupied.add(`${tx},${ty}`);
  }

  placeEcological(
    26,
    ['dense_forest', 'woodland_clearing', 'forest_clearing', 'open_grassland'],
    (tx, ty) => !map.isInCave(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8),
    3,
    (tx, ty, idx, biome) =>
      makeObject(`tree-eco-${idx}`, 'tree', biome === 'dense_forest' ? 'Dense Jungle Canopy' : 'Prehistoric Woodland Tree', tx, ty, {
        interactive: false,
        collidable: true,
        biome,
        shade: 0.8,
        variant: idx % 4,
      }),
  );

  placeEcological(
    7,
    ['bushland', 'rocky_terrain', 'dense_forest'],
    null,
    4,
    (tx, ty, idx, biome) =>
      makeObject(`dead-tree-${idx}`, 'dead_tree', 'Sun-Bleached Dead Tree', tx, ty, {
        speciesKey: 'mat:dead_tree',
        interactRadius: 26,
        collidable: true,
        footprintTiles: [{ x: tx, y: ty }],
        quantity: 2,
        maxQuantity: 2,
        regrowInterval: 80,
        biome,
        variant: idx % 2,
      }),
  );

  placeEcological(
    8,
    ['dense_forest', 'woodland_clearing'],
    null,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`root-eco-${idx}`, 'tree_root', 'Gnarled Tree Roots', tx, ty, {
        interactive: false,
        biome,
        variant: idx % 2,
      }),
  );

  // Decorative Boulders, Giant Ferns, Shrubs, River Rocks & Small Ferns
  const fixedDecor: Array<[string, WorldObjectKind, string, number, number, boolean]> = [
    ['fern-giant-1', 'giant_fern', 'Giant Cliff Fern', 33, 14, false],
    ['fern-giant-2', 'giant_fern', 'Giant Foreground Fern', 34, 29, false],
    ['fern-giant-3', 'giant_fern', 'Giant River Fern', 6, 26, false],
    ['fern-giant-4', 'giant_fern', 'Giant Ridge Fern', 47, 32, false],
    ['boulder-1', 'boulder', 'Clearing Moss Rock', 23, 16, true],
    ['boulder-2', 'boulder', 'Foreground River Boulder', 27, 32, true],
    ['boulder-3', 'boulder', 'Cliffside Outcrop', 36, 13, true],
    ['boulder-4', 'boulder', 'Cave Pillar Stone', 42, 18, true],
    ['boulder-5', 'boulder', 'West Grove Boulder', 14, 15, true],
    ['boulder-6', 'boulder', 'South Meadow Rock', 51, 37, true],
    ['river-rock-1', 'river_rock', 'River Stone', 8, 36, false],
    ['river-rock-2', 'river_rock', 'River Stone', 20, 42, false],
    ['river-rock-3', 'river_rock', 'River Stone', 3, 33, false],
    ['bush-1', 'bush', 'Forest Shrub', 18, 13, false],
    ['bush-2', 'bush', 'Olive Scrub', 29, 13, false],
    ['bush-3', 'bush', 'Creek Shrub', 42, 34, false],
    ['fern-1', 'fern', 'Wild Fern', 15, 29, false],
    ['fern-2', 'fern', 'Cave Moss Fern', 38, 25, false],
    ['fern-3', 'fern', 'Bank Reeds', 22, 36, false],
    ['fern-4', 'fern', 'Meadow Fern', 52, 42, false],
  ];
  for (const [id, kind, label, tx, ty, collidable] of fixedDecor) {
    objects.push(
      makeObject(id, kind, label, tx, ty, {
        interactive: false,
        collidable,
        insideCave: id === 'boulder-4',
        biome: map.getBiome(tx, ty),
      }),
    );
    occupied.add(`${tx},${ty}`);
  }

  placeEcological(
    14,
    ['rocky_terrain', 'rocky_hills', 'cave_entrance'],
    null,
    3,
    (tx, ty, idx, biome) =>
      makeObject(`boulder-eco-${idx}`, 'boulder', 'Weathered Boulder', tx, ty, {
        interactive: false,
        collidable: true,
        biome,
        variant: idx % 2,
      }),
  );

  placeEcological(
    18,
    ['dense_forest', 'forest_clearing', 'muddy_riverbank'],
    null,
    2,
    (tx, ty, idx, biome) =>
      makeObject(`fern-eco-${idx}`, idx % 3 === 0 ? 'giant_fern' : 'fern', 'Prehistoric Fern', tx, ty, {
        interactive: false,
        biome,
      }),
  );

  placeEcological(
    18,
    ['bushland', 'open_grassland', 'forest_clearing'],
    null,
    2,
    (tx, ty, idx, biome) =>
      makeObject(`bush-eco-${idx}`, 'bush', 'Wild Scrub Bush', tx, ty, {
        interactive: false,
        biome,
      }),
  );

  map.recomputeBaseWalkability();
  for (const obj of objects) {
    if (obj.collidable) {
      for (const ft of obj.footprintTiles) {
        map.setTileBlocked(ft.x, ft.y, true);
      }
    }
  }

  return objects;
}
