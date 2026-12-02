import { WorldPoint } from '../types';
import { WorldMap } from '../world/WorldMap';

interface TileCoord {
  x: number;
  y: number;
}

const DIRS: ReadonlyArray<{ dx: number; dy: number; cost: number }> = [
  { dx: 1, dy: 0, cost: 1 },
  { dx: -1, dy: 0, cost: 1 },
  { dx: 0, dy: 1, cost: 1 },
  { dx: 0, dy: -1, cost: 1 },
  { dx: 1, dy: 1, cost: Math.SQRT2 },
  { dx: 1, dy: -1, cost: Math.SQRT2 },
  { dx: -1, dy: 1, cost: Math.SQRT2 },
  { dx: -1, dy: -1, cost: Math.SQRT2 },
];

export class Pathfinder {
  private readonly map: WorldMap;
  private readonly totalCells: number;
  private readonly gScore: Float32Array;
  private readonly fScore: Float32Array;
  private readonly cameFrom: Int32Array;
  private readonly closedGen: Uint32Array;
  private readonly seenGen: Uint32Array;
  private readonly openGen: Uint32Array;
  private readonly heap: number[] = [];
  private searchGen = 0;

  constructor(map: WorldMap) {
    this.map = map;
    this.totalCells = map.width * map.height;
    this.gScore = new Float32Array(this.totalCells);
    this.fScore = new Float32Array(this.totalCells);
    this.cameFrom = new Int32Array(this.totalCells);
    this.closedGen = new Uint32Array(this.totalCells);
    this.seenGen = new Uint32Array(this.totalCells);
    this.openGen = new Uint32Array(this.totalCells);
  }

  findPath(startWorld: WorldPoint, goalWorld: WorldPoint): WorldPoint[] {
    const start = this.map.worldToTile(startWorld.x, startWorld.y);
    let goal = this.map.worldToTile(goalWorld.x, goalWorld.y);

    if (!this.map.isWalkable(start.x, start.y)) {
      const safeStart = this.findNearestWalkableTile(start.x, start.y);
      if (!safeStart) return [];
      start.x = safeStart.x;
      start.y = safeStart.y;
    }

    if (!this.map.isWalkable(goal.x, goal.y)) {
      const safeGoal = this.findNearestWalkableTile(goal.x, goal.y, start);
      if (!safeGoal) return [];
      goal = safeGoal;
    }

    if (start.x === goal.x && start.y === goal.y) {
      return [this.map.tileToWorldCenter(goal.x, goal.y)];
    }

    if (++this.searchGen >= 0xfffffffe) {
      this.closedGen.fill(0);
      this.seenGen.fill(0);
      this.openGen.fill(0);
      this.searchGen = 1;
    }
    const gen = this.searchGen;

    const w = this.map.width;
    const total = this.totalCells;
    const gScore = this.gScore;
    const fScore = this.fScore;
    const cameFrom = this.cameFrom;
    const closedGen = this.closedGen;
    const seenGen = this.seenGen;
    const openGen = this.openGen;
    const heap = this.heap;
    heap.length = 0;

    const idx = (x: number, y: number) => y * w + x;
    const startIdx = idx(start.x, start.y);
    const goalIdx = idx(goal.x, goal.y);

    seenGen[startIdx] = gen;
    cameFrom[startIdx] = -1;
    gScore[startIdx] = 0;
    fScore[startIdx] = this.octile(start.x, start.y, goal.x, goal.y);
    heap.push(startIdx);
    openGen[startIdx] = gen;

    const pushHeap = (node: number) => {
      heap.push(node);
      let i = heap.length - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (fScore[heap[parent]] <= fScore[heap[i]]) break;
        const tmp = heap[parent];
        heap[parent] = heap[i];
        heap[i] = tmp;
        i = parent;
      }
    };

    const popHeap = (): number => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        const n = heap.length;
        while (true) {
          let smallest = i;
          const left = i * 2 + 1;
          const right = i * 2 + 2;
          if (left < n && fScore[heap[left]] < fScore[heap[smallest]]) smallest = left;
          if (right < n && fScore[heap[right]] < fScore[heap[smallest]]) smallest = right;
          if (smallest === i) break;
          const tmp = heap[i];
          heap[i] = heap[smallest];
          heap[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    };

    let iterations = 0;
    const maxIterations = total * 2;

    while (heap.length > 0 && iterations++ < maxIterations) {
      const current = popHeap();
      openGen[current] = 0;

      if (current === goalIdx) {
        const rawTiles = this.reconstruct(cameFrom, current, w);
        const smoothed = this.smoothTilePath(rawTiles);
        return smoothed.map((t) => this.map.tileToWorldCenter(t.x, t.y));
      }

      closedGen[current] = gen;
      const cx = current % w;
      const cy = Math.floor(current / w);

      for (const dir of DIRS) {
        const nx = cx + dir.dx;
        const ny = cy + dir.dy;
        if (!this.map.isWalkable(nx, ny)) continue;

        // Prevent diagonal corner cutting across solid wall/boulder corners
        if (dir.dx !== 0 && dir.dy !== 0) {
          if (!this.map.isWalkable(cx + dir.dx, cy) || !this.map.isWalkable(cx, cy + dir.dy)) {
            continue;
          }
        }

        const nIdx = idx(nx, ny);
        if (closedGen[nIdx] === gen) continue;

        const stepCost = dir.cost * this.map.getTraversalCost(nx, ny);
        const tentativeG = gScore[current] + stepCost;
        const prevG = seenGen[nIdx] === gen ? gScore[nIdx] : Infinity;
        if (tentativeG < prevG) {
          seenGen[nIdx] = gen;
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + this.octile(nx, ny, goal.x, goal.y);
          if (openGen[nIdx] !== gen) {
            pushHeap(nIdx);
            openGen[nIdx] = gen;
          }
        }
      }
    }

    return [];
  }

  findNearestWalkableTile(
    tx: number,
    ty: number,
    preferToward?: TileCoord,
    excludeTiles?: Set<string>,
  ): TileCoord | null {
    const candidates: TileCoord[] = [];
    for (let radius = 0; radius <= 6; radius++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const nx = tx + dx;
          const ny = ty + dy;
          if (!this.map.isWalkable(nx, ny)) continue;
          if (excludeTiles && excludeTiles.has(`${nx},${ny}`)) continue;
          candidates.push({ x: nx, y: ny });
        }
      }
      if (candidates.length > 0) {
        if (!preferToward) {
          return candidates[0];
        }
        candidates.sort((a, b) => {
          const da = Math.hypot(a.x - preferToward.x, a.y - preferToward.y);
          const db = Math.hypot(b.x - preferToward.x, b.y - preferToward.y);
          return da - db;
        });
        return candidates[0];
      }
    }
    return null;
  }

  private octile(x0: number, y0: number, x1: number, y1: number): number {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  }

  private reconstruct(cameFrom: Int32Array, current: number, width: number): TileCoord[] {
    const path: TileCoord[] = [];
    let curr = current;
    while (curr !== -1) {
      path.push({ x: curr % width, y: Math.floor(curr / width) });
      curr = cameFrom[curr];
    }
    path.reverse();
    // Drop the starting tile if there are subsequent steps
    if (path.length > 1) {
      path.shift();
    }
    return path;
  }

  private smoothTilePath(tiles: TileCoord[]): TileCoord[] {
    if (tiles.length <= 2) return tiles;
    const result: TileCoord[] = [];
    let anchor = 0;
    result.push(tiles[0]);

    while (anchor < tiles.length - 1) {
      let furthest = anchor + 1;
      for (let probe = tiles.length - 1; probe > anchor + 1; probe--) {
        if (this.hasTileLineOfSight(tiles[anchor], tiles[probe])) {
          furthest = probe;
          break;
        }
      }
      result.push(tiles[furthest]);
      anchor = furthest;
    }

    return result;
  }

  private hasTileLineOfSight(a: TileCoord, b: TileCoord): boolean {
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
    if (steps === 0) return true;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      // Check slightly padded tile neighborhood so smoothed lines never graze wall corners
      const tx0 = Math.floor(x + 0.15);
      const tx1 = Math.floor(x - 0.15);
      const ty0 = Math.floor(y + 0.15);
      const ty1 = Math.floor(y - 0.15);
      if (
        !this.map.isWalkable(tx0, ty0) ||
        !this.map.isWalkable(tx1, ty0) ||
        !this.map.isWalkable(tx0, ty1) ||
        !this.map.isWalkable(tx1, ty1)
      ) {
        return false;
      }
    }
    return true;
  }
}
