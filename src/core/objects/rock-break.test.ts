import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  STATUS2_FIRE_SHIELD,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';
import { pixelToPosition, positionToPixel, shiftLeft32 } from '../fixed/index.ts';
import {
  OBJECT_ID_ROCK,
  createStageObjectsState,
  stepStageObjects,
} from './stage-objects.ts';

// docs/specs/objects/aiz-breakable-rock.md

const ROCK_X = 1000;
const ROCK_Y = 500;

function setup(subtype: number, playerX: number, playerY: number) {
  const core = new CoreState();
  initPlayerState(core, 0, playerX, playerY);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_ROCK, subtype, x: ROCK_X, y: ROCK_Y, hflip: false, vflip: false },
  ]);
  return { core, objects };
}

function roll(core: CoreState, xVel: number, left: boolean): void {
  core.setPlayerStatus(0, STATUS_ROLLING | (left ? STATUS_FACING_LEFT : 0));
  core.setPlayerXRadius(0, 7);
  core.setPlayerYRadius(0, 14);
  core.setPlayerAnim(0, 2);
  core.setPlayerXVel(0, xVel);
  core.setPlayerGroundVel(0, xVel);
}

function activeFragments(objects: ReturnType<typeof createStageObjectsState>): number {
  let n = 0;
  for (let i = 0; i < objects.rockFragmentActive.length; i += 1) {
    n += objects.rockFragmentActive[i] ?? 0;
  }
  return n;
}

test('lateral break: rolling fast against the rock breaks it into 8 fragments flying left', () => {
  const { core, objects } = setup(0x04, ROCK_X + 33, ROCK_Y + 20);
  roll(core, -0x500, true);
  stepStageObjects(objects, core, 840, 380, 1, 0);

  assert.equal(objects.entries[0]?.broken, true);
  assert.equal(activeFragments(objects), 8);
  assert.equal(objects.rockFragmentXVel[0], -0x300);
  assert.equal(objects.rockFragmentYVel[0], -0x300);
  assert.equal(objects.rockFragmentXVel[7], -0x200);
  assert.equal(objects.rockFragmentYVel[7], -0x100);
  assert.equal(objects.collapseSfxCount, 1);
  assert.equal(core.playerXVel(0), -0x500, 'Sonic keeps the speed he carried');
});

test('lateral break from the left flies right, with its own table', () => {
  const { core, objects } = setup(0x04, ROCK_X - 33, ROCK_Y + 20);
  roll(core, 0x500, false);
  stepStageObjects(objects, core, 840, 380, 1, 0);

  assert.equal(activeFragments(objects), 8);
  assert.equal(objects.rockFragmentXVel[0], 0x2c0);
  assert.equal(objects.rockFragmentYVel[0], -0x280);
  assert.equal(objects.rockFragmentXVel[1], 0x300);
});

test('lateral: too slow, or not rolling, or Knuckles walking', () => {
  const slow = setup(0x04, ROCK_X + 33, ROCK_Y + 20);
  roll(slow.core, -0x47f, true);
  stepStageObjects(slow.objects, slow.core, 840, 380, 1, 0);
  assert.equal(slow.objects.entries[0]?.broken, false);

  const walking = setup(0x04, ROCK_X + 33, ROCK_Y + 20);
  walking.core.setPlayerStatus(0, STATUS_FACING_LEFT);
  walking.core.setPlayerAnim(0, 0);
  walking.core.setPlayerXVel(0, -0x600);
  walking.core.setPlayerGroundVel(0, -0x600);
  stepStageObjects(walking.objects, walking.core, 840, 380, 1, 0);
  assert.equal(walking.objects.entries[0]?.broken, false);

  const knux = setup(0x04, ROCK_X + 33, ROCK_Y + 20);
  knux.core.setPlayerCharacterId(0, CHARACTER_KNUCKLES);
  knux.core.setPlayerStatus(0, STATUS_FACING_LEFT);
  knux.core.setPlayerAnim(0, 0);
  knux.core.setPlayerXVel(0, -0x200);
  knux.core.setPlayerGroundVel(0, -0x200);
  stepStageObjects(knux.objects, knux.core, 840, 380, 1, 0);
  assert.equal(knux.objects.entries[0]?.broken, true);
});

test('landing break ($13): landing rolling breaks it and bounces Sonic at -$300', () => {
  const { core, objects } = setup(0x13, ROCK_X, ROCK_Y - 23 - 14 + 2);
  roll(core, 0, false);
  core.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  core.setPlayerYVel(0, 0x200);
  stepStageObjects(objects, core, 840, 380, 1, 0);

  assert.equal(objects.entries[0]?.broken, true);
  assert.equal(activeFragments(objects), 5);
  assert.equal(core.playerYVel(0), -0x300);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
});

test('landing on foot ($13) leaves the rock whole as a platform', () => {
  const { core, objects } = setup(0x13, ROCK_X, ROCK_Y - 23 - 19 + 2);
  core.setPlayerStatus(0, STATUS_IN_AIR);
  core.setPlayerAnim(0, 1);
  core.setPlayerYVel(0, 0x200);
  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(objects.entries[0]?.broken, false);
});

test('fragments fall with gravity $18 applied after moving, and spin every 3 frames', () => {
  const { core, objects } = setup(0x23, ROCK_X, ROCK_Y - 15 - 14 + 2);
  roll(core, 0, false);
  core.setPlayerStatus(0, STATUS_ROLLING | STATUS_IN_AIR);
  core.setPlayerYVel(0, 0x200);
  stepStageObjects(objects, core, 840, 380, 1, 0);
  assert.equal(activeFragments(objects), 4);

  core.setPlayerXPos(0, pixelToPosition(3000));
  core.setPlayerYPos(0, pixelToPosition(3000));
  const y0 = objects.rockFragmentYPos[0] ?? 0;
  const vy0 = objects.rockFragmentYVel[0] ?? 0;
  const frame0 = objects.rockFragmentFrame[0] ?? 0;
  stepStageObjects(objects, core, 840, 380, 2, 0);
  assert.equal(objects.rockFragmentYVel[0], vy0 + 0x18);
  assert.equal(
    (objects.rockFragmentYPos[0] ?? 0) - y0,
    shiftLeft32(vy0, 8),
    'moved with the velocity before gravity',
  );
  stepStageObjects(objects, core, 840, 380, 3, 0);
  stepStageObjects(objects, core, 840, 380, 4, 0);
  assert.notEqual(objects.rockFragmentFrame[0], frame0, 'frame advanced after 3 frames');
});

test('fragments disappear once off screen', () => {
  const { core, objects } = setup(0x04, ROCK_X + 33, ROCK_Y + 20);
  roll(core, -0x500, true);
  stepStageObjects(objects, core, 840, 380, 1, 0);
  core.setPlayerXPos(0, pixelToPosition(3000));
  core.setPlayerYPos(0, pixelToPosition(3000));
  for (let f = 2; f < 200; f += 1) {
    stepStageObjects(objects, core, 840, 380, f, 0);
  }
  assert.equal(activeFragments(objects), 0);
});

test('a spin-jump landing breaks the small rock before the landing clears the attack flag', () => {
  const { core, objects } = setup(0x23, ROCK_X, ROCK_Y - 15 - 14 + 1);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLL_JUMP);
  core.setPlayerAnim(0, 0);
  core.setPlayerYRadius(0, 14);
  core.setPlayerYVel(0, 0x200);
  stepStageObjects(objects, core, 840, 380, 1);
  assert.equal(activeFragments(objects), 4);
  assert.equal(core.playerYVel(0), -0x300);
  assert.equal(objects.collapseSfxCount, 1);
  stepStageObjects(objects, core, 840, 380, 2);
  assert.equal(objects.collapseSfxCount, 1);
});

test('AIZ1 tall rock at (7424, 1193) breaks laterally at the roll speed threshold', () => {
  const rockX = 7424;
  const rockY = 1193;
  const core = new CoreState();
  initPlayerState(core, 0, rockX - 34, rockY);
  const objects = createStageObjectsState([
    { id: 0x05, subtype: 0x04, x: rockX, y: rockY, hflip: false, vflip: false },
  ]);
  roll(core, 0x480, false);
  core.setPlayerAnim(0, 0);
  stepStageObjects(objects, core, 7314, 1072, 1);
  assert.equal(activeFragments(objects), 8);
  assert.equal(positionToPixel(core.playerXPos(0)), rockX - 35 - 4);
  assert.equal(core.playerXVel(0), 0x480);
  assert.equal(core.playerGroundVel(0), 0x480);
  assert.equal(core.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  const fragments = Array.from({ length: 8 }, (_, i) => [
    positionToPixel(objects.rockFragmentXPos[i]!) - rockX,
    positionToPixel(objects.rockFragmentYPos[i]!) - rockY,
    objects.rockFragmentXVel[i], objects.rockFragmentYVel[i], objects.rockFragmentFrame[i],
  ]);
  assert.deepEqual(fragments, [
    [-8, -24, 0x2c0, -0x280, 3], [11, -28, 0x300, -0x300, 4],
    [-4, -12, 0x280, -0x200, 5], [12, -4, 0x2c0, -0x280, 6],
    [-12, 4, 0x240, -0x180, 3], [4, 12, 0x280, -0x180, 4],
    [-12, 28, 0x200, -0x100, 5], [12, 28, 0x240, -0x100, 6],
  ]);
  stepStageObjects(objects, core, 7314, 1072, 2);
  assert.equal(activeFragments(objects), 8);
  assert.equal(objects.collapseSfxCount, 1);
});

test('a fast airborne fire-shield spin can shatter the tall rock on its side', () => {
  const { core, objects } = setup(0x04, ROCK_X - 33, ROCK_Y);
  roll(core, 0x500, false);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLL_JUMP);
  core.setPlayerStatusSecondary(0, STATUS2_FIRE_SHIELD);
  stepStageObjects(objects, core, 840, 380, 1);
  assert.equal(activeFragments(objects), 8);
  assert.equal(core.playerXVel(0), 0x500);
});

test('a fast roll clipping the top corner of a lateral rock lands on it', () => {
  const { core, objects } = setup(0x04, ROCK_X - 29, ROCK_Y - 39 - 14 + 1);
  roll(core, 0x480, false);
  stepStageObjects(objects, core, 840, 380, 1);
  assert.equal(activeFragments(objects), 0);
  assert.equal(objects.entries[0]?.standing, true);
});

test('starting a roll on top of an intact landing rock is not a new impact', () => {
  const { core, objects } = setup(0x23, ROCK_X, ROCK_Y - 15 - 19 + 1);
  core.setPlayerYVel(0, 0x100);
  stepStageObjects(objects, core, 840, 380, 1);
  assert.equal(objects.entries[0]?.standing, true);
  core.setPlayerStatus(0, core.playerStatus(0) | STATUS_ROLLING);
  stepStageObjects(objects, core, 840, 380, 2);
  assert.equal(activeFragments(objects), 0);
});
