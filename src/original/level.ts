// Angel Island Zone Act 1 ROM data extraction and level representation.
// Clean-room specification: docs/specs/level/load-block.md, layout.md, palettes-plc.md, collision.md, objects.md.
// ADR-0010, ADR-0014, ADR-0019 (Rule 1 & Rule 4), ADR-0024.

import {
  findCeiling,
  findFloorTwoBlocks,
  findWallTwoBlocks,
  type ChunkTable,
  type CollisionResult,
  type LevelCollisionData,
  type LevelLayout,
  type SolidPath,
  type WallDirection,
} from '../core/collision/index.ts';
import {
  makeTileEntry,
  type PlaneDefinition,
} from '../core/frame/scene.ts';
import {
  AIZ1AnimatedTiles,
  AIZ1_ANIMATED_TILES_ROM_OFFSET,
  AIZ1_ANIMATED_TILES_SIZE,
  AIZ1_ANIMATED_WATER_ROM_OFFSET,
  AIZ1_ANIMATED_WATER_SIZE,
} from './animated-tiles.ts';
import { decompressKosinski } from './kosinski.ts';
import { decompressKosinskiModuled } from './kosinski-moduled.ts';

// ROM offsets in the combined 4.194.304-byte Sonic 3 & Knuckles ROM
// Verified against docs/specs/level/load-block.md:65-91, layout.md:100-125, and objects.md:72-82
export const AIZ1_ROM_OFFSETS = {
  TILES_PRIMARY_KOSM: 0x3a566a,
  TILES_SECONDARY_KOSM: 0x3a944e, // AIZ1 8x8 MainLevel KosM (LevelLoadBlock 26 / $0D00)
  BLOCKS_PRIMARY_KOS: 0x3a374a,
  BLOCKS_SECONDARY_KOS: 0x3a458a, // AIZ1 16x16 MainLevel Kos (LevelLoadBlock 26 / $0D00)
  CHUNKS_128_KOS: 0x3abc40,
  LAYOUT_AIZ1: 0x281420,
  LAYOUT_SIZE: 2124,
  PALETTE_SONIC_TAILS: 0x0a8a3c,
  PALETTE_AIZ_MAIN: 0x0a8b7c, // Pal_AIZ (96 bytes for lines 1..3)
  PALETTE_AIZ_INTRO: 0x0a8b1c,
  ANIMATED_TILES_AIZ1: AIZ1_ANIMATED_TILES_ROM_OFFSET,
  ANIMATED_TILES_SIZE: AIZ1_ANIMATED_TILES_SIZE,
  ANIMATED_WATER_AIZ1: AIZ1_ANIMATED_WATER_ROM_OFFSET,
  ANIMATED_WATER_SIZE: AIZ1_ANIMATED_WATER_SIZE,
  ANGLES: 0x096000,
  HEIGHT_MAPS: 0x096100,
  HEIGHT_MAPS_ROT: 0x097100,
  SOLID_AIZ1: 0x274760,
  SOLID_AIZ1_SIZE: 3072,
  SPRITES_AIZ1: 0x1e44da, // AIZ1_Sprites ($1E44DA..$1E4875, 924 bytes)
  SPRITES_AIZ1_SIZE: 924,
  RINGS_AIZ1: 0x1e5a16, // AIZ1_Rings ($1E5A16..$1E5BBB, 422 bytes)
  RINGS_AIZ1_SIZE: 422,
} as const;

export type { LevelCollisionData };

export interface LevelRingPlacement {
  readonly x: number;
  readonly y: number;
}

export interface LevelObjectPlacement {
  readonly x: number;
  readonly y: number;
  readonly id: number;
  readonly subtype: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
}

export interface AngelIslandLevel extends LevelLayout, ChunkTable {
  readonly tiles: Uint8Array;
  readonly palette: Uint16Array;
  readonly fgCols: number;
  readonly fgRows: number;
  readonly bgCols: number;
  readonly bgRows: number;
  readonly fgChunks: Uint8Array;
  readonly bgChunks: Uint8Array;
  readonly blockWords: Uint16Array;
  readonly chunkWords: Uint16Array;
  readonly startPosition: { readonly x: number; readonly y: number };
  readonly cameraLimits: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number };
  readonly collision: LevelCollisionData;
  readonly rings: readonly LevelRingPlacement[];
  readonly objects: readonly LevelObjectPlacement[];

  getTileEntryAt(worldX: number, worldY: number, layer: 'fg' | 'bg'): number;
  /** Tile entry for pixel (xInChunk, yInChunk) of a chunk, with chunk and block flips applied. */
  tileEntryInChunk(chunkId: number, xInChunk: number, yInChunk: number): number;
  /** Foreground tile overrides (hollow tree reveal): tile coordinates = world pixel / 8. */
  setFgTileOverride(tileX: number, tileY: number, entry: number): void;
  clearFgTileOverrides(): void;
  populatePlaneWindow(plane: PlaneDefinition, camX: number, camY: number, layer: 'fg' | 'bg'): void;
  updateAnimatedTiles(dynamicResizeRoutine?: number, bossFlag?: boolean): boolean;
  findFloor(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void;
  findCeiling(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void;
  findWall(
    x: number,
    y: number,
    solid: SolidPath | number,
    out: CollisionResult,
    direction?: WallDirection,
  ): void;
}

export interface AngelIslandAct1Level extends AngelIslandLevel {
  readonly animatedTiles: AIZ1AnimatedTiles;
}

interface TerrainSources {
  tilesPrimary: number;
  tilesSecondary: number;
  blocksPrimary: number;
  blocksSecondary: number;
  chunks: number;
  /** Banco secundário de chunks, descomprimido logo após o primário (docs/specs/level/load-block.md). */
  chunksSecondary?: number;
  layout: Uint8Array;
  palette: number;
  solid: number;
  rings: Uint8Array;
  objects: Uint8Array;
  startPosition: AngelIslandLevel['startPosition'];
  cameraLimits: AngelIslandLevel['cameraLimits'];
}

/**
 * Parses a level ring placement list (4-byte entries: big-endian X, Y words, terminated by X = $FFFF).
 * Specification: docs/specs/level/objects.md:65-82.
 */
export function parseLevelRings(bytes: Uint8Array): LevelRingPlacement[] {
  const rings: LevelRingPlacement[] = [];
  for (let offset = 0; offset + 1 < bytes.length; offset += 4) {
    const x = ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
    if (x === 0xffff) break;
    if (offset + 3 >= bytes.length) break;
    const rawY = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
    const y = rawY & 0x0fff;
    rings.push({ x, y });
  }
  return rings;
}

/**
 * Parses a level object placement list (6-byte entries terminated by X = $FFFF).
 * Specification: docs/specs/level/objects.md:53-78.
 */
export function parseLevelObjects(bytes: Uint8Array): LevelObjectPlacement[] {
  const objects: LevelObjectPlacement[] = [];
  for (let offset = 0; offset + 1 < bytes.length; offset += 6) {
    const x = ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
    if (x === 0xffff) break;
    if (offset + 5 >= bytes.length) break;
    const yWord = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
    const y = yWord & 0x0fff;
    const hflip = (yWord & 0x2000) !== 0;
    const vflip = (yWord & 0x4000) !== 0;
    const id = bytes[offset + 4] ?? 0;
    const subtype = bytes[offset + 5] ?? 0;
    objects.push({ x, y, id, subtype, hflip, vflip });
  }
  return objects;
}

/**
 * Unpacks 4-bit Mega Drive tile patterns into 1-byte-per-pixel tiles (64 bytes per 8x8 tile).
 */
export function unpackTiles(kosM1: Uint8Array, kosM2: Uint8Array): Uint8Array {
  const totalBytes = kosM1.length + kosM2.length;
  const totalTiles = Math.floor(totalBytes / 32);
  const unpacked = new Uint8Array(totalTiles * 64);

  const combined = new Uint8Array(totalBytes);
  combined.set(kosM1, 0);
  combined.set(kosM2, kosM1.length);

  for (let t = 0; t < totalTiles; t++) {
    const srcBase = t * 32;
    const dstBase = t * 64;
    for (let y = 0; y < 8; y++) {
      const lineSrc = srcBase + (y * 4);
      const lineDst = dstBase + (y * 8);
      for (let b = 0; b < 4; b++) {
        const byte = combined[lineSrc + b] ?? 0;
        unpacked[lineDst + (b * 2)] = (byte >> 4) & 0x0f;
        unpacked[lineDst + (b * 2) + 1] = byte & 0x0f;
      }
    }
  }

  return unpacked;
}

/**
 * Loads and extracts Angel Island Zone Act 1 directly from the Sonic 3 & Knuckles ROM.
 */
export function loadAngelIslandAct1(rom: Uint8Array): AngelIslandAct1Level {
  if (rom.byteLength < 4 * 1024 * 1024) {
    throw new Error(`Invalid ROM size: expected at least 4194304 bytes, got ${rom.byteLength}`);
  }


  // Initialize Animated Tiles (foliage palm tree ArtUnc_AniAIZ1_0 and waterfall ArtUnc_AniAIZ1_1, docs/specs/level/animated-tiles.md)
  const artUncSlice = rom.subarray(
    AIZ1_ROM_OFFSETS.ANIMATED_TILES_AIZ1,
    AIZ1_ROM_OFFSETS.ANIMATED_TILES_AIZ1 + AIZ1_ROM_OFFSETS.ANIMATED_TILES_SIZE,
  );
  const artUncWaterSlice = rom.subarray(
    AIZ1_ROM_OFFSETS.ANIMATED_WATER_AIZ1,
    AIZ1_ROM_OFFSETS.ANIMATED_WATER_AIZ1 + AIZ1_ROM_OFFSETS.ANIMATED_WATER_SIZE,
  );
  const animatedTiles = new AIZ1AnimatedTiles(artUncSlice, artUncWaterSlice);
  const offsets = AIZ1_ROM_OFFSETS;
  const terrain = readAngelIslandTerrain(rom, {
    tilesPrimary: offsets.TILES_PRIMARY_KOSM,
    tilesSecondary: offsets.TILES_SECONDARY_KOSM,
    blocksPrimary: offsets.BLOCKS_PRIMARY_KOS,
    blocksSecondary: offsets.BLOCKS_SECONDARY_KOS,
    chunks: offsets.CHUNKS_128_KOS,
    layout: rom.subarray(offsets.LAYOUT_AIZ1, offsets.LAYOUT_AIZ1 + offsets.LAYOUT_SIZE),
    palette: offsets.PALETTE_AIZ_MAIN,
    solid: offsets.SOLID_AIZ1 + 1,
    objects: rom.subarray(offsets.SPRITES_AIZ1, offsets.SPRITES_AIZ1 + offsets.SPRITES_AIZ1_SIZE),
    rings: rom.subarray(offsets.RINGS_AIZ1, offsets.RINGS_AIZ1 + offsets.RINGS_AIZ1_SIZE),
    startPosition: { x: 5024, y: 1050 },
    cameraLimits: { minX: 4872, maxX: 24576, minY: 0, maxY: 1216 },
  }, animatedTiles);
  terrain.palette[47] = 0x020e;
  return { ...terrain, animatedTiles };
}

function unpackWords(bytes: Uint8Array): Uint16Array {
  const words = new Uint16Array(bytes.length >> 1);
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < words.length; i++) words[i] = data.getUint16(i * 2);
  return words;
}

// Os bancos secundários seguem os primários (docs/specs/level/load-block.md).
export function readAngelIslandTerrain(
  rom: Uint8Array, sources: TerrainSources, animatedTiles?: AIZ1AnimatedTiles,
): AngelIslandLevel {
  const primaryTiles = decompressKosinskiModuled(rom.subarray(sources.tilesPrimary)).output;
  const secondaryTiles = sources.tilesPrimary === sources.tilesSecondary ? new Uint8Array(0)
    : decompressKosinskiModuled(rom.subarray(sources.tilesSecondary)).output;
  const tiles = unpackTiles(primaryTiles, secondaryTiles);
  animatedTiles?.applyInitialFrame(tiles);

  const primaryBlocks = unpackWords(decompressKosinski(rom.subarray(sources.blocksPrimary)).output);
  const secondaryBlocks = sources.blocksPrimary === sources.blocksSecondary ? new Uint16Array(0)
    : unpackWords(decompressKosinski(rom.subarray(sources.blocksSecondary)).output);
  const blockWords = new Uint16Array(primaryBlocks.length + secondaryBlocks.length);
  blockWords.set(primaryBlocks);
  blockWords.set(secondaryBlocks, primaryBlocks.length);
  const primaryChunks = unpackWords(decompressKosinski(rom.subarray(sources.chunks)).output);
  const secondaryChunks = sources.chunksSecondary === undefined || sources.chunksSecondary === sources.chunks
    ? new Uint16Array(0)
    : unpackWords(decompressKosinski(rom.subarray(sources.chunksSecondary)).output);
  const chunkWords = new Uint16Array(primaryChunks.length + secondaryChunks.length);
  chunkWords.set(primaryChunks);
  chunkWords.set(secondaryChunks, primaryChunks.length);
  const layoutBytes = sources.layout;
  const fgCols = ((layoutBytes[0] ?? 0) << 8) | (layoutBytes[1] ?? 0);
  const bgCols = ((layoutBytes[2] ?? 0) << 8) | (layoutBytes[3] ?? 0);
  const fgRows = ((layoutBytes[4] ?? 0) << 8) | (layoutBytes[5] ?? 0);
  const bgRows = ((layoutBytes[6] ?? 0) << 8) | (layoutBytes[7] ?? 0);

  const fgChunks = new Uint8Array(fgCols * fgRows);
  for (let r = 0; r < fgRows; r++) {
    const fgPtr = (((layoutBytes[8 + r * 4] ?? 0) << 8) | (layoutBytes[8 + r * 4 + 1] ?? 0)) - 0x8000;
    for (let c = 0; c < fgCols; c++) {
      fgChunks[r * fgCols + c] = layoutBytes[fgPtr + c] ?? 0;
    }
  }

  const bgChunks = new Uint8Array(bgCols * bgRows);
  for (let r = 0; r < bgRows; r++) {
    const bgPtr = (((layoutBytes[8 + r * 4 + 2] ?? 0) << 8) | (layoutBytes[8 + r * 4 + 3] ?? 0)) - 0x8000;
    for (let c = 0; c < bgCols; c++) {
      bgChunks[r * bgCols + c] = layoutBytes[bgPtr + c] ?? 0;
    }
  }

  // 5. Palettes
  // Line 0: Sonic/Tails (32 bytes = 16 words)
  // Lines 1, 2, 3: AIZ Main (96 bytes = 48 words)
  const palette = new Uint16Array(64);
  for (let i = 0; i < 16; i++) {
    palette[i] = ((rom[AIZ1_ROM_OFFSETS.PALETTE_SONIC_TAILS + i * 2] ?? 0) << 8) |
      (rom[AIZ1_ROM_OFFSETS.PALETTE_SONIC_TAILS + i * 2 + 1] ?? 0);
  }
  for (let i = 0; i < 48; i++) {
    palette[16 + i] = ((rom[sources.palette + i * 2] ?? 0) << 8) |
      (rom[sources.palette + i * 2 + 1] ?? 0);
  }

  // 6. Collision Tables
  const solidIndexPrimary = new Uint8Array(1536);
  const solidIndexSecondary = new Uint8Array(1536);
  for (let i = 0; i < 768; i++) {
    solidIndexPrimary[i] = rom[sources.solid + i * 2] ?? 0;
    solidIndexSecondary[i] = rom[sources.solid + 1536 + i * 2] ?? 0;
  }

  const collision: LevelCollisionData = {
    angleArray: rom.subarray(AIZ1_ROM_OFFSETS.ANGLES, AIZ1_ROM_OFFSETS.ANGLES + 256),
    heightMaps: rom.subarray(AIZ1_ROM_OFFSETS.HEIGHT_MAPS, AIZ1_ROM_OFFSETS.HEIGHT_MAPS + 4096),
    heightMapsRot: rom.subarray(AIZ1_ROM_OFFSETS.HEIGHT_MAPS_ROT, AIZ1_ROM_OFFSETS.HEIGHT_MAPS_ROT + 4096),
    solidIndexPrimary,
    solidIndexSecondary,
  };

  // 7. Rings and Objects (docs/specs/level/objects.md:53-82)
  const rings = parseLevelRings(sources.rings);
  const objects = parseLevelObjects(sources.objects);

  function getChunkId(chunkRow: number, chunkCol: number): number {
    if (chunkCol < 0 || chunkCol >= fgCols || chunkRow < 0 || chunkRow >= fgRows) return 0;
    return fgChunks[chunkRow * fgCols + chunkCol] ?? 0;
  }

  function getBlockDesc(chunkId: number, blockRow: number, blockCol: number): number {
    if (chunkId < 0 || blockRow < 0 || blockRow >= 8 || blockCol < 0 || blockCol >= 8) return 0;
    return chunkWords[chunkId * 64 + blockRow * 8 + blockCol] ?? 0;
  }

  const layout: LevelLayout = { getChunkId };
  const chunkTable: ChunkTable = { getBlockDesc };

  function findFloorAt(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void {
    findFloorTwoBlocks(x, y, solid, layout, chunkTable, collision, out);
  }

  function findCeilingAt(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void {
    findCeiling(x, y, solid, layout, chunkTable, collision, out);
  }

  function findWallAt(
    x: number,
    y: number,
    solid: SolidPath | number,
    out: CollisionResult,
    direction?: WallDirection,
  ): void {
    findWallTwoBlocks(x, y, solid, layout, chunkTable, collision, out, direction);
  }

  const { startPosition, cameraLimits } = sources;

  function getTileEntryAt(worldX: number, worldY: number, layer: 'fg' | 'bg'): number {
    if (worldX < 0 || worldY < 0) return 0;
    // On AIZ1, jungle background chunks reside strictly in columns 0..3 (512px).
    // Wrap modulo 512 for upper BG area (Y_BG < 0x0220 = 544px) per docs/specs/level/layout.md:157-185.
    let actualWorldX = worldX;
    if (layer === 'bg') {
      if (animatedTiles === undefined && bgCols > 0) actualWorldX %= bgCols << 7;
      else if (worldY < 0x0220) actualWorldX &= 0x01ff;
    }
    const actualWorldY = layer === 'bg' && bgRows > 0 ? (worldY % (bgRows << 7)) : worldY;
    const chunkCol = actualWorldX >> 7;
    const chunkRow = actualWorldY >> 7;
    const cols = layer === 'fg' ? fgCols : bgCols;
    const rows = layer === 'fg' ? fgRows : bgRows;
    if (chunkCol >= cols || chunkRow >= rows) return 0;

    if (layer === 'fg' && fgOverrides.size > 0) {
      const override = fgOverrides.get(((actualWorldY >> 3) << 12) | (actualWorldX >> 3));
      if (override !== undefined) return override;
    }

    const chunkIndex = layer === 'fg'
      ? (fgChunks[chunkRow * fgCols + chunkCol] ?? 0)
      : (bgChunks[chunkRow * bgCols + chunkCol] ?? 0);
    return tileEntryInChunk(chunkIndex, actualWorldX & 0x7f, actualWorldY & 0x7f);
  }

  function tileEntryInChunk(chunkIndex: number, xInChunk: number, yInChunk: number): number {
    const chunkOffset = chunkIndex * 64;

    const blockCol = xInChunk >> 4;
    const blockRow = yInChunk >> 4;

    const blockWord = chunkWords[chunkOffset + (blockRow * 8 + blockCol)] ?? 0;

    const blockId = blockWord & 0x03ff;
    const chunkHFlip = (blockWord & 0x0400) !== 0;
    const chunkVFlip = (blockWord & 0x0800) !== 0;

    let xInBlock = xInChunk & 0x0f;
    let yInBlock = yInChunk & 0x0f;
    if (chunkHFlip) {
      xInBlock = 15 - xInBlock;
    }
    if (chunkVFlip) {
      yInBlock = 15 - yInBlock;
    }

    const tileCol = xInBlock >> 3;
    const tileRow = yInBlock >> 3;
    const blockOffset = blockId * 4;
    const tileWord = blockWords[blockOffset + (tileRow * 2 + tileCol)] ?? 0;

    const tileId = tileWord & 0x07ff;
    let tileHFlip = (tileWord & 0x0800) !== 0;
    let tileVFlip = (tileWord & 0x1000) !== 0;
    if (chunkHFlip) tileHFlip = !tileHFlip;
    if (chunkVFlip) tileVFlip = !tileVFlip;

    const pal = (tileWord >> 13) & 3;
    const priority = (tileWord & 0x8000) !== 0;

    return makeTileEntry(tileId, pal, tileHFlip, tileVFlip, priority);
  }

  const fgOverrides = new Map<number, number>();
  function setFgTileOverride(tileX: number, tileY: number, entry: number): void {
    fgOverrides.set((tileY << 12) | tileX, entry);
  }
  function clearFgTileOverrides(): void {
    fgOverrides.clear();
  }

  function populatePlaneWindow(
    plane: PlaneDefinition,
    camX: number,
    camY: number,
    layer: 'fg' | 'bg',
  ): void {
    const widthTiles = plane.widthTiles;
    const heightTiles = plane.heightTiles;

    // Sub-tile pixel offset for smooth sub-tile hardware scrolling
    const subX = camX & 7;
    const subY = camY & 7;

    for (let y = 0; y < plane.hscroll.length; y++) {
      plane.hscroll[y] = -subX;
    }
    for (let c = 0; c < plane.vscroll.length; c++) {
      plane.vscroll[c] = subY;
    }

    const startX = camX - subX;
    const startY = camY - subY;

    for (let ty = 0; ty < heightTiles; ty++) {
      const worldY = startY + (ty << 3);
      const rowOffset = ty * widthTiles;
      for (let tx = 0; tx < widthTiles; tx++) {
        const worldX = startX + (tx << 3);
        plane.entries[rowOffset + tx] = getTileEntryAt(worldX, worldY, layer);
      }
    }
  }

  function updateAnimatedTiles(dynamicResizeRoutine = 2, bossFlag = false): boolean {
    return animatedTiles?.update(tiles, dynamicResizeRoutine, bossFlag) ?? false;
  }

  return {
    tiles,
    palette,
    fgCols,
    fgRows,
    bgCols,
    bgRows,
    fgChunks,
    bgChunks,
    blockWords,
    chunkWords,
    startPosition,
    cameraLimits,
    collision,
    rings,
    objects,
    getChunkId,
    getBlockDesc,
    getTileEntryAt,
    tileEntryInChunk,
    setFgTileOverride,
    clearFgTileOverrides,
    populatePlaneWindow,
    updateAnimatedTiles,
    findFloor: findFloorAt,
    findCeiling: findCeilingAt,
    findWall: findWallAt,
  };
}
