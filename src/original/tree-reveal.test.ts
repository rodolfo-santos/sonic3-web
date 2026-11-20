import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TREE_COLS,
  TREE_REVEAL_ALL_COUNTER,
  TREE_REVEAL_ALL_CAMERA_X,
  applyTreeChunkSwap,
  applyTreeReveal,
  planTreeReveal,
  restoreTreeChunks,
  snapshotTreeChunks,
  treeRevealFlag,
  type TreeRevealTarget,
} from './tree-reveal.ts';

test('treeRevealFlag: 7 rows, half widths 0,3,5,6,7,8,8 around the centre (16 block columns)', () => {
  const widths = [0, 6, 10, 12, 14, 16, 16];
  for (let row = 0; row < 7; row++) {
    let ones = 0;
    for (let col = 0; col < 16; col++) if (treeRevealFlag(row, col)) ones++;
    assert.equal(ones, widths[row], `row ${row}`);
  }
  assert.equal(treeRevealFlag(1, 7), true);
  assert.equal(treeRevealFlag(1, 8), true);
  assert.equal(treeRevealFlag(1, 4), false);
  assert.equal(treeRevealFlag(1, 5), true);
  assert.equal(treeRevealFlag(1, 10), true);
  assert.equal(treeRevealFlag(1, 11), false);
});

test('planTreeReveal reproduces the resolved vectors of aiz-hollow-tree.md', () => {
  const strips = (c: number): Array<[number, number, number]> => {
    const plan = planTreeReveal(c, 0, 0);
    assert.equal(plan.kind, 'strips');
    return plan.kind === 'strips' ? plan.strips.map((s) => [s.topY, s.rowUpper, s.rowLower]) : [];
  };
  assert.deepEqual(strips(1), [[1136, 0, 1]]);
  assert.deepEqual(strips(2), [[1136, 1, 2]]);
  assert.deepEqual(strips(3), [[1120, 0, 1], [1136, 1, 2]]);
  assert.deepEqual(strips(20), [[992, 1, 2], [1008, 2, 3], [1024, 3, 4]]);
  assert.deepEqual(strips(56), [[704, 1, 2], [720, 2, 3], [736, 3, 4]]);
});

test('planTreeReveal: c >= 57 or camera X >= $2D30 swaps everything and resets the counter', () => {
  assert.deepEqual(planTreeReveal(TREE_REVEAL_ALL_COUNTER, 0, 0), { kind: 'swapAll' });
  assert.deepEqual(planTreeReveal(10, 0, TREE_REVEAL_ALL_CAMERA_X), { kind: 'swapAll' });
  assert.deepEqual(planTreeReveal(10, 0, TREE_REVEAL_ALL_CAMERA_X - 1).kind, 'strips');
  assert.deepEqual(planTreeReveal(0, 0, 0), { kind: 'none' });
});

test('planTreeReveal: strips above the camera are skipped (table row +2); skipping the last one swaps all', () => {
  // c = 20: strips at 992, 1008, 1024. Camera at 1000 skips only the first one.
  const plan = planTreeReveal(20, 1000, 0);
  assert.equal(plan.kind, 'strips');
  if (plan.kind === 'strips') {
    assert.deepEqual(plan.strips.map((s) => [s.topY, s.rowUpper, s.rowLower]), [[1008, 3, 4], [1024, 4, 5]]);
  }
  // Camera below every strip: all skipped, so swap everything.
  assert.deepEqual(planTreeReveal(20, 2000, 0), { kind: 'swapAll' });
});

test('planTreeReveal never uses a flag row above 6', () => {
  for (let c = 1; c < TREE_REVEAL_ALL_COUNTER; c++) {
    for (const cam of [0, 700, 1000, 1100]) {
      const plan = planTreeReveal(c, cam, 0);
      if (plan.kind !== 'strips') continue;
      for (const s of plan.strips) assert.ok(s.rowLower <= 6, `c=${c} cam=${cam} -> ${s.rowLower}`);
    }
  }
});

function makeTarget(): TreeRevealTarget & {
  overrides: Map<string, number>;
} {
  const cols = 97;
  const rows = 13;
  const fgChunks = new Uint8Array(cols * rows);
  // open chunks: columns 0 and 1 of rows 0..3 -> 10 + row*2 + col
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) fgChunks[r * cols + c] = 10 + r * 2 + c;
  // closed chunks: columns 89 and 90 of rows 5..8 -> 100 + (row-5)*2 + (col-89)
  for (let r = 5; r < 9; r++) for (let c = 89; c < 91; c++) fgChunks[r * cols + c] = 100 + (r - 5) * 2 + (c - 89);
  const overrides = new Map<string, number>();
  return {
    fgChunks,
    fgCols: cols,
    overrides,
    tileEntryInChunk: (chunk, x, y) => chunk * 10000 + x * 100 + y,
    setFgTileOverride: (tx, ty, entry) => {
      overrides.set(`${tx},${ty}`, entry);
    },
    clearFgTileOverrides: () => overrides.clear(),
  };
}

test('applyTreeChunkSwap copies the open chunks (row n, columns 0-1) over rows 5..8 cumulatively', () => {
  const t = makeTarget();
  const closed = (r: number, c: number): number => t.fgChunks[r * t.fgCols + c] as number;
  applyTreeChunkSwap(t, 1);
  assert.equal(closed(8, 89), 16); // open row 3 col 0
  assert.equal(closed(8, 90), 17);
  assert.equal(closed(7, 89), 104); // still closed
  applyTreeChunkSwap(t, 3);
  assert.equal(closed(7, 89), 14);
  assert.equal(closed(6, 90), 13);
  assert.equal(closed(5, 89), 100); // row 5 still closed
  applyTreeChunkSwap(t, 4);
  assert.equal(closed(5, 89), 10);
  assert.equal(closed(5, 90), 11);
  applyTreeChunkSwap(t, 4); // idempotent
  assert.equal(closed(5, 89), 10);
  assert.equal(TREE_COLS[0], 89);
});

test('applyTreeReveal writes tiles only where the flag is 1, from the open chunk of the layout row 5 above', () => {
  const t = makeTarget();
  const result = applyTreeReveal(t, 1, 0, 0); // c=1: strip (1136, rows 0 and 1)
  assert.equal(result, 'strips');
  // Row 0 of the flag table is all zero; row 1 has 6 block columns (5..10) -> 12 tiles in tile row (1136>>3)+1.
  const tileRowLower = (1136 >> 3) + 1;
  const lower = [...t.overrides.keys()].filter((k) => k.endsWith(`,${tileRowLower}`));
  assert.equal(lower.length, 12);
  assert.equal([...t.overrides.keys()].filter((k) => k.endsWith(`,${1136 >> 3}`)).length, 0);
  // Tile x = 0x2C80/8 + tx; block column 5 -> tx 10,11 -> source chunk col 0 (open row 8-5 = 3 -> chunk 16).
  const entry = t.overrides.get(`${(0x2c80 >> 3) + 10},${tileRowLower}`);
  assert.equal(entry, 16 * 10000 + 80 * 100 + ((1136 & 0x7f) + 8));
});

test('applyTreeReveal with the swap-all plan swaps chunks, clears overrides and asks to reset the counter', () => {
  const t = makeTarget();
  applyTreeReveal(t, 1, 0, 0);
  assert.ok(t.overrides.size > 0);
  const result = applyTreeReveal(t, 57, 0, 0);
  assert.equal(result, 'swapAll');
  assert.equal(t.overrides.size, 0);
  assert.equal(t.fgChunks[5 * t.fgCols + 89], 10);
  assert.equal(t.fgChunks[8 * t.fgCols + 90], 17);
});

test('snapshot and restore bring the closed trunk back (level restart)', () => {
  const t = makeTarget();
  const snap = snapshotTreeChunks(t);
  applyTreeReveal(t, 1, 0, 0);
  applyTreeChunkSwap(t, 4);
  assert.equal(t.fgChunks[5 * t.fgCols + 89], 10);
  restoreTreeChunks(t, snap);
  assert.equal(t.fgChunks[5 * t.fgCols + 89], 100);
  assert.equal(t.fgChunks[8 * t.fgCols + 90], 107);
  assert.equal(t.overrides.size, 0);
});
