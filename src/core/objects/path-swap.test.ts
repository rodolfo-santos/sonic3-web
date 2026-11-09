import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreState } from '../state/core-state.ts';
import {
  createPathSwap,
  PATH_SWAP_OBJECT_ID,
  PATH_SWAP_RADIUS_TABLE,
  PATH1_LRB_SOLID_BIT,
  PATH1_TOP_SOLID_BIT,
  PATH2_LRB_SOLID_BIT,
  PATH2_TOP_SOLID_BIT,
  stepPathSwap,
  updatePathSwapCrossing,
} from './path-swap.ts';

// Synthetic test vectors VT-PS1 through VT-PS7 from docs/specs/objects/path-swap.md:177-185

test('VT-PS1: Horizontal left -> right transition to Path 2', () => {
  const obj = createPathSwap(1000, 500, 0x08, 0x04);
  assert.equal(obj.radius, 32);
  assert.equal(obj.sideP1, 0);

  const res = updatePathSwapCrossing(
    obj,
    1005, // x
    500, // y
    false, // inAir
    12, // top_solid
    13, // lrb_solid
    0x0100, // art_tile
    0, // slot
  );

  assert.equal(obj.sideP1, 1, 'obj_side updated to 1');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, true);
  assert.equal(res.topSolidBit, 14, 'player_top_solid_bit switched to 14 (Path 2)');
  assert.equal(res.lrbSolidBit, 15, 'player_lrb_solid_bit switched to 15 (Path 2)');
  assert.equal(res.artTile, 0x0100, 'art_tile priority preserved ($0100)');
});

test('VT-PS2: Horizontal right -> left transition to Path 1', () => {
  const obj = createPathSwap(1000, 500, 0x08, 0x04);
  obj.sideP1 = 1;

  const res = updatePathSwapCrossing(
    obj,
    995, // x
    500, // y
    false, // inAir
    14, // top_solid
    15, // lrb_solid
    0x0100, // art_tile
    0,
  );

  assert.equal(obj.sideP1, 0, 'obj_side updated to 0');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, true);
  assert.equal(res.topSolidBit, 12, 'player_top_solid_bit switched to 12 (Path 1)');
  assert.equal(res.lrbSolidBit, 13, 'player_lrb_solid_bit switched to 13 (Path 1)');
  assert.equal(res.artTile, 0x0100, 'art_tile priority preserved ($0100)');
});

test('VT-PS3: Crossing outside perpendicular vertical radius', () => {
  const obj = createPathSwap(1000, 500, 0x08, 0x04);
  assert.equal(obj.sideP1, 0);

  // Crosses at Y = 540 (abs(540 - 500) = 40 > 32 radius)
  const res = updatePathSwapCrossing(
    obj,
    1005,
    540,
    false,
    12,
    13,
    0x0100,
    0,
  );

  assert.equal(obj.sideP1, 1, 'obj_side updated to 1');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, false, 'effects inhibited due to vertical radius limit');
  assert.equal(res.topSolidBit, 12, 'player_top_solid_bit unchanged (12)');
  assert.equal(res.lrbSolidBit, 13, 'player_lrb_solid_bit unchanged (13)');
  assert.equal(res.artTile, 0x0100);
});

test('VT-PS4: Ground-only filter inhibits path swap when player is in air', () => {
  // subtype $88: bit 7 = 1 (ground only), bit 3 = 1 (Path 2)
  const obj = createPathSwap(1000, 500, 0x88, 0x04);
  assert.equal(obj.sideP1, 0);

  const res = updatePathSwapCrossing(
    obj,
    1005,
    500,
    true, // inAir = true (Status_InAir = 1)
    12,
    13,
    0x0100,
    0,
  );

  assert.equal(obj.sideP1, 1, 'obj_side updated to 1');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, false, 'ground-only filter blocks swap when in air');
  assert.equal(res.topSolidBit, 12, 'player_top_solid_bit unchanged');
  assert.equal(res.lrbSolidBit, 13, 'player_lrb_solid_bit unchanged');
  assert.equal(res.artTile, 0x0100);
});

test('VT-PS5: Anomalous displacement >= 64 pixels blocks crossing effect', () => {
  const obj = createPathSwap(1000, 500, 0x08, 0x04);
  assert.equal(obj.sideP1, 0);

  // Instant jump from 930 to 1070 (abs(1070 - 1000) = 70 >= 64)
  const res = updatePathSwapCrossing(
    obj,
    1070,
    500,
    false,
    12,
    13,
    0x0100,
    0,
  );

  assert.equal(obj.sideP1, 1, 'obj_side updated to 1');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, false, 'displacement >= 64px blocks path swap');
  assert.equal(res.topSolidBit, 12, 'player_top_solid_bit unchanged');
  assert.equal(res.lrbSolidBit, 13, 'player_lrb_solid_bit unchanged');
});

test('VT-PS6: Vertical orientation with high sprite visual priority', () => {
  // subtype $24: bit 2 = 1 (vertical), bit 5 = 1 (high priority pos dir), radius index 0 (32px)
  const obj = createPathSwap(600, 800, 0x24, 0x04);
  assert.equal(obj.radius, 32);
  assert.equal(obj.sideP1, 0);

  // Player descends across vertical boundary from Y = 795 to Y = 805 at X = 600
  const res = updatePathSwapCrossing(
    obj,
    600, // x
    805, // y
    false,
    12,
    13,
    0x0050, // art_tile
    0,
  );

  assert.equal(obj.sideP1, 1, 'obj_side updated to 1');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, true);
  assert.equal(res.topSolidBit, 12, 'Path 1 assigned on pos dir (bit 3 is 0)');
  assert.equal(res.lrbSolidBit, 13);
  assert.equal(res.artTile, 0x8050, 'high priority bit 15 set in art_tile ($8050)');
});

test('VT-PS7: Horizontal mirroring in render flags inhibits collision swap but applies visual priority', () => {
  // obj_render_flags = $05 (bit 0 = 1), subtype = $28 (bit 3 = Path 2, bit 5 = high priority)
  const obj = createPathSwap(1000, 500, 0x28, 0x05);
  assert.equal(obj.sideP1, 0);

  const res = updatePathSwapCrossing(
    obj,
    1005,
    500,
    false,
    12,
    13,
    0x0100,
    0,
  );

  assert.equal(obj.sideP1, 1, 'obj_side updated to 1');
  assert.equal(res.crossed, true);
  assert.equal(res.applied, true);
  assert.equal(res.topSolidBit, 12, 'collision swap inhibited by render_flags bit 0 (remains 12)');
  assert.equal(res.lrbSolidBit, 13, 'collision swap inhibited by render_flags bit 0 (remains 13)');
  assert.equal(res.artTile, 0x8100, 'visual priority bit 15 applied ($8100)');
});

test('PathSwap radius table covers all 4 reach indices (32, 64, 128, 256)', () => {
  assert.deepEqual(PATH_SWAP_RADIUS_TABLE, [32, 64, 128, 256]);
  assert.equal(createPathSwap(0, 0, 0).radius, 32);
  assert.equal(createPathSwap(0, 0, 1).radius, 64);
  assert.equal(createPathSwap(0, 0, 2).radius, 128);
  assert.equal(createPathSwap(0, 0, 3).radius, 256);
  assert.equal(PATH_SWAP_OBJECT_ID, 2);
});

test('stepPathSwap integrates with CoreState and updates player slot properties', () => {
  const state = new CoreState();
  state.setPlayerXPos(0, 995 << 16);
  state.setPlayerYPos(0, 500 << 16);
  state.setPlayerTopSolidBit(0, PATH1_TOP_SOLID_BIT);
  state.setPlayerLrbSolidBit(0, PATH1_LRB_SOLID_BIT);
  state.setPlayerArtTile(0, 0x0040);

  const obj = createPathSwap(1000, 500, 0x28, 4, 995, 500); // Path 2 + High priority
  assert.equal(obj.sideP1, 0);

  // Player advances across trigger
  state.setPlayerXPos(0, 1005 << 16);
  const applied = stepPathSwap(obj, state, 0);

  assert.equal(applied, true);
  assert.equal(obj.sideP1, 1);
  assert.equal(state.playerTopSolidBit(0), PATH2_TOP_SOLID_BIT);
  assert.equal(state.playerLrbSolidBit(0), PATH2_LRB_SOLID_BIT);
  assert.equal(state.playerArtTile(0), 0x8040);
});

test('PathSwap tracks Player 1 and Player 2 sides independently', () => {
  const obj = createPathSwap(1000, 500, 0x08, 4, 990, 500, 1010, 500);
  assert.equal(obj.sideP1, 0, 'P1 initialized to the left (side 0)');
  assert.equal(obj.sideP2, 1, 'P2 initialized to the right (side 1)');

  // P1 crosses to the right
  const resP1 = updatePathSwapCrossing(obj, 1005, 500, false, 12, 13, 0, 0);
  assert.equal(obj.sideP1, 1);
  assert.equal(resP1.topSolidBit, 14);

  // P2 does not cross (remains at right)
  const resP2NoCross = updatePathSwapCrossing(obj, 1020, 500, false, 12, 13, 0, 1);
  assert.equal(resP2NoCross.crossed, false);
  assert.equal(obj.sideP2, 1);

  // P2 crosses to the left
  const resP2 = updatePathSwapCrossing(obj, 990, 500, false, 14, 15, 0, 1);
  assert.equal(obj.sideP2, 0);
  assert.equal(resP2.crossed, true);
  assert.equal(resP2.topSolidBit, 12);
});
