import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeIntegerScale } from './canvas.ts';

test('computeIntegerScale: standard scale factors at dpr 1', () => {
  // 640 x 448 -> 2x integer scale
  const s1 = computeIntegerScale(640, 448, 1);
  assert.equal(s1.factor, 2);
  assert.equal(s1.cssWidth, 640);
  assert.equal(s1.cssHeight, 448);

  // 1000 x 700 -> 3x integer scale (960 x 672 fits, 4x would be 1280x896)
  const s2 = computeIntegerScale(1000, 700, 1);
  assert.equal(s2.factor, 3);
  assert.equal(s2.cssWidth, 960);
  assert.equal(s2.cssHeight, 672);

  // 1920 x 1080 -> 4x integer scale (1280 x 896 fits, 5x height would be 1120 > 1080)
  const s3 = computeIntegerScale(1920, 1080, 1);
  assert.equal(s3.factor, 4);
  assert.equal(s3.cssWidth, 1280);
  assert.equal(s3.cssHeight, 896);
});

test('computeIntegerScale: high-DPI scaling at dpr 2', () => {
  // 640 x 448 viewport at dpr 2 -> device pixels 1280 x 896 -> 4x factor
  // cssWidth = 320 * 4 / 2 = 640, cssHeight = 224 * 4 / 2 = 448
  const s1 = computeIntegerScale(640, 448, 2);
  assert.equal(s1.factor, 4);
  assert.equal(s1.cssWidth, 640);
  assert.equal(s1.cssHeight, 448);

  // 1000 x 700 viewport at dpr 2 -> device pixels 2000 x 1400 -> 6x factor
  // cssWidth = 320 * 6 / 2 = 960, cssHeight = 224 * 6 / 2 = 672
  const s2 = computeIntegerScale(1000, 700, 2);
  assert.equal(s2.factor, 6);
  assert.equal(s2.cssWidth, 960);
  assert.equal(s2.cssHeight, 672);
});

test('computeIntegerScale: small viewport clamps factor to minimum 1', () => {
  const s = computeIntegerScale(160, 100, 1);
  assert.equal(s.factor, 1);
  assert.equal(s.cssWidth, 320);
  assert.equal(s.cssHeight, 224);
});
