import { add16, sub16 } from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  usesPlayer2SpeedParams, usesSonicMoves, CTRL_ACTION_BUTTONS, STATUS2_SPEED_SHOES, STATUS_ROLLING, STATUS_ROLL_JUMP, STATUS_UNDERWATER,
} from '../state/types.ts';

const SUPER_RING_THRESHOLD = 5;
const FRAMES_PER_RING = 60;
const SUPER_HOLD_FRAMES = 300;
// AniSonic $1F shows 13 poses for three ticks each. Palette update 26 releases movement.
export const SUPER_TRANSFORM_FRAMES = 39;
const SUPER_CONTROL_RELEASE = SUPER_TRANSFORM_FRAMES - 26;
const SUPER_TRANSFORM_ANIM = 0x1f;
// Gameplay variant requested alongside the five-ring threshold (normal gravity is $38).
export const SUPER_GRAVITY = 0x40;

export function isSuperFormActive(state: CoreState, slot: number): boolean {
  return usesSonicMoves(state.playerCharacterId(slot)) && state.superSonicKnuxFlag(slot) !== 0;
}

// Profiles from docs/specs/player/physics-parameters.md. Water transitions load the base
// profile, while a shoe pickup or a reversion with shoes still active can load the shoe profile.
export function applyMovementProfile(state: CoreState, slot: number, event: 'base' | 'shoes' | 'expiry' = 'base'): void {
  const powered = state.superSonicKnuxFlag(slot) !== 0;
  let speed = powered ? 0xa00 : 0x600;
  let acceleration = powered ? 0x30 : 0x0c;
  let braking = powered ? 0x100 : 0x80;
  if (event === 'shoes') {
    speed = 0xc00;
    acceleration = 0x18;
    braking = 0x80;
  } else if (event !== 'expiry' && (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0) {
    speed >>= 1;
    acceleration >>= 1;
    braking >>= 1;
  }
  if (usesPlayer2SpeedParams(slot, state.playerCharacterId(slot))) {
    state.maxSpeedP2 = speed;
    state.accelerationP2 = acceleration;
    state.decelerationP2 = braking;
  } else {
    state.maxSpeed = speed;
    state.acceleration = acceleration;
    state.deceleration = braking;
  }
}

export function superTransformLocksMovement(state: CoreState, slot: number): boolean {
  return state.superTransformFrames(slot) > SUPER_CONTROL_RELEASE;
}

function endTransformAnimation(state: CoreState, slot: number): void {
  state.setSuperTransformFrames(slot, 0);
  if (state.playerAnim(slot) === SUPER_TRANSFORM_ANIM) {
    state.setPlayerAnim(slot, (state.playerStatus(slot) & STATUS_ROLLING) !== 0 ? 2 : 0);
  }
}

// Called once per player tick, after input and timers. True reserves this tick for the animation.
export function stepSuperTransformation(state: CoreState, slot: number): boolean {
  const remaining = state.superTransformFrames(slot);
  if (state.gamePaused !== 0) return remaining > SUPER_CONTROL_RELEASE;
  const held = (state.ctrl1Held & CTRL_ACTION_BUTTONS) !== 0;
  if (!held) state.setJumpHoldFrames(slot, 0);

  const active = isSuperFormActive(state, slot);
  if (remaining > 0 && active) {
    if (remaining === 1) endTransformAnimation(state, slot);
    else state.setSuperTransformFrames(slot, sub16(remaining, 1));
    return false;
  }
  if (!usesSonicMoves(state.playerCharacterId(slot)) || state.superSonicKnuxFlag(slot) !== 0 ||
      state.ringCount < SUPER_RING_THRESHOLD || state.playerRoutine(slot) !== 2 ||
      state.ctrl1Locked !== 0 || state.playerObjectControl(slot) !== 0) {
    if (state.jumpHoldFrames(slot) < SUPER_HOLD_FRAMES) state.setJumpHoldFrames(slot, 0);
    if (remaining > 0) endTransformAnimation(state, slot);
    return false;
  }
  if (remaining > 0) {
    const next = sub16(remaining, 1);
    state.setSuperTransformFrames(slot, next);
    if (next > SUPER_CONTROL_RELEASE) return true;
    state.setSuperSonicKnuxFlag(slot, 1);
    state.setPlayerStatus(slot, state.playerStatus(slot) & ~STATUS_ROLL_JUMP);
    state.setSuperRingTimer(slot, FRAMES_PER_RING);
    applyMovementProfile(state, slot);
    return false;
  }
  const previous = state.jumpHoldFrames(slot);
  // A completed gesture is consumed until release, including after losing Super.
  if (!held || previous === SUPER_HOLD_FRAMES) return false;
  const charge = add16(previous, 1);
  state.setJumpHoldFrames(slot, charge);
  if (charge < SUPER_HOLD_FRAMES) return false;
  state.setPlayerAnim(slot, SUPER_TRANSFORM_ANIM);
  state.setSuperTransformFrames(slot, SUPER_TRANSFORM_FRAMES);
  return true;
}

// A new action may replace the final thirteen pose ticks after the controls return.
export function interruptSuperPoseOnAction(state: CoreState, slot: number): void {
  if (!state.superTransformFrames(slot) || !isSuperFormActive(state, slot)) return;
  const anim = state.playerAnim(slot);
  if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0 || state.playerObjectControl(slot) !== 0 ||
      (anim !== SUPER_TRANSFORM_ANIM && anim !== 5)) endTransformAnimation(state, slot);
}

export function endSuperForm(state: CoreState, slot: number): void {
  if (state.jumpHoldFrames(slot) < SUPER_HOLD_FRAMES) state.setJumpHoldFrames(slot, 0);
  endTransformAnimation(state, slot);
  if (!isSuperFormActive(state, slot)) return;
  state.setSuperSonicKnuxFlag(slot, 0);
  state.setSuperRingTimer(slot, 0);
  applyMovementProfile(state, slot, (state.playerStatusSecondary(slot) & STATUS2_SPEED_SHOES) !== 0 ? 'shoes' : 'base');
}

export function stepSuperRingDrain(state: CoreState, slot: number): void {
  if (!isSuperFormActive(state, slot) || state.gamePaused !== 0) return;
  if (state.ringCount > 0) {
    const next = sub16(state.superRingTimer(slot) || FRAMES_PER_RING, 1);
    state.setSuperRingTimer(slot, next);
    if (next > 0) return;
    state.ringCount = sub16(state.ringCount, 1);
    if (state.ringCount > 0) {
      state.setSuperRingTimer(slot, FRAMES_PER_RING);
      return;
    }
  }
  endSuperForm(state, slot);
}
