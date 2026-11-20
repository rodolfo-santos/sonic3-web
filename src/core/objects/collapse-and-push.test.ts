import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelToPosition, positionToPixel } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import { CTRL_LEFT, CTRL_RIGHT, STATUS_FACING_LEFT, STATUS_IN_AIR, STATUS_ON_OBJECT, STATUS_PUSHING } from '../state/types.ts';
import { createStageObjectsState, resetStageObjectsState, stepStageObjects } from './stage-objects.ts';

test('armed soil splits once into delayed falling pieces and releases only its rider', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 504, 462);
  const objects = createStageObjectsState([{ id: 4, subtype: 0, x: 500, y: 500, hflip: false, vflip: false }],
    { delays: Uint8Array.of(48, 3, 22), heights: new Uint8Array(60).fill(19) });
  const entry = objects.entries[0]!;
  let frame = 0;
  const step = () => stepStageObjects(objects, core, 340, 390, ++frame);
  step();
  assert.equal(entry.standing, true);
  for (let i = 0; i < 29; i++) step();
  assert.equal(objects.collapseSfxCount, 0);
  step();
  assert.equal(objects.collapseSfxCount, 1);
  assert.equal(objects.popSfxCount, 0);
  const pieces = entry.collapse!;
  assert.deepEqual([...pieces.active], [1, 1, 1]);
  assert.ok(core.playerStatus(0) & STATUS_ON_OBJECT);
  for (let i = 0; i < 6; i++) step();
  assert.equal(pieces.yOffset[1], 0x15000, 'four falling updates after the delayed start');
  assert.equal(pieces.yOffset[2], 0);
  for (let i = 6; i < 48; i++) step();
  assert.ok(core.playerStatus(0) & STATUS_IN_AIR);
  assert.equal(core.playerStatus(0) & STATUS_ON_OBJECT, 0);
  for (let i = 0; i < 200; i++) step();
  assert.deepEqual([...pieces.active], [0, 0, 0]);
  assert.equal(objects.collapseSfxCount, 1);
  resetStageObjectsState(objects);
  assert.equal(entry.broken, false);
});

test('pushing a movable rock carries Sonic one pixel per frame from either side after overcoming resistance', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 535, 500);
  core.setPlayerStatus(0, STATUS_FACING_LEFT);
  const objects = createStageObjectsState([{ id: 5, subtype: 0x12, x: 500, y: 500, hflip: false, vflip: false }]);
  const rock = objects.entries[0]!;
  let frame = 0;
  const push = () => {
    core.ctrl1HeldLogical = CTRL_LEFT;
    core.setPlayerXVel(0, -0x0c);
    core.setPlayerStatus(0, STATUS_FACING_LEFT); // Normal player step renews contact each frame.
    stepStageObjects(objects, core, 340, 390, ++frame);
    assert.ok(core.playerStatus(0) & STATUS_PUSHING);
    assert.equal(positionToPixel(core.playerXPos(0)), rock.x + 35);
  };
  for (let f = 0; f < 16; f++) push();
  assert.equal(rock.x, 500);
  push();
  assert.equal(rock.x, 499);
  for (let i = 0; i < 10; i++) push();
  assert.equal(rock.x, 489);
  core.ctrl1HeldLogical = CTRL_RIGHT;
  core.setPlayerXPos(0, pixelToPosition(550));
  for (let i = 0; i < 25; i++) stepStageObjects(objects, core, 340, 390, ++frame);
  assert.equal(rock.x, 489);
  core.setPlayerXPos(0, pixelToPosition(rock.x - 35));
  for (let i = 0; i < 21; i++) {
    core.setPlayerStatus(0, 0);
    core.setPlayerXVel(0, 0x0c);
    stepStageObjects(objects, core, 340, 390, ++frame);
    assert.ok(core.playerStatus(0) & STATUS_PUSHING);
    assert.equal(rock.x, 489 + Math.max(0, i - 15));
    assert.equal(positionToPixel(core.playerXPos(0)), rock.x - 35);
  }
  core.setPlayerXPos(0, pixelToPosition(rock.x + 35));
  for (let i = 0; i < 200; i++) push();
  assert.equal(rock.x, 436);
  assert.equal(rock.xPos, pixelToPosition(436));
});

test('a rider who jumps during the countdown is free while the soil still splits', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 457);
  const objects = createStageObjectsState([{ id: 4, subtype: 0, x: 500, y: 500, hflip: true, vflip: false }]);
  stepStageObjects(objects, core, 340, 390, 0);
  stepStageObjects(objects, core, 340, 390, 1);
  core.setPlayerStatus(0, STATUS_IN_AIR);
  core.setPlayerYPos(0, pixelToPosition(405));
  core.setPlayerYVel(0, -0x400);
  for (let frame = 2; frame < 85; frame++) stepStageObjects(objects, core, 340, 390, frame);
  assert.equal(objects.collapseSfxCount, 1);
  assert.equal(objects.entries[0]!.collapse!.active.length, 24);
  assert.equal(core.playerYVel(0), -0x400);
  assert.equal(core.playerYPos(0), pixelToPosition(405));
});

test('only pushable subtypes follow the floor beneath the moving rock', () => {
  for (const subtype of [0x10, 0x12]) {
    const core = new CoreState();
    initPlayerState(core, 0, 535, 500);
    core.ctrl1HeldLogical = CTRL_LEFT;
    const objects = createStageObjectsState([{ id: 5, subtype, x: 500, y: 500, hflip: false, vflip: false }]);
    const probes: number[][] = [];
    const floor = { findFloor(x: number, y: number, path: number, out: { dist: number }) {
      probes.push([x, y, path]);
      out.dist = -1;
    } };
    for (let f = 0; f < 17; f++) {
      core.setPlayerXVel(0, -0x0c);
      core.setPlayerStatus(0, STATUS_FACING_LEFT);
      stepStageObjects(objects, core, 340, 390, f, 0, undefined, floor);
    }
    const rock = objects.entries[0]!;
    assert.deepEqual(probes, subtype === 0x12 ? [[499, 523, 12]] : []);
    assert.equal(rock.yPos, pixelToPosition(subtype === 0x12 ? 499 : 500));
  }
});
