import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../state/core-state.ts';
import {
  CTRL_ACTION_BUTTONS,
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
import { padMaskToCtrl1, updateController } from './input.ts';

test('padMaskToCtrl1 translates 12-bit pad mask to 68000 RAM bitmask', () => {
  assert.equal(padMaskToCtrl1(PAD_UP), CTRL_UP);
  assert.equal(padMaskToCtrl1(PAD_DOWN), CTRL_DOWN);
  assert.equal(padMaskToCtrl1(PAD_LEFT), CTRL_LEFT);
  assert.equal(padMaskToCtrl1(PAD_RIGHT), CTRL_RIGHT);
  assert.equal(padMaskToCtrl1(PAD_BUTTON_A), CTRL_BUTTON_A);
  assert.equal(padMaskToCtrl1(PAD_BUTTON_B), CTRL_BUTTON_B);
  assert.equal(padMaskToCtrl1(PAD_BUTTON_C), CTRL_BUTTON_C);
  assert.equal(padMaskToCtrl1(PAD_START), CTRL_START);

  const allThreeButtons = PAD_BUTTON_A | PAD_BUTTON_B | PAD_BUTTON_C;
  assert.equal(padMaskToCtrl1(allThreeButtons), CTRL_ACTION_BUTTONS);
});

test('updateController updates held, pressed, and logical controls', () => {
  const state = new CoreState();

  // Frame 1: press right + A
  updateController(state, PAD_RIGHT | PAD_BUTTON_A);
  assert.equal(state.ctrl1Held, CTRL_RIGHT | CTRL_BUTTON_A);
  assert.equal(state.ctrl1Pressed, CTRL_RIGHT | CTRL_BUTTON_A);
  assert.equal(state.ctrl1HeldLogical, CTRL_RIGHT | CTRL_BUTTON_A);
  assert.equal(state.ctrl1PressedLogical, CTRL_RIGHT | CTRL_BUTTON_A);

  // Frame 2: maintain right, release A
  updateController(state, PAD_RIGHT);
  assert.equal(state.ctrl1Held, CTRL_RIGHT);
  assert.equal(state.ctrl1Pressed, 0, 'no new buttons pressed');
  assert.equal(state.ctrl1HeldLogical, CTRL_RIGHT);
  assert.equal(state.ctrl1PressedLogical, 0);

  // Frame 3: lock controller, press B
  state.ctrl1Locked = 1;
  updateController(state, PAD_RIGHT | PAD_BUTTON_B);
  assert.equal(state.ctrl1Held, CTRL_RIGHT | CTRL_BUTTON_B);
  assert.equal(state.ctrl1Pressed, CTRL_BUTTON_B);
  assert.equal(state.ctrl1HeldLogical, CTRL_RIGHT, 'logical held not modified when locked');
  assert.equal(state.ctrl1PressedLogical, 0, 'logical pressed not modified when locked');
});
