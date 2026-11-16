import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../../src/core/frame/scene.ts';
import {
  applyFrameEffects,
  renderAirBubbles,
  renderDrowningCountdown,
  renderShieldAura,
  renderStatusBanner,
  renderWaterOverlay,
} from './effects.ts';

function createBlankFramebuffer(fill = 0xff202020): Uint32Array {
  const fb = new Uint32Array(SCREEN_WIDTH * SCREEN_HEIGHT);
  fb.fill(fill);
  return fb;
}

function countChangedPixels(before: Uint32Array, after: Uint32Array): number {
  let diff = 0;
  for (let i = 0; i < before.length; i++) {
    if (before[i] !== after[i]) diff++;
  }
  return diff;
}

test('applyFrameEffects: idle state performs zero writes (preserves V1-V3 baseline)', () => {
  const before = createBlankFramebuffer(0xff112233);
  const fb = new Uint32Array(before);
  applyFrameEffects(fb, {
    waterScreenY: SCREEN_HEIGHT,
    shield: 'none',
    invincible: false,
    bubbles: [],
    banner: 'none',
    tick: 10,
  });
  assert.equal(countChangedPixels(before, fb), 0);
});

test('renderWaterOverlay: no-op below viewport, tints underwater region and draws surface wave inside viewport', () => {
  const base = createBlankFramebuffer(0xff4080c0);
  const noopFb = new Uint32Array(base);
  renderWaterOverlay(noopFb, SCREEN_HEIGHT, 0);
  assert.equal(countChangedPixels(base, noopFb), 0);

  const waterFb = new Uint32Array(base);
  renderWaterOverlay(waterFb, 120, 4);
  // Top sky rows stay unchanged
  assert.equal(waterFb[10 * SCREEN_WIDTH + 50], 0xff4080c0);
  // Deep underwater row is blue-shifted with full alpha
  const deepPixel = waterFb[180 * SCREEN_WIDTH + 50] ?? 0;
  assert.notEqual(deepPixel, 0xff4080c0);
  assert.equal((deepPixel >>> 24) & 0xff, 0xff);
  const r = deepPixel & 0xff;
  const b = (deepPixel >>> 16) & 0xff;
  assert.ok(b > r, 'underwater pixel must favor blue over red');
});

test('renderShieldAura: draws pixels for fire, lightning, bubble, insta-shield and invincibility', () => {
  for (const shield of ['fire', 'lightning', 'bubble', 'insta'] as const) {
    const base = createBlankFramebuffer(0xff000000);
    const fb = new Uint32Array(base);
    renderShieldAura(fb, {
      screenX: 160,
      screenY: 112,
      shield,
      invincible: false,
      actionActive: true,
      tick: 6,
    });
    assert.ok(countChangedPixels(base, fb) > 20, `${shield} aura must draw visible pixels`);
  }

  const baseInv = createBlankFramebuffer(0xff000000);
  const invFb = new Uint32Array(baseInv);
  renderShieldAura(invFb, {
    screenX: 160,
    screenY: 112,
    shield: 'none',
    invincible: true,
    actionActive: false,
    tick: 8,
  });
  assert.ok(countChangedPixels(baseInv, invFb) >= 20, 'invincibility stars must draw visible pixels');
});

test('renderAirBubbles & renderDrowningCountdown: render rising bubbles and digits 5..0', () => {
  const base = createBlankFramebuffer(0xff102030);
  const bubbleFb = new Uint32Array(base);
  renderAirBubbles(
    bubbleFb,
    [
      { x: 100, y: 150, radius: 2, breathable: false },
      { x: 120, y: 140, radius: 6, breathable: true },
    ],
    8,
  );
  assert.ok(countChangedPixels(base, bubbleFb) > 15);

  for (let digit = 0; digit <= 5; digit++) {
    const digitFb = new Uint32Array(base);
    renderDrowningCountdown(digitFb, { screenX: 160, screenY: 120, digit, tick: 0 });
    assert.ok(countChangedPixels(base, digitFb) > 20, `digit ${digit} must render`);
  }

  const ignoredFb = new Uint32Array(base);
  renderDrowningCountdown(ignoredFb, { screenX: 160, screenY: 120, digit: 6, tick: 0 });
  assert.equal(countChangedPixels(base, ignoredFb), 0);
});

test('renderStatusBanner: draws Game Over and Respawn banners cleanly', () => {
  const base = createBlankFramebuffer(0xff000000);
  for (const kind of ['game-over', 'respawn'] as const) {
    const fb = new Uint32Array(base);
    renderStatusBanner(fb, kind, 0);
    assert.ok(countChangedPixels(base, fb) > 1000, `${kind} banner must render plaque and text`);
  }
});
