import { expect, test } from '@playwright/test';
import type { GhostManifest } from './ghost.ts';

test('the published Ghost atlas recreates all 132 artist frames in the browser', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const modulePath = '/dist/web/video/ghost.js';
    const { loadGhostArt } = await import(modulePath) as typeof import('./ghost.ts');
    const art = await loadGhostArt();
    const catalog: GhostManifest = await (await fetch('/content/characters/ghost/ghost.json')).json();
    const frames = catalog.frames.map(({ id }) => art.frame(id).tiles);
    const pixels = new Uint8Array(frames.reduce((n, frame) => n + frame.length, 0));
    let at = 0;
    for (const frame of frames) {
      pixels.set(frame, at);
      at += frame.length;
    }
    async function sha256(data: ArrayBuffer): Promise<string> {
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    }
    const atlas = await fetch('/content/characters/ghost/ghost-normal.png');
    return {
      count: frames.length,
      maxTiles: Math.max(...catalog.frames.map(({ id }) => art.frame(id).tileCount)),
      atlasHash: await sha256(await atlas.arrayBuffer()),
      tilesHash: await sha256(pixels.buffer),
    };
  });
  // Reference from the Nano Banana Ghost v2 / Super Ghost v4 132-frame atlas in manifest DPLC order.
  expect(result).toEqual({
    count: 132,
    maxTiles: 49,
    atlasHash: '3e9547e0956eebe290a67671a4a40632f69ff85efa5c8fa7e82413f62366cbb0',
    tilesHash: '1fa1f7e340ed9147c24627fee771b1b7fb0b578da43afa2ba2dcc34780882192',
  });
});
