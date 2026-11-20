import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelToPosition } from '../fixed/index.ts';
import { CoreState } from '../state/core-state.ts';
import { STATUS2_BUBBLE_SHIELD, STATUS2_SHIELD, STATUS_UNDERWATER } from '../state/types.ts';
import { initPlayerState, sonicWater, stepAirCountdown } from './modes.ts';

// docs/specs/player/shields-powerups.md section 2.4 and water-drowning.md: the bubble shield
// freezes the air counter (and the 60-frame sub-timer) while underwater.

function submergedWithShield(air: number): CoreState {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 1004);
  core.waterLevel = 1000;
  core.setPlayerStatus(0, STATUS_UNDERWATER);
  core.setPlayerAirLeft(0, air);
  core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  return core;
}

test('with the bubble shield the air never drops and nothing drowns', () => {
  const core = submergedWithShield(5);
  const subTimer = core.waterAirSubTimer;
  for (let f = 0; f < 3000; f += 1) {
    stepAirCountdown(core, 0);
  }
  assert.equal(core.playerAirLeft(0), 5);
  assert.equal(core.waterAirSubTimer, subTimer, 'the 60-frame sub-timer freezes too');
  assert.equal(core.playerRoutine(0) < 6, true, 'player is alive');
});

test('the countdown resumes where it stopped once the shield is lost', () => {
  const core = submergedWithShield(30);
  core.waterAirSubTimer = 10;
  for (let f = 0; f < 100; f += 1) {
    stepAirCountdown(core, 0);
  }
  core.setPlayerStatusSecondary(0, 0);
  for (let f = 0; f < 11; f += 1) {
    stepAirCountdown(core, 0);
  }
  assert.equal(core.playerAirLeft(0), 29, 'the sub-timer continued from 10, then one second passed');
});

test('entering water keeps the bubble shield', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 500, 1004);
  core.waterLevel = 1000;
  core.setPlayerYPos(0, pixelToPosition(1004));
  core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  sonicWater(core, 0);
  assert.equal(core.playerStatusSecondary(0) & STATUS2_BUBBLE_SHIELD, STATUS2_BUBBLE_SHIELD);
  assert.equal(core.playerAirLeft(0), 30);
});
