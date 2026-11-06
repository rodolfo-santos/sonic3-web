// Sonic sprite extraction, DPLC loading, and frame composition from ROM.
// Clean-room specification: docs/specs/player/sprites.md.
// ADR-0010, ADR-0014, ADR-0019 (Rule 1 & Rule 4), ADR-0024.

import type { SpriteDefinition } from '../core/frame/scene.ts';

export const SONIC_SPRITE_ROM_OFFSETS = {
  ART_UNC_SONIC: 0x100000,
  MAP_SONIC: 0x146620,
  PLC_SONIC: 0x148182,
} as const;

export const SONIC_FRAME_IDS = {
  STAND: 0xba,
  WALK: [0x07, 0x08, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06] as const,
  RUN: [0x21, 0x22, 0x23, 0x24] as const,
  ROLL: [0x96, 0x9a, 0x97, 0x9a, 0x98, 0x9a, 0x99, 0x9a] as const,
  SKID: [0x9d, 0x9e, 0x9f, 0xa0] as const,
  DUCK: [0x9b, 0x9c] as const,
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
export function extractSonicFrame(rom: Uint8Array, frame: number): SonicSpriteFrame {
  if (rom.byteLength < 0x150000) {
    throw new Error(`Invalid ROM size for Sonic sprites: expected at least 1376256 bytes, got ${rom.byteLength}`);
  }

  // 1. Parse DPLC (Dynamic Pattern Load Cues)
  const plcTableOffset = SONIC_SPRITE_ROM_OFFSETS.PLC_SONIC + frame * 2;
  const plcOffset = ((rom[plcTableOffset] ?? 0) << 8) | (rom[plcTableOffset + 1] ?? 0);
  const plcAddr = SONIC_SPRITE_ROM_OFFSETS.PLC_SONIC + plcOffset;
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
  const mapTableOffset = SONIC_SPRITE_ROM_OFFSETS.MAP_SONIC + frame * 2;
  const mapOffset = ((rom[mapTableOffset] ?? 0) << 8) | (rom[mapTableOffset + 1] ?? 0);
  const mapAddr = SONIC_SPRITE_ROM_OFFSETS.MAP_SONIC + mapOffset;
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

/**
 * Builds the array of SpriteDefinition objects for the renderer from a SonicSpriteFrame.
 * Handles Mega Drive Draw_Sprite horizontal flip formula (docs/specs/player/sprites.md:123-143).
 */
export function buildSonicSprites(
  frame: SonicSpriteFrame,
  screenX: number,
  screenY: number,
  facingLeft: boolean,
  baseTileId: number,
): SpriteDefinition[] {
  const result: SpriteDefinition[] = [];
  const pieces = frame.pieces;

  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p === undefined) continue;

    const widthPx = p.widthTiles << 3;
    let pieceX: number;
    let effectiveHFlip: boolean;

    if (facingLeft) {
      pieceX = screenX - p.xOffset - widthPx;
      effectiveHFlip = !p.hflip;
    } else {
      pieceX = screenX + p.xOffset;
      effectiveHFlip = p.hflip;
    }

    const pieceY = screenY + p.yOffset;
    const effectiveVFlip = p.vflip;

    result.push({
      x: pieceX,
      y: pieceY,
      widthTiles: p.widthTiles,
      heightTiles: p.heightTiles,
      baseTileId: baseTileId + p.tileIndex,
      palette: p.palette,
      hflip: effectiveHFlip,
      vflip: effectiveVFlip,
      priority: true,
    });
  }

  return result;
}
