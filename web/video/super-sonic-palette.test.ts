import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSuperSonicPalettes } from '../../src/original/super-sonic-palette.ts';
import { SuperSonicPaletteCycle } from './super-sonic-palette.ts';

function makeCycle(): SuperSonicPaletteCycle {
  const rom = new Uint8Array(0x3a00);
  const view = new DataView(rom.buffer);
  for (let word = 0; word < 27; word++) {
    view.setUint16(0x398e + 2 * word, 0x100 + word);
    view.setUint16(0x39ca + 2 * word, 0x200 + word);
  }
  return new SuperSonicPaletteCycle(readSuperSonicPalettes(rom));
}

function checkColors(cycle: SuperSonicPaletteCycle, step: number | undefined): void {
  const normal = new Uint16Array(64).fill(0x642);
  const water = new Uint16Array(64).fill(0xa86);
  cycle.apply(normal, water);
  for (let i = 0; i < 64; i++) {
    const offset = step !== undefined && i >= 2 && i <= 4 ? step * 3 + i - 2 : undefined;
    assert.equal(normal[i], offset === undefined ? 0x642 : 0x100 + offset);
    assert.equal(water[i], offset === undefined ? 0xa86 : 0x200 + offset);
  }
}

test('Super Sonic changes only the three fur colors on both sides of the water on the specified ticks', () => {
  const cycle = makeCycle();
  for (const [frames, step] of [
    [15, undefined], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5],
    [7, 6], [7, 7], [7, 8], [7, 6],
  ] as const) {
    for (let frame = 0; frame < frames; frame++) {
      cycle.tick(true);
      checkColors(cycle, step);
    }
  }
});

test('losing Super honors the remaining pulse timer, fades to stage colors and allows a fresh transformation', () => {
  const cycle = makeCycle();
  for (let i = 0; i < 28; i++) cycle.tick(true);
  for (const [frames, step] of [
    [6, 6], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [2, undefined],
  ] as const) {
    for (let frame = 0; frame < frames; frame++) {
      cycle.tick(false);
      checkColors(cycle, step);
    }
  }
  for (let i = 0; i < 16; i++) cycle.tick(true);
  checkColors(cycle, 0);
  cycle.reset();
  checkColors(cycle, undefined);
});
