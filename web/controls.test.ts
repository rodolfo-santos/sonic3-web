import assert from 'node:assert/strict';
import { test } from 'node:test';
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
import {
  computeKeyboardPadMask,
  readGamepadInput,
  sanitizeSocd,
  stepSonicAnimAccumulator,
  type SonicAnimAccumulator,
} from './controls.ts';

test('computeKeyboardPadMask & sanitizeSocd: handles multi-key aliases and opposing directions', () => {
  const pressed = new Set<string>(['ArrowRight', 'KeyD']);
  assert.equal(computeKeyboardPadMask(pressed), PAD_RIGHT);
  pressed.delete('KeyD');
  assert.equal(computeKeyboardPadMask(pressed), PAD_RIGHT, 'releasing alias preserves held ArrowRight');

  pressed.add('ArrowLeft');
  const raw = computeKeyboardPadMask(pressed);
  assert.equal(raw, PAD_LEFT | PAD_RIGHT);
  assert.equal(sanitizeSocd(raw), 0, 'opposing Left + Right cancels to neutral');

  assert.equal(sanitizeSocd(PAD_UP | PAD_DOWN | PAD_BUTTON_A), PAD_BUTTON_A);
});

test('readGamepadInput: maps D-pad, analog stick deadzone, action buttons, and Start', () => {
  const makeButton = (pressed: boolean): GamepadButton => ({
    pressed,
    touched: pressed,
    value: pressed ? 1 : 0,
  });

  const buttons = Array.from({ length: 16 }, () => makeButton(false));
  buttons[12] = makeButton(true); // Up
  buttons[1] = makeButton(true); // B
  buttons[2] = makeButton(true); // X -> C
  buttons[9] = makeButton(true); // Start

  const mockPad = {
    connected: true,
    axes: [0.2, 0.5], // X inside 0.25 deadzone, Y past +0.25 -> Down
    buttons,
  } as unknown as Gamepad;

  const out = { padMask: 0, startPressed: false };
  readGamepadInput([null, mockPad], out);
  assert.equal(out.startPressed, true);
  assert.equal(out.padMask, PAD_UP | PAD_DOWN | PAD_BUTTON_B | PAD_BUTTON_C | PAD_START);
  assert.equal(sanitizeSocd(out.padMask), PAD_BUTTON_B | PAD_BUTTON_C | PAD_START);

  // Check analog left & A/Y buttons
  buttons[12] = makeButton(false);
  buttons[1] = makeButton(false);
  buttons[2] = makeButton(false);
  buttons[9] = makeButton(false);
  buttons[0] = makeButton(true);
  const pad2 = {
    connected: true,
    axes: [-0.8, 0.1],
    buttons,
  } as unknown as Gamepad;
  readGamepadInput([pad2], out);
  assert.equal(out.startPressed, false);
  assert.equal(out.padMask, PAD_LEFT | PAD_BUTTON_A);
});

test('stepSonicAnimAccumulator: never jumps backwards when speed changes across loops/ramps', () => {
  const acc: SonicAnimAccumulator = { mode: '', cursor: 0, timer: 0 };
  const frames: number[] = [];

  // Accelerate smoothly across timers 4 -> 3 -> 2 -> 1 -> 0
  const timers = [4, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0, 0, 1, 2];
  for (const timerReset of timers) {
    frames.push(stepSonicAnimAccumulator(acc, 'walk', 8, timerReset));
  }

  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1] ?? 0;
    const cur = frames[i] ?? 0;
    const delta = (cur - prev + 8) % 8;
    assert.ok(delta === 0 || delta === 1, `frame transition ${prev} -> ${cur} must advance monotonically by 0 or 1`);
  }
});
