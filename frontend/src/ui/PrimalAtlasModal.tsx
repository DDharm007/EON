import React, { useEffect, useMemo, useRef, useState } from 'react';
import { drawPrimalCaveRune } from '../game/art/CharacterSpriteGenerator';
import { drawCharacterPortrait, drawCountingHand } from '../game/art/PortraitRenderer';
import { FOUNDING_PAIR } from '../../../src/simulation/characters/CharacterDefinitions';
import {
  buildUtterance,
  FACIAL_EXPRESSIONS,
  LEX_CATEGORY_COLORS,
  PROTO_DIGITS,
  PROTO_KEYS,
  PROTO_LEXICON,
  ProtoDigit,
  ProtoKey,
} from '../../../src/simulation/communication/PrimalLanguage';
import { AgentState, CommunicationRecord } from '../../../src/simulation/types';

interface PrimalAtlasModalProps {
  open: boolean;
  agents: readonly AgentState[];
  communicationLog: readonly CommunicationRecord[];
  onClose: () => void;
}

const DIGITS: readonly ProtoDigit[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PrimalAtlasModal: React.FC<PrimalAtlasModalProps> = ({
  open,
  agents,
  communicationLog,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const faceGridRef = useRef<HTMLCanvasElement | null>(null);
  const digitGridRef = useRef<HTMLCanvasElement | null>(null);
  const runeGridRef = useRef<HTMLCanvasElement | null>(null);
  const testerFaceRef = useRef<HTMLCanvasElement | null>(null);

  const [viewTab, setViewTab] = useState<'emergent' | 'reference'>('emergent');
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
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose]);

  useEffect(() => {
    if (!open || viewTab !== 'reference') return;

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
  }, [open, viewTab]);

  useEffect(() => {
    if (!open || viewTab !== 'reference' || !testerFaceRef.current) return;
    const ctx = testerFaceRef.current.getContext('2d');
    if (!ctx) return;
    drawCharacterPortrait(ctx, FOUNDING_PAIR[0], exprKey);
  }, [open, viewTab, exprKey]);

  const commAnalytics = useMemo(() => {
    const soundFreq = new Map<string, number>();
    const exprFreq = new Map<string, number>();
    const pairFreq = new Map<string, number>();

    for (const ag of agents) {
      for (const [sound, cnt] of Object.entries(ag.knowledge.vocalCounts)) {
        soundFreq.set(sound, (soundFreq.get(sound) ?? 0) + cnt);
      }
      const ek = `${ag.expressionKey} (${ag.expressionState})`;
      exprFreq.set(ek, (exprFreq.get(ek) ?? 0) + 1);
    }

    for (const rec of communicationLog) {
      const ek = `${rec.expressionKey} (${FACIAL_EXPRESSIONS[rec.expressionKey]?.state ?? rec.expressionKey})`;
      exprFreq.set(ek, (exprFreq.get(ek) ?? 0) + 1);
      if (rec.listenerName) {
        const pk = `${rec.speakerName} ↔ ${rec.listenerName}`;
        pairFreq.set(pk, (pairFreq.get(pk) ?? 0) + 1);
      }
    }

    const sounds = Array.from(soundFreq.entries()).sort((a, b) => b[1] - a[1]);
    const repeatedSignals = sounds.filter(([, count]) => count >= 2);
    const expressions = Array.from(exprFreq.entries()).sort((a, b) => b[1] - a[1]);
    const patterns = Array.from(pairFreq.entries()).sort((a, b) => b[1] - a[1]);

    return { sounds, repeatedSignals, expressions, patterns };
  }, [agents, communicationLog]);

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
          Primal Tongue Atlas · Emergent Communication
        </h1>
        <form method="dialog">
          <button type="submit" className="pixel-btn" autoFocus>
            Close
          </button>
        </form>
      </div>

      <div className="discovery-tier-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={viewTab === 'emergent'}
          className={`pixel-btn ${viewTab === 'emergent' ? 'active' : ''}`}
          onClick={() => setViewTab('emergent')}
        >
          Live Emergent Language ({communicationLog.length} signals)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewTab === 'reference'}
          className={`pixel-btn ${viewTab === 'reference' ? 'active' : ''}`}
          onClick={() => setViewTab('reference')}
        >
          Primal Codex &amp; Utterance Tester
        </button>
      </div>

      <div className="atlas-body eon-scroll">
        {viewTab === 'emergent' ? (
          <>
            <section className="atlas-section">
              <h2 className="atlas-h2">1. Discovered Sounds ({commAnalytics.sounds.length})</h2>
              {commAnalytics.sounds.length === 0 ? (
                <div className="discovery-empty">
                  No vocalizations produced yet — agents have not signaled or reacted vocally.
                </div>
              ) : (
                <div className="inspector-tag-list">
                  {commAnalytics.sounds.map(([sound, count]) => (
                    <span key={sound} className="inspector-tag">
                      &ldquo;{sound}&rdquo; ×{count}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <section className="atlas-section">
              <h2 className="atlas-h2">2. Known Expressions Observed ({commAnalytics.expressions.length})</h2>
              <div className="inspector-tag-list">
                {commAnalytics.expressions.map(([expr, count]) => (
                  <span key={expr} className="inspector-tag">
                    {expr} ({count})
                  </span>
                ))}
              </div>
            </section>

            <section className="atlas-section">
              <h2 className="atlas-h2">3. Agent-Specific Vocabulary</h2>
              <div className="discovery-grid">
                {agents.map((ag) => {
                  const words = Object.entries(ag.knowledge.discoveredWords);
                  return (
                    <div key={ag.id} className="discovery-card">
                      <div className="discovery-card-top">
                        <strong>{ag.name}</strong>
                        <span className="discovery-cat-pill">{words.length} proto-words</span>
                      </div>
                      {words.length === 0 ? (
                        <div className="discovery-card-detail">
                          No shared proto-vocabulary learned yet.
                        </div>
                      ) : (
                        <div className="inspector-tag-list">
                          {words.map(([concept, pKey]) => (
                            <span key={concept} className="inspector-tag tag-good">
                              {PROTO_LEXICON[pKey]?.root ?? pKey} → {concept.replace(/^.*:/, '')}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="atlas-section">
              <h2 className="atlas-h2">4. Repeated Signals &amp; Communication Patterns</h2>
              <div className="discovery-grid">
                <div className="discovery-card">
                  <div className="discovery-card-top">
                    <strong>Repeated Signals (2+ uses)</strong>
                  </div>
                  {commAnalytics.repeatedSignals.length === 0 ? (
                    <div className="discovery-card-detail">No repeated signal patterns yet.</div>
                  ) : (
                    <div className="inspector-tag-list">
                      {commAnalytics.repeatedSignals.map(([s, c]) => (
                        <span key={s} className="inspector-tag">
                          {s}: {c}x
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="discovery-card">
                  <div className="discovery-card-top">
                    <strong>Active Speaker–Listener Pairs</strong>
                  </div>
                  {commAnalytics.patterns.length === 0 ? (
                    <div className="discovery-card-detail">No recurring pair exchanges yet.</div>
                  ) : (
                    <div className="inspector-tag-list">
                      {commAnalytics.patterns.map(([pair, c]) => (
                        <span key={pair} className="inspector-tag">
                          {pair} ({c}x)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="atlas-section">
              <h2 className="atlas-h2">5. Observed Communication Log ({communicationLog.length})</h2>
              {communicationLog.length === 0 ? (
                <div className="discovery-empty">
                  No direct peer-to-peer signals observed yet.
                </div>
              ) : (
                <div className="comm-log-list">
                  {communicationLog.slice(0, 30).map((rec) => (
                    <div key={rec.id} className="comm-log-row">
                      <span className="event-time">[{rec.timeFormatted}]</span>
                      <strong>{rec.speakerName}</strong>
                      {rec.listenerName ? ` → ${rec.listenerName}` : ''}:{' '}
                      <span className="comm-sound">&ldquo;{rec.rawSound}&rdquo;</span>
                      {rec.translation ? ` (${rec.translation})` : ''}{' '}
                      <span className="comm-expr">[{rec.expressionKey}]</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <section className="atlas-section">
              <h2 className="atlas-h2">Utterance Tester (Codex Sandbox)</h2>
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
                  <canvas
                    ref={testerFaceRef}
                    width={32}
                    height={32}
                    className="portrait-frame"
                    style={{ width: 96, height: 96 }}
                  />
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
          </>
        )}
      </div>
    </dialog>
  );
};
