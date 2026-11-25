import { WorldObject, WorldObjectKind } from '../types';
import { TILE_SIZE, WorldMap } from './WorldMap';

function makeObject(
  id: string,
  kind: WorldObjectKind,
  label: string,
  tileX: number,
  tileY: number,
  options: {
    interactRadius?: number;
    collidable?: boolean;
    footprintTiles?: Array<{ x: number; y: number }>;
    interactive?: boolean;
    quantity?: number;
    maxQuantity?: number;
    insideCave?: boolean;
  } = {},
): WorldObject {
  return {
    id,
    kind,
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
    occupiedBy: null,
    active: true,
    insideCave: options.insideCave ?? false,
  };
}

/**
 * Creates a completely untamed prehistoric valley with ZERO controlled fire,
 * ZERO houses/beds/storage, and ZERO pre-made tools—only wild fruits, wild
 * roots/vegetables, wild nuts/insects, raw flint stones, fallen branches, and natural cave rock.
 */
export function createInitialWorldObjects(map: WorldMap): WorldObject[] {
  const objects: WorldObject[] = [
    // Raw Natural Cave Leaf Resting Hollows (no stitched hides, just dry leaves on cave floor)
    makeObject('shelter-1', 'leaf_shelter', 'Dry Leaf Hollow (North)', 49, 14, {
      interactRadius: 24,
      insideCave: true,
    }),
    makeObject('shelter-2', 'leaf_shelter', 'Dry Leaf Hollow (East)', 51, 21, {
      interactRadius: 24,
      insideCave: true,
    }),

    // Wild Forest Fruit Trees (untamed wild fruits, not farmed)
    makeObject('berry-1', 'berry_bush', 'Wild Fig Tree (West)', 11, 21, {
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 11, y: 21 }],
      quantity: 4,
      maxQuantity: 4,
    }),
    makeObject('berry-2', 'berry_bush', 'Wild Fruit Tree (Grove)', 7, 17, {
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 7, y: 17 }],
      quantity: 4,
      maxQuantity: 4,
    }),
    makeObject('berry-3', 'berry_bush', 'Wild Fruit Tree (Shore)', 16, 27, {
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 16, y: 27 }],
      quantity: 4,
      maxQuantity: 4,
    }),
    makeObject('berry-4', 'berry_bush', 'Wild Berry Thicket (South)', 38, 37, {
      interactRadius: 28,
      collidable: true,
      footprintTiles: [{ x: 38, y: 37 }],
      quantity: 4,
      maxQuantity: 4,
    }),

    // Wild Roots, Tubers & Wild Vegetables (untamed forest greens)
    makeObject('roots-1', 'wild_roots', 'Wild Tubers & Greens', 19, 18, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('roots-2', 'wild_roots', 'Wild Root Patch', 29, 25, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('roots-3', 'wild_roots', 'Riverbank Wild Bulbs', 18, 31, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('roots-4', 'wild_roots', 'Glade Wild Shoots', 43, 30, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),

    // Wild Nuts, Seeds & Bark Insects on Fallen Logs
    makeObject('nuts-1', 'wild_nuts', 'Wild Nuts & Bark Grubs', 22, 13, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('nuts-2', 'wild_nuts', 'Fallen Log Nuts & Insects', 14, 17, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),
    makeObject('nuts-3', 'wild_nuts', 'Mossy Log Foraging', 32, 28, {
      interactRadius: 24,
      quantity: 3,
      maxQuantity: 3,
    }),

    // Raw Unshaped Flint Stones (discovery material for first tools)
    makeObject('stone-1', 'stone', 'Raw Flint Nodule', 27, 21, {
      interactRadius: 22,
    }),
    makeObject('stone-2', 'stone', 'Riverbed Flint Cobble', 24, 29, {
      interactRadius: 22,
    }),
    makeObject('stone-3', 'stone', 'Cave Mouth Chert Stone', 36, 20, {
      interactRadius: 22,
      insideCave: true,
    }),
    makeObject('stone-4', 'stone', 'Cavern Quartz Stone', 43, 17, {
      interactRadius: 22,
      insideCave: true,
    }),
    makeObject('stone-5', 'stone', 'West Clearing Flint', 15, 24, {
      interactRadius: 22,
    }),

    // Fallen Deadwood Branches
    makeObject('branch-1', 'branch', 'Fallen Oak Branch', 31, 22, {
      interactRadius: 22,
    }),
    makeObject('branch-2', 'branch', 'Banyan Deadwood', 21, 14, {
      interactRadius: 22,
    }),
    makeObject('branch-3', 'branch', 'Thicket Stick', 14, 28, {
      interactRadius: 22,
    }),
    makeObject('branch-4', 'branch', 'Cave Driftwood', 41, 22, {
      interactRadius: 22,
      insideCave: true,
    }),

    // Natural Sun-Bleached Bones (predator leftovers)
    makeObject('bones-1', 'animal_bones', 'Old Predator Bones', 34, 17, {
      interactRadius: 24,
    }),
    makeObject('bones-2', 'animal_bones', 'Cave Marrow Bones', 46, 22, {
      interactRadius: 24,
      insideCave: true,
    }),

    // Riverbank Water Spots
    makeObject('water-1', 'water_spot', 'Stepped Mud Bank', 12, 33, {
      interactRadius: 26,
    }),
    makeObject('water-2', 'water_spot', 'Clear River Bend', 26, 40, {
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
    }),

    // Supporting Forest Trees
    makeObject('tree-1', 'tree', 'Horizon Amber Oak', 4, 10, { interactive: false, collidable: true }),
    makeObject('tree-2', 'tree', 'Western Elder', 3, 22, { interactive: false, collidable: true }),
    makeObject('tree-3', 'tree', 'Cliffside Pine', 32, 9, { interactive: false, collidable: true }),
    makeObject('tree-4', 'tree', 'South Glade Alder', 44, 39, { interactive: false, collidable: true }),
    makeObject('tree-5', 'tree', 'East Ridge Elm', 58, 36, { interactive: false, collidable: true }),
    makeObject('tree-6', 'tree', 'South Bank Willow', 39, 44, { interactive: false, collidable: true }),

    // Giant Prehistoric Ferns
    makeObject('fern-giant-1', 'giant_fern', 'Giant Cliff Fern', 33, 14, { interactive: false }),
    makeObject('fern-giant-2', 'giant_fern', 'Giant Foreground Fern', 34, 29, { interactive: false }),
    makeObject('fern-giant-3', 'giant_fern', 'Giant River Fern', 6, 26, { interactive: false }),
    makeObject('fern-giant-4', 'giant_fern', 'Giant Ridge Fern', 47, 32, { interactive: false }),

    // Mossy Boulders
    makeObject('boulder-1', 'boulder', 'Clearing Moss Rock', 23, 16, {
      interactive: false,
      collidable: true,
    }),
    makeObject('boulder-2', 'boulder', 'Foreground River Boulder', 27, 32, {
      interactive: false,
      collidable: true,
    }),
    makeObject('boulder-3', 'boulder', 'Cliffside Outcrop', 36, 13, {
      interactive: false,
      collidable: true,
    }),
    makeObject('boulder-4', 'boulder', 'Cave Pillar Stone', 42, 18, {
      interactive: false,
      collidable: true,
      insideCave: true,
    }),
    makeObject('boulder-5', 'boulder', 'West Grove Boulder', 14, 15, {
      interactive: false,
      collidable: true,
    }),
    makeObject('boulder-6', 'boulder', 'South Meadow Rock', 51, 37, {
      interactive: false,
      collidable: true,
    }),

    // Wet River Boulders
    makeObject('river-rock-1', 'river_rock', 'River Stone', 8, 36, { interactive: false }),
    makeObject('river-rock-2', 'river_rock', 'River Stone', 20, 42, { interactive: false }),
    makeObject('river-rock-3', 'river_rock', 'River Stone', 3, 33, { interactive: false }),

    // Decorative Shrubs & Small Ferns
    makeObject('bush-1', 'bush', 'Forest Shrub', 18, 13, { interactive: false }),
    makeObject('bush-2', 'bush', 'Olive Scrub', 29, 13, { interactive: false }),
    makeObject('bush-3', 'bush', 'Creek Shrub', 42, 34, { interactive: false }),
    makeObject('fern-1', 'fern', 'Wild Fern', 15, 29, { interactive: false }),
    makeObject('fern-2', 'fern', 'Cave Moss Fern', 38, 25, { interactive: false }),
    makeObject('fern-3', 'fern', 'Bank Reeds', 22, 36, { interactive: false }),
    makeObject('fern-4', 'fern', 'Meadow Fern', 52, 42, { interactive: false }),
  ];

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
