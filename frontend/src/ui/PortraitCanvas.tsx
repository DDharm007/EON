import React, { useEffect, useRef } from 'react';
import { drawCharacterPortrait } from '../game/art/PortraitRenderer';
import { ProtoKey } from '../../../src/simulation/communication/PrimalLanguage';
import { CharacterVisualProfile } from '../../../src/simulation/types';

interface PortraitCanvasProps {
  characterId: string;
  visual: CharacterVisualProfile;
  expressionKey: ProtoKey;
  expressionState?: string;
  size: number;
}

export const PortraitCanvas: React.FC<PortraitCanvasProps> = ({
  characterId,
  visual,
  expressionKey,
  expressionState,
  size,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCharacterPortrait(ctx, { id: characterId, visual }, expressionKey);
  }, [characterId, visual, expressionKey]);

  return (
    <canvas
      ref={canvasRef}
      width={32}
      height={32}
      style={{ width: size, height: size }}
      className="portrait-frame"
      aria-label={`${characterId} portrait (${expressionState ?? expressionKey})`}
    />
  );
};
