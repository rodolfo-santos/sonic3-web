import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelToPosition } from '../fixed/index.ts';
import { createStageObjectsState, OBJECT_ID_MONITOR, OBJECT_ID_SPIKES, stepStageObjects } from '../objects/stage-objects.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_GHOST, CHARACTER_KNUCKLES, CHARACTER_SONIC, CHARACTER_TAILS, PAD_BUTTON_A, PAD_BUTTON_B, PAD_BUTTON_C, PAD_RIGHT,
  STATUS2_BUBBLE_SHIELD, STATUS2_INVINCIBLE, STATUS2_SHIELD, STATUS2_SPEED_SHOES, STATUS_IN_AIR, STATUS_ON_OBJECT, STATUS_ROLLING, STATUS_UNDERWATER,
} from '../state/types.ts';
import { hurtCharacter, initPlayerState, killCharacter, respawnPlayerAtCheckpoint, sonicWater, stepPlayerFrame, stepPlayerTimers, type PlayerTerrainCollision } from './modes.ts';

function setup(rings: number) {
  const state = new CoreState();
  initPlayerState(state, 0, 500, 400);
  state.ringCount = rings;
  return state;
}

const floor: PlayerTerrainCollision = {
  findFloor(_x, y, _path, out) { out.dist = 419 - y; out.angle = 0; },
  findCeiling(_x, _y, _path, out) { out.dist = 16; out.angle = 0x80; },
  findWall(_x, _y, _path, out) { out.dist = 16; out.angle = 0; },
};

function frames(state: CoreState, count: number, buttons = PAD_BUTTON_A) {
  for (let i = 0; i < count; i++) stepPlayerFrame(state, buttons, floor);
}

function transform(state: CoreState) {
  frames(state, 300);
  frames(state, 26, 0);
  assert.equal(state.superSonicKnuxFlag(0), 1);
}

test('Sonic and Ghost charge on held A/B/C across landing and animate before Super control or drain', () => {
  for (const character of [CHARACTER_SONIC, CHARACTER_GHOST]) {
    for (const button of [PAD_BUTTON_A, PAD_BUTTON_B, PAD_BUTTON_C]) {
      const state = setup(5);
      state.setPlayerCharacterId(0, character);
      frames(state, 299, button);
      assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
      assert.equal(state.jumpHoldFrames(0), 299);
      assert.equal(state.superTransformFrames(0), 0);
      assert.equal(state.superSonicKnuxFlag(0), 0);
      frames(state, 1, button);
      assert.equal(state.superTransformFrames(0), 39);
      assert.equal(state.playerAnim(0), 0x1f);
      assert.equal(state.maxSpeed, 0x600);
      const x = state.playerXPos(0);
      frames(state, 25, PAD_RIGHT);
      assert.equal(state.superTransformFrames(0), 14);
      assert.equal(state.superSonicKnuxFlag(0), 0);
      assert.equal(state.playerXPos(0), x);
      frames(state, 1, 0);
      assert.equal(state.superTransformFrames(0), 13);
      assert.equal(state.superSonicKnuxFlag(0), 1);
      assert.equal(state.superRingTimer(0), 60);
      assert.equal(state.ringCount, 5);
      assert.deepEqual([state.maxSpeed, state.acceleration, state.deceleration], [0xa00, 0x30, 0x100]);
      frames(state, 1, PAD_RIGHT);
      assert.ok(state.playerXPos(0) > x);
      assert.equal(state.superTransformFrames(0), 0);
      frames(state, 1, button);
      const vy = state.playerYVel(0);
      frames(state, 1, button);
      assert.equal(state.playerYVel(0) - vy, 0x40);
    }
  }
});

test('release or losing the fifth ring resets the hold, and an aerial double tap still uses the shield', () => {
  const state = setup(5);
  frames(state, 1);
  frames(state, 1, 0);
  frames(state, 1);
  assert.ok(state.instaShieldTimer > 0);
  assert.equal(state.superSonicKnuxFlag(0), 0);
  frames(state, 298);
  frames(state, 1, 0);
  assert.equal(state.jumpHoldFrames(0), 0);
  frames(state, 299);
  state.ringCount = 4;
  frames(state, 301);
  assert.equal(state.jumpHoldFrames(0), 0);
  assert.equal(state.superTransformFrames(0), 0);
  state.ringCount = 6;
  frames(state, 299);
  assert.equal(state.superSonicKnuxFlag(0), 0);
  frames(state, 1);
  assert.equal(state.superTransformFrames(0), 39);
  state.ringCount = 0;
  frames(state, 1);
  assert.equal(state.superTransformFrames(0), 0);
  assert.equal(state.superSonicKnuxFlag(0), 0);
});

test('restoring during charge or animation preserves the frame of activation and pause suspends it', () => {
  const state = setup(5);
  frames(state, 288);
  const copy = new CoreState();
  copy.bytes.set(state.snapshot());
  for (const current of [state, copy]) {
    current.gamePaused = 1;
    frames(current, 20);
    assert.equal(current.jumpHoldFrames(0), 288);
    current.gamePaused = 0;
    frames(current, 20);
    assert.equal(current.superTransformFrames(0), 31);
  }
  copy.bytes.set(state.snapshot());
  for (const current of [state, copy]) {
    frames(current, 31, 0);
    assert.equal(current.superTransformFrames(0), 0);
    assert.equal(current.superSonicKnuxFlag(0), 1);
  }
  assert.deepEqual(copy.snapshot(), state.snapshot());
});

test('Tails and Knuckles cannot start this transformation', () => {
  for (const character of [CHARACTER_TAILS, CHARACTER_KNUCKLES]) {
    const state = setup(5);
    state.setPlayerCharacterId(0, character);
    frames(state, 332);
    assert.equal(state.jumpHoldFrames(0), 0);
    assert.equal(state.superTransformFrames(0), 0);
    assert.equal(state.superSonicKnuxFlag(0), 0);
  }
});

test('the drain is relative to activation, survives state copies and reverts on the last ring', () => {
  const state = setup(5);
  state.levelFrameCounter = 413;
  transform(state);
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
  transform(state);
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
  transform(state);
  assert.deepEqual([state.maxSpeed, state.acceleration, state.deceleration], [0x500, 0x18, 0x80]);
  stepPlayerFrame(state, PAD_BUTTON_A, floor);
  const vy = state.playerYVel(0);
  stepPlayerFrame(state, PAD_BUTTON_A, floor);
  assert.equal(state.playerYVel(0) - vy, 0x18);
  state.ringCount = 0;
  stepPlayerTimers(state);
  assert.equal(state.superSonicKnuxFlag(0), 0);
  assert.equal(state.maxSpeed, 0x300);
  const shoes = setup(5);
  shoes.setPlayerStatusSecondary(0, STATUS2_SPEED_SHOES);
  shoes.setPlayerSpeedShoesTimer(0, 100);
  transform(shoes);
  shoes.ringCount = 0;
  stepPlayerTimers(shoes);
  assert.equal(shoes.maxSpeed, 0xc00);
});

test('Super Sonic stands safely on spikes after completing the transformation', () => {
  const state = setup(5);
  transform(state);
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
    transform(state);
    state.setPlayerXPos(0, pixelToPosition(500));
    state.setPlayerYPos(0, pixelToPosition(500));
    state.setPlayerStatus(0, STATUS_ROLLING);
    state.setPlayerAnim(0, 2);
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

test('the 300th tick can start in midair and a consumed press cannot rearm after reversion', () => {
  const state = setup(5);
  frames(state, 299);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerYPos(0, pixelToPosition(320));
  state.setPlayerYVel(0, -0x300);
  frames(state, 1);
  assert.equal(state.superTransformFrames(0), 39);
  assert.equal(state.playerYPos(0), pixelToPosition(320));
  state.gamePaused = 1;
  frames(state, 10);
  assert.equal(state.superTransformFrames(0), 39);
  state.gamePaused = 0;
  frames(state, 26);
  assert.equal(state.superSonicKnuxFlag(0), 1);
  state.ringCount = 0;
  frames(state, 1);
  state.ringCount = 5;
  frames(state, 310);
  assert.equal(state.superTransformFrames(0), 0);
  assert.equal(state.superSonicKnuxFlag(0), 0);
  frames(state, 1, 0);
  frames(state, 300);
  assert.equal(state.superTransformFrames(0), 39);
});

test('controller and stage-object locks prevent charging until normal input resumes', () => {
  const state = setup(5);
  frames(state, 299);
  state.ctrl1Locked = 1;
  frames(state, 2);
  assert.equal(state.jumpHoldFrames(0), 0);
  state.ctrl1Locked = 0;
  state.setPlayerObjectControl(0, 0x80);
  frames(state, 300);
  assert.equal(state.superTransformFrames(0), 0);
  state.setPlayerObjectControl(0, 0);
  frames(state, 300);
  assert.equal(state.superTransformFrames(0), 39);
});
