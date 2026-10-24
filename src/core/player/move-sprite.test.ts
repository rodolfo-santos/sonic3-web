import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../state/core-state.ts';
import {
  moveSprite,
  moveSprite2,
  moveSpriteTestGravity,
  moveSpriteTestGravity2,
} from './move-sprite.ts';

// Test vectors MS-1 to MS-6 from docs/specs/player/move-sprite.md:97-105

test('MS-1: MoveSprite initial frame in freefall from y_vel = 0', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 0x01000000);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0x0180); // +384 (+1.5 px)
  state.setPlayerYVel(0, 0x0000);
  state.reverseGravityFlag = 0;

  moveSprite(state, 0);

  assert.equal(state.playerXPos(0), 0x01018000);
  assert.equal(state.playerYPos(0), 0x02000000, 'uses pre-gravity velocity (0), so y_pos is unchanged on frame 1');
  assert.equal(state.playerYVel(0), 0x0038, 'gravity +$38 accumulated');
});

test('MS-2: MoveSprite second frame with fractional carry to pixel', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 0x01018000);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0x0180);
  state.setPlayerYVel(0, 0x0038);
  state.reverseGravityFlag = 0;

  moveSprite(state, 0);

  assert.equal(state.playerXPos(0), 0x01030000);
  assert.equal(state.playerYPos(0), 0x02003800);
  assert.equal(state.playerYVel(0), 0x0070);
});

test('MS-3: MoveSprite jump ascent with borrow from pixel word', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 0x00504000);
  state.setPlayerYPos(0, 0x01202000);
  state.setPlayerXVel(0, -0x0080); // $FF80 (-128)
  state.setPlayerYVel(0, -0x0680); // $F980 (-1664)
  state.reverseGravityFlag = 0;

  moveSprite(state, 0);

  assert.equal(state.playerXPos(0), 0x004fc000);
  assert.equal(state.playerYPos(0), 0x0119a000);
  assert.equal(state.playerYVel(0), -0x0648); // $F9B8 (-1608)
});

test('MS-4: MoveSprite2 preserves y_vel unchanged', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 0x00504000);
  state.setPlayerYPos(0, 0x01202000);
  state.setPlayerXVel(0, -0x0080);
  state.setPlayerYVel(0, -0x0680);
  state.reverseGravityFlag = 0;

  moveSprite2(state, 0);

  assert.equal(state.playerXPos(0), 0x004fc000);
  assert.equal(state.playerYPos(0), 0x0119a000);
  assert.equal(state.playerYVel(0), -0x0680, 'preserved unchanged');
});

test('MS-5: MoveSprite_TestGravity with reverse gravity active', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 0x01000000);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, 0x0100); // +256
  state.reverseGravityFlag = 1;

  moveSpriteTestGravity(state, 0);

  assert.equal(state.playerXPos(0), 0x01000000);
  assert.equal(state.playerYPos(0), 0x01ff0000, 'positive y_vel moves up in screen coords when reversed');
  assert.equal(state.playerYVel(0), 0x0138, 'RAM y_vel accumulates +$38');
});

test('MS-6: MoveSprite_TestGravity2 with reverse gravity active', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 0x01000000);
  state.setPlayerYPos(0, 0x02000000);
  state.setPlayerXVel(0, 0x0200);
  state.setPlayerYVel(0, -0x0200); // $FE00 (-512)
  state.reverseGravityFlag = 1;

  moveSpriteTestGravity2(state, 0);

  assert.equal(state.playerXPos(0), 0x01020000);
  assert.equal(state.playerYPos(0), 0x02020000);
  assert.equal(state.playerYVel(0), -0x0200, 'preserved unchanged');
});
