import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sfxImageAddress, sfxTableIndex, readSfxTablePointer } from './smps-sfx-table.ts';

// Spec vectors: docs/specs/audio/smps-fm-psg-sfx-format.md section 5 (index = id - $33; entry $DE30 -> $FDE30).
test('table index is id minus $33', () => {
  assert.equal(sfxTableIndex(0x33), 0);
  assert.equal(sfxTableIndex(0xab), 120);
  assert.throws(() => sfxTableIndex(0x32), /below/);
});

test('entry to image address uses the fixed sound bank at $F8000', () => {
  assert.equal(sfxImageAddress(0xde30), 0xfde30);
  assert.equal(sfxImageAddress(0x8000), 0xf8000);
  assert.throws(() => sfxImageAddress(0x7fff), /window/);
});

test('data block: SFX table pointer is word 3, entries are little-endian', () => {
  const block = new Uint8Array(0x200);
  block[6] = 0x20; block[7] = 0x13; // pointer $1320 = offset $20 in the block loaded at $1300
  block[0x20 + 2 * 120] = 0x30; block[0x20 + 2 * 120 + 1] = 0xde;
  assert.equal(readSfxTablePointer(block, 0xab), 0xde30);
});
