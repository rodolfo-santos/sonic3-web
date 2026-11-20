import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monitorIconFrame, monitorIconRise, springVisual } from './object-visuals.ts';

test('monitorIconFrame: subtype < 5 uses subtype + 1, subtype >= 5 uses subtype + 2 (frame 6 is the old shield)', () => {
  assert.equal(monitorIconFrame(0), 1);
  assert.equal(monitorIconFrame(4), 5);
  assert.equal(monitorIconFrame(5), 7);
  assert.equal(monitorIconFrame(8), 10);
});

test('monitorIconFrame never leaves the icon range 1..10 and never returns frame 6 or 11', () => {
  for (let s = 0; s < 64; s++) {
    const f = monitorIconFrame(s);
    assert.ok(f >= 1 && f <= 10, `subtype ${s} -> ${f}`);
    if (s >= 5) assert.notEqual(f, 6);
  }
});

test('monitorIconRise follows v=-$300, +$18 per frame: 3 px in the first frame, 49 px after 32 frames, then stays', () => {
  assert.equal(monitorIconRise(0), 0);
  assert.equal(monitorIconRise(1), 3);
  assert.equal(monitorIconRise(32), 49);
  assert.equal(monitorIconRise(33), 49);
  assert.equal(monitorIconRise(500), 49);
  let prev = -1;
  for (let t = 0; t <= 40; t++) {
    const r = monitorIconRise(t);
    assert.ok(r >= prev, `rise decreased at ${t}`);
    prev = r;
  }
});

test('springVisual: up spring keeps entry flip, frames 0/1/2', () => {
  assert.deepEqual(springVisual(0x00, 0, false), { kind: 'vertical', frameIdx: 0, vFlip: false });
  assert.deepEqual(springVisual(0x00, 5, false), { kind: 'vertical', frameIdx: 2, vFlip: false });
  assert.deepEqual(springVisual(0x00, 9, true), { kind: 'vertical', frameIdx: 1, vFlip: true });
});

test('springVisual: down spring rest frame 6 and diagonal-down frame 10 are already flipped in the art', () => {
  assert.deepEqual(springVisual(0x20, 0, false), { kind: 'vertical', frameIdx: 6, vFlip: false });
  assert.deepEqual(springVisual(0x40, 0, false), { kind: 'diagonal', frameIdx: 10, vFlip: false });
});

test('springVisual: compressed down frames reuse up frames and must be flipped once', () => {
  assert.deepEqual(springVisual(0x20, 5, false), { kind: 'vertical', frameIdx: 2, vFlip: true });
  assert.deepEqual(springVisual(0x40, 9, false), { kind: 'diagonal', frameIdx: 8, vFlip: true });
});

test('springVisual: horizontal and diagonal-up frames', () => {
  assert.deepEqual(springVisual(0x10, 0, false), { kind: 'horizontal', frameIdx: 3, vFlip: false });
  assert.deepEqual(springVisual(0x10, 9, false), { kind: 'horizontal', frameIdx: 4, vFlip: false });
  assert.deepEqual(springVisual(0x30, 0, false), { kind: 'diagonal', frameIdx: 7, vFlip: false });
});
