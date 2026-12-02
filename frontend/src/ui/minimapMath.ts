import { WORLD_HEIGHT_PX, WORLD_WIDTH_PX } from '../../../src/simulation/world/WorldMap';

export function minimapPointToWorld(
  localX: number,
  localY: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const nx = Math.max(0, Math.min(1, localX / Math.max(1, width)));
  const ny = Math.max(0, Math.min(1, localY / Math.max(1, height)));
  return {
    x: nx * WORLD_WIDTH_PX,
    y: ny * WORLD_HEIGHT_PX,
  };
}

export function worldRectToMinimap(
  rect: { x: number; y: number; width: number; height: number },
  minimapW: number,
  minimapH: number,
): { x: number; y: number; width: number; height: number } {
  const sx = minimapW / WORLD_WIDTH_PX;
  const sy = minimapH / WORLD_HEIGHT_PX;
  const vx = Math.max(0, rect.x * sx);
  const vy = Math.max(0, rect.y * sy);
  return {
    x: vx,
    y: vy,
    width: Math.max(6, Math.min(minimapW - vx, rect.width * sx)),
    height: Math.max(6, Math.min(minimapH - vy, rect.height * sy)),
  };
}
