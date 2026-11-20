// Angel Island Zone Act 1 object art decompression and sprite mapping extraction from ROM.
// Clean-room specification: docs/specs/level/rings-art.md and docs/specs/objects/aiz1-objects.md.
// ADR-0010, ADR-0014, ADR-0019 (Rule 1 & Rule 4), ADR-0024.

import type { SpriteDefinition } from '../core/frame/scene.ts';
import { decompressKosinskiModuled } from './kosinski-moduled.ts';
import { extractDplcFrame, RHINOBOT_FRAME_COUNT, RHINOBOT_TABLES } from './dplc-sprites.ts';
import { decompressNemesis } from './nemesis.ts';

export const VRAM_TOTAL_TILES = 2048;

export const AIZ1_OBJECT_ART_TILES = {
  PLAYER_1: 0x0680,
  RING: 0x06bc,
  STARPOST: 0x05e4,
  EXPLOSION: 0x05a0,
  ANIMALS_2: 0x0592,
  ANIMALS_1: 0x0580,
  MONKEY_DUDE: 0x0548,
  BLOOMINATOR: 0x052a,
  RHINOBOT: 0x0500,
  MONITORS: 0x04c4,
  SPIKES_SPRINGS: 0x0494,
  BUBBLES: 0x045c,
  DIAGONAL_SPRING: 0x043a,
  AIZ_SWING_VINE: 0x041b,
  AIZ_FLOATING_PLATFORM: 0x03f7,
  AIZ_FALLING_LOG: 0x03cf,
  AIZ_MISC_1: 0x0333,
  AIZ_SLIDE_ROPE: 0x0324,
  PLAYER_LIFE_ICON: 0x07d4,
} as const;

export const AIZ1_OBJECT_ROM_OFFSETS = {
  ART_NEM_DIAGONAL_SPRING: 0x190b4c,
  ART_NEM_PLAYER_LIFE_ICON: 0x190d34,
  ART_NEM_RING_HUD_TEXT: 0x192aee,
  ART_NEM_ENEMY_PTS_STARPOST: 0x192d2a,
  ART_NEM_EXPLOSION: 0x19200a,
  ART_NEM_ANIMALS_1: 0x1935a8,
  ART_NEM_ANIMALS_2: 0x1931d6,
  ART_NEM_MONITORS: 0x190f4a,
  ART_NEM_SPIKES_SPRINGS: 0x1927fe,
  ART_NEM_BUBBLES: 0x191b46,
  ART_NEM_AIZ_SWING_VINE: 0x38d8bc,
  ART_NEM_AIZ_FLOATING_PLATFORM: 0x38d586,
  ART_NEM_AIZ_FALLING_LOG: 0x38e4d8,
  ART_NEM_AIZ_MISC_1: 0x38dc90,
  ART_NEM_AIZ_SLIDE_ROPE: 0x38da22,
  ART_KOSM_AIZ_BLOOMINATOR: 0x367dca,
  ART_KOSM_AIZ_MONKEY_DUDE: 0x36800c,
  ART_UNC_AIZ_RHINOBOT: 0x36732a,
  RHINOBOT_FRAME0_TILES: 21,

  MAP_RING: 0x01a99a,
  MAP_MONITOR: 0x01dba2,
  MAP_EXPLOSION: 0x01e758,
  MAP_AIZ_MHZ_RIDE_VINE: 0x022b9e,
  MAP_SPRING_RED: 0x02375c,
  MAP_SPRING_YELLOW: 0x023772,
  MAP_SPIKES: 0x024456,
  MAP_AIZ_FLOATING_PLATFORM: 0x0256a2,
  MAP_STARPOST: 0x02d348,
  MAP_AIZ1_TREE: 0x21c3e8,
  MAP_AIZ1_ZIPLINE_PEG: 0x21c42a,
  MAP_AIZ_ROCK: 0x21dcdc,
  AIZ_COLLAPSE_DELAYS: 0x020cb6,
  MAP_AIZ_COLLAPSING_PLATFORM: 0x21e6c8,
  MAP_AIZ_CORK_FLOOR: 0x229b60,
  MAP_AIZ_FALLING_LOG: 0x22ae30,
  MAP_AIZ_FOREGROUND_PLANT: 0x22b8ec,
  MAP_RHINOBOT: 0x3615a8,
  MAP_BLOOMINATOR: 0x3616c0,
  MAP_MONKEY_DUDE: 0x361776,
} as const;

export interface ObjectSpritePiece {
  readonly dx: number;
  readonly dy: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly tileOffset: number;
  readonly palette: number;
  readonly priority: boolean;
  readonly hFlip: boolean;
  readonly vFlip: boolean;
}

export interface ObjectSpriteFrame {
  readonly pieces: readonly ObjectSpritePiece[];
}

export interface Aiz1ObjectAssets {
  readonly vramTiles: Uint8Array;
  readonly ring: readonly ObjectSpriteFrame[];
  readonly monitor: readonly ObjectSpriteFrame[];
  readonly explosion: readonly ObjectSpriteFrame[];
  readonly rideVine: readonly ObjectSpriteFrame[];
  readonly springRed: readonly ObjectSpriteFrame[];
  readonly springYellow: readonly ObjectSpriteFrame[];
  readonly spikes: readonly ObjectSpriteFrame[];
  readonly floatingPlatform: readonly ObjectSpriteFrame[];
  readonly starPost: readonly ObjectSpriteFrame[];
  readonly tree: readonly ObjectSpriteFrame[];
  readonly ziplinePeg: readonly ObjectSpriteFrame[];
  readonly rock: readonly ObjectSpriteFrame[];
  readonly collapseData: { readonly delays: Uint8Array };
  readonly collapsingPlatform: readonly ObjectSpriteFrame[];
  readonly corkFloor: readonly ObjectSpriteFrame[];
  readonly fallingLog: readonly ObjectSpriteFrame[];
  readonly foregroundPlant: readonly ObjectSpriteFrame[];
  /** Rhinobot body and smoke frames (0..7); each frame's tiles are copied to the object's VRAM slot (DPLC). */
  readonly rhinobot: readonly ObjectSpriteFrame[];
  readonly rhinobotTiles: readonly Uint8Array[];
  readonly bloominator: readonly ObjectSpriteFrame[];
  readonly monkeyDude: readonly ObjectSpriteFrame[];
}

/**
 * Unpacks 4-bit planar Mega Drive tile bytes (32 bytes/tile) into 1-byte-per-pixel
 * linear 8x8 tiles (64 bytes/tile) at `startTileIndex` within `vramTiles`.
 */
export function unpackPlanarTilesToVram(
  planar: Uint8Array,
  vramTiles: Uint8Array,
  startTileIndex: number,
  maxTiles?: number,
): void {
  const maxWritableTiles = Math.floor(vramTiles.length / 64) - startTileIndex;
  if (maxWritableTiles <= 0) return;
  const availableTiles = Math.floor(planar.length / 32);
  const tileCount = Math.min(availableTiles, maxWritableTiles, maxTiles ?? availableTiles);

  for (let t = 0; t < tileCount; t++) {
    const srcBase = t * 32;
    const dstBase = (startTileIndex + t) * 64;
    for (let y = 0; y < 8; y++) {
      const lineSrc = srcBase + y * 4;
      const lineDst = dstBase + y * 8;
      for (let b = 0; b < 4; b++) {
        const byte = planar[lineSrc + b] ?? 0;
        vramTiles[lineDst + b * 2] = (byte >> 4) & 0x0f;
        vramTiles[lineDst + b * 2 + 1] = byte & 0x0f;
      }
    }
  }
}

export function readMonkeyDudeFrames(rom: Uint8Array): ObjectSpriteFrame[] {
  return parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_MONKEY_DUDE, 7);
}

/**
 * Parses an S3&K sprite mapping table (`dc.w frameOffset...`, followed by 6-byte piece records).
 */
export function parseObjectMappingTable(
  rom: Uint8Array,
  mapOffset: number,
  frameCount: number,
): ObjectSpriteFrame[] {
  const frames: ObjectSpriteFrame[] = [];
  for (let f = 0; f < frameCount; f++) {
    const relPos = mapOffset + f * 2;
    if (relPos + 2 > rom.length) {
      frames.push({ pieces: [] });
      continue;
    }
    let rel = ((rom[relPos] ?? 0) << 8) | (rom[relPos + 1] ?? 0);
    if (rel > 32767) rel -= 65536;
    const frameAddr = mapOffset + rel;
    if (frameAddr < 0 || frameAddr + 2 > rom.length) {
      frames.push({ pieces: [] });
      continue;
    }
    const pieceCount = ((rom[frameAddr] ?? 0) << 8) | (rom[frameAddr + 1] ?? 0);
    const pieces: ObjectSpritePiece[] = [];
    for (let p = 0; p < pieceCount; p++) {
      const base = frameAddr + 2 + p * 6;
      if (base + 6 > rom.length) break;

      let dy = rom[base] ?? 0;
      if (dy > 127) dy -= 256;

      const size = rom[base + 1] ?? 0;
      const widthTiles = ((size >> 2) & 3) + 1;
      const heightTiles = (size & 3) + 1;

      const tileWord = ((rom[base + 2] ?? 0) << 8) | (rom[base + 3] ?? 0);
      let dx = ((rom[base + 4] ?? 0) << 8) | (rom[base + 5] ?? 0);
      if (dx > 32767) dx -= 65536;

      pieces.push({
        dx,
        dy,
        widthTiles,
        heightTiles,
        tileOffset: tileWord & 0x07ff,
        palette: (tileWord >> 13) & 3,
        priority: (tileWord & 0x8000) !== 0,
        hFlip: (tileWord & 0x0800) !== 0,
        vFlip: (tileWord & 0x1000) !== 0,
      });
    }
    frames.push({ pieces });
  }
  return frames;
}

/**
 * Extracts all AIZ1 ring and stage object graphics into a 2048-tile VRAM buffer and
 * decodes all ROM object sprite mapping tables.
 */
export function extractAiz1ObjectAssets(
  rom: Uint8Array,
  baseLevelTiles: Uint8Array,
): Aiz1ObjectAssets {
  if (rom.byteLength < 4 * 1024 * 1024) {
    throw new Error(`Invalid ROM size: expected at least 4194304 bytes, got ${rom.byteLength}`);
  }

  const vramTiles = new Uint8Array(VRAM_TOTAL_TILES * 64);
  vramTiles.set(baseLevelTiles.subarray(0, Math.min(baseLevelTiles.length, vramTiles.length)), 0);

  const nemesisBlocks: ReadonlyArray<readonly [number, number, number | undefined]> = [
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_PLAYER_LIFE_ICON, AIZ1_OBJECT_ART_TILES.PLAYER_LIFE_ICON, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_RING_HUD_TEXT, AIZ1_OBJECT_ART_TILES.RING, 14],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_ENEMY_PTS_STARPOST, AIZ1_OBJECT_ART_TILES.STARPOST, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_EXPLOSION, AIZ1_OBJECT_ART_TILES.EXPLOSION, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_ANIMALS_1, AIZ1_OBJECT_ART_TILES.ANIMALS_1, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_ANIMALS_2, AIZ1_OBJECT_ART_TILES.ANIMALS_2, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_MONITORS, AIZ1_OBJECT_ART_TILES.MONITORS, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_SPIKES_SPRINGS, AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_BUBBLES, AIZ1_OBJECT_ART_TILES.BUBBLES, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_AIZ_SWING_VINE, AIZ1_OBJECT_ART_TILES.AIZ_SWING_VINE, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_AIZ_FLOATING_PLATFORM, AIZ1_OBJECT_ART_TILES.AIZ_FLOATING_PLATFORM, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_AIZ_FALLING_LOG, AIZ1_OBJECT_ART_TILES.AIZ_FALLING_LOG, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_AIZ_MISC_1, AIZ1_OBJECT_ART_TILES.AIZ_MISC_1, undefined],
    [AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_AIZ_SLIDE_ROPE, AIZ1_OBJECT_ART_TILES.AIZ_SLIDE_ROPE, undefined],
  ];

  for (const [romOffset, tileDest, maxTiles] of nemesisBlocks) {
    const planar = decompressNemesis(rom.subarray(romOffset)).output;
    unpackPlanarTilesToVram(planar, vramTiles, tileDest, maxTiles);
  }

  const diagSpringOffset = AIZ1_OBJECT_ROM_OFFSETS.ART_NEM_DIAGONAL_SPRING;
  const diagSpringHeader =
    ((rom[diagSpringOffset] ?? 0) << 8) | (rom[diagSpringOffset + 1] ?? 0);
  if (diagSpringHeader !== 0) {
    try {
      const diagPlanar = decompressNemesis(rom.subarray(diagSpringOffset)).output;
      unpackPlanarTilesToVram(diagPlanar, vramTiles, AIZ1_OBJECT_ART_TILES.DIAGONAL_SPRING);
    } catch {
      // Ignore unpopulated diagonal spring header in synthetic test ROMs
    }
  }

  const bloomPlanar = decompressKosinskiModuled(
    rom.subarray(AIZ1_OBJECT_ROM_OFFSETS.ART_KOSM_AIZ_BLOOMINATOR),
  ).output;
  unpackPlanarTilesToVram(bloomPlanar, vramTiles, AIZ1_OBJECT_ART_TILES.BLOOMINATOR);

  const monkeyPlanar = decompressKosinskiModuled(
    rom.subarray(AIZ1_OBJECT_ROM_OFFSETS.ART_KOSM_AIZ_MONKEY_DUDE),
  ).output;
  unpackPlanarTilesToVram(monkeyPlanar, vramTiles, AIZ1_OBJECT_ART_TILES.MONKEY_DUDE);

  // Rhinobot art uses DPLC (docs/specs/objects/rhinobot-art.md): tiles are loaded per frame, not once.
  const rhinobotFrames: ObjectSpriteFrame[] = [];
  const rhinobotTiles: Uint8Array[] = [];
  for (let f = 0; f < RHINOBOT_FRAME_COUNT; f++) {
    const fr = extractDplcFrame(rom, RHINOBOT_TABLES, f);
    rhinobotFrames.push({
      pieces: fr.pieces.map((p) => ({
        dx: p.xOffset,
        dy: p.yOffset,
        widthTiles: p.widthTiles,
        heightTiles: p.heightTiles,
        tileOffset: p.tileIndex,
        palette: p.palette,
        priority: p.priority,
        hFlip: p.hflip,
        vFlip: p.vflip,
      })),
    });
    rhinobotTiles.push(fr.tiles);
  }

  return {
    vramTiles,
    ring: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_RING, 8),
    monitor: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_MONITOR, 12),
    explosion: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_EXPLOSION, 5),
    rideVine: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_MHZ_RIDE_VINE, 36),
    springRed: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_SPRING_RED, 11),
    springYellow: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_SPRING_YELLOW, 11),
    spikes: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_SPIKES, 8),
    floatingPlatform: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_FLOATING_PLATFORM, 1),
    starPost: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_STARPOST, 5),
    tree: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ1_TREE, 1),
    ziplinePeg: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ1_ZIPLINE_PEG, 1),
    rock: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_ROCK, 7),
    collapseData: { delays: rom.slice(AIZ1_OBJECT_ROM_OFFSETS.AIZ_COLLAPSE_DELAYS, AIZ1_OBJECT_ROM_OFFSETS.AIZ_COLLAPSE_DELAYS + 24) },
    collapsingPlatform: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_COLLAPSING_PLATFORM, 4),
    corkFloor: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_CORK_FLOOR, 2),
    fallingLog: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_FALLING_LOG, 1),
    foregroundPlant: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_AIZ_FOREGROUND_PLANT, 2),
    rhinobot: rhinobotFrames,
    rhinobotTiles,
    bloominator: parseObjectMappingTable(rom, AIZ1_OBJECT_ROM_OFFSETS.MAP_BLOOMINATOR, 5),
    monkeyDude: readMonkeyDudeFrames(rom),
  };
}

/**
 * Converts a mapped object frame into `SpriteDefinition` pieces and pushes them into `out`
 * up to the Mega Drive hardware sprite limit (`maxSprites`), applying Mega Drive VDP
 * flip geometry formulas.
 */
export function appendMappedSprites(
  out: SpriteDefinition[],
  frame: ObjectSpriteFrame | undefined,
  screenX: number,
  screenY: number,
  baseTileId: number,
  basePalette: number,
  basePriority: boolean,
  objHFlip: boolean,
  objVFlip: boolean,
  maxSprites = 80,
  fallingPieces?: { readonly active: Uint8Array; readonly yOffset: Int32Array },
): void {
  if (frame === undefined || out.length >= maxSprites) {
    return;
  }

  const pieces = frame.pieces;
  for (let i = 0; i < pieces.length; i++) {
    if (out.length >= maxSprites) break;
    const p = pieces[i];
    if (p === undefined || (fallingPieces && !fallingPieces.active[i])) continue;

    const widthPx = p.widthTiles << 3;
    const heightPx = p.heightTiles << 3;

    const pieceX = objHFlip ? screenX - p.dx - widthPx : screenX + p.dx;
    const originY = screenY + ((fallingPieces?.yOffset[i] ?? 0) >> 16);
    const pieceY = objVFlip ? originY - p.dy - heightPx : originY + p.dy;

    // Off-screen vertical culling avoids burning 80-sprite slots on completely invisible pieces
    if (pieceY + heightPx <= 0 || pieceY >= 224 || pieceX + widthPx <= -32 || pieceX >= 352) {
      continue;
    }

    out.push({
      x: pieceX,
      y: pieceY,
      widthTiles: p.widthTiles,
      heightTiles: p.heightTiles,
      baseTileId: baseTileId + p.tileOffset,
      palette: (basePalette + p.palette) & 3,
      hflip: objHFlip ? !p.hFlip : p.hFlip,
      vflip: objVFlip ? !p.vFlip : p.vFlip,
      priority: basePriority || p.priority,
    });
  }
}
