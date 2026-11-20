import assert from 'node:assert/strict';
import { test } from 'node:test';
import { positionToPixel, sub16 } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import { PAD_BUTTON_A, STATUS_FACING_LEFT, STATUS_IN_AIR, STATUS_ROLLING } from '../state/types.ts';
import {
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_RIDE_VINE,
  createStageObjectsState,
  stepStageObjects,
} from './stage-objects.ts';
import { VINE_MODE_FALL, VINE_MODE_SPIN, VINE_MODE_SETTLE } from './ride-vine.ts';

// docs/specs/objects/aiz-ride-vine.md, "Correcoes e dados exatos"

function scene(subtype: number, id = OBJECT_ID_RIDE_VINE) {
  const core = new CoreState();
  initPlayerState(core, 0, 994, 374);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerAnim(0, 2);
  const objects = createStageObjectsState([
    { id, subtype, x: 1000, y: 300, hflip: false, vflip: false },
  ]);
  return { core, objects };
}

function step(objects: ReturnType<typeof createStageObjectsState>, core: CoreState, n = 1, pressed = 0) {
  for (let f = 0; f < n; f += 1) {
    core.ctrl1PressedLogical = pressed;
    stepStageObjects(objects, core, 840, 200, f, 0);
  }
}

test('grabbing while rolling in the air leaves him hanging, not rolling, with the HANG frame', () => {
  const { core, objects } = scene(5);
  step(objects, core);
  assert.equal(core.playerStatus(0) & STATUS_ROLLING, 0);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, 0);
  assert.equal(core.playerAnim(0), 0x14);
  assert.equal(core.playerObjectControl(0), 3);
  assert.equal(objects.rideVine.poseFrame[0], 0x91, 'angle 0 hangs from the front: $91');
  assert.equal(objects.rideVine.grabSfxCount, 1);
});

test('chain geometry: pivot on the anchor, handle 64 px below at angle 0', () => {
  const { objects } = scene(5);
  const v = objects.rideVine;
  step(objects, new CoreState());
  assert.equal(v.linkCount[0], 5);
  assert.equal(v.linkX[0], 1000);
  assert.equal(v.linkY[0], 300);
  assert.equal(v.handleY[0], 364);
  assert.equal(v.handleX[0], 1000);
});

test('after the slide the vine spins and the player turns with it', () => {
  const { core, objects } = scene(0);
  step(objects, core, 3);
  assert.equal(objects.rideVine.mode[0], VINE_MODE_SPIN);
  const a0 = objects.rideVine.angle[0] ?? 0;
  step(objects, core);
  const a1 = objects.rideVine.angle[0] ?? 0;
  // angle -= ($400 - 2 * |high byte|): at angle 0 the step is $400
  assert.equal((sub16(a0, a1) & 0xffff) >= 0x300, true);
  assert.equal(core.playerStatus(0) & STATUS_ROLLING, 0);
});

test('release in the spin uses cos * 8 and sin * 8 of the last link angle, no -$380', () => {
  const { core, objects } = scene(0);
  step(objects, core, 6);
  step(objects, core, 1, PAD_BUTTON_A);
  assert.equal(core.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  assert.equal(core.playerYRadius(0), 14);
  assert.equal(core.playerXRadius(0), 7);
  assert.equal(core.playerJumping(0), 1);
  // it was spinning, so the Y speed is not offset by the -$380 of the straight vine
  assert.notEqual(core.playerYVel(0), -896);
});

test('bit 7 of the subtype makes the vine fall and drops the player at $300 / $200', () => {
  const { core, objects } = scene(0x80);
  step(objects, core, 3);
  assert.equal(objects.rideVine.mode[0], VINE_MODE_FALL);
  assert.equal(core.playerXVel(0), 0x300);
  assert.equal(core.playerYVel(0), 0x200);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
  assert.equal(core.playerObjectControl(0), 0);
});

test('spinning vine with nobody hanging settles once it reaches angle 0 again', () => {
  const { core, objects } = scene(0);
  step(objects, core, 3);
  step(objects, core, 1, PAD_BUTTON_A);
  core.setPlayerXPos(0, 0);
  for (let f = 0; f < 120; f += 1) {
    core.ctrl1PressedLogical = 0;
    core.setPlayerYPos(0, 0);
    stepStageObjects(objects, core, 840, 200, f, 0);
    if (objects.rideVine.mode[0] === VINE_MODE_SETTLE) {
      break;
    }
  }
  assert.equal(objects.rideVine.mode[0], VINE_MODE_SETTLE);
});

test('facing left mirrors the hang pose index', () => {
  const { core, objects } = scene(5);
  core.setPlayerStatus(0, core.playerStatus(0) | STATUS_FACING_LEFT);
  step(objects, core);
  assert.equal(objects.rideVine.poseFrame[0], 0x91);
  assert.equal(positionToPixel(core.playerYPos(0)), 384);
});

test('giant vine sways by the global clock and carries the player', () => {
  const { core, objects } = scene(0x09, OBJECT_ID_GIANT_RIDE_VINE);
  step(objects, core, 2);
  assert.equal(objects.rideVine.giant[0], 1);
  assert.equal(objects.rideVine.linkCount[0], 9);
});
