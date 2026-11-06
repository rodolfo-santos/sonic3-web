import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wrapU16 } from '../fixed/index.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
  CTRL_ACTION_BUTTONS,
  CTRL_LEFT,
  CTRL_RIGHT,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  playerJumpAngle,
  sonicChgJumpDir,
  sonicJump,
  sonicJumpHeight,
} from './jump.ts';

function createPlayerState(): CoreState {
  const state = new CoreState();
  state.maxSpeed = 0x0600;
  state.acceleration = 0x000c;
  state.deceleration = 0x0080;
  state.distanceFromTop = 0x0060;
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerDefaultYRadius(0, 19);
  state.setPlayerDefaultXRadius(0, 9);
  state.setPlayerYRadius(0, 19);
  state.setPlayerXRadius(0, 9);
  return state;
}

// Test vectors JP-1 to JP-11 from docs/specs/player/jump.md:172-184

test('JP-1: Sonic_Jump on flat ground standing out of water', () => {
  const state = createPlayerState();
  state.setPlayerXPos(0, 0x01000000);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0x0200);
  state.setPlayerYVel(0, 0x0000);
  state.setPlayerAngle(0, 0x00);
  state.setPlayerStatus(0, STATUS_PUSHING);
  state.setPlayerStickToConvex(0, 1);
  state.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;

  const jumped = sonicJump(state, 0, 16);

  assert.equal(jumped, true);
  assert.equal(state.playerXVel(0), 0x0200);
  assert.equal(state.playerYVel(0), -0x0680);
  assert.equal(state.playerStatus(0), STATUS_IN_AIR | STATUS_ROLLING);
  assert.equal(state.playerJumping(0), 1);
  assert.equal(state.playerStickToConvex(0), 0);
  assert.equal(state.playerYRadius(0), 14);
  assert.equal(state.playerXRadius(0), 7);
  assert.equal(state.playerAnim(0), 2);
  assert.equal(state.playerYPos(0), 0x02050000);
});

test('JP-2: Sonic_Jump from rolling state sets roll_jump and keeps radii', () => {
  const state = createPlayerState();
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerStatus(0, STATUS_ROLLING);
  state.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;

  const jumped = sonicJump(state, 0, 16);

  assert.equal(jumped, true);
  assert.equal(state.playerYVel(0), -0x0680);
  assert.equal(state.playerStatus(0) & STATUS_ROLL_JUMP, STATUS_ROLL_JUMP);
  assert.equal(state.playerYPos(0), 0x02000000);
});

test('JP-3: Sonic_Jump on left vertical wall ($40) launches horizontally to the right', () => {
  const state = createPlayerState();
  state.setPlayerAngle(0, 0x40);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, 0);
  state.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;

  const jumped = sonicJump(state, 0, 16);

  assert.equal(jumped, true);
  assert.equal(state.playerXVel(0), 0x0680);
  assert.equal(state.playerYVel(0), 0);
});

test('JP-4: Sonic_Jump underwater uses reduced impulse $0380 (and Knuckles uses $0600/$0300)', () => {
  const state = createPlayerState();
  state.setPlayerStatus(0, STATUS_UNDERWATER);
  state.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;

  const jumped = sonicJump(state, 0, 16);

  assert.equal(jumped, true);
  assert.equal(state.playerYVel(0), -0x0380);

  // Knuckles out of water: $0600
  const knuxState = createPlayerState();
  knuxState.setPlayerCharacterId(0, CHARACTER_KNUCKLES);
  knuxState.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;
  sonicJump(knuxState, 0, 16);
  assert.equal(knuxState.playerYVel(0), -0x0600);
});

test('Sonic_Jump blocked when ceiling clearance is less than 6 pixels', () => {
  const state = createPlayerState();
  state.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;

  const jumped = sonicJump(state, 0, 5);

  assert.equal(jumped, false);
  assert.equal(state.playerJumping(0), 0);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('JP-5: Sonic_JumpHeight cuts upward velocity to -$0400 when button is released', () => {
  const state = createPlayerState();
  state.setPlayerJumping(0, 1);
  state.setPlayerYVel(0, -0x0600);
  state.ctrl1HeldLogical = 0;

  sonicJumpHeight(state, 0);

  assert.equal(state.playerYVel(0), -0x0400);
});

test('JP-6: Sonic_JumpHeight does not cut when upward speed is already slower than -$0400 or when non-jumping cap applies', () => {
  const state = createPlayerState();
  state.setPlayerJumping(0, 1);
  state.setPlayerYVel(0, -0x0300);
  state.ctrl1HeldLogical = 0;

  sonicJumpHeight(state, 0);

  assert.equal(state.playerYVel(0), -0x0300);

  // Non-jumping upward cap at -$0FC0
  state.setPlayerJumping(0, 0);
  state.setPlayerSpinDashFlag(0, 0);
  state.setPlayerYVel(0, -0x1200);
  sonicJumpHeight(state, 0);
  assert.equal(state.playerYVel(0), -0x0fc0);
});

test('JP-7: Sonic_ChgJumpDir accelerates in air at 2x ground acceleration and preserves supersonic speed', () => {
  const state = createPlayerState();
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_FACING_LEFT);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, 0x0100); // falling -> no drag
  state.ctrl1HeldLogical = CTRL_RIGHT;

  sonicChgJumpDir(state, 0);

  assert.equal(state.playerXVel(0), 0x0018);
  assert.equal(state.playerStatus(0) & STATUS_FACING_LEFT, 0);

  // Preserves supersonic speed above max_speed ($0600)
  state.setPlayerXVel(0, 0x0800);
  sonicChgJumpDir(state, 0);
  assert.equal(state.playerXVel(0), 0x0818);
});

test('JP-8: Sonic_ChgJumpDir ignores directional input when roll_jump is active', () => {
  const state = createPlayerState();
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP);
  state.setPlayerXVel(0, 0x0300);
  state.setPlayerYVel(0, 0x0100);
  state.ctrl1HeldLogical = CTRL_LEFT;

  sonicChgJumpDir(state, 0);

  assert.equal(state.playerXVel(0), 0x0300);
});

test('JP-9: Sonic_ChgJumpDir applies 1/32 air drag when -$0400 <= y_vel < 0', () => {
  const state = createPlayerState();
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerYVel(0, -0x0200);
  state.ctrl1HeldLogical = 0;

  sonicChgJumpDir(state, 0);

  assert.equal(state.playerXVel(0), 0x03e0);
});

test('JP-10: Sonic_ChgJumpDir skips air drag when falling (y_vel >= 0) or rising faster than -$0400', () => {
  const state = createPlayerState();
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerYVel(0, 0x0100);
  state.ctrl1HeldLogical = 0;

  sonicChgJumpDir(state, 0);
  assert.equal(state.playerXVel(0), 0x0400);

  state.setPlayerYVel(0, -0x0500);
  assert.equal(wrapU16(state.playerYVel(0)) < 0xfc00, true);
  sonicChgJumpDir(state, 0);
  assert.equal(state.playerXVel(0), 0x0400);
});

test('JP-11: Player_JumpAngle rotates positive and negative angles toward 0 in steps of 2', () => {
  const state = createPlayerState();
  state.setPlayerAngle(0, 0x20);
  playerJumpAngle(state, 0);
  assert.equal(state.playerAngle(0), 0x1e);

  state.setPlayerAngle(0, 0x01);
  playerJumpAngle(state, 0);
  assert.equal(state.playerAngle(0), 0x00);

  state.setPlayerAngle(0, 0xe0);
  playerJumpAngle(state, 0);
  assert.equal(state.playerAngle(0), 0xe2);

  state.setPlayerAngle(0, 0xff);
  playerJumpAngle(state, 0);
  assert.equal(state.playerAngle(0), 0x00);
});
