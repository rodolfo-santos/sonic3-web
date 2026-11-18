// Path Swap trigger object (Obj_PathSwap, Object ID $02).
// Matches docs/specs/objects/path-swap.md (sonic3k.asm:39739-40058@73de97c).
// Pure integer arithmetic (ADR-0019) and zero heap allocations in the frame loop (ADR-0016).

import {
  abs16,
  add16,
  positionToPixel,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import { STATUS_IN_AIR } from '../state/types.ts';

export const PATH_SWAP_OBJECT_ID = 0x02;

export const PATH_SWAP_RADIUS_TABLE = [32, 64, 128, 256] as const;
export const PATH_SWAP_MAX_CROSSING_DISTANCE = 64; // Strictly less than 64 pixels

export const PATH1_TOP_SOLID_BIT = 12; // $0C
export const PATH1_LRB_SOLID_BIT = 13; // $0D
export const PATH2_TOP_SOLID_BIT = 14; // $0E
export const PATH2_LRB_SOLID_BIT = 15; // $0F

export const ART_TILE_PRIORITY_MASK = 0x7fff;
export const ART_TILE_HIGH_PRIORITY = 0x8000;

// Subtype bitmasks (docs/specs/objects/path-swap.md:56-83)
export const PATH_SWAP_SUBTYPE_RADIUS_MASK = 0x03;
export const PATH_SWAP_SUBTYPE_VERTICAL = 0x04;
export const PATH_SWAP_SUBTYPE_ORIENTATION_VERTICAL = PATH_SWAP_SUBTYPE_VERTICAL;
export const PATH_SWAP_SUBTYPE_POS_PATH2 = 0x08;
export const PATH_SWAP_SUBTYPE_NEG_PATH2 = 0x10;
export const PATH_SWAP_SUBTYPE_POS_HIGH_PRIORITY = 0x20;
export const PATH_SWAP_SUBTYPE_NEG_HIGH_PRIORITY = 0x40;
export const PATH_SWAP_SUBTYPE_GROUND_ONLY = 0x80;

// Render flags bitmasks (docs/specs/objects/path-swap.md:27, 164)
export const PATH_SWAP_RENDER_FLAG_INHIBIT_COLLISION = 0x01;

export interface PathSwapState {
  xPos: number;
  yPos: number;
  subtype: number;
  renderFlags: number;
  radius: number;
  sideP1: number;
  sideP2: number;
  inRange?: boolean;
}

export interface PathSwapCrossingResult {
  crossed: boolean;
  applied: boolean;
  topSolidBit: number;
  lrbSolidBit: number;
  artTile: number;
}

// Pre-allocated scratch result to guarantee zero heap allocations in the frame loop (ADR-0016).
const _scratchCrossingResult: PathSwapCrossingResult = {
  crossed: false,
  applied: false,
  topSolidBit: 0,
  lrbSolidBit: 0,
  artTile: 0,
};

export function createPathSwap(
  xPos: number,
  yPos: number,
  subtype: number,
  renderFlags: number = 4,
  initialPlayer1X?: number,
  initialPlayer1Y?: number,
  initialPlayer2X?: number,
  initialPlayer2Y?: number,
): PathSwapState {
  const radiusIndex = subtype & PATH_SWAP_SUBTYPE_RADIUS_MASK;
  const radius = PATH_SWAP_RADIUS_TABLE[radiusIndex] ?? 32;
  const isVertical = (subtype & PATH_SWAP_SUBTYPE_VERTICAL) !== 0;

  let sideP1 = 0;
  if (!isVertical) {
    if (initialPlayer1X !== undefined && xPos < initialPlayer1X) {
      sideP1 = 1;
    }
  } else {
    if (initialPlayer1Y !== undefined && yPos < initialPlayer1Y) {
      sideP1 = 1;
    }
  }

  let sideP2 = 0;
  if (!isVertical) {
    if (initialPlayer2X !== undefined && xPos < initialPlayer2X) {
      sideP2 = 1;
    }
  } else {
    if (initialPlayer2Y !== undefined && yPos < initialPlayer2Y) {
      sideP2 = 1;
    }
  }

  return {
    xPos,
    yPos,
    subtype,
    renderFlags,
    radius,
    sideP1,
    sideP2,
    inRange: true,
  };
}

export function updatePathSwapCrossing(
  obj: PathSwapState,
  playerX: number,
  playerY: number,
  inAir: boolean,
  currentTopSolid: number,
  currentLrbSolid: number,
  currentArtTile: number,
  playerSlotIndex: 0 | 1 = 0,
  out: PathSwapCrossingResult = {
    crossed: false,
    applied: false,
    topSolidBit: currentTopSolid,
    lrbSolidBit: currentLrbSolid,
    artTile: currentArtTile,
  },
): PathSwapCrossingResult {
  out.crossed = false;
  out.applied = false;
  out.topSolidBit = currentTopSolid;
  out.lrbSolidBit = currentLrbSolid;
  out.artTile = currentArtTile;

  const isVertical = (obj.subtype & PATH_SWAP_SUBTYPE_VERTICAL) !== 0;
  const playerLong = isVertical ? playerY : playerX;
  const playerPerp = isVertical ? playerX : playerY;
  const objLong = isVertical ? obj.yPos : obj.xPos;
  const objPerp = isVertical ? obj.xPos : obj.yPos;

  const prevSide = playerSlotIndex === 0 ? obj.sideP1 : obj.sideP2;

  if (prevSide === 0) {
    if (playerLong < objLong) {
      return out;
    }
    // Crossed in positive direction (left -> right for H, top -> bottom for V)
    out.crossed = true;
    if (playerSlotIndex === 0) {
      obj.sideP1 = 1;
    } else {
      obj.sideP2 = 1;
    }

    // Test perpendicular reach: [objPerp - radius, objPerp + radius)
    if (playerPerp < objPerp - obj.radius || playerPerp >= objPerp + obj.radius) {
      return out;
    }

    // Test ground only filter (bit 7)
    if ((obj.subtype & PATH_SWAP_SUBTYPE_GROUND_ONLY) !== 0 && inAir) {
      return out;
    }

    // Test proximity lock: abs(playerLong - objLong) < 64
    const dist = abs16(sub16(playerLong, objLong));
    if (dist >= PATH_SWAP_MAX_CROSSING_DISTANCE) {
      return out;
    }

    // Apply positive direction effects
    out.applied = true;

    // Collision path swap if bit 0 of renderFlags is 0
    if ((obj.renderFlags & PATH_SWAP_RENDER_FLAG_INHIBIT_COLLISION) === 0) {
      if ((obj.subtype & PATH_SWAP_SUBTYPE_POS_PATH2) === 0) {
        out.topSolidBit = PATH1_TOP_SOLID_BIT;
        out.lrbSolidBit = PATH1_LRB_SOLID_BIT;
      } else {
        out.topSolidBit = PATH2_TOP_SOLID_BIT;
        out.lrbSolidBit = PATH2_LRB_SOLID_BIT;
      }
    }

    // Visual priority (always applied, even if collision is inhibited)
    out.artTile = currentArtTile & ART_TILE_PRIORITY_MASK;
    if ((obj.subtype & PATH_SWAP_SUBTYPE_POS_HIGH_PRIORITY) !== 0) {
      out.artTile |= ART_TILE_HIGH_PRIORITY;
    }

    return out;
  }

  // prevSide === 1
  if (playerLong >= objLong) {
    return out;
  }
  // Crossed in negative direction (right -> left for H, bottom -> top for V)
  out.crossed = true;
  if (playerSlotIndex === 0) {
    obj.sideP1 = 0;
  } else {
    obj.sideP2 = 0;
  }

  // Test perpendicular reach: [objPerp - radius, objPerp + radius)
  if (playerPerp < objPerp - obj.radius || playerPerp >= objPerp + obj.radius) {
    return out;
  }

  // Test ground only filter (bit 7)
  if ((obj.subtype & PATH_SWAP_SUBTYPE_GROUND_ONLY) !== 0 && inAir) {
    return out;
  }

  // Test proximity lock: abs(playerLong - objLong) < 64
  const dist = abs16(sub16(playerLong, objLong));
  if (dist >= PATH_SWAP_MAX_CROSSING_DISTANCE) {
    return out;
  }

  // Apply negative direction effects
  out.applied = true;

  // Collision path swap if bit 0 of renderFlags is 0
  if ((obj.renderFlags & PATH_SWAP_RENDER_FLAG_INHIBIT_COLLISION) === 0) {
    if ((obj.subtype & PATH_SWAP_SUBTYPE_NEG_PATH2) === 0) {
      out.topSolidBit = PATH1_TOP_SOLID_BIT;
      out.lrbSolidBit = PATH1_LRB_SOLID_BIT;
    } else {
      out.topSolidBit = PATH2_TOP_SOLID_BIT;
      out.lrbSolidBit = PATH2_LRB_SOLID_BIT;
    }
  }

  // Visual priority (always applied, even if collision is inhibited)
  out.artTile = currentArtTile & ART_TILE_PRIORITY_MASK;
  if ((obj.subtype & PATH_SWAP_SUBTYPE_NEG_HIGH_PRIORITY) !== 0) {
    out.artTile |= ART_TILE_HIGH_PRIORITY;
  }

  return out;
}

export function stepPathSwap(
  obj: PathSwapState,
  state: CoreState,
  slot: 0 | 1 = 0,
  camX?: number,
): boolean {
  const playerX = positionToPixel(state.playerXPos(slot));
  const playerY = positionToPixel(state.playerYPos(slot));

  if (camX !== undefined) {
    const inWindow = obj.xPos >= sub16(camX, 128) && obj.xPos <= add16(camX, 448);
    if (!inWindow) {
      obj.inRange = false;
      return false;
    }
    if (obj.inRange === false) {
      const isVertical = (obj.subtype & PATH_SWAP_SUBTYPE_VERTICAL) !== 0;
      const p1X = positionToPixel(state.playerXPos(0));
      const p1Y = positionToPixel(state.playerYPos(0));
      const p2X = positionToPixel(state.playerXPos(1));
      const p2Y = positionToPixel(state.playerYPos(1));
      obj.sideP1 = isVertical ? (p1Y >= obj.yPos ? 1 : 0) : (p1X >= obj.xPos ? 1 : 0);
      obj.sideP2 = isVertical ? (p2Y >= obj.yPos ? 1 : 0) : (p2X >= obj.xPos ? 1 : 0);
      obj.inRange = true;
      return false;
    }
    obj.inRange = true;
  }

  const inAir = (state.playerStatus(slot) & STATUS_IN_AIR) !== 0;
  const currentTop = state.playerTopSolidBit(slot);
  const currentLrb = state.playerLrbSolidBit(slot);
  const currentArt = state.playerArtTile(slot);

  const result = updatePathSwapCrossing(
    obj,
    playerX,
    playerY,
    inAir,
    currentTop,
    currentLrb,
    currentArt,
    slot === 0 ? 0 : 1,
    _scratchCrossingResult,
  );

  if (result.applied) {
    state.setPlayerTopSolidBit(slot, result.topSolidBit);
    state.setPlayerLrbSolidBit(slot, result.lrbSolidBit);
    state.setPlayerArtTile(slot, result.artTile);
  }
  return result.applied;
}
