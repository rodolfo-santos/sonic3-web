// Jump initiation, variable jump height, airborne horizontal control, air drag and jump angle rotation.
// Matches docs/specs/player/jump.md (sonic3k.asm:23123-23590, 24000-24020@73de97c).
import {
  add16,
  add32,
  getCosine,
  getSine,
  mulSigned16,
  neg16,
  shiftLeft16,
  shiftLeft32,
  shiftRightArithmetic,
  sub16,
  wrap8,
  wrapU16,
  wrapU8,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  usesPlayer2SpeedParams,
  usesSonicMoves,
  CTRL_ACTION_BUTTONS,
  CTRL_LEFT,
  CTRL_RIGHT,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';

const MIN_CEILING_CLEARANCE = 6;
const JUMP_IMPULSE_NORMAL = 0x0680; // 1664 subpixels/frame
const JUMP_IMPULSE_SUPER_SONIC = 0x0800; // 2048 subpixels/frame
const JUMP_IMPULSE_UNDERWATER = 0x0380; // 896 subpixels/frame
const JUMP_IMPULSE_KNUCKLES = 0x0600; // 1536 subpixels/frame
const JUMP_IMPULSE_KNUCKLES_UNDERWATER = 0x0300; // 768 subpixels/frame

const JUMP_RELEASE_CAP_NORMAL = -0x0400; // -1024 subpixels/frame
const JUMP_RELEASE_CAP_UNDERWATER = -0x0200; // -512 subpixels/frame
const UPWARD_VELOCITY_CEILING = -0x0fc0; // -4032 subpixels/frame

const ROLL_Y_RADIUS = 14;
const ROLL_X_RADIUS = 7;
const CAMERA_DEFAULT_DISTANCE_FROM_TOP = 0x0060; // 96 pixels
const AIR_DRAG_UNSIGNED_THRESHOLD = 0xfc00; // -$0400 in unsigned 16-bit

const FIRE_DASH_VEL = 0x0800;
const FIRE_DASH_SCROLL_DELAY = 0x2000;
const LIGHTNING_JUMP_VEL = -0x0580;
const BUBBLE_DIVE_VEL = 0x0800;
const BUBBLE_BOUNCE_NORMAL = 0x0780;
const BUBBLE_BOUNCE_UNDERWATER = 0x0400;
const INSTA_SHIELD_ACTIVE_FRAMES = 6;

export function sonicJump(state: CoreState, slot: number, ceilingDist = 16): boolean {
  if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) === 0) {
    return false;
  }

  if (ceilingDist < MIN_CEILING_CLEARANCE) {
    return false;
  }

  let status = state.playerStatus(slot);
  const underwater = (status & STATUS_UNDERWATER) !== 0;
  const charId = state.playerCharacterId(slot);

  let impulse: number;
  if (charId === CHARACTER_KNUCKLES) {
    impulse = underwater ? JUMP_IMPULSE_KNUCKLES_UNDERWATER : JUMP_IMPULSE_KNUCKLES;
  } else if (underwater) {
    impulse = JUMP_IMPULSE_UNDERWATER;
  } else if (state.superSonicKnuxFlag(slot) !== 0 && usesSonicMoves(charId)) {
    impulse = JUMP_IMPULSE_SUPER_SONIC;
  } else {
    impulse = JUMP_IMPULSE_NORMAL;
  }

  // Perpendicular projection: ang = (player_angle - $40) & $FF
  const normalAngle = wrapU8(sub16(state.playerAngle(slot), 0x40));
  const cos = getCosine(normalAngle);
  const sin = getSine(normalAngle);
  const deltaX = shiftRightArithmetic(mulSigned16(impulse, cos), 8);
  const deltaY = shiftRightArithmetic(mulSigned16(impulse, sin), 8);

  state.setPlayerXVel(slot, add16(state.playerXVel(slot), deltaX));
  state.setPlayerYVel(slot, add16(state.playerYVel(slot), deltaY));

  const wasRolling = (status & STATUS_ROLLING) !== 0;
  status = (status | STATUS_IN_AIR) & ~(STATUS_PUSHING | STATUS_ON_OBJECT);
  state.setPlayerJumping(slot, 1);
  state.setPlayerStickToConvex(slot, 0);

  if (wasRolling) {
    if (charId === CHARACTER_KNUCKLES) {
      state.setPlayerXRadius(slot, state.playerDefaultXRadius(slot));
      state.setPlayerYRadius(slot, state.playerDefaultYRadius(slot));
    }
    status = status | STATUS_ROLL_JUMP;
  } else {
    state.setPlayerYRadius(slot, ROLL_Y_RADIUS);
    state.setPlayerXRadius(slot, ROLL_X_RADIUS);
    state.setPlayerAnim(slot, 2);
    status = status | STATUS_ROLLING;

    let dy = sub16(state.playerDefaultYRadius(slot), ROLL_Y_RADIUS);
    if (state.reverseGravityFlag !== 0) {
      dy = neg16(dy);
    }
    state.setPlayerYPos(slot, add32(state.playerYPos(slot), shiftLeft32(dy, 16)));
  }

  state.setPlayerStatus(slot, status);
  return true;
}

// Shield aerial moves and Insta-Shield (Sonic_ShieldMoves, docs/specs/player/shields-powerups.md:131-218).
export function sonicShieldMoves(state: CoreState, slot: number): boolean {
  const status = state.playerStatus(slot);
  if ((status & STATUS_IN_AIR) === 0) {
    return false;
  }
  if (state.playerJumping(slot) === 0 || state.playerDoubleJumpFlag(slot) !== 0) {
    return false;
  }
  if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) === 0) {
    return false;
  }

  state.setPlayerStatus(slot, status & ~STATUS_ROLL_JUMP);

  const status2 = state.playerStatusSecondary(slot);
  if (state.superSonicKnuxFlag(slot) !== 0 || (status2 & STATUS2_INVINCIBLE) !== 0) {
    return false;
  }

  if (!usesSonicMoves(state.playerCharacterId(slot))) {
    return false;
  }

  if ((status2 & STATUS2_FIRE_SHIELD) !== 0) {
    state.setPlayerDoubleJumpFlag(slot, 1);
    const facingLeft = (status & STATUS_FACING_LEFT) !== 0;
    const dashVel = facingLeft ? -FIRE_DASH_VEL : FIRE_DASH_VEL;
    state.setPlayerXVel(slot, dashVel);
    state.setPlayerGroundVel(slot, dashVel);
    state.setPlayerYVel(slot, 0);
    state.hScrollFrameOffset = FIRE_DASH_SCROLL_DELAY;
    return true;
  }

  if ((status2 & STATUS2_LIGHTNING_SHIELD) !== 0) {
    state.setPlayerDoubleJumpFlag(slot, 1);
    state.setPlayerYVel(slot, LIGHTNING_JUMP_VEL);
    state.setPlayerJumping(slot, 0);
    return true;
  }

  if ((status2 & STATUS2_BUBBLE_SHIELD) !== 0) {
    state.setPlayerDoubleJumpFlag(slot, 1);
    state.setPlayerXVel(slot, 0);
    state.setPlayerGroundVel(slot, 0);
    state.setPlayerYVel(slot, BUBBLE_DIVE_VEL);
    return true;
  }

  if ((status2 & STATUS2_SHIELD) === 0) {
    state.setPlayerDoubleJumpFlag(slot, 1);
    state.instaShieldTimer = INSTA_SHIELD_ACTIVE_FRAMES;
    return true;
  }

  return false;
}

// Bubble Shield elastic bounce upon touching floor (BubbleShield_Bounce, docs/specs/player/shields-powerups.md:192-203).
export function bubbleShieldBounce(state: CoreState, slot: number): void {
  const status = state.playerStatus(slot);
  const underwater = (status & STATUS_UNDERWATER) !== 0;
  const bounceStrength = underwater ? BUBBLE_BOUNCE_UNDERWATER : BUBBLE_BOUNCE_NORMAL;

  const normalAngle = wrapU8(sub16(state.playerAngle(slot), 0x40));
  const cos = getCosine(normalAngle);
  const sin = getSine(normalAngle);
  const deltaX = shiftRightArithmetic(mulSigned16(bounceStrength, cos), 8);
  const deltaY = shiftRightArithmetic(mulSigned16(bounceStrength, sin), 8);

  state.setPlayerXVel(slot, deltaX);
  state.setPlayerYVel(slot, deltaY);
  state.setPlayerGroundVel(slot, 0);

  state.setPlayerStatus(
    slot,
    (status | STATUS_IN_AIR | STATUS_ROLLING) & ~(STATUS_PUSHING | STATUS_ON_OBJECT),
  );
  state.setPlayerJumping(slot, 1);
  state.setPlayerStickToConvex(slot, 0);
  state.setPlayerYRadius(slot, ROLL_Y_RADIUS);
  state.setPlayerXRadius(slot, ROLL_X_RADIUS);
  state.setPlayerAnim(slot, 2);

  let dy = sub16(state.playerDefaultYRadius(slot), ROLL_Y_RADIUS);
  if (state.reverseGravityFlag !== 0) {
    dy = neg16(dy);
  }
  state.setPlayerYPos(slot, add32(state.playerYPos(slot), shiftLeft32(dy, 16)));
  state.setPlayerDoubleJumpFlag(slot, 0);
}

export function sonicJumpHeight(state: CoreState, slot: number): void {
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
    if (state.playerCharacterId(slot) === CHARACTER_KNUCKLES) {
      if (state.playerDoubleJumpFlag(slot) !== 0 || (state.playerObjectControl(slot) & 1) !== 0 ||
          (state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) === 0) return;
      const status = state.playerStatus(slot);
      const left = (status & STATUS_FACING_LEFT) !== 0;
      state.setPlayerStatus(slot, status & ~(STATUS_ROLLING | STATUS_ROLL_JUMP));
      state.setPlayerXRadius(slot, 10);
      state.setPlayerYRadius(slot, 10);
      state.setPlayerAngle(slot, 0);
      state.setPlayerGroundVel(slot, 0x400);
      state.setPlayerXVel(slot, left ? -0x400 : 0x400);
      const entryY = add16(yVel, 0x200);
      state.setPlayerYVel(slot, entryY < 0 ? 0 : entryY);
      state.setPlayerDoubleJumpFlag(slot, 1);
      state.setPlayerDoubleJumpProperty(slot, left ? 0x80 : 0);
      state.setPlayerAnim(slot, 0x20);
      state.setPlayerMappingFrame(slot, 0xc0);
    } else {
      sonicShieldMoves(state, slot);
    }
  } else if (state.playerSpinDashFlag(slot) === 0) {
    if (yVel < UPWARD_VELOCITY_CEILING) {
      state.setPlayerYVel(slot, UPWARD_VELOCITY_CEILING);
    }
  }
}

export function sonicChgJumpDir(state: CoreState, slot: number): void {
  const useP2 = usesPlayer2SpeedParams(slot, state.playerCharacterId(slot));
  const maxSpeed = useP2 ? state.maxSpeedP2 : state.maxSpeed;
  const acceleration = useP2 ? state.accelerationP2 : state.acceleration;
  const airAccel = shiftLeft16(acceleration, 1);

  let status = state.playerStatus(slot);
  let xVel = state.playerXVel(slot);

  if ((status & STATUS_ROLL_JUMP) === 0 && state.playerMoveLock(slot) === 0) {
    const ctrl = state.ctrl1HeldLogical;
    if ((ctrl & CTRL_LEFT) !== 0) {
      status = status | STATUS_FACING_LEFT;
      const wasBeyondMax = xVel <= -maxSpeed;
      if (!wasBeyondMax || state.playerCharacterId(slot) !== CHARACTER_KNUCKLES) {
        xVel = sub16(xVel, airAccel);
      }
      if (!wasBeyondMax && xVel < -maxSpeed) {
        xVel = -maxSpeed;
      }
    }
    if ((ctrl & CTRL_RIGHT) !== 0) {
      status = status & ~STATUS_FACING_LEFT;
      const wasBeyondMax = xVel >= maxSpeed;
      if (!wasBeyondMax || state.playerCharacterId(slot) !== CHARACTER_KNUCKLES) {
        xVel = add16(xVel, airAccel);
      }
      if (!wasBeyondMax && xVel > maxSpeed) {
        xVel = maxSpeed;
      }
    }
    state.setPlayerStatus(slot, status);
  }

  // Camera vertical recentering toward $60 (96) in steps of 2
  const distTop = state.distanceFromTop;
  if (distTop < CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    state.distanceFromTop = add16(distTop, 2);
  } else if (distTop > CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    state.distanceFromTop = sub16(distTop, 2);
  }

  // Aerodynamic air drag strictly when -$0400 <= y_vel < 0 (unsigned >= $FC00)
  const yVel = state.playerYVel(slot);
  if (wrapU16(yVel) >= AIR_DRAG_UNSIGNED_THRESHOLD) {
    const drag = shiftRightArithmetic(xVel, 5);
    if (drag > 0) {
      xVel = sub16(xVel, drag);
      if (xVel < 0) {
        xVel = 0;
      }
    } else if (drag < 0) {
      xVel = sub16(xVel, drag);
      if (xVel >= 0) {
        xVel = 0;
      }
    }
  }

  state.setPlayerXVel(slot, xVel);
}

export function playerJumpAngle(state: CoreState, slot: number): void {
  const angle = state.playerAngle(slot);
  if (angle === 0) {
    return;
  }

  const signedAngle = wrap8(angle);
  if (signedAngle > 0) {
    const next = sub16(signedAngle, 2);
    state.setPlayerAngle(slot, next < 0 ? 0 : wrapU8(next));
  } else {
    const next = add16(signedAngle, 2);
    state.setPlayerAngle(slot, next > 0 ? 0 : wrapU8(next));
  }
}
