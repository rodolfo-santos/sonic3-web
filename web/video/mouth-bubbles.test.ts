import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AirBubbleSprite } from './effects.ts';
import { canEmitMouthBubble, MouthBubbles } from './mouth-bubbles.ts';

test('breath bubbles leave the mouth in world space, rise to the surface and never refill air', () => {
  const bubbles = new MouthBubbles();
  const drawn: AirBubbleSprite[] = [];
  const draw = (cameraX = 0, cameraY = 0) => {
    drawn.length = 0;
    bubbles.appendVisible(drawn, cameraX, cameraY);
    return drawn[0];
  };
  for (let i = 0; i < 120; i++) bubbles.step(100, 140, false, 100, false);
  assert.equal(draw(), undefined);
  for (let i = 0; i < 120 && draw() === undefined; i++) bubbles.step(100, 140, false, 100, true);
  const first = draw();
  assert.ok(first && first.x > 100 && first.y > 100 && first.y < 150);
  assert.equal(first.breathable, false);
  const birthX = first.x;
  const birthY = first.y;
  for (let i = 0; i < 10; i++) bubbles.step(200, 90, true, 100, false);
  const rising = draw(20, 10);
  assert.ok(rising && Math.abs(rising.x + 20 - birthX) <= 8 && rising.y + 10 < birthY);
  for (let i = 0; i < 150; i++) bubbles.step(200, 90, true, 100, false);
  assert.equal(draw(), undefined);

  for (let i = 0; i < 120 && draw() === undefined; i++) bubbles.step(100, 140, true, 100, true);
  const left = draw();
  assert.ok(left && left.x < 100);
  bubbles.reset();
  assert.equal(draw(), undefined);
});

test('only a living, submerged Sonic without Hyper form or a bubble shield exhales', () => {
  assert.equal(canEmitMouthBubble(2, 0x40, 0, 0), true);
  assert.equal(canEmitMouthBubble(2, 0x40, 0, 1), true);
  assert.equal(canEmitMouthBubble(2, 0x40, 0, 0x80), false);
  assert.equal(canEmitMouthBubble(2, 0x40, 0x40, 0), false);
  assert.equal(canEmitMouthBubble(6, 0x40, 0, 0), false);
  assert.equal(canEmitMouthBubble(2, 0, 0, 0), false);
});

test('exhalations are 8 to 23 frames apart, rise one pixel per tick, wobble and pop at the surface', () => {
  for (const random of [0x20, 0x2f]) {
    const mouth = new MouthBubbles(() => random);
    const visible: AirBubbleSprite[] = [];
    const step = (enabled: boolean) => {
      visible.length = 0;
      mouth.step(120, 138, false, 100, enabled);
      mouth.appendVisible(visible, 0, 0);
    };
    step(true);
    assert.deepEqual([visible[0]?.x, visible[0]?.y], [126, 138]);
    const interval = random === 0x20 ? 8 : 23;
    for (let i = 1; i < interval; i++) {
      step(true);
      assert.equal(visible.length, 1);
      assert.equal(visible[0]?.y, 138 - i);
    }
    step(true);
    assert.equal(visible.length, 2);
    assert.notEqual(visible[0]?.x, 126);
    for (let i = interval; i < 38; i++) step(false);
    assert.equal(visible[0]?.mappingFrame, 0x0d);
    assert.equal(visible[0]?.y, 100);
    step(false);
    assert.equal(visible.length, 1);
  }
});
