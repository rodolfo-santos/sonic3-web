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
    async function sha256(data: ArrayBuffer): Promise<string> {
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    }
    const atlas = await fetch('/content/characters/ghost/ghost-normal.png');
    return { count: frames.length, atlasHash: await sha256(await atlas.arrayBuffer()), tilesHash: await sha256(pixels.buffer) };
  });
  // Reference from the original Ghost 4bpp bank, expanded in manifest DPLC order, high nibble first.
  expect(result).toEqual({
    count: 63,
    atlasHash: 'ecf376b5ec7e2bd15dff60d0ab2808c7087eb7ffca081b4271eac42cbfe0e6fb',
    tilesHash: 'c5dc7aae088e972b7abcdd1719bb47efcd5ef2deeedaf143c62234e4591d082b',
  });
});
