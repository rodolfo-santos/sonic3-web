// Unit tests for Angel Island Zone Act 1 Animated Tiles (AT-1..AT-5).
// Clean-room specification: docs/specs/level/animated-tiles.md:174-219.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIZ1AnimatedTiles,
  AIZ1_ANIMATED_TILES_COUNT,
  AIZ1_ANIMATED_TILES_LEFT_TILE,
  AIZ1_ANIMATED_TILES_RIGHT_TILE,
  AIZ1_ANIMATED_TILES_SIZE,
  SCRIPT_1_STEPS,
  SCRIPT_2_STEPS,
  TILES_PER_STRIP,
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

  const tiles = new Uint8Array(1000 * 64);
  const animator = new AIZ1AnimatedTiles(dummyArt);

  // 10 frames with dynamicResizeRoutine = 0
  for (let f = 0; f < 10; f++) {
    const updated = animator.update(tiles, 0, false);
    assert.equal(updated, false);
    assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 0);
    assert.equal(tiles[AIZ1_ANIMATED_TILES_RIGHT_TILE * 64], 0);
  }

  // 10 frames with bossFlag = true
  for (let f = 0; f < 10; f++) {
    const updated = animator.update(tiles, 2, true);
    assert.equal(updated, false);
    assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 0);
  }

  // Activate with dynamicResizeRoutine = 2
  const updated = animator.update(tiles, 2, false);
  assert.equal(updated, true);
  // Both strips copied initial frame:
  // Left strip got Frame 5 (value 5)
  assert.equal(tiles[AIZ1_ANIMATED_TILES_LEFT_TILE * 64], 5);
  // Right strip got Frame 2 (value 2)
  assert.equal(tiles[AIZ1_ANIMATED_TILES_RIGHT_TILE * 64], 2);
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
      // If updated, it was only Script 2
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

test('AT-5: Continuous non-overlapping VRAM tile coverage (24 tiles total)', () => {
  assert.equal(AIZ1_ANIMATED_TILES_LEFT_TILE, 742);
  assert.equal(AIZ1_ANIMATED_TILES_RIGHT_TILE, 754);
  assert.equal(AIZ1_ANIMATED_TILES_COUNT, 24);

  const leftEnd = AIZ1_ANIMATED_TILES_LEFT_TILE + TILES_PER_STRIP;
  assert.equal(leftEnd, AIZ1_ANIMATED_TILES_RIGHT_TILE);

  const rightEnd = AIZ1_ANIMATED_TILES_RIGHT_TILE + TILES_PER_STRIP;
  assert.equal(rightEnd - AIZ1_ANIMATED_TILES_LEFT_TILE, 24);
});
