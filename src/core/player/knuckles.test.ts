import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../state/core-state.ts';
import { CHARACTER_KNUCKLES, PAD_BUTTON_A, PAD_BUTTON_B, PAD_DOWN, PAD_LEFT, PAD_RIGHT, PAD_UP,
  STATUS2_BUBBLE_SHIELD, STATUS2_SPEED_SHOES, STATUS_FACING_LEFT, STATUS_IN_AIR, STATUS_ROLLING, STATUS_UNDERWATER } from '../state/types.ts';
import { initPlayerState, sonicWater, stepPlayerFrame, type PlayerTerrainCollision } from './modes.ts';

import { applyMovementProfile } from './super-sonic.ts';
import { createStageObjectsState } from '../objects/stage-objects.ts';
import { resolveTopSolid } from '../objects/solid-support.ts';
import { setKnucklesClimbLedgeFrames } from './index.ts';

function player(): CoreState {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100, undefined, CHARACTER_KNUCKLES);
  return state;
}

function air(left = false): CoreState {
  const state = player();
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | (left ? STATUS_FACING_LEFT : 0));
  state.setPlayerJumping(0, 1);
  state.setPlayerYVel(0, -0x300);
  return state;
}

function landscape(floor = 200, ceilingGap = 32, wall = 200, left = false): PlayerTerrainCollision {
  return {
    findFloor(_x, y, _solid, out) { out.dist = floor - y; out.angle = 0; },
    findCeiling(_x, _y, _solid, out) { out.dist = ceilingGap; out.angle = 0x80; },
    findWall(x, _y, _solid, out, side) {
      out.dist = side === (left ? 'left' : 'right') ? (left ? x - wall : wall - x) : 32;
      out.angle = left ? 0x40 : 0xc0;
    },
  };
}

test('KN-1: acceleration, ceiling threshold and standing jump', () => {
  const s = player();
  for (let i = 0; i < 4; i++) stepPlayerFrame(s, PAD_RIGHT);
  assert.equal(s.playerGroundVel(0), 48);
  for (const gap of [5, 6]) {
    const p = player();
    stepPlayerFrame(p, PAD_BUTTON_A, landscape(119, gap));
    assert.equal(p.playerYVel(0), gap === 5 ? 0 : -1536);
    assert.equal(p.playerYRadius(0), gap === 5 ? 19 : 14);
    assert.equal(p.playerYPos(0), (gap === 5 ? 100 : 105) << 16);
  }
});

test('KN-2: charging and launching left, then jumping from a roll', () => {
  const s = player();
  s.setPlayerStatus(0, STATUS_FACING_LEFT);
  stepPlayerFrame(s, PAD_DOWN | PAD_BUTTON_A);
  assert.equal(s.playerSpinDashCounter(0), 0);
  stepPlayerFrame(s, PAD_DOWN | PAD_BUTTON_B);
  assert.equal(s.playerSpinDashCounter(0), 512);
  stepPlayerFrame(s, 0);
  assert.equal(s.playerGroundVel(0), -2304);
  assert.equal(s.playerSpinDashFlag(0), 0);
  const y = s.playerYPos(0);
  stepPlayerFrame(s, PAD_BUTTON_A);
  assert.equal(s.playerYPos(0), y);
  assert.deepEqual([s.playerXRadius(0), s.playerYRadius(0)], [9, 19]);
});

test('KN-3: entry uses ordinary gravity once, then glide oscillates and turns', () => {
  const s = air();
  stepPlayerFrame(s, PAD_BUTTON_A);
  assert.equal(s.playerDoubleJumpFlag(0), 1);
  assert.equal(s.playerAnim(0), 0x20);
  assert.deepEqual([s.playerXRadius(0), s.playerYRadius(0), s.playerYVel(0)], [10, 10, 56]);
  s.setPlayerYVel(0, 128);
  stepPlayerFrame(s, PAD_BUTTON_A);
  assert.deepEqual([s.playerXVel(0), s.playerYVel(0)], [1028, 96]);
  stepPlayerFrame(s, PAD_BUTTON_A | PAD_LEFT);
  assert.deepEqual([s.playerDoubleJumpProperty(0), s.playerYVel(0)], [2, 128]);
  stepPlayerFrame(s, PAD_BUTTON_A);
  assert.equal(s.playerDoubleJumpProperty(0), 4);
  stepPlayerFrame(s, PAD_BUTTON_A | PAD_RIGHT);
  assert.equal(s.playerDoubleJumpProperty(0), 254);
});

test('KN-4: releasing left rounds down; slide keeps the zero-speed positive step', () => {
  const s = air(true);
  stepPlayerFrame(s, PAD_BUTTON_A);
  s.setPlayerGroundVel(0, 1027);
  stepPlayerFrame(s, 0);
  assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerXVel(0), s.playerXRadius(0), s.playerYRadius(0)],
    [2, -258, 9, 19]);
  assert.equal(s.playerMappingFrame(0), 0xca);
  const p = air();
  stepPlayerFrame(p, PAD_BUTTON_A);
  const floor = landscape(109);
  stepPlayerFrame(p, PAD_BUTTON_A, floor);
  assert.deepEqual([p.playerDoubleJumpFlag(0), p.playerMappingFrame(0)], [3, 0xcc]);
  p.setPlayerXVel(0, 64);
  for (const speed of [32, 0]) {
    stepPlayerFrame(p, PAD_BUTTON_A, floor);
    assert.deepEqual([p.playerDoubleJumpFlag(0), p.playerXVel(0)], [3, speed]);
  }
  stepPlayerFrame(p, PAD_BUTTON_A, floor);
  assert.deepEqual([p.playerDoubleJumpFlag(0), p.playerMoveLock(0), p.playerMappingFrame(0)], [0, 15, 0xcd]);
});

function grab(left = false): CoreState {
  const s = air(left);
  stepPlayerFrame(s, PAD_BUTTON_A);
  stepPlayerFrame(s, PAD_BUTTON_A, landscape(200, 32, left ? 82 : 118, left));
  assert.equal(s.playerDoubleJumpFlag(0), 4);
  assert.deepEqual([s.playerXVel(0), s.playerYVel(0), s.playerGroundVel(0)], [0, 0, 0]);
  return s;
}

test('KN-5: continuous wall, 3px gap and 4px ledge', () => {
  const s = grab();
  const wall = landscape(200, 32, 118);
  const y = s.playerYPos(0);
  const x = s.playerXPos(0);
  for (let i = 0; i < 3; i++) stepPlayerFrame(s, PAD_UP, wall);
  assert.equal(s.playerYPos(0), y - (3 << 16));
  assert.equal(s.playerXPos(0), x);
  stepPlayerFrame(s, PAD_UP, landscape(200, 32, 121));
  assert.equal(s.playerYPos(0), y - (3 << 16));
  assert.equal(s.playerDoubleJumpFlag(0), 4);
  stepPlayerFrame(s, PAD_UP, landscape(200, 32, 122));
  assert.equal(s.playerDoubleJumpFlag(0), 5);
  assert.equal(s.playerDoubleJumpProperty(0), 0);
});

test('KN-6: existing press holds grip; a fresh press launches outward on either wall even underwater', () => {
  for (const left of [false, true]) {
    for (const wet of [false, true]) {
      const s = grab(left);
      if (wet) { s.waterLevel = 50; }
      const wall = landscape(200, 32, left ? 82 : 118, left);
      stepPlayerFrame(s, PAD_BUTTON_A, wall);
      assert.equal(s.playerDoubleJumpFlag(0), 4);
      stepPlayerFrame(s, 0, wall);
      stepPlayerFrame(s, PAD_BUTTON_A, wall);
      assert.equal(s.playerXVel(0), left ? 1024 : -1024);
      assert.equal(s.playerYVel(0), -896);
      assert.equal(s.playerStatus(0) & (STATUS_IN_AIR | STATUS_ROLLING | STATUS_FACING_LEFT),
        STATUS_IN_AIR | STATUS_ROLLING | (left ? 0 : STATUS_FACING_LEFT));
      assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerAnim(0), s.playerJumping(0)], [0, 2, 1]);
    }
  }
});

test('KN-7: water compares the center and doubles positive exit speed only once', () => {
  const s = player();
  s.waterLevel = 100;
  s.setPlayerXVel(0, -513);
  s.setPlayerYVel(0, 257);
  sonicWater(s);
  assert.equal(s.playerStatus(0) & STATUS_UNDERWATER, 0);
  s.setPlayerYPos(0, 101 << 16);
  sonicWater(s);
  sonicWater(s);
  assert.deepEqual([s.playerXVel(0), s.playerYVel(0)], [-257, 64]);
  s.setPlayerYPos(0, 100 << 16);
  sonicWater(s);
  assert.equal(s.playerYVel(0), 128);
});

test('ledge records are signed, session-local and applied once per pose across restore', () => {
  const table = Uint8Array.of(71, 2, 253, 1, 72, 4, 255, 0, 73, 1, 1, 0, 74, 3, 0, 7);
  for (const left of [false, true]) {
    for (const reverse of [false, true]) {
      const s = grab(left);
      s.reverseGravityFlag = reverse ? 1 : 0;
      const wall = landscape(200, 32, left ? 78 : 122, left);
      const sign = left ? -1 : 1;
      const vertical = reverse ? -1 : 1;
      const x = s.playerXPos(0) >> 16;
      const y = s.playerYPos(0) >> 16;
      const copy = table.slice();
      setKnucklesClimbLedgeFrames(s, copy);
      copy.fill(0);
      stepPlayerFrame(s, PAD_UP, wall);
      assert.deepEqual([s.playerDoubleJumpProperty(0), s.playerMappingFrame(0)], [0, 71]);
      assert.equal(s.playerXPos(0) >> 16, x + (sign << 1));
      assert.equal(s.playerYPos(0) >> 16, y - vertical - (vertical << 1));
      const another = player();
      setKnucklesClimbLedgeFrames(another, table);
      another.restore(s.snapshot().slice());
      for (const pose of [71, 72, 73, 0x56]) {
        stepPlayerFrame(s, 0, wall);
        stepPlayerFrame(another, 0, wall);
        assert.equal(s.playerMappingFrame(0), pose);
        assert.deepEqual(another.snapshot(), s.snapshot());
      }
      assert.equal(s.playerXPos(0) >> 16, x + (sign << 3) + (sign << 1) - (left ? 1 : 0));
      assert.equal(s.playerYPos(0) >> 16, y - vertical - (vertical << 1));
      assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerAnim(0)], [0, 5]);
    }
  }
  const neutral = grab();
  assert.throws(() => setKnucklesClimbLedgeFrames(neutral, table.subarray(1)), RangeError);
  setKnucklesClimbLedgeFrames(neutral, table);
  setKnucklesClimbLedgeFrames(neutral, undefined);
  const y = neutral.playerYPos(0);
  for (let i = 0; i < 4; i++) stepPlayerFrame(neutral, PAD_UP, landscape(200, 32, 122));
  assert.deepEqual([neutral.playerDoubleJumpFlag(0), neutral.playerYPos(0)], [0, y]);
});

test('wall contact precedes release, floor precedes wall, and a rejected grip skips release braking', () => {
  const p = air();
  stepPlayerFrame(p, PAD_BUTTON_A);
  p.knucklesGripFlags = 128;
  stepPlayerFrame(p, 0, landscape(200, 32, 118));
  assert.deepEqual([p.playerDoubleJumpFlag(0), p.playerMappingFrame(0), p.playerXVel(0)], [2, 0xcb, 1028]);
  const q = air();
  stepPlayerFrame(q, PAD_BUTTON_A);
  stepPlayerFrame(q, 0, landscape(109, 32, 118));
  assert.equal(q.playerDoubleJumpFlag(0), 3);
  const r = air();
  stepPlayerFrame(r, PAD_BUTTON_A);
  stepPlayerFrame(r, 0, landscape(200, 32, 118));
  assert.equal(r.playerDoubleJumpFlag(0), 4);
  r.setPlayerXPos(0, r.playerXPos(0) + 65536);
  stepPlayerFrame(r, 0, landscape());
  assert.deepEqual([r.playerDoubleJumpFlag(0), r.playerMappingFrame(0)], [2, 0xcb]);
});

test('climb animation wraps downward after four steps and up overrides down', () => {
  const s = grab();
  const wall = landscape(200, 32, 118);
  const y = s.playerYPos(0);
  for (let i = 0; i < 4; i++) stepPlayerFrame(s, PAD_DOWN, wall);
  assert.equal(s.playerMappingFrame(0), 0xbc);
  for (let i = 0; i < 4; i++) stepPlayerFrame(s, PAD_UP | PAD_DOWN, wall);
  assert.deepEqual([s.playerMappingFrame(0), s.playerYPos(0)], [0xb7, y]);
  stepPlayerFrame(s, PAD_DOWN, landscape(200, 32, 123));
  assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerMappingFrame(0)], [2, 0xcb]);
});

test('glide speed thresholds, camera margin and short-jump input in both media', () => {
  const s = air();
  stepPlayerFrame(s, PAD_BUTTON_A);
  for (const [speed, heading, next] of [[1022, 32, 1030], [6143, 0, 6147], [6144, 0, 6144], [1500, 32, 1500]] as const) {
    s.setPlayerGroundVel(0, speed);
    s.setPlayerDoubleJumpProperty(0, heading);
    stepPlayerFrame(s, PAD_BUTTON_A);
    assert.equal(s.playerGroundVel(0), next);
  }
  s.cameraMinYPos = 100;
  s.setPlayerGroundVel(0, 1024);
  s.setPlayerDoubleJumpProperty(0, 0);
  stepPlayerFrame(s, PAD_BUTTON_A);
  assert.equal(s.playerXVel(0), 514);
  s.cameraMinYPos = -256;
  stepPlayerFrame(s, PAD_BUTTON_A);
  assert.equal(s.playerXVel(0), 522);
  for (const wet of [false, true]) {
    const p = air();
    p.waterLevel = wet ? 1 : 1000;
    sonicWater(p);
    const cap = wet ? -512 : -1024;
    p.setPlayerYVel(0, cap - 100);
    stepPlayerFrame(p, PAD_BUTTON_A);
    assert.equal(p.playerDoubleJumpFlag(0), 0);
    stepPlayerFrame(p, 0);
    assert.equal(p.playerYVel(0), cap + (wet ? 16 : 56));
    stepPlayerFrame(p, PAD_BUTTON_A);
    assert.equal(p.playerDoubleJumpFlag(0), 1);
  }
});

test('slide detaches at 14px; a released glide landing holds its pose for 15 frames', () => {
  const s = air();
  stepPlayerFrame(s, PAD_BUTTON_A);
  stepPlayerFrame(s, PAD_BUTTON_A, landscape(109));
  stepPlayerFrame(s, PAD_BUTTON_A, landscape(122));
  assert.equal(s.playerDoubleJumpFlag(0), 3);
  stepPlayerFrame(s, PAD_BUTTON_A, landscape(136));
  assert.equal(s.playerDoubleJumpFlag(0), 2);
  const floor = landscape((s.playerYPos(0) >> 16) + 18);
  stepPlayerFrame(s, 0, floor);
  assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerMappingFrame(0), s.playerMoveLock(0)], [0, 0x9c, 15]);
  const pos = s.playerYPos(0);
  for (let i = 0; i < 15; i++) {
    stepPlayerFrame(s, (i & 1) === 0 ? PAD_RIGHT | PAD_BUTTON_B : PAD_RIGHT, floor);
    assert.equal(s.playerYPos(0), pos);
    assert.equal(s.playerGroundVel(0), 0);
  }
  stepPlayerFrame(s, PAD_RIGHT, floor);
  assert.equal(s.playerGroundVel(0), 12);
});

test('external control cancels glide, restores standing radii and suppresses reentry', () => {
  const s = air();
  stepPlayerFrame(s, PAD_BUTTON_A);
  s.setPlayerObjectControl(0, 1);
  stepPlayerFrame(s, PAD_BUTTON_B);
  assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerXRadius(0), s.playerYRadius(0)], [0, 9, 19]);
});

test('no Super form and legacy-sized deterministic snapshots through a glide replay', () => {
  const s = air();
  s.ringCount = 100;
  const other = new CoreState();
  other.restore(s.snapshot().slice());
  for (let i = 0; i < 330; i++) {
    const pad = i < 128 ? PAD_BUTTON_A | PAD_LEFT : PAD_BUTTON_A;
    stepPlayerFrame(s, pad);
    stepPlayerFrame(other, pad);
    assert.deepEqual(s.snapshot(), other.snapshot());
    assert.equal(s.snapshot().length, 256);
  }
  assert.equal(s.superSonicKnuxFlag(0), 0);
  assert.equal(s.playerDoubleJumpFlag(0), 1);
});

test('the first water crossing scales post-movement velocities and shoe expiry restores dry speed', () => {
  const s = air();
  s.setPlayerYVel(0, 256);
  s.setPlayerXVel(0, -513);
  s.waterLevel = 100;
  stepPlayerFrame(s, 0);
  assert.deepEqual([s.playerXVel(0), s.playerYVel(0), s.maxSpeed, s.acceleration, s.deceleration],
    [-257, 78, 768, 6, 64]);
  s.setPlayerStatusSecondary(0, STATUS2_SPEED_SHOES);
  s.setPlayerSpeedShoesTimer(0, 1);
  applyMovementProfile(s, 0, 'shoes');
  assert.deepEqual([s.maxSpeed, s.acceleration, s.deceleration], [3072, 24, 128]);
  s.levelFrameCounter = 8;
  stepPlayerFrame(s, 0);
  assert.deepEqual([s.maxSpeed, s.acceleration, s.deceleration], [1536, 12, 128]);
});

test('level bounds predict the next X and apply the death plane in both gravity directions', () => {
  const s = air();
  s.cameraMaxXPos = 100;
  s.setPlayerXPos(0, (395 << 16) + 32768);
  s.setPlayerXVel(0, 512);
  stepPlayerFrame(s, 0);
  assert.equal(s.playerXPos(0), 396 << 16);
  assert.equal(s.playerXVel(0), 0);
  for (const reverse of [false, true]) {
    const p = air();
    p.cameraMinYPos = 50;
    p.cameraMaxYPos = 100;
    p.reverseGravityFlag = reverse ? 1 : 0;
    p.setPlayerYPos(0, (reverse ? 50 : 325) << 16);
    p.setPlayerYVel(0, 0);
    p.disableDeathPlane = 1;
    stepPlayerFrame(p, 0);
    assert.equal(p.playerRoutine(0), 2);
    p.disableDeathPlane = 0;
    stepPlayerFrame(p, 0);
    assert.equal(p.playerRoutine(0), 6);
  }
});

test('a platform supports a gliding Knuckles with a Bubble Shield without triggering a bounce', () => {
  const s = air();
  stepPlayerFrame(s, PAD_BUTTON_A);
  s.setPlayerStatusSecondary(0, STATUS2_BUBBLE_SHIELD);
  const objects = createStageObjectsState([{ id: 0, subtype: 0, x: 104, y: 119, hflip: false, vflip: false }]);
  assert.ok(resolveTopSolid(objects.entries[0]!, s, 0, 32, 10));
  assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerYVel(0), objects.entries[0]!.standing], [3, 0, true]);
  stepPlayerFrame(s, PAD_BUTTON_A, landscape());
  assert.equal(s.playerDoubleJumpFlag(0), 3);
});

test('inverted gravity lands a released glide on the ceiling and follows it during the landing lock', () => {
  const s = air();
  s.reverseGravityFlag = 1;
  stepPlayerFrame(s, PAD_BUTTON_A);
  stepPlayerFrame(s, 0);
  const terrain = landscape();
  terrain.findCeiling = (_x, y, _solid, out) => { out.dist = y - 82; out.angle = 0x80; };
  stepPlayerFrame(s, 0, terrain);
  assert.deepEqual([s.playerDoubleJumpFlag(0), s.playerMappingFrame(0), s.playerMoveLock(0)], [0, 0x9c, 15]);
  assert.equal(s.playerYPos(0) >> 16, 101);
  stepPlayerFrame(s, 0, terrain);
  assert.equal(s.playerYPos(0) >> 16, 101);
  assert.equal(s.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('braking and rolling preserve acquired overspeed, and diagonal down keeps Knuckles running', () => {
  const s = player();
  s.setPlayerGroundVel(0, 2000);
  stepPlayerFrame(s, PAD_RIGHT | PAD_DOWN);
  assert.equal(s.playerGroundVel(0), 2000);
  assert.equal(s.playerStatus(0) & STATUS_ROLLING, 0);
  stepPlayerFrame(s, PAD_LEFT);
  assert.equal(s.playerGroundVel(0), 1872);
  stepPlayerFrame(s, PAD_DOWN);
  assert.equal(s.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  stepPlayerFrame(s, PAD_LEFT);
  assert.equal(s.playerGroundVel(0), 1822);
});

test('a steep glide landing resumes ground motion; a failed pair of wall probes can catch the lip', () => {
  const s = air();
  stepPlayerFrame(s, PAD_BUTTON_A);
  const steep = landscape(109);
  steep.findFloor = (_x, y, _solid, out) => { out.dist = 109 - y; out.angle = 32; };
  stepPlayerFrame(s, 0, steep);
  assert.equal(s.playerDoubleJumpFlag(0), 0);
  assert.deepEqual([s.playerXVel(0), s.playerGroundVel(0), s.playerYVel(0)], [1028, 1028, 0]);
  for (const gap of [0, 11, 12]) {
    const p = air();
    stepPlayerFrame(p, PAD_BUTTON_A);
    const lip = landscape();
    lip.findWall = (_x, y, _solid, out) => { out.dist = y === 100 ? 0 : 5; out.angle = 0xc0; };
    lip.findFloor = (x, _y, _solid, out) => { out.dist = x === 119 ? gap : 32; out.angle = 0; };
    stepPlayerFrame(p, PAD_BUTTON_A, lip);
    assert.equal(p.playerDoubleJumpFlag(0), gap <= 11 ? 4 : 2);
  }
});
