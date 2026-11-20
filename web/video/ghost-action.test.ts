import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../../src/core/state/core-state.ts';
import { STATUS_IN_AIR, STATUS_PUSHING, STATUS_ROLLING, STATUS_UNDERWATER } from '../../src/core/state/types.ts';
import { ghostAction } from './ghost-action.ts';

test('Ghost follows the player motion, held vine, idle timer and damage state', () => {
  const core = new CoreState();
  const action = () => ghostAction(core, 0, 0);
  assert.equal(action(), 'idle');
  assert.equal(ghostAction(core, 0, 300), 'wait');
  core.setPlayerGroundVel(0, -0x300);
  assert.equal(action(), 'walk');
  core.setPlayerGroundVel(0, 0x650);
  assert.equal(action(), 'run');
  core.setPlayerStatus(0, STATUS_PUSHING);
  assert.equal(action(), 'push');
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  assert.equal(action(), 'spin');
  assert.equal(ghostAction(core, 0x90, 0), 'hang');
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  assert.equal(action(), 'swim');
  core.setPlayerRoutine(0, 4);
  assert.equal(action(), 'hurt');
  core.setPlayerRoutine(0, 6);
  assert.equal(action(), 'death');
});

test('Ghost stays upright from takeoff through the apex and descent of an unrolled jump or ledge drop', () => {
  const core = new CoreState();
  core.setPlayerRoutine(0, 2);
  core.setPlayerStatus(0, STATUS_IN_AIR);
  for (const yVel of [-0x200, 0, 0x200]) {
    core.setPlayerYVel(0, yVel);
    assert.equal(ghostAction(core, 0, 0), 'leap');
  }
});

test('Ghost uses the damage fall only while descending in hit recovery', () => {
  const core = new CoreState();
  core.setPlayerRoutine(0, 4);
  core.setPlayerStatus(0, STATUS_IN_AIR);
  core.setPlayerYVel(0, -0x200);
  assert.equal(ghostAction(core, 0, 0), 'hurt');
  core.setPlayerYVel(0, 0x200);
  assert.equal(ghostAction(core, 0, 0), 'fall');
  core.setPlayerRoutine(0, 2);
  assert.equal(ghostAction(core, 0, 0), 'leap');
});

test('Super Ghost transforms before hovering and uses the powered movement and damage poses', () => {
  const core = new CoreState();
  core.setSuperTransformFrames(0, 39);
  const action = () => ghostAction(core, 0, 400);
  assert.equal(action(), 'transform');
  core.setSuperSonicKnuxFlag(0, 1);
  assert.equal(action(), 'transform');
  core.setSuperTransformFrames(0, 0);
  assert.equal(action(), 'super');
  core.setPlayerGroundVel(0, -0x400);
  assert.equal(action(), 'super-walk');
  core.setPlayerGroundVel(0, 0x600);
  assert.equal(action(), 'super-run');
  core.setPlayerStatus(0, STATUS_PUSHING);
  assert.equal(action(), 'super-push');
  core.setPlayerStatus(0, STATUS_IN_AIR);
  assert.equal(action(), 'super-leap');
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  assert.equal(action(), 'super-spin');
  assert.equal(ghostAction(core, 0x90, 0), 'super-hang');
  assert.equal(ghostAction(core, 0x90, 0, true), 'super-zipline');
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  assert.equal(action(), 'super-swim');
  core.setPlayerRoutine(0, 4);
  core.setPlayerYVel(0, 0x200);
  assert.equal(action(), 'super-fall');
  core.setSuperSonicKnuxFlag(0, 0);
  assert.equal(action(), 'fall');
});
