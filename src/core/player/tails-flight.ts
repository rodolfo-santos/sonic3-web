// Tails flight, underwater swimming, 480-frame stamina/fatigue, animations, and SMPS SFX cues.
// Clean-room specification: docs/specs/player/tails.md (sonic3k.asm:27610-27756, 28632-28710@73de97c).
// Pure 32-bit fixed-point arithmetic and zero per-frame heap allocations (ADR-0016, ADR-0019).
import {
  add16,
  add32,
  neg16,
  pixelToPosition,
  positionToPixel,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_TAILS,
  CTRL_ACTION_BUTTONS,
  STATUS_IN_AIR,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { playerJumpAngle, sonicChgJumpDir } from './jump.ts';
import { moveSpriteTestGravity2 } from './move-sprite.ts';
import {
  playerLevelBound,
  sonicKnuxDoLevelCollision,
  type PlayerTerrainCollision,
} from './terrain-collision.ts';

export const TAILS_FLIGHT_INITIAL_STAMINA = 0xf0; // 240 units (480 frames at 1 decrement / 2 frames)
export const TAILS_FLIGHT_MAX_FRAMES = 480;
export const TAILS_FLIGHT_GRAVITY = 0x0008; // +8 subpixels/frame^2
export const TAILS_FLIGHT_ASCENT_ACCEL = 0x0020; // 32 subpixels/frame^2 subtracted during ascent
export const TAILS_FLIGHT_MAX_ASCENT_VEL = -0x0100; // -256 subpixels/frame
export const TAILS_FLIGHT_ASCENT_COUNTER_LIMIT = 0x20; // resets to 1 after 30 steps (2..31)
export const TAILS_FLIGHT_TOP_MARGIN_PX = 0x0010; // camera_min_y_pos + 16 pixels

export const TAILS_ANIM_FLY_DESCEND = 0x20;
export const TAILS_ANIM_FLY_ASCEND = 0x21;
export const TAILS_ANIM_FLY_CARRY_DESCEND = 0x22;
export const TAILS_ANIM_FLY_CARRY_ASCEND = 0x23;
export const TAILS_ANIM_FLY_TIRED = 0x24;
export const TAILS_ANIM_SWIM_DESCEND = 0x25;
export const TAILS_ANIM_SWIM_ASCEND = 0x26;
export const TAILS_ANIM_SWIM_CARRY = 0x27;
export const TAILS_ANIM_SWIM_TIRED = 0x28;

export const SFX_TAILS_FLIGHT_NONE = 0;
export const SFX_ID_TAILS_FLYING = 0xba;
export const SFX_ID_TAILS_FLY_TIRED = 0xbb;

const JUMP_RELEASE_CAP_NORMAL = -0x0400;
const JUMP_RELEASE_CAP_UNDERWATER = -0x0200;
const UPWARD_VELOCITY_CEILING = -0x0fc0;
const DEFAULT_TAILS_Y_RADIUS = 15;
const DEFAULT_TAILS_X_RADIUS = 9;
const ROLL_Y_RADIUS = 14;

/** True while Tails is airborne in active flight or underwater swimming (double_jump_flag > 0). */
export function isTailsFlyingOrSwimming(state: CoreState, slot = 0): boolean {
  return (
    state.playerCharacterId(slot) === CHARACTER_TAILS &&
    state.playerDoubleJumpFlag(slot) !== 0 &&
    (state.playerStatus(slot) & STATUS_IN_AIR) !== 0
  );
}

/** True while Tails is flying or swimming with exhausted stamina (double_jump_property == 0). */
export function isTailsFlightTired(state: CoreState, slot = 0): boolean {
  return isTailsFlyingOrSwimming(state, slot) && state.playerDoubleJumpProperty(slot) === 0;
}

/**
 * Pure SMPS SFX cue decision for Tails flight (docs/specs/player/tails.md section 5):
 * fires every 16 frames when ((frameCounter + 8) & 0x0f) == 0, strictly out of water and on-screen.
 */
export function tailsFlightSfxCue(
  state: CoreState,
  slot = 0,
  onScreen = true,
  frameCounter = state.levelFrameCounter,
): number {
  if (
    state.playerCharacterId(slot) !== CHARACTER_TAILS ||
    state.playerDoubleJumpFlag(slot) === 0 ||
    (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0 ||
    !onScreen
  ) {
    return SFX_TAILS_FLIGHT_NONE;
  }
  if ((add16(frameCounter, 8) & 0x0f) !== 0) {
    return SFX_TAILS_FLIGHT_NONE;
  }
  return state.playerDoubleJumpProperty(slot) !== 0
    ? SFX_ID_TAILS_FLYING
    : SFX_ID_TAILS_FLY_TIRED;
}

/**
 * Selects Tails's flying/swimming animation ($20..$28) and returns the SMPS SFX ID requested
 * on this frame (Tails_Set_Flying_Animation, docs/specs/player/tails.md section 3.3 & 5).
 */
export function tailsSetFlyingAnimation(
  state: CoreState,
  slot = 0,
  onScreen = true,
  carryingSonic = false,
): number {
  const underwater = (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0;
  const stamina = state.playerDoubleJumpProperty(slot);
  const ascending = state.playerYVel(slot) < 0;

  let anim: number;
  if (!underwater) {
    if (stamina === 0) {
      anim = TAILS_ANIM_FLY_TIRED;
    } else if (carryingSonic) {
      anim = ascending ? TAILS_ANIM_FLY_CARRY_ASCEND : TAILS_ANIM_FLY_CARRY_DESCEND;
    } else {
      anim = ascending ? TAILS_ANIM_FLY_ASCEND : TAILS_ANIM_FLY_DESCEND;
    }
  } else if (stamina === 0) {
    anim = TAILS_ANIM_SWIM_TIRED;
  } else if (carryingSonic) {
    anim = TAILS_ANIM_SWIM_CARRY;
  } else {
    anim = ascending ? TAILS_ANIM_SWIM_ASCEND : TAILS_ANIM_SWIM_DESCEND;
  }

  state.setPlayerAnim(slot, anim);
  return tailsFlightSfxCue(state, slot, onScreen, state.levelFrameCounter);
}

/**
 * Checks midair action press to initiate Tails flight/swimming (Tails_Test_For_Flight,
 * docs/specs/player/tails.md section 3.1). Super Tails remains inactive in Phase 2.
 */
export function tailsTestForFlight(state: CoreState, slot = 0, onScreen = true): boolean {
  if (state.playerCharacterId(slot) !== CHARACTER_TAILS) {
    return false;
  }
  if (state.playerDoubleJumpFlag(slot) !== 0) {
    return false;
  }
  if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) === 0) {
    return false;
  }

  let status = state.playerStatus(slot);
  if ((status & STATUS_ROLLING) !== 0) {
    status = status & ~STATUS_ROLLING;
    const rawOldY = state.playerYRadius(slot);
    const oldYRadius = rawOldY > 0 ? rawOldY : ROLL_Y_RADIUS;
    const rawDefY = state.playerDefaultYRadius(slot);
    const defaultYRadius = rawDefY > 0 ? rawDefY : DEFAULT_TAILS_Y_RADIUS;
    const rawDefX = state.playerDefaultXRadius(slot);
    const defaultXRadius = rawDefX > 0 ? rawDefX : DEFAULT_TAILS_X_RADIUS;

    state.setPlayerYRadius(slot, defaultYRadius);
    state.setPlayerXRadius(slot, defaultXRadius);

    let dy = sub16(oldYRadius, defaultYRadius);
    if (state.reverseGravityFlag !== 0) {
      dy = neg16(dy);
    }
    state.setPlayerYPos(slot, add32(state.playerYPos(slot), pixelToPosition(dy)));
  }

  status = status & ~STATUS_ROLL_JUMP;
  state.setPlayerStatus(slot, status);
  state.setPlayerDoubleJumpFlag(slot, 1);
  state.setPlayerDoubleJumpProperty(slot, TAILS_FLIGHT_INITIAL_STAMINA);
  tailsSetFlyingAnimation(state, slot, onScreen, false);
  return true;
}

/**
 * Variable jump height release cap and flight trigger gate for Tails (Tails_JumpHeight,
 * docs/specs/player/tails.md section 3.1).
 */
export function tailsJumpHeight(state: CoreState, slot = 0, onScreen = true): void {
  const yVel = state.playerYVel(slot);
  if (state.playerJumping(slot) !== 0) {
    const underwater = (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0;
    const releaseCap = underwater ? JUMP_RELEASE_CAP_UNDERWATER : JUMP_RELEASE_CAP_NORMAL;
    if (yVel < releaseCap) {
      if ((state.ctrl1HeldLogical & CTRL_ACTION_BUTTONS) === 0) {
        state.setPlayerYVel(slot, releaseCap);
      }
      return;
    }
    tailsTestForFlight(state, slot, onScreen);
  } else if (state.playerSpinDashFlag(slot) === 0 && yVel < UPWARD_VELOCITY_CEILING) {
    state.setPlayerYVel(slot, UPWARD_VELOCITY_CEILING);
  }
}

/**
 * Vertical flight/swimming state machine, 480-frame stamina drain, top camera clamp, and animation
 * selection (Tails_Move_FlySwim, docs/specs/player/tails.md section 3.2).
 */
export function tailsMoveFlySwim(
  state: CoreState,
  slot = 0,
  onScreen = true,
  carryingSonic = false,
): number {
  // Step A: Decrement stamina on odd levelFrameCounter ticks (240 units * 2 = 480 frames).
  if ((state.levelFrameCounter & 1) !== 0) {
    const stamina = state.playerDoubleJumpProperty(slot);
    if (stamina > 0) {
      state.setPlayerDoubleJumpProperty(slot, sub16(stamina, 1));
    }
  }

  // Step B: Vertical state machine driven by playerDoubleJumpFlag.
  const flag = state.playerDoubleJumpFlag(slot);
  let yVel = state.playerYVel(slot);

  if (flag === 1) {
    const underwater = (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0;
    if (
      (state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0 &&
      yVel >= TAILS_FLIGHT_MAX_ASCENT_VEL &&
      state.playerDoubleJumpProperty(slot) !== 0 &&
      (!underwater || !carryingSonic)
    ) {
      state.setPlayerDoubleJumpFlag(slot, 2);
    }
    yVel = add16(yVel, TAILS_FLIGHT_GRAVITY);
    state.setPlayerYVel(slot, yVel);
  } else if (flag >= 2) {
    if (yVel < TAILS_FLIGHT_MAX_ASCENT_VEL) {
      state.setPlayerDoubleJumpFlag(slot, 1);
    } else {
      yVel = sub16(yVel, TAILS_FLIGHT_ASCENT_ACCEL);
      state.setPlayerYVel(slot, yVel);
      const nextFlag = add16(flag, 1) & 0xff;
      state.setPlayerDoubleJumpFlag(
        slot,
        nextFlag === TAILS_FLIGHT_ASCENT_COUNTER_LIMIT ? 1 : nextFlag,
      );
    }
  }

  // Step C: Prevent flying above camera_min_y_pos + 16 pixels.
  const topLimit = add16(state.cameraMinYPos, TAILS_FLIGHT_TOP_MARGIN_PX);
  if (positionToPixel(state.playerYPos(slot)) <= topLimit && state.playerYVel(slot) < 0) {
    state.setPlayerYVel(slot, 0);
  }

  // Step D: Set flight/swim animation ($20..$28) and return SMPS SFX cue.
  return tailsSetFlyingAnimation(state, slot, onScreen, carryingSonic);
}

/**
 * Full per-frame airborne mode for Tails when flying or swimming (Tails_FlyingSwimming,
 * docs/specs/player/tails.md section 3.2).
 */
export function tailsFlyingSwimming(
  state: CoreState,
  slot = 0,
  terrain?: PlayerTerrainCollision,
  onScreen = true,
): number {
  const sfx = tailsMoveFlySwim(state, slot, onScreen, false);
  sonicChgJumpDir(state, slot);
  const moveLock = state.playerMoveLock(slot);
  if (moveLock > 0) {
    state.setPlayerMoveLock(slot, sub16(moveLock, 1));
  }
  playerLevelBound(state, slot);
  moveSpriteTestGravity2(state, slot);
  playerJumpAngle(state, slot);
  sonicKnuxDoLevelCollision(state, slot, terrain);
  return sfx;
}
