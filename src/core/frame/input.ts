// Controller input decoding and logical controller state update.
// Matches docs/specs/RAM_MAP.md:88-140 (sonic3k.constants.asm:153-160@73de97c)
// and tools/harness/replay.ts:18.
import type { CoreState } from '../state/core-state.ts';
import {
  CTRL_BUTTON_A,
  CTRL_BUTTON_B,
  CTRL_BUTTON_C,
  CTRL_DOWN,
  CTRL_LEFT,
  CTRL_RIGHT,
  CTRL_START,
  CTRL_UP,
  PAD_BUTTON_A,
  PAD_BUTTON_B,
  PAD_BUTTON_C,
  PAD_DOWN,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_START,
  PAD_UP,
} from '../state/types.ts';

export function padMaskToCtrl1(padMask: number): number {
  let ctrl = 0;
  if ((padMask & PAD_UP) !== 0) ctrl |= CTRL_UP;
  if ((padMask & PAD_DOWN) !== 0) ctrl |= CTRL_DOWN;
  if ((padMask & PAD_LEFT) !== 0) ctrl |= CTRL_LEFT;
  if ((padMask & PAD_RIGHT) !== 0) ctrl |= CTRL_RIGHT;
  if ((padMask & PAD_BUTTON_B) !== 0) ctrl |= CTRL_BUTTON_B;
  if ((padMask & PAD_BUTTON_C) !== 0) ctrl |= CTRL_BUTTON_C;
  if ((padMask & PAD_BUTTON_A) !== 0) ctrl |= CTRL_BUTTON_A;
  if ((padMask & PAD_START) !== 0) ctrl |= CTRL_START;
  return ctrl;
}

export function updateController(state: CoreState, padMask: number): void {
  const currentHeld = padMaskToCtrl1(padMask);
  const prevHeld = state.ctrl1Held;
  const pressed = (~prevHeld) & currentHeld & 0xff;

  state.ctrl1Held = currentHeld;
  state.ctrl1Pressed = pressed;

  if (state.ctrl1Locked === 0) {
    state.ctrl1HeldLogical = currentHeld;
    state.ctrl1PressedLogical = pressed;
  }
}
