export const PALETTE = {
  // Hand-inked outlines & deep shadows
  ink: '#14100c',
  charcoalDeep: '#18130f',
  charcoal: '#241d17',
  charcoalLight: '#332921',

  // Warm Golden-Ochre Horizon & Distant Hills
  skyAmber: '#dfa960',
  skyMid: '#c68e49',
  skyLow: '#b57e40',
  hillFar: '#a87842',
  hillNear: '#855f35',
  treeHorizon: '#5f522a',

  // Warm Terracotta / Ochre Earth & Bark
  dirtLight: '#b37f48',
  dirtMid: '#966536',
  dirtDark: '#754b26',
  dirtDeep: '#523218',
  bankEdge: '#3b2210',
  earthDeep: '#422916',
  earthDark: '#59391f',
  earthMid: '#784e2b',
  earthLight: '#966536',

  // Layered Slate Cliffs & Cave Stone
  cliffHighlight: '#9a9284',
  cliffLight: '#7c7569',
  cliffMid: '#5c574d',
  cliffDark: '#413d36',
  cliffDeep: '#292622',
  stoneDeep: '#292622',
  stoneDark: '#413d36',
  stoneMid: '#5c574d',
  stoneLight: '#7c7569',
  stoneHighlight: '#9a9284',

  // Warm Sandstone & Ochre Pigment
  sandDark: '#8c663e',
  sandMid: '#a87e52',
  sandLight: '#c49d6e',
  sandHighlight: '#dbb788',
  ochrePaint: '#a84528',

  // Olive-Moss & Prehistoric Jungle Foliage
  foliageDeep: '#222d14',
  forestDeep: '#222d14',
  forestDark: '#36421b',
  forestMid: '#505e27',
  forestLight: '#6c7c35',
  grassDark: '#36421b',
  grassMid: '#505e27',
  grassLight: '#6c7c35',
  grassBright: '#8a9946',
  mossLight: '#8a9946',
  oliveMuted: '#57612c',

  // Expanded Biome Tones (Grassland, Bushland, Rocky Scree, Mudbank, Shallows)
  grasslandDark: '#5b6629',
  grasslandMid: '#788437',
  grasslandLight: '#97a34b',
  bushlandDark: '#69532b',
  bushlandMid: '#856b38',
  bushlandLight: '#a3874c',
  rockyDark: '#47433b',
  rockyMid: '#635d52',
  rockyLight: '#80796c',
  mudDeep: '#3a2414',
  mudDark: '#4f331d',
  mudMid: '#6b472b',
  shallowWater: '#5f8a8e',
  shallowLight: '#82aeb0',
  flowerYellow: '#f2c84b',
  flowerCoral: '#de6947',
  flowerViolet: '#996ea8',
  mushroomCap: '#d6c19e',
  mushroomDark: '#a68d68',
  toadstoolRed: '#ba3b28',
  toadstoolSpot: '#efe3cb',

  // Natural Beige & Bleached Bone
  beigeDark: '#9e8d71',
  beigeMid: '#c4b496',
  boneLight: '#e3d8c1',

  // Blazing Fire & Smoke
  emberRed: '#942810',
  fireOrange: '#d9581b',
  fireGold: '#f2a235',
  fireBright: '#f9e17b',
  smokeLight: '#b8afa4',
  smokeMid: '#8a8177',
  smokeDark: '#5e5750',

  // Muted Teal River & Foam
  waterDeep: '#3a5960',
  waterMid: '#53777d',
  waterLight: '#73999e',
  waterFoam: '#b4cfcc',

  // Prehistoric Wild Fruit / Berries
  berryDark: '#872b19',
  berryMid: '#c9502d',
  berryBright: '#e87f46',

  // Eyes / facial detail
  eyeWhite: '#ebe3d3',
  eyePupil: '#14100c',
  mouthDark: '#3b1e15',
  mouthInner: '#702a21',
} as const;

export interface ColorRamp {
  shadow: string;
  base: string;
  highlight: string;
}

export const SKIN_RAMPS: Record<string, ColorRamp> = {
  kai: { shadow: '#7d5034', base: '#9e6844', highlight: '#bd835b' },
  ara: { shadow: '#875739', base: '#a9714b', highlight: '#c78c64' },
  taru: { shadow: '#784c31', base: '#996441', highlight: '#b87f58' },
  nala: { shadow: '#8c5b3c', base: '#ae7650', highlight: '#ca9168' },
  koda: { shadow: '#72472d', base: '#915d3c', highlight: '#b07852' },
  zuri: { shadow: '#855538', base: '#a56d49', highlight: '#c28860' },
};

export const HAIR_RAMPS: Record<string, ColorRamp> = {
  kai: { shadow: '#1c1410', base: '#30221a', highlight: '#473327' },
  ara: { shadow: '#2b1810', base: '#47281a', highlight: '#633925' },
  taru: { shadow: '#1e1612', base: '#36261d', highlight: '#4f382b' },
  nala: { shadow: '#29170f', base: '#452719', highlight: '#5e3623' },
  koda: { shadow: '#171210', base: '#29201b', highlight: '#3d3029' },
  zuri: { shadow: '#261610', base: '#3d2419', highlight: '#573525' },
};

export const CLOTH_RAMPS: Record<string, { primary: ColorRamp; secondary: ColorRamp; accent: string }> = {
  kai: {
    primary: { shadow: '#1c1410', base: '#30221a', highlight: '#473327' },
    secondary: { shadow: '#7d5034', base: '#9e6844', highlight: '#bd835b' },
    accent: '#9e6844',
  },
  ara: {
    primary: { shadow: '#2b1810', base: '#47281a', highlight: '#633925' },
    secondary: { shadow: '#875739', base: '#a9714b', highlight: '#c78c64' },
    accent: '#a9714b',
  },
  taru: {
    primary: { shadow: '#1e1612', base: '#36261d', highlight: '#4f382b' },
    secondary: { shadow: '#784c31', base: '#996441', highlight: '#b87f58' },
    accent: '#996441',
  },
  nala: {
    primary: { shadow: '#29170f', base: '#452719', highlight: '#5e3623' },
    secondary: { shadow: '#8c5b3c', base: '#ae7650', highlight: '#ca9168' },
    accent: '#ae7650',
  },
  koda: {
    primary: { shadow: '#171210', base: '#29201b', highlight: '#3d3029' },
    secondary: { shadow: '#72472d', base: '#915d3c', highlight: '#b07852' },
    accent: '#915d3c',
  },
  zuri: {
    primary: { shadow: '#261610', base: '#3d2419', highlight: '#573525' },
    secondary: { shadow: '#855538', base: '#a56d49', highlight: '#c28860' },
    accent: '#a56d49',
  },
};

export function seededNoise(x: number, y: number, seed = 101): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function createPixelCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function outlineRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline: string,
): void {
  rect(ctx, x, y, w, h, outline);
  if (w > 2 && h > 2) {
    rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  }
}

export function ditherRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
): void {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let pyIdx = 0; pyIdx < h; pyIdx++) {
    for (let pxIdx = 0; pxIdx < w; pxIdx++) {
      ctx.fillStyle = (pxIdx + pyIdx) % 2 === 0 ? colorA : colorB;
      ctx.fillRect(x0 + pxIdx, y0 + pyIdx, 1, 1);
    }
  }
}

export function ellipsePx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      if ((dx * dx) / (rx * rx + 0.25) + (dy * dy) / (ry * ry + 0.25) <= 1) {
        ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
      }
    }
  }
}

export function linePx(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = -Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = color;
  while (true) {
    ctx.fillRect(ix0, iy0, 1, 1);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ix0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      iy0 += sy;
    }
  }
}
