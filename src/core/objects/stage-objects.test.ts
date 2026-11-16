import assert from 'node:assert/strict';
import { test } from 'node:test';
import { positionToPixel } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import {
  STATUS2_FIRE_SHIELD,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_ROLLING,
} from '../state/types.ts';
import {
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_FOREGROUND_PLANT,
  OBJECT_ID_MONITOR,
  OBJECT_ID_SPRING,
  createStageObjectsState,
  stepStageObjects,
} from './stage-objects.ts';

test('Obj_AIZForegroundPlant applies Mega Drive parallax shift to draw position', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 500);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_FOREGROUND_PLANT, subtype: 0x30, x: 500, y: 400, hflip: false, vflip: false },
  ]);

  // mode = 3 -> shift = 5 - 3 = 2 (divide by 4)
  // camX = 300 -> baseDx = 500 - 160 - 300 = 40 -> 40 >> 2 = 10 -> x = 510
  // camY = 200 -> baseDy = 400 - 112 - 200 = 88 -> 88 >> 2 = 22 -> y = 422
  stepStageObjects(objects, core, 300, 200, 1, 0);
  const plant = objects.entries[0]!;
  assert.equal(plant.x, 510);
  assert.equal(plant.y, 422);
});

test('Obj_Spring launches Sonic vertically (red -$1000 / yellow -$0A00) and horizontally', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 480);
  core.setPlayerYVel(0, 0x0200);

  const redSpring = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x00, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(redSpring, core, 840, 380, 1, 0);
  assert.equal(core.playerYVel(0), -0x1000);
  assert.equal(redSpring.springSfxCount, 1);
  assert.equal(redSpring.entries[0]!.animTimer, 10);

  // Horizontal spring facing left (hflip=true) pushes Sonic left at -$0A00 (yellow subtype 0x12)
  const coreHoriz = new CoreState();
  initPlayerState(coreHoriz, 0, 1990, 500);
  const horizSpring = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x12, x: 2000, y: 500, hflip: true, vflip: false },
  ]);
  stepStageObjects(horizSpring, coreHoriz, 1840, 380, 1, 0);
  assert.equal(coreHoriz.playerGroundVel(0), -0x0a00);
  assert.equal(coreHoriz.playerXVel(0), -0x0a00);
  assert.equal(coreHoriz.playerStatus(0) & STATUS_FACING_LEFT, STATUS_FACING_LEFT);
  assert.equal(horizSpring.springSfxCount, 1);
});

test('Obj_Monitor acts solid when walking, breaks when rolling and awards rings/shield', () => {
  // Walking stands on top
  const walkCore = new CoreState();
  initPlayerState(walkCore, 0, 1000, 470);
  walkCore.setPlayerYVel(0, 0x0100);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
    { id: OBJECT_ID_MONITOR, subtype: 5, x: 1100, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(objects, walkCore, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.broken, false);
  assert.equal(walkCore.playerStatus(0) & STATUS_ON_OBJECT, STATUS_ON_OBJECT);
  assert.equal(positionToPixel(walkCore.playerYPos(0)), 500 - 16 - 19);

  // Rolling breaks Rings monitor (+10 rings) and Fire Shield monitor
  const rollCore = new CoreState();
  initPlayerState(rollCore, 0, 1000, 500);
  rollCore.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  rollCore.setPlayerYVel(0, 0x0200);
  rollCore.setPlayerAnim(0, 2);

  stepStageObjects(objects, rollCore, 840, 380, 2, 0);
  assert.equal(objects.entries[0]!.broken, true);
  assert.equal(rollCore.ringCount, 10);
  assert.equal(objects.ringSfxCount, 1);
  assert.equal(objects.popSfxCount, 1);
  assert.equal(rollCore.playerYVel(0), -0x0200, 'airborne attack bounces upward');

  initPlayerState(rollCore, 0, 1100, 500);
  rollCore.setPlayerStatus(0, STATUS_ROLLING);
  rollCore.setPlayerAnim(0, 2);
  stepStageObjects(objects, rollCore, 940, 380, 3, 0);
  assert.equal(objects.entries[1]!.broken, true);
  assert.equal(rollCore.playerStatusSecondary(0) & STATUS2_FIRE_SHIELD, STATUS2_FIRE_SHIELD);
});

test('Badnik is destroyed with explosion when hit while rolling', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500);
  core.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  core.setPlayerYVel(0, 0x0300);
  core.setPlayerAnim(0, 2);

  const objects = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);

  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.active, false);
  assert.equal(objects.entries[0]!.broken, true);
  assert.equal(objects.entries[0]!.explosionTimer, 20);
  assert.equal(objects.popSfxCount, 1);
  assert.equal(core.playerYVel(0), -0x0300);
});
