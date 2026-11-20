import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractSonicAnimations, SONIC_SPRITE_ROM_OFFSETS } from '../../src/original/sonic-sprites.ts';
import { ghostTransformationFrame, sonicTransformationFrame } from './super-transformation.ts';

test('Sonic displays each pose in the transformation script for three consecutive frames', () => {
  const rom = new Uint8Array(0x160000);
  const script = SONIC_SPRITE_ROM_OFFSETS.ANI_SUPER_TRANSFORM;
  const poses = Array.from({ length: 13 }, (_, i) => 0xd2 + (i % 5));
  rom.set([2, ...poses], script);
  const powered = extractSonicAnimations(rom, true);
  for (let elapsed = 0; elapsed < 39; elapsed++) {
    assert.equal(sonicTransformationFrame(39 - elapsed, powered)?.frameId, poses[Math.floor(elapsed / 3)]);
  }
  assert.equal(extractSonicAnimations(rom).transform.length, 0);
});

test('Ghost alternates the two aura drawings at the eight-tick cadence of his atlas', () => {
  for (let elapsed = 0; elapsed < 39; elapsed++) {
    assert.equal(ghostTransformationFrame(39 - elapsed), Math.floor(elapsed / 8) % 2 === 0 ? 'super-01' : 'super-02');
  }
});
