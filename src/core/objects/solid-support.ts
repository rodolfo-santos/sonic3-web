// Solid object box collision, top-solid platform landing/standing, and orphan support cleanup.
import {
  abs16,
  add16,
  add32,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftLeft32,
  shiftRightLogical16,
  sub16,
} from '../fixed/index.ts';
import { landKnucklesOnObject } from '../player/knuckles-glide.ts';
import { bubbleShieldBounce } from '../player/jump.ts';
import { isPressingIntoFace } from '../player/terrain-collision.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  STATUS2_BUBBLE_SHIELD,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';
import {
  OBJECT_ID_MONITOR,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  OBJECT_ID_SPRING,
  type StageObjectEntry,
  type StageObjectsState,
} from './stage-types.ts';

export interface SolidHalfExtents {
  halfW: number;
  halfH: number;
}

export function updateStandingSupport(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): boolean {
  if (!entry.standing) {
    return false;
  }
  const status = coreState.playerStatus(slot);
  if ((status & STATUS_ON_OBJECT) === 0 || (status & STATUS_IN_AIR) !== 0) {
    entry.standing = false;
    return false;
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const maxXDist = add16(halfW, xRad);
  if (abs16(sub16(px, entry.x)) > maxXDist) {
    entry.standing = false;
    coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    return false;
  }
  const topY = sub16(entry.y, add16(halfH, yRad));
  coreState.setPlayerYPos(slot, pixelToPosition(topY));
  coreState.setPlayerYVel(slot, 0);
  return true;
}

export function handleObjectLanding(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  surfY: number,
  yRad: number,
): void {
  coreState.setPlayerYPos(slot, pixelToPosition(sub16(surfY, yRad)));
  coreState.setPlayerYVel(slot, 0);
  coreState.setPlayerAngle(slot, 0);
  const status = coreState.playerStatus(slot);
  coreState.setPlayerStatus(slot, (status & ~(STATUS_IN_AIR | STATUS_ROLL_JUMP)) | STATUS_ON_OBJECT);
  coreState.setPlayerJumping(slot, 0);
  coreState.chainBonusCounter = 0;
  coreState.instaShieldTimer = 0;

  if (coreState.playerCharacterId(slot) === CHARACTER_KNUCKLES && coreState.playerDoubleJumpFlag(slot) !== 0) {
    landKnucklesOnObject(coreState, slot);
    entry.standing = (coreState.playerStatus(slot) & STATUS_IN_AIR) === 0;
    return;
  }
  if (
    coreState.playerDoubleJumpFlag(slot) !== 0 &&
    (coreState.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) !== 0
  ) {
    entry.standing = false;
    bubbleShieldBounce(coreState, slot);
  } else {
    coreState.setPlayerDoubleJumpFlag(slot, 0);
    entry.standing = true;
  }
}

export function resolveTopSolid(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): boolean {
  if (updateStandingSupport(entry, coreState, slot, halfW, halfH)) {
    return true;
  }
  const yVel = coreState.playerYVel(slot);
  if (yVel < 0) {
    return false;
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const maxXDist = add16(halfW, xRad);
  if (abs16(sub16(px, entry.x)) > maxXDist) {
    return false;
  }
  const footY = add16(py, yRad);
  const surfY = sub16(entry.y, halfH);
  const depth = sub16(footY, surfY);
  if (depth >= 0 && depth <= 16) {
    handleObjectLanding(entry, coreState, slot, surfY, yRad);
    return true;
  }
  return false;
}

export function resolveSolidBox(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): 'top' | 'side' | 'bottom' | false {
  if (updateStandingSupport(entry, coreState, slot, halfW, halfH)) {
    return 'top';
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const totalW = add16(halfW, xRad);
  const totalH = add16(halfH, yRad);

  const dx = sub16(px, entry.x);
  const dy = sub16(py, entry.y);
  const absDx = abs16(dx);
  const absDy = abs16(dy);

  if (absDx > totalW || absDy > totalH) {
    return false;
  }
  if (absDx === totalW) {
    if (dx > 0 && (coreState.playerXPos(slot) & 0xffff) !== 0) return false;
    // Zero overlap is not penetration: only a grounded Sonic driving into the face (velocity
    // toward the object) is held there, with the subpixel drift from his own move cancelled.
    // At rest, or moving away, the contact is left alone.
    const driving =
      dx < 0
        ? coreState.playerXVel(slot) > 0 || coreState.playerGroundVel(slot) > 0
        : coreState.playerXVel(slot) < 0 || coreState.playerGroundVel(slot) < 0;
    if (!driving || absDy >= totalH || (coreState.playerStatus(slot) & STATUS_IN_AIR) !== 0) {
      return false;
    }
    coreState.setPlayerXPos(slot, pixelToPosition(px));
    coreState.setPlayerXVel(slot, 0);
    coreState.setPlayerGroundVel(slot, 0);
    if (isPressingIntoFace(coreState, slot, dx > 0)) {
      coreState.setPlayerStatus(slot, coreState.playerStatus(slot) | STATUS_PUSHING);
    }
    return 'side';
  }

  const overlapX = sub16(totalW, absDx);
  const overlapY = sub16(totalH, absDy);

  if (overlapY <= overlapX && dy <= 0 && coreState.playerYVel(slot) >= 0) {
    const surfY = sub16(entry.y, halfH);
    handleObjectLanding(entry, coreState, slot, surfY, yRad);
    return 'top';
  }

  if (overlapY <= overlapX && dy > 0 && coreState.playerYVel(slot) < 0) {
    const bottomY = add16(entry.y, halfH);
    coreState.setPlayerYPos(slot, pixelToPosition(add16(bottomY, yRad)));
    coreState.setPlayerYVel(slot, 0);
    return 'bottom';
  }
  if (overlapY === 0) return false;

  // On the right, preserving a positive subpixel would leave a gap outside the face.
  const movingAway = dx < 0 ? coreState.playerXVel(slot) < 0 : coreState.playerXVel(slot) > 0;
  if (dx < 0) {
    const targetPx = sub16(entry.x, totalW);
    coreState.setPlayerXPos(slot, add32(coreState.playerXPos(slot), shiftLeft32(sub16(targetPx, px), 16)));
    if (coreState.playerXVel(slot) > 0) coreState.setPlayerXVel(slot, 0);
    if (coreState.playerGroundVel(slot) > 0) coreState.setPlayerGroundVel(slot, 0);
  } else {
    const targetPx = add16(entry.x, totalW);
    coreState.setPlayerXPos(slot, pixelToPosition(targetPx));
    if (coreState.playerXVel(slot) < 0) coreState.setPlayerXVel(slot, 0);
    if (coreState.playerGroundVel(slot) < 0) coreState.setPlayerGroundVel(slot, 0);
  }
  if (!movingAway && isPressingIntoFace(coreState, slot, dx > 0)) {
    coreState.setPlayerStatus(slot, coreState.playerStatus(slot) | STATUS_PUSHING);
  }
  return 'side';
}

// Half extents of the objects Rhinobot must not walk through (same boxes the player collides with).
export function solidHalfExtents(other: StageObjectEntry, out: SolidHalfExtents): boolean {
  if (other.broken) {
    return false;
  }
  if (other.id === OBJECT_ID_SPIKES) {
    const frame = shiftRightLogical16(other.subtype, 4) & 0x07;
    out.halfW = frame < 4 ? add16(16, shiftLeft16(frame, 4)) : 16;
    out.halfH = frame < 4 ? 16 : add16(16, shiftLeft16(sub16(frame, 4), 4));
    return true;
  }
  if (other.id === OBJECT_ID_ROCK) {
    const frame = shiftRightLogical16(other.subtype, 4) & 0x07;
    out.halfW = frame < 2 ? 24 : 16;
    out.halfH = frame === 0 ? 36 : frame === 1 ? 24 : 16;
    if (frame === 1) out.halfW = 24;
    return true;
  }
  if (other.id === OBJECT_ID_MONITOR) {
    out.halfW = 25;
    out.halfH = 16;
    return true;
  }
  if (other.id === OBJECT_ID_SPRING) {
    const dir = shiftRightLogical16(other.subtype, 4) & 0x07;
    out.halfW = dir === 0 || dir === 2 ? 24 : dir === 1 ? 8 : 16;
    out.halfH = dir === 0 || dir === 2 ? 8 : 16;
    return true;
  }
  return false;
}

// Invariant: STATUS_ON_OBJECT is only valid while some object entry is flagged as standing.
// A stale bit would make playerAnglePos skip the terrain probe and leave Sonic floating.
export function releaseOrphanOnObject(
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  const status = coreState.playerStatus(slot);
  if ((status & STATUS_ON_OBJECT) === 0) {
    return;
  }
  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    if (state.entries[i]?.standing === true) {
      return;
    }
  }
  coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
}
