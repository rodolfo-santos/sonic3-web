import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  INVINCIBILITY_ART_OFFSET,
  INVINCIBILITY_ART_TILES,
  INVINCIBILITY_VRAM_TILE,
  unpackInvincibilityArt,
} from './invincibility-art.ts';

test('invincibility art constants follow invincibility-stars.md', () => {
  assert.equal(INVINCIBILITY_ART_OFFSET, 0x18a204);
  assert.equal(INVINCIBILITY_ART_TILES, 32);
  assert.equal(INVINCIBILITY_VRAM_TILE, 0x079c);
});

test('unpackInvincibilityArt expands 32 tiles of 4bpp into one byte per pixel', () => {
  const rom = new Uint8Array(INVINCIBILITY_ART_OFFSET + 1024);
  rom[INVINCIBILITY_ART_OFFSET] = 0x12;
  rom[INVINCIBILITY_ART_OFFSET + 1023] = 0xab;
  const tiles = unpackInvincibilityArt(rom);
  assert.equal(tiles.length, 32 * 64);
  assert.equal(tiles[0], 1);
  assert.equal(tiles[1], 2);
  assert.equal(tiles[32 * 64 - 2], 0xa);
  assert.equal(tiles[32 * 64 - 1], 0xb);
});

test('unpackInvincibilityArt rejects a ROM that is too short', () => {
  assert.throws(() => unpackInvincibilityArt(new Uint8Array(0x1000)), /invincibility art/);
});
