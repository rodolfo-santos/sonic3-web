// Keyboard, Gamepad, SOCD sanitization, and incremental Sonic sprite animation helpers for web/.
// Pure functions with zero per-frame allocations (ADR-0016, ADR-0019 rule 3).

import {
  PAD_BUTTON_A,
  PAD_BUTTON_B,
  PAD_BUTTON_C,
  PAD_DOWN,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_START,
  PAD_UP,
} from '../src/core/state/types.ts';

export const GAMEPAD_AXIS_DEADZONE = 0.25;

export const KEY_MAP: Readonly<Record<string, number>> = {
  ArrowUp: PAD_UP,
  KeyW: PAD_UP,
  ArrowDown: PAD_DOWN,
  KeyS: PAD_DOWN,
  ArrowLeft: PAD_LEFT,
  KeyA: PAD_LEFT,
  ArrowRight: PAD_RIGHT,
  KeyD: PAD_RIGHT,
  Space: PAD_BUTTON_A,
  KeyZ: PAD_BUTTON_A,
  KeyX: PAD_BUTTON_B,
  KeyC: PAD_BUTTON_C,
  Enter: PAD_START,
};

/**
 * Computes the combined keyboard bitmask from the currently held `KeyboardEvent.code` set.
 * Tracking physical key codes avoids clearing shared bits when releasing one of two aliases.
 */
export function computeKeyboardPadMask(pressedKeys: ReadonlySet<string>): number {
  let mask = 0;
  for (const code of pressedKeys) {
    const bit = KEY_MAP[code];
    if (bit !== undefined) {
      mask |= bit;
    }
  }
  return mask;
}

/**
 * Cancels opposing cardinal inputs (Left + Right -> neutral, Up + Down -> neutral).
 */
export function sanitizeSocd(mask: number): number {
  let out = mask;
  if ((out & (PAD_LEFT | PAD_RIGHT)) === (PAD_LEFT | PAD_RIGHT)) {
    out &= ~(PAD_LEFT | PAD_RIGHT);
  }
  if ((out & (PAD_UP | PAD_DOWN)) === (PAD_UP | PAD_DOWN)) {
    out &= ~(PAD_UP | PAD_DOWN);
  }
  return out;
}

export interface GamepadReadResult {
  padMask: number;
  startPressed: boolean;
}

/**
 * Polls connected W3C standard Gamepads into a Mega Drive pad bitmask (zero allocations).
 */
export function readGamepadInput(
  gamepads: readonly (Gamepad | null | undefined)[] | ArrayLike<Gamepad | null>,
  out: GamepadReadResult = { padMask: 0, startPressed: false },
): GamepadReadResult {
  let mask = 0;
  let startPressed = false;

  for (let i = 0; i < gamepads.length; i++) {
    const gp = gamepads[i];
    if (gp === null || gp === undefined || !gp.connected) continue;

    const buttons = gp.buttons;
    const axes = gp.axes;

    // D-Pad (standard mapping: 12=Up, 13=Down, 14=Left, 15=Right)
    if (buttons[12]?.pressed) mask |= PAD_UP;
    if (buttons[13]?.pressed) mask |= PAD_DOWN;
    if (buttons[14]?.pressed) mask |= PAD_LEFT;
    if (buttons[15]?.pressed) mask |= PAD_RIGHT;

    // Left analog stick (axes 0=X, 1=Y) with 0.25 deadzone
    const axisX = axes[0] ?? 0;
    const axisY = axes[1] ?? 0;
    if (axisX < -GAMEPAD_AXIS_DEADZONE) mask |= PAD_LEFT;
    else if (axisX > GAMEPAD_AXIS_DEADZONE) mask |= PAD_RIGHT;
    if (axisY < -GAMEPAD_AXIS_DEADZONE) mask |= PAD_UP;
    else if (axisY > GAMEPAD_AXIS_DEADZONE) mask |= PAD_DOWN;

    // Action buttons (0=A, 1=B, 2=X, 3=Y) and Start (9)
    if (buttons[0]?.pressed || buttons[3]?.pressed) mask |= PAD_BUTTON_A;
    if (buttons[1]?.pressed) mask |= PAD_BUTTON_B;
    if (buttons[2]?.pressed) mask |= PAD_BUTTON_C;
    if (buttons[9]?.pressed) {
      mask |= PAD_START;
      startPressed = true;
    }
  }

  out.padMask = mask;
  out.startPressed = startPressed;
  return out;
}

export interface SonicAnimAccumulator {
  mode: string;
  cursor: number;
  timer: number;
}

/**
 * Advances an incremental frame cursor and countdown timer per Animate_Sonic,
 * preventing frame-index jumps when ground velocity changes on slopes and 360° loops.
 */
export function stepSonicAnimAccumulator(
  acc: SonicAnimAccumulator,
  mode: string,
  bankLength: number,
  timerReset: number,
): number {
  if (bankLength <= 0) {
    return 0;
  }
  if (acc.mode !== mode) {
    acc.mode = mode;
    acc.cursor = 0;
    acc.timer = timerReset;
    return 0;
  }
  acc.timer -= 1;
  if (acc.timer < 0) {
    acc.timer = timerReset;
    acc.cursor = (acc.cursor + 1) % bankLength;
  }
  return acc.cursor % bankLength;
}
