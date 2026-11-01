// Browser acceptance tests for video presentation and integer scaling (V1, V2, V3).
// Clean-room specification: docs/platform/ARCHITECTURE.md:274-288 and docs/platform/TEST_PLAN.md:170-177.

import { expect, test } from '@playwright/test';
import { SoftwareRenderer } from '../../src/render/renderer.ts';
import { createSyntheticScene } from '../../src/render/synthetic-scene.ts';

test('V1: synthetic scene rendered on page canvas matches Node software renderer byte-for-byte', async ({ page }) => {
  // Render reference framebuffer in Node
  const renderer = new SoftwareRenderer();
  const scene = createSyntheticScene();
  const nodeFb = renderer.render(scene);
  const nodeBytes = Array.from(new Uint8Array(nodeFb.buffer));

  await page.goto('/');
  await expect(page.getByTestId('platform-status')).toHaveText('Local platform ready.');

  const canvas = page.getByTestId('screen-canvas');
  await expect(canvas).toBeVisible();

  // Read back pixel bytes directly from the canvas 2D context
  const browserPixels = await page.evaluate(() => {
    const el = document.querySelector<HTMLCanvasElement>('#screen');
    if (!el) throw new Error('#screen not found');
    const ctx = el.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('context not found');
    const imgData = ctx.getImageData(0, 0, 320, 224);
    return Array.from(imgData.data);
  });

  // Exact byte parity proves little-endian RGBA pixel packing and alpha: false presentation
  expect(browserPixels.length).toBe(320 * 224 * 4);
  expect(browserPixels).toEqual(nodeBytes);
});

test('V2: integer scaling across window dimensions and device scale factors', async ({ browser }) => {
  const testCases = [
    { width: 640, height: 448, dpr: 1, expectedFactor: 2, expectedCssW: 640, expectedCssH: 448 },
    { width: 1000, height: 700, dpr: 1, expectedFactor: 3, expectedCssW: 960, expectedCssH: 672 },
    { width: 1920, height: 1080, dpr: 1, expectedFactor: 4, expectedCssW: 1280, expectedCssH: 896 },
    { width: 640, height: 448, dpr: 2, expectedFactor: 4, expectedCssW: 640, expectedCssH: 448 },
    { width: 1000, height: 700, dpr: 2, expectedFactor: 6, expectedCssW: 960, expectedCssH: 672 },
  ];

  for (const tc of testCases) {
    const context = await browser.newContext({
      viewport: { width: tc.width, height: tc.height },
      deviceScaleFactor: tc.dpr,
    });
    const page = await context.newPage();
    await page.goto('/');

    const canvas = page.getByTestId('screen-canvas');
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(Math.round(box.width)).toBe(tc.expectedCssW);
      expect(Math.round(box.height)).toBe(tc.expectedCssH);
    }

    await context.close();
  }
});

test('V3: canvas style has image-rendering: pixelated applied', async ({ page }) => {
  await page.goto('/');
  const canvas = page.getByTestId('screen-canvas');
  await expect(canvas).toBeVisible();

  const imageRendering = await canvas.evaluate((el) => {
    return window.getComputedStyle(el).imageRendering;
  });

  expect(imageRendering).toBe('pixelated');
});
