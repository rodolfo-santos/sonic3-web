import { expect, test } from '@playwright/test';
import type { GhostManifest } from './ghost.ts';

test('the published Ghost atlas recreates all 63 artist frames in the browser', async ({ page }) => {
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
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels));
    return { count: frames.length, hash: Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') };
  });
  // Reference from the original Ghost 4bpp bank, expanded in manifest DPLC order, high nibble first.
  expect(result).toEqual({ count: 63, hash: '2bfe9543581498301459a922019bfb9f93dc76eaf768fada4a46e849f778b258' });
});
