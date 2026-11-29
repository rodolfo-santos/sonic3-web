import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OBJECT_ID_AUTO_SPIN,
  OBJECT_ID_AUTO_TUNNEL,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_BUBBLER,
  OBJECT_ID_CATERKILLER_JR,
  OBJECT_ID_COLLAPSING_PLATFORM,
  OBJECT_ID_CORK_FLOOR,
  OBJECT_ID_FALLING_LOG,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_HOLLOW_TREE,
  OBJECT_ID_MONITOR,
  OBJECT_ID_MONKEY_DUDE,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  OBJECT_ID_SPRING,
  OBJECT_ID_STARPOST,
  OBJECT_ID_TWISTED_RAMP,
  getStageObjectHandler,
} from './stage-objects.ts';

test('getStageObjectHandler resolves every registered interactive AIZ1 object ID', () => {
  const registeredIds = [
    OBJECT_ID_MONITOR,
    OBJECT_ID_HOLLOW_TREE,
    OBJECT_ID_COLLAPSING_PLATFORM,
    OBJECT_ID_ROCK,
    OBJECT_ID_RIDE_VINE,
    OBJECT_ID_SPRING,
    OBJECT_ID_SPIKES,
    OBJECT_ID_GIANT_RIDE_VINE,
    OBJECT_ID_TWISTED_RAMP,
    OBJECT_ID_AUTO_TUNNEL,
    OBJECT_ID_AUTO_SPIN,
    OBJECT_ID_CORK_FLOOR,
    OBJECT_ID_FALLING_LOG,
    OBJECT_ID_STARPOST,
    OBJECT_ID_FLOATING_PLATFORM,
    OBJECT_ID_BUBBLER,
    OBJECT_ID_BLOOMINATOR,
    OBJECT_ID_RHINOBOT,
    OBJECT_ID_MONKEY_DUDE,
    OBJECT_ID_CATERKILLER_JR,
  ];

  for (const id of registeredIds) {
    assert.equal(typeof getStageObjectHandler(id), 'function', `expected handler for object id 0x${id.toString(16)}`);
  }

  assert.equal(getStageObjectHandler(0xfe), undefined);
});
