import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCosine, getSine, pixelToPosition, positionToPixel } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import { STATUS2_FIRE_SHIELD, STATUS_ROLLING } from '../state/types.ts';
import { createStageObjectsState, resetStageObjectsState, stepStageObjects } from './stage-objects.ts';

function scene(hflip = false, distance = 127) {
  const core = new CoreState();
  initPlayerState(core, 0, 1000 + (hflip ? distance : -distance), 400);
  const objects = createStageObjectsState([{ id: 0x8e, subtype: 0x20, x: 1000, y: 500, hflip, vflip: false }]);
  const body = objects.entries[0]!;
  let frame = 0;
  const step = () => stepStageObjects(objects, core, 840, 380, ++frame);
  return { objects, core, body, step };
}

test('the monkey winds up before firing, and only targets the closest player in front within 128 pixels', () => {
  for (const right of [false, true]) {
    for (const distance of [127, 128, -50, 32768]) {
      const { objects, step } = scene(right, distance);
      step();
      assert.equal(objects.projectileCount, 0);
      for (let i = 0; i < 300; i++) step();
      assert.equal(objects.missileThrowSfxCount > 0, distance === 127);
    }
  }
  const { core, objects, step } = scene(false, 127);
  initPlayerState(core, 1, 1050, 400);
  for (let i = 0; i < 240; i++) step();
  assert.equal(objects.missileThrowSfxCount, 0, 'closer player behind the body');
  core.setPlayerXPos(0, pixelToPosition(1200));
  core.setPlayerXPos(1, pixelToPosition(950));
  for (let i = 0; i < 200; i++) step();
  assert.ok(objects.missileThrowSfxCount > 0, 'Tails alone in reach');
});

test('a single frame in front during the initial swing wait starts the windup', () => {
  const { body, core, step } = scene(false, 200);
  for (let frame = 0; frame < 32; frame++) step();
  const arm = body.monkeyArm!;
  assert.equal(arm.routine, 2);
  core.setPlayerXPos(0, pixelToPosition(873));
  step();
  assert.equal(arm.routine, 4);
});

test('a wrapped separation of 32768 pixels cannot hit the body or a coconut', () => {
  const { core, objects, body, step } = scene();
  initPlayerState(core, 0, body.x - 32768, body.y);
  step();
  assert.equal(core.playerRoutine(0), 2);
  initPlayerState(core, 0, 873, 400);
  for (let i = 0; i < 240 && objects.projectileCount === 0; i++) step();
  assert.equal(objects.projectileCount, 1);
  const nextX = positionToPixel(objects.projectileXPos[0]!) - 2;
  const nextY = positionToPixel(objects.projectileYPos[0]!) - 4;
  initPlayerState(core, 0, nextX - 32768, nextY);
  step();
  assert.equal(core.playerRoutine(0), 2);
});

test('all five arm pieces follow the moving shoulder and delayed angles on each facing', () => {
  for (const right of [false, true]) {
    const { body, step } = scene(right);
    const arm = body.monkeyArm!;
    const angles: number[] = [];
    const states = new Set<number>();
    const ys = new Set<number>();
    for (let i = 0; i < 320; i++) {
      step();
      angles.push(arm.angle);
      states.add(arm.routine);
      ys.add(body.y);
      assert.equal(arm.x[0], body.x + (right ? -14 : 14));
      assert.equal(arm.y[0], body.y - (body.mappingFrame === 0 ? 2 : 4));
      for (let j = 1; j < 5; j++) {
        const delay = j << (arm.raised ? 1 : 2);
        const a = angles[i - delay] ?? 0;
        const facingAngle = right ? -a : a;
        assert.equal(arm.x[j], arm.x[j - 1]! + (getSine(facingAngle & 255) >> 5));
        assert.equal(arm.y[j], arm.y[j - 1]! + (getCosine(facingAngle & 255) >> 5));
      }
    }
    assert.deepEqual([...states].sort((a, b) => a - b), [0, 2, 4, 6, 8, 10]);
    assert.ok(ys.size > 1);
  }
});

test('the hand releases one coconut in place, with mirrored X, light gravity and no floor bounce', () => {
  for (const right of [false, true]) {
    const { core, objects, body, step } = scene(right);
    for (let i = 0; i < 240 && objects.projectileCount === 0; i++) step();
    const arm = body.monkeyArm!;
    assert.equal(arm.handFrame, 4);
    assert.equal(arm.routine, 8);
    assert.equal(arm.angle, 0x7e);
    assert.equal(objects.missileThrowSfxCount, 1);
    assert.equal(objects.projectileKind[0], 2);
    const x = arm.x[4]!;
    const y = arm.y[4]!;
    assert.equal(objects.projectileXPos[0], pixelToPosition(x));
    assert.equal(objects.projectileYPos[0], pixelToPosition(y));
    const vx = right ? 0x200 : -0x200;
    assert.equal(objects.projectileXVel[0], vx);
    assert.equal(objects.projectileYVel[0], -0x400);
    core.setPlayerXPos(0, pixelToPosition(1300));
    let expectedX = pixelToPosition(x);
    let expectedY = pixelToPosition(y);
    let vy = -0x400;
    for (let i = 1; i <= 64; i++) {
      step();
      expectedX += vx << 8;
      expectedY += vy << 8;
      vy += 0x20;
      assert.equal(objects.projectileYPos[0], expectedY);
      assert.equal(objects.projectileYVel[0], vy);
      assert.equal(objects.projectileXPos[0], expectedX);
    }
    assert.equal(objects.missileThrowSfxCount, 1);
    for (let i = 0; i < 200; i++) step();
    assert.equal(objects.projectileCount, 0);
    resetStageObjectsState(objects);
    assert.equal(arm.handFrame, 6);
    assert.equal(arm.routine, 0);
    assert.equal(objects.missileThrowSfxCount, 0);
  }
});

test('a coconut hurts a rolling player and a reflecting shield deflects it, on either player slot', () => {
  for (const slot of [0, 1]) {
    for (const shield of [false, true]) {
      const { core, objects, step } = scene();
      for (let i = 0; i < 240 && objects.projectileCount === 0; i++) step();
      for (let i = 0; i < 12; i++) step();
      const x = positionToPixel(objects.projectileXPos[0]!) - 2;
      const y = positionToPixel(objects.projectileYPos[0]!);
      initPlayerState(core, slot, x + 4, y);
      core.setPlayerStatus(slot, STATUS_ROLLING);
      if (shield) core.setPlayerStatusSecondary(slot, STATUS2_FIRE_SHIELD);
      step();
      if (shield) {
        assert.equal(objects.projectileHarmful[0], 0);
        assert.equal(core.playerRoutine(slot), 2);
      } else {
        assert.ok(core.playerRoutine(slot) >= 4);
      }
    }
  }
});
