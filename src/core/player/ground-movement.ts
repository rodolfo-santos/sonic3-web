// Ground movement and rolling physics.
// Matches docs/specs/player/sonic-move.md (sonic3k.asm:22463-23121@73de97c).
import {
  abs16,
  add16,
  add32,
  getCosine,
  getSine,
  mulSigned16,
  shiftLeft32,
  shiftRightArithmetic,
  sub16,
  sub32,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_TAILS,
  CTRL_DOWN,
  CTRL_LEFT,
  CTRL_RIGHT,
  CTRL_UP,
  SPINDASH_FORCED_ROLL,
  STATUS2_SLIDE_OR_CONTROL_LOCK,
  STATUS_FACING_LEFT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  usesPlayer2SpeedParams,
} from '../state/types.ts';

const RESIDUAL_SPEED = 0x0080; // 128 subpixels/frame
const SKID_THRESHOLD = 0x0400; // 1024 subpixels/frame
const ROLL_INIT_THRESHOLD = 0x0100; // 256 subpixels/frame
const UNROLL_THRESHOLD = 0x0080; // 128 subpixels/frame
const ROLL_DECELERATION = 0x0020; // 32 subpixels/frame^2
const FORCED_ROLL_MIN_SPEED = 0x0400; // 1024 subpixels/frame
const MAX_ROLL_X_VEL = 0x1000; // 4096 subpixels/frame
const SCROLL_DELAY_FRAMES = 120; // 2 seconds at 60 Hz
const CAMERA_DEFAULT_DISTANCE_FROM_TOP = 0x0060; // 96 pixels
// Looking up moves Distance_from_top toward $C8 (player lower on screen, camera goes up), crouching
// toward 8; reverse gravity swaps both direction and limits ($18 and $D8).
const CAMERA_LOOK_UP_LIMIT = 0x00c8; // 200 pixels
const CAMERA_CROUCH_LIMIT = 0x0008; // 8 pixels
const CAMERA_LOOK_UP_LIMIT_REVERSED = 0x0018;
const CAMERA_CROUCH_LIMIT_REVERSED = 0x00d8;

// Held look up / crouch: before the 120-frame delay the bias keeps returning to $60 (2 per frame);
// afterwards it moves 2 per frame toward the limit.
function stepLookBias(state: CoreState, slot: number, lookUp: boolean): void {
  const reversed = state.reverseGravityFlag !== 0;
  const up = lookUp !== reversed;
  const target = lookUp
    ? reversed
      ? CAMERA_LOOK_UP_LIMIT_REVERSED
      : CAMERA_LOOK_UP_LIMIT
    : reversed
      ? CAMERA_CROUCH_LIMIT_REVERSED
      : CAMERA_CROUCH_LIMIT;
  const delay = add16(state.playerScrollDelayCounter(slot), 1);
  const distTop = state.distanceFromTop;
  if (delay >= SCROLL_DELAY_FRAMES) {
    state.setPlayerScrollDelayCounter(slot, SCROLL_DELAY_FRAMES);
    if (up ? distTop < target : distTop > target) {
      state.distanceFromTop = up ? add16(distTop, 2) : sub16(distTop, 2);
    }
    return;
  }
  state.setPlayerScrollDelayCounter(slot, delay);
  if (distTop < CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    state.distanceFromTop = add16(distTop, 2);
  } else if (distTop > CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    state.distanceFromTop = sub16(distTop, 2);
  }
}

function recenterCameraVertical(state: CoreState, slot: number): void {
  state.setPlayerScrollDelayCounter(slot, 0);
  const distTop = state.distanceFromTop;
  if (distTop !== 0 && distTop !== CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    if (distTop < CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
      state.distanceFromTop = add16(distTop, 2);
    } else {
      state.distanceFromTop = sub16(distTop, 2);
    }
  }
}

export function sonicMove(state: CoreState, slot: number): void {
  const useP2 = usesPlayer2SpeedParams(slot, state.playerCharacterId(slot));
  const maxSpeed = useP2 ? state.maxSpeedP2 : state.maxSpeed;
  const acceleration = useP2 ? state.accelerationP2 : state.acceleration;
  const deceleration = useP2 ? state.decelerationP2 : state.deceleration;

  const controlBlocked =
    (state.playerStatusSecondary(slot) & STATUS2_SLIDE_OR_CONTROL_LOCK) !== 0 ||
    state.playerMoveLock(slot) !== 0;

  let groundVel = state.playerGroundVel(slot);
  const ctrl = state.ctrl1HeldLogical;
  const angle = state.playerAngle(slot);
  let status = state.playerStatus(slot);

  if (!controlBlocked && (ctrl & CTRL_LEFT) !== 0) {
    recenterCameraVertical(state, slot);
    if (groundVel > 0) {
      // Braking to the left
      groundVel = sub16(groundVel, deceleration);
      if (groundVel < 0) {
        groundVel = -RESIDUAL_SPEED;
        status = status | STATUS_FACING_LEFT;
      }
      const isFlat = ((angle + 0x20) & 0xc0) === 0;
      if (isFlat && state.playerGroundVel(slot) >= SKID_THRESHOLD) {
        state.setPlayerAnim(slot, 4); // skid
        status = status & ~STATUS_FACING_LEFT;
      }
    } else {
      // Accelerating to the left
      status = status | STATUS_FACING_LEFT;
      status = status & ~STATUS_PUSHING;
      state.setPlayerPrevAnim(slot, 1);
      if (groundVel <= -maxSpeed) {
        if (state.playerCharacterId(slot) !== CHARACTER_KNUCKLES) groundVel = sub16(groundVel, acceleration);
      } else {
        groundVel = sub16(groundVel, acceleration);
        if (groundVel < -maxSpeed) {
          groundVel = -maxSpeed;
        }
      }
      state.setPlayerAnim(slot, 0);
    }
  } else if (!controlBlocked && (ctrl & CTRL_RIGHT) !== 0) {
    recenterCameraVertical(state, slot);
    if (groundVel < 0) {
      // Braking to the right
      groundVel = add16(groundVel, deceleration);
      if (groundVel > 0) {
        groundVel = RESIDUAL_SPEED;
      }
      const isFlat = ((angle + 0x20) & 0xc0) === 0;
      if (isFlat && state.playerGroundVel(slot) <= -SKID_THRESHOLD) {
        state.setPlayerAnim(slot, 4); // skid
        status = status | STATUS_FACING_LEFT;
      }
    } else {
      // Accelerating to the right
      status = status & ~STATUS_FACING_LEFT;
      status = status & ~STATUS_PUSHING;
      state.setPlayerPrevAnim(slot, 1);
      if (groundVel >= maxSpeed) {
        if (state.playerCharacterId(slot) !== CHARACTER_KNUCKLES) groundVel = add16(groundVel, acceleration);
      } else {
        groundVel = add16(groundVel, acceleration);
        if (groundVel > maxSpeed) {
          groundVel = maxSpeed;
        }
      }
      state.setPlayerAnim(slot, 0);
    }
  } else {
    // Natural ground friction
    const friction =
      state.superSonicKnuxFlag(slot) !== 0 && state.playerCharacterId(slot) !== CHARACTER_TAILS
        ? 0x000c
        : acceleration;

    if (groundVel > 0) {
      groundVel = sub16(groundVel, friction);
      if (groundVel <= 0) {
        groundVel = 0;
      }
    } else if (groundVel < 0) {
      groundVel = add16(groundVel, friction);
      if (groundVel >= 0) {
        groundVel = 0;
      }
    }

    const isFlat = ((angle + 0x20) & 0xc0) === 0;
    if (groundVel === 0 && isFlat) {
      status = status & ~STATUS_PUSHING;
      if ((ctrl & CTRL_UP) !== 0) {
        state.setPlayerAnim(slot, 7); // look up
        stepLookBias(state, slot, true);
      } else if ((ctrl & CTRL_DOWN) !== 0) {
        state.setPlayerAnim(slot, 8); // crouch
        stepLookBias(state, slot, false);
      } else {
        recenterCameraVertical(state, slot);
        state.setPlayerAnim(slot, 5); // standing
      }
    } else {
      recenterCameraVertical(state, slot);
    }
  }

  state.setPlayerStatus(slot, status);
  state.setPlayerGroundVel(slot, groundVel);

  // Trigonometric projection
  const cos = getCosine(angle);
  const sin = getSine(angle);
  state.setPlayerXVel(slot, shiftRightArithmetic(mulSigned16(groundVel, cos), 8));
  state.setPlayerYVel(slot, shiftRightArithmetic(mulSigned16(groundVel, sin), 8));
}

export function sonicKnuxRoll(state: CoreState, slot: number): void {
  // Tails_Roll refuses to start rolling while Left or Right is held (docs/specs/player/tails.md section 2);
  // the Sonic/Ghost path is intentionally left untouched to keep their goldens bit-identical.
  if (
    (state.playerCharacterId(slot) === CHARACTER_TAILS || state.playerCharacterId(slot) === CHARACTER_KNUCKLES) &&
    (state.ctrl1HeldLogical & (CTRL_LEFT | CTRL_RIGHT)) !== 0
  ) {
    return;
  }
  if ((state.ctrl1HeldLogical & CTRL_DOWN) !== 0) {
    const groundVel = state.playerGroundVel(slot);
    if (abs16(groundVel) >= ROLL_INIT_THRESHOLD) {
      state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_ROLLING);
      state.setPlayerYRadius(slot, 14);
      state.setPlayerXRadius(slot, 7);

      let dy = state.playerDefaultYRadius(slot) - 14;
      if (state.reverseGravityFlag !== 0) {
        dy = -dy;
      }
      state.setPlayerYPos(slot, add32(state.playerYPos(slot), shiftLeft32(dy, 16)));
      state.setPlayerAnim(slot, 2); // rolling animation
    }
  }
}

export function sonicRollSpeed(state: CoreState, slot: number): void {
  const isTails = state.playerCharacterId(slot) === CHARACTER_TAILS;
  const acceleration = usesPlayer2SpeedParams(slot, state.playerCharacterId(slot))
    ? state.accelerationP2
    : state.acceleration;
  const rollFriction =
    state.superSonicKnuxFlag(slot) !== 0 && state.playerCharacterId(slot) !== CHARACTER_TAILS
      ? 6
      : shiftRightArithmetic(acceleration, 1);

  let groundVel = state.playerGroundVel(slot);
  const ctrl = state.ctrl1HeldLogical;

  // Voluntary deceleration when holding opposite direction
  if (groundVel > 0 && (ctrl & CTRL_LEFT) !== 0) {
    groundVel = sub16(groundVel, ROLL_DECELERATION);
  } else if (groundVel < 0 && (ctrl & CTRL_RIGHT) !== 0) {
    groundVel = add16(groundVel, ROLL_DECELERATION);
  }

  // Rolling friction
  if (groundVel > 0) {
    groundVel = sub16(groundVel, rollFriction);
    if (groundVel <= 0) {
      groundVel = 0;
    }
  } else if (groundVel < 0) {
    groundVel = add16(groundVel, rollFriction);
    if (groundVel >= 0) {
      groundVel = 0;
    }
  }

  // Unroll check
  const inForcedRoll = (state.playerSpinDashFlag(slot) & SPINDASH_FORCED_ROLL) !== 0;
  if (abs16(groundVel) < UNROLL_THRESHOLD && !inForcedRoll) {
    state.setPlayerStatus(slot, state.playerStatus(slot) & ~STATUS_ROLLING);
    state.setPlayerYRadius(slot, state.playerDefaultYRadius(slot));
    state.setPlayerXRadius(slot, state.playerDefaultXRadius(slot));

    let dy = state.playerDefaultYRadius(slot) - 14;
    if (state.reverseGravityFlag !== 0) {
      dy = -dy;
    }
    state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(dy, 16)));
    // Tails_RollSpeed selects anim 5 on unroll; Sonic keeps anim 0 (docs/specs/player/tails.md section 2).
    state.setPlayerAnim(slot, isTails ? 5 : 0);
  }

  // Forced roll tunnel clamp
  if (inForcedRoll) {
    if (groundVel > -FORCED_ROLL_MIN_SPEED && groundVel < FORCED_ROLL_MIN_SPEED) {
      groundVel = (state.playerStatus(slot) & STATUS_FACING_LEFT) !== 0
        ? -FORCED_ROLL_MIN_SPEED
        : FORCED_ROLL_MIN_SPEED;
    }
  }

  state.setPlayerGroundVel(slot, groundVel);

  // Trigonometric projection and horizontal speed clamp
  const angle = state.playerAngle(slot);
  const cos = getCosine(angle);
  const sin = getSine(angle);

  let xVel = shiftRightArithmetic(mulSigned16(groundVel, cos), 8);
  if (xVel > MAX_ROLL_X_VEL) {
    xVel = MAX_ROLL_X_VEL;
  } else if (xVel < -MAX_ROLL_X_VEL) {
    xVel = -MAX_ROLL_X_VEL;
  }

  state.setPlayerXVel(slot, xVel);
  state.setPlayerYVel(slot, shiftRightArithmetic(mulSigned16(groundVel, sin), 8));
}
