import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CTRL_DOWN,
  CTRL_LEFT,
  CTRL_RIGHT,
  STATUS_FACING_LEFT,
  STATUS_ROLLING,
} from '../state/types.ts';
import { sonicKnuxRoll, sonicMove, sonicRollSpeed } from './ground-movement.ts';

// Test vectors MV-1 to MV-11 from docs/specs/player/sonic-move.md:177-188

test('MV-1: Normal ground acceleration to the right', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  state.setPlayerGroundVel(0, 0x0100);
  state.ctrl1HeldLogical = CTRL_RIGHT;

  sonicMove(state, 0);

  assert.equal(state.playerGroundVel(0), 0x010c);
  assert.equal((state.playerStatus(0) & STATUS_FACING_LEFT), 0);
  assert.equal(state.playerAnim(0), 0);
});

test('MV-2: Acceleration clamped at max_speed', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  state.setPlayerGroundVel(0, 0x05fc);
  state.ctrl1HeldLogical = CTRL_RIGHT;

  sonicMove(state, 0);

  assert.equal(state.playerGroundVel(0), 0x0600);
});

test('MV-3: Supersonic speed preservation above max_speed', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  state.setPlayerGroundVel(0, 0x0800);
  state.ctrl1HeldLogical = CTRL_RIGHT;

  sonicMove(state, 0);

  assert.equal(state.playerGroundVel(0), 0x080c, 'velocity above max_speed preserved and incremented');
});

test('MV-4: Braking and reversing direction to the left', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  state.setPlayerGroundVel(0, 0x0040);
  state.ctrl1HeldLogical = CTRL_LEFT;

  sonicMove(state, 0);

  assert.equal(state.playerGroundVel(0), -0x0080, 'crossing zero sets -$80 residual speed');
  assert.equal((state.playerStatus(0) & STATUS_FACING_LEFT), STATUS_FACING_LEFT);
});

test('MV-5: Skid trigger on flat ground when reversing at high speed', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  state.setPlayerGroundVel(0, 0x0500); // 1280 >= 1024
  state.setPlayerAngle(0, 0);
  state.ctrl1HeldLogical = CTRL_LEFT;

  sonicMove(state, 0);

  assert.equal(state.playerAnim(0), 4, 'skid animation');
  assert.equal(state.playerGroundVel(0), 0x0480);
});

test('MV-6: Natural ground friction without directional input', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.acceleration = 0x000c;
  state.setPlayerGroundVel(0, 0x0010);
  state.ctrl1HeldLogical = 0;

  sonicMove(state, 0);

  assert.equal(state.playerGroundVel(0), 0x0004);
});

test('MV-7: Natural ground friction brings player to full stop', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.acceleration = 0x000c;
  state.setPlayerGroundVel(0, 0x0008);
  state.ctrl1HeldLogical = 0;

  sonicMove(state, 0);

  assert.equal(state.playerGroundVel(0), 0);
  assert.equal(state.playerAnim(0), 5, 'standing animation');
});

test('MV-8: Trigonometric projection on 45-degree slope', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerGroundVel(0, 0x0400); // 1024
  state.setPlayerAngle(0, 0x20); // 45 degrees (sin = 181, cos = 181)
  state.ctrl1HeldLogical = 0;
  state.acceleration = 0; // zero friction to isolate projection

  sonicMove(state, 0);

  assert.equal(state.playerXVel(0), 0x02d4); // 724
  assert.equal(state.playerYVel(0), 0x02d4); // 724
});

test('MV-9: Manual roll activation with down button in motion', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerDefaultYRadius(0, 19);
  state.setPlayerDefaultXRadius(0, 9);
  state.setPlayerYRadius(0, 19);
  state.setPlayerXRadius(0, 9);
  state.setPlayerGroundVel(0, 0x0200); // 512 >= 256
  state.setPlayerYPos(0, 0x01000000);
  state.ctrl1HeldLogical = CTRL_DOWN;

  sonicKnuxRoll(state, 0);

  assert.equal((state.playerStatus(0) & STATUS_ROLLING), STATUS_ROLLING);
  assert.equal(state.playerYRadius(0), 14);
  assert.equal(state.playerXRadius(0), 7);
  assert.equal(state.playerYPos(0), 0x01050000, '+5 pixels Y displacement');
  assert.equal(state.playerAnim(0), 2);
});

test('MV-10: Voluntary roll deceleration with opposite button', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.acceleration = 0x000c; // roll friction = 6
  state.setPlayerGroundVel(0, 0x0400); // 1024
  state.setPlayerStatus(0, STATUS_ROLLING);
  state.ctrl1HeldLogical = CTRL_LEFT;

  sonicRollSpeed(state, 0);

  // 1024 - 32 ($20) - 6 = 986 ($03DA)
  assert.equal(state.playerGroundVel(0), 0x03da);
});

test('MV-11: Unroll when rolling speed drops below $80', () => {
  const state = new CoreState();
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerDefaultYRadius(0, 19);
  state.setPlayerDefaultXRadius(0, 9);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerGroundVel(0, 0x0070); // 112 < 128
  state.setPlayerStatus(0, STATUS_ROLLING);
  state.setPlayerSpinDashFlag(0, 0);
  state.setPlayerYPos(0, 0x01050000);
  state.ctrl1HeldLogical = 0;

  sonicRollSpeed(state, 0);

  assert.equal((state.playerStatus(0) & STATUS_ROLLING), 0, 'unrolled');
  assert.equal(state.playerYRadius(0), 19);
  assert.equal(state.playerXRadius(0), 9);
  assert.equal(state.playerYPos(0), 0x01000000, '-5 pixels Y displacement restored');
  assert.equal(state.playerAnim(0), 0);
});
