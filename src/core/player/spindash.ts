// Spin Dash charging, decay, and release (SonicKnux_Spindash).
// Clean-room specification: docs/specs/player/spindash.md (sonic3k.asm:23681-23850@73de97c).
// Pure 32-bit fixed-point arithmetic per ADR-0019 rule 4.

import {
  add16,
  add32,
  neg16,
  pixelToPosition,
  shiftLeft16,
  shiftRightLogical16,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_TAILS,
  CTRL_ACTION_BUTTONS,
  CTRL_DOWN,
  SPINDASH_CHARGING,
  STATUS_FACING_LEFT,
  STATUS_ROLLING,
} from '../state/types.ts';
import type { CameraHistoryState } from './modes.ts';

const CAMERA_DEFAULT_DISTANCE_FROM_TOP = 0x0060;
const SPINDASH_MAX_COUNTER = 0x0800;
const SPINDASH_PUMP_DELTA = 0x0200;
const SPINDASH_BASE_VELOCITY = 0x0800;
const TAILS_SUPER_SPINDASH_BASE = 0x0a00;

function recenterDistanceFromTopStep(state: CoreState): void {
  const distTop = state.distanceFromTop;
  if (distTop < CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    state.distanceFromTop = add16(distTop, 2);
  } else if (distTop > CAMERA_DEFAULT_DISTANCE_FROM_TOP) {
    state.distanceFromTop = sub16(distTop, 2);
  }
}

/**
 * Steps SonicKnux_Spindash for the given player slot.
 * Returns true when Spin Dash handled the frame (interrupting the rest of Sonic_MdNormal
 * except LevelBound, AnglePos and SlopeRepel); returns false otherwise.
 */
export function sonicKnuxSpindash(
  state: CoreState,
  slot = 0,
  history?: CameraHistoryState,
): boolean {
  const spinDashFlag = state.playerSpinDashFlag(slot);

  // Branch A: Spin Dash ignition
  if ((spinDashFlag & SPINDASH_CHARGING) === 0) {
    if (state.playerAnim(slot) !== 8) {
      return false;
    }
    if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) === 0) {
      return false;
    }

    state.setPlayerAnim(slot, 9);
    state.setPlayerSpinDashFlag(slot, spinDashFlag | SPINDASH_CHARGING);
    state.setPlayerSpinDashCounter(slot, 0);
    return true;
  }

  // Branch B1: Holding Down (decay + pump charge)
  if ((state.ctrl1HeldLogical & CTRL_DOWN) !== 0) {
    let counter = state.playerSpinDashCounter(slot) & 0xffff;
    if (counter !== 0) {
      const decay = shiftRightLogical16(counter, 5);
      counter = sub16(counter, decay);
      if (counter < 0) {
        counter = 0;
      }
    }

    if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0) {
      state.setPlayerAnim(slot, 9);
      state.setPlayerPrevAnim(slot, 0);
      counter = add16(counter, SPINDASH_PUMP_DELTA);
      if (counter > SPINDASH_MAX_COUNTER) {
        counter = SPINDASH_MAX_COUNTER;
      }
    }

    state.setPlayerSpinDashCounter(slot, counter);
    recenterDistanceFromTopStep(state);
    return true;
  }

  // Branch B2: Released Down (launch into roll)
  state.setPlayerYRadius(slot, 14);
  state.setPlayerXRadius(slot, 7);
  state.setPlayerAnim(slot, 2);

  // Tails shifts 15 - 14 = 1 px instead of Sonic's 19 - 14 = 5 px (docs/specs/player/tails.md section 4).
  const isTails = state.playerCharacterId(slot) === CHARACTER_TAILS;
  const shiftPx = isTails ? 1 : 5;
  const dyPx = state.reverseGravityFlag !== 0 ? neg16(shiftPx) : shiftPx;
  state.setPlayerYPos(slot, add32(state.playerYPos(slot), pixelToPosition(dyPx)));
  state.setPlayerSpinDashFlag(slot, 0);

  const counter = state.playerSpinDashCounter(slot) & 0xffff;
  const idx = shiftRightLogical16(counter, 8) & 0xff;
  // Normal Tails matches Sonic ($0800..$0C00); the Super Tails contract uses $0A00..$0E00 (inactive in Phase 2).
  let baseVel: number;
  if (isTails) {
    baseVel = state.superTailsFlag(slot) !== 0 ? TAILS_SUPER_SPINDASH_BASE : SPINDASH_BASE_VELOCITY;
  } else {
    baseVel = state.superSonicKnuxFlag(slot) !== 0 ? 0x0b00 : SPINDASH_BASE_VELOCITY;
  }
  const groundVelAbs = add16(baseVel, shiftLeft16(idx, 7));

  const hScrollOffset = sub16(
    0x2000,
    shiftLeft16(sub16(groundVelAbs, 0x0800), 1) & 0x1f00,
  );
  if (history !== undefined) {
    history.hScrollFrameOffset = hScrollOffset;
  }

  const facingLeft = (state.playerStatus(slot) & STATUS_FACING_LEFT) !== 0;
  state.setPlayerGroundVel(slot, facingLeft ? neg16(groundVelAbs) : groundVelAbs);
  state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_ROLLING);

  recenterDistanceFromTopStep(state);
  return true;
}
