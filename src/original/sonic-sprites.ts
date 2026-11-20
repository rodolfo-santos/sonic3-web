// Sonic sprite extraction, DPLC loading, and frame composition from ROM.
// Clean-room specification: docs/specs/player/sprites.md.
// ADR-0010, ADR-0014, ADR-0019 (Rule 1 & Rule 4), ADR-0024.

import type { SpriteDefinition } from '../core/frame/scene.ts';

export const SONIC_SPRITE_ROM_OFFSETS = {
  ART_UNC_SONIC: 0x100000,
  MAP_SONIC: 0x146620,
  MAP_SUPER_SONIC: 0x146816,
  PLC_SONIC: 0x148182,
  PLC_SUPER_SONIC: 0x148378,
  ANI_SUPER_TRANSFORM: 0x012ca4,
} as const;

export const SONIC_FRAME_IDS = {
  STAND: 0xba,
  WAIT: [0xbb, 0xbc, 0xbc, 0xbd, 0xbd, 0xbe, 0xbe] as const,
  WALK: [0x07, 0x08, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06] as const,
  WALK_BANKS: [
    [0x07, 0x08, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06], // 0 deg ($01..$08)
    [0x0f, 0x10, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e], // 45 deg ($09..$10)
    [0x17, 0x18, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16], // 90 deg ($11..$18)
    [0x1f, 0x20, 0x19, 0x1a, 0x1b, 0x1c, 0x1d, 0x1e], // 135 deg ($19..$20)
  ] as const,
  RUN: [0x21, 0x22, 0x23, 0x24] as const,
  RUN_BANKS: [
    [0x21, 0x22, 0x23, 0x24], // 0 deg ($21..$24)
    [0x25, 0x26, 0x27, 0x28], // 45 deg ($25..$28)
    [0x29, 0x2a, 0x2b, 0x2c], // 90 deg ($29..$2C)
    [0x2d, 0x2e, 0x2f, 0x30], // 135 deg ($2D..$30)
  ] as const,
  ROLL: [0x96, 0x97, 0x96, 0x98, 0x96, 0x99, 0x96, 0x9a] as const,
  SKID: [0x9d, 0x9e, 0x9f, 0xa0] as const,
  DUCK: [0x9b, 0x9c] as const,
  LOOK_UP: [0xc3, 0xc4] as const,
  PUSH: [0xb6, 0xb7, 0xb8, 0xb9] as const,
  SPINDASH: [0x86, 0x87, 0x86, 0x88, 0x86, 0x89, 0x86, 0x8a, 0x86, 0x8b] as const,
  HURT: [0x8c, 0x8d] as const,
  DEATH: 0x8f,
  DROWN: 0xa9, // AniSonic[$17]
  SPRING: [0x8e] as const, // AniSonic[$10]
  BREATHE: 0xac,
  BALANCE: [0xa4, 0xa5, 0xa6] as const,
  HANG: [0x90, 0x91, 0x92, 0x91] as const,
  VINE_SPIN_FIRST: 0x78,
  VINE_SPIN_COUNT: 8,
  VINE_HANG_FIRST: 0x90,
  HOLLOW_TREE_FIRST: 0x69,
  HOLLOW_TREE_COUNT: 15,
  FLIP: [0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x3b, 0x3c] as const,
} as const;

export interface SonicSpritePiece {
  readonly xOffset: number;
  readonly yOffset: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly tileIndex: number;
  readonly palette: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
  readonly priority: boolean;
}

export interface SonicSpriteFrame {
  readonly frameId: number;
  readonly tiles: Uint8Array;
  readonly tileCount: number;
  readonly pieces: readonly SonicSpritePiece[];
}

/**
 * Extracts a complete Sonic sprite frame (DPLC tiles and piece mappings) directly from ROM.
 */
export function extractSonicFrame(rom: Uint8Array, frame: number, superForm = false): SonicSpriteFrame {
  if (rom.byteLength < 0x150000) {
    throw new Error(`Invalid ROM size for Sonic sprites: expected at least 1376256 bytes, got ${rom.byteLength}`);
  }

  // 1. Parse DPLC (Dynamic Pattern Load Cues)
  const plcBase = superForm ? SONIC_SPRITE_ROM_OFFSETS.PLC_SUPER_SONIC : SONIC_SPRITE_ROM_OFFSETS.PLC_SONIC;
  const plcTableOffset = plcBase + frame * 2;
  const plcOffset = ((rom[plcTableOffset] ?? 0) << 8) | (rom[plcTableOffset + 1] ?? 0);
  const plcAddr = plcBase + plcOffset;
  const entryCount = ((rom[plcAddr] ?? 0) << 8) | (rom[plcAddr + 1] ?? 0);

  let totalTiles = 0;
  for (let i = 0; i < entryCount; i++) {
    const req = ((rom[plcAddr + 2 + i * 2] ?? 0) << 8) | (rom[plcAddr + 2 + i * 2 + 1] ?? 0);
    totalTiles += ((req >> 12) & 0x0f) + 1;
  }

  const tiles = new Uint8Array(totalTiles * 64);
  let destTile = 0;

  for (let i = 0; i < entryCount; i++) {
    const req = ((rom[plcAddr + 2 + i * 2] ?? 0) << 8) | (rom[plcAddr + 2 + i * 2 + 1] ?? 0);
    const numTiles = ((req >> 12) & 0x0f) + 1;
    const startTile = req & 0x0fff;

    for (let t = 0; t < numTiles; t++) {
      const srcTileBase = SONIC_SPRITE_ROM_OFFSETS.ART_UNC_SONIC + (startTile + t) * 32;
      const dstTileBase = (destTile + t) * 64;

      for (let y = 0; y < 8; y++) {
        const lineSrc = srcTileBase + (y * 4);
        const lineDst = dstTileBase + (y * 8);
        for (let b = 0; b < 4; b++) {
          const byte = rom[lineSrc + b] ?? 0;
          tiles[lineDst + (b * 2)] = (byte >> 4) & 0x0f;
          tiles[lineDst + (b * 2) + 1] = byte & 0x0f;
        }
      }
    }
    destTile += numTiles;
  }

  // 2. Parse Mapping Pieces (Map_Sonic)
  const mapBase = superForm ? SONIC_SPRITE_ROM_OFFSETS.MAP_SUPER_SONIC : SONIC_SPRITE_ROM_OFFSETS.MAP_SONIC;
  const mapTableOffset = mapBase + frame * 2;
  const mapOffset = ((rom[mapTableOffset] ?? 0) << 8) | (rom[mapTableOffset + 1] ?? 0);
  const mapAddr = mapBase + mapOffset;
  const pieceCount = ((rom[mapAddr] ?? 0) << 8) | (rom[mapAddr + 1] ?? 0);

  const pieces: SonicSpritePiece[] = [];

  for (let p = 0; p < pieceCount; p++) {
    const base = mapAddr + 2 + p * 6;
    let yOffset = rom[base] ?? 0;
    if (yOffset > 127) yOffset -= 256;

    const size = rom[base + 1] ?? 0;
    const widthTiles = ((size >> 2) & 3) + 1;
    const heightTiles = (size & 3) + 1;

    const tileWord = ((rom[base + 2] ?? 0) << 8) | (rom[base + 3] ?? 0);
    let xOffset = ((rom[base + 4] ?? 0) << 8) | (rom[base + 5] ?? 0);
    if (xOffset > 32767) xOffset -= 65536;

    const tileIndex = tileWord & 0x07ff;
    const palette = (tileWord >> 13) & 3;
    const vflip = (tileWord & 0x1000) !== 0;
    const hflip = (tileWord & 0x0800) !== 0;
    const priority = (tileWord & 0x8000) !== 0;

    pieces.push({
      xOffset,
      yOffset,
      widthTiles,
      heightTiles,
      tileIndex,
      palette,
      vflip,
      hflip,
      priority,
    });
  }

  return {
    frameId: frame,
    tiles,
    tileCount: totalTiles,
    pieces,
  };
}

export interface SonicAnimationSet {
  readonly stand: SonicSpriteFrame;
  readonly transform: readonly SonicSpriteFrame[];
  readonly wait: readonly SonicSpriteFrame[];
  readonly walk: readonly SonicSpriteFrame[];
  readonly walkBanks: readonly (readonly SonicSpriteFrame[])[];
  readonly run: readonly SonicSpriteFrame[];
  readonly runBanks: readonly (readonly SonicSpriteFrame[])[];
  readonly roll: readonly SonicSpriteFrame[];
  readonly skid: readonly SonicSpriteFrame[];
  readonly duck: readonly SonicSpriteFrame[];
  readonly lookUp: readonly SonicSpriteFrame[];
  readonly push: readonly SonicSpriteFrame[];
  readonly spindash: readonly SonicSpriteFrame[];
  readonly hurt: readonly SonicSpriteFrame[];
  readonly death: SonicSpriteFrame;
  readonly drown: SonicSpriteFrame;
  readonly spring: readonly SonicSpriteFrame[];
  readonly breathe: SonicSpriteFrame;
  readonly balance: readonly SonicSpriteFrame[];
  readonly hang: readonly SonicSpriteFrame[];
  readonly flip: readonly SonicSpriteFrame[];
  /** Hollow tree spiral frames $69..$77, indexed by (frame - $69). */
  readonly hollowTree: readonly SonicSpriteFrame[];
  /** Ride vine spin poses $78..$7F, indexed by (frame - $78). */
  readonly vineSpin: readonly SonicSpriteFrame[];
}

/**
 * Extracts all standard Sonic animation banks and slope banks from the ROM.
 */
export function extractSonicAnimations(rom: Uint8Array, superForm = false): SonicAnimationSet {
  const readFrame = (id: number) => extractSonicFrame(rom, id, superForm);
  const stand = readFrame(SONIC_FRAME_IDS.STAND);
  // AniSonic $1F: one delay byte followed by thirteen pose IDs, in the Super mapping bank.
  const transform: SonicSpriteFrame[] = [];
  if (superForm) {
    const start = SONIC_SPRITE_ROM_OFFSETS.ANI_SUPER_TRANSFORM + 1;
    const poses = new Map<number, SonicSpriteFrame>();
    for (const id of rom.subarray(start, start + 13)) {
      const pose = poses.get(id) ?? readFrame(id);
      poses.set(id, pose);
      transform.push(pose);
    }
  }
  const wait = SONIC_FRAME_IDS.WAIT.map(readFrame);
  const walkBanks = SONIC_FRAME_IDS.WALK_BANKS.map((bank) =>
    bank.map(readFrame),
  );
  const runBanks = SONIC_FRAME_IDS.RUN_BANKS.map((bank) =>
    bank.map(readFrame),
  );
  const roll = SONIC_FRAME_IDS.ROLL.map(readFrame);
  const skid = SONIC_FRAME_IDS.SKID.map(readFrame);
  const duck = SONIC_FRAME_IDS.DUCK.map(readFrame);
  const lookUp = SONIC_FRAME_IDS.LOOK_UP.map(readFrame);
  const push = SONIC_FRAME_IDS.PUSH.map(readFrame);
  const spindash = SONIC_FRAME_IDS.SPINDASH.map(readFrame);
  const hurt = SONIC_FRAME_IDS.HURT.map(readFrame);
  const death = readFrame(SONIC_FRAME_IDS.DEATH);
  const drown = readFrame(SONIC_FRAME_IDS.DROWN);
  const spring = SONIC_FRAME_IDS.SPRING.map(readFrame);
  const breathe = readFrame(SONIC_FRAME_IDS.BREATHE);
  const balance = SONIC_FRAME_IDS.BALANCE.map(readFrame);
  const hang = SONIC_FRAME_IDS.HANG.map(readFrame);
  const flip = SONIC_FRAME_IDS.FLIP.map(readFrame);
  const vineSpin: SonicSpriteFrame[] = [];
  for (let i = 0; i < SONIC_FRAME_IDS.VINE_SPIN_COUNT; i++) {
    vineSpin.push(readFrame(SONIC_FRAME_IDS.VINE_SPIN_FIRST + i));
  }
  const hollowTree: SonicSpriteFrame[] = [];
  for (let i = 0; i < SONIC_FRAME_IDS.HOLLOW_TREE_COUNT; i++) {
    hollowTree.push(readFrame(SONIC_FRAME_IDS.HOLLOW_TREE_FIRST + i));
  }

  return {
    stand,
    transform,
    wait,
    walk: walkBanks[0] ?? [],
    walkBanks,
    run: runBanks[0] ?? [],
    runBanks,
    roll,
    skid,
    duck,
    lookUp,
    push,
    spindash,
    hurt,
    death,
    drown,
    spring,
    breathe,
    balance,
    hang,
    flip,
    hollowTree,
    vineSpin,
  };
}

/**
 * Computes the slope animation bank (0..3) and effective object render flips
 * for ground walk/run animations per Sonic_Ani_Slope (docs/specs/player/sprites.md:219-231).
 */
export function computeSlopeRenderOrientation(
  angle: number,
  facingLeft: boolean,
): {
  readonly slopeBank: 0 | 1 | 2 | 3;
  readonly hFlip: boolean;
  readonly vFlip: boolean;
} {
  let d0 = angle & 0xff;
  // In 8-bit two's complement, <= 0 is d0 === 0 or d0 >= 0x80
  if (d0 === 0 || d0 >= 0x80) {
    d0 = (d0 - 1) & 0xff;
  }
  if (!facingLeft) {
    d0 = (~d0) & 0xff;
  }
  d0 = (d0 + 0x10) & 0xff;

  const invertFlips = (d0 & 0x80) !== 0;
  const hFlip = facingLeft !== invertFlips;
  const vFlip = invertFlips;
  const slopeBank = ((d0 >> 5) & 0x03) as 0 | 1 | 2 | 3;

  return { slopeBank, hFlip, vFlip };
}

/**
 * Builds the array of SpriteDefinition objects for the renderer from a SonicSpriteFrame.
 * Handles Mega Drive Draw_Sprite horizontal and vertical flip formulas (docs/specs/player/sprites.md:123-143).
 */
export function buildSonicSprites(
  frame: SonicSpriteFrame,
  screenX: number,
  screenY: number,
  facingLeft: boolean,
  baseTileId: number,
  objVFlip: boolean = false,
  priority: boolean = true,
): SpriteDefinition[] {
  const result: SpriteDefinition[] = [];
  const pieces = frame.pieces;

  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p === undefined) continue;

    const widthPx = p.widthTiles << 3;
    const heightPx = p.heightTiles << 3;
    let pieceX: number;
    let effectiveHFlip: boolean;

    if (facingLeft) {
      pieceX = screenX - p.xOffset - widthPx;
      effectiveHFlip = !p.hflip;
    } else {
      pieceX = screenX + p.xOffset;
      effectiveHFlip = p.hflip;
    }

    let pieceY: number;
    let effectiveVFlip: boolean;

    if (objVFlip) {
      pieceY = screenY - p.yOffset - heightPx;
      effectiveVFlip = !p.vflip;
    } else {
      pieceY = screenY + p.yOffset;
      effectiveVFlip = p.vflip;
    }

    result.push({
      x: pieceX,
      y: pieceY,
      widthTiles: p.widthTiles,
      heightTiles: p.heightTiles,
      baseTileId: baseTileId + p.tileIndex,
      palette: p.palette,
      hflip: effectiveHFlip,
      vflip: effectiveVFlip,
      priority,
    });
  }

  return result;
}
