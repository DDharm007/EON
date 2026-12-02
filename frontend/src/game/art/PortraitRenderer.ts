import {
  FACIAL_EXPRESSIONS,
  LEX_CATEGORY_COLORS,
  PROTO_LEXICON,
  ProtoDigit,
  ProtoKey,
} from '../../../../src/simulation/communication/PrimalLanguage';
import { CharacterDefinition } from '../../../../src/simulation/types';
import { HAIR_RAMPS, PALETTE, SKIN_RAMPS, px, rect } from './palette';

/**
 * Draws a crisp 32x32 ape-like early human ancestor portrait with sloping skull,
 * heavy brow ridge, broad nose, strong chinless jaw, coarse body hair, and live
 * 26-state Primal expression.
 */
export function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  char: Pick<CharacterDefinition, 'id' | 'visual'>,
  expressionKey: ProtoKey,
): void {
  ctx.imageSmoothingEnabled = false;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  rect(ctx, 0, 0, w, h, PALETTE.charcoalDeep);
  rect(ctx, 1, 1, w - 2, h - 2, PALETTE.charcoalLight);

  const skin = SKIN_RAMPS[char.id] ?? SKIN_RAMPS.kai;
  const hair = HAIR_RAMPS[char.id] ?? HAIR_RAMPS.kai;
  const spec = FACIAL_EXPRESSIONS[expressionKey] ?? FACIAL_EXPRESSIONS.I;
  const ink = PALETTE.ink;

  const tiltX = spec.tilt === 'left' ? -1 : spec.tilt === 'right' ? 1 : 0;
  const tiltY = spec.tilt === 'up' ? -1 : spec.tilt === 'down' || spec.tilt === 'slump' ? 1 : 0;

  const scale = w / 32;
  ctx.save();
  ctx.scale(scale, scale);

  // Broad hunched furry hominin shoulders (no clothing!)
  const shoulderW = char.visual.build === 'strong' ? 24 : char.visual.build === 'lean' ? 18 : 20;
  const sx = Math.floor((32 - shoulderW) / 2);
  rect(ctx, sx - 1, 22, shoulderW + 2, 10, ink);
  rect(ctx, sx, 23, shoulderW, 9, hair.base);
  px(ctx, sx, 23, hair.highlight, Math.floor(shoulderW / 2), 3);
  // Bare leathery chest center patch
  rect(ctx, 12, 26, 8, 6, skin.base);
  px(ctx, 13, 26, skin.highlight, 5, 2);

  // Thick muscular neck
  rect(ctx, 12, 19, 8, 4, hair.shadow);

  // Sloping smaller cranium & broad heavy jaw (no pointed chin)
  const headW = char.visual.build === 'strong' ? 16 : char.visual.build === 'lean' ? 14 : 15;
  const hx = Math.floor((32 - headW) / 2) + tiltX;
  const hy = 7 + tiltY;

  rect(ctx, hx - 1, hy, headW + 2, 14, ink);
  rect(ctx, hx, hy - 1, headW, 16, ink);
  // Ears
  px(ctx, hx - 2, hy + 5, ink, 2, 4);
  px(ctx, hx - 1, hy + 6, skin.shadow, 1, 2);
  px(ctx, hx + headW, hy + 5, ink, 2, 4);
  px(ctx, hx + headW, hy + 6, skin.shadow, 1, 2);

  // Skin + heavy protruding brow ridge
  rect(ctx, hx, hy, headW, 14, skin.base);
  px(ctx, hx + 1, hy + 3, skin.highlight, headW - 2, 2); // heavy brow bone
  px(ctx, hx + 1, hy + 5, skin.shadow, headW - 2, 1); // deep brow shadow
  px(ctx, hx, hy + 5, skin.highlight, 2, 6);
  px(ctx, hx + 1, hy + 12, skin.shadow, headW - 2, 2);

  // Coarse ape-like hair crown & cheek whiskers
  rect(ctx, hx - 1, hy - 2, headW + 2, 4, ink);
  rect(ctx, hx + 1, hy - 1, headW - 2, 3, hair.base);
  px(ctx, hx + 2, hy - 1, hair.highlight, Math.max(3, headW - 6), 1);
  px(ctx, hx, hy + 3, hair.base, 2, 8);
  px(ctx, hx + headW - 2, hy + 3, hair.base, 2, 8);
  if (char.visual.hasBeard) {
    rect(ctx, hx + 1, hy + 11, headW - 2, 3, hair.shadow);
  }

  // Broad flat nose
  px(ctx, 14 + tiltX, hy + 7, skin.shadow, 4, 2);
  px(ctx, 15 + tiltX, hy + 7, skin.highlight, 2, 1);
  px(ctx, 14 + tiltX, hy + 9, ink, 1, 1);
  px(ctx, 17 + tiltX, hy + 9, ink, 1, 1);

  // Spec-driven eyes, brows, mouth
  const lx = 11 + tiltX;
  const rx = 18 + tiltX;
  const browY = hy + 3;
  const eyeY = hy + 5;
  const mouthY = hy + 11;
  const pupil = PALETTE.eyePupil;
  const white = PALETTE.eyeWhite;
  const mouthC = PALETTE.mouthDark;
  const mouthIn = PALETTE.mouthInner;

  if (spec.brows === 'raised' || spec.brows === 'arched') {
    px(ctx, lx, browY - 1, hair.shadow, 3, 1);
    px(ctx, rx, browY - 1, hair.shadow, 3, 1);
  } else if (spec.brows === 'furrowed' || spec.brows === 'angled-down') {
    px(ctx, lx, browY, hair.shadow, 2, 1);
    px(ctx, lx + 2, browY + 1, hair.shadow, 1, 1);
    px(ctx, rx, browY + 1, hair.shadow, 1, 1);
    px(ctx, rx + 1, browY, hair.shadow, 2, 1);
  } else if (spec.brows === 'asymmetric-raised') {
    px(ctx, lx, browY - 1, hair.shadow, 3, 1);
    px(ctx, rx, browY + 1, hair.shadow, 3, 1);
  } else {
    px(ctx, lx, browY, hair.shadow, 3, 1);
    px(ctx, rx, browY, hair.shadow, 3, 1);
  }

  for (const [ex, isR] of [
    [lx, false],
    [rx, true],
  ] as const) {
    if (spec.eyes === 'closed' || spec.eyes === 'closed-happy') {
      px(ctx, ex, eyeY + 1, pupil, 3, 1);
    } else if (spec.eyes === 'narrow') {
      px(ctx, ex, eyeY + 1, white, 3, 1);
      px(ctx, ex + 1, eyeY + 1, pupil, 2, 1);
    } else if (spec.eyes === 'droopy' || spec.eyes === 'half') {
      px(ctx, ex, eyeY, skin.shadow, 3, 1);
      px(ctx, ex, eyeY + 1, white, 3, 1);
      px(ctx, ex + 1, eyeY + 1, pupil, 2, 1);
    } else if (spec.eyes === 'wide-small-pupil') {
      px(ctx, ex, eyeY - 1, white, 3, 3);
      px(ctx, ex + 1, eyeY, pupil, 1, 1);
    } else if (spec.eyes === 'scanning' || spec.eyes === 'asymmetric') {
      px(ctx, ex, eyeY, white, 3, 2);
      px(ctx, ex + (isR ? 0 : 2), eyeY, pupil, 1, 2);
    } else {
      px(ctx, ex, eyeY, white, 3, 2);
      px(ctx, ex + 1, eyeY, pupil, 2, 2);
      px(ctx, ex + 1, eyeY, white, 1, 1);
    }
  }

  if (spec.mouth === 'smile') {
    px(ctx, 13 + tiltX, mouthY, mouthC, 1, 1);
    px(ctx, 14 + tiltX, mouthY + 1, mouthC, 4, 1);
    px(ctx, 18 + tiltX, mouthY, mouthC, 1, 1);
  } else if (spec.mouth === 'open-smile') {
    px(ctx, 13 + tiltX, mouthY, mouthC, 6, 1);
    px(ctx, 14 + tiltX, mouthY + 1, mouthIn, 4, 1);
  } else if (spec.mouth === 'frown') {
    px(ctx, 13 + tiltX, mouthY + 1, mouthC, 1, 1);
    px(ctx, 14 + tiltX, mouthY, mouthC, 4, 1);
    px(ctx, 18 + tiltX, mouthY + 1, mouthC, 1, 1);
  } else if (spec.mouth === 'open-oval' || spec.mouth === 'yawn' || spec.mouth === 'slack-open') {
    px(ctx, 14 + tiltX, mouthY, mouthC, 4, 2);
    px(ctx, 15 + tiltX, mouthY, mouthIn, 2, 1);
  } else if (spec.mouth === 'small-o' || spec.mouth === 'open-small') {
    px(ctx, 15 + tiltX, mouthY, mouthC, 2, 2);
  } else if (spec.mouth === 'smirk') {
    px(ctx, 14 + tiltX, mouthY + 1, mouthC, 2, 1);
    px(ctx, 16 + tiltX, mouthY, mouthC, 2, 1);
  } else if (spec.mouth === 'clenched') {
    px(ctx, 14 + tiltX, mouthY, white, 4, 1);
    px(ctx, 13 + tiltX, mouthY, mouthC, 1, 1);
    px(ctx, 18 + tiltX, mouthY, mouthC, 1, 1);
  } else {
    px(ctx, 14 + tiltX, mouthY, mouthC, 4, 1);
  }

  const catColor = LEX_CATEGORY_COLORS[PROTO_LEXICON[expressionKey]?.category ?? 'identity'];
  px(ctx, 27, 2, PALETTE.ink, 4, 4);
  px(ctx, 28, 3, catColor, 2, 2);

  ctx.restore();
}

export function drawCountingHand(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cellScale: number,
  digit: ProtoDigit,
): void {
  const n = Number(digit);
  const ink = PALETTE.ink;
  const skin = '#bd835b';
  const r = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x * cellScale, oy + y * cellScale, w * cellScale, h * cellScale);
  };

  r(5, 4, 4, 4, skin);
  const fingers = Math.min(n, 5);
  for (let i = 0; i < fingers; i++) {
    r(4 + Math.floor(i * 1.3), 1, 1, 3, skin);
  }
  if (n > 5) {
    r(10, 6, 3, 3, skin);
    for (let i = 0; i < n - 5; i++) {
      r(10 + i, 4, 1, 2, skin);
    }
  }
  const tallyY = 10;
  const full = Math.min(n, 5);
  for (let i = 0; i < full; i++) {
    r(3 + i * 2, tallyY, 1, 3, ink);
  }
  if (n >= 5) {
    r(3, tallyY + 1, 8, 1, ink);
  }
  if (n > 5) {
    for (let i = 0; i < n - 5; i++) {
      r(3 + i * 2, tallyY + 4, 1, 2, ink);
    }
  }
}
