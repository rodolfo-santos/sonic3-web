// Stage gimmicks & interactive objects: foreground plants, springs, monitors, ramps, auto-spin/tunnels,
// collapsing platforms, floating platforms, falling logs, cork floors, and StarPosts.
import type { CollisionResult } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  getSine,
  mulSigned16,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftRightArithmetic,
  shiftRightLogical16,
  speedToPositionDelta,
  sub16,
} from '../fixed/index.ts';
import { applyMovementProfile, isSuperFormActive } from '../player/super-sonic.ts';
import { hurtCharacter } from '../player/water-and-damage.ts';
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
import { giveRing, type RingManagerState } from './rings.ts';
import { resolveSolidBox, resolveTopSolid } from './solid-support.ts';
import {
  OBJECT_ID_AUTO_TUNNEL,
  type CollapsePieces,
  type StageObjectEntry,
  type StageObjectsState,
  type StageTerrainCollision,
} from './stage-types.ts';

const _gimmickFloorScratch: CollisionResult = { dist: 0, angle: 0 };

export function stepForegroundPlant(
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

export function stepSpring(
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
    // Top contact only (aiz1-objects.md 3.2): the feet reach the spring top this frame, not a
    // player beside it, so a solid next to the spring cannot fire it from the side.
    const fall = shiftRightArithmetic(coreState.playerYVel(slot), 8);
    const maxFoot = add16(add16(topY, 8), fall > 0 ? fall : 0);
    if (dx <= add16(24, xRad) && footY >= sub16(topY, 8) && footY <= maxFoot) {
      if (coreState.playerYVel(slot) >= 0) {
        coreState.setPlayerYPos(slot, pixelToPosition(sub16(topY, yRad)));
        coreState.setPlayerYVel(slot, neg16(strength));
        if ((entry.subtype & 0x80) !== 0) {
          coreState.setPlayerXVel(slot, 0);
        }
        coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
        coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
        coreState.setPlayerAngle(slot, 0);
        coreState.setPlayerSpinDashFlag(slot, 0);
        coreState.setPlayerJumping(slot, 0);
        coreState.setPlayerDoubleJumpFlag(slot, 0);
        coreState.setPlayerRoutine(slot, 2);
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
        if ((entry.subtype & 0x80) !== 0) {
          coreState.setPlayerXVel(slot, 0);
        }
        coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
        coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
        coreState.setPlayerSpinDashFlag(slot, 0);
        coreState.setPlayerJumping(slot, 0);
        coreState.setPlayerDoubleJumpFlag(slot, 0);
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
      if ((entry.subtype & 0x80) !== 0) {
        coreState.setPlayerYVel(slot, 0);
      }
      coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
      coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
      coreState.setPlayerSpinDashFlag(slot, 0);
      coreState.setPlayerJumping(slot, 0);
      coreState.setPlayerDoubleJumpFlag(slot, 0);
      coreState.setPlayerMoveLock(slot, 15);
      coreState.setPlayerAnim(slot, 0);
      // Fired from the top of another object: nothing supports him once the bit is gone.
      const wasOnObject = (coreState.playerStatus(slot) & STATUS_ON_OBJECT) !== 0;
      let status =
        coreState.playerStatus(slot) &
        ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP);
      if (wasOnObject) {
        status = status | STATUS_IN_AIR;
      }
      entry.standing = false;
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
    return;
  }

  if (dir === 3 || dir === 4) {
    // Diagonal spring (upward dir === 3, downward dir === 4)
    const pushRight = !entry.hflip;
    const dx = abs16(sub16(px, entry.x));
    const dy = abs16(sub16(py, entry.y));
    if (dx <= add16(20, xRad) && dy <= add16(20, yRad)) {
      const xImpulse = pushRight ? strength : neg16(strength);
      const yImpulse = dir === 3 ? neg16(strength) : strength;
      coreState.setPlayerXVel(slot, xImpulse);
      coreState.setPlayerYVel(slot, yImpulse);
      coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
      coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
      coreState.setPlayerSpinDashFlag(slot, 0);
      coreState.setPlayerJumping(slot, 0);
      coreState.setPlayerDoubleJumpFlag(slot, 0);
      if (dir === 3) {
        coreState.setPlayerAnim(slot, 0x10);
      }
      let status =
        (coreState.playerStatus(slot) | STATUS_IN_AIR) &
        ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP);
      if (pushRight) {
        status = status & ~STATUS_FACING_LEFT;
      } else {
        status = status | STATUS_FACING_LEFT;
      }
      coreState.setPlayerStatus(slot, status);
      entry.standing = false;
      entry.animTimer = 10;
      state.springSfxCount = add16(state.springSfxCount, 1);
      return;
    }
    resolveSolidBox(entry, coreState, slot, 16, 16);
  }
}

function applyMonitorReward(
  subtype: number,
  entryX: number,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  const curSecondary = coreState.playerStatusSecondary(slot);
  const shieldMask =
    STATUS2_SHIELD | STATUS2_FIRE_SHIELD | STATUS2_LIGHTNING_SHIELD | STATUS2_BUBBLE_SHIELD;

  if (subtype === 0 || subtype === 2) {
    hurtCharacter(coreState, slot, entryX, ringManager, false);
    return;
  }
  if (subtype === 1) {
    coreState.lifeCount = add16(coreState.lifeCount, 1) & 0xff;
    return;
  }
  if (subtype === 3) {
    giveRing(coreState, 10, ringManager);
    state.ringSfxCount = add16(state.ringSfxCount, 1);
    return;
  }
  if (subtype === 4) {
    coreState.setPlayerStatusSecondary(slot, curSecondary | STATUS2_SPEED_SHOES);
    coreState.setPlayerSpeedShoesTimer(slot, 150);
    applyMovementProfile(coreState, slot, 'shoes');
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
    coreState.setPlayerAirLeft(slot, 30);
    coreState.waterAirSubTimer = 59;
    coreState.drownCountdownNumber = -1;
    return;
  }
  if (subtype === 8 && !isSuperFormActive(coreState, slot)) {
    coreState.setPlayerStatusSecondary(slot, curSecondary | STATUS2_INVINCIBLE);
    coreState.setPlayerInvincibilityTimer(slot, 150);
  }
}

export function stepMonitor(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
  }
  if (entry.subPhase === 1) {
    entry.yPos = add32(entry.yPos, speedToPositionDelta(entry.yVel));
    entry.y = positionToPixel(entry.yPos);
    entry.yVel = add16(entry.yVel, 0x0038);
    if (terrain !== undefined) {
      terrain.findFloor(entry.x, add16(entry.y, 16), 0x0c, _gimmickFloorScratch);
      if (_gimmickFloorScratch.dist <= 0) {
        entry.y = add16(entry.y, _gimmickFloorScratch.dist);
        entry.yPos = pixelToPosition(entry.y);
        entry.yVel = 0;
        entry.subPhase = 0;
      }
    }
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

  const yVel = coreState.playerYVel(slot);
  const hitFromBelow =
    (status & STATUS_IN_AIR) !== 0 &&
    yVel < 0 &&
    py > entry.y &&
    abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
    sub16(py, yRad) <= add16(entry.y, 16);

  if (hitFromBelow && !isSpinAttack) {
    coreState.setPlayerYVel(slot, neg16(yVel));
    entry.subPhase = 1;
    entry.yPos = pixelToPosition(entry.y);
    entry.yVel = -0x0180;
    entry.standing = false;
    return;
  }

  if (
    hitFromBelow ||
    (isSpinAttack &&
      abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
      abs16(sub16(py, entry.y)) <= add16(16, yRad))
  ) {
    entry.broken = true;
    entry.standing = false;
    entry.explosionTimer = 20;
    // Icon life: 32 frames rising + 30 frames still (docs/specs/objects/monitor-icon.md).
    entry.animTimer = 62;
    state.popSfxCount = add16(state.popSfxCount, 1);

    if ((status & STATUS_ON_OBJECT) !== 0) {
      coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    } else if ((status & STATUS_IN_AIR) !== 0 && (yVel > 0 || py > entry.y)) {
      coreState.setPlayerYVel(slot, neg16(yVel));
    }

    applyMonitorReward(entry.subtype, entry.x, state, coreState, slot, ringManager);
    return;
  }

  // A descending foot at the upper corner can land even when only its edge overlaps.
  if (yVel > 0 && py <= sub16(entry.y, 16) &&
      abs16(sub16(px, entry.x)) < add16(16, xRad) &&
      resolveTopSolid(entry, coreState, slot, 16, 16)) {
    return;
  }
  resolveSolidBox(entry, coreState, slot, 16, 16);
}

export function stepTwistedRamp(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  if (
    entry.animTimer === 0 &&
    (coreState.playerStatus(slot) & STATUS_IN_AIR) === 0 &&
    abs16(sub16(px, entry.x)) <= 24 &&
    abs16(sub16(py, entry.y)) <= 24 &&
    abs16(coreState.playerGroundVel(slot)) >= 0x0400
  ) {
    entry.animTimer = 20;
    const launchX = coreState.playerGroundVel(slot) >= 0 ? 0x0700 : -0x0700;
    coreState.setPlayerXVel(slot, launchX);
    coreState.setPlayerGroundVel(slot, launchX);
    coreState.setPlayerYVel(slot, -0x0480);
    coreState.setPlayerStatus(
      slot,
      (coreState.playerStatus(slot) | STATUS_IN_AIR) & ~(STATUS_ON_OBJECT | STATUS_ROLLING),
    );
    coreState.setPlayerAnim(slot, 0x1f);
  }
}

export function stepAutoSpinAndTunnel(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
): void {
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  if (abs16(sub16(px, entry.x)) <= 24 && abs16(sub16(py, entry.y)) <= 40) {
    coreState.setPlayerStatus(slot, coreState.playerStatus(slot) | STATUS_ROLLING);
    coreState.setPlayerAnim(slot, 2);
    coreState.setPlayerYRadius(slot, 14);
    coreState.setPlayerXRadius(slot, 7);
    const minSpd = entry.id === OBJECT_ID_AUTO_TUNNEL ? 0x0a00 : 0x0800;
    const dir = entry.hflip ? -1 : 1;
    if (abs16(coreState.playerGroundVel(slot)) < minSpd) {
      const boost = dir < 0 ? neg16(minSpd) : minSpd;
      coreState.setPlayerGroundVel(slot, boost);
      coreState.setPlayerXVel(slot, boost);
    }
  }
}

export function createCollapsePieces(count: number): CollapsePieces {
  return {
    active: new Uint8Array(count),
    delay: new Uint8Array(count),
    yOffset: new Int32Array(count),
    yVelocity: new Int16Array(count),
    support: 0,
    remaining: 0,
  };
}

function updateCollapseSupport(
  entry: StageObjectEntry,
  state: StageObjectsState,
  core: CoreState,
  slot: number,
): void {
  const pieces = entry.collapse!;
  const mask = shiftLeft16(1, slot);
  const offset = add16(sub16(positionToPixel(core.playerXPos(slot)), entry.x), 60);
  entry.standing = (pieces.support & mask) !== 0;
  if (offset >= 0 && offset < 120) {
    const sample = shiftRightLogical16(entry.hflip ? sub16(119, offset) : offset, 1);
    resolveTopSolid(entry, core, slot, 60, state.collapseData?.heights?.[sample] ?? 24);
  } else {
    if (entry.standing && (core.playerStatus(slot) & STATUS_ON_OBJECT) !== 0) {
      core.setPlayerStatus(slot, (core.playerStatus(slot) & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    }
    entry.standing = false;
  }
  pieces.support = entry.standing ? pieces.support | mask : pieces.support & ~mask;
  entry.standing = pieces.support !== 0;
}

export function stepCollapsingPlatform(
  entry: StageObjectEntry,
  state: StageObjectsState,
  core: CoreState,
  slot: number,
  camX: number,
  camY: number,
): void {
  const pieces = entry.collapse!;
  let first = 0;
  if (!entry.broken) {
    if (!entry.activated && pieces.support !== 0) {
      entry.activated = true;
      entry.animTimer = 29; // First grounded frame already elapsed.
    } else if (entry.activated && entry.animTimer > 1) {
      entry.animTimer = sub16(entry.animTimer, 1);
    } else if (entry.activated) {
      entry.broken = true;
      state.collapseSfxCount = add16(state.collapseSfxCount, 1);
      pieces.remaining = pieces.active.length;
      let rowDelay = 48;
      let column = 0;
      for (let i = 0; i < pieces.remaining; i = add16(i, 1)) {
        pieces.delay[i] = state.collapseData?.delays[i] ?? sub16(rowDelay, shiftLeft16(column, 2));
        pieces.active[i] = 1;
        column = add16(column, 1);
        if (column === 6) {
          column = 0;
          rowDelay = sub16(rowDelay, 2);
        }
      }
      first = 1; // Children in later object slots get their first update on the split frame.
    }
  }

  if (!entry.broken || pieces.delay[0]! > 0) {
    updateCollapseSupport(entry, state, core, slot);
    const partner = slot ^ 1;
    if (core.playerRoutine(partner) === 2) updateCollapseSupport(entry, state, core, partner);
  }
  if (!entry.broken || pieces.remaining === 0) return;

  for (let i = first; i < pieces.active.length; i = add16(i, 1)) {
    if (!pieces.active[i]) continue;
    if (pieces.delay[i]! > 0) {
      pieces.delay[i] = sub16(pieces.delay[i]!, 1);
      if (i === 0 && pieces.delay[0] === 0) {
        for (let player = 0; player < 2; player = add16(player, 1)) {
          if ((pieces.support & shiftLeft16(1, player)) !== 0) {
            core.setPlayerStatus(player, (core.playerStatus(player) & ~(STATUS_ON_OBJECT | STATUS_PUSHING)) | STATUS_IN_AIR);
          }
        }
        pieces.support = 0;
        entry.standing = false;
      }
      continue;
    }
    pieces.yOffset[i] = add32(pieces.yOffset[i]!, speedToPositionDelta(pieces.yVelocity[i]!));
    pieces.yVelocity[i] = add16(pieces.yVelocity[i]!, 0x38);
    const y = add16(entry.y, positionToPixel(pieces.yOffset[i]!));
    if (y > add16(camY, 288) || y < sub16(camY, 64) ||
        entry.x < sub16(camX, 64) || entry.x > add16(camX, 384)) {
      pieces.active[i] = 0;
      pieces.remaining = sub16(pieces.remaining, 1);
    }
  }
  if (pieces.remaining === 0) entry.activated = false;
}

export function stepFloatingPlatform(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  frameCounter: number,
): void {
  if (!entry.broken) {
    const prevX = entry.x;
    const angle = shiftLeft16(frameCounter, 1) & 0xff;
    const offset = shiftRightArithmetic(mulSigned16(getSine(angle), 32), 8);
    if ((entry.subtype & 1) === 0) {
      entry.x = add16(entry.spawnX, offset);
      entry.xPos = pixelToPosition(entry.x);
    } else {
      entry.y = add16(entry.spawnY, offset);
      entry.yPos = pixelToPosition(entry.y);
    }
    if (entry.standing && (entry.subtype & 1) === 0) {
      const dx = sub16(entry.x, prevX);
      coreState.setPlayerXPos(slot, add32(coreState.playerXPos(slot), pixelToPosition(dx)));
    }
  }
  resolveTopSolid(entry, coreState, slot, 32, 16);
}

export function stepFallingLog(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
): void {
  const nextY = add16(entry.y, 2);
  entry.y = nextY > add16(entry.spawnY, 128) ? entry.spawnY : nextY;
  entry.yPos = pixelToPosition(entry.y);
  resolveTopSolid(entry, coreState, slot, 24, 8);
}

export function stepCorkFloor(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.broken) {
    return;
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const yVel = coreState.playerYVel(slot);
  const status = coreState.playerStatus(slot);

  const hitBottom =
    abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
    py > entry.y &&
    sub16(py, yRad) <= add16(entry.y, 40) &&
    yVel < 0;

  const isRolling =
    (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0 || coreState.playerAnim(slot) === 2;
  const fastEnough =
    abs16(coreState.playerGroundVel(slot)) >= 0x0400 ||
    abs16(coreState.playerXVel(slot)) >= 0x0400 ||
    abs16(yVel) >= 0x0400;
  const touching =
    entry.standing ||
    (abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
      abs16(sub16(py, entry.y)) <= add16(40, yRad));

  if (hitBottom || (isRolling && fastEnough && touching)) {
    const wasStanding = entry.standing;
    entry.broken = true;
    entry.standing = false;
    entry.explosionTimer = 20;
    state.popSfxCount = add16(state.popSfxCount, 1);
    if (wasStanding || (status & STATUS_ON_OBJECT) !== 0) {
      coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    }
    return;
  }

  resolveSolidBox(entry, coreState, slot, 16, 40);
}

export function stepStarPost(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (!entry.activated) {
    const px = positionToPixel(coreState.playerXPos(slot));
    const py = positionToPixel(coreState.playerYPos(slot));
    const dy = sub16(py, entry.y);
    if (abs16(sub16(px, entry.x)) <= 12 && dy >= -64 && dy <= 40) {
      entry.activated = true;
      coreState.savedXPos = entry.x & 0xffff;
      coreState.savedYPos = entry.y & 0xffff;
      if (coreState.aiz2.waterTarget !== 0) coreState.aiz2.checkpointWaterLevel = coreState.waterLevel;
      state.springSfxCount = add16(state.springSfxCount, 1);
    }
  }
}
