import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import { STATUS2_LIGHTNING_SHIELD } from '../state/types.ts';
import {
  END_OF_LIST_X,
  RESPAWN_DESTROYED_BIT,
  RING_SPARKLE_TOTAL_FRAMES,
  RING_STATUS_ATTRACTED,
  RING_STATUS_COLLECTED,
  createObjectManagerState,
  createRingManagerState,
  decodeObjectEntry,
  destroyObjectSlot,
  loadRings,
  loadSprites,
  parseObjectList,
  parseRingList,
  stepAttractedRings,
  testRingCollisions,
  unloadObjectSlot,
  type LevelObjectPlacement,
  type RingPlacement,
} from './index.ts';

// Test vectors OBJ-1 to OBJ-5 from docs/specs/level/objects.md:146-152

test('OBJ-1: Decodes 6-byte ROM object entry ($0200, $0120, $05, $02)', () => {
  // Words in ROM: $0200 (X = 512), $0120 (Y = 288, no flip), $05 (ID = 5), $02 (Subtype = 2), followed by $FFFF
  const romBytes = new Uint8Array([0x02, 0x00, 0x01, 0x20, 0x05, 0x02, 0xff, 0xff]);
  const out: LevelObjectPlacement = {
    x: 0,
    y: 0,
    hFlip: true,
    vFlip: true,
    objectId: 0,
    subtype: 0,
  };

  const ok = decodeObjectEntry(romBytes, 0, out);
  assert.equal(ok, true);
  assert.equal(out.x, 512);
  assert.equal(out.y, 288);
  assert.equal(out.objectId, 5);
  assert.equal(out.subtype, 2);
  assert.equal(out.hFlip, false);
  assert.equal(out.vFlip, false);

  // Also test H-flip (bit 12 = $1000) and V-flip (bit 13 = $2000)
  const flippedBytes = new Uint8Array([0x02, 0x00, 0x31, 0x20, 0x05, 0x02]);
  decodeObjectEntry(flippedBytes, 0, out);
  assert.equal(out.y, 288);
  assert.equal(out.hFlip, true);
  assert.equal(out.vFlip, true);
});

test('OBJ-2: Previously destroyed object (Object_respawn_table[10] = $80) is not allocated in Dynamic_object_RAM', () => {
  const manager = createObjectManagerState();
  manager.respawnTableKeep = true;
  manager.respawnTable[10] = RESPAWN_DESTROYED_BIT; // $80

  const objects: LevelObjectPlacement[] = [
    {
      x: 512,
      y: 288,
      hFlip: false,
      vFlip: false,
      objectId: 5,
      subtype: 2,
      respawnIndex: 10,
    },
  ];

  // Camera at X = 400 -> window [272, 1040] covers X = 512
  loadSprites(manager, objects, 400);

  assert.equal(manager.activeCount, 0, 'destroyed object must not be allocated');
  assert.equal(manager.slotActive[0], 0);
});

test('Load_Sprites sliding window [Camera_X_pos - $80, Camera_X_pos + $280] and destruction persistence', () => {
  const romBytes = new Uint8Array([
    0x01, 0x00, 0x00, 0x80, 0x01, 0x00, // idx 0: X = 256, Y = 128, ID = 1
    0x02, 0x00, 0x01, 0x20, 0x05, 0x02, // idx 1: X = 512, Y = 288, ID = 5
    0x05, 0x00, 0x00, 0xa0, 0x07, 0x01, // idx 2: X = 1280, Y = 160, ID = 7
    0xff, 0xff, // terminator
  ]);
  const objects = parseObjectList(romBytes);
  assert.equal(objects.length, 3);

  const manager = createObjectManagerState();

  // Initial frame at cameraX = 300 -> window [172, 940] spawns idx 0 (256) and idx 1 (512), not idx 2 (1280)
  loadSprites(manager, objects, 300);
  assert.equal(manager.activeCount, 2);
  assert.equal(manager.slotX[0], 256);
  assert.equal(manager.slotX[1], 512);

  // Destroy idx 0 (badnik defeated) and unload idx 1 (walked away without destroying)
  destroyObjectSlot(manager, 0);
  unloadObjectSlot(manager, 1);
  assert.equal(manager.respawnTable[0], 0x80, 'destroyed badnik keeps bit 7 set');
  assert.equal(manager.respawnTable[1], 0x00, 'unloaded object clears bit 7');

  // Move camera forward to X = 700 -> window [572, 1340] spawns idx 2 (1280)
  loadSprites(manager, objects, 700);
  assert.equal(manager.activeCount, 1);
  assert.equal(manager.slotObjectId[0], 7);

  // Move camera back left to X = 300 -> idx 1 (512) respawns, but destroyed idx 0 (256) does NOT respawn
  unloadObjectSlot(manager, 0);
  loadSprites(manager, objects, 300);
  assert.equal(manager.activeCount, 1);
  assert.equal(manager.slotX[0], 512);
});

test('OBJ-3: Normal ring collection increments ring_count, enqueues 24-frame sparkle, and alternates sfx_Ring channel', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  state.ringCount = 10;

  const rings: RingPlacement[] = [
    { x: 104, y: 102 }, // inside player 16x16 collection box
    { x: 250, y: 100 }, // far away
  ];
  const manager = createRingManagerState();

  loadRings(manager, rings, 50);
  const collected = testRingCollisions(manager, rings, state, 0);

  assert.equal(collected, 1);
  assert.equal(state.ringCount, 11, 'Ring_count incremented from 10 to 11');
  assert.equal(manager.ringStatusTable[0], RING_STATUS_COLLECTED);
  assert.equal(manager.consumptionCount, 1, 'ring added to Ring_consumption_table');
  assert.equal(manager.consumptionRingIndex[0], 0);
  assert.equal(manager.consumptionTimer[0], RING_SPARKLE_TOTAL_FRAMES);
  assert.equal(manager.consumptionStep[0], 0);
  assert.equal(manager.sfxRingCount, 1, 'sfx_Ring triggered');

  // Advance 23 frames: sparkle steps through 0 -> 1 -> 2 -> 3 (6 frames per step)
  for (let f = 0; f < 23; f += 1) {
    loadRings(manager, rings, 50);
  }
  assert.equal(manager.consumptionCount, 1);
  assert.equal(manager.consumptionStep[0], 3, 'on 4th sparkle step at frame 23');
  assert.equal(manager.consumptionTimer[0], 1);

  // Frame 24 completes the sparkle animation and frees the consumption entry
  loadRings(manager, rings, 50);
  assert.equal(manager.consumptionCount, 0, 'consumption slot freed after 24 frames');
});

test('OBJ-4: Lightning Shield (Status_LtngShield) attracts rings within 128x128 box toward player', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  state.ringCount = 5;
  state.setPlayerStatusSecondary(0, STATUS2_LIGHTNING_SHIELD);

  // Ring at 40 pixels distance (outside normal collection box, inside ±64 px magnetic box)
  const rings: RingPlacement[] = [{ x: 140, y: 100 }];
  const manager = createRingManagerState();

  loadRings(manager, rings, 50);
  const immediate = testRingCollisions(manager, rings, state, 0);

  assert.equal(immediate, 0, 'not yet touching player');
  assert.equal(manager.ringStatusTable[0], RING_STATUS_ATTRACTED, 'converted to attracted ring');
  assert.equal(manager.attractedCount, 1);

  // Step attracted ring physics until it reaches the player and is collected
  for (let frame = 0; frame < 30; frame += 1) {
    stepAttractedRings(manager, state, 0);
  }

  assert.equal(manager.attractedCount, 0, 'attracted ring reached player');
  assert.equal(state.ringCount, 6, 'collected upon reaching player');
  assert.equal(manager.ringStatusTable[0], RING_STATUS_COLLECTED);
});

test('OBJ-5: End of ring list marker (X = $FFFF) stops ring scanning immediately', () => {
  const romBytes = new Uint8Array([
    0x00, 0x60, 0x00, 0x80, // Ring 0: X = 96, Y = 128
    0x00, 0x80, 0x00, 0x80, // Ring 1: X = 128, Y = 128
    0xff, 0xff, 0x00, 0x00, // End-of-list sentinel X = $FFFF
    0x00, 0x90, 0x00, 0x80, // Trailing garbage past $FFFF must never be read
  ]);

  const parsed = parseRingList(romBytes);
  assert.equal(parsed.length, 2, 'parseRingList stops at X = $FFFF');

  // Also verify loadRings and testRingCollisions stop if an array contains an explicit END_OF_LIST_X entry
  const ringsWithSentinel: RingPlacement[] = [
    { x: 96, y: 128 },
    { x: END_OF_LIST_X, y: 128 },
    { x: 100, y: 128 },
  ];
  const manager = createRingManagerState();
  const state = new CoreState();
  initPlayerState(state, 0, 100, 128);

  loadRings(manager, ringsWithSentinel, 0);
  assert.equal(manager.ringEndIndex, 1, 'window scan stops immediately at X = $FFFF');

  const collected = testRingCollisions(manager, ringsWithSentinel, state, 0);
  assert.equal(collected, 1, 'only Ring 0 before sentinel is evaluated and collected');
});

test('Load_Rings sliding window [Camera_X_pos - 8, Camera_X_pos + $150], 100-ring 1-UP, and invulnerability lockout', () => {
  const rings: RingPlacement[] = [
    { x: 90, y: 100 }, // before cameraX - 8 when cameraX = 100 (minX = 92)
    { x: 92, y: 100 }, // exactly at cameraX - 8
    { x: 436, y: 100 }, // exactly at cameraX + $150 (100 + 336 = 436)
    { x: 437, y: 100 }, // past cameraX + $150
  ];
  const manager = createRingManagerState();

  loadRings(manager, rings, 100);
  assert.equal(manager.ringStartIndex, 1, 'starts at first ring with X >= Camera_X_pos - 8');
  assert.equal(manager.ringEndIndex, 3, 'ends at first ring with X > Camera_X_pos + $150');

  // Slide camera left to X = 80 (window [72, 416]): includes ring 0, excludes ring 2
  loadRings(manager, rings, 80);
  assert.equal(manager.ringStartIndex, 0);
  assert.equal(manager.ringEndIndex, 2);

  // Post-hit invulnerability timer >= 90 blocks collection
  const state = new CoreState();
  initPlayerState(state, 0, 92, 100);
  state.ringCount = 99;
  state.lifeCount = 3;
  state.setPlayerInvulnerabilityTimer(0, 90);
  assert.equal(testRingCollisions(manager, rings, state, 0), 0);
  assert.equal(state.ringCount, 99);

  // When invulnerability timer drops to 89, collecting the 100th ring grants an extra life
  state.setPlayerInvulnerabilityTimer(0, 89);
  assert.equal(testRingCollisions(manager, rings, state, 0), 2);
  assert.equal(state.ringCount, 101);
  assert.equal(state.lifeCount, 4, 'extra life granted at 100 rings');
});
