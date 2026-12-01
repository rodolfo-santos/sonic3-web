import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initPlayerState, respawnPlayerAtCheckpoint, stepPlayerFrame, updateCamera } from '../player/modes.ts';
import { createHash } from 'node:crypto';
import { createStageObjectsState, OBJECT_ID_STARPOST, stepStageObjects } from '../objects/stage-objects.ts';
import { sonicWater } from '../player/water-and-damage.ts';
import { activateAiz2, finishAiz2Results, stepAiz2Water } from './aiz2-events.ts';
import { CHARACTER_KNUCKLES, CHARACTER_TAILS, STATUS_UNDERWATER } from './types.ts';
import { CoreState } from './core-state.ts';

test('camera tracking in AIZ2 preserves its own vertical bounds', () => {
  const core = new CoreState();
  core.currentAct = 1;
  core.cameraMaxXPos = 17984;
  core.cameraMaxYPos = 1424;
  updateCamera(core);
  assert.equal(core.cameraMaxYPos, 1424);
});

test('primary checkpoint respawn clears the entire active Fire Breath encounter', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 5040, 912);
  core.miniboss.mode = 2;
  core.miniboss.bossFlag = 1;
  core.miniboss.hudTimerStopped = 1;
  core.miniboss.resultsRequested = 1;
  core.miniboss.missileHarmful[2] = 1;
  core.miniboss.cueBuffer[0] = 99;
  assert.ok(core.snapshot().length > 256);
  respawnPlayerAtCheckpoint(core);
  assert.deepEqual(core.miniboss, new CoreState().miniboss);
  assert.equal(core.snapshot().length, 256);
  assert.equal(core.snapshot().buffer.byteLength, 256);
  assert.equal(core.playerXPos(0), 5040 << 16);
  stepPlayerFrame(core, 0);
  assert.equal(core.timerFrame, 1);
});

test('direct entry preserves the selected spawn and exposes the base camera and water bounds', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 6304, 1242, undefined, CHARACTER_TAILS);
  activateAiz2(core, 'direct');
  assert.deepEqual([core.currentAct, core.apparentAct, core.waterActive, core.waterLevel], [1, 1, true, 1320]);
  assert.deepEqual([core.effectiveCameraMinXPos, core.effectiveCameraMaxXPos, core.cameraMinYPos, core.cameraMaxYPos],
    [0, 17984, 0, 1424]);
  assert.equal(core.playerYPos(0), 1246 << 16);
  assert.deepEqual([core.cameraXPos, core.cameraYPos], [6144, 1150]);
});

test('the fire translates both slots once and results only change the displayed act', () => {
  const core = new CoreState();
  core.cameraXPos = 12100;
  core.cameraYPos = 800;
  core.setPlayerXPos(0, (12300 << 16) | 0x1234);
  core.setPlayerYPos(0, (930 << 16) | 0x5678);
  core.setPlayerXPos(1, (12200 << 16) | 0xabcd);
  core.setPlayerYPos(1, (980 << 16) | 0xcdef);
  core.miniboss.eventsFg5 = 1;
  core.miniboss.bossFlag = 1;
  activateAiz2(core, 'fire');
  activateAiz2(core, 'fire');
  assert.deepEqual([core.currentAct, core.apparentAct, core.cameraXPos, core.cameraYPos], [1, 0, 68, 672]);
  assert.deepEqual([core.playerXPos(0), core.playerYPos(0), core.playerXPos(1), core.playerYPos(1)],
    [(268 << 16) | 0x1234, (802 << 16) | 0x5678, (168 << 16) | 0xabcd, (852 << 16) | 0xcdef]);
  assert.equal(core.miniboss.eventsFg5, 0);
  core.miniboss.resultsRequested = 1;
  core.miniboss.hudTimerStopped = 1;
  finishAiz2Results(core);
  assert.deepEqual([core.apparentAct, core.savedXPos, core.miniboss.hudTimerStopped], [1, 268, 0]);
  assert.equal(core.miniboss.resultsRequested, 0);
  assert.equal(core.playerYPos(0), (802 << 16) | 0x5678);
});

test('drain and return thresholds include the switch latch and odd-step oscillation', () => {
  const core = new CoreState();
  activateAiz2(core, 'direct');
  function tick(x: number) {
    core.cameraXPos = x;
    stepAiz2Water(core);
    return core.waterLevel;
  }
  assert.equal(tick(0x284f), 1320);
  assert.equal(tick(0x2850), 1321);
  for (let i = 0; i < 239; i++) tick(0x2850);
  assert.equal(tick(0x2440), 1560);
  assert.equal(tick(0x243f), 1558);
  assert.equal(tick(0x2440), 1560);
  core.waterLevel = 1321;
  assert.equal(tick(0x243f), 1319);
  assert.equal(tick(0x243f), 1321);
  core.setPlayerRoutine(0, 6);
  assert.equal(tick(0x243f), 1321);
  core.setPlayerRoutine(0, 2);
  core.aiz2.deformationLocked = true;
  assert.equal(tick(0x243f), 1321);
});

test('Knuckles stays dry on direct entry and starts with water in the burnt forest', () => {
  const core = new CoreState();
  core.setPlayerCharacterId(0, CHARACTER_KNUCKLES);
  activateAiz2(core, 'direct');
  core.setPlayerYPos(0, 4097 << 16);
  sonicWater(core);
  assert.equal(core.playerStatus(0) & STATUS_UNDERWATER, 0);
  assert.deepEqual([core.waterActive, core.waterLevel], [false, 4096]);
  core.reset();
  core.setPlayerCharacterId(0, CHARACTER_KNUCKLES);
  activateAiz2(core, 'fire');
  assert.deepEqual([core.waterActive, core.waterLevel], [true, 1320]);
});

test('restoring the latched switch reproduces every frame hash with and without a boss', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 0x2900, 1400);
  activateAiz2(core, 'direct');
  core.cameraXPos = 0x2850;
  stepPlayerFrame(core, 0);
  assert.equal(core.waterLevel, 1321);
  const legacy = new CoreState().snapshot().slice();
  for (const mode of [0, 2]) {
    core.miniboss.mode = mode;
    const restored = new CoreState();
    restored.restore(core.snapshot().slice());
    for (let i = 0; i < 8; i++) {
      const x = i < 4 ? 0x243f : 0x2440;
      core.cameraXPos = restored.cameraXPos = x;
      stepPlayerFrame(core, 0);
      stepPlayerFrame(restored, 0);
      assert.equal(digest(restored), digest(core));
    }
    restored.restore(legacy);
    assert.equal(restored.snapshot().length, 256);
    assert.deepEqual(restored.snapshot(), legacy);
  }
});

test('camera milestones persist on backtracking and the airship corridor turns off water', () => {
  const core = new CoreState();
  activateAiz2(core, 'direct');
  function move(x: number) {
    core.cameraXPos = x;
    core.setPlayerXPos(0, (x + 152) << 16);
    updateCamera(core);
  }
  move(0xf50);
  assert.equal(core.effectiveCameraMinXPos, 0xf50);
  move(0x14ff);
  assert.equal(core.cameraMaxYPos, 1424);
  move(0x1500);
  move(0x14ff);
  assert.equal(core.cameraMaxYPos, 0x630);
  move(0x3f00);
  assert.deepEqual([core.cameraMinYPos, core.cameraMaxYPos], [0x15a, 0x630]);
  move(0x4000);
  assert.equal(core.cameraMaxYPos, 0x15a);
  move(0x415f);
  assert.equal(core.waterActive, true);
  move(0x4160);
  assert.equal(core.waterActive, false);
});

test('a starpost restores the saved water surface and camera after the ship disabled water', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 0x2900, 1400);
  activateAiz2(core, 'direct');
  core.cameraXPos = 0x2850;
  stepAiz2Water(core);
  const objects = createStageObjectsState([{ id: OBJECT_ID_STARPOST, x: 0x2900, y: 1400,
    subtype: 0, hflip: false, vflip: false }]);
  stepStageObjects(objects, core, 0x2850, 1300, 0);
  core.cameraXPos = 0x4160;
  core.setPlayerXPos(0, 0x41f8 << 16);
  updateCamera(core);
  assert.equal(core.waterActive, false);
  respawnPlayerAtCheckpoint(core);
  assert.deepEqual([core.waterActive, core.waterLevel, core.cameraXPos, core.cameraMaxYPos],
    [true, 1321, 0x2860, 0x630]);
});

test('a second player update never advances the water a second time', () => {
  const core = new CoreState();
  activateAiz2(core, 'direct');
  core.cameraXPos = 0x2850;
  stepPlayerFrame(core, 0, undefined, 1);
  assert.equal(core.waterLevel, 1320);
});

test('burnt forest arms Fire Breath for the apparent first act and skips it on direct entry', () => {
  for (const entry of ['fire', 'direct'] as const) {
    const core = new CoreState();
    const objects = createStageObjectsState([]);
    activateAiz2(core, entry);
    core.cameraXPos = 0xf50;
    core.setPlayerXPos(0, 0xfe8 << 16);
    updateCamera(core);
    stepStageObjects(objects, core, core.cameraXPos, core.cameraYPos, 0);
    assert.equal(core.miniboss.combatSpawned, entry === 'fire' ? 1 : 0);
    assert.equal(core.cameraMaxYPos, entry === 'fire' ? 0x2b8 : 1424);
  }
});

test('Knuckles keeps approaching the arena water target on the lower route', () => {
  const core = new CoreState();
  core.setPlayerCharacterId(0, CHARACTER_KNUCKLES);
  activateAiz2(core, 'fire');
  core.cameraXPos = 0x1040;
  core.setPlayerXPos(0, 0x10d8 << 16);
  updateCamera(core);
  assert.equal(core.cameraMaxYPos, 0x450);
  core.cameraXPos = 0x2850;
  core.setPlayerXPos(0, 0x28e8 << 16);
  updateCamera(core);
  stepAiz2Water(core);
  assert.equal(core.cameraMaxYPos, 0x820);
  assert.equal(core.aiz2.waterTarget, 0xf80);
  assert.equal(core.waterLevel, 1321);
});

function digest(core: CoreState): string {
  return createHash('sha256').update(core.snapshot()).digest('hex');
}
