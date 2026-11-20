// Hollow tree trunk reveal (docs/specs/objects/aiz-hollow-tree.md, "Reescrita por contador" and
// docs/specs/level/aiz1-trunk-waterfall-background.md): layout chunk swap and strip-by-strip tile rewrite.
// Pure logic over a small target interface so the engine can share it; clean-room (ADR-0010).

/** Chunk columns of the trunk in the foreground layout ($59 and $5A). */
export const TREE_COLS = [89, 90] as const;
/** The "open" chunks live in columns 0 and 1 of layout rows 0..3; the closed ones in TREE_COLS of rows 5..8. */
export const TREE_CLOSED_FIRST_ROW = 5;
export const TREE_ROW_COUNT = 4;
export const TREE_REVEAL_ALL_COUNTER = 57;
export const TREE_REVEAL_ALL_CAMERA_X = 0x2d30;
export const TREE_REVEAL_BASE_Y = 0x470;
/** First pixel X of the rewritten area ($2C80 = chunk column 89). */
export const TREE_REVEAL_X = 0x2c80;

const HALF_WIDTHS = [0, 3, 5, 6, 7, 8, 8] as const;

/** Flag of the reveal table: row 0..6, block column 0..15 (16 px blocks). Centred, half width per row. */
export function treeRevealFlag(row: number, blockCol: number): boolean {
  const half = HALF_WIDTHS[row] ?? 0;
  return blockCol >= 8 - half && blockCol < 8 + half;
}

export interface RevealStrip {
  /** Pixel Y of the top of the 16 px strip. */
  readonly topY: number;
  /** Flag table rows used by the upper and lower tile rows. */
  readonly rowUpper: number;
  readonly rowLower: number;
}

export type TreeRevealPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'swapAll' }
  | { readonly kind: 'strips'; readonly strips: readonly RevealStrip[] };

/**
 * Per-frame plan for counter `c` (Events_fg_4). `cameraYRounded` is the camera Y used to skip strips above the
 * screen; `cameraX` triggers the full swap at $2D30.
 */
export function planTreeReveal(c: number, cameraYRounded: number, cameraX: number): TreeRevealPlan {
  if (c === 0) return { kind: 'none' };
  if (c >= TREE_REVEAL_ALL_COUNTER || cameraX >= TREE_REVEAL_ALL_CAMERA_X) return { kind: 'swapAll' };

  const n = Math.floor((c - 1) / 2);
  const count = Math.min(n, 2) + 1;
  let row = c % 2 === 1 ? 0 : 1;
  const strips: RevealStrip[] = [];
  let lastSkipped = false;
  for (let i = 0; i < count; i++) {
    const topY = TREE_REVEAL_BASE_Y - 16 * n + 16 * i;
    if (topY < cameraYRounded) {
      row += 2;
      lastSkipped = true;
      continue;
    }
    lastSkipped = false;
    strips.push({ topY, rowUpper: Math.min(row, 6), rowLower: Math.min(row + 1, 6) });
    row += 1;
  }
  if (strips.length === 0 || lastSkipped) return { kind: 'swapAll' };
  return { kind: 'strips', strips };
}

export interface TreeRevealTarget {
  readonly fgChunks: Uint8Array;
  readonly fgCols: number;
  /** Tile entry of the block pixel (xInChunk, yInChunk) of `chunkId`, with the block flips applied. */
  tileEntryInChunk(chunkId: number, xInChunk: number, yInChunk: number): number;
  /** Replaces the plane A tile at tile coordinates (world pixel / 8) until cleared. */
  setFgTileOverride(tileX: number, tileY: number, entry: number): void;
  clearFgTileOverrides(): void;
}

/** Stage 1..4 = layout rows 8; 7-8; 6-8; 5-8 receive the open chunks (cumulative, idempotent). */
export function applyTreeChunkSwap(target: TreeRevealTarget, stage: number): void {
  if (stage <= 0) return;
  const firstRow = TREE_CLOSED_FIRST_ROW + TREE_ROW_COUNT - Math.min(stage, TREE_ROW_COUNT);
  for (let row = firstRow; row < TREE_CLOSED_FIRST_ROW + TREE_ROW_COUNT; row++) {
    const srcRow = row - TREE_CLOSED_FIRST_ROW;
    for (let k = 0; k < 2; k++) {
      const dst = TREE_COLS[k] as number;
      target.fgChunks[row * target.fgCols + dst] = target.fgChunks[srcRow * target.fgCols + k] ?? 0;
    }
  }
}

/** Counter value that triggers each cumulative chunk swap stage (20, 36, 52) and the final one (57). */
export function treeSwapStageForCounter(c: number): number {
  if (c >= TREE_REVEAL_ALL_COUNTER) return 4;
  if (c >= 52) return 3;
  if (c >= 36) return 2;
  if (c >= 20) return 1;
  return 0;
}

export type TreeRevealResult = 'none' | 'strips' | 'swapAll';

/**
 * Runs one frame of the reveal. Returns 'swapAll' when everything was swapped (the caller then zeroes the
 * counter). Tile rewrites are kept as overrides until the full swap clears them.
 */
export function applyTreeReveal(
  target: TreeRevealTarget,
  c: number,
  cameraYRounded: number,
  cameraX: number,
): TreeRevealResult {
  const plan = planTreeReveal(c, cameraYRounded, cameraX);
  if (plan.kind === 'none') return 'none';
  if (plan.kind === 'swapAll') {
    applyTreeChunkSwap(target, 4);
    target.clearFgTileOverrides();
    return 'swapAll';
  }
  applyTreeChunkSwap(target, treeSwapStageForCounter(c));
  for (const strip of plan.strips) {
    const destChunkRow = strip.topY >> 7;
    const srcRow = destChunkRow - TREE_CLOSED_FIRST_ROW;
    if (srcRow < 0 || srcRow >= TREE_ROW_COUNT) continue;
    for (let tx = 0; tx < 32; tx++) {
      const srcCol = tx >> 4;
      const openChunk = target.fgChunks[srcRow * target.fgCols + srcCol] ?? 0;
      const xInChunk = (tx & 15) << 3;
      for (let ty = 0; ty < 2; ty++) {
        const flagRow = ty === 0 ? strip.rowUpper : strip.rowLower;
        if (!treeRevealFlag(flagRow, tx >> 1)) continue;
        const yInChunk = (strip.topY & 0x7f) + (ty << 3);
        const entry = target.tileEntryInChunk(openChunk, xInChunk, yInChunk);
        target.setFgTileOverride((TREE_REVEAL_X >> 3) + tx, (strip.topY >> 3) + ty, entry);
      }
    }
  }
  return 'strips';
}

/** Copy of the closed trunk chunks (rows 5..8, columns 89 and 90), taken at level load to restore on restart. */
export function snapshotTreeChunks(target: TreeRevealTarget): Uint8Array {
  const snap = new Uint8Array(TREE_ROW_COUNT * 2);
  for (let r = 0; r < TREE_ROW_COUNT; r++) {
    for (let k = 0; k < 2; k++) {
      snap[r * 2 + k] = target.fgChunks[(TREE_CLOSED_FIRST_ROW + r) * target.fgCols + (TREE_COLS[k] as number)] ?? 0;
    }
  }
  return snap;
}

export function restoreTreeChunks(target: TreeRevealTarget, snapshot: Uint8Array): void {
  for (let r = 0; r < TREE_ROW_COUNT; r++) {
    for (let k = 0; k < 2; k++) {
      target.fgChunks[(TREE_CLOSED_FIRST_ROW + r) * target.fgCols + (TREE_COLS[k] as number)] = snapshot[r * 2 + k] ?? 0;
    }
  }
  target.clearFgTileOverrides();
}
