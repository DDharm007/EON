import { TileType, WorldPoint } from '../types';

export const TILE_SIZE = 16;
export const MAP_WIDTH = 64;
export const MAP_HEIGHT = 48;
export const WORLD_WIDTH_PX = MAP_WIDTH * TILE_SIZE;
export const WORLD_HEIGHT_PX = MAP_HEIGHT * TILE_SIZE;

export const CAVE_CENTER_TILE = { x: 36, y: 20 };
export const CAVE_CENTER_PX: WorldPoint = {
  x: CAVE_CENTER_TILE.x * TILE_SIZE + TILE_SIZE / 2,
  y: CAVE_CENTER_TILE.y * TILE_SIZE + TILE_SIZE / 2,
};

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export class WorldMap {
  readonly width = MAP_WIDTH;
  readonly height = MAP_HEIGHT;
  readonly tileSize = TILE_SIZE;

  private tiles: TileType[][];
  private variants: number[][];
  private blocked: boolean[][];
  private caveFloorMask: boolean[][];
  private footprints: Array<{ x: number; y: number; angle: number; variant: number }> = [];

  constructor(seed = 4021) {
    this.tiles = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => 'GRASS' as TileType),
    );
    this.variants = Array.from({ length: this.height }, (_, y) =>
      Array.from({ length: this.width }, (__, x) => Math.floor(hash2D(x, y, seed) * 4)),
    );
    this.blocked = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => false),
    );
    this.caveFloorMask = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => false),
    );

    this.generateTerrain(seed);
  }

  private generateTerrain(seed: number): void {
    // 1. Scenic golden-ochre horizon & distant hills band across the north (y = 0..6)
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < this.width; x++) {
        this.tiles[y][x] = 'HORIZON';
      }
    }

    // 2. Terraced rocky cliffs & organic prehistoric cave in East / North-East (x: 37..61, y: 7..31)
    const lobes = [
      { cx: 45.5, cy: 19.0, rx: 8.4, ry: 7.4 }, // main hearth & living cavern
      { cx: 51.5, cy: 14.5, rx: 6.0, ry: 4.8 }, // NE sleeping alcove
      { cx: 51.0, cy: 23.0, rx: 5.5, ry: 4.4 }, // SE storage & artifact alcove
      { cx: 38.0, cy: 20.0, rx: 5.2, ry: 4.6 }, // wide west-facing cave mouth throat
    ];

    const insideChamber = (tx: number, ty: number): boolean => {
      const wobble = (hash2D(tx, ty, seed + 17) - 0.5) * 0.22;
      for (const lobe of lobes) {
        const dx = (tx - lobe.cx) / lobe.rx;
        const dy = (ty - lobe.cy) / lobe.ry;
        if (dx * dx + dy * dy <= 1.0 + wobble) {
          return true;
        }
      }
      return false;
    };

    for (let y = 7; y < 32; y++) {
      for (let x = 35; x < this.width; x++) {
        const inWestMouthCorridor = x >= 33 && x <= 39 && y >= 16 && y <= 24;
        if (insideChamber(x, y) && y >= 9 && x <= 57) {
          this.tiles[y][x] = 'CAVE_FLOOR';
          this.caveFloorMask[y][x] = true;
        } else if (inWestMouthCorridor) {
          this.tiles[y][x] = x >= 36 ? 'CAVE_FLOOR' : 'DIRT_PATH';
          if (x >= 36) {
            this.caveFloorMask[y][x] = true;
          }
        }
      }
    }

    // Smooth isolated single-tile pockets inside cave
    for (let y = 8; y < 30; y++) {
      for (let x = 35; x < 59; x++) {
        if (this.tiles[y][x] !== 'CAVE_FLOOR') {
          let floorNeighbors = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if ((dx !== 0 || dy !== 0) && this.tiles[y + dy]?.[x + dx] === 'CAVE_FLOOR') {
                floorNeighbors++;
              }
            }
          }
          if (floorNeighbors >= 6) {
            this.tiles[y][x] = 'CAVE_FLOOR';
            this.caveFloorMask[y][x] = true;
          }
        }
      }
    }

    // Surround cave interior with 3/4 rocky walls & rising terraced cliff roof (leaving west mouth open)
    for (let y = 4; y < 33; y++) {
      for (let x = 33; x < this.width; x++) {
        if (this.tiles[y][x] === 'CAVE_FLOOR') continue;
        const isMouthOpening = x <= 36 && y >= 16 && y <= 24;
        if (isMouthOpening) continue;

        const isNearFloor = this.hasNeighborType(x, y, 'CAVE_FLOOR', 1);
        const isInRidgeEnvelope = this.hasNeighborType(x, y, 'CAVE_FLOOR', 4);
        const isUpperRightCliff = x >= 40 && y >= 4 && y <= 11;

        if (isNearFloor) {
          this.tiles[y][x] = 'CAVE_WALL';
        } else if (isInRidgeEnvelope || isUpperRightCliff) {
          this.tiles[y][x] = 'CLIFF_ROOF';
        }
      }
    }

    // Natural shaded floor along inner cave walls
    for (let y = 8; y < 29; y++) {
      for (let x = 36; x < 59; x++) {
        if (this.tiles[y][x] === 'CAVE_FLOOR') {
          if (
            this.tiles[y - 1]?.[x] === 'CAVE_WALL' ||
            this.tiles[y]?.[x + 1] === 'CAVE_WALL' ||
            this.tiles[y + 1]?.[x] === 'CAVE_WALL'
          ) {
            this.tiles[y][x] = 'CAVE_SHADOW_FLOOR';
          }
        }
      }
    }

    // 3. Sweeping prehistoric river curving along the South-West & South bank (like the reference)
    for (let y = 26; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        // River boundary curves organically from (x=0, y=28) down-right to (x=34, y=47)
        const riverLineY =
          28.5 + x * 0.48 + Math.sin(x * 0.18) * 1.4 + Math.cos(x * 0.09) * 0.8;
        if (y >= riverLineY + 2.2) {
          if (this.tiles[y][x] === 'GRASS' || this.tiles[y][x] === 'DIRT_PATH') {
            this.tiles[y][x] = 'WATER';
          }
        } else if (y >= riverLineY) {
          if (this.tiles[y][x] === 'GRASS') {
            this.tiles[y][x] = 'SHORE';
          }
        }
      }
    }

    // 4. Warm sunlit terracotta clearing & footpaths from cave mouth across center to fruit grove & river
    this.paintDirtTrail(36, 20, 26, 23, 3.2); // Cave hearth apron & central clearing
    this.paintDirtTrail(26, 23, 14, 23, 2.3); // Path west toward fruit grove
    this.paintDirtTrail(14, 23, 9, 28, 1.8); // Path down to riverside shore
    this.paintDirtTrail(26, 23, 27, 35, 1.9); // Path south toward lower river bend
    this.paintDirtTrail(25, 18, 24, 13, 2.0); // Clearing up toward Great Banyan roots

    // 5. Animal footprints along central dirt trail and riverside bank
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const fx = Math.round((13 + t * 19) * TILE_SIZE + (hash2D(i, 3, seed) - 0.5) * 16);
      const fy = Math.round((27 - t * 3) * TILE_SIZE + (hash2D(i, 7, seed) - 0.5) * 18);
      const tile = this.getTileAtWorld(fx, fy);
      if (tile === 'DIRT_PATH' || tile === 'SHORE') {
        this.footprints.push({
          x: fx,
          y: fy,
          angle: -0.25 + (hash2D(i, 11, seed) - 0.5) * 0.35,
          variant: i % 2,
        });
      }
    }

    this.recomputeBaseWalkability();
  }

  private paintDirtTrail(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radius: number,
  ): void {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 2) * 0.7;
      const cy = y0 + (y1 - y0) * t + Math.cos(t * Math.PI * 1.5) * 0.5;
      const rCeil = Math.ceil(radius);
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dx = -rCeil; dx <= rCeil; dx++) {
          const tx = Math.round(cx + dx);
          const ty = Math.round(cy + dy);
          if (!this.inBounds(tx, ty)) continue;
          if (dx * dx + dy * dy <= radius * radius) {
            if (this.tiles[ty][tx] === 'GRASS') {
              this.tiles[ty][tx] = 'DIRT_PATH';
            }
          }
        }
      }
    }
  }

  private hasNeighborType(x: number, y: number, type: TileType, radius: number): boolean {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (this.inBounds(nx, ny) && this.tiles[ny][nx] === type) {
          return true;
        }
      }
    }
    return false;
  }

  recomputeBaseWalkability(): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const t = this.tiles[y][x];
        this.blocked[y][x] =
          t === 'HORIZON' || t === 'CLIFF_ROOF' || t === 'CAVE_WALL' || t === 'WATER';
      }
    }
  }

  setTileBlocked(tx: number, ty: number, value: boolean): void {
    if (this.inBounds(tx, ty)) {
      this.blocked[ty][tx] = value;
    }
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }

  getTile(tx: number, ty: number): TileType {
    if (!this.inBounds(tx, ty)) return 'CLIFF_ROOF';
    return this.tiles[ty][tx];
  }

  getVariant(tx: number, ty: number): number {
    if (!this.inBounds(tx, ty)) return 0;
    return this.variants[ty][tx];
  }

  isWalkable(tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return false;
    return !this.blocked[ty][tx];
  }

  isWorldWalkable(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / this.tileSize);
    const ty = Math.floor(wy / this.tileSize);
    return this.isWalkable(tx, ty);
  }

  isInCave(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / this.tileSize);
    const ty = Math.floor(wy / this.tileSize);
    if (!this.inBounds(tx, ty)) return false;
    return this.caveFloorMask[ty][tx];
  }

  getTileAtWorld(wx: number, wy: number): TileType {
    return this.getTile(Math.floor(wx / this.tileSize), Math.floor(wy / this.tileSize));
  }

  tileToWorldCenter(tx: number, ty: number): WorldPoint {
    return {
      x: tx * this.tileSize + this.tileSize / 2,
      y: ty * this.tileSize + this.tileSize / 2,
    };
  }

  worldToTile(wx: number, wy: number): { x: number; y: number } {
    return {
      x: Math.max(0, Math.min(this.width - 1, Math.floor(wx / this.tileSize))),
      y: Math.max(0, Math.min(this.height - 1, Math.floor(wy / this.tileSize))),
    };
  }

  getFootprints(): ReadonlyArray<{ x: number; y: number; angle: number; variant: number }> {
    return this.footprints;
  }
}
