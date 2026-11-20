import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStageObjectsState, stepStageObjects } from '../../src/core/objects/stage-objects.ts';
import { initPlayerState } from '../../src/core/player/modes.ts';
import { CoreState } from '../../src/core/state/core-state.ts';

// QA uses synthetic placements. The reference vectors are derived from monkey-dude.md:43-65.
function setup(right: boolean) {
  const core = new CoreState();
  const objects = createStageObjectsState([
    { id: 0x8e, subtype: 0x20, x: 360, y: 300, hflip: right, vflip: false },
  ]);
  initPlayerState(core, 0, right ? 487 : 233, 210);
  let frame = 0;
  const step = () => stepStageObjects(objects, core, 200, 180, ++frame, 0);
  const body = objects.entries[0]!;
  return { core, objects, body, step };
}

// At multiples of 1/8 turn, the Q8 components are exactly 0, ±181 or ±256.
// Fixed-point displacement truncates towards negative infinity on right shift.
function octantStep(angle: number): number {
  const radians = angle * Math.PI / 128;
  return Math.round(Math.sin(radians) * 256) >> 5;
}

for (const right of [false, true]) {
  const facing = right ? 'right' : 'left';

  test(`Monkey Dude facing ${facing}: each link samples the shoulder history relative to its parent`, () => {
    const { body, step } = setup(right);
    const history: number[] = [];
    const covered = new Set<string>();
    for (let frame = 0; frame < 320; frame++) {
      step();
      const arm = body.monkeyArm;
      assert.ok(arm, 'shoulder, three links and hand must be observable');
      assert.equal(arm.x.length, 5);
      assert.equal(arm.y.length, 5);
      assert.equal(arm.x[0], body.x + (right ? -14 : 14));
      assert.equal(arm.y[0], body.y - (body.mappingFrame === 0 ? 2 : 4));
      history.push(arm.angle);
      for (let link = 1; link <= 4; link++) {
        const angle: number | undefined = history[frame - link * (arm.raised ? 2 : 4)];
        if (angle === undefined || (angle & 31) !== 0) continue;
        const signedAngle: number = right ? -angle : angle;
        const label = `frame ${frame}, link ${link}, facing ${facing}`;
        assert.equal(arm.x[link]! - arm.x[link - 1]!, octantStep(signedAngle), label);
        assert.equal(arm.y[link]! - arm.y[link - 1]!, octantStep(signedAngle + 64), label);
        covered.add(`${link}/${arm.raised ? 'raised' : 'normal'}`);
      }
    }
    assert.equal(covered.size, 8, 'all four links sampled at both delay settings');
  });

  test(`Monkey Dude facing ${facing}: one coconut leaves the hand and follows the discrete parabola`, () => {
    const { core, body, objects, step } = setup(right);
    step();
    assert.equal(objects.projectileCount, 0, 'a target in range must not bypass wind-up');
    let previousAngle = 0;
    for (let frame = 1; frame < 320 && objects.projectileCount === 0; frame++) {
      assert.ok(body.monkeyArm);
      previousAngle = body.monkeyArm.angle;
      assert.equal(body.monkeyArm.handFrame, 6, 'loaded hand');
      step();
    }
    assert.equal(objects.projectileCount, 1, 'one release within the observation window');
    const arm = body.monkeyArm;
    assert.ok(arm);
    assert.ok(arm.raised && previousAngle <= 0x7c && arm.angle > 0x7c, 'armed hand crosses the release angle');
    assert.equal(arm.handFrame, 4, 'empty hand on the release frame');
    const slot = objects.projectileActive.findIndex(active => active !== 0);
    assert.ok(slot >= 0);
    assert.equal(objects.projectileKind[slot], 2);
    const originX = arm.x[4]!;
    const originY = arm.y[4]!;
    core.setPlayerXPos(0, 950 * 65536);
    for (let n = 0; n <= 65; n++) {
      const label = `coconut ${facing}, flight frame ${n}`;
      assert.equal(objects.projectileActive[slot], 1, label);
      assert.equal(objects.missileThrowSfxCount, 1, label);
      assert.equal(objects.projectileCount, 1, label);
      assert.equal(objects.projectileXVel[slot], right ? 512 : -512, label);
      assert.equal(objects.projectileYVel[slot], -1024 + 32 * n, label);
      assert.equal(objects.projectileXPos[slot], (originX + (right ? 2 : -2) * n) * 65536, label);
      // Closed form, independent of the engine integrator. The apex spans frames 32 and 33.
      assert.equal(objects.projectileYPos[slot], (originY - 4 * n) * 65536 + n * (n - 1) * 4096, label);
      if (n < 65) step();
    }
  });
}
