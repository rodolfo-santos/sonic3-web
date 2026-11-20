import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import { STATUS_IN_AIR } from '../state/types.ts';
import {
  OBJECT_ID_ROCK,
  OBJECT_ID_SPRING,
  createStageObjectsState,
  stepStageObjects,
} from './stage-objects.ts';

// AIZ1 object list, pair A: rock (id 5, subtype $21) at (6528,1060), up spring (id 7, subtype 3) at
// (6528,1081). docs/specs/objects/aiz1-objects.md 3.2: the up spring fires on top contact only.

function pair(playerX: number, playerY: number) {
  const core = new CoreState();
  initPlayerState(core, 0, playerX, playerY);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_ROCK, subtype: 0x21, x: 6528, y: 1060, hflip: false, vflip: false },
    { id: OBJECT_ID_SPRING, subtype: 0x03, x: 6528, y: 1081, hflip: false, vflip: false },
  ]);
  return { core, objects };
}

test('standing on the floor beside the rock does not fire the spring hidden under it', () => {
  // Feet on the floor (y 1089), pressed against the right face of the rock.
  const { core, objects } = pair(6528 + 33, 1070);
  core.setPlayerXVel(0, -0x300);
  core.setPlayerGroundVel(0, -0x300);
  stepStageObjects(objects, core, 6300, 900, 1, 0);
  assert.equal(objects.springSfxCount, 0);
  assert.equal(core.playerYVel(0), 0);
});

test('falling onto the top of an up spring still fires it', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 6528, 1073 - 19 - 2);
  core.setPlayerStatus(0, STATUS_IN_AIR);
  core.setPlayerYVel(0, 0x300);
  const objects = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x03, x: 6528, y: 1081, hflip: false, vflip: false },
  ]);
  stepStageObjects(objects, core, 6300, 900, 1, 0);
  assert.equal(objects.springSfxCount, 1);
  assert.equal(core.playerYVel(0), -0x0a00);
});
