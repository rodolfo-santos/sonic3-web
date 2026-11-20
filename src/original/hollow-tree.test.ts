import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HOLLOW_TREE_FIRST_FRAME,
  HOLLOW_TREE_FRAME_TABLE_OFFSET,
  HOLLOW_TREE_FRAME_TABLE_SIZE,
  HOLLOW_TREE_LAST_FRAME,
  parseHollowTreeFrames,
} from './hollow-tree.ts';

function romWithTable(values: (i: number) => number): Uint8Array {
  const rom = new Uint8Array(HOLLOW_TREE_FRAME_TABLE_OFFSET + 0x100);
  for (let i = 0; i < HOLLOW_TREE_FRAME_TABLE_SIZE; i++) {
    rom[HOLLOW_TREE_FRAME_TABLE_OFFSET + i] = values(i);
  }
  return rom;
}

test('parseHollowTreeFrames returns the 54-byte frame table', () => {
  const rom = romWithTable((i) => HOLLOW_TREE_FIRST_FRAME + (i % 15));
  const table = parseHollowTreeFrames(rom);
  assert.equal(table.length, 54);
  assert.equal(table[0], 0x69);
  assert.equal(table[14], 0x77);
  assert.equal(table[15], 0x69);
});

test('parseHollowTreeFrames returns a copy, not a view of the ROM', () => {
  const rom = romWithTable(() => 0x70);
  const table = parseHollowTreeFrames(rom);
  rom[HOLLOW_TREE_FRAME_TABLE_OFFSET] = 0x69;
  assert.equal(table[0], 0x70);
});

test('parseHollowTreeFrames rejects a table with frames outside $69..$77', () => {
  const rom = romWithTable((i) => (i === 7 ? HOLLOW_TREE_LAST_FRAME + 1 : 0x70));
  assert.throws(() => parseHollowTreeFrames(rom), /hollow tree frame table/);
});

test('parseHollowTreeFrames rejects a ROM that is too short', () => {
  assert.throws(() => parseHollowTreeFrames(new Uint8Array(0x100)), /hollow tree frame table/);
});
