import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Aiz1WaterfallPalette,
  FALLBACK_ANPAL_PAL_AIZ1_1,
  FALLBACK_ANPAL_PAL_AIZ1_2,
  parseWaterfallPaletteRom,
} from './waterfall-palette.ts';

test('Aiz1WaterfallPalette: main mode cycles every 8 frames', () => {
  const pal = new Uint16Array(64);
  const cycler = new Aiz1WaterfallPalette();

  // Frame 0: first trigger
  const updated0 = cycler.step(pal, 5000);
  assert.equal(updated0, true);
  // Line 2 colors 11..14 (indices 43..46) match step 0 of pal1
  assert.equal(pal[43], FALLBACK_ANPAL_PAL_AIZ1_1[0]);
  assert.equal(pal[44], FALLBACK_ANPAL_PAL_AIZ1_1[1]);
  assert.equal(pal[45], FALLBACK_ANPAL_PAL_AIZ1_1[2]);
  assert.equal(pal[46], FALLBACK_ANPAL_PAL_AIZ1_1[3]);

  // Line 3 colors 12..14 (indices 60..62) match step 0 of pal2
  assert.equal(pal[60], FALLBACK_ANPAL_PAL_AIZ1_2[0]);
  assert.equal(pal[61], FALLBACK_ANPAL_PAL_AIZ1_2[1]);
  assert.equal(pal[62], FALLBACK_ANPAL_PAL_AIZ1_2[2]);

  // Frames 1..7: no update
  for (let f = 1; f < 8; f++) {
    const updated = cycler.step(pal, 5000);
    assert.equal(updated, false, `frame ${f} should not update`);
  }

  // Frame 8: step 1 trigger
  const updated8 = cycler.step(pal, 5000);
  assert.equal(updated8, true);
  assert.equal(pal[43], FALLBACK_ANPAL_PAL_AIZ1_1[4]);
  assert.equal(pal[60], FALLBACK_ANPAL_PAL_AIZ1_2[3]);
});

test('Aiz1WaterfallPalette: pal1 loops at 4 steps (32 frames) and pal2 loops at 8 steps (64 frames)', () => {
  const pal = new Uint16Array(64);
  const cycler = new Aiz1WaterfallPalette();

  // Step 0 occurs at frame 0
  cycler.step(pal, 5000);
  assert.equal(pal[43], FALLBACK_ANPAL_PAL_AIZ1_1[0]);
  assert.equal(pal[60], FALLBACK_ANPAL_PAL_AIZ1_2[0]);

  // Steps 1, 2, 3 occur at frames 8, 16, 24
  for (let f = 1; f <= 24; f++) cycler.step(pal, 5000);
  assert.equal(pal[43], FALLBACK_ANPAL_PAL_AIZ1_1[12]);

  // Step 4 (loop back to step 0 for pal1) occurs at frame 32
  for (let f = 25; f <= 32; f++) cycler.step(pal, 5000);
  assert.equal(pal[43], FALLBACK_ANPAL_PAL_AIZ1_1[0]);
  // But pal2 is at step 4 (index 4 * 3 = 12)
  assert.equal(pal[60], FALLBACK_ANPAL_PAL_AIZ1_2[12]);

  // Steps 5, 6, 7 occur at frames 40, 48, 56
  // Step 8 (loop back to step 0 for pal2) occurs at frame 64
  for (let f = 33; f <= 64; f++) cycler.step(pal, 5000);
  assert.equal(pal[43], FALLBACK_ANPAL_PAL_AIZ1_1[0]);
  assert.equal(pal[60], FALLBACK_ANPAL_PAL_AIZ1_2[0]);
});

test('parseWaterfallPaletteRom: extracts 16 words from pal1 and 24 words from pal2', () => {
  const dummyRom = new Uint8Array(0x3000);
  // Write big-endian test values at ANPAL_PAL_AIZ1_1 ($2AF6)
  dummyRom[0x002af6] = 0x0e;
  dummyRom[0x002af7] = 0xe8;
  // Write at ANPAL_PAL_AIZ1_2 ($2BF6)
  dummyRom[0x002bf6] = 0x0e;
  dummyRom[0x002bf7] = 0xa4;

  const parsed = parseWaterfallPaletteRom(dummyRom);
  assert.ok(parsed !== undefined);
  assert.equal(parsed.pal1.length, 16);
  assert.equal(parsed.pal2.length, 24);
  assert.equal(parsed.pal1[0], 0x0ee8);
  assert.equal(parsed.pal2[0], 0x0ea4);
});
