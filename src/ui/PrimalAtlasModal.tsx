import React, { useEffect, useRef, useState } from 'react';
import { drawPrimalCaveRune } from '../game/art/CharacterSpriteGenerator';
import { drawCharacterPortrait, drawCountingHand } from '../game/art/PortraitRenderer';
import { FOUNDING_PAIR } from '../simulation/characters/CharacterDefinitions';
import {
  buildUtterance,
  FACIAL_EXPRESSIONS,
  LEX_CATEGORY_COLORS,
  PROTO_DIGITS,
  PROTO_KEYS,
  PROTO_LEXICON,
  ProtoDigit,
  ProtoKey,
} from '../simulation/communication/PrimalLanguage';

interface PrimalAtlasModalProps {
  open: boolean;
  onClose: () => void;
}

const DIGITS: readonly ProtoDigit[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PrimalAtlasModal: React.FC<PrimalAtlasModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const faceGridRef = useRef<HTMLCanvasElement | null>(null);
  const digitGridRef = useRef<HTMLCanvasElement | null>(null);
  const runeGridRef = useRef<HTMLCanvasElement | null>(null);
  const testerFaceRef = useRef<HTMLCanvasElement | null>(null);

  const [actionKey, setActionKey] = useState<ProtoKey>('K');
  const [resourceKey, setResourceKey] = useState<ProtoKey>('F');
  const [quantity, setQuantity] = useState<ProtoDigit>('3');
  const [exprKey, setExprKey] = useState<ProtoKey>('E');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without native closedBy="any"
    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    // 1. Render 26 Facial Expressions
    if (faceGridRef.current) {
      const canvas = faceGridRef.current;
      const cols = 7;
      const rows = 4;
      const cell = 64;
      const pad = 10;
      const labelH = 16;
      canvas.width = cols * (cell + pad) + pad;
      canvas.height = rows * (cell + labelH + pad) + pad;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const sampleChar = FOUNDING_PAIR[0];
      const offCanvas = document.createElement('canvas');
      offCanvas.width = 32;
      offCanvas.height = 32;
      const offCtx = offCanvas.getContext('2d')!;

      PROTO_KEYS.forEach((key, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ox = pad + col * (cell + pad);
        const oy = pad + row * (cell + labelH + pad);
        drawCharacterPortrait(offCtx, sampleChar, key);
        ctx.drawImage(offCanvas, ox, oy, cell, cell);
        ctx.fillStyle = '#c49d6e';
        ctx.font = 'bold 10px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${key} ${FACIAL_EXPRESSIONS[key].state}`, ox + cell / 2, oy + cell + 11);
      });
    }

    // 2. Render 0-9 Counting Hands & Tallies
    if (digitGridRef.current) {
      const canvas = digitGridRef.current;
      const cols = 5;
      const rows = 2;
      const cell = 56;
      const pad = 12;
      const labelH = 16;
      canvas.width = cols * (cell + pad) + pad;
      canvas.height = rows * (cell + labelH + pad) + pad;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      DIGITS.forEach((d, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ox = pad + col * (cell + pad);
        const oy = pad + row * (cell + labelH + pad);
        ctx.fillStyle = '#c49d6e';
        ctx.fillRect(ox, oy, cell, cell);
        drawCountingHand(ctx, ox, oy, 4, d);
        ctx.fillStyle = '#e3d8c1';
        ctx.font = 'bold 10px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${d} ${PROTO_DIGITS[d].root}`, ox + cell / 2, oy + cell + 11);
      });
    }

    // 3. Render A-Z Cave Runes
    if (runeGridRef.current) {
      const canvas = runeGridRef.current;
      const cols = 7;
      const rows = 4;
      const cell = 56;
      const pad = 10;
      const labelH = 16;
      canvas.width = cols * (cell + pad) + pad;
      canvas.height = rows * (cell + labelH + pad) + pad;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      PROTO_KEYS.forEach((key, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ox = pad + col * (cell + pad);
        const oy = pad + row * (cell + labelH + pad);
        ctx.fillStyle = '#241f1a';
        ctx.fillRect(ox, oy, cell, cell);
        drawPrimalCaveRune(ctx, ox + 2, oy + 2, 3.6, key);
        ctx.fillStyle = '#c49d6e';
        ctx.font = 'bold 10px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${key} ${PROTO_LEXICON[key].root}`, ox + cell / 2, oy + cell + 11);
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open || !testerFaceRef.current) return;
    const ctx = testerFaceRef.current.getContext('2d');
    if (!ctx) return;
    drawCharacterPortrait(ctx, FOUNDING_PAIR[0], exprKey);
  }, [open, exprKey]);

  const utterance = buildUtterance(actionKey, resourceKey, quantity);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="primal-atlas-title"
      className="pixel-panel atlas-dialog"
    >
      <div className="panel-header atlas-header">
        <h1 id="primal-atlas-title" className="atlas-title">
          Primal Tongue Atlas (A–Z &amp; 0–9)
        </h1>
        <form method="dialog">
          <button type="submit" className="pixel-btn" autoFocus>
            Close
          </button>
        </form>
      </div>

      <div className="atlas-body eon-scroll">
        <section className="atlas-section">
          <h2 className="atlas-h2">Utterance Tester</h2>
          <div className="atlas-tester">
            <div className="atlas-controls">
              <label>
                Action
                <select
                  value={actionKey}
                  onChange={(e) => setActionKey(e.target.value as ProtoKey)}
                >
                  {PROTO_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k} — {PROTO_LEXICON[k].root} ({PROTO_LEXICON[k].meaning})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Resource
                <select
                  value={resourceKey}
                  onChange={(e) => setResourceKey(e.target.value as ProtoKey)}
                >
                  {PROTO_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k} — {PROTO_LEXICON[k].root} ({PROTO_LEXICON[k].meaning})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Quantity
                <select
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value as ProtoDigit)}
                >
                  {DIGITS.map((d) => (
                    <option key={d} value={d}>
                      {d} — {PROTO_DIGITS[d].root} ({PROTO_DIGITS[d].tally})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Expression
                <select
                  value={exprKey}
                  onChange={(e) => setExprKey(e.target.value as ProtoKey)}
                >
                  {PROTO_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k} — {FACIAL_EXPRESSIONS[k].state}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="atlas-preview">
              <canvas ref={testerFaceRef} width={32} height={32} className="portrait-frame" style={{ width: 96, height: 96 }} />
              <div className="atlas-bubble">
                {utterance.raw} {PROTO_DIGITS[quantity].tally}
              </div>
              <div className="atlas-translation">{utterance.translation}</div>
            </div>
          </div>
        </section>

        <section className="atlas-section">
          <h2 className="atlas-h2">26 Facial Expressions (A–Z)</h2>
          <canvas ref={faceGridRef} className="atlas-canvas" />
        </section>

        <section className="atlas-section">
          <h2 className="atlas-h2">0–9 Counting Gestures &amp; Tallies</h2>
          <canvas ref={digitGridRef} className="atlas-canvas" />
        </section>

        <section className="atlas-section">
          <h2 className="atlas-h2">A–Z Cave Runes &amp; Lexicon</h2>
          <canvas ref={runeGridRef} className="atlas-canvas" />
          <div className="atlas-legend">
            {Object.entries(LEX_CATEGORY_COLORS).map(([cat, col]) => (
              <span key={cat}>
                <i style={{ backgroundColor: col }} /> {cat}
              </span>
            ))}
          </div>
        </section>
      </div>
    </dialog>
  );
};
