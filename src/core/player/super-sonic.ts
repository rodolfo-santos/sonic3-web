import { sub16 } from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  usesSonicMoves, CTRL_ACTION_BUTTONS, STATUS2_SPEED_SHOES, STATUS_IN_AIR, STATUS_ROLL_JUMP, STATUS_UNDERWATER,
} from '../state/types.ts';

const SUPER_RING_THRESHOLD = 5;
const FRAMES_PER_RING = 60;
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
  if (slot === 0) {
    state.maxSpeed = speed;
    state.acceleration = acceleration;
    state.deceleration = braking;
  } else {
    state.maxSpeedP2 = speed;
    state.accelerationP2 = acceleration;
    state.decelerationP2 = braking;
  }
}

export function trySuperTransformation(state: CoreState, slot: number): boolean {
  if (!usesSonicMoves(state.playerCharacterId(slot)) || state.superSonicKnuxFlag(slot) !== 0 ||
      state.ringCount < SUPER_RING_THRESHOLD || state.playerRoutine(slot) !== 2 ||
      (state.playerStatus(slot) & STATUS_IN_AIR) === 0 || state.playerJumping(slot) === 0 ||
      state.playerDoubleJumpFlag(slot) !== 0 || (state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) === 0) return false;
  state.setSuperSonicKnuxFlag(slot, 1);
  state.setPlayerStatus(slot, state.playerStatus(slot) & ~STATUS_ROLL_JUMP);
  state.setSuperRingTimer(slot, FRAMES_PER_RING);
  applyMovementProfile(state, slot);
  return true;
}

export function endSuperForm(state: CoreState, slot: number): void {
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
