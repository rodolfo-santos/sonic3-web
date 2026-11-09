// Unit tests for Angel Island Zone Act 1 Animated Tiles (AT-1..AT-7).
// Clean-room specification: docs/specs/level/animated-tiles.md:233-298.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIZ1AnimatedTiles,
  AIZ1_ANIMATED_TILES_COUNT,
  AIZ1_ANIMATED_TILES_LEFT_TILE,
  AIZ1_ANIMATED_TILES_RIGHT_TILE,
  AIZ1_ANIMATED_TILES_SIZE,
  AIZ1_ANIMATED_TILES_TOTAL_COUNT,
  AIZ1_ANIMATED_WATER_COUNT,
  AIZ1_ANIMATED_WATER_SIZE,
  AIZ1_ANIMATED_WATER_TILE,
  SCRIPT_1_STEPS,
  SCRIPT_2_STEPS,
  SCRIPT_3_STEPS,
  TILES_PER_STRIP,
  WATER_TILES_PER_STRIP,
  unpackTileSlice,
} from './animated-tiles.ts';

test('unpackTileSlice expands 4bpp nibbles into 1bpp pixels', () => {
  const src4bpp = new Uint8Array(32);
  src4bpp[0] = 0x2f; // line 0, byte 0: pixel 0 = 2, pixel 1 = 15
  src4bpp[1] = 0x5a; // line 0, byte 1: pixel 2 = 5, pixel 3 = 10

  const dst = new Uint8Array(64);
  unpackTileSlice(src4bpp, 0, dst, 0, 1);

  assert.equal(dst[0], 2);
  assert.equal(dst[1], 15);
  assert.equal(dst[2], 5);
  assert.equal(dst[3], 10);
});

test('AT-1: guard conditions block execution when dynamicResizeRoutine === 0 or bossFlag === true', () => {
  const dummyArt = new Uint8Array(AIZ1_ANIMATED_TILES_SIZE);
  // Fill visual frames with distinct markers
  dummyArt.fill(0x55, 0x0780, 0x0780 + 384); // Frame 5: value 5
  dummyArt.fill(0x22, 0x0300, 0x0300 + 384); // Frame 2: value 2

  const dummyWaterArt = new Uint8Array(AIZ1_ANIMATED_WATER_SIZE);
  dummyWaterArt.fill(0x11, 0x0000, 0x0000 + 192); // Frame 0: value 1

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(dummyArt, dummyWaterArt);

  // 10 frames with dynamicResizeRoutine = 0
  for (let f = 0; f < 10; f++) {
    const updated = animator.update(tiles, 0, false);
    assert.equal(updated, false);
    assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 0);
    assert.equal(tiles[AIZ1_ANIMATED_TILES_RIGHT_TILE * 64], 0);
    assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 0);
  }

  // 10 frames with bossFlag = true
  for (let f = 0; f < 10; f++) {
    const updated = animator.update(tiles, 2, true);
    assert.equal(updated, false);
    assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 0);
    assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 0);
  }

  // Activate with dynamicResizeRoutine = 2
  const updated = animator.update(tiles, 2, false);
  assert.equal(updated, true);
  // All three strips copied initial frame:
  // Left strip got Frame 5 (value 5)
  assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 5);
  // Right strip got Frame 2 (value 2)
  assert.equal(tiles[AIZ1_ANIMATED_TILES_RIGHT_TILE * 64], 2);
  // Waterfall strip got Frame 0 (value 1)
  assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 1);
});

test('AT-2: Script 1 temporal progression (79 frames wait, then step 1 with duration 5)', () => {
  const dummyArt = new Uint8Array(AIZ1_ANIMATED_TILES_SIZE);
  dummyArt.fill(0x55, 0x0780, 0x0780 + 384); // Step 0 / Frame 5: value 5
  dummyArt.fill(0x44, 0x0600, 0x0600 + 384); // Step 1 / Frame 4: value 4

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(dummyArt);

  // Frame 1: Activation
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script1Step, 0);
  assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 5);

  // Next 79 frames: timer counts down from 79 to 0
  for (let i = 0; i < 79; i++) {
    const updated = animator.update(tiles, 2, false);
    // Script 1 does not update during its 79 frames of step 0
    if (updated) {
      // If updated, it was only Script 2 or Script 3
      assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 5);
    }
  }

  // Frame 81: Step 0 timer expires, advances to Step 1
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script1Step, 1);
  assert.equal(animator.state.script1Timer, SCRIPT_1_STEPS[1]!.durationFrames);
  // Now left strip has Frame 4 (value 4)
  assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 4);
});

test('AT-3: Script 2 temporal progression (5 frames wait, then step 1 with duration 5)', () => {
  const dummyArt = new Uint8Array(AIZ1_ANIMATED_TILES_SIZE);
  dummyArt.fill(0x22, 0x0300, 0x0300 + 384); // Step 0 / Frame 2: value 2
  dummyArt.fill(0x33, 0x0480, 0x0480 + 384); // Step 1 / Frame 3: value 3

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(dummyArt);

  // Frame 1: Activation (step 0, value 2)
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script2Step, 0);
  assert.equal(tiles[AIZ1_ANIMATED_TILES_RIGHT_TILE * 64], 2);

  // Next 5 frames: countdown
  for (let i = 0; i < 5; i++) {
    animator.update(tiles, 2, false);
  }

  // Frame 7: advances to step 1 (value 3)
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script2Step, 1);
  assert.equal(animator.state.script2Timer, SCRIPT_2_STEPS[1]!.durationFrames);
  assert.equal(tiles[AIZ1_ANIMATED_TILES_RIGHT_TILE * 64], 3);
});

test('AT-4: Script 1 cyclic loop returns to Step 0 after Step 8', () => {
  const dummyArt = new Uint8Array(AIZ1_ANIMATED_TILES_SIZE);
  dummyArt.fill(0x55, 0x0780, 0x0780 + 384);

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(dummyArt);
  animator.update(tiles, 2, false);

  // Total cycle of Script 1 is 181 frames
  // (79 + 5 + 5 + 5 + 79 + 3 + 3 + 1 + 1)
  const totalScript1Frames = SCRIPT_1_STEPS.reduce((sum, s) => sum + s.durationFrames + 1, 0);

  for (let i = 0; i < totalScript1Frames; i++) {
    animator.update(tiles, 2, false);
  }

  // Should have wrapped back to Step 0
  assert.equal(animator.state.script1Step, 0);
  assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 5);
});

test('AT-5: Continuous non-overlapping VRAM tile coverage (30 tiles total)', () => {
  assert.equal(AIZ1_ANIMATED_TILES_LEFT_TILE, 742);
  assert.equal(AIZ1_ANIMATED_TILES_RIGHT_TILE, 754);
  assert.equal(AIZ1_ANIMATED_WATER_TILE, 766);
  assert.equal(AIZ1_ANIMATED_TILES_COUNT, 24);
  assert.equal(AIZ1_ANIMATED_WATER_COUNT, 6);
  assert.equal(AIZ1_ANIMATED_TILES_TOTAL_COUNT, 30);

  // Faixa 1: tiles 742..753 (384 bytes VRAM $5CC0..$5E3F)
  const leftEnd = AIZ1_ANIMATED_TILES_LEFT_TILE + TILES_PER_STRIP;
  assert.equal(leftEnd, AIZ1_ANIMATED_TILES_RIGHT_TILE);

  // Faixa 2: tiles 754..765 (384 bytes VRAM $5E40..$5FBF)
  const rightEnd = AIZ1_ANIMATED_TILES_RIGHT_TILE + TILES_PER_STRIP;
  assert.equal(rightEnd, AIZ1_ANIMATED_WATER_TILE);

  // Faixa 3: tiles 766..771 (192 bytes VRAM $5FC0..$607F)
  const waterEnd = AIZ1_ANIMATED_WATER_TILE + WATER_TILES_PER_STRIP;
  assert.equal(waterEnd - AIZ1_ANIMATED_TILES_LEFT_TILE, 30);
  assert.equal((waterEnd - AIZ1_ANIMATED_TILES_LEFT_TILE) * 32, 960); // 960 bytes in VRAM ($5CC0..$607F)
});

test('AT-6: Script 3 temporal progression (Waterfall, 8 frames wait, then step 1 with duration 4)', () => {
  const dummyWaterArt = new Uint8Array(AIZ1_ANIMATED_WATER_SIZE);
  dummyWaterArt.fill(0x11, 0x0000, 0x0000 + 192); // Step 0 / Frame 0: value 1
  dummyWaterArt.fill(0x66, 0x00c0, 0x00c0 + 192); // Step 1 / Frame 1: value 6

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(undefined, dummyWaterArt);

  // Frame 1: Activation (step 0, timer 8)
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script3Step, 0);
  assert.equal(animator.state.script3Timer, 8);
  assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 1);

  // Next 7 frames: timer counts down from 8 to 1 (docs/specs/level/animated-tiles.md:283-285)
  for (let i = 0; i < 7; i++) {
    animator.update(tiles, 2, false);
  }
  assert.equal(animator.state.script3Timer, 1);
  assert.equal(animator.state.script3Step, 0);
  assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 1);

  // Frame 9 (quadro 8 in 0-based test sequence): timer decrements to 0
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script3Timer, 0);
  assert.equal(animator.state.script3Step, 0);

  // Frame 10 (quadro 9 in spec): timer expires (< 0), advances to step 1 (docs/specs/level/animated-tiles.md:286-291)
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script3Step, 1);
  assert.equal(animator.state.script3Timer, SCRIPT_3_STEPS[1]!.durationFrames);
  assert.equal(animator.state.script3Timer, 4);
  // Waterfall strip now has Frame 1 (value 6)
  assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 6);
});

test('AT-7: Script 3 cyclic loop returns to Step 0 after Step 7', () => {
  const dummyWaterArt = new Uint8Array(AIZ1_ANIMATED_WATER_SIZE);
  dummyWaterArt.fill(0x11, 0x0000, 0x0000 + 192); // Frame 0: value 1
  dummyWaterArt.fill(0x77, 0x00c0, 0x00c0 + 192); // Step 7 / Frame 1: value 7

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(undefined, dummyWaterArt);
  animator.update(tiles, 2, false);

  // Advance through steps until step 7 with timer 0
  // Steps 0..6:
  // Step 0: 8 frames + 1 (9 frames)
  // Step 1: 4 frames + 1 (5 frames)
  // Step 2: 4 frames + 1 (5 frames)
  // Step 3: 4 frames + 1 (5 frames)
  // Step 4: 8 frames + 1 (9 frames)
  // Step 5: 4 frames + 1 (5 frames)
  // Step 6: 4 frames + 1 (5 frames)
  // Total frames to reach start of step 7 = 9 + 5 + 5 + 5 + 9 + 5 + 5 = 43 frames
  for (let i = 0; i < 43; i++) {
    animator.update(tiles, 2, false);
  }
  assert.equal(animator.state.script3Step, 7);

  // Step 7 has duration 4 (timer starts at 4, takes 4 frames to reach 0)
  for (let i = 0; i < 4; i++) {
    animator.update(tiles, 2, false);
  }
  assert.equal(animator.state.script3Step, 7);
  assert.equal(animator.state.script3Timer, 0);

  // AT-7 action: 1 frame of update at timer 0 (docs/specs/level/animated-tiles.md:292-298)
  animator.update(tiles, 2, false);
  assert.equal(animator.state.script3Step, 0);
  assert.equal(animator.state.script3Timer, 8);
  assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 1);
});

test('Script 3 complete 40-frame cycle wraps correctly', () => {
  const dummyWaterArt = new Uint8Array(AIZ1_ANIMATED_WATER_SIZE);
  dummyWaterArt.fill(0x11, 0x0000, 0x0000 + 192);

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(undefined, dummyWaterArt);
  animator.update(tiles, 2, false);

  // Total frames in cycle: sum of (durationFrames + 1) for each step
  const totalScript3Frames = SCRIPT_3_STEPS.reduce((sum, s) => sum + s.durationFrames + 1, 0);
  assert.equal(totalScript3Frames, 48); // 8 steps: (8+1) + (4+1)*3 + (8+1) + (4+1)*3 = 9 + 15 + 9 + 15 = 48 frame ticks

  for (let i = 0; i < totalScript3Frames; i++) {
    animator.update(tiles, 2, false);
  }

  assert.equal(animator.state.script3Step, 0);
  assert.equal(tiles[AIZ1_ANIMATED_WATER_TILE * 64], 1);
});
