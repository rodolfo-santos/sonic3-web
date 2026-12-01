// Tails sprite extraction, DPLC loading (with >= $D1 ArtUnc_Tails_Extra switch),
// Obj_Tails_Tail extraction, palettes, and clean-room animation state machines.
// Clean-room specification: docs/specs/player/tails-sprites.md and docs/specs/player/tails.md.
// ADR-0001, ADR-0010, ADR-0014, ADR-0019 (Rule 1 & Rule 4), ADR-0024.

import { getArcTan } from '../core/fixed/index.ts';
import type { SonicSpriteFrame, SonicSpritePiece } from './sonic-sprites.ts';

export const TAILS_MIN_ROM_SIZE = 0x400000; // 4 MiB combined S3&K image

export const TAILS_SPRITE_ROM_OFFSETS = {
  ART_UNC_TAILS: 0x3200e0, // Sonic 3 half (+$200000), 91456 B (2858 tiles), frame < $D1
  ART_UNC_TAILS_END: 0x336620,
  ART_UNC_TAILS_EXTRA: 0x143d00, // S&K half, 10528 B (329 tiles), frame >= $D1
  ART_UNC_TAILS_EXTRA_END: 0x146620,
  ART_EXTRA_FRAME_THRESHOLD: 0xd1, // 209
  MAP_TAILS: 0x148eb8, // S&K half, 251 frames ($00..$FA)
  PLC_TAILS: 0x14a08a, // S&K half, 251 frames ($00..$FA)
  ANI_TAILS: 0x015ab0, // S&K half, 42 scripts ($00..$29)
  ART_UNC_TAILS_TAIL: 0x336620, // Sonic 3 half (+$200000), 4448 B (139 tiles)
  ART_UNC_TAILS_TAIL_END: 0x337780,
  MAP_TAILS_TAIL: 0x344bb8, // Sonic 3 half (+$200000), 45 frames ($00..$2C)
  PLC_TAILS_TAIL: 0x344d74, // Sonic 3 half (+$200000), 45 frames ($00..$2C)
  TAIL_ANI_SELECTION: 0x016164, // S&K half, 50 bytes ($00..$31)
  ANI_TAILS_TAIL: 0x016196, // S&K half, 13 scripts ($00..$0C)
  PAL_SONIC_TAILS: 0x0a8a3c, // S&K half, 32 B active (16 CRAM words, line 0)
  PAL_AIZ_WATER: 0x0a8c9c, // S&K half, 128 B total (first 32 B = line 0)
  PAL_CYCLE_SUPER_TAILS: 0x003a8a, // S&K half, 6 steps x 3 CRAM words (36 B)
} as const;

export const TAILS_VRAM_TILES = {
  PLAYER_2: 0x06a0, // 1696 (VRAM byte $D400)
  PLAYER_2_TAIL: 0x06b0, // 1712 (VRAM byte $D600)
} as const;

export const TAILS_FRAME_COUNTS = {
  BODY: 251, // $00..$FA
  TAIL: 45, // $00..$2C
  BODY_ANIMS: 42, // $00..$29
  TAIL_ANI_SELECTION: 50, // $00..$31
  TAIL_ANIMS: 13, // $00..$0C
  SUPER_PALETTE_STEPS: 6,
} as const;

export const TAILS_KEY_FRAMES = {
  STAND: 0xad, // First idle pose in AniTails05 (173 dec); never use $00
  TAIL_IDLE_FIRST: 0x22, // First frame of AniTails_Tail01 ($22..$26)
  PUSH_FIRST: 0xa9,
  PUSH_LAST: 0xac,
} as const;

export const TAILS_ANIM_IDS = {
  WALK: 0x00,
  RUN: 0x01,
  ROLL: 0x02,
  ROLL2: 0x03,
  PUSH: 0x04,
  WAIT: 0x05,
  BALANCE: 0x06,
  LOOK_UP: 0x07,
  DUCK: 0x08,
  SPINDASH: 0x09,
  SKID: 0x0d,
  SPRING: 0x10,
  HANG2: 0x14,
  BUBBLE: 0x15,
  DEATH: 0x16,
  DROWN: 0x17,
  HURT_A: 0x1a,
  HURT_B: 0x1b,
  BLANK: 0x1c,
  DASH: 0x1f,
  FLY: 0x20,
  FLY2: 0x21,
  CARRY: 0x22,
  ASCEND: 0x23,
  FLY_TIRED: 0x24,
  SWIM: 0x25,
  SWIM2: 0x26,
  SWIM_CARRY: 0x27,
  SWIM_TIRED: 0x28,
  SUPER_TRANSFORM: 0x29,
} as const;

export type TailsAnimEndKind = 'loop' | 'loop-back' | 'goto' | 'stop';

export interface TailsAnimScript {
  readonly header: number;
  readonly frames: readonly number[];
  readonly end: TailsAnimEndKind;
  readonly param: number;
}

export interface TailsDplcSlice {
  readonly artBase: number;
  readonly startTile: number;
  readonly numTiles: number;
  readonly romAddress: number;
}

export interface TailsSpriteAssets {
  readonly bodyFrames: readonly SonicSpriteFrame[];
  readonly tailFrames: readonly SonicSpriteFrame[];
  readonly bodyScripts: readonly TailsAnimScript[];
  readonly tailScripts: readonly TailsAnimScript[];
  readonly tailAniSelection: Uint8Array;
  readonly normalPalette: Uint16Array;
  readonly waterPaletteLine0: Uint16Array;
  readonly superPaletteCycle: Uint16Array;
}

function readU16BE(rom: Uint8Array, offset: number): number {
  return ((rom[offset] ?? 0) << 8) | (rom[offset + 1] ?? 0);
}

/** Selects ArtUnc_Tails (< $D1, Sonic 3 half) vs ArtUnc_Tails_Extra (>= $D1, S&K half). */
export function resolveTailsBodyArtBase(frame: number): number {
  return frame < TAILS_SPRITE_ROM_OFFSETS.ART_EXTRA_FRAME_THRESHOLD
    ? TAILS_SPRITE_ROM_OFFSETS.ART_UNC_TAILS
    : TAILS_SPRITE_ROM_OFFSETS.ART_UNC_TAILS_EXTRA;
}

/** Decodes a 16-bit Sonic-format DPLC request word for Tails body or tail. */
export function resolveTailsDplcSlice(artBase: number, req: number): TailsDplcSlice {
  const numTiles = ((req >> 12) & 0x0f) + 1;
  const startTile = req & 0x0fff;
  return {
    artBase,
    startTile,
    numTiles,
    romAddress: artBase + startTile * 32,
  };
}

function extractFrameFromTables(
  rom: Uint8Array,
  frame: number,
  artBase: number,
  mapBase: number,
  plcBase: number,
): SonicSpriteFrame {
  const plcOffset = readU16BE(rom, plcBase + frame * 2);
  const plcAddr = plcBase + plcOffset;
  const entryCount = readU16BE(rom, plcAddr);

  let totalTiles = 0;
  for (let i = 0; i < entryCount; i++) {
    const req = readU16BE(rom, plcAddr + 2 + i * 2);
    totalTiles += ((req >> 12) & 0x0f) + 1;
  }

  const tiles = new Uint8Array(totalTiles * 64);
  let destTile = 0;

  for (let i = 0; i < entryCount; i++) {
    const req = readU16BE(rom, plcAddr + 2 + i * 2);
    const slice = resolveTailsDplcSlice(artBase, req);
    for (let t = 0; t < slice.numTiles; t++) {
      const srcTileBase = slice.romAddress + t * 32;
      const dstTileBase = (destTile + t) * 64;
      for (let y = 0; y < 8; y++) {
        const lineSrc = srcTileBase + y * 4;
        const lineDst = dstTileBase + y * 8;
        for (let b = 0; b < 4; b++) {
          const byte = rom[lineSrc + b] ?? 0;
          tiles[lineDst + b * 2] = (byte >> 4) & 0x0f;
          tiles[lineDst + b * 2 + 1] = byte & 0x0f;
        }
      }
    }
    destTile += slice.numTiles;
  }

  const mapOffset = readU16BE(rom, mapBase + frame * 2);
  const mapAddr = mapBase + mapOffset;
  const pieceCount = readU16BE(rom, mapAddr);
  const pieces: SonicSpritePiece[] = [];

  for (let p = 0; p < pieceCount; p++) {
    const base = mapAddr + 2 + p * 6;
    let yOffset = rom[base] ?? 0;
    if (yOffset > 127) yOffset -= 256;

    const size = rom[base + 1] ?? 0;
    const widthTiles = ((size >> 2) & 3) + 1;
    const heightTiles = (size & 3) + 1;

    const tileWord = readU16BE(rom, base + 2);
    let xOffset = readU16BE(rom, base + 4);
    if (xOffset > 32767) xOffset -= 65536;

    pieces.push({
      xOffset,
      yOffset,
      widthTiles,
      heightTiles,
      tileIndex: tileWord & 0x07ff,
      palette: (tileWord >> 13) & 3,
      vflip: (tileWord & 0x1000) !== 0,
      hflip: (tileWord & 0x0800) !== 0,
      priority: (tileWord & 0x8000) !== 0,
    });
  }

  return {
    frameId: frame,
    tiles,
    tileCount: totalTiles,
    pieces,
  };
}

function assertRomSize(rom: Uint8Array): void {
  if (rom.byteLength < TAILS_MIN_ROM_SIZE) {
    throw new Error(
      `Invalid ROM size for Tails sprites: expected at least ${TAILS_MIN_ROM_SIZE} bytes, got ${rom.byteLength}`,
    );
  }
}

/** Extracts one Tails body frame (0..250), switching art bank at frame >= $D1 (Tails_Load_PLC). */
export function extractTailsFrame(rom: Uint8Array, frame: number): SonicSpriteFrame {
  assertRomSize(rom);
  if (frame < 0 || frame >= TAILS_FRAME_COUNTS.BODY) {
    throw new RangeError(`Tails body frame out of range: ${frame}`);
  }
  return extractFrameFromTables(
    rom,
    frame,
    resolveTailsBodyArtBase(frame),
    TAILS_SPRITE_ROM_OFFSETS.MAP_TAILS,
    TAILS_SPRITE_ROM_OFFSETS.PLC_TAILS,
  );
}

/** Extracts one Obj_Tails_Tail frame (0..44) from the Sonic 3 half (Tails_Tail_Load_PLC). */
export function extractTailsTailFrame(rom: Uint8Array, frame: number): SonicSpriteFrame {
  assertRomSize(rom);
  if (frame < 0 || frame >= TAILS_FRAME_COUNTS.TAIL) {
    throw new RangeError(`Tails tail frame out of range: ${frame}`);
  }
  return extractFrameFromTables(
    rom,
    frame,
    TAILS_SPRITE_ROM_OFFSETS.ART_UNC_TAILS_TAIL,
    TAILS_SPRITE_ROM_OFFSETS.MAP_TAILS_TAIL,
    TAILS_SPRITE_ROM_OFFSETS.PLC_TAILS_TAIL,
  );
}

/** Parses AniTails ($015AB0, 42 scripts) or AniTails_Tail ($016196, 13 scripts) from the ROM. */
export function parseTailsAnimScripts(
  rom: Uint8Array,
  tableOffset: number,
  count: number,
): TailsAnimScript[] {
  const scripts: TailsAnimScript[] = [];
  for (let i = 0; i < count; i++) {
    const rel = readU16BE(rom, tableOffset + i * 2);
    let at = tableOffset + rel;
    const header = rom[at++] ?? 0;
    const frames: number[] = [];
    let end: TailsAnimEndKind = 'loop';
    let param = 0;

    for (let guard = 0; guard < 256 && at < rom.byteLength; guard++) {
      const byte = rom[at++] ?? 0xff;
      if (byte === 0xff) {
        end = 'loop';
        break;
      }
      if (byte === 0xfe) {
        end = 'loop-back';
        param = rom[at] ?? 0;
        break;
      }
      if (byte === 0xfd) {
        end = 'goto';
        param = rom[at] ?? 0;
        break;
      }
      if (byte === 0xfc) {
        end = 'stop';
        break;
      }
      frames.push(byte);
    }

    scripts.push({ header, frames, end, param });
  }
  return scripts;
}

/** Reads the 50-byte Obj_Tails_Tail_AniSelection table ($016164) from the ROM. */
export function readTailsTailAniSelection(rom: Uint8Array): Uint8Array {
  assertRomSize(rom);
  return rom.slice(
    TAILS_SPRITE_ROM_OFFSETS.TAIL_ANI_SELECTION,
    TAILS_SPRITE_ROM_OFFSETS.TAIL_ANI_SELECTION + TAILS_FRAME_COUNTS.TAIL_ANI_SELECTION,
  );
}

/** Reads Pal_SonicTails ($0A8A3C, 16 CRAM words, line 0). */
export function readTailsNormalPalette(rom: Uint8Array): Uint16Array {
  assertRomSize(rom);
  const palette = new Uint16Array(16);
  for (let i = 0; i < 16; i++) {
    palette[i] = readU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_SONIC_TAILS + i * 2);
  }
  return palette;
}

/** Reads line 0 of Pal_AIZ_Water ($0A8C9C, first 16 CRAM words). */
export function readTailsWaterPaletteLine0(rom: Uint8Array): Uint16Array {
  assertRomSize(rom);
  const palette = new Uint16Array(16);
  for (let i = 0; i < 16; i++) {
    palette[i] = readU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_AIZ_WATER + i * 2);
  }
  return palette;
}

/** Reads PalCycle_SuperTails ($003A8A, 6 steps x 3 CRAM words). */
export function readSuperTailsPaletteCycle(rom: Uint8Array): Uint16Array {
  assertRomSize(rom);
  const words = TAILS_FRAME_COUNTS.SUPER_PALETTE_STEPS * 3;
  const cycle = new Uint16Array(words);
  for (let i = 0; i < words; i++) {
    cycle[i] = readU16BE(rom, TAILS_SPRITE_ROM_OFFSETS.PAL_CYCLE_SUPER_TAILS + i * 2);
  }
  return cycle;
}

/**
 * Applies one step (0..5) of PalCycle_SuperTails onto CRAM line 0.
 * Writes indices 8, 9, and 11 (+$10, +$12, +$16), leaving index 10 (+$14) untouched
 * per SuperHyper_PalCycle_ApplyTails (docs/specs/player/tails-sprites.md §Paletas, TS-6).
 */
export function applySuperTailsPaletteStep(
  targetLine0: Uint16Array,
  cycle: Uint16Array,
  step: number,
): void {
  const safeStep = ((step % TAILS_FRAME_COUNTS.SUPER_PALETTE_STEPS) + TAILS_FRAME_COUNTS.SUPER_PALETTE_STEPS) %
    TAILS_FRAME_COUNTS.SUPER_PALETTE_STEPS;
  const base = safeStep * 3;
  targetLine0[8] = cycle[base] ?? 0;
  targetLine0[9] = cycle[base + 1] ?? 0;
  targetLine0[11] = cycle[base + 2] ?? 0;
}

/** Extracts all Tails body/tail frames, scripts, selection table and palettes from the 4 MiB ROM. */
export function extractTailsSpriteAssets(rom: Uint8Array): TailsSpriteAssets {
  assertRomSize(rom);
  const bodyFrames: SonicSpriteFrame[] = [];
  for (let f = 0; f < TAILS_FRAME_COUNTS.BODY; f++) {
    bodyFrames.push(extractTailsFrame(rom, f));
  }
  const tailFrames: SonicSpriteFrame[] = [];
  for (let f = 0; f < TAILS_FRAME_COUNTS.TAIL; f++) {
    tailFrames.push(extractTailsTailFrame(rom, f));
  }
  return {
    bodyFrames,
    tailFrames,
    bodyScripts: parseTailsAnimScripts(
      rom,
      TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS,
      TAILS_FRAME_COUNTS.BODY_ANIMS,
    ),
    tailScripts: parseTailsAnimScripts(
      rom,
      TAILS_SPRITE_ROM_OFFSETS.ANI_TAILS_TAIL,
      TAILS_FRAME_COUNTS.TAIL_ANIMS,
    ),
    tailAniSelection: readTailsTailAniSelection(rom),
    normalPalette: readTailsNormalPalette(rom),
    waterPaletteLine0: readTailsWaterPaletteLine0(rom),
    superPaletteCycle: readSuperTailsPaletteCycle(rom),
  };
}

// --- Clean-room animation state machines (Animate_Tails and Obj_Tails_Tail_Main) ---

export interface TailsBodyAnimState {
  anim: number;
  prevAnim: number;
  animFrame: number;
  animTimer: number;
  mappingFrame: number;
  hFlip: boolean;
  vFlip: boolean;
}

export interface TailsBodyAnimInput {
  readonly anim: number;
  readonly groundVel: number;
  readonly angle: number;
  readonly facingLeft: boolean;
  readonly pushing: boolean;
  readonly doubleSpeedAnim?: boolean;
  readonly reverseGravity?: boolean;
}

export function createTailsBodyAnimState(): TailsBodyAnimState {
  return {
    anim: TAILS_ANIM_IDS.WAIT,
    prevAnim: -1,
    animFrame: 0,
    animTimer: 0,
    mappingFrame: TAILS_KEY_FRAMES.STAND,
    hFlip: false,
    vFlip: false,
  };
}

export function resetTailsBodyAnimState(state: TailsBodyAnimState): void {
  state.anim = TAILS_ANIM_IDS.WAIT;
  state.prevAnim = -1;
  state.animFrame = 0;
  state.animTimer = 0;
  state.mappingFrame = TAILS_KEY_FRAMES.STAND;
  state.hFlip = false;
  state.vFlip = false;
}

/**
 * Steps Animate_Tails (docs/specs/player/tails-sprites.md §Máquina de Animação do Corpo).
 * Supports standard fixed-delay scripts, 3-band locomotion ($00 Walk < $0600, $01 Run < $0700,
 * $1F Dash >= $0700) with 4 slope banks, and Status_Push inside the $FF branch.
 */
export function stepTailsBodyAnimation(
  state: TailsBodyAnimState,
  scripts: readonly TailsAnimScript[],
  input: TailsBodyAnimInput,
): void {
  const reverseGravity = input.reverseGravity ?? false;
  state.anim = input.anim;

  if (state.anim !== state.prevAnim) {
    state.prevAnim = state.anim;
    state.animFrame = 0;
    state.animTimer = 0;
  }

  const script = scripts[state.anim];
  if (script === undefined) {
    state.hFlip = input.facingLeft;
    state.vFlip = reverseGravity;
    return;
  }

  if (script.header < 0x80) {
    state.hFlip = input.facingLeft;
    state.vFlip = reverseGravity;
    state.animTimer -= 1;
    if (state.animTimer >= 0) return;

    state.animTimer = script.header;
    if (state.animFrame >= script.frames.length) {
      if (script.end === 'goto') {
        state.anim = script.param;
        state.prevAnim = script.param;
        state.animFrame = 0;
        const nextScript = scripts[state.anim];
        if (nextScript !== undefined && nextScript.header < 0x80 && nextScript.frames.length > 0) {
          state.animTimer = nextScript.header;
          state.mappingFrame = nextScript.frames[0] ?? state.mappingFrame;
          state.animFrame = 1;
        }
        return;
      }
      if (script.end === 'loop-back') {
        state.animFrame = Math.max(0, script.frames.length - script.param);
      } else {
        state.animFrame = 0;
      }
    }

    const frame = script.frames[state.animFrame];
    if (frame !== undefined) {
      state.mappingFrame = frame;
    }
    state.animFrame += 1;
    return;
  }

  // $FF ground locomotion & Status_Push branch (sonic3k.asm:29468-29550@73de97c)
  if (script.header === 0xff) {
    let angle = input.angle & 0xff;
    if (angle > 0 && angle < 0x80) {
      angle = (angle - 1) & 0xff;
    }
    if (!input.facingLeft) {
      angle = (~angle) & 0xff;
    }
    angle = (angle + 0x10) & 0xff;
    const flipInvert = (angle & 0x80) !== 0 ? 0x03 : 0;
    const renderBits = (input.facingLeft ? 1 : 0) ^ flipInvert;
    state.hFlip = (renderBits & 1) !== 0;
    state.vFlip = (renderBits & 2) !== 0;

    let absVel = Math.abs(input.groundVel);

    // Status_Push inside $FF branch -> AniTails04 ($A9..$AC), timer = max(0, ($0800 - abs_vel) >> 6)
    if (input.pushing) {
      const pushScript = scripts[TAILS_ANIM_IDS.PUSH];
      // render_flags keep facing ^ flip_invert computed above (sonic3k.asm:29494-29497@73de97c);
      // the caller then applies the normal reverse-gravity V-flip toggle (sonic3k.asm:26295-26297@73de97c),
      // before any early return so the flag stays consistent while the push timer runs.
      if (reverseGravity) state.vFlip = !state.vFlip;
      if (pushScript === undefined || pushScript.frames.length === 0) return;
      state.animTimer -= 1;
      if (state.animTimer >= 0) return;
      state.animTimer = Math.max(0, (0x0800 - absVel) >> 6);
      if (state.animFrame >= pushScript.frames.length) {
        state.animFrame = 0;
      }
      state.mappingFrame = pushScript.frames[state.animFrame] ?? TAILS_KEY_FRAMES.PUSH_FIRST;
      state.animFrame += 1;
      return;
    }

    const bankPair = (angle >> 4) & 0x06; // 0, 2, 4, 6
    if (input.doubleSpeedAnim) {
      absVel <<= 1;
    }

    let selectedScript: TailsAnimScript | undefined;
    let bankOffset: number;
    if (absVel < 0x0600) {
      selectedScript = scripts[TAILS_ANIM_IDS.WALK];
      bankOffset = bankPair * 4; // 0, 8, 16, 24
    } else if (absVel < 0x0700) {
      selectedScript = scripts[TAILS_ANIM_IDS.RUN];
      bankOffset = bankPair * 2; // 0, 4, 8, 12
    } else {
      selectedScript = scripts[TAILS_ANIM_IDS.DASH];
      bankOffset = bankPair; // 0, 2, 4, 6
    }

    if (selectedScript !== undefined && selectedScript.frames.length > 0) {
      if (state.animFrame >= selectedScript.frames.length) {
        state.animFrame = 0;
      }
      const baseFrame = selectedScript.frames[state.animFrame] ?? 0;
      state.mappingFrame = baseFrame + bankOffset;
      state.animTimer -= 1;
      if (state.animTimer < 0) {
        state.animTimer = Math.max(0, (0x0800 - absVel) >> 8);
        state.animFrame += 1;
      }
    }

    if (reverseGravity) {
      state.vFlip = !state.vFlip;
    }
  }
}

export interface TailsTailAnimState {
  anim: number;
  prevAnim: number;
  lastParentAnimKey: number;
  animFrame: number;
  animTimer: number;
  mappingFrame: number;
  hFlip: boolean;
  vFlip: boolean;
}

export interface TailsTailAnimInput {
  readonly parentAnim: number;
  readonly parentMappingFrame: number;
  readonly parentXVel: number;
  readonly parentYVel: number;
  readonly facingLeft: boolean;
  readonly pushing: boolean;
  readonly windTunnel?: boolean;
  readonly reverseGravity?: boolean;
}

export function createTailsTailAnimState(): TailsTailAnimState {
  return {
    anim: 0,
    prevAnim: -1,
    lastParentAnimKey: -1,
    animFrame: 0,
    animTimer: 0,
    mappingFrame: 0,
    hFlip: false,
    vFlip: false,
  };
}

export function resetTailsTailAnimState(state: TailsTailAnimState): void {
  state.anim = 0;
  state.prevAnim = -1;
  state.lastParentAnimKey = -1;
  state.animFrame = 0;
  state.animTimer = 0;
  state.mappingFrame = 0;
  state.hFlip = false;
  state.vFlip = false;
}

/**
 * Steps Obj_Tails_Tail_Main + Animate_Tails_Part2 (docs/specs/player/tails-sprites.md §Obj_Tails_Tail).
 * Resolves tail animation from Obj_Tails_Tail_AniSelection (including Status_Push $A9..$AC override),
 * and implements 8-direction velocity-angle rotation for tail.anim == $03 (header $FC).
 */
export function stepTailsTailAnimation(
  state: TailsTailAnimState,
  scripts: readonly TailsAnimScript[],
  aniSelection: Uint8Array,
  input: TailsTailAnimInput,
): void {
  const reverseGravity = input.reverseGravity ?? false;
  let key = input.parentAnim;

  // Push override (sonic3k.asm:30083-30093@73de97c)
  if (
    input.pushing &&
    !input.windTunnel &&
    input.parentMappingFrame >= TAILS_KEY_FRAMES.PUSH_FIRST &&
    input.parentMappingFrame <= TAILS_KEY_FRAMES.PUSH_LAST
  ) {
    key = TAILS_ANIM_IDS.PUSH;
  }

  if (key !== state.lastParentAnimKey) {
    state.lastParentAnimKey = key;
    state.anim = aniSelection[key] ?? 0;
  }

  if (state.anim !== state.prevAnim) {
    state.prevAnim = state.anim;
    state.animFrame = 0;
    state.animTimer = 0;
  }

  const script = scripts[state.anim];
  if (script === undefined) {
    state.mappingFrame = 0;
    return;
  }

  // Directional 8-way rotation mode ($FC, AniTails_Tail03, sonic3k.asm:29603-29646@73de97c)
  if (script.header === 0xfc) {
    state.animTimer -= 1;
    if (state.animTimer >= 0) return;

    let angle = getArcTan(input.parentXVel, input.parentYVel);
    const facing = input.facingLeft ? 1 : 0;
    if (facing === 0) {
      angle = (~angle) & 0xff;
    } else {
      angle = (angle + 0x80) & 0xff;
    }
    angle = (angle + 0x10) & 0xff;
    const flipInvert = (angle & 0x80) !== 0 ? 0x03 : 0;
    const renderBits = facing ^ flipInvert;
    state.hFlip = (renderBits & 1) !== 0;
    state.vFlip = (renderBits & 2) !== 0;
    if (reverseGravity) {
      state.vFlip = !state.vFlip;
    }

    const bankOffset = (angle >> 3) & 0x0c; // 0, 4, 8, 12
    state.animTimer = 3;
    if (state.animFrame >= script.frames.length) {
      state.animFrame = 0;
    }
    const baseFrame = script.frames[state.animFrame] ?? 0x05;
    state.animFrame += 1;
    state.mappingFrame = baseFrame + bankOffset;
    return;
  }

  // Standard table-driven tail script
  state.hFlip = input.facingLeft;
  state.vFlip = reverseGravity;
  state.animTimer -= 1;
  if (state.animTimer >= 0) return;

  state.animTimer = script.header;
  if (state.animFrame >= script.frames.length) {
    if (script.end === 'goto') {
      state.anim = script.param;
      state.prevAnim = script.param;
      state.animFrame = 0;
      const nextScript = scripts[state.anim];
      if (nextScript !== undefined && nextScript.header < 0x80 && nextScript.frames.length > 0) {
        state.animTimer = nextScript.header;
        state.mappingFrame = nextScript.frames[0] ?? 0;
        state.animFrame = 1;
      }
      return;
    }
    if (script.end === 'loop-back') {
      state.animFrame = Math.max(0, script.frames.length - script.param);
    } else {
      state.animFrame = 0;
    }
  }
  state.mappingFrame = script.frames[state.animFrame] ?? 0;
  state.animFrame += 1;
}
