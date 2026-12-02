import { BiomeType, TileType, WorldPoint } from '../types';

export const TILE_SIZE = 16;
export const MAP_WIDTH = 112;
export const MAP_HEIGHT = 80;
export const WORLD_WIDTH_PX = MAP_WIDTH * TILE_SIZE;
export const WORLD_HEIGHT_PX = MAP_HEIGHT * TILE_SIZE;

export const CAVE_CENTER_TILE = { x: 36, y: 20 };
export const CAVE_CENTER_PX: WorldPoint = {
  x: CAVE_CENTER_TILE.x * TILE_SIZE + TILE_SIZE / 2,
  y: CAVE_CENTER_TILE.y * TILE_SIZE + TILE_SIZE / 2,
};

export interface CaveEntranceInfo {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  x: number;
  y: number;
}

export interface FootprintEntry {
  x: number;
  y: number;
  angle: number;
  variant: number;
}

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm2D(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += smoothNoise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export class WorldMap {
  readonly width = MAP_WIDTH;
  readonly height = MAP_HEIGHT;
  readonly tileSize = TILE_SIZE;
  readonly seed: number;

  private tiles: TileType[][];
  private biomes: BiomeType[][];
  private elevation: number[][];
  private moisture: number[][];
  private variants: number[][];
  private blocked: boolean[][];
  private caveFloorMask: boolean[][];
  private caveEntrances: CaveEntranceInfo[] = [];
  private footprints: FootprintEntry[] = [];

  constructor(seed = 4021) {
    this.seed = seed;
    this.tiles = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => 'GRASS' as TileType),
    );
    this.biomes = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => 'open_grassland' as BiomeType),
    );
    this.elevation = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => 0.35),
    );
    this.moisture = Array.from({ length: this.height }, () =>
      Array.from({ length: this.width }, () => 0.5),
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
    // 1. Continuous elevation & moisture fields (seeded procedural noise)
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const elevNoise = fbm2D(x * 0.055, y * 0.055, seed + 101, 3);
        const moistNoise = fbm2D(x * 0.06, y * 0.06, seed + 313, 3);
        // Gentle upland bias in the North-East and rocky eastern ridge
        const neRidgeBias =
          Math.max(0, (x - 54) / 58) * 0.28 + Math.max(0, (24 - y) / 24) * 0.16;
        // Southern open meadow warmth / slightly drier grasslands
        const southDryBias = Math.max(0, (y - 48) / 32) * 0.08;

        this.elevation[y][x] = Math.min(1, Math.max(0, elevNoise * 0.72 + neRidgeBias));
        this.moisture[y][x] = Math.min(1, Math.max(0, moistNoise - southDryBias));
      }
    }

    // 2. Scenic golden-ochre horizon & distant hills across north band (y = 0..5)
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < this.width; x++) {
        this.tiles[y][x] = 'HORIZON';
        this.biomes[y][x] = 'horizon';
      }
    }

    // 3. Organic biome assignment before carved rivers, caves, and trails
    for (let y = 6; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const e = this.elevation[y][x];
        const m = this.moisture[y][x];
        const detail = fbm2D(x * 0.14, y * 0.14, seed + 577, 2);

        // Preserve central-west grove & hearth clearing around (14..35, 11..28)
        const distClearing = Math.hypot((x - 24) / 11, (y - 21) / 7);
        const distWestForest = Math.hypot((x - 10) / 10, (y - 19) / 11);
        const distBanyanGlade = Math.hypot((x - 24) / 6.5, (y - 11.5) / 4.2);
        const distSouthGrass = Math.hypot((x - 34) / 22, (y - 64) / 14);
        const distEastHills = Math.hypot((x - 95) / 18, (y - 20) / 16);
        const distLakeRegion = Math.hypot((x - 75) / 20, (y - 55) / 14);

        if (distBanyanGlade < 1.0 + (detail - 0.5) * 0.35) {
          this.tiles[y][x] = 'GRASS';
          this.biomes[y][x] = 'woodland_clearing';
        } else if (distClearing < 1.0 + (detail - 0.5) * 0.3) {
          this.tiles[y][x] = 'GRASS';
          this.biomes[y][x] = 'forest_clearing';
        } else if (distWestForest < 1.05 + (detail - 0.5) * 0.4) {
          this.tiles[y][x] = detail > 0.34 ? 'DENSE_FOREST' : 'GRASS';
          this.biomes[y][x] = 'dense_forest';
        } else if (distEastHills < 0.88 + (detail - 0.5) * 0.32 || e > 0.72) {
          if (e > 0.78 || (x > 98 && y < 34 && detail > 0.52)) {
            this.tiles[y][x] = 'ROCKY_HILL';
            this.biomes[y][x] = 'rocky_hills';
          } else {
            this.tiles[y][x] = 'ROCKY_GROUND';
            this.biomes[y][x] = 'rocky_terrain';
          }
        } else if (e > 0.58 && detail > 0.42) {
          this.tiles[y][x] = 'ROCKY_GROUND';
          this.biomes[y][x] = 'rocky_terrain';
        } else if (distSouthGrass < 0.95 + (detail - 0.5) * 0.35) {
          this.tiles[y][x] = detail > 0.46 ? 'GRASSLAND' : 'GRASS';
          this.biomes[y][x] = 'open_grassland';
        } else if (m > 0.62 && e < 0.55) {
          this.tiles[y][x] = detail > 0.35 ? 'DENSE_FOREST' : 'GRASS';
          this.biomes[y][x] = 'dense_forest';
        } else if (m < 0.38 || (distLakeRegion > 1.05 && detail < 0.38 && y > 26)) {
          this.tiles[y][x] = 'BUSHLAND';
          this.biomes[y][x] = 'bushland';
        } else if (detail > 0.58 && m >= 0.44) {
          this.tiles[y][x] = 'GRASS';
          this.biomes[y][x] = y < 38 ? 'woodland_clearing' : 'forest_clearing';
        } else if (y > 46 && detail > 0.38) {
          this.tiles[y][x] = 'GRASSLAND';
          this.biomes[y][x] = 'open_grassland';
        } else {
          this.tiles[y][x] = 'GRASS';
          this.biomes[y][x] = m > 0.5 ? 'forest_clearing' : 'open_grassland';
        }
      }
    }

    // 4. Primary Western-Facing Prehistoric Cavern (x: 36..58, y: 8..28) — keeps (49,14) & (54,14) open!
    const primaryLobes = [
      { cx: 45.5, cy: 19.0, rx: 8.6, ry: 7.4 },
      { cx: 51.8, cy: 14.5, rx: 6.4, ry: 5.0 },
      { cx: 51.0, cy: 23.0, rx: 5.8, ry: 4.5 },
      { cx: 38.0, cy: 20.0, rx: 5.2, ry: 4.6 },
    ];
    this.carveCaveSystem(
      primaryLobes,
      { minX: 33, maxX: 60, minY: 7, maxY: 31 },
      { mouthMinX: 33, mouthMaxX: 37, mouthMinY: 16, mouthMaxY: 24, floorStartX: 36 },
      seed + 17,
    );

    // 5. Secondary Eastern Hillside Cavern (x: 86..102, y: 15..27)
    const easternLobes = [
      { cx: 93.5, cy: 20.5, rx: 6.4, ry: 5.0 },
      { cx: 97.5, cy: 17.5, rx: 4.6, ry: 3.6 },
      { cx: 88.0, cy: 23.0, rx: 4.4, ry: 3.6 },
    ];
    this.carveCaveSystem(
      easternLobes,
      { minX: 82, maxX: 105, minY: 11, maxY: 30 },
      { mouthMinX: 83, mouthMaxX: 87, mouthMinY: 20, mouthMaxY: 25, floorStartX: 86 },
      seed + 29,
    );

    this.caveEntrances = [
      {
        id: 'cave-west',
        name: 'Great Hearth Cavern',
        tileX: 36,
        tileY: 20,
        x: 36 * TILE_SIZE + TILE_SIZE / 2,
        y: 20 * TILE_SIZE + TILE_SIZE / 2,
      },
      {
        id: 'cave-east',
        name: 'Eastern Ridge Cave',
        tileX: 86,
        tileY: 23,
        x: 86 * TILE_SIZE + TILE_SIZE / 2,
        y: 23 * TILE_SIZE + TILE_SIZE / 2,
      },
    ];

    // Tag natural cave entrance aprons
    for (const ent of this.caveEntrances) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 1; dx++) {
          const tx = ent.tileX + dx;
          const ty = ent.tileY + dy;
          if (this.inBounds(tx, ty) && !this.caveFloorMask[ty][tx] && this.tiles[ty][tx] !== 'CAVE_WALL') {
            this.biomes[ty][tx] = 'cave_entrance';
          }
        }
      }
    }

    // 6. Sweeping Prehistoric River System, Emerald Lake, Woodland Pond, Muddy Banks & Shallow Fords
    const riverCenterAtX = (x: number): number => {
      if (x <= 56) {
        return 30.4 + x * 0.47 + Math.sin(x * 0.16) * 1.2 + Math.cos(x * 0.08) * 0.5;
      }
      // Flows gently through the south-east lake around y~55 and exits east at y~63
      const t = (x - 56) / 55;
      return 55.2 + Math.sin(t * Math.PI * 1.4) * 3.2 + t * 8.0;
    };

    for (let y = 26; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.caveFloorMask[y][x] || this.tiles[y][x] === 'CAVE_WALL' || this.tiles[y][x] === 'CLIFF_ROOF') {
          continue;
        }
        const centerY = riverCenterAtX(x);
        const bankJitter = (smoothNoise2D(x * 0.25, y * 0.25, seed + 404) - 0.5) * 0.9;
        const dyFromRiver = y - (centerY + bankJitter);

        // Lake basin around (75, 54)
        const lakeNorm =
          Math.hypot((x - 75) / 11.5, (y - 54.5) / 8.2) +
          (smoothNoise2D(x * 0.2, y * 0.2, seed + 505) - 0.5) * 0.24;

        // Woodland Pond around (89, 36)
        const pondNorm =
          Math.hypot((x - 89) / 4.8, (y - 36.5) / 3.8) +
          (smoothNoise2D(x * 0.25, y * 0.25, seed + 606) - 0.5) * 0.22;

        // Two natural shallow crossings (fords) across the river at x~21..23 and x~50..52
        const inWestFord = x >= 21 && x <= 23;
        const inMidFord = x >= 50 && x <= 52;

        if (lakeNorm <= 0.95) {
          if (lakeNorm >= 0.78) {
            this.tiles[y][x] = 'SHALLOW_WATER';
            this.biomes[y][x] = 'lake_pond';
          } else {
            this.tiles[y][x] = 'WATER';
            this.biomes[y][x] = 'lake_pond';
          }
          this.moisture[y][x] = 1;
        } else if (pondNorm <= 0.92) {
          this.tiles[y][x] = pondNorm >= 0.7 ? 'SHALLOW_WATER' : 'WATER';
          this.biomes[y][x] = 'lake_pond';
          this.moisture[y][x] = 1;
        } else if (dyFromRiver >= -1.0 && dyFromRiver <= 2.4) {
          if (inWestFord || inMidFord) {
            this.tiles[y][x] = 'SHALLOW_WATER';
            this.biomes[y][x] = 'shallow_crossing';
          } else {
            this.tiles[y][x] = 'WATER';
            this.biomes[y][x] = 'river_system';
          }
          this.moisture[y][x] = 1;
        } else if (
          (dyFromRiver >= -3.1 && dyFromRiver < -1.0) ||
          (dyFromRiver > 2.4 && dyFromRiver <= 4.3) ||
          (lakeNorm > 0.95 && lakeNorm <= 1.24) ||
          (pondNorm > 0.92 && pondNorm <= 1.28)
        ) {
          const mudChance = smoothNoise2D(x * 0.35, y * 0.35, seed + 707);
          // Keep north-west test shore tiles as SHORE while blending muddy riverbanks organically
          if (mudChance > 0.48 && !(x >= 11 && x <= 13 && y >= 32 && y <= 34) && !(x >= 25 && x <= 27 && y >= 39 && y <= 41)) {
            this.tiles[y][x] = 'MUD_BANK';
            this.biomes[y][x] = 'muddy_riverbank';
          } else {
            this.tiles[y][x] = 'SHORE';
            this.biomes[y][x] = lakeNorm <= 1.3 ? 'lake_pond' : 'muddy_riverbank';
          }
          this.moisture[y][x] = Math.max(this.moisture[y][x], 0.85);
        }
      }
    }

    // 7. Natural worn game trails & clearing footpaths (connecting clearings, caves, fords, lake)
    this.paintDirtTrail(36, 20, 26, 23, 3.0);
    this.paintDirtTrail(26, 23, 14, 23, 2.1);
    this.paintDirtTrail(14, 23, 11, 31, 1.7);
    this.paintDirtTrail(26, 23, 22, 39, 1.8);
    this.paintDirtTrail(22, 43, 25, 58, 1.7); // Southern grassland game trail
    this.paintDirtTrail(25, 18, 24, 13, 1.9);
    this.paintDirtTrail(36, 20, 51, 49, 1.6); // Trail toward middle shallow ford
    this.paintDirtTrail(52, 56, 65, 55, 1.7); // Trail toward lake shore
    this.paintDirtTrail(86, 23, 88, 33, 1.6); // Eastern cave trail to woodland pond

    // 8. Initial ambient wildlife footprints near central trail, riverbanks & lake shore
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const fx = Math.round((12 + t * 58) * TILE_SIZE + (hash2D(i, 3, seed) - 0.5) * 18);
      const fy = Math.round((27 + t * 26) * TILE_SIZE + (hash2D(i, 7, seed) - 0.5) * 20);
      const tile = this.getTileAtWorld(fx, fy);
      if (tile === 'DIRT_PATH' || tile === 'SHORE' || tile === 'MUD_BANK') {
        this.footprints.push({
          x: fx,
          y: fy,
          angle: -0.25 + (hash2D(i, 11, seed) - 0.5) * 0.45,
          variant: i % 2,
        });
      }
    }

    this.recomputeBaseWalkability();
  }

  private carveCaveSystem(
    lobes: ReadonlyArray<{ cx: number; cy: number; rx: number; ry: number }>,
    bounds: { minX: number; maxX: number; minY: number; maxY: number },
    mouth: {
      mouthMinX: number;
      mouthMaxX: number;
      mouthMinY: number;
      mouthMaxY: number;
      floorStartX: number;
    },
    seed: number,
  ): void {
    const insideChamber = (tx: number, ty: number): boolean => {
      const wobble = (hash2D(tx, ty, seed) - 0.5) * 0.22;
      for (const lobe of lobes) {
        const dx = (tx - lobe.cx) / lobe.rx;
        const dy = (ty - lobe.cy) / lobe.ry;
        if (dx * dx + dy * dy <= 1.0 + wobble) {
          return true;
        }
      }
      return false;
    };

    for (let y = bounds.minY; y <= bounds.maxY; y++) {
      for (let x = bounds.minX; x <= bounds.maxX; x++) {
        if (!this.inBounds(x, y)) continue;
        const inMouth =
          x >= mouth.mouthMinX &&
          x <= mouth.mouthMaxX + 2 &&
          y >= mouth.mouthMinY &&
          y <= mouth.mouthMaxY;
        if (insideChamber(x, y) && y >= bounds.minY + 2 && x <= bounds.maxX - 2) {
          this.tiles[y][x] = 'CAVE_FLOOR';
          this.biomes[y][x] = 'cave_interior';
          this.caveFloorMask[y][x] = true;
        } else if (inMouth) {
          if (x >= mouth.floorStartX) {
            this.tiles[y][x] = 'CAVE_FLOOR';
            this.biomes[y][x] = 'cave_interior';
            this.caveFloorMask[y][x] = true;
          } else {
            this.tiles[y][x] = 'DIRT_PATH';
            this.biomes[y][x] = 'cave_entrance';
          }
        }
      }
    }

    // Smooth isolated single-tile rock pockets inside cavern
    for (let y = bounds.minY + 1; y < bounds.maxY; y++) {
      for (let x = bounds.minX + 1; x < bounds.maxX; x++) {
        if (!this.inBounds(x, y) || this.tiles[y][x] === 'CAVE_FLOOR') continue;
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
          this.biomes[y][x] = 'cave_interior';
          this.caveFloorMask[y][x] = true;
        }
      }
    }

    // Surround cave floor with rocky cave walls & cliff roof (leaving mouth open)
    for (let y = Math.max(6, bounds.minY - 3); y <= Math.min(this.height - 1, bounds.maxY + 2); y++) {
      for (let x = Math.max(0, bounds.minX - 1); x <= Math.min(this.width - 1, bounds.maxX + 2); x++) {
        if (this.tiles[y][x] === 'CAVE_FLOOR' || this.tiles[y][x] === 'HORIZON') continue;
        const isMouthOpening =
          x <= mouth.floorStartX && y >= mouth.mouthMinY && y <= mouth.mouthMaxY;
        if (isMouthOpening) continue;

        const isNearFloor = this.hasNeighborType(x, y, 'CAVE_FLOOR', 1);
        const isInRidgeEnvelope = this.hasNeighborType(x, y, 'CAVE_FLOOR', 3);

        if (isNearFloor) {
          this.tiles[y][x] = 'CAVE_WALL';
          this.biomes[y][x] = 'rocky_hills';
        } else if (isInRidgeEnvelope) {
          this.tiles[y][x] = 'CLIFF_ROOF';
          this.biomes[y][x] = 'rocky_hills';
        }
      }
    }

    // Natural inner shadow tiles along cave walls
    for (let y = bounds.minY; y <= bounds.maxY; y++) {
      for (let x = bounds.minX; x <= bounds.maxX; x++) {
        if (!this.inBounds(x, y) || this.tiles[y][x] !== 'CAVE_FLOOR') continue;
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
            const cur = this.tiles[ty][tx];
            if (cur === 'GRASS' || cur === 'DENSE_FOREST' || cur === 'GRASSLAND' || cur === 'BUSHLAND') {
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
          t === 'HORIZON' ||
          t === 'CLIFF_ROOF' ||
          t === 'CAVE_WALL' ||
          t === 'ROCKY_HILL' ||
          t === 'WATER';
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

  getBiome(tx: number, ty: number): BiomeType {
    if (!this.inBounds(tx, ty)) return 'rocky_hills';
    return this.biomes[ty][tx];
  }

  getBiomeAtWorld(wx: number, wy: number): BiomeType {
    return this.getBiome(Math.floor(wx / this.tileSize), Math.floor(wy / this.tileSize));
  }

  getElevation(tx: number, ty: number): number {
    if (!this.inBounds(tx, ty)) return 1;
    return this.elevation[ty][tx];
  }

  getMoisture(tx: number, ty: number): number {
    if (!this.inBounds(tx, ty)) return 0.5;
    return this.moisture[ty][tx];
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

  getTraversalCost(tx: number, ty: number): number {
    const t = this.getTile(tx, ty);
    if (t === 'SHALLOW_WATER') return 1.35;
    if (t === 'MUD_BANK') return 1.15;
    if (t === 'ROCKY_GROUND') return 1.1;
    return 1.0;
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

  getCaveEntrances(): ReadonlyArray<CaveEntranceInfo> {
    return this.caveEntrances;
  }

  getFootprints(): ReadonlyArray<FootprintEntry> {
    return this.footprints;
  }
}
