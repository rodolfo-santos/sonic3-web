import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import {
  OBJECT_ID_MONITOR,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  createStageObjectsState,
  stepStageObjects,
  type StageObjectPlacement,
} from './stage-objects.ts';

const RHINO_HALF_W = 8;

function runRhino(solid: StageObjectPlacement, solidHalfW: number, hflip: boolean) {
  const core = new CoreState();
  initPlayerState(core, 0, 3000, 3000);
  const rhino: StageObjectPlacement = {
    id: OBJECT_ID_RHINOBOT,
    subtype: 0,
    x: 1000,
    y: 500,
    hflip,
    vflip: false,
  };
  const objects = createStageObjectsState([rhino, solid]);
  const sign = hflip ? 1 : -1;
  let closest = Number.POSITIVE_INFINITY;
  let turned = false;
  let reach = 0;
  for (let f = 1; f <= 200; f += 1) {
    stepStageObjects(objects, core, 840, 380, f, 0);
    const e = objects.entries[0]!;
    const gap = (hflip ? solid.x - e.x : e.x - solid.x) - solidHalfW - RHINO_HALF_W;
    closest = Math.min(closest, gap);
    if (e.dir === -sign) turned = true;
    reach = Math.max(reach, hflip ? e.x - 1000 : 1000 - e.x);
  }
  return { closest, turned, reach };
}

test('E3: Rhinobot turns around before walking into spikes', () => {
  const { closest, turned } = runRhino(
    { id: OBJECT_ID_SPIKES, subtype: 0, x: 1030, y: 500, hflip: false, vflip: false },
    16,
    true,
  );
  assert.ok(closest >= 0, `Rhinobot overlapped the spikes (gap ${closest})`);
  assert.equal(turned, true);
});

test('E3: Rhinobot turns around before a rock, walking left as well', () => {
  const { closest, turned } = runRhino(
    { id: OBJECT_ID_ROCK, subtype: 0x30, x: 970, y: 500, hflip: false, vflip: false },
    16,
    false,
  );
  assert.ok(closest >= 0, `Rhinobot overlapped the rock (gap ${closest})`);
  assert.equal(turned, true);
});

test('E3: Rhinobot ignores a solid object that is far above it', () => {
  const { reach } = runRhino(
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1020, y: 300, hflip: false, vflip: false },
    25,
    true,
  );
  assert.ok(reach > 30, `Rhinobot must walk past a solid that is not at its height (reach ${reach})`);
});
