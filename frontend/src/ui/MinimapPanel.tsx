import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ViewportRect } from '../game/scenes/WorldScene';
import { AgentState, TileType, WildlifeState, WorldObjectSnapshot } from '../../../src/simulation/types';
import {
  TILE_SIZE,
  WORLD_HEIGHT_PX,
  WORLD_WIDTH_PX,
  WorldMap,
} from '../../../src/simulation/world/WorldMap';
import { minimapPointToWorld, worldRectToMinimap } from './minimapMath';

interface MinimapPanelProps {
  map: WorldMap;
  agents: readonly AgentState[];
  wildlife: readonly WildlifeState[];
  objects: readonly WorldObjectSnapshot[];
  selectedAgentId: string | null;
  viewport: ViewportRect;
  onNavigate: (worldX: number, worldY: number) => void;
}

const MINIMAP_W = 224;
const MINIMAP_H = 160;

const TILE_COLORS: Record<TileType, string> = {
  HORIZON: '#c68e49',
  CLIFF_ROOF: '#5c574d',
  CAVE_WALL: '#3b3730',
  CAVE_FLOOR: '#29231d',
  CAVE_SHADOW_FLOOR: '#1c1814',
  DIRT_PATH: '#966536',
  GRASS: '#505e27',
  DENSE_FOREST: '#36421b',
  GRASSLAND: '#788437',
  BUSHLAND: '#856b38',
  ROCKY_GROUND: '#635d52',
  ROCKY_HILL: '#7c7569',
  MUD_BANK: '#4f331d',
  SHORE: '#754b26',
  SHALLOW_WATER: '#5f8a8e',
  WATER: '#3a5960',
};

export const MinimapPanel: React.FC<MinimapPanelProps> = ({
  map,
  agents,
  wildlife,
  objects,
  selectedAgentId,
  viewport,
  onNavigate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [showDiscoveredOnly, setShowDiscoveredOnly] = useState(false);

  // Cache static terrain + biome map offscreen once per seed
  const baseTerrainCanvas = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const off = document.createElement('canvas');
    off.width = map.width;
    off.height = map.height;
    const ctx = off.getContext('2d');
    if (!ctx) return null;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        ctx.fillStyle = TILE_COLORS[map.getTile(x, y)] ?? '#505e27';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return off;
  }, [map]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    ctx.clearRect(0, 0, MINIMAP_W, MINIMAP_H);
    if (baseTerrainCanvas) {
      ctx.drawImage(baseTerrainCanvas, 0, 0, MINIMAP_W, MINIMAP_H);
    }

    const sx = MINIMAP_W / WORLD_WIDTH_PX;
    const sy = MINIMAP_H / WORLD_HEIGHT_PX;

    // Subtle unexplored shading when toggled, strictly derived from living agents' exploredCells
    if (showDiscoveredOnly) {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.65)';
      ctx.fillRect(0, 0, MINIMAP_W, MINIMAP_H);
      for (const ag of agents) {
        for (const key of Object.keys(ag.knowledge.exploredCells)) {
          const [cxStr, cyStr] = key.split(',');
          const wx = Number(cxStr) * 64;
          const wy = Number(cyStr) * 64;
          if (baseTerrainCanvas) {
            const tx = Math.max(0, Math.floor(wx / TILE_SIZE));
            const ty = Math.max(0, Math.floor(wy / TILE_SIZE));
            ctx.drawImage(
              baseTerrainCanvas,
              tx,
              ty,
              4,
              4,
              wx * sx,
              wy * sy,
              64 * sx,
              64 * sy,
            );
          }
        }
      }
    }

    // Cave entrance pins
    for (const cave of map.getCaveEntrances()) {
      const cx = Math.round(cave.x * sx);
      const cy = Math.round(cave.y * sy);
      ctx.fillStyle = '#14100c';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = '#c49d6e';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }

    // Discovered locations from living agents' personal rememberedPlaces
    const drawnPlaceIds = new Set<string>();
    for (const ag of agents) {
      for (const place of Object.values(ag.knowledge.rememberedPlaces)) {
        if (drawnPlaceIds.has(place.id)) continue;
        drawnPlaceIds.add(place.id);
        const px = Math.round(place.x * sx);
        const py = Math.round(place.y * sy);
        ctx.fillStyle =
          place.category === 'water'
            ? '#82aeb0'
            : place.category === 'cave'
              ? '#dbb788'
              : '#97a34b';
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
    }

    // Active campfires
    for (const obj of objects) {
      if (obj.kind === 'campfire' && obj.active && obj.quantity > 0) {
        const fx = Math.round(obj.x * sx);
        const fy = Math.round(obj.y * sy);
        ctx.fillStyle = '#f9e17b';
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }
    }

    // Wildlife markers (green herbivores, crimson predators)
    for (const w of wildlife) {
      if (!w.alive) continue;
      const wx = Math.round(w.x * sx);
      const wy = Math.round(w.y * sy);
      ctx.fillStyle = w.role === 'predator' ? '#e05238' : '#a7c965';
      ctx.fillRect(wx - 1, wy - 1, 3, 3);
    }

    // Agent markers
    for (const ag of agents) {
      const ax = Math.round(ag.x * sx);
      const ay = Math.round(ag.y * sy);
      const isSelected = ag.id === selectedAgentId;
      ctx.fillStyle = '#14100c';
      ctx.fillRect(ax - 3, ay - 3, 6, 6);
      ctx.fillStyle = isSelected ? '#f2a235' : '#f7edd8';
      ctx.fillRect(ax - 2, ay - 2, 4, 4);
    }

    // Camera viewport frame
    if (viewport.width > 0 && viewport.height > 0) {
      const box = worldRectToMinimap(viewport, MINIMAP_W, MINIMAP_H);
      ctx.strokeStyle = '#f2a235';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(box.x, box.y, box.width, box.height);
    }
  }, [baseTerrainCanvas, map, agents, wildlife, objects, selectedAgentId, viewport, showDiscoveredOnly]);

  const navigateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const target = minimapPointToWorld(
        clientX - rect.left,
        clientY - rect.top,
        rect.width,
        rect.height,
      );
      onNavigate(target.x, target.y);
    },
    [onNavigate],
  );

  return (
    <section className="pixel-panel eon-minimap-panel" aria-label="Interactive world minimap">
      <div className="panel-header">
        <span>Valley Map</span>
        <button
          type="button"
          className={`pixel-btn btn-xs ${showDiscoveredOnly ? 'active' : ''}`}
          onClick={() => setShowDiscoveredOnly((v) => !v)}
          title="Toggle discovered fog overlay"
        >
          {showDiscoveredOnly ? 'Explored' : 'Terrain'}
        </button>
      </div>
      <div className="minimap-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={MINIMAP_W}
          height={MINIMAP_H}
          className="minimap-canvas"
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            navigateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) {
              navigateFromPointer(e.clientX, e.clientY);
            }
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        />
      </div>
      <div className="minimap-legend">
        <span><i style={{ background: '#f2a235' }} /> Agent</span>
        <span><i style={{ background: '#a7c965' }} /> Prey</span>
        <span><i style={{ background: '#e05238' }} /> Pred</span>
        <span><i style={{ background: '#c49d6e' }} /> Cave</span>
      </div>
    </section>
  );
};
