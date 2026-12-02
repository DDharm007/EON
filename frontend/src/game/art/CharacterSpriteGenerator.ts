import Phaser from 'phaser';
import { CHARACTER_DEFINITIONS } from '../../../../src/simulation/characters/CharacterDefinitions';
import {
  FACIAL_EXPRESSIONS,
  FacialExpressionSpec,
  LEX_CATEGORY_COLORS,
  PROTO_KEYS,
  PROTO_LEXICON,
  ProtoKey,
} from '../../../../src/simulation/communication/PrimalLanguage';
import {
  BodyPosture,
  CharacterDefinition,
  Direction,
  HandGesture,
} from '../../../../src/simulation/types';
import {
  HAIR_RAMPS,
  PALETTE,
  SKIN_RAMPS,
  createPixelCanvas,
  ellipsePx,
  px,
  rect,
} from './palette';

export const CHAR_FRAME_W = 48;
export const CHAR_FRAME_H = 64;
export const CHAR_ANCHOR_Y = 59;
export const FACE_FRAME_W = 20;
export const FACE_FRAME_H = 18;

export const DIRECTIONS: readonly Direction[] = ['down', 'up', 'left', 'right'];

export const GESTURES: readonly HandGesture[] = [
  'point',
  'wave',
  'raise_hand',
  'reach',
  'hold',
  'give_receive',
  'talk_gesture',
  'think_head',
  'show_object',
];

export interface PostureSpec {
  frames: number;
  baseFps: number;
  repeat: number;
}

export const POSTURE_SPECS: Record<BodyPosture, PostureSpec> = {
  idle: { frames: 4, baseFps: 4, repeat: -1 },
  walk: { frames: 6, baseFps: 9, repeat: -1 },
  run: { frames: 6, baseFps: 13, repeat: -1 },
  sit: { frames: 2, baseFps: 2, repeat: -1 },
  sleep: { frames: 2, baseFps: 1.5, repeat: -1 },
  crouch: { frames: 2, baseFps: 3, repeat: -1 },
  bend_pick: { frames: 3, baseFps: 6, repeat: 0 },
  lean_examine: { frames: 2, baseFps: 3, repeat: -1 },
  look_around: { frames: 4, baseFps: 4, repeat: -1 },
  startle: { frames: 2, baseFps: 7, repeat: 0 },
  interact: { frames: 4, baseFps: 6, repeat: -1 },
  communicate: { frames: 4, baseFps: 6, repeat: -1 },
  bond_embrace: { frames: 4, baseFps: 4.5, repeat: -1 },
};

const POSTURES = Object.keys(POSTURE_SPECS) as BodyPosture[];
const BODY_FRAME_INDEX = new Map<string, number>();

export function getBodyTextureKey(charId: string): string {
  return `char_${charId}_body`;
}

export function getFaceTextureKey(charId: string): string {
  return `char_${charId}_faces`;
}

export function getGestureTextureKey(charId: string): string {
  return `char_${charId}_gestures`;
}

export function getAnimKey(charId: string, posture: BodyPosture, dir: Direction): string {
  return `${charId}_${posture}_${dir}`;
}

export function getFaceFrameIndexByKey(key: ProtoKey, dir: Direction): number {
  const eIdx = PROTO_KEYS.indexOf(key);
  const dIdx = dir === 'left' ? 1 : dir === 'right' ? 2 : 0;
  return (eIdx >= 0 ? eIdx : 8) * 3 + dIdx;
}

export function getGestureFrameIndex(gesture: HandGesture, dir: Direction, phase: 0 | 1): number {
  const gIdx = GESTURES.indexOf(gesture);
  if (gIdx < 0) return 0;
  const dIdx = DIRECTIONS.indexOf(dir);
  return (gIdx * 4 + dIdx) * 2 + phase;
}

export function generateAllCharacterTextures(scene: Phaser.Scene): void {
  for (const def of CHARACTER_DEFINITIONS) {
    generateCharacterBodySheet(scene, def);
    generateCharacterFaceSheet(scene, def);
    generateCharacterGestureSheet(scene, def);
  }
}

function registerSheet(
  scene: Phaser.Scene,
  key: string,
  canvas: HTMLCanvasElement,
  fw: number,
  fh: number,
): Phaser.Textures.Texture | null {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  const tex = scene.textures.addCanvas(key, canvas);
  if (!tex) return null;
  const cols = Math.floor(canvas.width / fw);
  const rows = Math.floor(canvas.height / fh);
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tex.add(idx++, 0, c * fw, r * fh, fw, fh);
    }
  }
  return tex;
}

function generateCharacterBodySheet(scene: Phaser.Scene, def: CharacterDefinition): void {
  const totalFramesPerDir = POSTURES.reduce((acc, p) => acc + POSTURE_SPECS[p].frames, 0);
  const sheetW = totalFramesPerDir * CHAR_FRAME_W;
  const sheetH = DIRECTIONS.length * CHAR_FRAME_H;
  const { canvas, ctx } = createPixelCanvas(sheetW, sheetH);

  let frameCounter = 0;
  for (let dIdx = 0; dIdx < DIRECTIONS.length; dIdx++) {
    const dir = DIRECTIONS[dIdx];
    let col = 0;
    for (const posture of POSTURES) {
      const spec = POSTURE_SPECS[posture];
      const startFrame = frameCounter;
      for (let f = 0; f < spec.frames; f++) {
        drawSculptedCharacterFrame(
          ctx,
          col * CHAR_FRAME_W,
          dIdx * CHAR_FRAME_H,
          def,
          posture,
          dir,
          f,
        );
        col++;
        frameCounter++;
      }
      BODY_FRAME_INDEX.set(`${def.id}_${posture}_${dir}`, startFrame);
    }
  }

  const key = getBodyTextureKey(def.id);
  registerSheet(scene, key, canvas, CHAR_FRAME_W, CHAR_FRAME_H);

  for (const posture of POSTURES) {
    const spec = POSTURE_SPECS[posture];
    for (const dir of DIRECTIONS) {
      const animKey = getAnimKey(def.id, posture, dir);
      if (scene.anims.exists(animKey)) {
        scene.anims.remove(animKey);
      }
      const startFrame = BODY_FRAME_INDEX.get(`${def.id}_${posture}_${dir}`) ?? 0;
      const frames: Phaser.Types.Animations.AnimationFrame[] = [];
      for (let f = 0; f < spec.frames; f++) {
        frames.push({ key, frame: startFrame + f });
      }
      scene.anims.create({
        key: animKey,
        frames,
        frameRate: Math.max(1.5, spec.baseFps * def.visual.animSpeedMultiplier),
        repeat: spec.repeat,
      });
    }
  }
}

export function getHeadAnchor(
  def: CharacterDefinition,
  posture: BodyPosture,
  dir: Direction,
  frameIdx: number,
): { x: number; y: number; visible: boolean } {
  if (dir === 'up') {
    return { x: 24, y: 18, visible: false };
  }

  let headX = 24;
  let headY = 17 - def.visual.heightOffset;

  if (posture === 'walk') {
    headY += frameIdx % 2 === 1 ? -1 : 0;
  } else if (posture === 'run') {
    headY += frameIdx % 2 === 1 ? -1 : 1;
    if (dir === 'left') headX -= 2;
    if (dir === 'right') headX += 2;
  } else if (posture === 'sit') {
    headY += 9;
  } else if (posture === 'crouch') {
    headY += 10;
  } else if (posture === 'bend_pick') {
    headY += frameIdx === 1 ? 11 : 6;
    if (dir === 'left') headX -= 3;
    if (dir === 'right') headX += 3;
  } else if (posture === 'lean_examine') {
    headY += 5;
    if (dir === 'left') headX -= 3;
    if (dir === 'right') headX += 3;
  } else if (posture === 'startle') {
    headY -= 2;
  } else if (posture === 'sleep') {
    return { x: 14, y: 46, visible: true };
  } else if (posture === 'look_around') {
    if (frameIdx === 1) headX -= 1;
    if (frameIdx === 3) headX += 1;
  } else if (posture === 'bond_embrace') {
    headY += frameIdx % 2 === 1 ? 3 : 2;
    if (dir === 'left') headX -= 3;
    if (dir === 'right') headX += 3;
  }

  return { x: headX, y: headY, visible: true };
}

function drawSculptedCharacterFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  def: CharacterDefinition,
  posture: BodyPosture,
  dir: Direction,
  frameIdx: number,
): void {
  const skin = SKIN_RAMPS[def.id] ?? SKIN_RAMPS.kai;
  const hair = HAIR_RAMPS[def.id] ?? HAIR_RAMPS.kai;
  const ink = PALETTE.ink;

  // Horizontal sleeping posture (thick furry body curled on dry cave leaves)
  if (posture === 'sleep') {
    const breath = frameIdx % 2 === 1 ? -1 : 0;
    ellipsePx(ctx, ox + 24, oy + 51, 16, 6, ink);
    rect(ctx, ox + 17, oy + 45 + breath, 14, 10, hair.base);
    px(ctx, ox + 18, oy + 45 + breath, hair.highlight, 10, 3);
    px(ctx, ox + 18, oy + 52 + breath, hair.shadow, 11, 2);
    rect(ctx, ox + 31, oy + 47, 7, 7, hair.base);
    px(ctx, ox + 35, oy + 48, skin.shadow, 3, 5);
    rect(ctx, ox + 20, oy + 49, 8, 4, hair.highlight);
    ellipsePx(ctx, ox + 13, oy + 48, 5, 5, skin.base);
    ellipsePx(ctx, ox + 11, oy + 46, 5, 3, hair.base);
    px(ctx, ox + 10, oy + 45, hair.highlight, 4, 1);
    return;
  }

  const hOff = def.visual.heightOffset;
  const shoulderHalf = 7 + def.visual.shoulderExtra; // broad ape-like shoulders
  const torsoW = def.visual.build === 'strong' ? 15 : def.visual.build === 'lean' ? 11 : 13;
  const cx = 24;

  let bodyDrop = 0;
  let leanX = 0;
  let breatheY = 0;
  if (posture === 'idle' && (frameIdx === 1 || frameIdx === 2)) breatheY = 1;
  if (posture === 'sit') bodyDrop = 9;
  if (posture === 'crouch') bodyDrop = 10;
  if (posture === 'bend_pick') {
    bodyDrop = frameIdx === 1 ? 11 : 6;
    leanX = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
  }
  if (posture === 'lean_examine') {
    bodyDrop = 5;
    leanX = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
  }
  if (posture === 'run') {
    breatheY = frameIdx % 2 === 1 ? -1 : 1;
    leanX = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
  }
  if (posture === 'walk') {
    breatheY = frameIdx % 2 === 1 ? -1 : 0;
  }
  if (posture === 'startle') {
    breatheY = -2;
  }
  if (posture === 'bond_embrace') {
    bodyDrop = 3;
    breatheY = frameIdx % 2 === 1 ? 1 : 0;
    leanX = dir === 'left' ? -2 : dir === 'right' ? 2 : frameIdx === 1 ? -1 : frameIdx === 3 ? 1 : 0;
  }

  const baseFootY = CHAR_ANCHOR_Y;
  // Relatively shorter legs, powerful hunched upper body
  const hipY = 46 + Math.floor(bodyDrop * 0.45);
  const torsoTop = 27 - hOff + bodyDrop + breatheY;
  const torsoH = Math.max(13, hipY - torsoTop + 3);
  const headCenter = getHeadAnchor(def, posture, dir, frameIdx);

  // --- SHORTER STURDY HAIRY LEGS & BROAD GRIPPING FEET ---
  const strideMap = [0, 3, 4, 0, -3, -4];
  const stride =
    posture === 'walk'
      ? strideMap[frameIdx % 6]
      : posture === 'run'
        ? Math.round(strideMap[frameIdx % 6] * 1.4)
        : 0;

  if (posture === 'sit') {
    rect(ctx, ox + cx - 7, oy + 50, 14, 7, ink);
    rect(ctx, ox + cx - 6, oy + 51, 5, 5, hair.base);
    px(ctx, ox + cx - 6, oy + 51, hair.highlight, 2, 2);
    rect(ctx, ox + cx + 1, oy + 51, 5, 5, hair.shadow);
    px(ctx, ox + cx - 6, oy + 55, skin.base, 5, 2);
    px(ctx, ox + cx + 1, oy + 55, skin.shadow, 5, 2);
  } else if (dir === 'left' || dir === 'right') {
    const leg1X = cx - 2 + stride;
    const leg2X = cx - 2 - stride;
    const drawSideLeg = (lx: number, furCol: string, hiCol: string) => {
      const legH = baseFootY - hipY;
      rect(ctx, ox + lx - 2, oy + hipY, 6, legH + 2, ink);
      rect(ctx, ox + lx - 1, oy + hipY, 4, Math.max(4, legH - 3), furCol);
      px(ctx, ox + lx - 1, oy + hipY + 1, hiCol, 2, 3);
      rect(ctx, ox + lx - 1, oy + baseFootY - 4, 4, 3, skin.base);
      const footOff = dir === 'right' ? 0 : -2;
      rect(ctx, ox + lx + footOff - 1, oy + baseFootY - 2, 7, 3, ink);
      rect(ctx, ox + lx + footOff, oy + baseFootY - 1, 5, 2, skin.base);
    };
    drawSideLeg(leg2X, hair.shadow, hair.base);
    drawSideLeg(leg1X, hair.base, hair.highlight);
  } else {
    const lLift = posture === 'walk' || posture === 'run' ? (frameIdx % 3 === 1 ? -3 : 0) : 0;
    const rLift = posture === 'walk' || posture === 'run' ? (frameIdx % 3 === 2 ? -3 : 0) : 0;
    const drawFrontLeg = (lx: number, lift: number) => {
      const legH = baseFootY - hipY + lift;
      rect(ctx, ox + lx - 1, oy + hipY, 6, legH + 2, ink);
      rect(ctx, ox + lx, oy + hipY, 4, Math.max(4, legH - 3), hair.base);
      px(ctx, ox + lx, oy + hipY + 1, hair.highlight, 2, 4);
      rect(ctx, ox + lx, oy + baseFootY - 4 + lift, 4, 3, skin.base);
      // Broad gripping bare foot
      rect(ctx, ox + lx - 1, oy + baseFootY - 2 + lift, 7, 3, ink);
      rect(ctx, ox + lx, oy + baseFootY - 1 + lift, 5, 2, skin.shadow);
    };
    drawFrontLeg(cx - 6, lLift);
    drawFrontLeg(cx + 2, rLift);
  }

  // --- MUSCULAR HAIRY HOMININ TORSO & STRONG HUNCHED SHOULDERS (NO CLOTHING!) ---
  const sideTorsoW = dir === 'left' || dir === 'right' ? Math.max(9, torsoW - 3) : torsoW;
  const stLeft = cx - Math.floor(sideTorsoW / 2) + leanX;

  if (dir === 'down' || dir === 'up') {
    rect(ctx, ox + cx - shoulderHalf - 1 + leanX, oy + torsoTop - 1, shoulderHalf * 2 + 2, 7, ink);
    rect(ctx, ox + cx - shoulderHalf + leanX, oy + torsoTop, shoulderHalf * 2, 5, hair.base);
    px(ctx, ox + cx - shoulderHalf + leanX, oy + torsoTop, hair.highlight, shoulderHalf, 2);
  }

  rect(ctx, ox + stLeft - 1, oy + torsoTop, sideTorsoW + 2, torsoH + 2, ink);
  rect(ctx, ox + stLeft, oy + torsoTop + 1, sideTorsoW, torsoH, hair.base);
  px(ctx, ox + stLeft, oy + torsoTop + 1, hair.highlight, Math.max(4, Math.floor(sideTorsoW / 2)), 4);
  px(ctx, ox + stLeft, oy + torsoTop + torsoH - 3, hair.shadow, sideTorsoW, 4);

  // Coarse fur texture tufts on chest/back/flanks
  for (let fy = 2; fy < torsoH - 2; fy += 3) {
    px(ctx, ox + stLeft + 1, oy + torsoTop + fy, hair.shadow, 2, 1);
    px(ctx, ox + stLeft + sideTorsoW - 3, oy + torsoTop + fy + 1, hair.highlight, 2, 1);
  }

  // Natural bare weathered skin patch on chest/belly center when facing forward
  if (dir === 'down') {
    const chestW = Math.max(5, sideTorsoW - 6);
    const chestX = cx - Math.floor(chestW / 2) + leanX;
    rect(ctx, ox + chestX, oy + torsoTop + 3, chestW, torsoH - 4, skin.base);
    px(ctx, ox + chestX, oy + torsoTop + 3, skin.highlight, Math.max(2, chestW - 2), 3);
    px(ctx, ox + chestX, oy + torsoTop + 7, skin.shadow, chestW, 1); // pectoral muscle shadow
  }

  // --- LONG POWERFUL ARMS & CURVED GRASPING HANDS ---
  const armSwing = posture === 'walk' || posture === 'run' ? Math.round(-stride * 0.85) : 0;
  const armActionY =
    posture === 'interact' || posture === 'communicate' ? (frameIdx % 2 === 0 ? -3 : 0) : 0;
  const armReachY = posture === 'bend_pick' ? 5 : posture === 'startle' ? -5 : 0;

  if (posture === 'bond_embrace') {
    // Dedicated affectionate embrace / grooming arm pose
    const reach = frameIdx % 2 === 1 ? 2 : 0;
    if (dir === 'left') {
      rect(ctx, ox + cx - 13 - reach, oy + torsoTop + 3, 12 + reach, 5, ink);
      rect(ctx, ox + cx - 12 - reach, oy + torsoTop + 4, 6, 3, hair.base);
      rect(ctx, ox + cx - 12 - reach, oy + torsoTop + 4, 4, 3, skin.highlight);
      rect(ctx, ox + cx - 11, oy + torsoTop + 7 + (frameIdx % 2), 9, 4, ink);
      rect(ctx, ox + cx - 10, oy + torsoTop + 8 + (frameIdx % 2), 6, 2, skin.base);
    } else if (dir === 'right') {
      rect(ctx, ox + cx + 1, oy + torsoTop + 3, 12 + reach, 5, ink);
      rect(ctx, ox + cx + 2, oy + torsoTop + 4, 6, 3, hair.base);
      rect(ctx, ox + cx + 8, oy + torsoTop + 4, 4 + reach, 3, skin.highlight);
      rect(ctx, ox + cx + 2, oy + torsoTop + 7 + (frameIdx % 2), 9, 4, ink);
      rect(ctx, ox + cx + 4, oy + torsoTop + 8 + (frameIdx % 2), 6, 2, skin.base);
    } else {
      const lx = cx - shoulderHalf - 2 + leanX;
      const rx = cx + shoulderHalf - 1 + leanX;
      // Both arms curled inward across chest/forward in a warm embrace
      rect(ctx, ox + lx, oy + torsoTop + 2, 10, 5, ink);
      rect(ctx, ox + lx + 1, oy + torsoTop + 3, 5, 3, hair.base);
      px(ctx, ox + lx + 6, oy + torsoTop + 3, skin.highlight, 3, 3);
      rect(ctx, ox + rx - 7, oy + torsoTop + 4 + (frameIdx % 2), 10, 5, ink);
      rect(ctx, ox + rx - 3, oy + torsoTop + 5 + (frameIdx % 2), 5, 3, hair.base);
      px(ctx, ox + rx - 6, oy + torsoTop + 5 + (frameIdx % 2), skin.base, 3, 3);
    }
  } else if (dir === 'down' || dir === 'up') {
    const lx = cx - shoulderHalf - 2 + leanX;
    const rx = cx + shoulderHalf - 1 + leanX;
    const armLen = 17; // long ape-like arms reaching past hips to mid-thigh!
    // Left arm (thick fur upper arm -> bare forearm & curved fingers)
    rect(ctx, ox + lx - 1, oy + torsoTop + 1 + armSwing + armActionY + armReachY, 5, armLen + 2, ink);
    rect(ctx, ox + lx, oy + torsoTop + 2 + armSwing + armActionY + armReachY, 3, 9, hair.base);
    px(ctx, ox + lx, oy + torsoTop + 2 + armSwing + armActionY + armReachY, hair.highlight, 2, 4);
    rect(ctx, ox + lx, oy + torsoTop + 11 + armSwing + armActionY + armReachY, 3, 5, skin.base);
    px(ctx, ox + lx, oy + torsoTop + 16 + armSwing + armActionY + armReachY, skin.highlight, 3, 2); // curved fingers
    // Right arm
    rect(ctx, ox + rx - 1, oy + torsoTop + 1 - armSwing - armActionY + armReachY, 5, armLen + 2, ink);
    rect(ctx, ox + rx, oy + torsoTop + 2 - armSwing - armActionY + armReachY, 3, 9, hair.base);
    px(ctx, ox + rx + 1, oy + torsoTop + 2 - armSwing - armActionY + armReachY, hair.shadow, 2, 4);
    rect(ctx, ox + rx, oy + torsoTop + 11 - armSwing - armActionY + armReachY, 3, 5, skin.base);
    px(ctx, ox + rx, oy + torsoTop + 16 - armSwing - armActionY + armReachY, skin.shadow, 3, 2);
  } else {
    const ax = cx - 2 + leanX + armSwing;
    rect(ctx, ox + ax - 1, oy + torsoTop + 2 + armActionY + armReachY, 5, 18, ink);
    rect(ctx, ox + ax, oy + torsoTop + 3 + armActionY + armReachY, 3, 10, hair.base);
    px(ctx, ox + ax, oy + torsoTop + 3 + armActionY + armReachY, hair.highlight, 2, 5);
    rect(ctx, ox + ax, oy + torsoTop + 13 + armActionY + armReachY, 3, 4, skin.base);
    px(ctx, ox + ax + (dir === 'right' ? 1 : -1), oy + torsoTop + 16 + armActionY + armReachY, skin.highlight, 3, 3);
  }

  // --- THICK NECK & APE-LIKE SKULL (SLOPING FOREHEAD, HEAVY BROW RIDGE, NO CHIN) ---
  const hx = headCenter.x + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
  const hy = headCenter.y + 1;
  rect(ctx, ox + hx - 4, oy + torsoTop - 3, 8, 4, ink);
  rect(ctx, ox + hx - 3, oy + torsoTop - 2, 6, 3, hair.shadow);

  const headW = def.visual.build === 'strong' ? 14 : def.visual.build === 'lean' ? 12 : 13;
  const headH = 13; // smaller cranium, heavy lower jaw
  const hLeft = hx - Math.floor(headW / 2);
  const hTop = hy - 6;

  // Outline & ape-like forward-projecting jaw in side view
  rect(ctx, ox + hLeft - 1, oy + hTop, headW + 2, headH, ink);
  rect(ctx, ox + hLeft, oy + hTop - 1, headW, headH + 2, ink);
  if (dir === 'left') {
    rect(ctx, ox + hLeft - 3, oy + hTop + 7, 3, 5, ink); // forward muzzle/jaw
  } else if (dir === 'right') {
    rect(ctx, ox + hLeft + headW, oy + hTop + 7, 3, 5, ink);
  }

  // Ears
  if (dir === 'down' || dir === 'up') {
    px(ctx, ox + hLeft - 2, oy + hTop + 4, ink, 2, 4);
    px(ctx, ox + hLeft - 1, oy + hTop + 5, skin.shadow, 1, 2);
    px(ctx, ox + hLeft + headW, oy + hTop + 4, ink, 2, 4);
    px(ctx, ox + hLeft + headW, oy + hTop + 5, skin.shadow, 1, 2);
  }

  if (dir === 'up') {
    rect(ctx, ox + hLeft, oy + hTop, headW, headH, hair.base);
    px(ctx, ox + hLeft + 1, oy + hTop + 1, hair.highlight, headW - 2, 3);
    px(ctx, ox + hLeft + 1, oy + hTop + headH - 3, hair.shadow, headW - 2, 3);
  } else {
    rect(ctx, ox + hLeft, oy + hTop, headW, headH, skin.base);
    if (dir === 'left') {
      rect(ctx, ox + hLeft - 2, oy + hTop + 8, 3, 4, skin.base);
      px(ctx, ox + hLeft - 2, oy + hTop + 11, skin.shadow, 3, 1); // no pointed chin
    } else if (dir === 'right') {
      rect(ctx, ox + hLeft + headW - 1, oy + hTop + 8, 3, 4, skin.base);
      px(ctx, ox + hLeft + headW - 1, oy + hTop + 11, skin.shadow, 3, 1);
    }
    // Prominent heavy brow ridge overhanging eyes
    rect(ctx, ox + hLeft, oy + hTop + 3, headW, 2, skin.highlight);
    px(ctx, ox + hLeft, oy + hTop + 5, skin.shadow, headW, 1);
    // Broad lower jaw & flat chinless bottom
    px(ctx, ox + hLeft + 1, oy + hTop + headH - 2, skin.shadow, headW - 2, 2);
  }

  // Sloping hairy cranium & sideburn whiskers
  drawSculptedHair(ctx, ox + hLeft, oy + hTop, headW, headH, def, dir, hair, skin.shadow);

  // Broad flat nose
  if (dir === 'down') {
    px(ctx, ox + hx - 2, oy + hTop + 6, skin.shadow, 4, 2);
    px(ctx, ox + hx - 1, oy + hTop + 6, skin.highlight, 2, 1);
    px(ctx, ox + hx - 2, oy + hTop + 8, ink, 1, 1);
    px(ctx, ox + hx + 1, oy + hTop + 8, ink, 1, 1);
  } else if (dir === 'left') {
    px(ctx, ox + hLeft - 2, oy + hTop + 6, ink, 2, 2);
    px(ctx, ox + hLeft - 1, oy + hTop + 6, skin.base, 2, 2);
  } else if (dir === 'right') {
    px(ctx, ox + hLeft + headW, oy + hTop + 6, ink, 2, 2);
    px(ctx, ox + hLeft + headW - 1, oy + hTop + 6, skin.base, 2, 2);
  }
}

function drawSculptedHair(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  headW: number,
  headH: number,
  def: CharacterDefinition,
  dir: Direction,
  hair: { shadow: string; base: string; highlight: string },
  accent: string,
): void {
  const ink = PALETTE.ink;
  rect(ctx, hx - 1, hy - 3, headW + 2, 5, ink);
  rect(ctx, hx, hy - 2, headW, 4, hair.base);
  px(ctx, hx + 2, hy - 2, hair.highlight, Math.max(3, headW - 5), 2);

  switch (def.visual.hairStyle) {
    case 'shaggy':
      if (dir === 'down') {
        px(ctx, hx - 1, hy + 2, hair.base, 3, 5);
        px(ctx, hx + headW - 2, hy + 2, hair.base, 3, 5);
        px(ctx, hx + 2, hy + 2, hair.base, 2, 2);
        px(ctx, hx + 7, hy + 2, hair.base, 2, 2);
      } else if (dir === 'left') {
        rect(ctx, hx + headW - 4, hy + 1, 5, 10, hair.base);
        px(ctx, hx + headW - 2, hy + 2, hair.shadow, 3, 8);
      } else if (dir === 'right') {
        rect(ctx, hx - 1, hy + 1, 5, 10, hair.base);
        px(ctx, hx - 1, hy + 2, hair.shadow, 3, 8);
      }
      break;

    case 'ponytail':
      if (dir === 'left') {
        px(ctx, hx + headW, hy + 2, accent, 2, 3);
        rect(ctx, hx + headW + 2, hy + 2, 3, 9, ink);
        rect(ctx, hx + headW + 2, hy + 3, 2, 7, hair.base);
      } else if (dir === 'right') {
        px(ctx, hx - 2, hy + 2, accent, 2, 3);
        rect(ctx, hx - 5, hy + 2, 3, 9, ink);
        rect(ctx, hx - 4, hy + 3, 2, 7, hair.base);
      } else if (dir === 'up') {
        px(ctx, hx + 4, hy + 4, accent, 4, 2);
        rect(ctx, hx + 4, hy + 6, 4, 9, hair.shadow);
      } else {
        px(ctx, hx + headW, hy + 3, hair.shadow, 3, 6);
      }
      break;

    case 'rough_beard':
      if (dir !== 'up') {
        rect(ctx, hx - 1, hy + headH - 4, headW + 2, 5, ink);
        rect(ctx, hx, hy + headH - 3, headW, 4, hair.shadow);
        px(ctx, hx + 2, hy + headH - 2, hair.base, headW - 4, 3);
      }
      break;

    case 'braided':
      px(ctx, hx, hy + 1, accent, headW, 2);
      if (dir === 'down' || dir === 'up') {
        rect(ctx, hx - 2, hy + 4, 3, 12, ink);
        rect(ctx, hx - 1, hy + 4, 2, 11, hair.base);
        rect(ctx, hx + headW - 1, hy + 4, 3, 12, ink);
        rect(ctx, hx + headW, hy + 4, 2, 11, hair.base);
      } else if (dir === 'left') {
        rect(ctx, hx + headW - 3, hy + 3, 3, 13, hair.base);
      } else {
        rect(ctx, hx, hy + 3, 3, 13, hair.base);
      }
      break;

    case 'messy':
      px(ctx, hx + 1, hy - 3, hair.base, 3, 2);
      px(ctx, hx + headW - 4, hy - 3, hair.highlight, 3, 2);
      if (dir === 'down') {
        px(ctx, hx + 1, hy + 2, hair.shadow, 3, 3);
      }
      break;

    case 'cropped_pouch':
      px(ctx, hx + 2, hy + 1, hair.base, 4, 2);
      break;
  }
}

function generateCharacterFaceSheet(scene: Phaser.Scene, def: CharacterDefinition): void {
  // 26 ProtoKey expressions x 3 visible directions = 78 frames of 20x18
  const { canvas, ctx } = createPixelCanvas(PROTO_KEYS.length * FACE_FRAME_W, 3 * FACE_FRAME_H);
  const hair = HAIR_RAMPS[def.id] ?? HAIR_RAMPS.kai;
  const skin = SKIN_RAMPS[def.id] ?? SKIN_RAMPS.kai;

  for (let eIdx = 0; eIdx < PROTO_KEYS.length; eIdx++) {
    const key = PROTO_KEYS[eIdx];
    const spec = FACIAL_EXPRESSIONS[key];
    const dirs: Direction[] = ['down', 'left', 'right'];
    for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
      const dir = dirs[dIdx];
      const ox = eIdx * FACE_FRAME_W;
      const oy = dIdx * FACE_FRAME_H;
      drawSpecExpressionOverlay(ctx, ox, oy, spec, dir, hair.shadow, skin.shadow, skin.base);
    }
  }

  const texKey = getFaceTextureKey(def.id);
  if (scene.textures.exists(texKey)) {
    scene.textures.remove(texKey);
  }
  const tex = scene.textures.addCanvas(texKey, canvas);
  if (!tex) return;
  for (let eIdx = 0; eIdx < PROTO_KEYS.length; eIdx++) {
    for (let dIdx = 0; dIdx < 3; dIdx++) {
      tex.add(
        eIdx * 3 + dIdx,
        0,
        eIdx * FACE_FRAME_W,
        dIdx * FACE_FRAME_H,
        FACE_FRAME_W,
        FACE_FRAME_H,
      );
    }
  }
}

export function drawSpecExpressionOverlay(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  spec: FacialExpressionSpec,
  dir: Direction,
  browColor: string,
  skinShadow: string,
  skinBase: string,
): void {
  const pupil = PALETTE.eyePupil;
  const white = PALETTE.eyeWhite;
  const mouth = PALETTE.mouthDark;
  const mouthIn = PALETTE.mouthInner;

  const tiltX = dir === 'down' ? (spec.tilt === 'left' ? -1 : spec.tilt === 'right' ? 1 : 0) : 0;
  const tiltY = spec.tilt === 'up' ? -1 : spec.tilt === 'down' || spec.tilt === 'slump' ? 1 : 0;

  if (dir === 'down') {
    const lx = ox + 5 + tiltX;
    const rx = ox + 12 + tiltX;
    const browY = oy + 4 + tiltY;
    const eyeY = oy + 7 + tiltY;
    const mouthY = oy + 12 + tiltY;

    // Eyebrows
    if (spec.brows === 'raised' || spec.brows === 'arched') {
      px(ctx, lx, browY - 1, browColor, 3, 1);
      px(ctx, rx, browY - 1, browColor, 3, 1);
    } else if (spec.brows === 'furrowed' || spec.brows === 'angled-down') {
      px(ctx, lx, browY, browColor, 2, 1);
      px(ctx, lx + 2, browY + 1, browColor, 1, 1);
      px(ctx, rx, browY + 1, browColor, 1, 1);
      px(ctx, rx + 1, browY, browColor, 2, 1);
    } else if (spec.brows === 'asymmetric-raised') {
      px(ctx, lx, browY - 1, browColor, 3, 1);
      px(ctx, rx, browY + 1, browColor, 3, 1);
    } else if (spec.brows === 'low-heavy') {
      px(ctx, lx, browY + 1, browColor, 3, 1);
      px(ctx, rx, browY + 1, browColor, 3, 1);
    } else {
      px(ctx, lx, browY, browColor, 3, 1);
      px(ctx, rx, browY, browColor, 3, 1);
    }

    // Eyes
    const drawFrontEye = (ex: number, isRight: boolean) => {
      if (spec.eyes === 'closed' || spec.eyes === 'closed-happy') {
        px(ctx, ex, eyeY + 1, pupil, 3, 1);
      } else if (spec.eyes === 'narrow') {
        px(ctx, ex, eyeY + 1, white, 3, 1);
        px(ctx, ex + 1, eyeY + 1, pupil, 2, 1);
      } else if (spec.eyes === 'droopy' || spec.eyes === 'half') {
        px(ctx, ex, eyeY, skinShadow, 3, 1);
        px(ctx, ex, eyeY + 1, white, 3, 1);
        px(ctx, ex + 1, eyeY + 1, pupil, 2, 1);
      } else if (spec.eyes === 'wide-small-pupil') {
        px(ctx, ex, eyeY - 1, white, 3, 3);
        px(ctx, ex + 1, eyeY, pupil, 1, 1);
      } else if (spec.eyes === 'scanning' || spec.eyes === 'asymmetric') {
        px(ctx, ex, eyeY, white, 3, 2);
        px(ctx, ex + (isRight ? 0 : 2), eyeY, pupil, 1, 2);
      } else {
        // wide / default clear eyes
        px(ctx, ex, eyeY, white, 3, 2);
        px(ctx, ex + 1, eyeY, pupil, 2, 2);
        px(ctx, ex + 1, eyeY, white, 1, 1); // subtle crisp catchlight
      }
    };
    drawFrontEye(lx, false);
    drawFrontEye(rx, true);

    // Mouth
    if (spec.mouth === 'smile') {
      px(ctx, ox + 7 + tiltX, mouthY, mouth, 1, 1);
      px(ctx, ox + 8 + tiltX, mouthY + 1, mouth, 4, 1);
      px(ctx, ox + 12 + tiltX, mouthY, mouth, 1, 1);
    } else if (spec.mouth === 'open-smile') {
      px(ctx, ox + 7 + tiltX, mouthY, mouth, 6, 1);
      px(ctx, ox + 8 + tiltX, mouthY + 1, mouthIn, 4, 1);
    } else if (spec.mouth === 'frown') {
      px(ctx, ox + 7 + tiltX, mouthY + 1, mouth, 1, 1);
      px(ctx, ox + 8 + tiltX, mouthY, mouth, 4, 1);
      px(ctx, ox + 12 + tiltX, mouthY + 1, mouth, 1, 1);
    } else if (spec.mouth === 'open-oval' || spec.mouth === 'yawn' || spec.mouth === 'slack-open') {
      px(ctx, ox + 8 + tiltX, mouthY, mouth, 4, 2);
      px(ctx, ox + 9 + tiltX, mouthY, mouthIn, 2, 1);
    } else if (spec.mouth === 'small-o' || spec.mouth === 'open-small') {
      px(ctx, ox + 9 + tiltX, mouthY, mouth, 2, 2);
    } else if (spec.mouth === 'smirk') {
      px(ctx, ox + 8 + tiltX, mouthY + 1, mouth, 2, 1);
      px(ctx, ox + 10 + tiltX, mouthY, mouth, 2, 1);
    } else if (spec.mouth === 'clenched') {
      px(ctx, ox + 8 + tiltX, mouthY, white, 4, 1);
      px(ctx, ox + 7 + tiltX, mouthY, mouth, 1, 1);
      px(ctx, ox + 12 + tiltX, mouthY, mouth, 1, 1);
    } else {
      px(ctx, ox + 8 + tiltX, mouthY, mouth, 4, 1);
    }
  } else {
    // Side profile (left or right)
    const ex = dir === 'left' ? ox + 5 : ox + 11;
    const mx = dir === 'left' ? ox + 5 : ox + 11;
    const browY = oy + 4 + tiltY;
    const eyeY = oy + 7 + tiltY;
    const mouthY = oy + 12 + tiltY;

    px(ctx, ex, browY, browColor, 3, 1);
    if (spec.eyes === 'closed' || spec.eyes === 'closed-happy') {
      px(ctx, ex, eyeY + 1, pupil, 3, 1);
    } else if (spec.eyes === 'droopy' || spec.eyes === 'half') {
      px(ctx, ex, eyeY, skinShadow, 3, 1);
      px(ctx, ex, eyeY + 1, pupil, 2, 1);
    } else {
      px(ctx, ex, eyeY, white, 3, 2);
      px(ctx, dir === 'left' ? ex : ex + 1, eyeY, pupil, 2, 2);
    }

    if (spec.mouth === 'open-oval' || spec.mouth === 'small-o' || spec.mouth === 'yawn') {
      px(ctx, mx, mouthY, mouth, 2, 2);
    } else if (spec.mouth === 'open-smile' || spec.mouth === 'smile') {
      px(ctx, mx, mouthY, mouth, 3, 1);
    } else {
      px(ctx, mx, mouthY, mouth, 3, 1);
    }
    void skinBase;
  }
}

function generateCharacterGestureSheet(scene: Phaser.Scene, def: CharacterDefinition): void {
  const cols = GESTURES.length * 2;
  const rows = DIRECTIONS.length;
  const { canvas, ctx } = createPixelCanvas(cols * CHAR_FRAME_W, rows * CHAR_FRAME_H);
  const skin = SKIN_RAMPS[def.id] ?? SKIN_RAMPS.kai;

  for (let gIdx = 0; gIdx < GESTURES.length; gIdx++) {
    const gesture = GESTURES[gIdx];
    for (let dIdx = 0; dIdx < DIRECTIONS.length; dIdx++) {
      const dir = DIRECTIONS[dIdx];
      for (let phase = 0; phase < 2; phase++) {
        const ox = (gIdx * 2 + phase) * CHAR_FRAME_W;
        const oy = dIdx * CHAR_FRAME_H;
        drawGestureOverlay(ctx, ox, oy, gesture, dir, phase as 0 | 1, skin, def.visual.heightOffset);
      }
    }
  }

  const key = getGestureTextureKey(def.id);
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  const tex = scene.textures.addCanvas(key, canvas);
  if (!tex) return;
  for (let gIdx = 0; gIdx < GESTURES.length; gIdx++) {
    for (let dIdx = 0; dIdx < DIRECTIONS.length; dIdx++) {
      for (let phase = 0; phase < 2; phase++) {
        const frameIdx = (gIdx * 4 + dIdx) * 2 + phase;
        tex.add(
          frameIdx,
          0,
          (gIdx * 2 + phase) * CHAR_FRAME_W,
          dIdx * CHAR_FRAME_H,
          CHAR_FRAME_W,
          CHAR_FRAME_H,
        );
      }
    }
  }
}

function drawGestureOverlay(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  gesture: HandGesture,
  dir: Direction,
  phase: 0 | 1,
  skin: { shadow: string; base: string; highlight: string },
  hOff: number,
): void {
  const sy = oy + 29 - hOff;
  const lift = phase === 1 ? -2 : 0;
  const ink = PALETTE.ink;

  const drawArmSeg = (x: number, y: number, w: number, h: number) => {
    rect(ctx, x - 1, y - 1, w + 2, h + 2, ink);
    rect(ctx, x, y, w, h, skin.base);
    px(ctx, x + Math.max(0, w - 2), y + Math.max(0, h - 2), skin.highlight, 2, 2);
  };

  switch (gesture) {
    case 'point':
      if (dir === 'left') {
        drawArmSeg(ox + 9 - phase, sy + 1, 11, 3);
      } else if (dir === 'right') {
        drawArmSeg(ox + 28 + phase, sy + 1, 11, 3);
      } else {
        drawArmSeg(ox + 30, sy + 1 + lift, 8, 3);
      }
      break;

    case 'wave':
      drawArmSeg(ox + 32, sy - 10 + lift, 4, 11);
      px(ctx, ox + 32 + phase, sy - 12 + lift, skin.highlight, 3, 2);
      break;

    case 'raise_hand':
      drawArmSeg(ox + 13, sy - 11 + lift, 3, 12);
      drawArmSeg(ox + 32, sy - 9 + lift, 3, 10);
      break;

    case 'reach':
      if (dir === 'left') drawArmSeg(ox + 9, sy + 4 + phase, 10, 4);
      else if (dir === 'right') drawArmSeg(ox + 29, sy + 4 + phase, 10, 4);
      else drawArmSeg(ox + 19, sy + 6 + phase, 10, 4);
      break;

    case 'hold':
      drawArmSeg(ox + 17, sy + 6, 14, 4);
      break;

    case 'give_receive':
      if (dir === 'left') drawArmSeg(ox + 8, sy + 3 + lift, 11, 4);
      else if (dir === 'right') drawArmSeg(ox + 29, sy + 3 + lift, 11, 4);
      else drawArmSeg(ox + 15, sy + 5 + lift, 18, 4);
      break;

    case 'talk_gesture':
      drawArmSeg(ox + 11, sy + lift, 4, 6);
      drawArmSeg(ox + 33, sy - 3 - lift, 4, 6);
      break;

    case 'think_head':
      drawArmSeg(ox + 31, sy - 10 + lift, 3, 11);
      px(ctx, ox + 29, sy - 12 + lift, skin.highlight, 4, 3);
      break;

    case 'show_object':
      drawArmSeg(ox + 29, sy - 4 + lift, 8, 4);
      break;

    default:
      break;
  }
}

export function getCarriedItemOffset(
  posture: BodyPosture,
  dir: Direction,
  gesture: HandGesture,
): { x: number; y: number } {
  if (gesture === 'show_object' || gesture === 'give_receive') {
    if (dir === 'left') return { x: -13, y: -25 };
    if (dir === 'right') return { x: 13, y: -25 };
    return { x: 10, y: -28 };
  }
  if (posture === 'sit' || posture === 'crouch') {
    return { x: dir === 'left' ? -8 : 8, y: -15 };
  }
  if (dir === 'left') return { x: -9, y: -22 };
  if (dir === 'right') return { x: 9, y: -22 };
  if (dir === 'up') return { x: 8, y: -23 };
  return { x: 0, y: -21 };
}

export function drawPrimalCaveRune(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cellScale: number,
  letter: ProtoKey,
): void {
  const entry = PROTO_LEXICON[letter];
  const color = LEX_CATEGORY_COLORS[entry.category];
  let seed = letter.charCodeAt(0) * 97;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const jx = () => (rnd() - 0.5) * 1.2;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, cellScale * 0.16);
  ctx.lineCap = 'round';

  const pt = (gx: number, gy: number) => ({ x: ox + gx * cellScale, y: oy + gy * cellScale });
  const seg = (a: [number, number], b: [number, number]) => {
    const p1 = pt(a[0], a[1]);
    const p2 = pt(b[0], b[1]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  };
  const dot = (a: [number, number], r: number) => {
    const p = pt(a[0], a[1]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * cellScale, 0, Math.PI * 2);
    ctx.fill();
  };

  if (entry.category === 'survival') {
    seg([5 + jx(), 9], [7, 2]);
    seg([7, 2], [9 + jx(), 9]);
    seg([6, 6], [6, 4]);
    seg([8, 6], [8, 4]);
  } else if (entry.category === 'social') {
    dot([5, 6], 1.1);
    dot([9, 6], 1.1);
    seg([6, 6], [8, 6]);
  } else if (entry.category === 'environment') {
    seg([2, 9], [12, 9]);
    seg([5, 9], [7, 3 + jx()]);
    seg([7, 3 + jx()], [9, 9]);
  } else if (entry.category === 'action') {
    seg([4, 10], [7, 3]);
    seg([7, 3], [10, 10]);
    seg([5.5, 6], [7, 3]);
  } else if (entry.category === 'warning') {
    seg([3, 9], [6, 4]);
    seg([6, 4], [8, 8]);
    seg([8, 8], [11, 3]);
    dot([7, 6], 0.8);
  } else {
    seg([7, 2], [7, 11]);
    seg([5, 4 + jx()], [9, 4 + jx()]);
  }
  ctx.restore();
}
