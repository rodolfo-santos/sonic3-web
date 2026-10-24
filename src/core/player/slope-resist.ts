// Slope resistance and detachment physics.
// Matches docs/specs/player/slope-resist.md (sonic3k.asm:23861-23990@73de97c).
import { abs16, add16, getSine, mulSigned16, shiftRightArithmetic, sub16 } from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import { STATUS_IN_AIR } from '../state/types.ts';

const DEADZONE_THRESHOLD = 0x000d; // 13 subpixels/frame
const MIN_STICK_VELOCITY = 0x0280; // 640 subpixels/frame (2.5 px/frame)
const MOVE_LOCK_DURATION = 0x001e; // 30 frames

export function playerSlopeResist(state: CoreState, slot: number): void {
  const angle = state.playerAngle(slot);
  const t = (angle + 0x60) & 0xff;
  if (t >= 0xc0) {
    // Ceiling range [$60, $9F] excluded
    return;
  }

  const sin = getSine(angle);
  const delta = shiftRightArithmetic(mulSigned16(sin, 0x20), 8);
  const groundVel = state.playerGroundVel(slot);

  if (groundVel > 0) {
    if (delta !== 0) {
      state.setPlayerGroundVel(slot, add16(groundVel, delta));
    }
  } else if (groundVel < 0) {
    state.setPlayerGroundVel(slot, add16(groundVel, delta));
  } else {
    // Stopped player: only start sliding if delta magnitude is at least 13
    if (abs16(delta) >= DEADZONE_THRESHOLD) {
      state.setPlayerGroundVel(slot, add16(groundVel, delta));
    }
  }
}

export function playerRollRepel(state: CoreState, slot: number): void {
  const angle = state.playerAngle(slot);
  const t = (angle + 0x60) & 0xff;
  if (t >= 0xc0) {
    return;
  }

  const sin = getSine(angle);
  const deltaFull = shiftRightArithmetic(mulSigned16(sin, 0x50), 8);
  const groundVel = state.playerGroundVel(slot);

  let delta: number;
  if (groundVel >= 0) {
    if (deltaFull >= 0) {
      delta = deltaFull;
    } else {
      delta = shiftRightArithmetic(deltaFull, 2);
    }
  } else {
    if (deltaFull < 0) {
      delta = deltaFull;
    } else {
      delta = shiftRightArithmetic(deltaFull, 2);
    }
  }

  state.setPlayerGroundVel(slot, add16(groundVel, delta));
}

export function playerSlopeRepel(state: CoreState, slot: number): void {
  if (state.playerStickToConvex(slot) !== 0) {
    return;
  }

  const moveLock = state.playerMoveLock(slot);
  if (moveLock !== 0) {
    state.setPlayerMoveLock(slot, sub16(moveLock, 1));
    return;
  }

  const angle = state.playerAngle(slot);
  const q = (angle + 0x20) & 0xc0;
  if (q === 0) {
    // Ground quadrant: $00..$1F or $E0..$FF
    return;
  }

  const groundVel = state.playerGroundVel(slot);
  if (abs16(groundVel) >= MIN_STICK_VELOCITY) {
    return;
  }

  // Speed is below 640 subpixels on steep surface
  state.setPlayerMoveLock(slot, MOVE_LOCK_DURATION);

  const aShift = (angle + 0x30) & 0xff;
  if (aShift < 0x60) {
    // Steep slope [$20..$2F] or [$D0..$DF]: stop without detaching into air
    state.setPlayerGroundVel(slot, 0);
  } else {
    // Wall or ceiling [$30..$CF]: detach into air
    state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_IN_AIR);
  }
}
