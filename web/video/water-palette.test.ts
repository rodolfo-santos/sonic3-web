import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  WATER_NO_SPLIT,
  WATER_PALETTE_COLORS,
  isWaterSwappedColor,
  mergeWaterPalette,
  parseWaterPalette,
  waterSplit,
} from './water-palette.ts';

test('waterSplit: line is counter + 1; counter is water level minus camera Y (aiz1-water-palette-split.md)', () => {
  assert.deepEqual(waterSplit(700, 500), { line: 201, fullScreen: false });
});

test('waterSplit: off screen (counter >= $DF) means no split', () => {
  assert.deepEqual(waterSplit(900, 500), { line: WATER_NO_SPLIT, fullScreen: false });
  assert.deepEqual(waterSplit(500 + 0xdf, 500), { line: WATER_NO_SPLIT, fullScreen: false });
  assert.equal(waterSplit(500 + 0xde, 500).line, 0xdf);
});

test('waterSplit: surface at or above the top of the screen is full-screen water', () => {
  assert.deepEqual(waterSplit(400, 500), { line: WATER_NO_SPLIT, fullScreen: true });
  assert.deepEqual(waterSplit(500, 500), { line: WATER_NO_SPLIT, fullScreen: true });
});

test('isWaterSwappedColor: 48 colours change; background and 16/32/48 and the tail of line 3 stay', () => {
  let swapped = 0;
  for (let i = 0; i < WATER_PALETTE_COLORS; i++) if (isWaterSwappedColor(i)) swapped++;
  assert.equal(swapped, 48);
  for (const kept of [0, 16, 32, 45, 46, 47, 48, 55, 63]) assert.equal(isWaterSwappedColor(kept), false, `${kept}`);
  for (const changed of [1, 15, 17, 31, 33, 44, 49, 54]) assert.equal(isWaterSwappedColor(changed), true, `${changed}`);
});

test('mergeWaterPalette copies only swapped colours from the water palette', () => {
  const normal = new Uint16Array(64).fill(0x0222);
  const water = new Uint16Array(64).fill(0x0eee);
  const out = new Uint16Array(64);
  mergeWaterPalette(normal, water, out, false);
  assert.equal(out[0], 0x0222);
  assert.equal(out[1], 0x0eee);
  assert.equal(out[16], 0x0222);
  assert.equal(out[45], 0x0222);
  assert.equal(out[54], 0x0eee);
  assert.equal(out[63], 0x0222);
  mergeWaterPalette(normal, water, out, true);
  assert.ok(out.every((c) => c === 0x0eee));
});

test('parseWaterPalette reads 64 big-endian words', () => {
  const rom = new Uint8Array(0x100);
  rom[0x10] = 0x0e;
  rom[0x11] = 0x42;
  rom[0x10 + 126] = 0x00;
  rom[0x10 + 127] = 0x0a;
  const pal = parseWaterPalette(rom, 0x10);
  assert.equal(pal.length, 64);
  assert.equal(pal[0], 0x0e42);
  assert.equal(pal[63], 0x000a);
});
