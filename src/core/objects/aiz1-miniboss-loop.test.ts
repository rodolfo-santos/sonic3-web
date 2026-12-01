import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { moveCameraX } from '../player/camera.ts';
import { playerLevelBound } from '../player/terrain-collision.ts';
import { stepPlayerFrame } from '../player/modes.ts';
import { stepLevelClock } from '../player/water-and-damage.ts';
import { CoreState } from '../state/core-state.ts';
import { AIZ1_MINIBOSS_MODE_COMBAT, AIZ1_MINIBOSS_MODE_DONE } from '../state/types.ts';
import {
  COMBAT_ENTER_WAIT, COMBAT_LOCK_CAMERA_X, CUTSCENE_TRIGGER_CAMERA_X,
  createStageObjectsState, drainAiz1MinibossCues, hashAiz1MinibossState, stepStageObjects,
  type StageObjectPlacement,
} from './index.ts';

function scene(placements: readonly StageObjectPlacement[] = []) {
  const core = new CoreState();
  const objects = createStageObjectsState(placements);
  function step() {
    stepStageObjects(objects, core, core.cameraXPos, core.cameraYPos, core.levelFrameCounter);
  }
  return { core, step };
}

function digest(core: CoreState): string {
  return createHash('sha256').update(core.snapshot()).digest('hex');
}

test('a loaded Fire Breath placement starts the cutscene and the burnt forest can then start combat', () => {
  const x = CUTSCENE_TRIGGER_CAMERA_X + 180;
  const { core, step } = scene([{ id: 0x90, x, y: 600, subtype: 0, hflip: false, vflip: false }]);
  core.cameraXPos = CUTSCENE_TRIGGER_CAMERA_X;
  core.cameraMaxXPos = x;
  step();
  assert.equal(core.cameraMaxXPos, x);
  core.setPlayerXPos(0, (x + 400) << 16);
  playerLevelBound(core, 0);
  assert.equal(core.playerXPos(0) >> 16, CUTSCENE_TRIGGER_CAMERA_X + 296);
  moveCameraX(core);
  assert.equal(core.cameraXPos, CUTSCENE_TRIGGER_CAMERA_X);
  assert.equal(core.miniboss.xPos, x << 16);
  const cues = new Uint8Array(1);
  assert.equal(drainAiz1MinibossCues(core.miniboss, cues), 1);
  assert.equal(cues[0], 0xe1);
  for (let i = 0; i < 900; i++) step();
  assert.equal(core.miniboss.mode, AIZ1_MINIBOSS_MODE_DONE);
  assert.equal(core.cameraMaxXPos, x);
  moveCameraX(core);
  assert.ok(core.cameraXPos > CUTSCENE_TRIGGER_CAMERA_X);
  core.currentAct = 1;
  core.cameraXPos = COMBAT_LOCK_CAMERA_X;
  step();
  assert.equal(core.miniboss.mode, AIZ1_MINIBOSS_MODE_COMBAT);
  assert.equal(core.miniboss.hp, 6);
});

test('the last hit stops the HUD at 9:59:59 while defeat and the simulation clock advance', () => {
  const { core, step } = scene();
  core.currentAct = 1;
  core.cameraXPos = COMBAT_LOCK_CAMERA_X;
  step();
  step();
  for (let i = 0; i < COMBAT_ENTER_WAIT; i++) step();
  assert.equal(core.miniboss.bodyActive, 1);
  core.miniboss.hp = 1;
  core.setPlayerXPos(0, core.miniboss.xPos);
  core.setPlayerYPos(0, core.miniboss.yPos);
  core.setPlayerAnim(0, 2);
  core.timerMinute = 9;
  core.timerSecond = 59;
  core.timerFrame = 58;
  stepLevelClock(core, 0);
  step();
  assert.equal(core.miniboss.hudTimerStopped, 1);
  for (let i = 0; i < 64; i++) {
    stepPlayerFrame(core, 0);
    step();
  }
  assert.deepEqual([core.timerMinute, core.timerSecond, core.timerFrame], [9, 59, 59]);
  assert.equal(core.levelFrameCounter, 64);
  assert.equal(core.timeOverFlag, 0);
  assert.equal(core.miniboss.defeatControllerActive, 1);
});

test('a fresh core restores pending cues, custom geometry and every subsequent replay hash', () => {
  const a = scene();
  a.core.currentAct = 1;
  a.core.cameraXPos = COMBAT_LOCK_CAMERA_X;
  a.step();
  a.step();
  const boss = a.core.miniboss;
  boss.missileColumnX[0] = -123;
  boss.flameOffsetX[2] = -46;
  boss.missileState[0] = 1;
  boss.missileTimer[0] = 77;
  boss.missileYPos[0] = -123456;
  const checkpoint = a.core.snapshot().slice();
  const b = scene();
  b.core.restore(checkpoint);
  assert.deepEqual(b.core.miniboss, boss);
  const cues = new Uint8Array(2);
  assert.equal(drainAiz1MinibossCues(b.core.miniboss, cues), 1);
  assert.equal(cues[0], 0xe1);
  b.core.restore(checkpoint);
  for (let i = 0; i < 250; i++) {
    stepPlayerFrame(a.core, 0);
    a.step();
    stepPlayerFrame(b.core, 0);
    b.step();
    assert.equal(digest(b.core), digest(a.core), 'quadro ' + i);
  }
  const before = digest(b.core);
  const beforeBoss = hashAiz1MinibossState(b.core.miniboss);
  b.core.miniboss.flameOffsetX[1] = -7;
  assert.notEqual(hashAiz1MinibossState(b.core.miniboss), beforeBoss);
  assert.notEqual(digest(b.core), before);
  b.core.restore(checkpoint);
  assert.deepEqual(b.core.snapshot(), checkpoint);
});

test('frames without the encounter retain the legacy replay bytes and restore clears an active boss', () => {
  const { core, step } = scene();
  const legacy = new CoreState();
  for (let i = 0; i < 60; i++) {
    stepPlayerFrame(core, 0);
    step();
    stepPlayerFrame(legacy, 0);
    assert.equal(core.snapshot().byteLength, 256);
    assert.deepEqual(core.snapshot(), legacy.bytes);
  }
  core.miniboss.flameOffsetX[0] = -8;
  assert.deepEqual(core.snapshot(), legacy.bytes);
  const checkpoint = core.snapshot().slice();
  core.currentAct = 1;
  core.cameraXPos = COMBAT_LOCK_CAMERA_X;
  step();
  assert.ok(core.snapshot().length > checkpoint.length);
  core.restore(checkpoint);
  assert.deepEqual(core.miniboss, legacy.miniboss);
  assert.deepEqual(core.snapshot(), checkpoint);
});

test('a restored audio queue drains all ten cues in order across the ring boundary', () => {
  const { core, step } = scene();
  core.currentAct = 1;
  core.cameraXPos = COMBAT_LOCK_CAMERA_X;
  step();
  const boss = core.miniboss;
  const cues = [0xe1, 0x2e, 0x29, 0x4d, 0x4e, 0x4f, 0x51, 0x6e, 0xb4, 0xb8];
  boss.cueRead = 62;
  boss.cueWrite = 62 + cues.length;
  for (let i = 0; i < cues.length; i++) boss.cueBuffer[(62 + i) & 63] = cues[i]!;
  const restored = new CoreState();
  restored.restore(core.snapshot());
  const out = new Uint8Array(6);
  assert.equal(drainAiz1MinibossCues(restored.miniboss, out), 6);
  assert.deepEqual(Array.from(out), cues.slice(0, 6));
  assert.equal(drainAiz1MinibossCues(restored.miniboss, out), 4);
  assert.deepEqual(Array.from(out.subarray(0, 4)), cues.slice(6));
  assert.equal(drainAiz1MinibossCues(restored.miniboss, out), 0);
});
