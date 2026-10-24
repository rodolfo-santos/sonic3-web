import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../state/core-state.ts';
import { STATUS_IN_AIR } from '../state/types.ts';
import { playerRollRepel, playerSlopeRepel, playerSlopeResist } from './slope-resist.ts';

// Test vectors SR-1 to SR-8 from docs/specs/player/slope-resist.md:105-115

test('SR-1: Player_SlopeResist gentle slope deadzone keeps stationary player stopped', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x10);
  state.setPlayerGroundVel(0, 0);

  playerSlopeResist(state, 0);

  assert.equal(state.playerGroundVel(0), 0);
});

test('SR-2: Player_SlopeResist starts slide when |delta| >= 13', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x11);
  state.setPlayerGroundVel(0, 0);

  playerSlopeResist(state, 0);

  assert.equal(state.playerGroundVel(0), 0x000d);
});

test('SR-3: Player_SlopeResist on 45-degree slope while walking', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x20);
  state.setPlayerGroundVel(0, 0x0200);

  playerSlopeResist(state, 0);

  assert.equal(state.playerGroundVel(0), 0x0216);
});

test('SR-4: Player_SlopeResist ceiling angle range excluded', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x80);
  state.setPlayerGroundVel(0, 0x0400);

  playerSlopeResist(state, 0);

  assert.equal(state.playerGroundVel(0), 0x0400, 'unchanged on ceiling');
});

test('SR-5: Player_RollRepel reduced to 1/4 force uphill', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0xe0);
  state.setPlayerGroundVel(0, 0x0200);

  playerRollRepel(state, 0);

  assert.equal(state.playerGroundVel(0), 0x01f1);
});

test('SR-6: Player_RollRepel full force downhill', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x20);
  state.setPlayerGroundVel(0, 0x0200);

  playerRollRepel(state, 0);

  assert.equal(state.playerGroundVel(0), 0x0238);
});

test('SR-7: Player_SlopeRepel angle $28 with low speed locks controls and stops without falling', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x28);
  state.setPlayerGroundVel(0, 0x0200);
  state.setPlayerMoveLock(0, 0);
  state.setPlayerStickToConvex(0, 0);
  state.setPlayerStatus(0, 0);

  playerSlopeRepel(state, 0);

  assert.equal(state.playerMoveLock(0), 30);
  assert.equal(state.playerGroundVel(0), 0);
  assert.equal((state.playerStatus(0) & STATUS_IN_AIR), 0, 'remains on ground');
});

test('SR-8: Player_SlopeRepel vertical wall with low speed detaches into air with 30 frame lock', () => {
  const state = new CoreState();
  state.setPlayerAngle(0, 0x40);
  state.setPlayerGroundVel(0, 0x027f);
  state.setPlayerMoveLock(0, 0);
  state.setPlayerStickToConvex(0, 0);
  state.setPlayerStatus(0, 0);

  playerSlopeRepel(state, 0);

  assert.equal(state.playerMoveLock(0), 30);
  assert.equal(state.playerGroundVel(0), 0x027f, 'ground velocity preserved');
  assert.equal((state.playerStatus(0) & STATUS_IN_AIR), STATUS_IN_AIR, 'detached into air');
});

test('Player_SlopeRepel decrements non-zero move_lock without further checks', () => {
  const state = new CoreState();
  state.setPlayerMoveLock(0, 15);
  state.setPlayerAngle(0, 0x40);
  state.setPlayerGroundVel(0, 0x0100);

  playerSlopeRepel(state, 0);

  assert.equal(state.playerMoveLock(0), 14);
});
