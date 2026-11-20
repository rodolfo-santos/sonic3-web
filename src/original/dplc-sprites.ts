// Generic reader for object art stored as uncompressed tiles + mapping table + DPLC + animation scripts
// (Obj_DashDust, Obj_BubbleShield). Formats: docs/specs/objects/bubble-shield-art.md and dash-dust.md.
// ADR-0010, ADR-0014, ADR-0019 (rule 1 and rule 4).

import type { SonicSpriteFrame, SonicSpritePiece } from './sonic-sprites.ts';

export interface DplcTables {
  /** Start of the uncompressed 4bpp art (32 bytes per tile). */
  readonly artOffset: number;
  /** Start of the mapping table (word offsets relative to this address). */
  readonly mapOffset: number;
  /** Start of the DPLC table (word offsets relative to this address). */
  readonly dplcOffset: number;
  /**
   * 'sonic' (default): list = entry count, entry = (tiles - 1) in the high 4 bits + first tile in the low 12.
   * 's3k': list = entry count - 1, entry = first tile in the high 12 bits + (tiles - 1) in the low 4.
   */
  readonly format?: 'sonic' | 's3k';
}

/** Offsets in the 4 MiB image (S&K half), measured on the user's ROM by the verification engineer. */
export const DASH_DUST_TABLES: DplcTables = {
  artOffset: 0x18a604,
  mapOffset: 0x18df4,
  dplcOffset: 0x18ee2,
};
export const DASH_DUST_ANIM_OFFSET = 0x18dc0;
export const DASH_DUST_ANIM_COUNT = 5;
export const DASH_DUST_ART_END = 0x18bd44;
export const DASH_DUST_VRAM_TILE = 0x07e0;

export const BUBBLE_SHIELD_TABLES: DplcTables = {
  artOffset: 0x18f984,
  mapOffset: 0x19f82,
  dplcOffset: 0x1a076,
};
export const BUBBLE_SHIELD_ANIM_OFFSET = 0x19a7a;
export const BUBBLE_SHIELD_ANIM_COUNT = 3;
export const BUBBLE_SHIELD_ART_END = 0x190ac4;
export const BUBBLE_SHIELD_VRAM_TILE = 0x079c;

/** Rhinobot (docs/specs/objects/rhinobot-art.md): 8 frames, art in the S3 half, DPLC list right before the mapping. */
export const RHINOBOT_TABLES: DplcTables = {
  artOffset: 0x36732a,
  mapOffset: 0x3615a8,
  dplcOffset: 0x36156e,
  format: 's3k',
};
export const RHINOBOT_FRAME_COUNT = 8;
/** VRAM tile base of the first body slot, and the size of one body slot (second Rhinobot at +21). */
export const RHINOBOT_VRAM_TILE = 0x0500;
export const RHINOBOT_SLOT_TILES = 21;
export const RHINOBOT_MAX_SLOTS = 2;

function word(rom: Uint8Array, at: number): number {
  return ((rom[at] ?? 0) << 8) | (rom[at + 1] ?? 0);
}

/** Reads one frame: DPLC tiles unpacked to one byte per pixel, and its mapping pieces. */
export function extractDplcFrame(rom: Uint8Array, t: DplcTables, frame: number): SonicSpriteFrame {
  const dplcAddr = t.dplcOffset + word(rom, t.dplcOffset + frame * 2);
  const s3k = t.format === 's3k';
  const entryCount = word(rom, dplcAddr) + (s3k ? 1 : 0);
  const entryTiles = (req: number): number => (s3k ? req & 0x0f : (req >> 12) & 0x0f) + 1;
  const entryStart = (req: number): number => (s3k ? req >> 4 : req & 0x0fff);

  let totalTiles = 0;
  for (let i = 0; i < entryCount; i++) {
    totalTiles += entryTiles(word(rom, dplcAddr + 2 + i * 2));
  }
  const tiles = new Uint8Array(totalTiles * 64);
  let destTile = 0;
  for (let i = 0; i < entryCount; i++) {
    const req = word(rom, dplcAddr + 2 + i * 2);
    const numTiles = entryTiles(req);
    const startTile = entryStart(req);
    for (let n = 0; n < numTiles; n++) {
      const src = t.artOffset + (startTile + n) * 32;
      const dst = (destTile + n) * 64;
      for (let k = 0; k < 32; k++) {
        const byte = rom[src + k] ?? 0;
        tiles[dst + k * 2] = (byte >> 4) & 0x0f;
        tiles[dst + k * 2 + 1] = byte & 0x0f;
      }
    }
    destTile += numTiles;
  }

  const mapAddr = t.mapOffset + word(rom, t.mapOffset + frame * 2);
  const pieceCount = word(rom, mapAddr);
  const pieces: SonicSpritePiece[] = [];
  for (let p = 0; p < pieceCount; p++) {
    const base = mapAddr + 2 + p * 6;
    let yOffset = rom[base] ?? 0;
    if (yOffset > 127) yOffset -= 256;
    const size = rom[base + 1] ?? 0;
    const tileWord = word(rom, base + 2);
    let xOffset = word(rom, base + 4);
    if (xOffset > 32767) xOffset -= 65536;
    pieces.push({
      xOffset,
      yOffset,
      widthTiles: ((size >> 2) & 3) + 1,
      heightTiles: (size & 3) + 1,
      tileIndex: tileWord & 0x07ff,
      palette: (tileWord >> 13) & 3,
      hflip: (tileWord & 0x0800) !== 0,
      vflip: (tileWord & 0x1000) !== 0,
      priority: (tileWord & 0x8000) !== 0,
    });
  }
  return { frameId: frame, tiles, tileCount: totalTiles, pieces };
}

export type AnimEnd = 'loop' | 'goto' | 'delete';

export interface AnimScript {
  /** Each frame lasts delay + 1 ticks. */
  readonly delay: number;
  readonly frames: readonly number[];
  readonly end: AnimEnd;
  /** Target animation for `goto`. */
  readonly target: number;
}

/** Parses `count` scripts from a table of word offsets relative to the table start. */
export function parseAnimScripts(rom: Uint8Array, tableOffset: number, count: number): AnimScript[] {
  const scripts: AnimScript[] = [];
  for (let a = 0; a < count; a++) {
    let at = tableOffset + word(rom, tableOffset + a * 2);
    const delay = rom[at++] ?? 0;
    const frames: number[] = [];
    let end: AnimEnd = 'loop';
    let target = 0;
    for (let guard = 0; guard < 256; guard++) {
      const b = rom[at++] ?? 0xff;
      if (b === 0xff) {
        end = 'loop';
        break;
      }
      if (b === 0xfd) {
        end = 'goto';
        target = rom[at] ?? 0;
        break;
      }
      if (b === 0xfc) {
        end = 'delete';
        break;
      }
      frames.push(b);
    }
    scripts.push({ delay, frames, end, target });
  }
  return scripts;
}

/** Animate_Sprite equivalent: the owner writes `anim`; `step()` returns the frame to show this tick. */
export class AnimScriptPlayer {
  anim = 0;
  deleted = false;
  private lastAnim = -1;
  private index = 0;
  private timer = 0;
  private current = 0;

  private readonly scripts: readonly AnimScript[];

  constructor(scripts: readonly AnimScript[]) {
    this.scripts = scripts;
  }

  step(): number {
    let script = this.scripts[this.anim];
    if (script === undefined) return this.current;
    if (this.anim !== this.lastAnim) {
      this.lastAnim = this.anim;
      this.index = 0;
      this.timer = script.delay;
      this.current = script.frames[0] ?? 0;
      return this.current;
    }
    this.timer--;
    if (this.timer >= 0) return this.current;
    this.index++;
    if (this.index >= script.frames.length) {
      if (script.end === 'goto') {
        this.anim = script.target;
        this.lastAnim = this.anim;
        script = this.scripts[this.anim] ?? script;
        this.index = 0;
      } else if (script.end === 'delete') {
        this.deleted = true;
        this.index = script.frames.length - 1;
      } else {
        this.index = 0;
      }
    }
    this.timer = script.delay;
    this.current = script.frames[this.index] ?? this.current;
    return this.current;
  }
}
