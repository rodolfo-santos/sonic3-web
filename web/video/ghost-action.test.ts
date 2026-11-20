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
