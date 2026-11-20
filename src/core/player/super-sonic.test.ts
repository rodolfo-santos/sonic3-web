import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelToPosition } from '../fixed/index.ts';
import { createStageObjectsState, OBJECT_ID_MONITOR, OBJECT_ID_SPIKES, stepStageObjects } from '../objects/stage-objects.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES, CHARACTER_TAILS, PAD_BUTTON_A, PAD_BUTTON_B, PAD_BUTTON_C,
  STATUS2_BUBBLE_SHIELD, STATUS2_INVINCIBLE, STATUS2_SHIELD, STATUS2_SPEED_SHOES, STATUS_IN_AIR, STATUS_ON_OBJECT, STATUS_ROLLING, STATUS_ROLL_JUMP, STATUS_UNDERWATER,
} from '../state/types.ts';
import { hurtCharacter, initPlayerState, killCharacter, respawnPlayerAtCheckpoint, sonicWater, stepPlayerFrame, stepPlayerTimers } from './modes.ts';

function setup(rings: number) {
  const state = new CoreState();
  initPlayerState(state, 0, 500, 400);
  state.ringCount = rings;
  return state;
}

function doubleTap(state: CoreState, button = PAD_BUTTON_A) {
  stepPlayerFrame(state, button);
  stepPlayerFrame(state, 0);
  stepPlayerFrame(state, button);
}

test('five rings enable Super Sonic on a fresh aerial A, B or C press', () => {
  for (const button of [PAD_BUTTON_A, PAD_BUTTON_B, PAD_BUTTON_C]) {
    for (const rings of [4, 5, 6]) {
      const state = setup(rings);
      stepPlayerFrame(state, button);
      stepPlayerFrame(state, button);
      assert.equal(state.superSonicKnuxFlag(0), 0, 'holding the first jump');
      stepPlayerFrame(state, 0);
      const vy = state.playerYVel(0);
      stepPlayerFrame(state, button);
      assert.equal(state.superSonicKnuxFlag(0), rings >= 5 ? 1 : 0);
      assert.equal(state.playerYVel(0) - vy, rings >= 5 ? 0x40 : 0x38);
      assert.equal(state.ringCount, rings);
      if (rings >= 5) {
        assert.deepEqual([state.maxSpeed, state.acceleration, state.deceleration], [0xa00, 0x30, 0x100]);
        assert.equal(state.instaShieldTimer, 0);
      }
    }
  }
});

test('walking off a ledge and jumping as other characters cannot activate Super Sonic', () => {
  const fall = setup(5);
  fall.setPlayerStatus(0, STATUS_IN_AIR);
  stepPlayerFrame(fall, PAD_BUTTON_A);
  assert.equal(fall.superSonicKnuxFlag(0), 0);
  for (const character of [CHARACTER_TAILS, CHARACTER_KNUCKLES]) {
    const state = setup(5);
    state.setPlayerCharacterId(0, character);
    doubleTap(state);
    assert.equal(state.superSonicKnuxFlag(0), 0);
  }
});

test('the drain is relative to activation, survives state copies and reverts on the last ring', () => {
  const state = setup(5);
  state.levelFrameCounter = 413;
  doubleTap(state);
  const copy = new CoreState();
  copy.bytes.set(state.bytes);
  for (const current of [state, copy]) {
    for (let elapsed = 1; elapsed <= 300; elapsed++) {
      stepPlayerTimers(current);
      assert.equal(current.ringCount, 5 - [60, 120, 180, 240, 300].filter(frame => elapsed >= frame).length);
      assert.equal(current.superSonicKnuxFlag(0), elapsed < 300 ? 1 : 0);
    }
    assert.deepEqual([current.maxSpeed, current.acceleration, current.deceleration], [0x600, 0x0c, 0x80]);
  }
});

test('Super Sonic keeps his shield, resists common damage, and loses the form on death', () => {
  const state = setup(5);
  state.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  doubleTap(state);
  assert.equal(hurtCharacter(state, 0, 510, undefined, true), false);
  assert.equal(state.ringCount, 5);
  assert.equal(state.playerStatusSecondary(0), STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  assert.equal(state.playerRoutine(0), 2);
  killCharacter(state, 0);
  assert.equal(state.superSonicKnuxFlag(0), 0);
  respawnPlayerAtCheckpoint(state);
  assert.equal(state.ringCount, 0);
  assert.equal(state.maxSpeed, 0x600);
});

test('underwater transformation uses water physics and restores active power-ups on reversion', () => {
  const state = setup(5);
  state.waterLevel = 200;
  sonicWater(state);
  assert.ok(state.playerStatus(0) & STATUS_UNDERWATER);
  doubleTap(state);
  assert.deepEqual([state.maxSpeed, state.acceleration, state.deceleration], [0x500, 0x18, 0x80]);
  const vy = state.playerYVel(0);
  stepPlayerFrame(state, PAD_BUTTON_A);
  assert.equal(state.playerYVel(0) - vy, 0x18);
  state.ringCount = 0;
  stepPlayerTimers(state);
  assert.equal(state.superSonicKnuxFlag(0), 0);
  assert.equal(state.maxSpeed, 0x300);
  const shoes = setup(5);
  shoes.setPlayerStatusSecondary(0, STATUS2_SPEED_SHOES);
  shoes.setPlayerSpeedShoesTimer(0, 100);
  doubleTap(shoes);
  shoes.ringCount = 0;
  stepPlayerTimers(shoes);
  assert.equal(shoes.maxSpeed, 0xc00);
});

test('a second jump from a roll unlocks air steering and Super Sonic stands safely on spikes', () => {
  const state = setup(5);
  state.setPlayerStatus(0, STATUS_ROLLING);
  stepPlayerFrame(state, PAD_BUTTON_A);
  assert.ok(state.playerStatus(0) & STATUS_ROLL_JUMP);
  stepPlayerFrame(state, 0);
  stepPlayerFrame(state, PAD_BUTTON_B);
  assert.equal(state.playerStatus(0) & STATUS_ROLL_JUMP, 0);
  state.setPlayerYPos(0, pixelToPosition(500 - 16 - state.playerYRadius(0)));
  state.setPlayerXPos(0, pixelToPosition(500));
  state.setPlayerYVel(0, 0x100);
  const spikes = createStageObjectsState([{ id: OBJECT_ID_SPIKES, subtype: 0, x: 500, y: 500, hflip: false, vflip: false }]);
  stepStageObjects(spikes, state, 340, 390, 1);
  assert.ok(spikes.entries[0]?.standing);
  assert.ok(state.playerStatus(0) & STATUS_ON_OBJECT);
  assert.equal(state.playerYVel(0), 0);
  assert.equal(state.ringCount, 5);
});

test('invincibility and shoe monitors apply their Super Sonic pickup rules', () => {
  for (const subtype of [4, 8]) {
    const state = setup(5);
    doubleTap(state);
    state.setPlayerXPos(0, pixelToPosition(500));
    state.setPlayerYPos(0, pixelToPosition(500));
    const monitor = createStageObjectsState([{ id: OBJECT_ID_MONITOR, subtype, x: 500, y: 500, hflip: false, vflip: false }]);
    stepStageObjects(monitor, state, 340, 390, 1);
    assert.equal(monitor.entries[0]?.broken, true);
    if (subtype === 4) {
      assert.ok(state.playerStatusSecondary(0) & STATUS2_SPEED_SHOES);
      assert.deepEqual([state.maxSpeed, state.acceleration], [0xc00, 0x18]);
    } else {
      assert.equal(state.playerStatusSecondary(0) & STATUS2_INVINCIBLE, 0);
      assert.equal(state.playerInvincibilityTimer(0), 0);
    }
  }
});
