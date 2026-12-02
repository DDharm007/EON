import Phaser from 'phaser';
import {
  TILE_SIZE,
  WORLD_HEIGHT_PX,
  WORLD_WIDTH_PX,
  WorldMap,
} from '../../../../src/simulation/world/WorldMap';
import { createPixelCanvas, ellipsePx, linePx, PALETTE, px, rect, seededNoise } from './palette';
import { drawPrimalCaveRune } from './CharacterSpriteGenerator';
import { generateExpandedEnvironmentTextures } from './ExpandedEnvironmentArt';

function registerCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  canvas: HTMLCanvasElement,
  frameWidth?: number,
  frameHeight?: number,
): void {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  const tex = scene.textures.addCanvas(key, canvas);
  if (!tex) return;
  if (frameWidth && frameHeight) {
    const cols = Math.floor(canvas.width / frameWidth);
    const rows = Math.floor(canvas.height / frameHeight);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        tex.add(idx++, 0, c * frameWidth, r * frameHeight, frameWidth, frameHeight);
      }
    }
  }
}

export function generateEnvironmentTextures(scene: Phaser.Scene, map: WorldMap): void {
  generateMasterTerrainTexture(scene, map);
  generateBanyanTreeTexture(scene);
  generateFruitTreeSheet(scene);
  generateGiantFernTexture(scene);
  generateCampfireSheet(scene);
  generateSmokePuffs(scene);
  generateFireHaloTexture(scene);
  generateRiverEffects(scene);
  generateWorldPropTextures(scene);
  generateCarriedItemTextures(scene);
  generateExpandedEnvironmentTextures(scene);
}

/**
 * Paints the entire 1024x768 prehistoric world onto a single 1:1 pixel canvas
 * with golden-amber sky, distant hills, organic dirt/grass transitions, stepped
 * mud riverbanks, and tiered hand-inked rocky cliffs & cavern interior.
 */
function generateMasterTerrainTexture(scene: Phaser.Scene, map: WorldMap): void {
  const { canvas, ctx } = createPixelCanvas(WORLD_WIDTH_PX, WORLD_HEIGHT_PX);

  // 1. Base Horizon Sky & Distant Mountains (top 116px)
  rect(ctx, 0, 0, WORLD_WIDTH_PX, 56, PALETTE.skyAmber);
  rect(ctx, 0, 56, WORLD_WIDTH_PX, 32, PALETTE.skyMid);
  rect(ctx, 0, 88, WORLD_WIDTH_PX, 32, PALETTE.skyLow);

  // Distant sunlit mountain ridge silhouettes
  for (let x = 0; x < WORLD_WIDTH_PX; x++) {
    const farH =
      48 +
      Math.round(Math.sin(x * 0.015) * 18 + Math.cos(x * 0.037) * 9 + Math.sin(x * 0.006) * 14);
    px(ctx, x, farH, PALETTE.hillFar, 1, 116 - farH);

    const nearH =
      74 + Math.round(Math.sin(x * 0.022 + 1.2) * 12 + Math.cos(x * 0.049) * 6);
    px(ctx, x, nearH, PALETTE.hillNear, 1, 118 - nearH);

    // Distant treeline silhouette along valley floor
    const treeH = 98 + Math.round(Math.sin(x * 0.14) * 4 + Math.cos(x * 0.31) * 3);
    px(ctx, x, treeH, PALETTE.treeHorizon, 1, 118 - treeH);
    if (x % 3 === 0) {
      px(ctx, x, treeH - 2, PALETTE.forestDark, 2, 3);
    }
  }

  // 2. Paint organic ground terrain per tile with smooth noisy boundary dithering
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      const tile = map.getTile(tx, ty);
      const wx = tx * TILE_SIZE;
      const wy = ty * TILE_SIZE;

      if (tile === 'HORIZON') continue;

      if (tile === 'GRASS') {
        paintGrassPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'DENSE_FOREST') {
        paintDenseForestPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'GRASSLAND') {
        paintGrasslandPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'BUSHLAND') {
        paintBushlandPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'ROCKY_GROUND') {
        paintRockyGroundPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'ROCKY_HILL') {
        paintRockyHillPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'MUD_BANK') {
        paintMudBankPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'SHALLOW_WATER') {
        paintShallowWaterPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'DIRT_PATH') {
        paintDirtPatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'SHORE') {
        paintShorePatch(ctx, wx, wy, tx, ty);
      } else if (tile === 'WATER') {
        paintWaterBase(ctx, wx, wy, tx, ty);
      } else if (tile === 'CAVE_FLOOR') {
        paintCaveFloor(ctx, wx, wy, tx, ty, false);
      } else if (tile === 'CAVE_SHADOW_FLOOR') {
        paintCaveFloor(ctx, wx, wy, tx, ty, true);
      } else if (tile === 'CAVE_WALL') {
        paintCaveWall(ctx, wx, wy, tx, ty);
      } else if (tile === 'CLIFF_ROOF') {
        paintCliffRoof(ctx, wx, wy, tx, ty);
      }
    }
  }

  // 3. Autotiled biome transitions, organic grass/dirt edge tufts, and stepped muddy riverbanks
  for (let ty = 1; ty < map.height - 1; ty++) {
    for (let tx = 1; tx < map.width - 1; tx++) {
      const tile = map.getTile(tx, ty);
      const wx = tx * TILE_SIZE;
      const wy = ty * TILE_SIZE;

      // Stepped muddy riverbank lip where land drops into WATER
      if (tile === 'WATER') {
        const northTile = map.getTile(tx, ty - 1);
        const westTile = map.getTile(tx - 1, ty);
        if (northTile !== 'WATER' && northTile !== 'SHALLOW_WATER' && northTile !== 'HORIZON') {
          px(ctx, wx, wy - 2, PALETTE.grassMid, 16, 2);
          px(ctx, wx, wy, PALETTE.ink, 16, 1);
          px(ctx, wx, wy + 1, PALETTE.dirtDark, 16, 4);
          px(ctx, wx, wy + 5, PALETTE.dirtDeep, 16, 2);
          px(ctx, wx, wy + 7, PALETTE.bankEdge, 16, 2);
          px(ctx, wx, wy + 9, PALETTE.waterFoam, 10, 1);
          for (let i = 0; i < 4; i++) {
            const pxOff = Math.floor(seededNoise(tx + i, ty, 33) * 13);
            px(ctx, wx + pxOff, wy + 2 + (i % 3), PALETTE.dirtLight, 2, 1);
          }
        }
        if (westTile !== 'WATER' && westTile !== 'SHALLOW_WATER' && westTile !== 'HORIZON') {
          px(ctx, wx, wy, PALETTE.ink, 1, 16);
          px(ctx, wx + 1, wy, PALETTE.dirtDeep, 3, 16);
          px(ctx, wx + 4, wy, PALETTE.waterFoam, 1, 11);
        }
      }

      // Soft feathered grass overhang onto dirt path / mud / rocky ground
      if (tile === 'DIRT_PATH' || tile === 'MUD_BANK' || tile === 'ROCKY_GROUND') {
        const nT = map.getTile(tx, ty - 1);
        const sT = map.getTile(tx, ty + 1);
        const isVegNorth = nT === 'GRASS' || nT === 'DENSE_FOREST' || nT === 'GRASSLAND';
        const isVegSouth = sT === 'GRASS' || sT === 'DENSE_FOREST' || sT === 'GRASSLAND';
        if (isVegNorth) {
          for (let i = 0; i < 16; i += 2) {
            if (seededNoise(tx * 16 + i, ty, 91) > 0.35) {
              px(ctx, wx + i, wy, nT === 'GRASSLAND' ? PALETTE.grasslandMid : PALETTE.grassMid, 2, 2);
              px(ctx, wx + i, wy + 2, PALETTE.grassDark, 1, 1);
            }
          }
        }
        if (isVegSouth) {
          for (let i = 0; i < 16; i += 3) {
            if (seededNoise(tx * 16 + i, ty, 92) > 0.3) {
              px(ctx, wx + i, wy + 14, sT === 'GRASSLAND' ? PALETTE.grasslandMid : PALETTE.grassMid, 2, 2);
            }
          }
        }
      }

      // Feathered dithering between grassland/bushland/dense forest borders
      if (tile === 'GRASSLAND' || tile === 'BUSHLAND') {
        const wT = map.getTile(tx - 1, ty);
        if (wT === 'GRASS' || wT === 'DENSE_FOREST') {
          for (let py = 0; py < 16; py += 2) {
            if (seededNoise(tx, ty * 16 + py, 95) > 0.4) {
              px(ctx, wx, wy + py, PALETTE.forestMid, 2, 2);
            }
          }
        }
      }

      // Lush moss draped over cliff edges
      if (tile === 'CAVE_WALL' && map.getTile(tx, ty - 1) === 'CLIFF_ROOF') {
        for (let i = 0; i < 16; i += 2) {
          if (seededNoise(tx * 16 + i, ty, 55) > 0.25) {
            const drop = 2 + Math.floor(seededNoise(tx + i, ty, 56) * 4);
            px(ctx, wx + i, wy, PALETTE.grassDark, 2, drop);
            px(ctx, wx + i, wy, PALETTE.grassLight, 2, 2);
          }
        }
      }
    }
  }

  registerCanvasTexture(scene, 'world_terrain_bg', canvas);
}

function paintDenseForestPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.forestDark);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 118);
      if (n > 0.72) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.forestMid, 2, 2);
      } else if (n < 0.28) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.forestDeep, 2, 2);
      }
    }
  }
  // Fallen autumn/forest leaves & fern sprouts
  if (seededNoise(tx, ty, 121) > 0.45) {
    const lx = wx + 2 + Math.floor(seededNoise(tx, ty, 122) * 10);
    const ly = wy + 3 + Math.floor(seededNoise(tx, ty, 123) * 9);
    px(ctx, lx, ly, PALETTE.sandDark, 2, 1);
    px(ctx, lx + 2, ly + 1, PALETTE.earthMid, 1, 1);
  }
}

function paintGrasslandPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.grasslandMid);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 125);
      if (n > 0.7) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.grasslandLight, 2, 2);
      } else if (n < 0.25) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.grasslandDark, 2, 2);
      }
    }
  }
  const blades = 2 + Math.floor(seededNoise(tx, ty, 128) * 2);
  for (let i = 0; i < blades; i++) {
    const gx = wx + 2 + Math.floor(seededNoise(tx + i * 3, ty, 129) * 11);
    const gy = wy + 3 + Math.floor(seededNoise(tx, ty + i * 7, 130) * 10);
    px(ctx, gx, gy, PALETTE.grasslandDark, 1, 2);
    px(ctx, gx + 1, gy - 1, PALETTE.grasslandLight, 1, 2);
  }
}

function paintBushlandPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.bushlandMid);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 133);
      if (n > 0.72) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.bushlandLight, 2, 2);
      } else if (n < 0.28) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.bushlandDark, 2, 2);
      }
    }
  }
  if (seededNoise(tx, ty, 136) > 0.52) {
    const sx = wx + 3 + Math.floor(seededNoise(tx, ty, 137) * 9);
    const sy = wy + 4 + Math.floor(seededNoise(tx, ty, 138) * 8);
    px(ctx, sx, sy, PALETTE.oliveMuted, 3, 2);
    px(ctx, sx + 1, sy, PALETTE.grasslandLight, 1, 1);
  }
}

function paintRockyGroundPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.rockyMid);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 141);
      if (n > 0.74) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.rockyLight, 2, 2);
      } else if (n < 0.28) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.rockyDark, 2, 2);
      }
    }
  }
  if (seededNoise(tx, ty, 144) > 0.35) {
    const pxOff = 2 + Math.floor(seededNoise(tx, ty, 145) * 10);
    const pyOff = 3 + Math.floor(seededNoise(tx, ty, 146) * 9);
    px(ctx, wx + pxOff, wy + pyOff, PALETTE.ink, 3, 2);
    px(ctx, wx + pxOff, wy + pyOff, PALETTE.cliffHighlight, 2, 1);
  }
}

function paintRockyHillPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.cliffMid);
  rect(ctx, wx, wy, 16, 4, PALETTE.cliffLight);
  px(ctx, wx + 1, wy, PALETTE.cliffHighlight, 13, 1);
  px(ctx, wx, wy + 4, PALETTE.ink, 16, 1);
  rect(ctx, wx, wy + 5, 16, 7, PALETTE.cliffDark);
  px(ctx, wx, wy + 12, PALETTE.cliffDeep, 16, 3);
  px(ctx, wx, wy + 15, PALETTE.ink, 16, 1);
  if (seededNoise(tx, ty, 148) > 0.5) {
    px(ctx, wx + 4, wy + 6, PALETTE.rockyLight, 4, 2);
  }
}

function paintMudBankPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.mudDark);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 151);
      if (n > 0.68) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.mudMid, 2, 2);
      } else if (n < 0.28) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.mudDeep, 2, 2);
      }
    }
  }
  if (seededNoise(tx, ty, 155) > 0.55) {
    px(ctx, wx + 4, wy + 6, PALETTE.cliffMid, 3, 2);
    px(ctx, wx + 4, wy + 6, PALETTE.cliffHighlight, 2, 1);
  }
}

function paintShallowWaterPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.shallowWater);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 161);
      if (n > 0.72) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.shallowLight, 2, 2);
      } else if (n < 0.25) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.waterMid, 2, 2);
      }
    }
  }
  // Submerged stepping pebbles at crossings
  if (seededNoise(tx, ty, 164) > 0.42) {
    const sx = wx + 3 + Math.floor(seededNoise(tx, ty, 165) * 8);
    const sy = wy + 4 + Math.floor(seededNoise(tx, ty, 166) * 7);
    px(ctx, sx, sy, PALETTE.cliffMid, 4, 3);
    px(ctx, sx, sy, PALETTE.waterFoam, 2, 1);
  }
}

function paintGrassPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.forestMid);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 12);
      if (n > 0.72) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.forestLight, 2, 2);
      } else if (n < 0.26) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.forestDark, 2, 2);
      }
    }
  }
  // Crisp hand-drawn pixel grass tufts
  const tuftCount = 2 + Math.floor(seededNoise(tx, ty, 19) * 3);
  for (let i = 0; i < tuftCount; i++) {
    const gx = wx + 2 + Math.floor(seededNoise(tx + i * 7, ty, 21) * 11);
    const gy = wy + 3 + Math.floor(seededNoise(tx, ty + i * 5, 22) * 10);
    px(ctx, gx, gy, PALETTE.forestDeep, 1, 2);
    px(ctx, gx - 1, gy - 1, PALETTE.mossLight, 1, 2);
    px(ctx, gx + 1, gy - 1, PALETTE.forestLight, 1, 2);
  }
}

function paintDirtPatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.dirtMid);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 44);
      if (n > 0.7) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.dirtLight, 2, 2);
      } else if (n < 0.28) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.dirtDark, 2, 2);
      }
    }
  }
  // Tiny pebbles & grit
  if (seededNoise(tx, ty, 47) > 0.45) {
    const sx = wx + 3 + Math.floor(seededNoise(tx, ty, 48) * 9);
    const sy = wy + 4 + Math.floor(seededNoise(tx, ty, 49) * 8);
    px(ctx, sx, sy, PALETTE.dirtDeep, 3, 2);
    px(ctx, sx, sy, PALETTE.cliffLight, 2, 1);
  }
}

function paintShorePatch(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.dirtDark);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 63);
      if (n > 0.65) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.dirtMid, 2, 2);
      } else if (n < 0.25) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.bankEdge, 2, 2);
      }
    }
  }
  if (seededNoise(tx, ty, 67) > 0.5) {
    px(ctx, wx + 4, wy + 5, PALETTE.cliffMid, 3, 2);
    px(ctx, wx + 4, wy + 5, PALETTE.cliffHighlight, 2, 1);
  }
}

function paintWaterBase(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.waterMid);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 81);
      if (n < 0.3) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.waterDeep, 2, 2);
      } else if (n > 0.82) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.waterLight, 3, 1);
      }
    }
  }
  if (seededNoise(tx, ty, 84) > 0.72) {
    px(ctx, wx + 3, wy + 7, PALETTE.waterFoam, 5, 1);
  }
}

function paintCaveFloor(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
  shaded: boolean,
): void {
  rect(ctx, wx, wy, 16, 16, shaded ? PALETTE.cliffDeep : PALETTE.charcoal);
  for (let py = 0; py < 16; py += 2) {
    for (let pxIdx = 0; pxIdx < 16; pxIdx += 2) {
      const n = seededNoise(wx + pxIdx, wy + py, 111);
      if (!shaded && n > 0.65) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.cliffDark, 2, 2);
      } else if (n < 0.25) {
        px(ctx, wx + pxIdx, wy + py, PALETTE.charcoalDeep, 2, 2);
      }
    }
  }
  if (seededNoise(tx, ty, 117) > 0.6) {
    px(ctx, wx + 5, wy + 9, PALETTE.cliffMid, 2, 1);
  }
}

function paintCaveWall(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.cliffDark);
  // Hand-inked terraced rock slabs
  rect(ctx, wx, wy, 16, 3, PALETTE.cliffLight);
  px(ctx, wx + 1, wy, PALETTE.cliffHighlight, 12, 1);
  px(ctx, wx, wy + 3, PALETTE.ink, 16, 1);

  rect(ctx, wx + 1, wy + 4, 7, 6, PALETTE.cliffMid);
  rect(ctx, wx + 9, wy + 4, 6, 7, PALETTE.cliffMid);
  px(ctx, wx + 8, wy + 4, PALETTE.ink, 1, 9);
  px(ctx, wx, wy + 10, PALETTE.ink, 16, 1);
  rect(ctx, wx + 1, wy + 11, 14, 3, PALETTE.cliffDeep);
  px(ctx, wx, wy + 14, PALETTE.ink, 16, 2);

  if (seededNoise(tx, ty, 131) > 0.65) {
    px(ctx, wx + 3, wy + 6, PALETTE.cliffHighlight, 3, 1);
  }
}

function paintCliffRoof(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tx: number,
  ty: number,
): void {
  rect(ctx, wx, wy, 16, 16, PALETTE.cliffMid);
  // Diagonal striated geological cliff strata like the reference top-right cliffs
  for (let i = 0; i < 16; i += 4) {
    px(ctx, wx + i, wy + (i % 8), PALETTE.cliffDark, 4, 3);
    px(ctx, wx + i, wy + ((i + 3) % 12), PALETTE.cliffLight, 3, 2);
  }
  linePx(ctx, wx, wy + 4, wx + 15, wy + 11, PALETTE.ink);
  linePx(ctx, wx, wy + 12, wx + 15, wy + 15, PALETTE.cliffDeep);
  if (seededNoise(tx, ty, 145) > 0.52) {
    px(ctx, wx + 4, wy + 2, PALETTE.forestMid, 5, 3);
    px(ctx, wx + 5, wy + 2, PALETTE.forestLight, 3, 1);
  }
}

/**
 * Great Ancient Banyan Tree (156x126 px) with spreading gnarled roots,
 * deeply furrowed bark, broad leaf canopy, and hanging aerial vines.
 */
function generateBanyanTreeTexture(scene: Phaser.Scene): void {
  const w = 156;
  const h = 126;
  const { canvas, ctx } = createPixelCanvas(w, h);
  const cx = 78;

  // Ground contact shadow
  ellipsePx(ctx, cx, 114, 52, 9, 'rgba(20, 16, 12, 0.45)');

  // Spreading gnarled roots with thick ink outlines
  const roots = [
    [cx - 34, 116, cx - 12, 82],
    [cx - 20, 118, cx - 8, 84],
    [cx - 4, 117, cx - 2, 82],
    [cx + 12, 118, cx + 6, 84],
    [cx + 32, 115, cx + 12, 82],
  ];
  for (const [rx0, ry0, rx1, ry1] of roots) {
    for (let t = 0; t <= 16; t++) {
      const f = t / 16;
      const x = Math.round(rx0 + (rx1 - rx0) * f);
      const y = Math.round(ry0 + (ry1 - ry0) * f);
      const thick = 3 + Math.round(f * 3);
      rect(ctx, x - thick - 1, y - 1, thick * 2 + 2, 4, PALETTE.ink);
      rect(ctx, x - thick, y, thick * 2, 2, PALETTE.earthDark);
      px(ctx, x - thick + 1, y, PALETTE.earthMid, thick, 2);
    }
  }

  // Massive furrowed trunk & main spreading boughs
  rect(ctx, cx - 15, 44, 30, 52, PALETTE.ink);
  rect(ctx, cx - 13, 45, 26, 50, PALETTE.earthDeep);
  rect(ctx, cx - 10, 46, 16, 48, PALETTE.earthDark);
  rect(ctx, cx - 6, 48, 7, 45, PALETTE.earthMid);
  // Bark striations
  for (let y = 50; y < 94; y += 5) {
    px(ctx, cx - 8, y, PALETTE.ink, 1, 3);
    px(ctx, cx + 2, y + 2, PALETTE.ink, 1, 4);
    px(ctx, cx - 4, y + 1, PALETTE.earthLight, 2, 2);
  }

  // Wide spreading primary branches
  const boughs = [
    [cx - 8, 52, 26, 26, 6],
    [cx - 4, 48, 52, 20, 5],
    [cx + 6, 50, 128, 26, 6],
    [cx + 2, 46, 102, 20, 5],
  ];
  for (const [bx0, by0, bx1, by1, wB] of boughs) {
    for (let s = 0; s <= 24; s++) {
      const f = s / 24;
      const x = Math.round(bx0 + (bx1 - bx0) * f);
      const y = Math.round(by0 + (by1 - by0) * f);
      const r = Math.max(2, Math.round(wB * (1 - f * 0.5)));
      rect(ctx, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2, PALETTE.ink);
      rect(ctx, x - r, y - r, r * 2, r * 2, PALETTE.earthDark);
      px(ctx, x - r, y - r, PALETTE.earthMid, r, r);
    }
  }

  // Long hanging aerial vines from branches (iconic reference silhouette!)
  const vines = [
    [22, 34, 88],
    [32, 36, 94],
    [43, 38, 86],
    [54, 42, 92],
    [101, 40, 90],
    [112, 36, 95],
    [122, 34, 86],
    [134, 34, 82],
  ];
  for (const [vx, vy0, vy1] of vines) {
    px(ctx, vx - 1, vy0, PALETTE.ink, 3, vy1 - vy0);
    px(ctx, vx, vy0, PALETTE.earthMid, 1, vy1 - vy0);
    for (let ly = vy0 + 6; ly < vy1; ly += 9) {
      px(ctx, vx - 1, ly, PALETTE.forestLight, 2, 2);
    }
  }

  // Lush layered ink-outlined foliage canopy clusters
  const puffs = [
    [78, 22, 54, 18],
    [38, 26, 30, 16],
    [118, 26, 30, 16],
    [22, 30, 18, 12],
    [134, 30, 18, 12],
    [58, 16, 28, 14],
    [98, 16, 28, 14],
  ];
  for (const [pxC, pyC, rx, ry] of puffs) {
    ellipsePx(ctx, pxC, pyC, rx + 1, ry + 1, PALETTE.ink);
  }
  for (const [pxC, pyC, rx, ry] of puffs) {
    ellipsePx(ctx, pxC, pyC, rx, ry, PALETTE.forestDeep);
    ellipsePx(ctx, pxC, pyC - 2, rx - 3, ry - 3, PALETTE.forestDark);
    ellipsePx(ctx, pxC - 2, pyC - 4, rx - 8, ry - 5, PALETTE.forestMid);
    ellipsePx(ctx, pxC - 3, pyC - 6, Math.max(4, rx - 15), Math.max(3, ry - 8), PALETTE.forestLight);
  }
  // Sunlit olive leaf highlights
  for (let i = 0; i < 42; i++) {
    const lx = 20 + Math.floor(seededNoise(i, 4, 71) * 116);
    const ly = 8 + Math.floor(seededNoise(i, 9, 72) * 22);
    px(ctx, lx, ly, PALETTE.mossLight, 2, 2);
  }

  registerCanvasTexture(scene, 'obj_banyan_tree', canvas);
}

/**
 * Wild Prehistoric Fruit Tree (72x76 px, 2 frames: fruiting & harvested)
 */
function generateFruitTreeSheet(scene: Phaser.Scene): void {
  const fw = 72;
  const fh = 76;
  const { canvas, ctx } = createPixelCanvas(fw * 2, fh);

  for (let f = 0; f < 2; f++) {
    const ox = f * fw;
    // Shadow
    ellipsePx(ctx, ox + 36, 65, 22, 6, 'rgba(20, 16, 12, 0.45)');

    // Gnarled trunk & forks
    rect(ctx, ox + 31, 38, 10, 28, PALETTE.ink);
    rect(ctx, ox + 32, 39, 8, 26, PALETTE.earthDeep);
    rect(ctx, ox + 33, 39, 4, 25, PALETTE.earthMid);
    linePx(ctx, ox + 34, 42, ox + 22, 28, PALETTE.ink);
    linePx(ctx, ox + 35, 42, ox + 23, 28, PALETTE.earthMid);
    linePx(ctx, ox + 37, 42, ox + 49, 28, PALETTE.ink);
    linePx(ctx, ox + 36, 42, ox + 48, 28, PALETTE.earthDark);

    // Dense ink-outlined foliage blobs
    const blobs = [
      [36, 26, 24, 18],
      [22, 32, 14, 13],
      [50, 32, 14, 13],
      [36, 16, 18, 12],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      ellipsePx(ctx, ox + bx, by, rx + 1, ry + 1, PALETTE.ink);
    }
    for (const [bx, by, rx, ry] of blobs) {
      ellipsePx(ctx, ox + bx, by, rx, ry, PALETTE.forestDeep);
      ellipsePx(ctx, ox + bx, by - 2, rx - 3, ry - 3, PALETTE.forestDark);
      ellipsePx(ctx, ox + bx - 2, by - 3, rx - 7, ry - 5, PALETTE.forestMid);
      ellipsePx(ctx, ox + bx - 3, by - 5, Math.max(3, rx - 11), Math.max(2, ry - 8), PALETTE.forestLight);
    }

    // Wild orange-coral prehistoric fruits (frame 0 = full, frame 1 = depleted)
    if (f === 0) {
      const fruits = [
        [20, 26], [28, 18], [39, 14], [49, 22],
        [16, 35], [27, 30], [42, 28], [53, 33],
        [33, 37], [46, 38],
      ];
      for (const [fx, fy] of fruits) {
        rect(ctx, ox + fx - 1, fy - 1, 5, 5, PALETTE.ink);
        rect(ctx, ox + fx, fy, 3, 3, PALETTE.berryMid);
        px(ctx, ox + fx, fy, PALETTE.berryBright, 2, 1);
        px(ctx, ox + fx + 2, fy + 2, PALETTE.berryDark, 1, 1);
      }
      // Fallen fruit on the grass beneath tree
      const fallen = [[22, 65], [27, 68], [45, 67]];
      for (const [fx, fy] of fallen) {
        rect(ctx, ox + fx, fy, 4, 4, PALETTE.ink);
        rect(ctx, ox + fx + 1, fy + 1, 2, 2, PALETTE.berryMid);
        px(ctx, ox + fx + 1, fy + 1, PALETTE.berryBright, 1, 1);
      }
    }
  }

  registerCanvasTexture(scene, 'obj_berry_bush', canvas, fw, fh);
}

/**
 * Giant serrated prehistoric fern (44x34 px) matching reference cliffside & foreground ferns
 */
function generateGiantFernTexture(scene: Phaser.Scene): void {
  const { canvas, ctx } = createPixelCanvas(44, 34);
  ellipsePx(ctx, 22, 28, 16, 4, 'rgba(20, 16, 12, 0.45)');

  const fronds = [
    { angle: -2.4, len: 19 },
    { angle: -1.9, len: 21 },
    { angle: -1.55, len: 20 },
    { angle: -1.15, len: 21 },
    { angle: -0.65, len: 18 },
    { angle: -2.85, len: 15 },
    { angle: -0.25, len: 15 },
  ];

  for (const fr of fronds) {
    const sx = 22;
    const sy = 27;
    for (let s = 2; s <= fr.len; s++) {
      const x = Math.round(sx + Math.cos(fr.angle) * s);
      const y = Math.round(sy + Math.sin(fr.angle) * s * 0.72 + (s * s) * 0.018);
      const width = Math.max(1, Math.round(3.5 - (s / fr.len) * 2.5));
      px(ctx, x - width - 1, y - 1, PALETTE.ink, width * 2 + 2, 3);
      px(ctx, x - width, y, PALETTE.forestDark, width * 2, 2);
      px(ctx, x, y, PALETTE.mossLight, 1, 1);
    }
  }
  registerCanvasTexture(scene, 'obj_giant_fern', canvas);
}

function generateCampfireSheet(scene: Phaser.Scene): void {
  // 4 frames of 40x38 (160x38)
  const fw = 40;
  const fh = 38;
  const { canvas, ctx } = createPixelCanvas(fw * 4, fh);

  for (let f = 0; f < 4; f++) {
    const ox = f * fw;
    ellipsePx(ctx, ox + 20, 29, 14, 6, 'rgba(20, 16, 12, 0.55)');

    // Chunky ink-outlined stone fire ring
    const stones = [
      [8, 25], [13, 28], [20, 30], [27, 28], [32, 25],
      [10, 20], [30, 20], [18, 18],
    ];
    for (const [sx, sy] of stones) {
      rect(ctx, ox + sx - 3, sy - 2, 6, 5, PALETTE.ink);
      rect(ctx, ox + sx - 2, sy - 1, 4, 3, PALETTE.cliffLight);
      px(ctx, ox + sx - 2, sy - 1, PALETTE.cliffHighlight, 3, 1);
    }

    // Charred firewood logs
    linePx(ctx, ox + 12, 25, ox + 27, 20, PALETTE.ink);
    linePx(ctx, ox + 12, 24, ox + 27, 19, PALETTE.earthMid);
    linePx(ctx, ox + 13, 20, ox + 27, 25, PALETTE.ink);
    linePx(ctx, ox + 14, 20, ox + 26, 24, PALETTE.earthDark);

    // Glowing coal bed
    ellipsePx(ctx, ox + 20, 23, 6, 3, PALETTE.emberRed);
    px(ctx, ox + 17, 22, PALETTE.fireOrange, 6, 2);

    // Tall blazing animated flames
    const flicker = f % 2 === 0 ? 0 : 2;
    const sway = f === 1 ? -1 : f === 3 ? 1 : 0;
    px(ctx, ox + 17 + sway, 9 - flicker, PALETTE.ink, 6, 14);
    px(ctx, ox + 14, 15, PALETTE.emberRed, 12, 8);
    px(ctx, ox + 16 + sway, 10 - flicker, PALETTE.emberRed, 8, 10);
    px(ctx, ox + 17 + sway, 12 - flicker, PALETTE.fireOrange, 6, 10);
    px(ctx, ox + 18 + sway, 15, PALETTE.fireGold, 4, 7);
    px(ctx, ox + 19 + sway, 18, PALETTE.fireBright, 2, 4);
    px(ctx, ox + 18 + (f - 1) * 2, 5 - (f % 3), PALETTE.fireBright, 2, 2);
  }

  registerCanvasTexture(scene, 'obj_campfire', canvas, fw, fh);
}

function generateSmokePuffs(scene: Phaser.Scene): void {
  const { canvas, ctx } = createPixelCanvas(48, 16);
  for (let f = 0; f < 3; f++) {
    const ox = f * 16;
    ellipsePx(ctx, ox + 8, 8, 5 + (f % 2), 4, PALETTE.smokeDark);
    ellipsePx(ctx, ox + 7, 7, 4, 3, PALETTE.smokeMid);
    px(ctx, ox + 5, 5, PALETTE.smokeLight, 4, 2);
  }
  registerCanvasTexture(scene, 'fx_smoke_puff', canvas, 16, 16);
}

function generateFireHaloTexture(scene: Phaser.Scene): void {
  const size = 180;
  const { canvas, ctx } = createPixelCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      const checker = (x + y) % 2 === 0;
      const bayer = ((x % 2) + (y % 2) * 2) === 0;
      if (dist < 32) {
        ctx.fillStyle = 'rgba(249, 225, 123, 0.22)';
        ctx.fillRect(x, y, 1, 1);
      } else if (dist < 56 && checker) {
        ctx.fillStyle = 'rgba(242, 162, 53, 0.17)';
        ctx.fillRect(x, y, 1, 1);
      } else if (dist < 84 && bayer) {
        ctx.fillStyle = 'rgba(217, 88, 27, 0.11)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  registerCanvasTexture(scene, 'fx_fire_halo', canvas);
}

function generateRiverEffects(scene: Phaser.Scene): void {
  // Animated river ripple (24x8 x 3 frames)
  {
    const { canvas, ctx } = createPixelCanvas(72, 8);
    for (let f = 0; f < 3; f++) {
      const ox = f * 24;
      const shift = f * 3;
      px(ctx, ox + 2 + shift, 3, PALETTE.waterLight, 9, 1);
      px(ctx, ox + 4 + shift, 4, PALETTE.waterFoam, 5, 1);
      px(ctx, ox + 12 - shift, 6, PALETTE.waterFoam, 4, 1);
    }
    registerCanvasTexture(scene, 'fx_river_ripple', canvas, 24, 8);
  }

  // Wet river boulder (22x14)
  {
    const { canvas, ctx } = createPixelCanvas(22, 14);
    ellipsePx(ctx, 11, 11, 9, 3, PALETTE.waterFoam);
    ellipsePx(ctx, 11, 7, 7, 5, PALETTE.ink);
    ellipsePx(ctx, 11, 7, 6, 4, PALETTE.cliffDark);
    ellipsePx(ctx, 10, 6, 4, 2, PALETTE.cliffMid);
    px(ctx, 8, 5, PALETTE.cliffHighlight, 3, 1);
    registerCanvasTexture(scene, 'obj_river_rock', canvas);
  }
}

function generateWorldPropTextures(scene: Phaser.Scene): void {
  // Sleeping Area (38x26): ferns + stitched hide
  {
    const { canvas, ctx } = createPixelCanvas(38, 26);
    ellipsePx(ctx, 19, 14, 16, 10, PALETTE.ink);
    ellipsePx(ctx, 19, 13, 15, 9, PALETTE.forestDark);
    ellipsePx(ctx, 19, 13, 13, 8, PALETTE.oliveMuted);
    rect(ctx, 8, 7, 22, 12, PALETTE.ink);
    rect(ctx, 9, 8, 20, 10, PALETTE.earthMid);
    rect(ctx, 10, 8, 18, 4, PALETTE.sandMid);
    rect(ctx, 10, 9, 6, 6, PALETTE.sandLight);
    px(ctx, 16, 10, PALETTE.beigeMid, 1, 6);
    px(ctx, 18, 11, PALETTE.earthDeep, 9, 1);
    px(ctx, 18, 15, PALETTE.earthDeep, 9, 1);
    registerCanvasTexture(scene, 'obj_sleep', canvas);
  }

  // Primitive Storage Slab (40x28)
  {
    const { canvas, ctx } = createPixelCanvas(40, 28);
    ellipsePx(ctx, 20, 19, 16, 7, 'rgba(20, 16, 12, 0.48)');
    rect(ctx, 5, 10, 30, 12, PALETTE.ink);
    rect(ctx, 6, 11, 28, 10, PALETTE.cliffMid);
    rect(ctx, 7, 11, 26, 4, PALETTE.cliffLight);
    // Woven basket + berries + stones
    rect(ctx, 9, 6, 10, 8, PALETTE.ink);
    rect(ctx, 10, 7, 8, 6, PALETTE.sandDark);
    px(ctx, 11, 6, PALETTE.berryBright, 3, 2);
    px(ctx, 14, 7, PALETTE.berryMid, 3, 2);
    rect(ctx, 22, 7, 8, 5, PALETTE.ink);
    rect(ctx, 23, 8, 6, 3, PALETTE.earthMid);
    px(ctx, 24, 9, PALETTE.cliffHighlight, 3, 2);
    registerCanvasTexture(scene, 'obj_storage', canvas);
  }

  // Food Pile (22x16)
  {
    const { canvas, ctx } = createPixelCanvas(22, 16);
    ellipsePx(ctx, 11, 11, 9, 4, PALETTE.ink);
    ellipsePx(ctx, 11, 10, 8, 3, PALETTE.sandDark);
    px(ctx, 7, 8, PALETTE.berryMid, 3, 2);
    px(ctx, 11, 7, PALETTE.berryBright, 3, 2);
    px(ctx, 9, 9, PALETTE.sandLight, 3, 2);
    px(ctx, 13, 9, PALETTE.berryDark, 3, 2);
    registerCanvasTexture(scene, 'obj_food_pile', canvas);
  }

  // Stone Hand-Axe & Tools (22x16)
  {
    const { canvas, ctx } = createPixelCanvas(22, 16);
    ellipsePx(ctx, 11, 11, 8, 3, 'rgba(20, 16, 12, 0.45)');
    linePx(ctx, 4, 12, 14, 6, PALETTE.ink);
    linePx(ctx, 4, 11, 14, 5, PALETTE.earthMid);
    rect(ctx, 12, 3, 6, 5, PALETTE.ink);
    rect(ctx, 13, 4, 4, 3, PALETTE.cliffLight);
    px(ctx, 14, 4, PALETTE.cliffHighlight, 2, 1);
    rect(ctx, 6, 10, 5, 3, PALETTE.ink);
    px(ctx, 7, 11, PALETTE.boneLight, 3, 1);
    registerCanvasTexture(scene, 'obj_tools', canvas);
  }

  // Bleached Animal Bones (32x16) — prominent white bones like reference!
  {
    const { canvas, ctx } = createPixelCanvas(32, 16);
    ellipsePx(ctx, 16, 11, 12, 4, 'rgba(20, 16, 12, 0.45)');
    // Long femur bone with ink outline
    linePx(ctx, 4, 9, 20, 6, PALETTE.ink);
    linePx(ctx, 4, 10, 20, 7, PALETTE.ink);
    linePx(ctx, 5, 9, 19, 6, PALETTE.boneLight);
    px(ctx, 3, 8, PALETTE.ink, 3, 4);
    px(ctx, 4, 9, PALETTE.boneLight, 2, 2);
    px(ctx, 19, 5, PALETTE.ink, 3, 4);
    px(ctx, 19, 6, PALETTE.boneLight, 2, 2);
    // Second bone & rib fragment
    linePx(ctx, 14, 12, 27, 9, PALETTE.ink);
    linePx(ctx, 14, 11, 27, 8, PALETTE.beigeMid);
    px(ctx, 26, 7, PALETTE.boneLight, 2, 3);
    registerCanvasTexture(scene, 'obj_bones', canvas);
  }

  // Cave Painting (36x24) with authentic Primal Tongue ochre cave runes
  {
    const { canvas, ctx } = createPixelCanvas(36, 24);
    rect(ctx, 2, 2, 32, 18, PALETTE.ink);
    rect(ctx, 3, 3, 30, 16, PALETTE.cliffMid);
    drawPrimalCaveRune(ctx, 4, 4, 0.85, 'A');
    drawPrimalCaveRune(ctx, 13, 4, 0.85, 'F');
    drawPrimalCaveRune(ctx, 22, 4, 0.85, 'J');
    registerCanvasTexture(scene, 'obj_painting', canvas);
  }

  // Pickable Stone (16x16)
  {
    const { canvas, ctx } = createPixelCanvas(16, 16);
    ellipsePx(ctx, 8, 11, 5, 3, 'rgba(20, 16, 12, 0.45)');
    rect(ctx, 4, 6, 8, 6, PALETTE.ink);
    rect(ctx, 5, 7, 6, 4, PALETTE.cliffMid);
    px(ctx, 6, 7, PALETTE.cliffHighlight, 3, 2);
    registerCanvasTexture(scene, 'obj_stone', canvas);
  }

  // Pickable Branch (20x14)
  {
    const { canvas, ctx } = createPixelCanvas(20, 14);
    linePx(ctx, 3, 10, 16, 5, PALETTE.ink);
    linePx(ctx, 3, 9, 16, 4, PALETTE.earthMid);
    linePx(ctx, 4, 9, 15, 5, PALETTE.earthLight);
    linePx(ctx, 10, 7, 13, 3, PALETTE.earthMid);
    registerCanvasTexture(scene, 'obj_branch', canvas);
  }

  // Prehistoric Edge Tree (46x58)
  {
    const { canvas, ctx } = createPixelCanvas(46, 58);
    ellipsePx(ctx, 23, 51, 15, 4, 'rgba(20, 16, 12, 0.45)');
    rect(ctx, 19, 31, 8, 20, PALETTE.ink);
    rect(ctx, 20, 32, 6, 18, PALETTE.earthDeep);
    rect(ctx, 21, 32, 3, 17, PALETTE.earthMid);
    ellipsePx(ctx, 23, 20, 19, 14, PALETTE.ink);
    ellipsePx(ctx, 23, 20, 18, 13, PALETTE.forestDeep);
    ellipsePx(ctx, 21, 18, 14, 10, PALETTE.forestDark);
    ellipsePx(ctx, 24, 17, 11, 8, PALETTE.forestMid);
    ellipsePx(ctx, 19, 14, 7, 5, PALETTE.forestLight);
    px(ctx, 26, 14, PALETTE.mossLight, 3, 2);
    registerCanvasTexture(scene, 'obj_tree', canvas);
  }

  // Mossy Weathered Boulder (38x26)
  {
    const { canvas, ctx } = createPixelCanvas(38, 26);
    ellipsePx(ctx, 19, 20, 15, 5, 'rgba(20, 16, 12, 0.48)');
    ellipsePx(ctx, 19, 13, 15, 10, PALETTE.ink);
    ellipsePx(ctx, 19, 13, 14, 9, PALETTE.cliffDark);
    ellipsePx(ctx, 18, 11, 11, 7, PALETTE.cliffMid);
    ellipsePx(ctx, 15, 9, 7, 4, PALETTE.cliffLight);
    px(ctx, 12, 7, PALETTE.cliffHighlight, 6, 2);
    // Draped moss patches
    ellipsePx(ctx, 24, 9, 5, 3, PALETTE.forestDark);
    px(ctx, 22, 8, PALETTE.forestLight, 4, 2);
    px(ctx, 23, 8, PALETTE.mossLight, 2, 1);
    registerCanvasTexture(scene, 'obj_boulder', canvas);
  }

  // Wild Shrub (24x20)
  {
    const { canvas, ctx } = createPixelCanvas(24, 20);
    ellipsePx(ctx, 12, 15, 8, 3, 'rgba(20, 16, 12, 0.45)');
    ellipsePx(ctx, 12, 11, 8, 6, PALETTE.ink);
    ellipsePx(ctx, 12, 11, 7, 5, PALETTE.forestDeep);
    ellipsePx(ctx, 11, 10, 5, 3, PALETTE.oliveMuted);
    px(ctx, 9, 8, PALETTE.mossLight, 3, 2);
    registerCanvasTexture(scene, 'obj_bush', canvas);
  }

  // Small Fern / Reeds (18x16)
  {
    const { canvas, ctx } = createPixelCanvas(18, 16);
    linePx(ctx, 9, 14, 4, 6, PALETTE.ink);
    linePx(ctx, 9, 13, 4, 5, PALETTE.forestMid);
    linePx(ctx, 9, 14, 9, 4, PALETTE.forestLight);
    linePx(ctx, 9, 14, 14, 6, PALETTE.forestMid);
    px(ctx, 8, 4, PALETTE.mossLight, 2, 2);
    registerCanvasTexture(scene, 'obj_fern', canvas);
  }

  // Animal Footprints (12x12)
  {
    const { canvas, ctx } = createPixelCanvas(12, 12);
    px(ctx, 4, 6, PALETTE.dirtDeep, 3, 3);
    px(ctx, 3, 4, PALETTE.dirtDeep, 1, 2);
    px(ctx, 5, 3, PALETTE.dirtDeep, 1, 2);
    px(ctx, 7, 4, PALETTE.dirtDeep, 1, 2);
    registerCanvasTexture(scene, 'obj_footprint', canvas);
  }

  // Raw Dry Leaf Shelter Hollow (38x26, no stitched hides)
  {
    const { canvas, ctx } = createPixelCanvas(38, 26);
    ellipsePx(ctx, 19, 14, 16, 10, PALETTE.ink);
    ellipsePx(ctx, 19, 13, 15, 9, PALETTE.earthDeep);
    ellipsePx(ctx, 19, 13, 13, 8, PALETTE.forestDark);
    const leaves = [[10, 10], [16, 8], [23, 10], [12, 16], [20, 15], [26, 14]];
    for (const [lx, ly] of leaves) {
      px(ctx, lx, ly, PALETTE.oliveMuted, 4, 2);
      px(ctx, lx + 1, ly + 1, PALETTE.sandDark, 3, 1);
    }
    registerCanvasTexture(scene, 'obj_leaf_shelter', canvas);
  }

  // Wild Roots & Vegetables Patch (26x20, 2 frames: lush greens & tubers / dug)
  {
    const { canvas, ctx } = createPixelCanvas(52, 20);
    for (let f = 0; f < 2; f++) {
      const ox = f * 26;
      ellipsePx(ctx, ox + 13, 14, 10, 4, PALETTE.dirtDeep);
      ellipsePx(ctx, ox + 13, 13, 8, 3, PALETTE.dirtDark);
      if (f === 0) {
        // Leafy wild shoots & protruding orange-beige edible roots
        linePx(ctx, ox + 9, 12, ox + 6, 4, PALETTE.ink);
        linePx(ctx, ox + 9, 11, ox + 6, 4, PALETTE.forestLight);
        linePx(ctx, ox + 13, 12, ox + 13, 3, PALETTE.mossLight);
        linePx(ctx, ox + 17, 12, ox + 20, 5, PALETTE.forestLight);
        rect(ctx, ox + 8, 12, 5, 4, PALETTE.ink);
        rect(ctx, ox + 9, 13, 3, 2, PALETTE.sandLight);
        rect(ctx, ox + 15, 11, 5, 4, PALETTE.ink);
        rect(ctx, ox + 16, 12, 3, 2, PALETTE.berryBright);
      }
    }
    registerCanvasTexture(scene, 'obj_wild_roots', canvas, 26, 20);
  }

  // Wild Nuts & Bark Insects on Fallen Log (28x20, 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(56, 20);
    for (let f = 0; f < 2; f++) {
      const ox = f * 28;
      ellipsePx(ctx, ox + 14, 14, 11, 4, 'rgba(20, 16, 12, 0.45)');
      rect(ctx, ox + 4, 8, 20, 7, PALETTE.ink);
      rect(ctx, ox + 5, 9, 18, 5, PALETTE.earthDeep);
      px(ctx, ox + 6, 9, PALETTE.earthMid, 16, 2);
      px(ctx, ox + 8, 8, PALETTE.forestMid, 5, 2);
      if (f === 0) {
        px(ctx, ox + 14, 8, PALETTE.sandMid, 3, 2);
        px(ctx, ox + 19, 9, PALETTE.sandHighlight, 2, 2);
        px(ctx, ox + 10, 11, PALETTE.fireGold, 2, 1); // forest grub
      }
    }
    registerCanvasTexture(scene, 'obj_wild_nuts', canvas, 28, 20);
  }

  // Scavenged Meat Carcass (24x16)
  {
    const { canvas, ctx } = createPixelCanvas(24, 16);
    ellipsePx(ctx, 12, 11, 9, 4, 'rgba(20, 16, 12, 0.45)');
    ellipsePx(ctx, 12, 9, 8, 5, PALETTE.ink);
    ellipsePx(ctx, 12, 9, 7, 4, PALETTE.berryDark);
    px(ctx, 9, 7, PALETTE.berryMid, 5, 3);
    px(ctx, 14, 8, PALETTE.boneLight, 3, 2);
    registerCanvasTexture(scene, 'obj_meat_carcass', canvas);
  }

  // Toxic Wild Shrub (26x22, 2 frames: spotted tempting berries / plucked)
  {
    const { canvas, ctx } = createPixelCanvas(52, 22);
    for (let f = 0; f < 2; f++) {
      const ox = f * 26;
      ellipsePx(ctx, ox + 13, 17, 9, 4, 'rgba(20, 16, 12, 0.4)');
      ellipsePx(ctx, ox + 13, 12, 9, 7, PALETTE.ink);
      ellipsePx(ctx, ox + 13, 12, 8, 6, PALETTE.forestDark);
      ellipsePx(ctx, ox + 12, 10, 6, 4, PALETTE.forestMid);
      if (f === 0) {
        px(ctx, ox + 8, 9, '#6e325e', 3, 3);
        px(ctx, ox + 9, 9, '#b967a6', 1, 1);
        px(ctx, ox + 15, 11, '#6e325e', 3, 3);
        px(ctx, ox + 16, 11, '#b967a6', 1, 1);
        px(ctx, ox + 12, 7, '#6e325e', 2, 2);
      }
    }
    registerCanvasTexture(scene, 'obj_toxic_plant', canvas, 26, 22);
  }

  generateWildlifeSheets(scene);
}

function generateWildlifeSheets(scene: Phaser.Scene): void {
  const specs: Array<{
    key: string;
    body: string;
    belly: string;
    accent: string;
    isPredator: boolean;
    hasAntlers?: boolean;
    hasTusks?: boolean;
    spots?: boolean;
  }> = [
    { key: 'wild_boar', body: '#4a3222', belly: '#362216', accent: '#e3d8c1', isPredator: false, hasTusks: true },
    { key: 'wild_deer', body: '#a87846', belly: '#d9be94', accent: '#52341c', isPredator: false, hasAntlers: true },
    { key: 'wild_cat', body: '#c4833b', belly: '#e3b574', accent: '#362112', isPredator: true, spots: true },
    { key: 'wild_hyena', body: '#6e5c48', belly: '#4a3d2f', accent: '#241c15', isPredator: true, spots: true },
  ];

  const fw = 36;
  const fh = 28;
  const dirs = ['down', 'up', 'left', 'right'] as const;

  for (const sp of specs) {
    const { canvas, ctx } = createPixelCanvas(fw * 2, fh * 4);
    for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
      const dir = dirs[dIdx];
      for (let f = 0; f < 2; f++) {
        const ox = f * fw;
        const oy = dIdx * fh;
        const step = f === 1 ? 2 : -1;
        ellipsePx(ctx, ox + 18, oy + 23, 11, 4, 'rgba(20, 16, 12, 0.45)');

        if (dir === 'left' || dir === 'right') {
          const flip = dir === 'right' ? 1 : -1;
          const headX = ox + 18 + flip * 9;
          // 4 legs
          rect(ctx, ox + 11 + step, oy + 17, 3, 6, PALETTE.ink);
          rect(ctx, ox + 12 + step, oy + 18, 2, 5, sp.belly);
          rect(ctx, ox + 22 - step, oy + 17, 3, 6, PALETTE.ink);
          rect(ctx, ox + 23 - step, oy + 18, 2, 5, sp.body);
          // Torso
          ellipsePx(ctx, ox + 18, oy + 14, 10, 6, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 14, 9, 5, sp.body);
          px(ctx, ox + 13, oy + 16, sp.belly, 10, 2);
          if (sp.spots) {
            px(ctx, ox + 14, oy + 12, sp.accent, 2, 2);
            px(ctx, ox + 19, oy + 13, sp.accent, 2, 2);
          }
          // Head
          ellipsePx(ctx, headX, oy + 11, 5, 4, PALETTE.ink);
          ellipsePx(ctx, headX, oy + 11, 4, 3, sp.body);
          px(ctx, headX + flip * 2, oy + 10, sp.isPredator ? PALETTE.fireGold : PALETTE.ink, 1, 1);
          if (sp.hasTusks) {
            px(ctx, headX + flip * 3, oy + 12, sp.accent, 2, 2);
          }
          if (sp.hasAntlers) {
            linePx(ctx, headX, oy + 8, headX - flip * 2, oy + 3, sp.accent);
            linePx(ctx, headX, oy + 6, headX + flip * 2, oy + 4, sp.accent);
          }
          if (sp.isPredator) {
            // Tail & fangs
            linePx(ctx, ox + 18 - flip * 9, oy + 13, ox + 18 - flip * 13, oy + 9 + f, sp.body);
            px(ctx, headX + flip * 2, oy + 13, PALETTE.boneLight, 1, 2);
          }
        } else {
          // Front / Back
          rect(ctx, ox + 12, oy + 17 + (f ? -1 : 0), 3, 6, PALETTE.ink);
          rect(ctx, ox + 21, oy + 17 + (f ? 0 : -1), 3, 6, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 14, 7, 6, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 14, 6, 5, sp.body);
          if (dir === 'down') {
            ellipsePx(ctx, ox + 18, oy + 13, 5, 4, PALETTE.ink);
            ellipsePx(ctx, ox + 18, oy + 13, 4, 3, sp.body);
            px(ctx, ox + 16, oy + 12, sp.isPredator ? PALETTE.fireGold : PALETTE.ink, 1, 1);
            px(ctx, ox + 19, oy + 12, sp.isPredator ? PALETTE.fireGold : PALETTE.ink, 1, 1);
            if (sp.hasAntlers) {
              linePx(ctx, ox + 16, oy + 9, ox + 13, oy + 4, sp.accent);
              linePx(ctx, ox + 20, oy + 9, ox + 23, oy + 4, sp.accent);
            }
          }
        }
      }
    }

    registerCanvasTexture(scene, sp.key, canvas, fw, fh);
    for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
      const animKey = `${sp.key}_${dirs[dIdx]}`;
      if (scene.anims.exists(animKey)) scene.anims.remove(animKey);
      scene.anims.create({
        key: animKey,
        frames: [
          { key: sp.key, frame: dIdx * 2 },
          { key: sp.key, frame: dIdx * 2 + 1 },
        ],
        frameRate: sp.isPredator ? 6 : 4.5,
        repeat: -1,
      });
    }
  }
}

function generateCarriedItemTextures(scene: Phaser.Scene): void {
  // Stone item (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 2, 6, 6, PALETTE.ink);
    rect(ctx, 3, 3, 4, 4, PALETTE.cliffLight);
    px(ctx, 3, 3, PALETTE.cliffHighlight, 2, 2);
    registerCanvasTexture(scene, 'item_stone', canvas);
  }

  // Flaked Stone Tool (12x12)
  {
    const { canvas, ctx } = createPixelCanvas(12, 12);
    rect(ctx, 2, 2, 8, 8, PALETTE.ink);
    rect(ctx, 3, 4, 6, 5, PALETTE.cliffMid);
    px(ctx, 4, 3, PALETTE.cliffHighlight, 4, 3);
    px(ctx, 5, 2, PALETTE.boneLight, 2, 2); // sharp chipped edge
    registerCanvasTexture(scene, 'item_tool', canvas);
  }

  // Branch item (12x10)
  {
    const { canvas, ctx } = createPixelCanvas(12, 10);
    linePx(ctx, 2, 7, 9, 2, PALETTE.ink);
    linePx(ctx, 2, 6, 9, 1, PALETTE.earthLight);
    px(ctx, 6, 2, PALETTE.earthMid, 2, 2);
    registerCanvasTexture(scene, 'item_branch', canvas);
  }

  // Wild Fruit item (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 2, 6, 6, PALETTE.ink);
    rect(ctx, 3, 3, 4, 4, PALETTE.berryMid);
    px(ctx, 3, 3, PALETTE.berryBright, 2, 2);
    px(ctx, 4, 2, PALETTE.forestLight, 2, 1);
    registerCanvasTexture(scene, 'item_berry', canvas);
  }

  // Wild Root item (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 3, 6, 5, PALETTE.ink);
    rect(ctx, 3, 4, 4, 3, PALETTE.sandLight);
    px(ctx, 4, 1, PALETTE.forestLight, 2, 2);
    registerCanvasTexture(scene, 'item_root', canvas);
  }

  // Wild Nut item (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 3, 3, 5, 5, PALETTE.ink);
    rect(ctx, 4, 4, 3, 3, PALETTE.sandMid);
    px(ctx, 4, 4, PALETTE.sandHighlight, 2, 1);
    registerCanvasTexture(scene, 'item_nut', canvas);
  }

  // Scavenged / Hunted Meat item (12x10)
  {
    const { canvas, ctx } = createPixelCanvas(12, 10);
    rect(ctx, 2, 2, 8, 6, PALETTE.ink);
    rect(ctx, 3, 3, 5, 4, PALETTE.berryMid);
    px(ctx, 8, 4, PALETTE.boneLight, 2, 2);
    registerCanvasTexture(scene, 'item_meat', canvas);
  }

  // Carried Fallen Body icon (14x10)
  {
    const { canvas, ctx } = createPixelCanvas(14, 10);
    rect(ctx, 1, 2, 12, 6, PALETTE.ink);
    rect(ctx, 2, 3, 10, 4, '#30221a');
    px(ctx, 3, 4, '#9e6844', 3, 2);
    registerCanvasTexture(scene, 'item_body', canvas);
  }

  // Fallen Body on ground (34x20)
  {
    const { canvas, ctx } = createPixelCanvas(34, 20);
    ellipsePx(ctx, 17, 13, 14, 5, 'rgba(20, 16, 12, 0.48)');
    ellipsePx(ctx, 17, 11, 13, 5, PALETTE.ink);
    rect(ctx, 10, 7, 15, 7, '#30221a');
    px(ctx, 12, 8, '#473327', 9, 2);
    ellipsePx(ctx, 8, 10, 4, 4, '#9e6844');
    px(ctx, 6, 8, '#30221a', 4, 2);
    rect(ctx, 24, 9, 5, 4, '#7d5034');
    registerCanvasTexture(scene, 'obj_fallen_body', canvas);
  }

  // Burial Grave Mound with Stacked River Stones (32x22)
  {
    const { canvas, ctx } = createPixelCanvas(32, 22);
    ellipsePx(ctx, 16, 15, 13, 6, 'rgba(20, 16, 12, 0.45)');
    ellipsePx(ctx, 16, 12, 12, 7, PALETTE.ink);
    ellipsePx(ctx, 16, 12, 11, 6, PALETTE.dirtDeep);
    ellipsePx(ctx, 16, 10, 9, 4, PALETTE.dirtDark);
    // Stone cairn markers
    const stones = [[10, 10], [15, 8], [20, 10], [13, 12], [18, 12]];
    for (const [sx, sy] of stones) {
      rect(ctx, sx - 2, sy - 2, 5, 4, PALETTE.ink);
      rect(ctx, sx - 1, sy - 1, 3, 2, PALETTE.cliffLight);
      px(ctx, sx - 1, sy - 1, PALETTE.cliffHighlight, 2, 1);
    }
    px(ctx, 16, 6, PALETTE.forestLight, 1, 2);
    px(ctx, 16, 5, PALETTE.berryBright, 1, 1);
    registerCanvasTexture(scene, 'obj_grave_mound', canvas);
  }

  // Pair-Bonding Ground Nesting Halo (48x24 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(96, 24);
    for (let f = 0; f < 2; f++) {
      const ox = f * 48;
      ellipsePx(ctx, ox + 24, 12, 20 + f, 9, 'rgba(217, 88, 27, 0.22)');
      ellipsePx(ctx, ox + 24, 12, 14, 6, 'rgba(242, 162, 53, 0.28)');
      // Tiny olive/terracotta petals around ring
      px(ctx, ox + 8 - f, 10, PALETTE.mossLight, 2, 2);
      px(ctx, ox + 38 + f, 13, PALETTE.berryBright, 2, 2);
      px(ctx, ox + 22, 4 + f, PALETTE.fireGold, 2, 2);
      px(ctx, ox + 25, 19 - f, PALETTE.mossLight, 2, 2);
    }
    registerCanvasTexture(scene, 'fx_bond_ring', canvas, 48, 24);
  }

  // Rising Bonding Motes (10x10 x 2 frames: warm blossom-heart & linked dots)
  {
    const { canvas, ctx } = createPixelCanvas(20, 10);
    // Frame 0: crisp pixel heart-blossom
    px(ctx, 2, 2, PALETTE.ink, 2, 1);
    px(ctx, 6, 2, PALETTE.ink, 2, 1);
    rect(ctx, 1, 3, 8, 3, PALETTE.ink);
    px(ctx, 2, 6, PALETTE.ink, 6, 2);
    px(ctx, 4, 8, PALETTE.ink, 2, 1);
    px(ctx, 2, 3, PALETTE.berryBright, 2, 2);
    px(ctx, 6, 3, PALETTE.berryMid, 2, 2);
    rect(ctx, 3, 4, 4, 2, PALETTE.berryMid);
    px(ctx, 4, 6, PALETTE.berryDark, 2, 2);

    // Frame 1: warm linked dots
    rect(ctx, 11, 3, 3, 3, PALETTE.ink);
    rect(ctx, 16, 3, 3, 3, PALETTE.ink);
    px(ctx, 12, 4, PALETTE.fireGold, 1, 1);
    px(ctx, 17, 4, PALETTE.berryBright, 1, 1);
    px(ctx, 14, 4, PALETTE.boneLight, 2, 1);
    registerCanvasTexture(scene, 'fx_bond_mote', canvas, 10, 10);
  }
}
