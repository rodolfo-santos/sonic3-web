import assert from 'node:assert/strict';
import { test } from 'node:test';
import { positionToPixel } from '../fixed/index.ts';
import { initPlayerState, stepPlayerFrame } from '../player/modes.ts';
import { sonicJump } from '../player/jump.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CTRL_ACTION_BUTTONS,
  CTRL_RIGHT,
  PAD_LEFT,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
} from '../state/types.ts';
import {
  OBJECT_ID_MONITOR,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPRING,
  createStageObjectsState,
  stepStageObjects,
} from './stage-objects.ts';

// E1: STATUS_ON_OBJECT must never outlive the object that set it.

test('E1: sonicJump clears STATUS_ON_OBJECT', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 480);
  core.setPlayerStatus(0, STATUS_ON_OBJECT);
  core.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;
  assert.equal(sonicJump(core, 0), true);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, 0);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
});

test('E1: orphan STATUS_ON_OBJECT (no standing entry) is cleared at the end of stepStageObjects', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 7644, 1006);
  core.setPlayerStatus(0, STATUS_ON_OBJECT);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(objects, core, 7500, 900, 1, 0);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, 0);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
});

test('E1: a standing object outside the camera window keeps supporting Sonic', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 470);
  core.setPlayerYVel(0, 0x0100);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(objects.entries[0]!.standing, true);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, STATUS_ON_OBJECT);

  // Camera jumps far away (e.g. fast loop); the monitor spawn is now outside the window.
  stepStageObjects(objects, core, 3000, 380, 2, 0);
  assert.equal(objects.entries[0]!.standing, true);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, STATUS_ON_OBJECT);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('E1: horizontal spring clears STATUS_ON_OBJECT and standing', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1010, 500);
  core.setPlayerStatus(0, STATUS_ON_OBJECT);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x10, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  objects.entries[0]!.standing = true;
  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(core.playerXVel(0), 0x1000);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, 0);
  assert.equal(objects.entries[0]!.standing, false);
});

// E2: solid box side contact needs strict penetration and must not eat the subpixel.

function rockScene(playerPx: number, subpixel: number) {
  const core = new CoreState();
  initPlayerState(core, 0, playerPx, 1000);
  core.setPlayerXPos(0, ((playerPx << 16) | subpixel) >>> 0);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_ROCK, subtype: 0x30, x: 8320, y: 1000, hflip: false, vflip: false },
  ]);
  return { core, objects };
}

test('E2: touching the rock with zero overlap does not push or set PUSHING', () => {
  // halfW 16 + xRadius 9 = 25 -> px 8295 is exactly touching.
  const { core, objects } = rockScene(8320 - 25, 0x8000);
  core.setPlayerStatus(0, 0);
  const before = core.playerXPos(0);
  stepStageObjects(objects, core, 8200, 900, 1, 0);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, 0);
  assert.equal(core.playerXPos(0), before);
});

test('E2: real penetration pushes out keeping subpixel and sets PUSHING when moving toward', () => {
  const { core, objects } = rockScene(8320 - 24, 0x8000);
  core.setPlayerStatus(0, 0);
  core.setPlayerXVel(0, 0x0100);
  core.setPlayerGroundVel(0, 0x0100);
  core.ctrl1HeldLogical = CTRL_RIGHT;
  stepStageObjects(objects, core, 8200, 900, 1, 0);
  assert.equal(positionToPixel(core.playerXPos(0)), 8320 - 25);
  assert.equal(core.playerXPos(0) & 0xffff, 0x8000);
  assert.equal(core.playerXVel(0), 0);
  assert.equal(core.playerGroundVel(0), 0);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, STATUS_PUSHING);
});

test('E2: penetrating while moving away / no direction held does not set PUSHING', () => {
  const { core, objects } = rockScene(8320 - 24, 0);
  core.setPlayerStatus(0, 0);
  core.setPlayerXVel(0, -0x0100);
  core.setPlayerGroundVel(0, -0x0100);
  core.ctrl1HeldLogical = 0;
  stepStageObjects(objects, core, 8200, 900, 1, 0);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, 0);
});

test('monitor push requires its visible face, a frontal input and current contact', () => {
  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  const core = new CoreState();
  initPlayerState(core, 0, 971, 500);
  core.ctrl1HeldLogical = CTRL_RIGHT;
  core.setPlayerXVel(0, 0x100);
  stepStageObjects(objects, core, 840, 380, 1);
  assert.equal(positionToPixel(core.playerXPos(0)), 971);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, 0);

  core.setPlayerXPos(0, 976 << 16);
  stepStageObjects(objects, core, 840, 380, 2);
  assert.equal(positionToPixel(core.playerXPos(0)), 975);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, STATUS_PUSHING);

  stepPlayerFrame(core, PAD_LEFT);
  stepStageObjects(objects, core, 840, 380, 3);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, 0);

  core.setPlayerStatus(0, STATUS_FACING_LEFT);
  core.setPlayerXPos(0, 976 << 16);
  core.setPlayerXVel(0, 0x100);
  core.setPlayerGroundVel(0, 0x100);
  stepStageObjects(objects, core, 840, 380, 4);
  assert.equal(core.playerStatus(0) & STATUS_PUSHING, 0);
});

test('pressing into the right face of a monitor keeps the contact on every frame', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1025, 500);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  for (let frame = 0; frame < 8; frame++) {
    stepPlayerFrame(core, PAD_LEFT);
    stepStageObjects(objects, core, 840, 380, frame);
    assert.equal(core.playerStatus(0) & STATUS_PUSHING, STATUS_PUSHING);
    assert.equal(core.playerXPos(0), 1025 << 16);
  }
});
