// AIZ1 miniboss art read from the user's ROM at runtime (docs/specs/objects/aiz1-miniboss.md, "Arte e animacao").
// Nothing here is embedded: Nemesis tile art, sprite mappings and the 16-color palette are decoded from
// the combined Sonic 3 & Knuckles image that the user supplies.

import { decompressNemesis } from './nemesis.ts';

/** Combined S&K + S3 image (the S3 half starts at $200000). */
export const AIZ1_MINIBOSS_MIN_ROM_SIZE = 0x400000;

export const AIZ1_MINIBOSS_ROM_OFFSETS = {
  ART_NEM_SHIP: 0x364bf2,
  ART_NEM_SMALL: 0x3671a2,
  ART_NEM_FIRE: 0x37fb50,
  ART_NEM_EXPLOSION: 0x0d73ce,
  PALETTE: 0x06917c,
  MAP_SHIP: 0x3624d0,
  MAP_SMALL: 0x3625ea,
  MAP_FLAME: 0x36165c,
} as const;

export const AIZ1_MINIBOSS_PALETTE_COLORS = 16;

const TILE_BYTES = 32;
const TILE_PIXELS = 64;
const MAX_NEMESIS_OUTPUT_BYTES = 0x10000; // 2048 tiles, far above any real asset
const MAX_NEMESIS_INPUT_BYTES = 0x4000;
const MAX_FRAMES = 0x100;
const MAX_PIECES_PER_FRAME = 0x40;
const PIECE_BYTES = 6;

export interface Aiz1MinibossMappingPiece {
  readonly xOffset: number;
  readonly yOffset: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  /** Tile index relative to the VRAM base the owner object adds (11 bits). */
  readonly tileIndex: number;
  readonly palette: number;
  readonly priority: boolean;
  readonly hFlip: boolean;
  readonly vFlip: boolean;
}

export interface Aiz1MinibossMappingFrame {
  readonly frameId: number;
  readonly pieces: readonly Aiz1MinibossMappingPiece[];
}

export interface Aiz1MinibossNemesisArt {
  readonly tileCount: number;
  /** One byte (0..15) per pixel, 64 bytes per tile. */
  readonly tiles: Uint8Array;
  /** Compressed bytes read from the ROM. */
  readonly compressedSize: number;
}

export interface Aiz1MinibossArt {
  readonly shipArt: Aiz1MinibossNemesisArt;
  readonly smallArt: Aiz1MinibossNemesisArt;
  readonly fireArt: Aiz1MinibossNemesisArt;
  readonly explosionArt: Aiz1MinibossNemesisArt;
  readonly shipFrames: readonly Aiz1MinibossMappingFrame[];
  readonly smallFrames: readonly Aiz1MinibossMappingFrame[];
  readonly flameFrames: readonly Aiz1MinibossMappingFrame[];
  /** 16 CRAM words (format $0BGR). */
  readonly palette: Uint16Array;
}

function assertRange(rom: Uint8Array, offset: number, length: number, what: string): void {
  if (offset < 0 || length < 0 || offset + length > rom.byteLength) {
    throw new RangeError(`AIZ1 miniboss ${what}: ROM too short for ${length} bytes at 0x${offset.toString(16)}`);
  }
}

function assertCombinedImage(rom: Uint8Array): void {
  if (rom.byteLength < AIZ1_MINIBOSS_MIN_ROM_SIZE) {
    throw new RangeError(
      `AIZ1 miniboss art: expected at least ${AIZ1_MINIBOSS_MIN_ROM_SIZE} bytes, got ${rom.byteLength}`,
    );
  }
}

function readU16BE(rom: Uint8Array, offset: number): number {
  return ((rom[offset] ?? 0) << 8) | (rom[offset + 1] ?? 0);
}

function readS16BE(rom: Uint8Array, offset: number): number {
  return (readU16BE(rom, offset) << 16) >> 16;
}

/** Decompresses a Nemesis asset and expands its 4bpp tiles to one byte per pixel. */
export function readAiz1MinibossNemesis(rom: Uint8Array, offset: number): Aiz1MinibossNemesisArt {
  assertCombinedImage(rom);
  assertRange(rom, offset, 2, 'Nemesis header');
  const window = rom.subarray(offset, Math.min(rom.byteLength, offset + MAX_NEMESIS_INPUT_BYTES));
  const result = decompressNemesis(window, { maxOutputBytes: MAX_NEMESIS_OUTPUT_BYTES });
  if (result.output.byteLength === 0 || result.output.byteLength % TILE_BYTES !== 0) {
    throw new Error(`AIZ1 miniboss art: Nemesis output at 0x${offset.toString(16)} is not a whole number of tiles`);
  }
  const tileCount = result.output.byteLength / TILE_BYTES;
  const tiles = new Uint8Array(tileCount * TILE_PIXELS);
  for (let i = 0; i < result.output.byteLength; i++) {
    const byte = result.output[i] ?? 0;
    tiles[i * 2] = (byte >> 4) & 0x0f;
    tiles[i * 2 + 1] = byte & 0x0f;
  }
  return { tileCount, tiles, compressedSize: result.bytesConsumed };
}

/**
 * Parses an S3&K mapping table: a word offset table (the first offset gives the frame count) followed by
 * frames of `count.w` plus 6-byte pieces (y.b, size.b, tile.w, x.w).
 */
export function parseAiz1MinibossMappings(rom: Uint8Array, base: number): Aiz1MinibossMappingFrame[] {
  assertCombinedImage(rom);
  assertRange(rom, base, 2, 'mapping table');
  const firstOffset = readU16BE(rom, base);
  if (firstOffset === 0 || firstOffset % 2 !== 0 || firstOffset / 2 > MAX_FRAMES) {
    throw new Error(`AIZ1 miniboss mappings at 0x${base.toString(16)}: invalid offset table size ${firstOffset}`);
  }
  const frameCount = firstOffset / 2;
  assertRange(rom, base, firstOffset, 'mapping offset table');

  const frames: Aiz1MinibossMappingFrame[] = [];
  for (let frame = 0; frame < frameCount; frame++) {
    const frameAddress = base + readU16BE(rom, base + frame * 2);
    assertRange(rom, frameAddress, 2, `mapping frame ${frame}`);
    const pieceCount = readU16BE(rom, frameAddress);
    if (pieceCount > MAX_PIECES_PER_FRAME) {
      throw new Error(`AIZ1 miniboss mappings: frame ${frame} declares ${pieceCount} pieces`);
    }
    assertRange(rom, frameAddress + 2, pieceCount * PIECE_BYTES, `mapping frame ${frame} pieces`);
    const pieces: Aiz1MinibossMappingPiece[] = [];
    for (let p = 0; p < pieceCount; p++) {
      const at = frameAddress + 2 + p * PIECE_BYTES;
      const size = rom[at + 1] ?? 0;
      const tileWord = readU16BE(rom, at + 2);
      pieces.push({
        yOffset: ((rom[at] ?? 0) << 24) >> 24,
        widthTiles: ((size >> 2) & 3) + 1,
        heightTiles: (size & 3) + 1,
        tileIndex: tileWord & 0x07ff,
        palette: (tileWord >> 13) & 3,
        priority: (tileWord & 0x8000) !== 0,
        hFlip: (tileWord & 0x0800) !== 0,
        vFlip: (tileWord & 0x1000) !== 0,
        xOffset: readS16BE(rom, at + 4),
      });
    }
    frames.push({ frameId: frame, pieces });
  }
  return frames;
}

/** Reads the 16-color boss palette (`Pal_AIZMiniboss`) as CRAM words. */
export function readAiz1MinibossPalette(rom: Uint8Array): Uint16Array {
  assertCombinedImage(rom);
  const palette = new Uint16Array(AIZ1_MINIBOSS_PALETTE_COLORS);
  for (let i = 0; i < AIZ1_MINIBOSS_PALETTE_COLORS; i++) {
    palette[i] = readU16BE(rom, AIZ1_MINIBOSS_ROM_OFFSETS.PALETTE + i * 2);
  }
  return palette;
}

/** Extracts every art, mapping and palette resource of the AIZ1 miniboss from the user's ROM. */
export function extractAiz1MinibossArt(rom: Uint8Array): Aiz1MinibossArt {
  assertCombinedImage(rom);
  return {
    shipArt: readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_SHIP),
    smallArt: readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_SMALL),
    fireArt: readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_FIRE),
    explosionArt: readAiz1MinibossNemesis(rom, AIZ1_MINIBOSS_ROM_OFFSETS.ART_NEM_EXPLOSION),
    shipFrames: parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SHIP),
    smallFrames: parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_SMALL),
    flameFrames: parseAiz1MinibossMappings(rom, AIZ1_MINIBOSS_ROM_OFFSETS.MAP_FLAME),
    palette: readAiz1MinibossPalette(rom),
  };
}
