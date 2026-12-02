import Phaser from 'phaser';
import { createPixelCanvas, ellipsePx, linePx, PALETTE, px, rect, seededNoise } from './palette';

export function registerCanvasTexture(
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

export function generateExpandedEnvironmentTextures(scene: Phaser.Scene): void {
  generateTreeSpeciesVariants(scene);
  generateFruitTreeSheet(scene);
  generateExpandedProps(scene);
  generateExpandedCarriedItems(scene);
  generateExpandedWildlifeSheets(scene);
  generateAmbientAndWeatherFX(scene);
}

function generateTreeSpeciesVariants(scene: Phaser.Scene): void {
  // Variant 0: Amber Oak (already obj_tree), Variant 1: Prehistoric Cycad/Palm, Variant 2: Ancient Pine, Variant 3: River Willow
  // Variant 1: Prehistoric Cycad / Palm (48x60)
  {
    const { canvas, ctx } = createPixelCanvas(48, 60);
    ellipsePx(ctx, 24, 53, 14, 4, 'rgba(20, 16, 12, 0.45)');
    for (let y = 24; y < 53; y += 3) {
      const curve = Math.round(Math.sin((y - 24) * 0.1) * 2);
      rect(ctx, 20 + curve, y, 8, 4, PALETTE.ink);
      rect(ctx, 21 + curve, y, 6, 3, PALETTE.earthDark);
      px(ctx, 22 + curve, y, PALETTE.earthLight, 3, 1);
    }
    const fronds = [
      [-18, -8], [-14, -14], [0, -16], [14, -14], [18, -8], [-15, 2], [15, 2],
    ];
    for (const [fx, fy] of fronds) {
      linePx(ctx, 24, 24, 24 + fx, 24 + fy, PALETTE.ink);
      linePx(ctx, 24, 23, 24 + fx, 23 + fy, PALETTE.forestDark);
      linePx(ctx, 24, 22, 24 + Math.round(fx * 0.8), 22 + Math.round(fy * 0.8), PALETTE.forestLight);
    }
    ellipsePx(ctx, 24, 21, 10, 6, PALETTE.forestMid);
    px(ctx, 21, 19, PALETTE.mossLight, 6, 3);
    registerCanvasTexture(scene, 'obj_tree_palm', canvas);
  }

  // Variant 2: Cliffside Ancient Pine (46x62)
  {
    const { canvas, ctx } = createPixelCanvas(46, 62);
    ellipsePx(ctx, 23, 55, 13, 4, 'rgba(20, 16, 12, 0.45)');
    rect(ctx, 20, 36, 6, 19, PALETTE.ink);
    rect(ctx, 21, 37, 4, 17, PALETTE.earthDeep);
    px(ctx, 21, 37, PALETTE.earthMid, 2, 16);
    const tiers: Array<[number, number, number]> = [
      [28, 17, 10],
      [20, 14, 9],
      [12, 10, 8],
    ];
    for (const [ty, rx, ry] of tiers) {
      ellipsePx(ctx, 23, ty, rx + 1, ry, PALETTE.ink);
      ellipsePx(ctx, 23, ty, rx, ry - 1, PALETTE.forestDeep);
      ellipsePx(ctx, 22, ty - 2, rx - 3, Math.max(2, ry - 3), PALETTE.forestDark);
      px(ctx, 20, ty - 4, PALETTE.forestMid, Math.max(4, rx - 5), 2);
    }
    registerCanvasTexture(scene, 'obj_tree_pine', canvas);
  }

  // Variant 3: Riverbank Willow (52x60)
  {
    const { canvas, ctx } = createPixelCanvas(52, 60);
    ellipsePx(ctx, 26, 53, 17, 4, 'rgba(20, 16, 12, 0.42)');
    rect(ctx, 22, 30, 8, 22, PALETTE.ink);
    rect(ctx, 23, 31, 6, 20, PALETTE.earthDark);
    px(ctx, 24, 31, PALETTE.earthMid, 3, 19);
    ellipsePx(ctx, 26, 18, 20, 13, PALETTE.ink);
    ellipsePx(ctx, 26, 18, 19, 12, PALETTE.forestDark);
    ellipsePx(ctx, 25, 16, 15, 9, PALETTE.forestMid);
    ellipsePx(ctx, 22, 14, 9, 5, PALETTE.grassBright);
    // Hanging willow curtain strands
    for (let x = 10; x <= 42; x += 4) {
      const len = 14 + (x % 7);
      px(ctx, x, 24, PALETTE.forestDark, 2, len);
      px(ctx, x, 24, PALETTE.forestLight, 1, len - 4);
    }
    registerCanvasTexture(scene, 'obj_tree_willow', canvas);
  }
}

function generateFruitTreeSheet(scene: Phaser.Scene): void {
  // Larger lush Fruit-Bearing Tree (76x80, 2 frames: fruiting / harvested)
  const fw = 76;
  const fh = 80;
  const { canvas, ctx } = createPixelCanvas(fw * 2, fh);

  for (let f = 0; f < 2; f++) {
    const ox = f * fw;
    ellipsePx(ctx, ox + 38, 69, 23, 6, 'rgba(20, 16, 12, 0.45)');
    rect(ctx, ox + 33, 40, 10, 29, PALETTE.ink);
    rect(ctx, ox + 34, 41, 8, 27, PALETTE.earthDeep);
    rect(ctx, ox + 35, 41, 4, 26, PALETTE.earthMid);
    linePx(ctx, ox + 35, 44, ox + 22, 30, PALETTE.ink);
    linePx(ctx, ox + 36, 44, ox + 23, 30, PALETTE.earthMid);
    linePx(ctx, ox + 39, 44, ox + 52, 30, PALETTE.ink);

    const blobs: Array<[number, number, number, number]> = [
      [38, 26, 26, 18],
      [22, 32, 15, 13],
      [54, 32, 15, 13],
      [38, 14, 19, 12],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      ellipsePx(ctx, ox + bx, by, rx + 1, ry + 1, PALETTE.ink);
    }
    for (const [bx, by, rx, ry] of blobs) {
      ellipsePx(ctx, ox + bx, by, rx, ry, PALETTE.forestDeep);
      ellipsePx(ctx, ox + bx, by - 2, rx - 3, ry - 3, PALETTE.forestDark);
      ellipsePx(ctx, ox + bx - 2, by - 4, rx - 8, ry - 5, PALETTE.grasslandMid);
      ellipsePx(ctx, ox + bx - 3, by - 6, Math.max(4, rx - 14), Math.max(3, ry - 8), PALETTE.grassBright);
    }

    if (f === 0) {
      const fruits = [
        [20, 24], [30, 15], [42, 13], [52, 22],
        [17, 34], [28, 29], [44, 28], [56, 33], [36, 36],
      ];
      for (const [fx, fy] of fruits) {
        rect(ctx, ox + fx - 1, fy - 1, 5, 6, PALETTE.ink);
        rect(ctx, ox + fx, fy, 3, 4, PALETTE.fireOrange);
        px(ctx, ox + fx, fy, PALETTE.fireGold, 2, 2);
      }
    }
  }
  registerCanvasTexture(scene, 'obj_fruit_tree', canvas, fw, fh);
}

function generateExpandedProps(scene: Phaser.Scene): void {
  // 1. Shaded Forest Mushroom Patch (24x18 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(48, 18);
    for (let f = 0; f < 2; f++) {
      const ox = f * 24;
      ellipsePx(ctx, ox + 12, 14, 8, 3, 'rgba(20, 16, 12, 0.42)');
      if (f === 0) {
        const caps = [[6, 10, 4], [12, 8, 5], [17, 11, 3]];
        for (const [mx, my, r] of caps) {
          rect(ctx, ox + mx - 1, my + 1, 3, 4, PALETTE.ink);
          px(ctx, ox + mx, my + 1, PALETTE.boneLight, 1, 3);
          ellipsePx(ctx, ox + mx, my, r + 1, 3, PALETTE.ink);
          ellipsePx(ctx, ox + mx, my, r, 2, PALETTE.mushroomCap);
          px(ctx, ox + mx - 1, my - 1, PALETTE.boneLight, 2, 1);
        }
      } else {
        px(ctx, ox + 9, 13, PALETTE.mushroomDark, 2, 2);
        px(ctx, ox + 13, 13, PALETTE.mushroomDark, 2, 2);
      }
    }
    registerCanvasTexture(scene, 'obj_mushroom_patch', canvas, 24, 18);
  }

  // 2. Spotted Toxic Toadstool Patch (24x18 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(48, 18);
    for (let f = 0; f < 2; f++) {
      const ox = f * 24;
      ellipsePx(ctx, ox + 12, 14, 8, 3, 'rgba(20, 16, 12, 0.42)');
      if (f === 0) {
        const caps = [[7, 10, 4], [14, 8, 5]];
        for (const [mx, my, r] of caps) {
          rect(ctx, ox + mx - 1, my + 1, 3, 4, PALETTE.ink);
          px(ctx, ox + mx, my + 1, PALETTE.boneLight, 1, 3);
          ellipsePx(ctx, ox + mx, my, r + 1, 3, PALETTE.ink);
          ellipsePx(ctx, ox + mx, my, r, 2, PALETTE.toadstoolRed);
          px(ctx, ox + mx - 2, my - 1, PALETTE.toadstoolSpot, 1, 1);
          px(ctx, ox + mx + 1, my, PALETTE.toadstoolSpot, 1, 1);
        }
      } else {
        px(ctx, ox + 11, 13, PALETTE.dirtDeep, 3, 2);
      }
    }
    registerCanvasTexture(scene, 'obj_toxic_mushroom', canvas, 24, 18);
  }

  // 3. Wild Tuber Patch (28x20 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(56, 20);
    for (let f = 0; f < 2; f++) {
      const ox = f * 28;
      ellipsePx(ctx, ox + 14, 14, 11, 4, PALETTE.dirtDeep);
      ellipsePx(ctx, ox + 14, 13, 9, 3, PALETTE.dirtMid);
      if (f === 0) {
        linePx(ctx, ox + 10, 12, ox + 7, 4, PALETTE.grassMid);
        linePx(ctx, ox + 14, 12, ox + 14, 2, PALETTE.grassBright);
        linePx(ctx, ox + 18, 12, ox + 21, 5, PALETTE.grassMid);
        rect(ctx, ox + 9, 12, 6, 4, PALETTE.ink);
        rect(ctx, ox + 10, 13, 4, 2, PALETTE.sandHighlight);
        rect(ctx, ox + 16, 11, 5, 4, PALETTE.ink);
        rect(ctx, ox + 17, 12, 3, 2, PALETTE.sandMid);
      }
    }
    registerCanvasTexture(scene, 'obj_tuber_patch', canvas, 28, 20);
  }

  // 4. Flint Deposit (26x20 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(52, 20);
    for (let f = 0; f < 2; f++) {
      const ox = f * 26;
      ellipsePx(ctx, ox + 13, 15, 10, 4, 'rgba(20, 16, 12, 0.48)');
      ellipsePx(ctx, ox + 13, 12, 9, 6, PALETTE.ink);
      ellipsePx(ctx, ox + 13, 12, 8, 5, PALETTE.cliffDark);
      if (f === 0) {
        rect(ctx, ox + 7, 7, 5, 5, PALETTE.ink);
        rect(ctx, ox + 8, 8, 3, 3, PALETTE.charcoalDeep);
        px(ctx, ox + 8, 8, PALETTE.waterFoam, 2, 1);
        rect(ctx, ox + 14, 8, 5, 5, PALETTE.ink);
        rect(ctx, ox + 15, 9, 3, 3, PALETTE.cliffMid);
        px(ctx, ox + 15, 9, PALETTE.boneLight, 2, 1);
      }
    }
    registerCanvasTexture(scene, 'obj_flint_deposit', canvas, 26, 20);
  }

  // 5. Large Anvil Rock (38x26)
  {
    const { canvas, ctx } = createPixelCanvas(38, 26);
    ellipsePx(ctx, 19, 20, 16, 5, 'rgba(20, 16, 12, 0.5)');
    rect(ctx, 5, 8, 28, 13, PALETTE.ink);
    rect(ctx, 6, 9, 26, 11, PALETTE.rockyDark);
    rect(ctx, 7, 9, 24, 5, PALETTE.rockyMid);
    rect(ctx, 9, 9, 18, 2, PALETTE.rockyLight);
    px(ctx, 11, 9, PALETTE.cliffHighlight, 8, 1);
    registerCanvasTexture(scene, 'obj_large_rock', canvas);
  }

  // 6. Mossy Fallen Log (32x18 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(64, 18);
    for (let f = 0; f < 2; f++) {
      const ox = f * 32;
      ellipsePx(ctx, ox + 16, 13, 13, 4, 'rgba(20, 16, 12, 0.45)');
      rect(ctx, ox + 4, 6, 24, 8, PALETTE.ink);
      rect(ctx, ox + 5, 7, 22, 6, PALETTE.earthDeep);
      px(ctx, ox + 6, 7, PALETTE.earthMid, 20, 2);
      px(ctx, ox + 8, 6, PALETTE.forestMid, 6, 2);
      px(ctx, ox + 17, 6, PALETTE.forestLight, 5, 2);
      if (f === 0) {
        px(ctx, ox + 12, 10, PALETTE.fireGold, 2, 1); // grubs inside bark
        px(ctx, ox + 21, 9, PALETTE.sandHighlight, 2, 1);
      } else {
        px(ctx, ox + 13, 8, PALETTE.ink, 5, 3); // pried crack
      }
    }
    registerCanvasTexture(scene, 'obj_fallen_log', canvas, 32, 18);
  }

  // 7. Dry Leaf Drift (22x16 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(44, 16);
    for (let f = 0; f < 2; f++) {
      const ox = f * 22;
      if (f === 0) {
        const pts = [[5, 8], [9, 6], [13, 9], [7, 11], [15, 7], [11, 11]];
        for (const [lx, ly] of pts) {
          rect(ctx, ox + lx, ly, 4, 3, PALETTE.ink);
          px(ctx, ox + lx + 1, ly + 1, lx % 2 === 0 ? PALETTE.sandMid : PALETTE.fireOrange, 2, 1);
        }
      } else {
        px(ctx, ox + 9, 10, PALETTE.dirtDark, 4, 2);
      }
    }
    registerCanvasTexture(scene, 'obj_dry_leaves', canvas, 22, 16);
  }

  // 8. Clay Mud Patch (26x18 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(52, 18);
    for (let f = 0; f < 2; f++) {
      const ox = f * 26;
      ellipsePx(ctx, ox + 13, 10, 10, 5, PALETTE.mudDeep);
      ellipsePx(ctx, ox + 13, 10, 8, 4, PALETTE.mudDark);
      if (f === 0) {
        ellipsePx(ctx, ox + 12, 9, 5, 2, PALETTE.mudMid);
        px(ctx, ox + 10, 8, PALETTE.sandMid, 3, 1);
      }
    }
    registerCanvasTexture(scene, 'obj_mud_patch', canvas, 26, 18);
  }

  // 9. Freshwater Spring Pool (34x24)
  {
    const { canvas, ctx } = createPixelCanvas(34, 24);
    ellipsePx(ctx, 17, 13, 14, 8, PALETTE.ink);
    ellipsePx(ctx, 17, 13, 13, 7, PALETTE.rockyMid);
    ellipsePx(ctx, 17, 13, 10, 5, PALETTE.waterDeep);
    ellipsePx(ctx, 17, 13, 8, 4, PALETTE.shallowWater);
    px(ctx, 13, 11, PALETTE.waterFoam, 5, 1);
    px(ctx, 19, 14, PALETTE.shallowLight, 4, 1);
    registerCanvasTexture(scene, 'obj_spring_pool', canvas);
  }

  // 10. Natural Cave Rock Shelter (38x26)
  {
    const { canvas, ctx } = createPixelCanvas(38, 26);
    ellipsePx(ctx, 19, 14, 16, 10, PALETTE.ink);
    ellipsePx(ctx, 19, 13, 15, 9, PALETTE.cliffDark);
    ellipsePx(ctx, 19, 14, 12, 7, PALETTE.earthDeep);
    px(ctx, 10, 11, PALETTE.oliveMuted, 6, 3);
    px(ctx, 19, 13, PALETTE.sandDark, 7, 3);
    px(ctx, 13, 16, PALETTE.forestDark, 8, 2);
    registerCanvasTexture(scene, 'obj_cave_shelter', canvas);
  }

  // 11. Wild Flower Patch (22x18 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(44, 18);
    for (let f = 0; f < 2; f++) {
      const ox = f * 22;
      px(ctx, ox + 6, 12, PALETTE.grassDark, 10, 3);
      px(ctx, ox + 8, 9, PALETTE.grassMid, 1, 4);
      px(ctx, ox + 12, 8, PALETTE.grassMid, 1, 5);
      px(ctx, ox + 15, 10, PALETTE.grassMid, 1, 3);
      if (f === 0) {
        px(ctx, ox + 7, 7, PALETTE.flowerYellow, 3, 2);
        px(ctx, ox + 11, 6, PALETTE.flowerCoral, 3, 2);
        px(ctx, ox + 14, 8, PALETTE.flowerViolet, 3, 2);
      }
    }
    registerCanvasTexture(scene, 'obj_flower_patch', canvas, 22, 18);
  }

  // 12. Riverbank Reeds (24x24 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(48, 24);
    for (let f = 0; f < 2; f++) {
      const ox = f * 24;
      ellipsePx(ctx, ox + 12, 20, 8, 3, 'rgba(20, 16, 12, 0.35)');
      const stalks = f === 0 ? [7, 10, 13, 16] : [9, 14];
      for (const sx of stalks) {
        linePx(ctx, ox + sx, 20, ox + sx + (sx > 12 ? 1 : -1), 5, PALETTE.ink);
        linePx(ctx, ox + sx, 19, ox + sx + (sx > 12 ? 1 : -1), 6, PALETTE.grassMid);
        if (f === 0) {
          rect(ctx, ox + sx - 1, 5, 3, 4, PALETTE.earthDark);
        }
      }
    }
    registerCanvasTexture(scene, 'obj_reed_clump', canvas, 24, 24);
  }

  // 13. Dead Bleached Tree (40x52 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(80, 52);
    for (let f = 0; f < 2; f++) {
      const ox = f * 40;
      ellipsePx(ctx, ox + 20, 46, 12, 4, 'rgba(20, 16, 12, 0.42)');
      rect(ctx, ox + 17, 22, 6, 24, PALETTE.ink);
      rect(ctx, ox + 18, 23, 4, 22, PALETTE.beigeDark);
      px(ctx, ox + 18, 23, PALETTE.beigeMid, 2, 21);
      linePx(ctx, ox + 19, 26, ox + 10, 14, PALETTE.ink);
      linePx(ctx, ox + 19, 25, ox + 10, 13, PALETTE.beigeMid);
      if (f === 0) {
        linePx(ctx, ox + 21, 24, ox + 30, 15, PALETTE.ink);
        linePx(ctx, ox + 21, 23, ox + 30, 14, PALETTE.beigeMid);
      }
    }
    registerCanvasTexture(scene, 'obj_dead_tree', canvas, 40, 52);
  }

  // 14. Gnarled Tree Root (28x16)
  {
    const { canvas, ctx } = createPixelCanvas(28, 16);
    linePx(ctx, 14, 4, 4, 12, PALETTE.ink);
    linePx(ctx, 14, 3, 4, 11, PALETTE.earthDark);
    linePx(ctx, 14, 4, 24, 12, PALETTE.ink);
    linePx(ctx, 14, 3, 24, 11, PALETTE.earthMid);
    linePx(ctx, 14, 4, 14, 14, PALETTE.earthDark);
    registerCanvasTexture(scene, 'obj_tree_root', canvas);
  }
}

function generateExpandedCarriedItems(scene: Phaser.Scene): void {
  // Flint (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 2, 6, 6, PALETTE.ink);
    rect(ctx, 3, 3, 4, 4, PALETTE.charcoalDeep);
    px(ctx, 3, 3, PALETTE.waterFoam, 2, 2);
    registerCanvasTexture(scene, 'item_flint', canvas);
  }
  // Wild Fruit (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 2, 6, 6, PALETTE.ink);
    rect(ctx, 3, 3, 4, 4, PALETTE.fireOrange);
    px(ctx, 3, 3, PALETTE.fireGold, 2, 2);
    registerCanvasTexture(scene, 'item_fruit', canvas);
  }
  // Mushroom (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 2, 6, 4, PALETTE.ink);
    rect(ctx, 3, 3, 4, 2, PALETTE.mushroomCap);
    rect(ctx, 4, 6, 2, 3, PALETTE.boneLight);
    registerCanvasTexture(scene, 'item_mushroom', canvas);
  }
  // Leaves (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    rect(ctx, 2, 3, 6, 4, PALETTE.ink);
    rect(ctx, 3, 4, 4, 2, PALETTE.sandMid);
    px(ctx, 4, 3, PALETTE.oliveMuted, 2, 2);
    registerCanvasTexture(scene, 'item_leaves', canvas);
  }
  // Mud (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    ellipsePx(ctx, 5, 5, 3, 3, PALETTE.ink);
    ellipsePx(ctx, 5, 5, 2, 2, PALETTE.mudMid);
    registerCanvasTexture(scene, 'item_mud', canvas);
  }
  // Reeds (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    linePx(ctx, 2, 8, 7, 2, PALETTE.ink);
    linePx(ctx, 3, 8, 8, 2, PALETTE.grassMid);
    registerCanvasTexture(scene, 'item_reeds', canvas);
  }
  // Bone (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    linePx(ctx, 2, 7, 7, 2, PALETTE.ink);
    linePx(ctx, 2, 6, 7, 1, PALETTE.boneLight);
    registerCanvasTexture(scene, 'item_bone', canvas);
  }
}

function generateExpandedWildlifeSheets(scene: Phaser.Scene): void {
  const specs: Array<{
    key: string;
    body: string;
    belly: string;
    accent: string;
    isPredator: boolean;
    longEars?: boolean;
    tapirSaddle?: boolean;
    bushyTail?: boolean;
  }> = [
    { key: 'wild_rabbit', body: '#9a7e5c', belly: '#dfd1b8', accent: '#634d34', isPredator: false, longEars: true },
    { key: 'wild_tapir', body: '#3a2e28', belly: '#261e1a', accent: '#d8ceb9', isPredator: false, tapirSaddle: true },
    { key: 'wild_wolf', body: '#6e6a63', belly: '#9b958a', accent: '#2b2824', isPredator: true, bushyTail: true },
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
        const rx = sp.longEars ? 6 : 10;
        const ry = sp.longEars ? 4 : 6;
        ellipsePx(ctx, ox + 18, oy + 23, rx + 1, 3, 'rgba(20, 16, 12, 0.42)');

        if (dir === 'left' || dir === 'right') {
          const flip = dir === 'right' ? 1 : -1;
          const headX = ox + 18 + flip * (sp.longEars ? 6 : 9);
          rect(ctx, ox + 12 + step, oy + 17, 3, 5, PALETTE.ink);
          rect(ctx, ox + 21 - step, oy + 17, 3, 5, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 15, rx, ry, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 15, rx - 1, ry - 1, sp.body);
          if (sp.tapirSaddle) {
            ellipsePx(ctx, ox + 18 - flip * 2, oy + 14, 5, 4, sp.accent);
          }
          ellipsePx(ctx, headX, oy + 12, sp.longEars ? 4 : 5, 4, PALETTE.ink);
          ellipsePx(ctx, headX, oy + 12, sp.longEars ? 3 : 4, 3, sp.body);
          px(ctx, headX + flip * 2, oy + 11, sp.isPredator ? PALETTE.fireGold : PALETTE.ink, 1, 1);
          if (sp.longEars) {
            px(ctx, headX - flip, oy + 6, PALETTE.ink, 2, 4);
            px(ctx, headX - flip, oy + 7, sp.belly, 1, 2);
          }
          if (sp.bushyTail) {
            linePx(ctx, ox + 18 - flip * 9, oy + 14, ox + 18 - flip * 14, oy + 11 + f, sp.body);
          }
        } else {
          rect(ctx, ox + 13, oy + 17 + (f ? -1 : 0), 3, 5, PALETTE.ink);
          rect(ctx, ox + 20, oy + 17 + (f ? 0 : -1), 3, 5, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 15, rx - 2, ry, PALETTE.ink);
          ellipsePx(ctx, ox + 18, oy + 15, rx - 3, ry - 1, sp.body);
          if (dir === 'down') {
            ellipsePx(ctx, ox + 18, oy + 13, 4, 4, PALETTE.ink);
            ellipsePx(ctx, ox + 18, oy + 13, 3, 3, sp.body);
            px(ctx, ox + 16, oy + 12, sp.isPredator ? PALETTE.fireGold : PALETTE.ink, 1, 1);
            px(ctx, ox + 19, oy + 12, sp.isPredator ? PALETTE.fireGold : PALETTE.ink, 1, 1);
            if (sp.longEars) {
              px(ctx, ox + 16, oy + 6, sp.body, 1, 4);
              px(ctx, ox + 19, oy + 6, sp.body, 1, 4);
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
        frameRate: sp.isPredator ? 6.5 : 5,
        repeat: -1,
      });
    }
  }
}

function generateAmbientAndWeatherFX(scene: Phaser.Scene): void {
  // Overhead soaring bird (14x10 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(28, 10);
    // Frame 0: wings up
    linePx(ctx, 2, 2, 7, 5, PALETTE.ink);
    linePx(ctx, 7, 5, 12, 2, PALETTE.ink);
    px(ctx, 6, 4, PALETTE.charcoalLight, 3, 2);
    // Frame 1: wings glide down
    linePx(ctx, 16, 6, 21, 4, PALETTE.ink);
    linePx(ctx, 21, 4, 26, 6, PALETTE.ink);
    px(ctx, 20, 4, PALETTE.charcoalLight, 3, 2);
    registerCanvasTexture(scene, 'fx_bird', canvas, 14, 10);
  }

  // Bird shadow (10x4)
  {
    const { canvas, ctx } = createPixelCanvas(10, 4);
    ellipsePx(ctx, 5, 2, 4, 1, 'rgba(20, 16, 12, 0.32)');
    registerCanvasTexture(scene, 'fx_bird_shadow', canvas);
  }

  // Daytime fluttering insect (6x6 x 2 frames)
  {
    const { canvas, ctx } = createPixelCanvas(12, 6);
    px(ctx, 2, 2, PALETTE.flowerYellow, 2, 2);
    px(ctx, 1, 1, PALETTE.boneLight, 1, 1);
    px(ctx, 4, 1, PALETTE.boneLight, 1, 1);
    px(ctx, 8, 3, PALETTE.flowerCoral, 2, 2);
    px(ctx, 7, 4, PALETTE.boneLight, 1, 1);
    px(ctx, 10, 4, PALETTE.boneLight, 1, 1);
    registerCanvasTexture(scene, 'fx_insect', canvas, 6, 6);
  }

  // Nighttime firefly glow (6x6)
  {
    const { canvas, ctx } = createPixelCanvas(6, 6);
    px(ctx, 1, 1, 'rgba(242, 162, 53, 0.35)', 4, 4);
    px(ctx, 2, 2, PALETTE.fireBright, 2, 2);
    registerCanvasTexture(scene, 'fx_firefly', canvas);
  }

  // Ground critter (10x8)
  {
    const { canvas, ctx } = createPixelCanvas(10, 8);
    ellipsePx(ctx, 5, 4, 3, 2, PALETTE.ink);
    ellipsePx(ctx, 5, 4, 2, 1, PALETTE.grassBright);
    px(ctx, 2, 4, PALETTE.forestDark, 2, 1);
    registerCanvasTexture(scene, 'fx_critter', canvas);
  }

  // Rain drop streak (4x10)
  {
    const { canvas, ctx } = createPixelCanvas(4, 10);
    linePx(ctx, 2, 0, 0, 9, 'rgba(180, 207, 204, 0.65)');
    registerCanvasTexture(scene, 'fx_rain_drop', canvas);
  }

  // Drifting falling leaf (6x6)
  {
    const { canvas, ctx } = createPixelCanvas(6, 6);
    px(ctx, 1, 2, PALETTE.ink, 4, 2);
    px(ctx, 2, 2, PALETTE.sandMid, 2, 2);
    px(ctx, 3, 1, PALETTE.grassLight, 1, 1);
    registerCanvasTexture(scene, 'fx_leaf_particle', canvas);
  }

  // Fire ember speck (4x4)
  {
    const { canvas, ctx } = createPixelCanvas(4, 4);
    px(ctx, 1, 1, PALETTE.fireGold, 2, 2);
    px(ctx, 1, 1, PALETTE.fireBright, 1, 1);
    registerCanvasTexture(scene, 'fx_ember', canvas);
  }

  // Dynamic footprint tracks (10x10)
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    px(ctx, 3, 3, PALETTE.dirtDeep, 3, 2);
    px(ctx, 5, 6, PALETTE.dirtDeep, 3, 2);
    registerCanvasTexture(scene, 'fx_track_agent', canvas);
  }
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    px(ctx, 3, 3, PALETTE.mudDeep, 2, 2);
    px(ctx, 6, 5, PALETTE.mudDeep, 2, 2);
    registerCanvasTexture(scene, 'fx_track_herbivore', canvas);
  }
  {
    const { canvas, ctx } = createPixelCanvas(10, 10);
    px(ctx, 4, 4, PALETTE.ink, 2, 2);
    px(ctx, 3, 2, PALETTE.mudDeep, 1, 1);
    px(ctx, 5, 2, PALETTE.mudDeep, 1, 1);
    px(ctx, 7, 3, PALETTE.mudDeep, 1, 1);
    registerCanvasTexture(scene, 'fx_track_predator', canvas);
  }

  void seededNoise;
}
