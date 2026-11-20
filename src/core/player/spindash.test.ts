import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { pixelToPosition } from '../fixed/index.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CTRL_BUTTON_A,
  CTRL_BUTTON_B,
  CTRL_BUTTON_C,
  CTRL_DOWN,
  SPINDASH_CHARGING,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ROLLING,
} from '../state/types.ts';
import {
  initPlayerState,
  stepPlayerFrame,
  type CameraHistoryState,
  type PlayerTerrainCollision,
} from './modes.ts';
import { sonicKnuxSpindash } from './spindash.ts';

function createFlatFloorTerrain(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = floorY - y;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0;
    },
    findWall(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0;
    },
  };
}

function createSpindashState(): CoreState {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerAnim(0, 5);
  state.distanceFromTop = 0x0060;
  return state;
}

// Test vectors SD-1 to SD-5 from docs/specs/player/spindash.md:244-318

test('SD-1: Crouch delay (120 frames) and Spin Dash ignition', () => {
  const state = createSpindashState();
  const terrain = createFlatFloorTerrain(119);

  // Frames 1..119 holding Down
  for (let f = 1; f <= 119; f += 1) {
    stepPlayerFrame(state, CTRL_DOWN, terrain);
    assert.equal(state.playerAnim(0), 8, `frame ${f} crouch anim`);
    assert.equal(state.playerScrollDelayCounter(0), f);
    assert.equal(state.distanceFromTop, 0x0060);
  }

  // Frame 120: counter saturates at 120 and crouching steps Distance_from_top by -2 toward 8
  // (sonic-move.md, direction corrected 2026-11-19: crouch lowers the camera).
  stepPlayerFrame(state, CTRL_DOWN, terrain);
  assert.equal(state.playerScrollDelayCounter(0), 120);
  assert.equal(state.distanceFromTop, 0x005e);

  // Direct check on sonicKnuxSpindash requires anim=8 before igniting
  const direct = createSpindashState();
  direct.ctrl1HeldLogical = CTRL_DOWN;
  direct.ctrl1PressedLogical = CTRL_BUTTON_C;
  assert.equal(sonicKnuxSpindash(direct, 0), false, 'anim=5 does not ignite in direct call');

  // Frame 121: holding Down + pressing C ignites Spin Dash without jumping
  stepPlayerFrame(state, CTRL_DOWN | CTRL_BUTTON_C, terrain);
  assert.equal(state.playerAnim(0), 9);
  assert.equal(state.playerSpinDashFlag(0) & SPINDASH_CHARGING, SPINDASH_CHARGING);
  assert.equal(state.playerSpinDashCounter(0), 0);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0, 'must not jump while charging Spin Dash');
});

test('SD-2: Spin Dash pump (+$0200), decay (counter >> 5), and recentering', () => {
  const state = createSpindashState();
  state.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  state.setPlayerAnim(0, 9);
  state.setPlayerSpinDashCounter(0, 0x0000);
  state.distanceFromTop = 0x005e;

  // Frame 1: Pump A (+$0200, no decay from 0), distanceFromTop recenters to $0060
  state.ctrl1HeldLogical = CTRL_DOWN | CTRL_BUTTON_A;
  state.ctrl1PressedLogical = CTRL_BUTTON_A;
  assert.equal(sonicKnuxSpindash(state, 0), true);
  assert.equal(state.playerSpinDashCounter(0), 0x0200);
  assert.equal(state.distanceFromTop, 0x0060);

  // Frame 2: Hold Down only -> decay $0200 - ($0200 >> 5) = $01F0
  state.ctrl1HeldLogical = CTRL_DOWN;
  state.ctrl1PressedLogical = 0;
  assert.equal(sonicKnuxSpindash(state, 0), true);
  assert.equal(state.playerSpinDashCounter(0), 0x01f0);

  // Frame 3: Pump B -> decay $01F0 - $000F = $01E1, then + $0200 = $03E1
  state.ctrl1HeldLogical = CTRL_DOWN | CTRL_BUTTON_B;
  state.ctrl1PressedLogical = CTRL_BUTTON_B;
  assert.equal(sonicKnuxSpindash(state, 0), true);
  assert.equal(state.playerSpinDashCounter(0), 0x03e1);
  assert.equal(state.playerAnim(0), 9);
  assert.equal(state.playerPrevAnim(0), 0);
});

test('SD-3: Spin Dash charge counter saturates at $0800', () => {
  const state = createSpindashState();
  state.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  state.setPlayerSpinDashCounter(0, 0x0700);
  state.ctrl1HeldLogical = CTRL_DOWN | CTRL_BUTTON_C;
  state.ctrl1PressedLogical = CTRL_BUTTON_C;

  sonicKnuxSpindash(state, 0);
  assert.equal(state.playerSpinDashCounter(0), 0x0800);
});

test('SD-4: Spin Dash launch right at zero charge (ground_vel=$0800, H_scroll=$2000)', () => {
  const state = createSpindashState();
  state.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  state.setPlayerSpinDashCounter(0, 0x0000);
  state.setPlayerStatus(0, 0);
  state.setPlayerYPos(0, pixelToPosition(0x0380));
  state.ctrl1HeldLogical = 0;
  state.ctrl1PressedLogical = 0;

  const history: CameraHistoryState = {
    hScrollFrameOffset: 0,
    posTableIndex: 0,
    posTable: new Uint16Array(128),
  };

  assert.equal(sonicKnuxSpindash(state, 0, history), true);
  assert.equal(state.playerGroundVel(0), 0x0800);
  assert.equal(history.hScrollFrameOffset, 0x2000);
  assert.equal(state.playerYPos(0), pixelToPosition(0x0385));
  assert.equal(state.playerYRadius(0), 14);
  assert.equal(state.playerXRadius(0), 7);
  assert.equal(state.playerStatus(0), STATUS_ROLLING);
  assert.equal(state.playerAnim(0), 2);
  assert.equal(state.playerSpinDashFlag(0), 0);
});

test('SD-5: Spin Dash max-charge launch left (Normal -$0C00 and Super -$0F00)', () => {
  // Normal Sonic
  const state = createSpindashState();
  state.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  state.setPlayerSpinDashCounter(0, 0x0800);
  state.setPlayerStatus(0, STATUS_FACING_LEFT);
  state.setPlayerYPos(0, pixelToPosition(0x0200));
  state.ctrl1HeldLogical = 0;
  state.ctrl1PressedLogical = 0;

  const history: CameraHistoryState = {
    hScrollFrameOffset: 0,
    posTableIndex: 0,
    posTable: new Uint16Array(128),
  };

  sonicKnuxSpindash(state, 0, history);
  assert.equal(state.playerGroundVel(0), -0x0c00);
  assert.equal(history.hScrollFrameOffset, 0x1800);
  assert.equal(state.playerStatus(0), STATUS_FACING_LEFT | STATUS_ROLLING);
  assert.equal(state.playerYPos(0), pixelToPosition(0x0205));
  assert.equal(state.playerYRadius(0), 14);
  assert.equal(state.playerXRadius(0), 7);
  assert.equal(state.playerAnim(0), 2);

  // Super Sonic
  const superState = createSpindashState();
  superState.setSuperSonicKnuxFlag(0, 1);
  superState.setPlayerSpinDashFlag(0, SPINDASH_CHARGING);
  superState.setPlayerSpinDashCounter(0, 0x0800);
  superState.setPlayerStatus(0, STATUS_FACING_LEFT);
  superState.setPlayerYPos(0, pixelToPosition(0x0200));
  superState.ctrl1HeldLogical = 0;
  superState.ctrl1PressedLogical = 0;

  const superHistory: CameraHistoryState = {
    hScrollFrameOffset: 0,
    posTableIndex: 0,
    posTable: new Uint16Array(128),
  };

  sonicKnuxSpindash(superState, 0, superHistory);
  assert.equal(superState.playerGroundVel(0), -0x0f00);
  assert.equal(superHistory.hScrollFrameOffset, 0x1200);
});

test('Integration: holding Down + Jump in Sonic_MdNormal charges and releases into a roll', () => {
  const state = createSpindashState();
  const terrain = createFlatFloorTerrain(119);

  // Even pressing Down + Jump on the same frame enters Spin Dash instead of jumping
  stepPlayerFrame(state, CTRL_DOWN | CTRL_BUTTON_A, terrain);
  assert.equal(state.playerSpinDashFlag(0), SPINDASH_CHARGING);
  assert.equal(state.playerAnim(0), 9);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);

  // Pump twice while holding Down
  stepPlayerFrame(state, CTRL_DOWN, terrain);
  stepPlayerFrame(state, CTRL_DOWN | CTRL_BUTTON_A, terrain);
  assert.ok(state.playerSpinDashCounter(0) > 0);

  // Release Down -> launches into roll
  stepPlayerFrame(state, 0, terrain);
  assert.equal(state.playerSpinDashFlag(0), 0);
  assert.equal(state.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  assert.ok(state.playerGroundVel(0) >= 0x0800);
});
