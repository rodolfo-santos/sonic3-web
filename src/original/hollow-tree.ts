// Hollow tree (Obj_AIZHollowTree) data read from the user's ROM: the table of Sonic frames used while
// he spirals up the trunk. docs/specs/objects/aiz-hollow-tree.md (spiral, step 4).
// Offset measured on the user's ROM by the verification engineer (4 MiB image, S&K half).

export const HOLLOW_TREE_FRAME_TABLE_OFFSET = 0x1f99a;
export const HOLLOW_TREE_FRAME_TABLE_SIZE = 54;
export const HOLLOW_TREE_FIRST_FRAME = 0x69;
export const HOLLOW_TREE_LAST_FRAME = 0x77;

/** Reads the 54 Sonic mapping frame numbers ($69..$77), one per spiral step. */
export function parseHollowTreeFrames(rom: Uint8Array): Uint8Array {
  const end = HOLLOW_TREE_FRAME_TABLE_OFFSET + HOLLOW_TREE_FRAME_TABLE_SIZE;
  if (rom.byteLength < end) {
    throw new Error('hollow tree frame table: ROM too short');
  }
  const table = new Uint8Array(HOLLOW_TREE_FRAME_TABLE_SIZE);
  for (let i = 0; i < HOLLOW_TREE_FRAME_TABLE_SIZE; i++) {
    const v = rom[HOLLOW_TREE_FRAME_TABLE_OFFSET + i] ?? 0;
    if (v < HOLLOW_TREE_FIRST_FRAME || v > HOLLOW_TREE_LAST_FRAME) {
      throw new Error(`hollow tree frame table: entry ${i} is outside $69..$77`);
    }
    table[i] = v;
  }
  return table;
}
