// Level ring and dynamic object lifecycle management (Load_Rings, Test_Ring_Collisions, Load_Sprites).
// Matches docs/specs/level/objects.md (sonic3k.asm:18254-18570, 37433-37650@73de97c).
// Pure 32-bit fixed-point / integer arithmetic (ADR-0019) and zero heap allocations in the frame loop (ADR-0016).
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  getCosine,
  getSine,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftLeft32,
  shiftRightArithmetic16,
  shiftRightLogical16,
  speedToPositionDelta,
  sub16,
  wrap16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import { STATUS2_LIGHTNING_SHIELD } from '../state/types.ts';

export interface RingTerrainCollision {
  findFloor(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void;
  findCeiling?(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void;
  findWall?(
    x: number,
    y: number,
    solid: SolidPath | number,
    out: CollisionResult,
    direction?: WallDirection,
  ): void;
}

export const END_OF_LIST_X = 0xffff;

// Ring sliding window offsets relative to Camera_X_pos (docs/specs/level/objects.md:86-87)
export const RING_WINDOW_BACK_OFFSET = 0x0008; // -8 pixels
export const RING_WINDOW_FRONT_OFFSET = 0x0150; // +336 pixels

// Ring collision and magnetic attraction bounding boxes (docs/specs/level/objects.md:88-90)
export const RING_COLLECT_HALF_SIZE = 8; // 16x16 px box around center (±8 px)
export const RING_MAGNET_HALF_SIZE = 64; // 128x128 px magnetic box centered on player (±64 px)
export const RING_SPARKLE_STEPS = 4;
export const RING_SPARKLE_STEP_FRAMES = 6;
export const RING_SPARKLE_TOTAL_FRAMES = 24; // 4 steps x 6 frames = 24 frames
export const RING_INVULNERABILITY_LOCKOUT = 90; // >= 90 frames post-hit blocks collection
export const EXTRA_LIFE_RING_THRESHOLD = 100;
export const EXTRA_LIFE_RING_THRESHOLD_2 = 200;
export const MAX_RING_COUNT = 999;
export const MAX_SCORE_TENS = 999999;
export const EXTRA_LIFE_SCORE_STEP = 5000;

// Magnetic ring acceleration in 8.8 subpixels/frame^2 (docs/specs/player/shields-powerups.md:80-81)
export const ATTRACTED_RING_ACCEL_STRONG = 0x00c0; // 192 subpixels/frame^2 when moving away (4x)
export const ATTRACTED_RING_ACCEL_WEAK = 0x0030; // 48 subpixels/frame^2 when moving toward (base)

// Bouncing rings (Obj_Bouncing_Ring, docs/specs/objects/aiz1-badniks-damage.md:108-110, 316-333)
export const MAX_BOUNCING_RINGS = 32;
export const BOUNCING_RING_LIFETIME = 255;
export const BOUNCING_RING_GRAVITY = 0x0018;
export const BOUNCING_RING_HALF_SIZE = 6;

const _ringFloorScratch: CollisionResult = { dist: 0, angle: 0 };

// Dynamic object sliding window offsets relative to Camera_X_pos (docs/specs/level/objects.md:83-85)
export const OBJECT_WINDOW_BACK_OFFSET = 0x0080; // -128 pixels
export const OBJECT_WINDOW_FRONT_OFFSET = 0x0280; // +640 pixels
export const OBJECT_RESPAWN_TABLE_SIZE = 768; // $300 bytes at $FFD800
export const RESPAWN_DESTROYED_BIT = 0x80; // bit 7 in Object_respawn_table
export const MAX_DYNAMIC_OBJECTS = 87; // Dynamic_object_RAM slots 3..89
export const MAX_CONSUMING_RINGS = 64;
export const MAX_ATTRACTED_RINGS = 64;
export const MAX_LEVEL_RINGS = 1024;

// Supports both RAM_MAP bit 5 (STATUS2_LIGHTNING_SHIELD = $20) and bit 1 ($02 in objects.md:129)
export const STATUS_LTNG_SHIELD_MASK = STATUS2_LIGHTNING_SHIELD | 0x02;

export const RING_STATUS_UNCOLLECTED = 0;
export const RING_STATUS_COLLECTED = 1;
export const RING_STATUS_ATTRACTED = 2;

export interface RingPlacement {
  x: number;
  y: number;
}

export interface LevelObjectPlacement {
  x: number;
  y: number;
  hFlip: boolean;
  vFlip: boolean;
  objectId: number;
  subtype: number;
  respawnIndex?: number;
}

export interface RingManagerState {
  readonly ringStatusTable: Uint8Array;
  ringStartIndex: number;
  ringEndIndex: number;
  initialized: boolean;

  consumptionCount: number;
  readonly consumptionRingIndex: Int16Array;
  readonly consumptionTimer: Uint8Array;
  readonly consumptionStep: Uint8Array;
  readonly consumptionSubTimer: Uint8Array;

  attractedCount: number;
  readonly attractedActive: Uint8Array;
  readonly attractedRingIndex: Int16Array;
  readonly attractedXPos: Int32Array;
  readonly attractedYPos: Int32Array;
  readonly attractedXVel: Int16Array;
  readonly attractedYVel: Int16Array;

  bouncingCount: number;
  ringSpillAnimCounter: number;
  ringSpillAnimFrame: number;
  readonly bouncingActive: Uint8Array;
  readonly bouncingXPos: Int32Array;
  readonly bouncingYPos: Int32Array;
  readonly bouncingXVel: Int16Array;
  readonly bouncingYVel: Int16Array;

  sfxRingCount: number;
  sfxRingChannel: number;
}

export interface ObjectManagerState {
  readonly respawnTable: Uint8Array;
  respawnTableKeep: boolean;
  loadRoutine: number;
  loadIndexBack: number;
  loadIndexFront: number;
  lastCameraX: number;

  activeCount: number;
  readonly slotActive: Uint8Array;
  readonly slotX: Int16Array;
  readonly slotY: Int16Array;
  readonly slotHFlip: Uint8Array;
  readonly slotVFlip: Uint8Array;
  readonly slotObjectId: Uint8Array;
  readonly slotSubtype: Uint8Array;
  readonly slotRespawnIndex: Int16Array;
}

export function createRingManagerState(): RingManagerState {
  return {
    ringStatusTable: new Uint8Array(MAX_LEVEL_RINGS),
    ringStartIndex: 0,
    ringEndIndex: 0,
    initialized: false,

    consumptionCount: 0,
    consumptionRingIndex: new Int16Array(MAX_CONSUMING_RINGS),
    consumptionTimer: new Uint8Array(MAX_CONSUMING_RINGS),
    consumptionStep: new Uint8Array(MAX_CONSUMING_RINGS),
    consumptionSubTimer: new Uint8Array(MAX_CONSUMING_RINGS),

    attractedCount: 0,
    attractedActive: new Uint8Array(MAX_ATTRACTED_RINGS),
    attractedRingIndex: new Int16Array(MAX_ATTRACTED_RINGS),
    attractedXPos: new Int32Array(MAX_ATTRACTED_RINGS),
    attractedYPos: new Int32Array(MAX_ATTRACTED_RINGS),
    attractedXVel: new Int16Array(MAX_ATTRACTED_RINGS),
    attractedYVel: new Int16Array(MAX_ATTRACTED_RINGS),

    bouncingCount: 0,
    ringSpillAnimCounter: 0,
    ringSpillAnimFrame: 0,
    bouncingActive: new Uint8Array(MAX_BOUNCING_RINGS),
    bouncingXPos: new Int32Array(MAX_BOUNCING_RINGS),
    bouncingYPos: new Int32Array(MAX_BOUNCING_RINGS),
    bouncingXVel: new Int16Array(MAX_BOUNCING_RINGS),
    bouncingYVel: new Int16Array(MAX_BOUNCING_RINGS),

    sfxRingCount: 0,
    sfxRingChannel: 0,
  };
}

export function resetRingManagerState(manager: RingManagerState): void {
  manager.ringStatusTable.fill(0);
  manager.ringStartIndex = 0;
  manager.ringEndIndex = 0;
  manager.initialized = false;
  manager.consumptionCount = 0;
  manager.consumptionRingIndex.fill(0);
  manager.consumptionTimer.fill(0);
  manager.consumptionStep.fill(0);
  manager.consumptionSubTimer.fill(0);
  manager.attractedCount = 0;
  manager.attractedActive.fill(0);
  manager.attractedRingIndex.fill(0);
  manager.attractedXPos.fill(0);
  manager.attractedYPos.fill(0);
  manager.attractedXVel.fill(0);
  manager.attractedYVel.fill(0);
  manager.bouncingCount = 0;
  manager.ringSpillAnimCounter = 0;
  manager.ringSpillAnimFrame = 0;
  manager.bouncingActive.fill(0);
  manager.bouncingXPos.fill(0);
  manager.bouncingYPos.fill(0);
  manager.bouncingXVel.fill(0);
  manager.bouncingYVel.fill(0);
  manager.sfxRingCount = 0;
  manager.sfxRingChannel = 0;
}

// Decodes a 4-byte ring entry from RingLocPtrs (big-endian X and Y words).
// Returns false if the end-of-list marker ($FFFF) is reached or buffer ends (OBJ-5).
export function decodeRingEntry(
  bytes: Uint8Array,
  byteOffset: number,
  out: RingPlacement,
): boolean {
  if (add16(byteOffset, 4) > bytes.length) {
    out.x = END_OF_LIST_X;
    out.y = 0;
    return false;
  }

  const x =
    (shiftLeft16(bytes[byteOffset] ?? 0, 8) | (bytes[add16(byteOffset, 1)] ?? 0)) & 0xffff;
  if (x === END_OF_LIST_X) {
    out.x = END_OF_LIST_X;
    out.y = 0;
    return false;
  }

  const y =
    (shiftLeft16(bytes[add16(byteOffset, 2)] ?? 0, 8) | (bytes[add16(byteOffset, 3)] ?? 0)) &
    0x0fff;
  out.x = x;
  out.y = y;
  return true;
}

// Initialization-time helper to parse a ROM ring table terminated by X = $FFFF (OBJ-5).
export function parseRingList(bytes: Uint8Array): RingPlacement[] {
  const result: RingPlacement[] = [];
  let offset = 0;
  while (add16(offset, 2) <= bytes.length) {
    const x =
      (shiftLeft16(bytes[offset] ?? 0, 8) | (bytes[add16(offset, 1)] ?? 0)) & 0xffff;
    if (x === END_OF_LIST_X) {
      break;
    }
    if (add16(offset, 4) > bytes.length) {
      break;
    }
    const y =
      (shiftLeft16(bytes[add16(offset, 2)] ?? 0, 8) | (bytes[add16(offset, 3)] ?? 0)) & 0x0fff;
    result.push({ x, y });
    offset = add16(offset, 4);
  }
  return result;
}

// Decodes a 6-byte object entry from SpriteLocPtrs (docs/specs/level/objects.md section 1, OBJ-1).
// Returns false when X == $FFFF or out of bounds.
export function decodeObjectEntry(
  bytes: Uint8Array,
  byteOffset: number,
  out: LevelObjectPlacement,
): boolean {
  if (add16(byteOffset, 2) > bytes.length) {
    out.x = END_OF_LIST_X;
    return false;
  }

  const x =
    (shiftLeft16(bytes[byteOffset] ?? 0, 8) | (bytes[add16(byteOffset, 1)] ?? 0)) & 0xffff;
  if (x === END_OF_LIST_X) {
    out.x = END_OF_LIST_X;
    return false;
  }

  if (add16(byteOffset, 6) > bytes.length) {
    out.x = END_OF_LIST_X;
    return false;
  }

  const yWord =
    (shiftLeft16(bytes[add16(byteOffset, 2)] ?? 0, 8) | (bytes[add16(byteOffset, 3)] ?? 0)) &
    0xffff;
  out.x = x;
  out.y = yWord & 0x0fff;
  out.hFlip = (yWord & 0x1000) !== 0;
  out.vFlip = (yWord & 0x2000) !== 0;
  out.objectId = bytes[add16(byteOffset, 4)] ?? 0;
  out.subtype = bytes[add16(byteOffset, 5)] ?? 0;
  return true;
}

// Initialization-time helper to parse a ROM object table terminated by X = $FFFF.
export function parseObjectList(bytes: Uint8Array): LevelObjectPlacement[] {
  const result: LevelObjectPlacement[] = [];
  let offset = 0;
  let respawnIndex = 0;
  while (add16(offset, 2) <= bytes.length) {
    const x =
      (shiftLeft16(bytes[offset] ?? 0, 8) | (bytes[add16(offset, 1)] ?? 0)) & 0xffff;
    if (x === END_OF_LIST_X) {
      break;
    }
    if (add16(offset, 6) > bytes.length) {
      break;
    }
    const yWord =
      (shiftLeft16(bytes[add16(offset, 2)] ?? 0, 8) | (bytes[add16(offset, 3)] ?? 0)) &
      0xffff;
    result.push({
      x,
      y: yWord & 0x0fff,
      hFlip: (yWord & 0x1000) !== 0,
      vFlip: (yWord & 0x2000) !== 0,
      objectId: bytes[add16(offset, 4)] ?? 0,
      subtype: bytes[add16(offset, 5)] ?? 0,
      respawnIndex,
    });
    offset = add16(offset, 6);
    respawnIndex = add16(respawnIndex, 1);
  }
  return result;
}

function validRingCount(rings: readonly RingPlacement[]): number {
  let count = 0;
  while (count < rings.length) {
    const ring = rings[count];
    if (ring === undefined || ring.x === END_OF_LIST_X) {
      break;
    }
    count = add16(count, 1);
  }
  return count;
}

function stepRingConsumptionTable(manager: RingManagerState): void {
  let writeIdx = 0;
  const count = manager.consumptionCount;

  for (let i = 0; i < count; i = add16(i, 1)) {
    const nextTimer = sub16(manager.consumptionTimer[i] ?? 0, 1);
    if (nextTimer <= 0) {
      // Sparkle animation finished (all 4 steps x 6 frames = 24 frames elapsed): free slot
      continue;
    }

    let step = manager.consumptionStep[i] ?? 0;
    let subTimer = sub16(manager.consumptionSubTimer[i] ?? 0, 1);
    if (subTimer <= 0) {
      subTimer = RING_SPARKLE_STEP_FRAMES;
      if (step < sub16(RING_SPARKLE_STEPS, 1)) {
        step = add16(step, 1);
      }
    }

    manager.consumptionRingIndex[writeIdx] = manager.consumptionRingIndex[i] ?? 0;
    manager.consumptionTimer[writeIdx] = nextTimer;
    manager.consumptionStep[writeIdx] = step;
    manager.consumptionSubTimer[writeIdx] = subTimer;
    writeIdx = add16(writeIdx, 1);
  }

  manager.consumptionCount = writeIdx;
}

function enqueueRingConsumption(manager: RingManagerState, ringIndex: number): void {
  const idx = manager.consumptionCount;
  if (idx >= MAX_CONSUMING_RINGS) {
    return;
  }
  manager.consumptionRingIndex[idx] = ringIndex;
  manager.consumptionTimer[idx] = RING_SPARKLE_TOTAL_FRAMES;
  manager.consumptionStep[idx] = 0;
  manager.consumptionSubTimer[idx] = RING_SPARKLE_STEP_FRAMES;
  manager.consumptionCount = add16(idx, 1);
}

// Awards rings (capped at 999) and grants 1-UP at 100 and 200 rings via Extra_life_flags
// (GiveRing, docs/specs/objects/aiz1-badniks-damage.md:359-364).
export function giveRing(
  state: CoreState,
  amount = 1,
  manager?: RingManagerState,
): void {
  const curRings = state.ringCount;
  if (curRings < MAX_RING_COUNT) {
    let nextRings = add16(curRings, amount);
    if (nextRings > MAX_RING_COUNT) {
      nextRings = MAX_RING_COUNT;
    }
    state.ringCount = nextRings;

    if (nextRings >= EXTRA_LIFE_RING_THRESHOLD && (state.extraLifeFlags & 0x02) === 0) {
      state.extraLifeFlags = state.extraLifeFlags | 0x02;
      state.lifeCount = add16(state.lifeCount, 1) & 0xff;
    }
    if (nextRings >= EXTRA_LIFE_RING_THRESHOLD_2 && (state.extraLifeFlags & 0x04) === 0) {
      state.extraLifeFlags = state.extraLifeFlags | 0x04;
      state.lifeCount = add16(state.lifeCount, 1) & 0xff;
    }
  }

  if (manager !== undefined) {
    manager.sfxRingCount = add16(manager.sfxRingCount, 1);
    manager.sfxRingChannel = (manager.sfxRingChannel ^ 1) & 1;
  }
}

// Adds tens of points to Score (capped at 999999) and grants 1-UP every 50,000 pts
// (HUD_AddToScore, docs/specs/objects/aiz1-badniks-damage.md:354-358).
export function addToScore(state: CoreState, tensOfPoints: number): void {
  let nextScore = add32(state.score, tensOfPoints);
  if (nextScore > MAX_SCORE_TENS) {
    nextScore = MAX_SCORE_TENS;
  }
  state.score = nextScore;

  while (state.nextExtraLifeScore > 0 && state.score >= state.nextExtraLifeScore) {
    state.nextExtraLifeScore = add32(state.nextExtraLifeScore, EXTRA_LIFE_SCORE_STEP);
    state.lifeCount = add16(state.lifeCount, 1) & 0xff;
  }
}

function collectSingleRing(
  manager: RingManagerState,
  ringIndex: number,
  state: CoreState,
): void {
  manager.ringStatusTable[ringIndex] = RING_STATUS_COLLECTED;
  enqueueRingConsumption(manager, ringIndex);
  giveRing(state, 1, manager);
}

function spawnAttractedRing(
  manager: RingManagerState,
  ringIndex: number,
  ringX: number,
  ringY: number,
): void {
  manager.ringStatusTable[ringIndex] = RING_STATUS_ATTRACTED;
  for (let i = 0; i < MAX_ATTRACTED_RINGS; i = add16(i, 1)) {
    if ((manager.attractedActive[i] ?? 0) === 0) {
      manager.attractedActive[i] = 1;
      manager.attractedRingIndex[i] = ringIndex;
      manager.attractedXPos[i] = pixelToPosition(ringX);
      manager.attractedYPos[i] = pixelToPosition(ringY);
      manager.attractedXVel[i] = 0;
      manager.attractedYVel[i] = 0;
      manager.attractedCount = add16(manager.attractedCount, 1);
      return;
    }
  }
}

// Updates the active ring window [Camera_X_pos - 8, Camera_X_pos + $150] and steps
// the 24-frame (4 steps x 6 subframes) sparkle consumption table (Load_Rings, sonic3k.asm:18254-18475@73de97c).
export function loadRings(
  manager: RingManagerState,
  rings: readonly RingPlacement[],
  cameraX: number,
): void {
  const limit = validRingCount(rings);
  const minX = sub16(cameraX, RING_WINDOW_BACK_OFFSET);
  const maxX = add16(cameraX, RING_WINDOW_FRONT_OFFSET);

  if (!manager.initialized) {
    let startIdx = 0;
    while (startIdx < limit && (rings[startIdx]?.x ?? END_OF_LIST_X) < minX) {
      startIdx = add16(startIdx, 1);
    }

    let endIdx = startIdx;
    while (endIdx < limit && (rings[endIdx]?.x ?? END_OF_LIST_X) <= maxX) {
      endIdx = add16(endIdx, 1);
    }

    manager.ringStartIndex = startIdx;
    manager.ringEndIndex = endIdx;
    manager.initialized = true;
    return;
  }

  // Step active sparkle animations in Ring_consumption_table
  stepRingConsumptionTable(manager);

  // Slide Ring_start_addr_ROM to track Camera_X_pos - 8
  let startIdx = manager.ringStartIndex;
  while (startIdx > 0 && (rings[sub16(startIdx, 1)]?.x ?? 0) >= minX) {
    startIdx = sub16(startIdx, 1);
  }
  while (startIdx < limit && (rings[startIdx]?.x ?? END_OF_LIST_X) < minX) {
    startIdx = add16(startIdx, 1);
  }

  // Slide Ring_end_addr_ROM to track Camera_X_pos + $150
  let endIdx = manager.ringEndIndex;
  if (endIdx < startIdx) {
    endIdx = startIdx;
  }
  while (endIdx > startIdx && (rings[sub16(endIdx, 1)]?.x ?? 0) > maxX) {
    endIdx = sub16(endIdx, 1);
  }
  while (endIdx < limit && (rings[endIdx]?.x ?? END_OF_LIST_X) <= maxX) {
    endIdx = add16(endIdx, 1);
  }

  manager.ringStartIndex = startIdx;
  manager.ringEndIndex = endIdx;
}

// Tests player collection (16x16 box) and Lightning Shield attraction (128x128 box)
// across the active ring window [ringStartIndex, ringEndIndex) (Test_Ring_Collisions, sonic3k.asm:18502-18570@73de97c).
export function testRingCollisions(
  manager: RingManagerState,
  rings: readonly RingPlacement[],
  state: CoreState,
  slot = 0,
): number {
  if (state.playerInvulnerabilityTimer(slot) >= RING_INVULNERABILITY_LOCKOUT) {
    return 0;
  }

  const playerX = positionToPixel(state.playerXPos(slot));
  const playerY = positionToPixel(state.playerYPos(slot));
  const rawXRadius = state.playerXRadius(slot);
  const rawYRadius = state.playerYRadius(slot);
  const xRadius = rawXRadius > 0 ? rawXRadius : 8;
  const yRadius = rawYRadius > 0 ? rawYRadius : 16;
  const collectHalfW = add16(xRadius, RING_COLLECT_HALF_SIZE);
  const collectHalfH = add16(yRadius, RING_COLLECT_HALF_SIZE);
  const hasLightningShield =
    (state.playerStatusSecondary(slot) & STATUS_LTNG_SHIELD_MASK) !== 0;

  let collectedNow = 0;
  const startIdx = manager.ringStartIndex;
  const endIdx = manager.ringEndIndex;

  for (let i = startIdx; i < endIdx; i = add16(i, 1)) {
    const ring = rings[i];
    if (ring === undefined || ring.x === END_OF_LIST_X) {
      break;
    }

    if ((manager.ringStatusTable[i] ?? 0) !== RING_STATUS_UNCOLLECTED) {
      continue;
    }

    const dx = abs16(sub16(ring.x, playerX));
    const dy = abs16(sub16(ring.y, playerY));

    if (dx <= collectHalfW && dy <= collectHalfH) {
      collectSingleRing(manager, i, state);
      collectedNow = add16(collectedNow, 1);
      continue;
    }

    if (hasLightningShield && dx <= RING_MAGNET_HALF_SIZE && dy <= RING_MAGNET_HALF_SIZE) {
      spawnAttractedRing(manager, i, ring.x, ring.y);
    }
  }

  return collectedNow;
}

function spawnBouncingRingRaw(
  manager: RingManagerState,
  xPos: number,
  yPos: number,
  xVel: number,
  yVel: number,
): boolean {
  for (let i = 0; i < MAX_BOUNCING_RINGS; i = add16(i, 1)) {
    if ((manager.bouncingActive[i] ?? 0) === 0) {
      manager.bouncingActive[i] = 1;
      manager.bouncingXPos[i] = xPos;
      manager.bouncingYPos[i] = yPos;
      manager.bouncingXVel[i] = xVel;
      manager.bouncingYVel[i] = yVel;
      manager.bouncingCount = add16(manager.bouncingCount, 1);
      return true;
    }
  }
  return false;
}

// Spills up to 32 bouncing rings symmetrically around the player on hit and zeroes ringCount/extraLifeFlags
// (Obj_Bouncing_Ring init, docs/specs/objects/aiz1-badniks-damage.md:318-325).
export function spillRings(
  manager: RingManagerState,
  state: CoreState,
  slot = 0,
): number {
  const ringCount = state.ringCount;
  if (ringCount <= 0) {
    return 0;
  }

  const count = ringCount > MAX_BOUNCING_RINGS ? MAX_BOUNCING_RINGS : ringCount;
  state.ringCount = 0;
  state.extraLifeFlags = 0;
  manager.ringSpillAnimCounter = BOUNCING_RING_LIFETIME;
  manager.ringSpillAnimFrame = 0;
  manager.bouncingActive.fill(0);
  manager.bouncingCount = 0;

  const pxPos = state.playerXPos(slot);
  const pyPos = state.playerYPos(slot);

  let d4 = 0x0288;
  let prevXVel = 0;
  let prevYVel = 0;
  let spawned = 0;

  for (let i = 0; i < count; i = add16(i, 1)) {
    let xVel: number;
    let yVel: number;

    if ((i & 1) === 0) {
      const angle = d4 & 0xff;
      const shift = shiftRightArithmetic16(d4, 8);
      const sin = getSine(angle);
      const cos = getCosine(angle);

      xVel = shiftLeft16(sin, shift);
      yVel = shiftLeft16(cos, shift);

      const nextLow = add16(angle, 0x10);
      if (nextLow >= 0x0100) {
        d4 = wrap16(sub16((d4 & 0xff00) | (nextLow & 0xff), 0x0080));
      } else {
        d4 = (d4 & 0xff00) | nextLow;
      }

      xVel = neg16(xVel);
      d4 = neg16(d4);
      prevXVel = xVel;
      prevYVel = yVel;
    } else {
      xVel = neg16(prevXVel);
      yVel = prevYVel;
      d4 = neg16(d4);
    }

    if (spawnBouncingRingRaw(manager, pxPos, pyPos, xVel, yVel)) {
      spawned = add16(spawned, 1);
    }
  }

  manager.sfxRingCount = add16(manager.sfxRingCount, 1);
  return spawned;
}

// Steps bouncing rings with +$0018 gravity, 75% floor bounce every 8 frames, 255-frame lifetime,
// and re-collection once invulnerability drops below 90 (docs/specs/objects/aiz1-badniks-damage.md:326-333).
export function stepBouncingRings(
  manager: RingManagerState,
  state: CoreState,
  terrain?: RingTerrainCollision,
  slot = 0,
): void {
  if (manager.bouncingCount === 0 && manager.ringSpillAnimCounter === 0) {
    return;
  }

  if (manager.ringSpillAnimCounter > 0) {
    manager.ringSpillAnimCounter = sub16(manager.ringSpillAnimCounter, 1);
    manager.ringSpillAnimFrame = shiftRightLogical16(sub16(BOUNCING_RING_LIFETIME, manager.ringSpillAnimCounter), 2) & 0x03;
  }

  if (manager.ringSpillAnimCounter === 0) {
    manager.bouncingActive.fill(0);
    manager.bouncingCount = 0;
    return;
  }

  const playerX = positionToPixel(state.playerXPos(slot));
  const playerY = positionToPixel(state.playerYPos(slot));
  const rawYRad = state.playerYRadius(slot);
  const playerHalfW = 8;
  const playerHalfH = sub16(rawYRad > 0 ? rawYRad : 19, 3);
  const canCollect =
    state.playerRoutine(slot) < 6 &&
    state.playerInvulnerabilityTimer(slot) < RING_INVULNERABILITY_LOCKOUT;
  const maxBottomY = state.cameraMaxYPos > 0 ? add16(state.cameraMaxYPos, 224) : 0x7fff;
  const frameCounter = state.levelFrameCounter;

  for (let i = 0; i < MAX_BOUNCING_RINGS; i = add16(i, 1)) {
    if ((manager.bouncingActive[i] ?? 0) === 0) {
      continue;
    }

    let xPos = manager.bouncingXPos[i] ?? 0;
    let yPos = manager.bouncingYPos[i] ?? 0;
    const xVel = manager.bouncingXVel[i] ?? 0;
    let yVel = manager.bouncingYVel[i] ?? 0;

    xPos = add32(xPos, speedToPositionDelta(xVel));
    yPos = add32(yPos, speedToPositionDelta(yVel));
    yVel = add16(yVel, BOUNCING_RING_GRAVITY);

    if (yVel >= 0 && ((add16(frameCounter, i)) & 7) === 0 && terrain !== undefined) {
      const rx = positionToPixel(xPos);
      const ry = positionToPixel(yPos);
      terrain.findFloor(rx, add16(ry, 8), 0x0c, _ringFloorScratch);
      if (_ringFloorScratch.dist < 0) {
        yPos = add32(yPos, pixelToPosition(_ringFloorScratch.dist));
        yVel = neg16(sub16(yVel, shiftRightArithmetic16(yVel, 2)));
      }
    }

    const finalY = positionToPixel(yPos);
    if (finalY > maxBottomY) {
      manager.bouncingActive[i] = 0;
      manager.bouncingCount = sub16(manager.bouncingCount, 1);
      continue;
    }

    manager.bouncingXPos[i] = xPos;
    manager.bouncingYPos[i] = yPos;
    manager.bouncingYVel[i] = yVel;

    if (canCollect) {
      const finalX = positionToPixel(xPos);
      if (
        abs16(sub16(finalX, playerX)) <= add16(playerHalfW, BOUNCING_RING_HALF_SIZE) &&
        abs16(sub16(finalY, playerY)) <= add16(playerHalfH, BOUNCING_RING_HALF_SIZE)
      ) {
        manager.bouncingActive[i] = 0;
        manager.bouncingCount = sub16(manager.bouncingCount, 1);
        giveRing(state, 1, manager);
      }
    }
  }
}

// Advances magnetically attracted rings toward the player and collects them on contact.
export function stepAttractedRings(
  manager: RingManagerState,
  state: CoreState,
  slot = 0,
): void {
  if (manager.attractedCount === 0) {
    return;
  }

  const hasLightningShield =
    (state.playerStatusSecondary(slot) & STATUS_LTNG_SHIELD_MASK) !== 0;

  if (!hasLightningShield) {
    // Lost Lightning Shield: convert attracted rings into bouncing rings (shields-powerups.md:178)
    if (manager.ringSpillAnimCounter === 0) {
      manager.ringSpillAnimCounter = BOUNCING_RING_LIFETIME;
    }
    for (let i = 0; i < MAX_ATTRACTED_RINGS; i = add16(i, 1)) {
      if ((manager.attractedActive[i] ?? 0) === 0) {
        continue;
      }
      spawnBouncingRingRaw(
        manager,
        manager.attractedXPos[i] ?? 0,
        manager.attractedYPos[i] ?? 0,
        manager.attractedXVel[i] ?? 0,
        manager.attractedYVel[i] ?? 0,
      );
      manager.attractedActive[i] = 0;
    }
    manager.attractedCount = 0;
    return;
  }

  const playerX = positionToPixel(state.playerXPos(slot));
  const playerY = positionToPixel(state.playerYPos(slot));
  const rawXRadius = state.playerXRadius(slot);
  const rawYRadius = state.playerYRadius(slot);
  const collectHalfW = add16(rawXRadius > 0 ? rawXRadius : 8, RING_COLLECT_HALF_SIZE);
  const collectHalfH = add16(rawYRadius > 0 ? rawYRadius : 16, RING_COLLECT_HALF_SIZE);

  for (let i = 0; i < MAX_ATTRACTED_RINGS; i = add16(i, 1)) {
    if ((manager.attractedActive[i] ?? 0) === 0) {
      continue;
    }

    const ringX = positionToPixel(manager.attractedXPos[i] ?? 0);
    const ringY = positionToPixel(manager.attractedYPos[i] ?? 0);
    let xVel = manager.attractedXVel[i] ?? 0;
    let yVel = manager.attractedYVel[i] ?? 0;

    if (ringX >= playerX) {
      const accelX = xVel > 0 ? ATTRACTED_RING_ACCEL_STRONG : ATTRACTED_RING_ACCEL_WEAK;
      xVel = sub16(xVel, accelX);
    } else {
      const accelX = xVel < 0 ? ATTRACTED_RING_ACCEL_STRONG : ATTRACTED_RING_ACCEL_WEAK;
      xVel = add16(xVel, accelX);
    }

    if (ringY >= playerY) {
      const accelY = yVel > 0 ? ATTRACTED_RING_ACCEL_STRONG : ATTRACTED_RING_ACCEL_WEAK;
      yVel = sub16(yVel, accelY);
    } else {
      const accelY = yVel < 0 ? ATTRACTED_RING_ACCEL_STRONG : ATTRACTED_RING_ACCEL_WEAK;
      yVel = add16(yVel, accelY);
    }

    const nextXPos = add32(manager.attractedXPos[i] ?? 0, shiftLeft32(xVel, 8));
    const nextYPos = add32(manager.attractedYPos[i] ?? 0, shiftLeft32(yVel, 8));
    manager.attractedXVel[i] = xVel;
    manager.attractedYVel[i] = yVel;
    manager.attractedXPos[i] = nextXPos;
    manager.attractedYPos[i] = nextYPos;

    const nextX = positionToPixel(nextXPos);
    const nextY = positionToPixel(nextYPos);
    if (
      abs16(sub16(nextX, playerX)) <= collectHalfW &&
      abs16(sub16(nextY, playerY)) <= collectHalfH
    ) {
      const ringIndex = manager.attractedRingIndex[i] ?? 0;
      manager.attractedActive[i] = 0;
      manager.attractedCount = sub16(manager.attractedCount, 1);
      collectSingleRing(manager, ringIndex, state);
    }
  }
}

export function createObjectManagerState(): ObjectManagerState {
  return {
    respawnTable: new Uint8Array(OBJECT_RESPAWN_TABLE_SIZE),
    respawnTableKeep: false,
    loadRoutine: 0,
    loadIndexBack: 0,
    loadIndexFront: 0,
    lastCameraX: 0,

    activeCount: 0,
    slotActive: new Uint8Array(MAX_DYNAMIC_OBJECTS),
    slotX: new Int16Array(MAX_DYNAMIC_OBJECTS),
    slotY: new Int16Array(MAX_DYNAMIC_OBJECTS),
    slotHFlip: new Uint8Array(MAX_DYNAMIC_OBJECTS),
    slotVFlip: new Uint8Array(MAX_DYNAMIC_OBJECTS),
    slotObjectId: new Uint8Array(MAX_DYNAMIC_OBJECTS),
    slotSubtype: new Uint8Array(MAX_DYNAMIC_OBJECTS),
    slotRespawnIndex: new Int16Array(MAX_DYNAMIC_OBJECTS),
  };
}

export function resetObjectManagerState(
  manager: ObjectManagerState,
  keepRespawnTable = false,
): void {
  manager.respawnTableKeep = keepRespawnTable;
  if (!keepRespawnTable) {
    manager.respawnTable.fill(0);
  }
  manager.loadRoutine = 0;
  manager.loadIndexBack = 0;
  manager.loadIndexFront = 0;
  manager.lastCameraX = 0;
  manager.activeCount = 0;
  manager.slotActive.fill(0);
  manager.slotX.fill(0);
  manager.slotY.fill(0);
  manager.slotHFlip.fill(0);
  manager.slotVFlip.fill(0);
  manager.slotObjectId.fill(0);
  manager.slotSubtype.fill(0);
  manager.slotRespawnIndex.fill(-1);
}

function validObjectCount(objects: readonly LevelObjectPlacement[]): number {
  let count = 0;
  while (count < objects.length) {
    const obj = objects[count];
    if (obj === undefined || obj.x === END_OF_LIST_X) {
      break;
    }
    count = add16(count, 1);
  }
  return count;
}

function trySpawnObject(
  manager: ObjectManagerState,
  obj: LevelObjectPlacement,
  defaultRespawnIndex: number,
): boolean {
  const respawnIdx = obj.respawnIndex !== undefined ? obj.respawnIndex : defaultRespawnIndex;
  if (respawnIdx >= 0 && respawnIdx < OBJECT_RESPAWN_TABLE_SIZE) {
    if (((manager.respawnTable[respawnIdx] ?? 0) & RESPAWN_DESTROYED_BIT) !== 0) {
      return false;
    }
  }

  for (let s = 0; s < MAX_DYNAMIC_OBJECTS; s = add16(s, 1)) {
    if ((manager.slotActive[s] ?? 0) === 0) {
      manager.slotActive[s] = 1;
      manager.slotX[s] = obj.x;
      manager.slotY[s] = obj.y;
      manager.slotHFlip[s] = obj.hFlip ? 1 : 0;
      manager.slotVFlip[s] = obj.vFlip ? 1 : 0;
      manager.slotObjectId[s] = obj.objectId;
      manager.slotSubtype[s] = obj.subtype;
      manager.slotRespawnIndex[s] = respawnIdx;
      manager.activeCount = add16(manager.activeCount, 1);

      if (respawnIdx >= 0 && respawnIdx < OBJECT_RESPAWN_TABLE_SIZE) {
        manager.respawnTable[respawnIdx] =
          (manager.respawnTable[respawnIdx] ?? 0) | RESPAWN_DESTROYED_BIT;
      }
      return true;
    }
  }

  return false;
}

// Marks an active object slot as permanently destroyed (keeps bit 7 = $80 in Object_respawn_table)
// and frees its slot in Dynamic_object_RAM (docs/specs/level/objects.md:141, OBJ-2).
export function destroyObjectSlot(manager: ObjectManagerState, slotIndex: number): void {
  if (slotIndex < 0 || slotIndex >= MAX_DYNAMIC_OBJECTS) {
    return;
  }
  if ((manager.slotActive[slotIndex] ?? 0) === 0) {
    return;
  }
  const respawnIdx = manager.slotRespawnIndex[slotIndex] ?? -1;
  if (respawnIdx >= 0 && respawnIdx < OBJECT_RESPAWN_TABLE_SIZE) {
    manager.respawnTable[respawnIdx] =
      (manager.respawnTable[respawnIdx] ?? 0) | RESPAWN_DESTROYED_BIT;
  }
  manager.slotActive[slotIndex] = 0;
  manager.activeCount = sub16(manager.activeCount, 1);
}

// Unloads an active object that left the camera window without being destroyed
// (clears bit 7 in Object_respawn_table so it can respawn when the camera returns).
export function unloadObjectSlot(manager: ObjectManagerState, slotIndex: number): void {
  if (slotIndex < 0 || slotIndex >= MAX_DYNAMIC_OBJECTS) {
    return;
  }
  if ((manager.slotActive[slotIndex] ?? 0) === 0) {
    return;
  }
  const respawnIdx = manager.slotRespawnIndex[slotIndex] ?? -1;
  if (respawnIdx >= 0 && respawnIdx < OBJECT_RESPAWN_TABLE_SIZE) {
    manager.respawnTable[respawnIdx] =
      (manager.respawnTable[respawnIdx] ?? 0) & ~RESPAWN_DESTROYED_BIT;
  }
  manager.slotActive[slotIndex] = 0;
  manager.activeCount = sub16(manager.activeCount, 1);
}

// Manages the dynamic object sliding window [Camera_X_pos - $80, Camera_X_pos + $280]
// and Object_respawn_table bit 7 persistence (Load_Sprites, sonic3k.asm:37433-37650@73de97c).
export function loadSprites(
  manager: ObjectManagerState,
  objects: readonly LevelObjectPlacement[],
  cameraX: number,
): void {
  const limit = validObjectCount(objects);
  const backMinX = sub16(cameraX, OBJECT_WINDOW_BACK_OFFSET);
  const frontMaxX = add16(cameraX, OBJECT_WINDOW_FRONT_OFFSET);

  if (manager.loadRoutine === 0) {
    if (!manager.respawnTableKeep) {
      manager.respawnTable.fill(0);
    }

    let backIdx = 0;
    while (backIdx < limit && (objects[backIdx]?.x ?? END_OF_LIST_X) < backMinX) {
      backIdx = add16(backIdx, 1);
    }

    let frontIdx = backIdx;
    while (frontIdx < limit && (objects[frontIdx]?.x ?? END_OF_LIST_X) <= frontMaxX) {
      const obj = objects[frontIdx];
      if (obj !== undefined) {
        trySpawnObject(manager, obj, frontIdx);
      }
      frontIdx = add16(frontIdx, 1);
    }

    manager.loadIndexBack = backIdx;
    manager.loadIndexFront = frontIdx;
    manager.lastCameraX = cameraX;
    manager.loadRoutine = 4;
    return;
  }

  // Forward scan: spawn objects entering the front edge (X <= Camera_X_pos + $280)
  let frontIdx = manager.loadIndexFront;
  while (frontIdx < limit && (objects[frontIdx]?.x ?? END_OF_LIST_X) <= frontMaxX) {
    const obj = objects[frontIdx];
    if (obj !== undefined) {
      trySpawnObject(manager, obj, frontIdx);
    }
    frontIdx = add16(frontIdx, 1);
  }
  manager.loadIndexFront = frontIdx;

  // Backward scan when camera moves left: spawn non-destroyed objects re-entering at Camera_X_pos - $80
  let backIdx = manager.loadIndexBack;
  if (cameraX < manager.lastCameraX) {
    while (backIdx > 0 && (objects[sub16(backIdx, 1)]?.x ?? 0) >= backMinX) {
      backIdx = sub16(backIdx, 1);
      const obj = objects[backIdx];
      if (obj !== undefined) {
        trySpawnObject(manager, obj, backIdx);
      }
    }
    while (frontIdx > backIdx && (objects[sub16(frontIdx, 1)]?.x ?? 0) > frontMaxX) {
      frontIdx = sub16(frontIdx, 1);
    }
    manager.loadIndexFront = frontIdx;
  } else {
    while (backIdx < frontIdx && (objects[backIdx]?.x ?? END_OF_LIST_X) < backMinX) {
      backIdx = add16(backIdx, 1);
    }
  }

  manager.loadIndexBack = backIdx;
  manager.lastCameraX = cameraX;
}
