// Angel Island Zone Act 1 stage/scenery and interactive objects (Obj_AIZForegroundPlant, Obj_Spring,
// Obj_Monitor, Obj_Spikes, Obj_AIZLRZEMZRock, platforms, vines, trees, StarPost, Badniks).
// Clean-room specification: docs/specs/objects/aiz1-objects.md.
// Pure integer / 32-bit fixed-point arithmetic (ADR-0019 rule 4) and zero per-frame allocations (ADR-0016).

import {
  abs16,
  add16,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftRightArithmetic,
  shiftRightLogical16,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';

export const OBJECT_ID_MONITOR = 0x01;
export const OBJECT_ID_HOLLOW_TREE = 0x03;
export const OBJECT_ID_COLLAPSING_PLATFORM = 0x04;
export const OBJECT_ID_ROCK = 0x05;
export const OBJECT_ID_RIDE_VINE = 0x06;
export const OBJECT_ID_SPRING = 0x07;
export const OBJECT_ID_SPIKES = 0x08;
export const OBJECT_ID_AIZ1_TREE = 0x09;
export const OBJECT_ID_ZIPLINE_PEG = 0x0a;
export const OBJECT_ID_GIANT_RIDE_VINE = 0x0c;
export const OBJECT_ID_CORK_FLOOR = 0x2a;
export const OBJECT_ID_FALLING_LOG = 0x2d;
export const OBJECT_ID_STARPOST = 0x34;
export const OBJECT_ID_FOREGROUND_PLANT = 0x35;
export const OBJECT_ID_FLOATING_PLATFORM = 0x51;
export const OBJECT_ID_BLOOMINATOR = 0x8c;
export const OBJECT_ID_RHINOBOT = 0x8d;
export const OBJECT_ID_MONKEY_DUDE = 0x8e;

export interface StageObjectPlacement {
  readonly x: number;
  readonly y: number;
  readonly id: number;
  readonly subtype: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
}

export interface StageObjectEntry {
  readonly id: number;
  readonly subtype: number;
  readonly spawnX: number;
  readonly spawnY: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
  x: number;
  y: number;
  active: boolean;
  broken: boolean;
  activated: boolean;
  animTimer: number;
  explosionTimer: number;
  dir: number;
  phase: number;
  standing: boolean;
}

export interface StageObjectsState {
  readonly entries: StageObjectEntry[];
  ringSfxCount: number;
  springSfxCount: number;
  popSfxCount: number;
}

export function createStageObjectsState(
  placements: readonly StageObjectPlacement[],
): StageObjectsState {
  const entries: StageObjectEntry[] = new Array<StageObjectEntry>(placements.length);
  for (let i = 0; i < placements.length; i = add16(i, 1)) {
    const p = placements[i]!;
    entries[i] = {
      id: p.id,
      subtype: p.subtype,
      spawnX: p.x,
      spawnY: p.y,
      hflip: p.hflip,
      vflip: p.vflip,
      x: p.x,
      y: p.y,
      active: true,
      broken: false,
      activated: false,
      animTimer: 0,
      explosionTimer: 0,
      dir: p.hflip ? 1 : -1,
      phase: 0,
      standing: false,
    };
  }
  return {
    entries,
    ringSfxCount: 0,
    springSfxCount: 0,
    popSfxCount: 0,
  };
}

export function resetStageObjectsState(state: StageObjectsState): void {
  state.ringSfxCount = 0;
  state.springSfxCount = 0;
  state.popSfxCount = 0;
  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const entry = state.entries[i];
    if (entry === undefined) continue;
    entry.x = entry.spawnX;
    entry.y = entry.spawnY;
    entry.active = true;
    entry.broken = false;
    entry.activated = false;
    entry.animTimer = 0;
    entry.explosionTimer = 0;
    entry.dir = entry.hflip ? 1 : -1;
    entry.phase = 0;
    entry.standing = false;
  }
}

function updateStandingSupport(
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

function resolveTopSolid(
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
    coreState.setPlayerYPos(slot, pixelToPosition(sub16(surfY, yRad)));
    coreState.setPlayerYVel(slot, 0);
    coreState.setPlayerAngle(slot, 0);
    let status = coreState.playerStatus(slot);
    if ((status & STATUS_ROLL_JUMP) !== 0) {
      status = status & ~STATUS_ROLL_JUMP;
    }
    coreState.setPlayerStatus(slot, (status & ~STATUS_IN_AIR) | STATUS_ON_OBJECT);
    coreState.setPlayerJumping(slot, 0);
    entry.standing = true;
    return true;
  }
  return false;
}

function resolveSolidBox(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): boolean {
  if (updateStandingSupport(entry, coreState, slot, halfW, halfH)) {
    return true;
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

  const overlapX = sub16(totalW, absDx);
  const overlapY = sub16(totalH, absDy);

  if (overlapY <= overlapX && dy <= 0 && coreState.playerYVel(slot) >= 0) {
    const surfY = sub16(entry.y, halfH);
    coreState.setPlayerYPos(slot, pixelToPosition(sub16(surfY, yRad)));
    coreState.setPlayerYVel(slot, 0);
    coreState.setPlayerAngle(slot, 0);
    const status = coreState.playerStatus(slot);
    coreState.setPlayerStatus(slot, (status & ~(STATUS_IN_AIR | STATUS_ROLL_JUMP)) | STATUS_ON_OBJECT);
    coreState.setPlayerJumping(slot, 0);
    entry.standing = true;
    return true;
  }

  if (overlapY <= overlapX && dy > 0 && coreState.playerYVel(slot) < 0) {
    const bottomY = add16(entry.y, halfH);
    coreState.setPlayerYPos(slot, pixelToPosition(add16(bottomY, yRad)));
    coreState.setPlayerYVel(slot, 0);
    return true;
  }

  // Horizontal side block
  if (dx < 0) {
    coreState.setPlayerXPos(slot, pixelToPosition(sub16(entry.x, add16(halfW, xRad))));
    if (coreState.playerXVel(slot) > 0) coreState.setPlayerXVel(slot, 0);
    if (coreState.playerGroundVel(slot) > 0) coreState.setPlayerGroundVel(slot, 0);
  } else {
    coreState.setPlayerXPos(slot, pixelToPosition(add16(entry.x, add16(halfW, xRad))));
    if (coreState.playerXVel(slot) < 0) coreState.setPlayerXVel(slot, 0);
    if (coreState.playerGroundVel(slot) < 0) coreState.setPlayerGroundVel(slot, 0);
  }
  const curStatus = coreState.playerStatus(slot);
  if ((curStatus & STATUS_IN_AIR) === 0) {
    coreState.setPlayerStatus(slot, curStatus | STATUS_PUSHING);
  }
  return true;
}

function stepForegroundPlant(
  entry: StageObjectEntry,
  camX: number,
  camY: number,
): void {
  const mode = shiftRightLogical16(entry.subtype, 4) & 0x07;
  if (mode === 0) {
    entry.x = entry.spawnX;
    entry.y = entry.spawnY;
    return;
  }

  const baseDx = sub16(sub16(entry.spawnX, 160), camX);
  const baseDy = sub16(sub16(entry.spawnY, 112), camY);

  if (mode >= 5) {
    entry.x = add16(entry.spawnX, baseDx);
    entry.y = add16(entry.spawnY, baseDy);
    return;
  }

  const shift = sub16(5, mode);
  entry.x = add16(entry.spawnX, shiftRightArithmetic(baseDx, shift));
  entry.y = add16(entry.spawnY, shiftRightArithmetic(baseDy, shift));
}

function stepSpring(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
  }

  const dir = shiftRightLogical16(entry.subtype, 4) & 0x07;
  const isYellow = (entry.subtype & 0x02) !== 0;
  const strength = isYellow ? 0x0a00 : 0x1000;

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);

  if (dir === 0) {
    // Upward vertical spring
    const dx = abs16(sub16(px, entry.x));
    const footY = add16(py, yRad);
    const topY = sub16(entry.y, 8);
    if (dx <= add16(24, xRad) && footY >= sub16(topY, 8) && py <= add16(entry.y, 12)) {
      if (coreState.playerYVel(slot) >= 0) {
        coreState.setPlayerYPos(slot, pixelToPosition(sub16(topY, yRad)));
        coreState.setPlayerYVel(slot, neg16(strength));
        coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
        coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
        coreState.setPlayerSpinDashFlag(slot, 0);
        coreState.setPlayerJumping(slot, 0);
        coreState.setPlayerAnim(slot, 0x10);
        const curStatus = coreState.playerStatus(slot);
        coreState.setPlayerStatus(
          slot,
          (curStatus | STATUS_IN_AIR) & ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP),
        );
        entry.standing = false;
        entry.animTimer = 10;
        state.springSfxCount = add16(state.springSfxCount, 1);
        return;
      }
    }
    resolveSolidBox(entry, coreState, slot, 24, 8);
    return;
  }

  if (dir === 2) {
    // Downward vertical spring
    const dx = abs16(sub16(px, entry.x));
    const headY = sub16(py, yRad);
    const botY = add16(entry.y, 8);
    if (dx <= add16(24, xRad) && headY <= add16(botY, 8) && py >= sub16(entry.y, 12)) {
      if (coreState.playerYVel(slot) < 0) {
        coreState.setPlayerYPos(slot, pixelToPosition(add16(botY, yRad)));
        coreState.setPlayerYVel(slot, strength);
        coreState.setPlayerSpinDashFlag(slot, 0);
        entry.animTimer = 10;
        state.springSfxCount = add16(state.springSfxCount, 1);
        return;
      }
    }
    resolveSolidBox(entry, coreState, slot, 24, 8);
    return;
  }

  if (dir === 1) {
    // Horizontal spring
    const pushRight = !entry.hflip;
    const dx = sub16(px, entry.x);
    const dy = abs16(sub16(py, entry.y));
    const inFront = pushRight ? dx >= 0 && dx <= add16(16, xRad) : dx <= 0 && dx >= neg16(add16(16, xRad));
    if (inFront && dy <= add16(16, yRad)) {
      const impulse = pushRight ? strength : neg16(strength);
      coreState.setPlayerGroundVel(slot, impulse);
      coreState.setPlayerXVel(slot, impulse);
      coreState.setPlayerSpinDashFlag(slot, 0);
      coreState.setPlayerMoveLock(slot, 15);
      let status = coreState.playerStatus(slot) & ~STATUS_PUSHING;
      if (pushRight) {
        status = status & ~STATUS_FACING_LEFT;
      } else {
        status = status | STATUS_FACING_LEFT;
      }
      coreState.setPlayerStatus(slot, status);
      entry.animTimer = 10;
      state.springSfxCount = add16(state.springSfxCount, 1);
      return;
    }
    resolveSolidBox(entry, coreState, slot, 8, 16);
  }
}

function applyMonitorReward(
  subtype: number,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  const curSecondary = coreState.playerStatusSecondary(slot);
  const shieldMask = STATUS2_FIRE_SHIELD | STATUS2_LIGHTNING_SHIELD | STATUS2_BUBBLE_SHIELD;

  if (subtype === 1) {
    coreState.lifeCount = add16(coreState.lifeCount, 1) & 0xff;
    return;
  }
  if (subtype === 3) {
    coreState.ringCount = add16(coreState.ringCount, 10);
    state.ringSfxCount = add16(state.ringSfxCount, 1);
    return;
  }
  if (subtype === 4) {
    coreState.setPlayerStatusSecondary(slot, curSecondary | STATUS2_SPEED_SHOES);
    coreState.setPlayerSpeedShoesTimer(slot, 150);
    return;
  }
  if (subtype === 5) {
    coreState.setPlayerStatusSecondary(
      slot,
      (curSecondary & ~shieldMask) | STATUS2_SHIELD | STATUS2_FIRE_SHIELD,
    );
    return;
  }
  if (subtype === 6) {
    coreState.setPlayerStatusSecondary(
      slot,
      (curSecondary & ~shieldMask) | STATUS2_SHIELD | STATUS2_LIGHTNING_SHIELD,
    );
    return;
  }
  if (subtype === 7) {
    coreState.setPlayerStatusSecondary(
      slot,
      (curSecondary & ~shieldMask) | STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD,
    );
    return;
  }
  if (subtype === 8) {
    coreState.setPlayerStatusSecondary(slot, curSecondary | STATUS2_INVINCIBLE);
    coreState.setPlayerInvincibilityTimer(slot, 150);
  }
}

function stepMonitor(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (entry.broken) {
    return;
  }

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const status = coreState.playerStatus(slot);
  const anim = coreState.playerAnim(slot);

  const isSpinAttack =
    (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0 || anim === 2;

  if (
    isSpinAttack &&
    abs16(sub16(px, entry.x)) <= add16(15, xRad) &&
    abs16(sub16(py, entry.y)) <= add16(16, yRad)
  ) {
    entry.broken = true;
    entry.standing = false;
    entry.explosionTimer = 20;
    state.popSfxCount = add16(state.popSfxCount, 1);

    if ((status & STATUS_ON_OBJECT) !== 0) {
      coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    } else if ((status & STATUS_IN_AIR) !== 0 && coreState.playerYVel(slot) > 0) {
      coreState.setPlayerYVel(slot, neg16(coreState.playerYVel(slot)));
    }

    applyMonitorReward(entry.subtype, state, coreState, slot);
    return;
  }

  resolveSolidBox(entry, coreState, slot, 15, 16);
}

function stepRock(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (entry.broken) {
    return;
  }

  const frame = shiftRightLogical16(entry.subtype, 4) & 0x07;
  let halfW = 24;
  let halfH = 36;
  if (frame === 1) {
    halfW = 24;
    halfH = 24;
  } else if (frame >= 2) {
    halfW = 16;
    halfH = 16;
  }

  const lowBits = entry.subtype & 0x0f;
  const breakable = lowBits === 1 || lowBits === 2 || lowBits === 4;

  if (breakable) {
    const px = positionToPixel(coreState.playerXPos(slot));
    const py = positionToPixel(coreState.playerYPos(slot));
    const xRad = coreState.playerXRadius(slot);
    const yRad = coreState.playerYRadius(slot);
    const status = coreState.playerStatus(slot);
    const isRolling = (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0;

    if (
      isRolling &&
      abs16(sub16(px, entry.x)) <= add16(halfW, add16(xRad, 4)) &&
      abs16(sub16(py, entry.y)) <= add16(halfH, yRad)
    ) {
      entry.broken = true;
      entry.active = false;
      entry.standing = false;
      entry.explosionTimer = 20;
      state.popSfxCount = add16(state.popSfxCount, 1);
      if ((status & STATUS_ON_OBJECT) !== 0) {
        coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
      } else if ((status & STATUS_IN_AIR) !== 0 && coreState.playerYVel(slot) > 0) {
        coreState.setPlayerYVel(slot, neg16(coreState.playerYVel(slot)));
      }
      return;
    }
  }

  resolveSolidBox(entry, coreState, slot, halfW, halfH);
}

function stepBadnik(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  frameCounter: number,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  // Movement patterns per badnik type
  if (entry.id === OBJECT_ID_RHINOBOT) {
    if ((frameCounter & 1) === 0) {
      entry.x = add16(entry.x, entry.dir);
      const offset = sub16(entry.x, entry.spawnX);
      if (offset <= -64) {
        entry.x = sub16(entry.spawnX, 64);
        entry.dir = 1;
      } else if (offset >= 64) {
        entry.x = add16(entry.spawnX, 64);
        entry.dir = -1;
      }
    }
  } else if (entry.id === OBJECT_ID_MONKEY_DUDE) {
    if ((frameCounter & 3) === 0) {
      entry.phase = add16(entry.phase, 1) & 0x3f;
      const triangle = entry.phase < 32 ? entry.phase : sub16(63, entry.phase);
      entry.y = sub16(add16(entry.spawnY, triangle), 16);
    }
  }

  const halfW = entry.id === OBJECT_ID_RHINOBOT ? 20 : 16;
  const halfH = entry.id === OBJECT_ID_BLOOMINATOR ? 24 : 16;

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const status = coreState.playerStatus(slot);
  const isAttacking =
    (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0 || coreState.playerAnim(slot) === 2;

  if (
    isAttacking &&
    abs16(sub16(px, entry.x)) <= add16(halfW, xRad) &&
    abs16(sub16(py, entry.y)) <= add16(halfH, yRad)
  ) {
    entry.active = false;
    entry.broken = true;
    entry.explosionTimer = 20;
    state.popSfxCount = add16(state.popSfxCount, 1);
    if ((status & STATUS_IN_AIR) !== 0 && coreState.playerYVel(slot) > 0) {
      coreState.setPlayerYVel(slot, neg16(coreState.playerYVel(slot)));
    }
  }
}

/**
 * Steps active AIZ1 stage objects near the camera window, handling foreground parallax,
 * solid collisions, springs, monitors, spikes, rocks, platforms, StarPost, and badniks.
 */
export function stepStageObjects(
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  camY: number,
  frameCounter: number,
  slot = 0,
): void {
  const minActiveX = sub16(camX, 192);
  const maxActiveX = add16(camX, 512);

  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const entry = state.entries[i];
    if (entry === undefined) continue;

    if (entry.id === OBJECT_ID_FOREGROUND_PLANT) {
      stepForegroundPlant(entry, camX, camY);
      continue;
    }

    if (entry.spawnX < minActiveX || entry.spawnX > maxActiveX) {
      if (entry.explosionTimer > 0) {
        entry.explosionTimer = sub16(entry.explosionTimer, 1);
      }
      continue;
    }

    switch (entry.id) {
      case OBJECT_ID_SPRING:
        stepSpring(entry, state, coreState, slot);
        break;
      case OBJECT_ID_MONITOR:
        stepMonitor(entry, state, coreState, slot);
        break;
      case OBJECT_ID_ROCK:
        stepRock(entry, state, coreState, slot);
        break;
      case OBJECT_ID_SPIKES: {
        const frame = shiftRightLogical16(entry.subtype, 4) & 0x07;
        const halfW = frame < 4 ? add16(16, shiftLeft16(frame, 4)) : 16;
        const halfH = frame < 4 ? 16 : add16(16, shiftLeft16(sub16(frame, 4), 4));
        resolveSolidBox(entry, coreState, slot, halfW, halfH);
        break;
      }
      case OBJECT_ID_COLLAPSING_PLATFORM:
        resolveTopSolid(entry, coreState, slot, 60, 24);
        break;
      case OBJECT_ID_FLOATING_PLATFORM:
        resolveTopSolid(entry, coreState, slot, 32, 16);
        break;
      case OBJECT_ID_CORK_FLOOR:
        resolveSolidBox(entry, coreState, slot, 16, 40);
        break;
      case OBJECT_ID_FALLING_LOG:
        resolveTopSolid(entry, coreState, slot, 24, 8);
        break;
      case OBJECT_ID_STARPOST: {
        if (!entry.activated) {
          const px = positionToPixel(coreState.playerXPos(slot));
          const py = positionToPixel(coreState.playerYPos(slot));
          const dy = sub16(py, entry.y);
          if (abs16(sub16(px, entry.x)) <= 12 && dy >= -64 && dy <= 40) {
            entry.activated = true;
            state.springSfxCount = add16(state.springSfxCount, 1);
          }
        }
        break;
      }
      case OBJECT_ID_BLOOMINATOR:
      case OBJECT_ID_RHINOBOT:
      case OBJECT_ID_MONKEY_DUDE:
        stepBadnik(entry, state, coreState, slot, frameCounter);
        break;
      default:
        break;
    }
  }
}
