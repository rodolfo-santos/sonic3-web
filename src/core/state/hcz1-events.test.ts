import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { sonicWater } from '../player/water-and-damage.ts';
import { CoreState } from './core-state.ts';
import {
  HCZ1_PHASE_ARENA,
  HCZ1_PHASE_X_LOCKED,
  HCZ1_PHASE_Y_LOCKED,
  HCZ1_RESIZE_ALTERED,
  HCZ1_RESIZE_DONE,
  HCZ1_RESIZE_INITIAL,
  HCZ1_TRANSITION_DONE,
  HCZ1_TUNNEL_EXIT_ANIM,
  activateHcz1,
  activateHcz2Transition,
  blowHcz1Fan,
  finishHcz1Results,
  restoreHcz1Checkpoint,
  saveHcz1Checkpoint,
  stepHcz1Transition,
  stepHcz1Tunnels,
  stepHcz1Water,
  updateHcz1CameraBounds,
  updateHcz1Resize,
} from './hcz1-events.ts';
import { HCZ1_STATE_SIZE, HCZ1_TUNNEL_AXIS_X, HCZ1_TUNNEL_AXIS_Y } from './hcz1-state.ts';
import { CHARACTER_TAILS, CTRL_RIGHT, CTRL_UP, STATUS_IN_AIR, STATUS_UNDERWATER } from './types.ts';

function entry(): CoreState {
  const core = new CoreState();
  core.setPlayerXPos(0, 640 << 16);
  core.setPlayerYPos(0, 32 << 16);
  activateHcz1(core);
  return core;
}

function digest(core: CoreState): string {
  return createHash('sha256').update(core.snapshot()).digest('hex');
}

test('direct entry exposes the spec camera, limits and initial water for every character', () => {
  const core = entry();
  assert.deepEqual([core.currentZone, core.currentAct, core.apparentAct], [1, 0, 0]);
  assert.deepEqual([core.cameraXPos, core.cameraYPos], [480, 0]);
  assert.deepEqual([core.cameraMinXPos, core.cameraMaxXPos, core.cameraMinYPos, core.cameraMaxYPos],
    [0, 0x6000, 0, 0x1000]);
  assert.deepEqual([core.waterLevel, core.hcz1.waterAverage, core.hcz1.waterTarget, core.hcz1.waterStep],
    [1280, 1280, 1280, 1]);
  assert.equal(core.waterActive, true);
  const again = core.snapshot().slice();
  activateHcz1(core);
  assert.deepEqual(core.snapshot(), again);
});

test('case 1: water bands at the 0x900 boundary program the palette line only on the boundary frame', () => {
  const core = entry();
  core.cameraYPos = 1200;
  const frames: number[][] = [];
  for (const x of [0x8ff, 0x900, 0x901]) {
    core.cameraXPos = x;
    stepHcz1Water(core);
    frames.push([core.waterLevel, core.hcz1.waterLineCounter]);
  }
  assert.deepEqual(frames, [[1280, 255], [1280, 80], [1664, 255]]);
});

test('case 2: crossing 0x3500 and back changes the three heights together and keeps 0x2a00 flat', () => {
  const core = entry();
  const heights: number[] = [];
  for (const x of [0x3500, 0x3501, 0x3500]) {
    core.cameraXPos = x;
    stepHcz1Water(core);
    assert.equal(core.hcz1.waterAverage, core.waterLevel);
    assert.equal(core.hcz1.waterTarget, core.waterLevel);
    heights.push(core.waterLevel);
  }
  assert.deepEqual(heights, [1664, 1696, 1664]);
  for (const x of [0x2a00, 0x2a01]) {
    core.cameraXPos = x;
    stepHcz1Water(core);
    assert.equal(core.waterLevel, 1664);
  }
});

test('water selection waits while the deformation is locked or the main player is dying', () => {
  const core = entry();
  core.cameraXPos = 0x1000;
  core.hcz1.deformationLocked = true;
  stepHcz1Water(core);
  assert.equal(core.waterLevel, 1280);
  core.hcz1.deformationLocked = false;
  core.setPlayerRoutine(0, 6);
  stepHcz1Water(core);
  assert.equal(core.waterLevel, 1280);
  core.setPlayerRoutine(0, 2);
  stepHcz1Water(core);
  assert.equal(core.waterLevel, 1664);
});

test('case 3: immersion starts one pixel below the surface and the screen submerges at camera Y equal to it', () => {
  const core = entry();
  core.cameraXPos = 0x1000;
  core.cameraYPos = 1500;
  stepHcz1Water(core);
  assert.deepEqual([core.waterLevel, core.hcz1.screenSubmerged, core.hcz1.waterLineCounter], [1664, 0, 164]);
  core.setPlayerYPos(0, 1664 << 16);
  sonicWater(core);
  assert.equal(core.playerStatus(0) & STATUS_UNDERWATER, 0);
  core.setPlayerYPos(0, 1665 << 16);
  sonicWater(core);
  assert.equal(core.playerStatus(0) & STATUS_UNDERWATER, STATUS_UNDERWATER);
  core.cameraYPos = 1664;
  stepHcz1Water(core);
  assert.deepEqual([core.hcz1.screenSubmerged, core.hcz1.waterLineCounter], [1, 0]);
  core.cameraYPos = 1664 - 222;
  stepHcz1Water(core);
  assert.equal(core.hcz1.waterLineCounter, 222);
  core.cameraYPos = 1664 - 223;
  stepHcz1Water(core);
  assert.equal(core.hcz1.waterLineCounter, 255);
});

test('case 4: a released tunnel captures on the left edge and releases on the right edge', () => {
  const core = entry();
  core.hcz1.setTunnelRegion(0, 100, 100, 200, 150, 0x100, -0x80, HCZ1_TUNNEL_AXIS_X);
  core.hcz1.tunnelRegionCount = 1;
  core.setPlayerAnim(0, 7);
  core.setPlayerDoubleJumpFlag(0, 1);
  core.setPlayerXPos(0, 100 << 16);
  core.setPlayerYPos(0, 120 << 16);
  stepHcz1Tunnels(core);
  assert.deepEqual([core.hcz1.tunnelFlag(0), core.playerXVel(0), core.playerYVel(0)], [1, 0x100, -0x80]);
  assert.equal(core.playerXPos(0), (100 << 16) + 0x10000);
  assert.equal(core.playerYPos(0), (120 << 16) - 0x8000);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
  assert.equal(core.playerDoubleJumpFlag(0), 0);
  core.setPlayerXPos(0, 200 << 16);
  core.setPlayerAnim(0, 7);
  stepHcz1Tunnels(core);
  assert.deepEqual([core.hcz1.tunnelFlag(0), core.playerAnim(0)], [0, HCZ1_TUNNEL_EXIT_ANIM]);
});

test('tunnel rules: block mask, hurt state, vertical bound, correction axis and Tails indicator', () => {
  const core = entry();
  core.hcz1.setTunnelRegion(0, 100, 100, 200, 150, 0x100, 0, HCZ1_TUNNEL_AXIS_X);
  core.hcz1.setTunnelRegion(1, 100, 100, 200, 150, 0, 0x100, HCZ1_TUNNEL_AXIS_Y);
  core.hcz1.tunnelRegionCount = 2;
  core.setPlayerXPos(0, 150 << 16);
  core.setPlayerYPos(0, 149 << 16);
  core.hcz1.tunnelBlockMask = 3;
  stepHcz1Tunnels(core);
  assert.deepEqual([core.hcz1.tunnelFlag(0), core.playerXVel(0)], [0, 0]);
  core.hcz1.tunnelBlockMask = 0;
  core.ctrl1Held = CTRL_RIGHT;
  stepHcz1Tunnels(core);
  assert.equal(core.playerXPos(0), (150 << 16) + 0x10000 + 0x10000, 'first region wins and the right key corrects X');
  core.setPlayerYPos(0, 150 << 16);
  core.setPlayerXPos(0, 150 << 16);
  stepHcz1Tunnels(core);
  assert.equal(core.hcz1.tunnelFlag(0), 0, 'the bottom edge is excluded');
  core.setPlayerYPos(0, 120 << 16);
  core.setPlayerRoutine(0, 4);
  core.hcz1.setTunnelFlag(0, 1);
  stepHcz1Tunnels(core);
  assert.equal(core.hcz1.tunnelFlag(0), 0);
  core.setPlayerRoutine(0, 2);
  core.setPlayerCharacterId(0, CHARACTER_TAILS);
  core.hcz1.tunnelBlockMask = 1;
  stepHcz1Tunnels(core);
  assert.deepEqual([core.hcz1.tunnelFlag(0), core.hcz1.tunnelFlag(1)], [0, 1]);
  const solo = entry();
  solo.hcz1.setTunnelRegion(0, 0, 0, 500, 500, 0, 0x100, HCZ1_TUNNEL_AXIS_Y);
  solo.hcz1.tunnelRegionCount = 1;
  solo.setPlayerXPos(0, 10 << 16);
  solo.setPlayerYPos(0, 10 << 16);
  solo.ctrl1Held = CTRL_UP;
  stepHcz1Tunnels(solo);
  assert.equal(solo.playerYPos(0), (10 << 16) + 0x10000 - 0x10000);
});

test('case 5: the fan strip includes -24 px and excludes +24 px', () => {
  const core = entry();
  core.setPlayerYVel(0, -0x300);
  core.setPlayerXPos(0, (1000 - 24) << 16);
  core.setPlayerYPos(0, 150 << 16);
  assert.equal(blowHcz1Fan(core, 0, 1000, 100, 200, -8), true);
  assert.deepEqual([core.playerYPos(0), core.playerYVel(0)], [142 << 16, 0]);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
  core.setPlayerYVel(0, -0x300);
  core.setPlayerXPos(0, (1000 + 24) << 16);
  core.setPlayerYPos(0, 150 << 16);
  assert.equal(blowHcz1Fan(core, 0, 1000, 100, 200, -8), false);
  assert.deepEqual([core.playerYPos(0), core.playerYVel(0)], [150 << 16, -0x300]);
  core.setPlayerXPos(0, 1000 << 16);
  core.setPlayerObjectControl(0, 1);
  assert.equal(blowHcz1Fan(core, 0, 1000, 100, 200, -8), false);
});

test('case 6: results consume the signal once, wait for the queue and shift everything together', () => {
  const core = entry();
  core.cameraXPos = 0x3680;
  core.cameraYPos = 0x400;
  core.cameraMinXPos = core.cameraMaxXPos = 0x3680;
  core.setPlayerXPos(0, ((0x3680 + 96) << 16) | 0x1234);
  core.setPlayerYPos(0, (0x440 << 16) | 0x5678);
  core.setPlayerXPos(1, ((0x3680 + 40) << 16) | 0xabcd);
  core.hcz1.eventsFg5 = 1;
  core.miniboss.bossFlag = 1;
  assert.equal(stepHcz1Transition(core, 1), false);
  assert.deepEqual([core.hcz1.eventsFg5, core.hcz1.artRequests, core.currentAct], [0, 1, 0]);
  assert.equal(stepHcz1Transition(core, 1), false);
  assert.equal(core.currentAct, 0);
  assert.equal(stepHcz1Transition(core, 0), true);
  assert.deepEqual([core.currentAct, core.apparentAct, core.cameraXPos, core.cameraMinXPos, core.cameraMaxXPos],
    [1, 0, 0x80, 0x80, 0x80]);
  assert.equal(core.playerXPos(0), ((0x80 + 96) << 16) | 0x1234);
  assert.equal(core.playerXPos(0) - (core.cameraXPos << 16) - 0x1234, 96 << 16);
  assert.deepEqual([core.playerYPos(0), core.cameraYPos], [(0x440 << 16) | 0x5678, 0x400]);
  assert.equal(core.playerXPos(1), ((0x80 + 40) << 16) | 0xabcd);
  assert.deepEqual([core.waterLevel, core.hcz1.waterAverage, core.hcz1.waterTarget, core.miniboss.bossFlag],
    [1696, 1696, 1696, 0]);
  assert.equal(core.hcz1.transitionState, HCZ1_TRANSITION_DONE);
  assert.equal(activateHcz2Transition(core), false);
  assert.equal(stepHcz1Transition(core, 0), false);
  saveHcz1Checkpoint(core);
  finishHcz1Results(core);
  finishHcz1Results(core);
  assert.deepEqual([core.apparentAct, core.hcz1.checkpointValid], [1, 0]);
});

test('the start palette passage arms, rearms and ends with the documented thresholds', () => {
  const core = entry();
  function at(x: number, y: number): number {
    core.cameraXPos = x;
    core.cameraYPos = y;
    updateHcz1Resize(core);
    return core.hcz1.resizeState;
  }
  assert.equal(at(0x35f, 0x3df), HCZ1_RESIZE_INITIAL);
  assert.equal(at(0x360, 0x3e0), HCZ1_RESIZE_INITIAL);
  assert.equal(at(0x35f, 0x3e0), HCZ1_RESIZE_ALTERED);
  assert.equal(at(0x35f, 0x3df), HCZ1_RESIZE_INITIAL);
  assert.equal(at(0x35f, 0x3e0), HCZ1_RESIZE_ALTERED);
  assert.equal(at(0x900, 0x4ff), HCZ1_RESIZE_ALTERED);
  assert.equal(at(0x8ff, 0x500), HCZ1_RESIZE_ALTERED);
  assert.equal(at(0x900, 0x500), HCZ1_RESIZE_DONE);
  assert.equal(at(0x100, 0x3e0), HCZ1_RESIZE_DONE);
});

test('arena limits follow the camera, lock axes independently and request the boss music once both lock', () => {
  const core = entry();
  function at(x: number, y: number): void {
    core.cameraXPos = x;
    core.cameraYPos = y;
    updateHcz1CameraBounds(core);
  }
  at(0x34ff, 0x300);
  at(0x3500, 0x2ff);
  at(0x3500, 0x401);
  at(0x3701, 0x300);
  assert.equal(core.hcz1.cameraPhase, 0);
  at(0x3700, 0x400);
  assert.deepEqual([core.hcz1.cameraPhase, core.cameraMinYPos], [HCZ1_PHASE_ARENA, 0x300]);
  at(0x3600, 0x400);
  assert.deepEqual([core.cameraMinXPos, core.cameraMaxXPos], [0x3600, 0x6000]);
  at(0x3680, 0x400);
  assert.deepEqual([core.cameraMinXPos, core.cameraMaxXPos], [0x3680, 0x3680]);
  assert.equal(core.hcz1.cameraPhase, HCZ1_PHASE_ARENA | HCZ1_PHASE_X_LOCKED);
  assert.equal(core.hcz1.bossMusicRequested, 0);
  at(0x3680, 0x637);
  assert.equal(core.hcz1.bossMusicRequested, 0);
  at(0x3680, 0x638);
  assert.deepEqual([core.cameraMinYPos, core.cameraMaxYPos, core.hcz1.bossMusicRequested], [0x638, 0x638, 1]);
  assert.equal(core.hcz1.cameraPhase, HCZ1_PHASE_ARENA | HCZ1_PHASE_X_LOCKED | HCZ1_PHASE_Y_LOCKED);
});

test('the checkpoint restores resize state, lower camera limit, average and submerged flag', () => {
  const core = entry();
  core.cameraXPos = 0x35f;
  core.cameraYPos = 0x3e0;
  updateHcz1Resize(core);
  core.cameraMaxYPos = 0x700;
  core.cameraXPos = 0x2000;
  core.cameraYPos = 2000;
  stepHcz1Water(core);
  saveHcz1Checkpoint(core);
  core.hcz1.resizeState = HCZ1_RESIZE_DONE;
  core.hcz1.waterAverage = 1;
  core.hcz1.screenSubmerged = 0;
  core.cameraMaxYPos = 0x1000;
  core.hcz1.cameraPhase = HCZ1_PHASE_ARENA;
  restoreHcz1Checkpoint(core);
  assert.deepEqual([core.hcz1.resizeState, core.cameraMaxYPos, core.hcz1.waterAverage, core.hcz1.screenSubmerged,
    core.hcz1.cameraPhase], [HCZ1_RESIZE_ALTERED, 0x700, 1664, 1, 0]);
});

test('the legacy 256 bytes stay untouched and the hcz1 block round-trips exactly after the aiz2 block', () => {
  const idle = new CoreState();
  assert.equal(idle.snapshot().length, 256);
  assert.equal(idle.snapshot().buffer.byteLength >= 256, true);
  const core = entry();
  core.hcz1.setTunnelRegion(14, -5, 6, 7, 8, -9, 10, HCZ1_TUNNEL_AXIS_Y);
  core.hcz1.tunnelRegionCount = 15;
  core.hcz1.setTunnelFlag(1, 1);
  core.hcz1.tunnelBlockMask = 2;
  core.hcz1.eventsFg5 = 1;
  core.hcz1.bossMusicRequested = 1;
  core.cameraXPos = 0x1234;
  const snap = core.snapshot().slice();
  assert.equal(snap.length, 256 + 8 + HCZ1_STATE_SIZE);
  assert.deepEqual(snap.subarray(0, 256), core.bytes);
  assert.deepEqual(snap.subarray(256, 264), new Uint8Array(8));
  assert.equal(snap[264], 1);
  const restored = new CoreState();
  restored.restore(snap);
  assert.deepEqual(restored.snapshot(), snap);
  assert.deepEqual(restored.bytes, core.bytes);
  assert.equal(restored.hcz1.findTunnelRegion(0, 7), 14);
  assert.equal(restored.hcz1.tunnelRegionYVel(14), 10);
  for (const mode of [2]) {
    core.miniboss.mode = mode;
    const encounter = core.snapshot().slice();
    assert.ok(encounter.length > snap.length);
    const fresh = new CoreState();
    fresh.restore(encounter);
    assert.deepEqual(fresh.snapshot(), encounter);
    assert.equal(fresh.miniboss.mode, mode);
    assert.equal(fresh.hcz1.eventsFg5, 1);
  }
  core.miniboss.mode = 0;
  const legacy = new CoreState().snapshot().slice();
  restored.restore(legacy);
  assert.equal(restored.snapshot().length, 256);
  assert.equal(restored.hcz1.version, 0);
});

test('snapshots with an unknown hcz1 version, a bad region count or a bad size are rejected untouched', () => {
  const core = entry();
  const snap = core.snapshot().slice();
  const other = new CoreState();
  other.levelFrameCounter = 77;
  const bad = snap.slice();
  bad[264] = 2;
  assert.throws(() => other.restore(bad), RangeError);
  const count = snap.slice();
  count[264 + 13] = 16;
  assert.throws(() => other.restore(count), RangeError);
  assert.throws(() => other.restore(snap.subarray(0, 301)), RangeError);
  assert.equal(other.levelFrameCounter, 77);
});

test('a scripted run is deterministic frame by frame and a restored copy follows the original', () => {
  function run(core: CoreState, hashes: string[]): void {
    for (let frame = 0; frame < 120; frame++) {
      const x = 0x8f0 + (frame << 6);
      core.cameraXPos = x;
      core.cameraYPos = 1200 + frame;
      core.setPlayerXPos(0, (x + 160) << 16);
      core.setPlayerYPos(0, (1200 + frame) << 16);
      core.ctrl1Held = frame & 1 ? CTRL_RIGHT : CTRL_UP;
      stepHcz1Water(core);
      updateHcz1Resize(core);
      updateHcz1CameraBounds(core);
      stepHcz1Tunnels(core);
      if (frame === 60) saveHcz1Checkpoint(core);
      hashes.push(digest(core));
    }
  }
  function build(): CoreState {
    const core = entry();
    core.hcz1.setTunnelRegion(0, 0x900, 1000, 0x2000, 1400, 0x80, 0x40, HCZ1_TUNNEL_AXIS_X);
    core.hcz1.tunnelRegionCount = 1;
    return core;
  }
  const first: string[] = [];
  const second: string[] = [];
  run(build(), first);
  run(build(), second);
  assert.deepEqual(first, second);
  assert.equal(new Set(first).size > 20, true);
  const live = build();
  const head: string[] = [];
  run(live, head);
  const copy = new CoreState();
  copy.restore(live.snapshot().slice());
  assert.equal(digest(copy), digest(live));
  const a: string[] = [];
  const b: string[] = [];
  run(live, a);
  run(copy, b);
  assert.deepEqual(a, b);
});
