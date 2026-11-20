// Angel Island Zone Act 1 stage/scenery and interactive objects (Obj_AIZForegroundPlant, Obj_Spring,
// Obj_Monitor, Obj_Spikes, Obj_AIZLRZEMZRock, platforms, vines, trees, StarPost, Badniks).
// Clean-room specification: docs/specs/objects/aiz1-objects.md.
// Pure integer / 32-bit fixed-point arithmetic (ADR-0019 rule 4) and zero per-frame allocations (ADR-0016).

import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  getArcTan,
  getCosine,
  getSine,
  mulSigned16,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftLeft32,
  shiftRightArithmetic,
  shiftRightArithmetic16,
  shiftRightLogical16,
  speedToPositionDelta,
  sub16,
  sub32,
} from '../fixed/index.ts';
import { applyMovementProfile, isSuperFormActive } from '../player/super-sonic.ts';
import { bubbleShieldBounce } from '../player/jump.ts';
import { hurtCharacter, isPressingIntoFace } from '../player/modes.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  usesSonicMoves,
  CHARACTER_TAILS,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  createHollowTreeState,
  resetHollowTreeState,
  stepHollowTree,
  type HollowTreeState,
} from './hollow-tree.ts';
import {
  addRideVine,
  createRideVineState,
  resetRideVineState,
  rideVineHeld,
  stepRideVine,
  stepRideVineClock,
  type RideVineState,
} from './ride-vine.ts';
import { addToScore, giveRing, type RingManagerState } from './rings.ts';

export interface StageTerrainCollision {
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

export const OBJECT_ID_MONITOR = 0x01;
export const OBJECT_ID_HOLLOW_TREE = 0x03;
export const OBJECT_ID_COLLAPSING_PLATFORM = 0x04;
export const OBJECT_ID_ROCK = 0x05;
export const OBJECT_ID_RIDE_VINE = 0x06;
export const OBJECT_ID_SPRING = 0x07;
export const OBJECT_ID_SPIKES = 0x08;
export const OBJECT_ID_AIZ1_TREE = 0x09;
export const OBJECT_ID_ZIPLINE_PEG = 0x0a;
export const OBJECT_ID_GIANT_RIDE_VINE = 0x0c;
export const OBJECT_ID_TWISTED_RAMP = 0x0e;
export const OBJECT_ID_AUTO_TUNNEL = 0x24;
export const OBJECT_ID_AUTO_SPIN = 0x26;
export const OBJECT_ID_CORK_FLOOR = 0x2a;
export const OBJECT_ID_FALLING_LOG = 0x2d;
export const OBJECT_ID_STARPOST = 0x34;
export const OBJECT_ID_FOREGROUND_PLANT = 0x35;
export const OBJECT_ID_FLOATING_PLATFORM = 0x51;
export const OBJECT_ID_BUBBLER = 0x54;
export const OBJECT_ID_BLOOMINATOR = 0x8c;
export const OBJECT_ID_RHINOBOT = 0x8d;
export const OBJECT_ID_MONKEY_DUDE = 0x8e;
export const OBJECT_ID_CATERKILLER_JR = 0x8f;

export const MAX_STAGE_PROJECTILES = 32;
export const MAX_ROCK_FRAGMENTS = 32;
export const MAX_STAGE_BUBBLES = 32;
export const MAX_CATERKILLER_SEGMENTS = 64;

const _objFloorScratch: CollisionResult = { dist: 0, angle: 0 };

// Bloominator animation pairs (frame, duration) matching docs/specs/objects/aiz1-badniks-damage.md:133-141
const BLOOM_ANIM_FRAMES = [0, 1, 2, 3, 0, 1, 2, 3, 0] as const;
const BLOOM_ANIM_DURATIONS = [8, 10, 5, 5, 10, 10, 5, 5, 1] as const;

// AirCountdown_WobbleData approximation in integer pixels (±4 px cycle of 128)
const BUBBLE_WOBBLE_OFFSET = [0, 1, 2, 3, 4, 3, 2, 1, 0, -1, -2, -3, -4, -3, -2, -1] as const;

export interface StageObjectPlacement {
  readonly x: number;
  readonly y: number;
  readonly id: number;
  readonly subtype: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
}

export interface StageObjectEntry {
  readonly collapse?: CollapsePieces | undefined;
  rockPushContacts: number;
  readonly monkeyArm?: MonkeyArmState | undefined;
  readonly id: number;
  readonly subtype: number;
  readonly spawnX: number;
  readonly spawnY: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
  x: number;
  y: number;
  active: boolean;
  broken: boolean;
  activated: boolean;
  animTimer: number;
  explosionTimer: number;
  dir: number;
  phase: number;
  standing: boolean;
  routine: number;
  xPos: number;
  yPos: number;
  xVel: number;
  yVel: number;
  subPhase: number;
  shotCount: number;
  animStep: number;
  mappingFrame: number;
  childStart: number;
  childCount: number;
  retractOffset: number;
  retractWait: number;
}

export interface StageObjectsState {
  readonly collapseData?: CollapseData | undefined;
  readonly entries: StageObjectEntry[];
  missileThrowSfxCount: number;
  ringSfxCount: number;
  springSfxCount: number;
  popSfxCount: number;
  bubbleSfxCount: number;
  /** Counts sfx_Collapse ($59) requests from rocks and collapsing platforms; the shell plays them. */
  collapseSfxCount: number;
  /** AIZ1 hollow tree capture, spiral and reveal state (hollow-tree.ts). */
  readonly hollowTree: HollowTreeState;
  /** AIZ swing vines: chain geometry, grab state and the pose frame (ride-vine.ts). */
  readonly rideVine: RideVineState;
  lastEnemyScoreAwarded: number;

  // Pre-allocated breakable-rock fragment pool (docs/specs/objects/aiz-breakable-rock.md)
  readonly rockFragmentActive: Uint8Array;
  readonly rockFragmentFrame: Uint8Array;
  readonly rockFragmentTimer: Uint8Array;
  readonly rockFragmentXPos: Int32Array;
  readonly rockFragmentYPos: Int32Array;
  readonly rockFragmentXVel: Int16Array;
  readonly rockFragmentYVel: Int16Array;

  // Pre-allocated projectile pool (Bloominator spores & MonkeyDude coconuts)
  projectileCount: number;
  readonly projectileActive: Uint8Array;
  readonly projectileKind: Uint8Array;
  readonly projectileHarmful: Uint8Array;
  readonly projectileXPos: Int32Array;
  readonly projectileYPos: Int32Array;
  readonly projectileXVel: Int16Array;
  readonly projectileYVel: Int16Array;
  readonly projectileGravity: Int16Array;

  // Pre-allocated Obj_Bubbler ($54) bubble pool
  bubbleCount: number;
  readonly bubbleActive: Uint8Array;
  readonly bubbleSubtype: Uint8Array;
  readonly bubbleBreathable: Uint8Array;
  readonly bubbleFrame: Uint8Array;
  readonly bubbleTimer: Uint8Array;
  readonly bubbleWobble: Uint8Array;
  readonly bubbleBaseX: Int16Array;
  readonly bubbleXPos: Int32Array;
  readonly bubbleYPos: Int32Array;

  // Pre-allocated Obj_CaterKillerJr ($8F) segment pool (6 segments per head)
  caterSegmentCount: number;
  readonly caterSegmentActive: Uint8Array;
  readonly caterSegmentHarmful: Uint8Array;
  readonly caterSegmentScattered: Uint8Array;
  readonly caterSegmentDelay: Uint8Array;
  readonly caterSegmentRoutine: Uint8Array;
  readonly caterSegmentSwingCount: Int8Array;
  readonly caterSegmentHalfSize: Uint8Array;
  readonly caterSegmentFrame: Uint8Array;
  readonly caterSegmentXPos: Int32Array;
  readonly caterSegmentYPos: Int32Array;
  readonly caterSegmentXVel: Int16Array;
  readonly caterSegmentYVel: Int16Array;
}

function initEntryRuntimeFields(entry: StageObjectEntry): void {
  entry.rockPushContacts = 0;
  if (entry.collapse) {
    entry.collapse.active.fill(0);
    entry.collapse.delay.fill(0);
    entry.collapse.yOffset.fill(0);
    entry.collapse.yVelocity.fill(0);
    entry.collapse.support = 0;
    entry.collapse.remaining = 0;
    entry.animTimer = 0;
  }
  entry.x = entry.spawnX;
  entry.y = entry.spawnY;
  entry.xPos = pixelToPosition(entry.spawnX);
  entry.yPos = pixelToPosition(entry.spawnY);
  entry.active = true;
  entry.broken = false;
  entry.activated = false;
  entry.explosionTimer = 0;
  entry.dir = entry.hflip ? 1 : -1;
  entry.phase = 0;
  entry.standing = false;
  entry.routine = 0;
  entry.subPhase = 0;
  entry.shotCount = 0;
  entry.animStep = 0;
  entry.mappingFrame = 0;
  entry.retractOffset = 0;
  entry.retractWait = 60;

  if (entry.id === OBJECT_ID_BLOOMINATOR) {
    entry.animTimer = 31;
    entry.xVel = 0;
    entry.yVel = 0;
  } else if (entry.id === OBJECT_ID_RHINOBOT) {
    entry.animTimer = 0;
    entry.xVel = 0;
    entry.yVel = 0;
  } else if (entry.id === OBJECT_ID_MONKEY_DUDE) {
    entry.animTimer = 59;
    entry.xVel = 0;
    entry.yVel = 0;
    entry.shotCount = shiftRightLogical16(entry.subtype, 3);
    const arm = entry.monkeyArm!;
    arm.routine = 0;
    arm.angle = 0;
    arm.raised = false;
    arm.direction = 1;
    arm.wait = 0;
    arm.cursor = 0;
    arm.history.fill(0);
    arm.handFrame = 6;
    placeMonkeyArm(entry, arm);
  } else if (entry.id === OBJECT_ID_CATERKILLER_JR) {
    entry.routine = 4;
    entry.xVel = -0x0100;
    entry.yVel = 0x0080;
    entry.shotCount = 3;
    entry.animTimer = 0;
  } else if (entry.id === OBJECT_ID_BUBBLER) {
    entry.animTimer = 60;
    entry.xVel = 0;
    entry.yVel = 0;
  } else {
    entry.animTimer = 0;
    entry.xVel = 0;
    entry.yVel = 0;
  }
}

function initCaterSegments(state: StageObjectsState, entry: StageObjectEntry): void {
  if (entry.childStart < 0 || entry.childCount <= 0) {
    return;
  }
  const headXPos = pixelToPosition(entry.spawnX);
  const headYPos = pixelToPosition(entry.spawnY);
  for (let s = 0; s < entry.childCount; s = add16(s, 1)) {
    const idx = add16(entry.childStart, s);
    const subtypeVal = shiftLeft16(s, 1); // 0, 2, 4, 6, 8, 10
    const delay = sub16(64, shiftLeft16(add16(subtypeVal, 2), 2)); // 56, 48, 40, 32, 24, 16
    state.caterSegmentActive[idx] = 1;
    state.caterSegmentHarmful[idx] = 1;
    state.caterSegmentScattered[idx] = 0;
    state.caterSegmentDelay[idx] = delay;
    state.caterSegmentRoutine[idx] = 4;
    state.caterSegmentSwingCount[idx] = 3;
    state.caterSegmentHalfSize[idx] = s >= 4 ? 4 : 8;
    state.caterSegmentFrame[idx] = s >= 4 ? 3 : s === 3 ? 2 : 1;
    state.caterSegmentXPos[idx] = headXPos;
    state.caterSegmentYPos[idx] = headYPos;
    state.caterSegmentXVel[idx] = -0x0100;
    state.caterSegmentYVel[idx] = 0x0080;
  }
}

export function createStageObjectsState(
  placements: readonly StageObjectPlacement[],
  collapseData?: CollapseData,
): StageObjectsState {
  const entries: StageObjectEntry[] = new Array<StageObjectEntry>(placements.length);
  let nextCaterSeg = 0;

  for (let i = 0; i < placements.length; i = add16(i, 1)) {
    const p = placements[i]!;
    let childStart = -1;
    let childCount = 0;
    if (p.id === OBJECT_ID_CATERKILLER_JR && add16(nextCaterSeg, 6) <= MAX_CATERKILLER_SEGMENTS) {
      childStart = nextCaterSeg;
      childCount = 6;
      nextCaterSeg = add16(nextCaterSeg, 6);
    }

    const entry: StageObjectEntry = {
      collapse: p.id === OBJECT_ID_COLLAPSING_PLATFORM ? createCollapsePieces(collapseData?.delays.length ?? 24) : undefined,
      rockPushContacts: 0,
      monkeyArm: p.id === OBJECT_ID_MONKEY_DUDE ? {
        routine: 0, angle: 0, raised: false, direction: 1, wait: 0, cursor: 0, handFrame: 6,
        history: new Uint8Array(32), x: new Int16Array(5), y: new Int16Array(5),
      } : undefined,
      id: p.id,
      subtype: p.subtype,
      spawnX: p.x,
      spawnY: p.y,
      hflip: p.hflip,
      vflip: p.vflip,
      x: p.x,
      y: p.y,
      active: true,
      broken: false,
      activated: false,
      animTimer: 0,
      explosionTimer: 0,
      dir: p.hflip ? 1 : -1,
      phase: 0,
      standing: false,
      routine: 0,
      xPos: 0,
      yPos: 0,
      xVel: 0,
      yVel: 0,
      subPhase: 0,
      shotCount: 0,
      animStep: 0,
      mappingFrame: 0,
      childStart,
      childCount,
      retractOffset: 0,
      retractWait: 60,
    };
    initEntryRuntimeFields(entry);
    entries[i] = entry;
  }

  const state: StageObjectsState = {
    collapseData,
    entries,
    missileThrowSfxCount: 0,
    ringSfxCount: 0,
    springSfxCount: 0,
    popSfxCount: 0,
    bubbleSfxCount: 0,
    collapseSfxCount: 0,
    hollowTree: createHollowTreeState(),
    rideVine: createRideVineState(),
    rockFragmentActive: new Uint8Array(MAX_ROCK_FRAGMENTS),
    rockFragmentFrame: new Uint8Array(MAX_ROCK_FRAGMENTS),
    rockFragmentTimer: new Uint8Array(MAX_ROCK_FRAGMENTS),
    rockFragmentXPos: new Int32Array(MAX_ROCK_FRAGMENTS),
    rockFragmentYPos: new Int32Array(MAX_ROCK_FRAGMENTS),
    rockFragmentXVel: new Int16Array(MAX_ROCK_FRAGMENTS),
    rockFragmentYVel: new Int16Array(MAX_ROCK_FRAGMENTS),
    lastEnemyScoreAwarded: 0,

    projectileCount: 0,
    projectileActive: new Uint8Array(MAX_STAGE_PROJECTILES),
    projectileKind: new Uint8Array(MAX_STAGE_PROJECTILES),
    projectileHarmful: new Uint8Array(MAX_STAGE_PROJECTILES),
    projectileXPos: new Int32Array(MAX_STAGE_PROJECTILES),
    projectileYPos: new Int32Array(MAX_STAGE_PROJECTILES),
    projectileXVel: new Int16Array(MAX_STAGE_PROJECTILES),
    projectileYVel: new Int16Array(MAX_STAGE_PROJECTILES),
    projectileGravity: new Int16Array(MAX_STAGE_PROJECTILES),

    bubbleCount: 0,
    bubbleActive: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleSubtype: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleBreathable: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleFrame: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleTimer: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleWobble: new Uint8Array(MAX_STAGE_BUBBLES),
    bubbleBaseX: new Int16Array(MAX_STAGE_BUBBLES),
    bubbleXPos: new Int32Array(MAX_STAGE_BUBBLES),
    bubbleYPos: new Int32Array(MAX_STAGE_BUBBLES),

    caterSegmentCount: nextCaterSeg,
    caterSegmentActive: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentHarmful: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentScattered: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentDelay: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentRoutine: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentSwingCount: new Int8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentHalfSize: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentFrame: new Uint8Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentXPos: new Int32Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentYPos: new Int32Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentXVel: new Int16Array(MAX_CATERKILLER_SEGMENTS),
    caterSegmentYVel: new Int16Array(MAX_CATERKILLER_SEGMENTS),
  };

  for (let i = 0; i < entries.length; i = add16(i, 1)) {
    const e = entries[i];
    if (e !== undefined && (e.id === OBJECT_ID_RIDE_VINE || e.id === OBJECT_ID_GIANT_RIDE_VINE)) {
      e.phase = addRideVine(
        state.rideVine,
        i,
        e.id === OBJECT_ID_GIANT_RIDE_VINE,
        e.subtype,
        e.x,
        e.y,
      );
    }
    if (e !== undefined && e.id === OBJECT_ID_CATERKILLER_JR) {
      initCaterSegments(state, e);
    }
  }

  return state;
}

export function resetStageObjectsState(state: StageObjectsState): void {
  state.missileThrowSfxCount = 0;
  state.ringSfxCount = 0;
  state.springSfxCount = 0;
  state.popSfxCount = 0;
  state.bubbleSfxCount = 0;
  state.collapseSfxCount = 0;
  resetHollowTreeState(state.hollowTree);
  resetRideVineState(state.rideVine);
  state.rockFragmentActive.fill(0);
  state.rockFragmentFrame.fill(0);
  state.rockFragmentTimer.fill(0);
  state.rockFragmentXPos.fill(0);
  state.rockFragmentYPos.fill(0);
  state.rockFragmentXVel.fill(0);
  state.rockFragmentYVel.fill(0);
  state.lastEnemyScoreAwarded = 0;
  state.projectileCount = 0;
  state.projectileActive.fill(0);
  state.projectileKind.fill(0);
  state.projectileHarmful.fill(0);
  state.projectileXPos.fill(0);
  state.projectileYPos.fill(0);
  state.projectileXVel.fill(0);
  state.projectileYVel.fill(0);
  state.projectileGravity.fill(0);
  state.bubbleCount = 0;
  state.bubbleActive.fill(0);
  state.bubbleSubtype.fill(0);
  state.bubbleBreathable.fill(0);
  state.bubbleFrame.fill(0);
  state.bubbleTimer.fill(0);
  state.bubbleWobble.fill(0);
  state.bubbleBaseX.fill(0);
  state.bubbleXPos.fill(0);
  state.bubbleYPos.fill(0);
  state.caterSegmentActive.fill(0);
  state.caterSegmentHarmful.fill(0);
  state.caterSegmentScattered.fill(0);

  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const entry = state.entries[i];
    if (entry === undefined) continue;
    initEntryRuntimeFields(entry);
    if (entry.id === OBJECT_ID_CATERKILLER_JR) {
      initCaterSegments(state, entry);
    }
  }
}

function updateStandingSupport(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): boolean {
  if (!entry.standing) {
    return false;
  }
  const status = coreState.playerStatus(slot);
  if ((status & STATUS_ON_OBJECT) === 0 || (status & STATUS_IN_AIR) !== 0) {
    entry.standing = false;
    return false;
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const maxXDist = add16(halfW, xRad);
  if (abs16(sub16(px, entry.x)) > maxXDist) {
    entry.standing = false;
    coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    return false;
  }
  const topY = sub16(entry.y, add16(halfH, yRad));
  coreState.setPlayerYPos(slot, pixelToPosition(topY));
  coreState.setPlayerYVel(slot, 0);
  return true;
}

function handleObjectLanding(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  surfY: number,
  yRad: number,
): void {
  coreState.setPlayerYPos(slot, pixelToPosition(sub16(surfY, yRad)));
  coreState.setPlayerYVel(slot, 0);
  coreState.setPlayerAngle(slot, 0);
  const status = coreState.playerStatus(slot);
  coreState.setPlayerStatus(slot, (status & ~(STATUS_IN_AIR | STATUS_ROLL_JUMP)) | STATUS_ON_OBJECT);
  coreState.setPlayerJumping(slot, 0);
  coreState.chainBonusCounter = 0;
  coreState.instaShieldTimer = 0;

  if (
    coreState.playerDoubleJumpFlag(slot) !== 0 &&
    (coreState.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) !== 0
  ) {
    entry.standing = false;
    bubbleShieldBounce(coreState, slot);
  } else {
    coreState.setPlayerDoubleJumpFlag(slot, 0);
    entry.standing = true;
  }
}

function resolveTopSolid(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): boolean {
  if (updateStandingSupport(entry, coreState, slot, halfW, halfH)) {
    return true;
  }
  const yVel = coreState.playerYVel(slot);
  if (yVel < 0) {
    return false;
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const maxXDist = add16(halfW, xRad);
  if (abs16(sub16(px, entry.x)) > maxXDist) {
    return false;
  }
  const footY = add16(py, yRad);
  const surfY = sub16(entry.y, halfH);
  const depth = sub16(footY, surfY);
  if (depth >= 0 && depth <= 16) {
    handleObjectLanding(entry, coreState, slot, surfY, yRad);
    return true;
  }
  return false;
}

function resolveSolidBox(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  halfW: number,
  halfH: number,
): 'top' | 'side' | 'bottom' | false {
  if (updateStandingSupport(entry, coreState, slot, halfW, halfH)) {
    return 'top';
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const totalW = add16(halfW, xRad);
  const totalH = add16(halfH, yRad);

  const dx = sub16(px, entry.x);
  const dy = sub16(py, entry.y);
  const absDx = abs16(dx);
  const absDy = abs16(dy);

  if (absDx > totalW || absDy > totalH) {
    return false;
  }
  if (absDx === totalW) {
    if (dx > 0 && (coreState.playerXPos(slot) & 0xffff) !== 0) return false;
    // Zero overlap is not penetration: only a grounded Sonic driving into the face (velocity
    // toward the object) is held there, with the subpixel drift from his own move cancelled.
    // At rest, or moving away, the contact is left alone.
    const driving =
      dx < 0
        ? coreState.playerXVel(slot) > 0 || coreState.playerGroundVel(slot) > 0
        : coreState.playerXVel(slot) < 0 || coreState.playerGroundVel(slot) < 0;
    if (!driving || absDy >= totalH || (coreState.playerStatus(slot) & STATUS_IN_AIR) !== 0) {
      return false;
    }
    coreState.setPlayerXPos(slot, pixelToPosition(px));
    coreState.setPlayerXVel(slot, 0);
    coreState.setPlayerGroundVel(slot, 0);
    if (isPressingIntoFace(coreState, slot, dx > 0)) {
      coreState.setPlayerStatus(slot, coreState.playerStatus(slot) | STATUS_PUSHING);
    }
    return 'side';
  }

  const overlapX = sub16(totalW, absDx);
  const overlapY = sub16(totalH, absDy);

  if (overlapY <= overlapX && dy <= 0 && coreState.playerYVel(slot) >= 0) {
    const surfY = sub16(entry.y, halfH);
    handleObjectLanding(entry, coreState, slot, surfY, yRad);
    return 'top';
  }

  if (overlapY <= overlapX && dy > 0 && coreState.playerYVel(slot) < 0) {
    const bottomY = add16(entry.y, halfH);
    coreState.setPlayerYPos(slot, pixelToPosition(add16(bottomY, yRad)));
    coreState.setPlayerYVel(slot, 0);
    return 'bottom';
  }
  if (overlapY === 0) return false;

  // On the right, preserving a positive subpixel would leave a gap outside the face.
  const movingAway = dx < 0 ? coreState.playerXVel(slot) < 0 : coreState.playerXVel(slot) > 0;
  if (dx < 0) {
    const targetPx = sub16(entry.x, totalW);
    coreState.setPlayerXPos(slot, add32(coreState.playerXPos(slot), shiftLeft32(sub16(targetPx, px), 16)));
    if (coreState.playerXVel(slot) > 0) coreState.setPlayerXVel(slot, 0);
    if (coreState.playerGroundVel(slot) > 0) coreState.setPlayerGroundVel(slot, 0);
  } else {
    const targetPx = add16(entry.x, totalW);
    coreState.setPlayerXPos(slot, pixelToPosition(targetPx));
    if (coreState.playerXVel(slot) < 0) coreState.setPlayerXVel(slot, 0);
    if (coreState.playerGroundVel(slot) < 0) coreState.setPlayerGroundVel(slot, 0);
  }
  if (!movingAway && isPressingIntoFace(coreState, slot, dx > 0)) {
    coreState.setPlayerStatus(slot, coreState.playerStatus(slot) | STATUS_PUSHING);
  }
  return 'side';
}

function stepForegroundPlant(
  entry: StageObjectEntry,
  camX: number,
  camY: number,
): void {
  const mode = shiftRightLogical16(entry.subtype, 4) & 0x07;
  if (mode === 0) {
    entry.x = entry.spawnX;
    entry.y = entry.spawnY;
    return;
  }

  const baseDx = sub16(sub16(entry.spawnX, 160), camX);
  const baseDy = sub16(sub16(entry.spawnY, 112), camY);

  if (mode >= 5) {
    entry.x = add16(entry.spawnX, baseDx);
    entry.y = add16(entry.spawnY, baseDy);
    return;
  }

  const shift = sub16(5, mode);
  entry.x = add16(entry.spawnX, shiftRightArithmetic(baseDx, shift));
  entry.y = add16(entry.spawnY, shiftRightArithmetic(baseDy, shift));
}

function stepSpring(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
  }

  const dir = shiftRightLogical16(entry.subtype, 4) & 0x07;
  const isYellow = (entry.subtype & 0x02) !== 0;
  const strength = isYellow ? 0x0a00 : 0x1000;

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);

  if (dir === 0) {
    // Upward vertical spring
    const dx = abs16(sub16(px, entry.x));
    const footY = add16(py, yRad);
    const topY = sub16(entry.y, 8);
    // Top contact only (aiz1-objects.md 3.2): the feet reach the spring top this frame, not a
    // player beside it, so a solid next to the spring cannot fire it from the side.
    const fall = shiftRightArithmetic(coreState.playerYVel(slot), 8);
    const maxFoot = add16(add16(topY, 8), fall > 0 ? fall : 0);
    if (dx <= add16(24, xRad) && footY >= sub16(topY, 8) && footY <= maxFoot) {
      if (coreState.playerYVel(slot) >= 0) {
        coreState.setPlayerYPos(slot, pixelToPosition(sub16(topY, yRad)));
        coreState.setPlayerYVel(slot, neg16(strength));
        if ((entry.subtype & 0x80) !== 0) {
          coreState.setPlayerXVel(slot, 0);
        }
        coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
        coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
        coreState.setPlayerAngle(slot, 0);
        coreState.setPlayerSpinDashFlag(slot, 0);
        coreState.setPlayerJumping(slot, 0);
        coreState.setPlayerDoubleJumpFlag(slot, 0);
        coreState.setPlayerRoutine(slot, 2);
        coreState.setPlayerAnim(slot, 0x10);
        const curStatus = coreState.playerStatus(slot);
        coreState.setPlayerStatus(
          slot,
          (curStatus | STATUS_IN_AIR) & ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP),
        );
        entry.standing = false;
        entry.animTimer = 10;
        state.springSfxCount = add16(state.springSfxCount, 1);
        return;
      }
    }
    resolveSolidBox(entry, coreState, slot, 24, 8);
    return;
  }

  if (dir === 2) {
    // Downward vertical spring
    const dx = abs16(sub16(px, entry.x));
    const headY = sub16(py, yRad);
    const botY = add16(entry.y, 8);
    if (dx <= add16(24, xRad) && headY <= add16(botY, 8) && py >= sub16(entry.y, 12)) {
      if (coreState.playerYVel(slot) < 0) {
        coreState.setPlayerYPos(slot, pixelToPosition(add16(botY, yRad)));
        coreState.setPlayerYVel(slot, strength);
        if ((entry.subtype & 0x80) !== 0) {
          coreState.setPlayerXVel(slot, 0);
        }
        coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
        coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
        coreState.setPlayerSpinDashFlag(slot, 0);
        coreState.setPlayerJumping(slot, 0);
        coreState.setPlayerDoubleJumpFlag(slot, 0);
        const curStatus = coreState.playerStatus(slot);
        coreState.setPlayerStatus(
          slot,
          (curStatus | STATUS_IN_AIR) & ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP),
        );
        entry.standing = false;
        entry.animTimer = 10;
        state.springSfxCount = add16(state.springSfxCount, 1);
        return;
      }
    }
    resolveSolidBox(entry, coreState, slot, 24, 8);
    return;
  }

  if (dir === 1) {
    // Horizontal spring
    const pushRight = !entry.hflip;
    const dx = sub16(px, entry.x);
    const dy = abs16(sub16(py, entry.y));
    const inFront = pushRight ? dx >= 0 && dx <= add16(16, xRad) : dx <= 0 && dx >= neg16(add16(16, xRad));
    if (inFront && dy <= add16(16, yRad)) {
      const impulse = pushRight ? strength : neg16(strength);
      coreState.setPlayerGroundVel(slot, impulse);
      coreState.setPlayerXVel(slot, impulse);
      if ((entry.subtype & 0x80) !== 0) {
        coreState.setPlayerYVel(slot, 0);
      }
      coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
      coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
      coreState.setPlayerSpinDashFlag(slot, 0);
      coreState.setPlayerJumping(slot, 0);
      coreState.setPlayerDoubleJumpFlag(slot, 0);
      coreState.setPlayerMoveLock(slot, 15);
      coreState.setPlayerAnim(slot, 0);
      // Fired from the top of another object: nothing supports him once the bit is gone.
      const wasOnObject = (coreState.playerStatus(slot) & STATUS_ON_OBJECT) !== 0;
      let status =
        coreState.playerStatus(slot) &
        ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP);
      if (wasOnObject) {
        status = status | STATUS_IN_AIR;
      }
      entry.standing = false;
      if (pushRight) {
        status = status & ~STATUS_FACING_LEFT;
      } else {
        status = status | STATUS_FACING_LEFT;
      }
      coreState.setPlayerStatus(slot, status);
      entry.animTimer = 10;
      state.springSfxCount = add16(state.springSfxCount, 1);
      return;
    }
    resolveSolidBox(entry, coreState, slot, 8, 16);
    return;
  }

  if (dir === 3 || dir === 4) {
    // Diagonal spring (upward dir === 3, downward dir === 4)
    const pushRight = !entry.hflip;
    const dx = abs16(sub16(px, entry.x));
    const dy = abs16(sub16(py, entry.y));
    if (dx <= add16(20, xRad) && dy <= add16(20, yRad)) {
      const xImpulse = pushRight ? strength : neg16(strength);
      const yImpulse = dir === 3 ? neg16(strength) : strength;
      coreState.setPlayerXVel(slot, xImpulse);
      coreState.setPlayerYVel(slot, yImpulse);
      coreState.setPlayerYRadius(slot, coreState.playerDefaultYRadius(slot));
      coreState.setPlayerXRadius(slot, coreState.playerDefaultXRadius(slot));
      coreState.setPlayerSpinDashFlag(slot, 0);
      coreState.setPlayerJumping(slot, 0);
      coreState.setPlayerDoubleJumpFlag(slot, 0);
      if (dir === 3) {
        coreState.setPlayerAnim(slot, 0x10);
      }
      let status =
        (coreState.playerStatus(slot) | STATUS_IN_AIR) &
        ~(STATUS_ON_OBJECT | STATUS_PUSHING | STATUS_ROLLING | STATUS_ROLL_JUMP);
      if (pushRight) {
        status = status & ~STATUS_FACING_LEFT;
      } else {
        status = status | STATUS_FACING_LEFT;
      }
      coreState.setPlayerStatus(slot, status);
      entry.standing = false;
      entry.animTimer = 10;
      state.springSfxCount = add16(state.springSfxCount, 1);
      return;
    }
    resolveSolidBox(entry, coreState, slot, 16, 16);
  }
}

function applyMonitorReward(
  subtype: number,
  entryX: number,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  const curSecondary = coreState.playerStatusSecondary(slot);
  const shieldMask =
    STATUS2_SHIELD | STATUS2_FIRE_SHIELD | STATUS2_LIGHTNING_SHIELD | STATUS2_BUBBLE_SHIELD;

  if (subtype === 0 || subtype === 2) {
    hurtCharacter(coreState, slot, entryX, ringManager, false);
    return;
  }
  if (subtype === 1) {
    coreState.lifeCount = add16(coreState.lifeCount, 1) & 0xff;
    return;
  }
  if (subtype === 3) {
    giveRing(coreState, 10, ringManager);
    state.ringSfxCount = add16(state.ringSfxCount, 1);
    return;
  }
  if (subtype === 4) {
    coreState.setPlayerStatusSecondary(slot, curSecondary | STATUS2_SPEED_SHOES);
    coreState.setPlayerSpeedShoesTimer(slot, 150);
    applyMovementProfile(coreState, slot, 'shoes');
    return;
  }
  if (subtype === 5) {
    coreState.setPlayerStatusSecondary(
      slot,
      (curSecondary & ~shieldMask) | STATUS2_SHIELD | STATUS2_FIRE_SHIELD,
    );
    return;
  }
  if (subtype === 6) {
    coreState.setPlayerStatusSecondary(
      slot,
      (curSecondary & ~shieldMask) | STATUS2_SHIELD | STATUS2_LIGHTNING_SHIELD,
    );
    return;
  }
  if (subtype === 7) {
    coreState.setPlayerStatusSecondary(
      slot,
      (curSecondary & ~shieldMask) | STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD,
    );
    coreState.setPlayerAirLeft(slot, 30);
    coreState.waterAirSubTimer = 59;
    coreState.drownCountdownNumber = -1;
    return;
  }
  if (subtype === 8 && !isSuperFormActive(coreState, slot)) {
    coreState.setPlayerStatusSecondary(slot, curSecondary | STATUS2_INVINCIBLE);
    coreState.setPlayerInvincibilityTimer(slot, 150);
  }
}

function stepMonitor(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
  }
  if (entry.subPhase === 1) {
    entry.yPos = add32(entry.yPos, speedToPositionDelta(entry.yVel));
    entry.y = positionToPixel(entry.yPos);
    entry.yVel = add16(entry.yVel, 0x0038);
    if (terrain !== undefined) {
      terrain.findFloor(entry.x, add16(entry.y, 16), 0x0c, _objFloorScratch);
      if (_objFloorScratch.dist <= 0) {
        entry.y = add16(entry.y, _objFloorScratch.dist);
        entry.yPos = pixelToPosition(entry.y);
        entry.yVel = 0;
        entry.subPhase = 0;
      }
    }
  }
  if (entry.broken) {
    return;
  }

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const status = coreState.playerStatus(slot);
  const anim = coreState.playerAnim(slot);

  const isSpinAttack =
    (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0 || anim === 2;

  const yVel = coreState.playerYVel(slot);
  const hitFromBelow =
    (status & STATUS_IN_AIR) !== 0 &&
    yVel < 0 &&
    py > entry.y &&
    abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
    sub16(py, yRad) <= add16(entry.y, 16);

  if (hitFromBelow && !isSpinAttack) {
    coreState.setPlayerYVel(slot, neg16(yVel));
    entry.subPhase = 1;
    entry.yPos = pixelToPosition(entry.y);
    entry.yVel = -0x0180;
    entry.standing = false;
    return;
  }

  if (
    hitFromBelow ||
    (isSpinAttack &&
      abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
      abs16(sub16(py, entry.y)) <= add16(16, yRad))
  ) {
    entry.broken = true;
    entry.standing = false;
    entry.explosionTimer = 20;
    // Icon life: 32 frames rising + 30 frames still (docs/specs/objects/monitor-icon.md).
    entry.animTimer = 62;
    state.popSfxCount = add16(state.popSfxCount, 1);

    if ((status & STATUS_ON_OBJECT) !== 0) {
      coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    } else if ((status & STATUS_IN_AIR) !== 0 && (yVel > 0 || py > entry.y)) {
      coreState.setPlayerYVel(slot, neg16(yVel));
    }

    applyMonitorReward(entry.subtype, entry.x, state, coreState, slot, ringManager);
    return;
  }

  // A descending foot at the upper corner can land even when only its edge overlaps.
  if (yVel > 0 && py <= sub16(entry.y, 16) &&
      abs16(sub16(px, entry.x)) < add16(16, xRad) &&
      resolveTopSolid(entry, coreState, slot, 16, 16)) {
    return;
  }
  resolveSolidBox(entry, coreState, slot, 16, 16);
}

function stepTwistedRamp(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  if (
    entry.animTimer === 0 &&
    (coreState.playerStatus(slot) & STATUS_IN_AIR) === 0 &&
    abs16(sub16(px, entry.x)) <= 24 &&
    abs16(sub16(py, entry.y)) <= 24 &&
    abs16(coreState.playerGroundVel(slot)) >= 0x0400
  ) {
    entry.animTimer = 20;
    const launchX = coreState.playerGroundVel(slot) >= 0 ? 0x0700 : -0x0700;
    coreState.setPlayerXVel(slot, launchX);
    coreState.setPlayerGroundVel(slot, launchX);
    coreState.setPlayerYVel(slot, -0x0480);
    coreState.setPlayerStatus(
      slot,
      (coreState.playerStatus(slot) | STATUS_IN_AIR) & ~(STATUS_ON_OBJECT | STATUS_ROLLING),
    );
    coreState.setPlayerAnim(slot, 0x1f);
  }
}

function stepAutoSpinAndTunnel(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
): void {
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  if (abs16(sub16(px, entry.x)) <= 24 && abs16(sub16(py, entry.y)) <= 40) {
    coreState.setPlayerStatus(slot, coreState.playerStatus(slot) | STATUS_ROLLING);
    coreState.setPlayerAnim(slot, 2);
    coreState.setPlayerYRadius(slot, 14);
    coreState.setPlayerXRadius(slot, 7);
    const minSpd = entry.id === OBJECT_ID_AUTO_TUNNEL ? 0x0a00 : 0x0800;
    const dir = entry.hflip ? -1 : 1;
    if (abs16(coreState.playerGroundVel(slot)) < minSpd) {
      const boost = dir < 0 ? neg16(minSpd) : minSpd;
      coreState.setPlayerGroundVel(slot, boost);
      coreState.setPlayerXVel(slot, boost);
    }
  }
}

export interface CollapseData {
  readonly delays: Uint8Array;
  readonly heights?: Uint8Array;
}

interface CollapsePieces {
  readonly active: Uint8Array;
  readonly delay: Uint8Array;
  readonly yOffset: Int32Array;
  readonly yVelocity: Int16Array;
  support: number;
  remaining: number;
}

function createCollapsePieces(count: number): CollapsePieces {
  return { active: new Uint8Array(count), delay: new Uint8Array(count),
    yOffset: new Int32Array(count), yVelocity: new Int16Array(count), support: 0, remaining: 0 };
}

function updateCollapseSupport(entry: StageObjectEntry, state: StageObjectsState, core: CoreState, slot: number): void {
  const pieces = entry.collapse!;
  const mask = shiftLeft16(1, slot);
  const offset = add16(sub16(positionToPixel(core.playerXPos(slot)), entry.x), 60);
  entry.standing = (pieces.support & mask) !== 0;
  if (offset >= 0 && offset < 120) {
    const sample = shiftRightLogical16(entry.hflip ? sub16(119, offset) : offset, 1);
    resolveTopSolid(entry, core, slot, 60, state.collapseData?.heights?.[sample] ?? 24);
  } else {
    if (entry.standing && (core.playerStatus(slot) & STATUS_ON_OBJECT) !== 0) {
      core.setPlayerStatus(slot, (core.playerStatus(slot) & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    }
    entry.standing = false;
  }
  pieces.support = entry.standing ? pieces.support | mask : pieces.support & ~mask;
  entry.standing = pieces.support !== 0;
}

function stepCollapsingPlatform(
  entry: StageObjectEntry, state: StageObjectsState, core: CoreState, slot: number, camX: number, camY: number,
): void {
  const pieces = entry.collapse!;
  let first = 0;
  if (!entry.broken) {
    if (!entry.activated && pieces.support !== 0) {
      entry.activated = true;
      entry.animTimer = 29; // First grounded frame already elapsed.
    } else if (entry.activated && entry.animTimer > 1) {
      entry.animTimer = sub16(entry.animTimer, 1);
    } else if (entry.activated) {
      entry.broken = true;
      state.collapseSfxCount = add16(state.collapseSfxCount, 1);
      pieces.remaining = pieces.active.length;
      let rowDelay = 48;
      let column = 0;
      for (let i = 0; i < pieces.remaining; i = add16(i, 1)) {
        pieces.delay[i] = state.collapseData?.delays[i] ?? sub16(rowDelay, shiftLeft16(column, 2));
        pieces.active[i] = 1;
        column = add16(column, 1);
        if (column === 6) {
          column = 0;
          rowDelay = sub16(rowDelay, 2);
        }
      }
      first = 1; // Children in later object slots get their first update on the split frame.
    }
  }

  if (!entry.broken || pieces.delay[0]! > 0) {
    updateCollapseSupport(entry, state, core, slot);
    const partner = slot ^ 1;
    if (core.playerRoutine(partner) === 2) updateCollapseSupport(entry, state, core, partner);
  }
  if (!entry.broken || pieces.remaining === 0) return;

  for (let i = first; i < pieces.active.length; i = add16(i, 1)) {
    if (!pieces.active[i]) continue;
    if (pieces.delay[i]! > 0) {
      pieces.delay[i] = sub16(pieces.delay[i]!, 1);
      if (i === 0 && pieces.delay[0] === 0) {
        for (let player = 0; player < 2; player = add16(player, 1)) {
          if ((pieces.support & shiftLeft16(1, player)) !== 0) {
            core.setPlayerStatus(player, (core.playerStatus(player) & ~(STATUS_ON_OBJECT | STATUS_PUSHING)) | STATUS_IN_AIR);
          }
        }
        pieces.support = 0;
        entry.standing = false;
      }
      continue;
    }
    pieces.yOffset[i] = add32(pieces.yOffset[i]!, speedToPositionDelta(pieces.yVelocity[i]!));
    pieces.yVelocity[i] = add16(pieces.yVelocity[i]!, 0x38);
    const y = add16(entry.y, positionToPixel(pieces.yOffset[i]!));
    if (y > add16(camY, 288) || y < sub16(camY, 64) ||
        entry.x < sub16(camX, 64) || entry.x > add16(camX, 384)) {
      pieces.active[i] = 0;
      pieces.remaining = sub16(pieces.remaining, 1);
    }
  }
  if (pieces.remaining === 0) entry.activated = false;
}

function stepFloatingPlatform(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  frameCounter: number,
): void {
  if (!entry.broken) {
    const prevX = entry.x;
    const angle = shiftLeft16(frameCounter, 1) & 0xff;
    const offset = shiftRightArithmetic(mulSigned16(getSine(angle), 32), 8);
    if ((entry.subtype & 1) === 0) {
      entry.x = add16(entry.spawnX, offset);
      entry.xPos = pixelToPosition(entry.x);
    } else {
      entry.y = add16(entry.spawnY, offset);
      entry.yPos = pixelToPosition(entry.y);
    }
    if (entry.standing && (entry.subtype & 1) === 0) {
      const dx = sub16(entry.x, prevX);
      coreState.setPlayerXPos(slot, add32(coreState.playerXPos(slot), pixelToPosition(dx)));
    }
  }
  resolveTopSolid(entry, coreState, slot, 32, 16);
}

function stepFallingLog(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
): void {
  const nextY = add16(entry.y, 2);
  entry.y = nextY > add16(entry.spawnY, 128) ? entry.spawnY : nextY;
  entry.yPos = pixelToPosition(entry.y);
  resolveTopSolid(entry, coreState, slot, 24, 8);
}

function stepCorkFloor(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (entry.broken) {
    return;
  }
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const yVel = coreState.playerYVel(slot);
  const status = coreState.playerStatus(slot);

  const hitBottom =
    abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
    py > entry.y &&
    sub16(py, yRad) <= add16(entry.y, 40) &&
    yVel < 0;

  const isRolling =
    (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0 || coreState.playerAnim(slot) === 2;
  const fastEnough =
    abs16(coreState.playerGroundVel(slot)) >= 0x0400 ||
    abs16(coreState.playerXVel(slot)) >= 0x0400 ||
    abs16(yVel) >= 0x0400;
  const touching =
    entry.standing ||
    (abs16(sub16(px, entry.x)) <= add16(16, xRad) &&
      abs16(sub16(py, entry.y)) <= add16(40, yRad));

  if (hitBottom || (isRolling && fastEnough && touching)) {
    const wasStanding = entry.standing;
    entry.broken = true;
    entry.standing = false;
    entry.explosionTimer = 20;
    state.popSfxCount = add16(state.popSfxCount, 1);
    if (wasStanding || (status & STATUS_ON_OBJECT) !== 0) {
      coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
    }
    return;
  }

  resolveSolidBox(entry, coreState, slot, 16, 40);
}

// Fragment tables from docs/specs/objects/aiz-breakable-rock.md section 2. Offsets in pixels,
// velocities in 8.8. Frame 0 uses 8 pieces, frame 1 uses 5 and frame 2 uses 4.
const ROCK_OFFSETS_X: readonly (readonly number[])[] = [
  [-8, 11, -4, 12, -12, 4, -12, 12],
  [-4, 11, -4, -12, 12],
  [-4, 12, -12, 12],
];
const ROCK_OFFSETS_Y: readonly (readonly number[])[] = [
  [-24, -28, -12, -4, 4, 12, 28, 28],
  [-12, -12, -4, 12, 12],
  [-4, -4, 4, 4],
];
// Lateral break, player on the right (running left): X is negative.
const ROCK_LATERAL_RIGHT_X = [-0x300, -0x2c0, -0x2c0, -0x280, -0x280, -0x240, -0x240, -0x200];
const ROCK_LATERAL_RIGHT_Y = [-0x300, -0x280, -0x280, -0x200, -0x180, -0x180, -0x100, -0x100];
// Lateral break, player on the left (running right).
const ROCK_LATERAL_LEFT_X = [0x2c0, 0x300, 0x280, 0x2c0, 0x240, 0x280, 0x200, 0x240];
const ROCK_LATERAL_LEFT_Y = [-0x280, -0x300, -0x200, -0x280, -0x180, -0x180, -0x100, -0x100];
// Vertical and landing breaks for frames 1 and 2.
const ROCK_VERTICAL_X: readonly (readonly number[])[] = [
  [],
  [-0x200, 0x200, -0x100, -0x1b0, 0x1c0],
  [-0x100, 0x100, -0x1b0, 0x1c0],
];
const ROCK_VERTICAL_Y: readonly (readonly number[])[] = [
  [],
  [-0x200, -0x200, -0x1e0, -0x1c0, -0x1c0],
  [-0x200, -0x1e0, -0x1c0, -0x1c0],
];
const ROCK_FRAGMENT_GRAVITY = 0x18;
const ROCK_BREAK_MIN_SPEED = 0x480;
const ROCK_LANDING_BOUNCE = -0x300;
const ROCK_SOLID_MARGIN = 11;

function rockFrame(subtype: number): number {
  return shiftRightLogical16(subtype, 4) & 0x07;
}

// Spawns the fragments of a rock. mode: 0 lateral (side = -1 player on the right, +1 on the left),
// 1 vertical or landing.
function spawnRockFragments(
  state: StageObjectsState,
  entry: StageObjectEntry,
  lateral: boolean,
  side: number,
): void {
  const frame = Math.min(rockFrame(entry.subtype), 2);
  const offsetsX = ROCK_OFFSETS_X[frame] ?? [];
  const offsetsY = ROCK_OFFSETS_Y[frame] ?? [];
  let velX: readonly number[];
  let velY: readonly number[];
  if (lateral) {
    velX = side < 0 ? ROCK_LATERAL_RIGHT_X : ROCK_LATERAL_LEFT_X;
    velY = side < 0 ? ROCK_LATERAL_RIGHT_Y : ROCK_LATERAL_LEFT_Y;
  } else if (frame === 0) {
    velX = ROCK_LATERAL_LEFT_X;
    velY = ROCK_LATERAL_LEFT_Y;
  } else {
    velX = ROCK_VERTICAL_X[frame] ?? [];
    velY = ROCK_VERTICAL_Y[frame] ?? [];
  }

  let next = 0;
  for (let n = 0; n < offsetsX.length; n = add16(n, 1)) {
    while (next < MAX_ROCK_FRAGMENTS && (state.rockFragmentActive[next] ?? 0) !== 0) {
      next = add16(next, 1);
    }
    if (next >= MAX_ROCK_FRAGMENTS) {
      break;
    }
    state.rockFragmentActive[next] = 1;
    state.rockFragmentFrame[next] = add16(3, n & 3);
    state.rockFragmentTimer[next] = 3;
    state.rockFragmentXPos[next] = pixelToPosition(add16(entry.x, offsetsX[n] ?? 0));
    state.rockFragmentYPos[next] = pixelToPosition(add16(entry.y, offsetsY[n] ?? 0));
    state.rockFragmentXVel[next] = velX[n] ?? 0;
    state.rockFragmentYVel[next] = velY[n] ?? 0;
  }
  state.collapseSfxCount = add16(state.collapseSfxCount, 1);
}

function stepRockFragments(state: StageObjectsState, camX: number, camY: number): void {
  for (let i = 0; i < MAX_ROCK_FRAGMENTS; i = add16(i, 1)) {
    if ((state.rockFragmentActive[i] ?? 0) === 0) {
      continue;
    }
    const xPos = add32(state.rockFragmentXPos[i] ?? 0, speedToPositionDelta(state.rockFragmentXVel[i] ?? 0));
    const yPos = add32(state.rockFragmentYPos[i] ?? 0, speedToPositionDelta(state.rockFragmentYVel[i] ?? 0));
    state.rockFragmentXPos[i] = xPos;
    state.rockFragmentYPos[i] = yPos;
    state.rockFragmentYVel[i] = add16(state.rockFragmentYVel[i] ?? 0, ROCK_FRAGMENT_GRAVITY);

    const timer = sub16(state.rockFragmentTimer[i] ?? 0, 1);
    if (timer <= 0) {
      const frame = state.rockFragmentFrame[i] ?? 3;
      state.rockFragmentFrame[i] = frame >= 6 ? 3 : add16(frame, 1);
      state.rockFragmentTimer[i] = 3;
    } else {
      state.rockFragmentTimer[i] = timer;
    }

    const curX = positionToPixel(xPos);
    const curY = positionToPixel(yPos);
    if (
      curX < sub16(camX, 12) ||
      curX > add16(camX, 332) ||
      curY < sub16(camY, 12) ||
      curY > add16(camY, 236)
    ) {
      state.rockFragmentActive[i] = 0;
    }
  }
}

function breakRock(entry: StageObjectEntry): void {
  entry.broken = true;
  entry.active = false;
  entry.standing = false;
  entry.explosionTimer = 0;
}

function pushRock(
  entry: StageObjectEntry, core: CoreState, slot: number, halfH: number,
  side: boolean, terrain?: StageTerrainCollision,
): void {
  const bit = shiftLeft16(1, slot);
  const fromRight = core.playerXPos(slot) > entry.xPos;
  const direction = fromRight ? -1 : 1;
  const face = fromRight ? add16(entry.x, 35) : sub16(entry.x, 35);
  const wasTouching = (entry.rockPushContacts & bit) !== 0 && entry.dir === direction;
  const atFace = positionToPixel(core.playerXPos(slot)) === face &&
    (!fromRight || core.playerXPos(slot) === pixelToPosition(face)) &&
    abs16(sub16(positionToPixel(core.playerYPos(slot)), entry.y)) < add16(halfH, core.playerYRadius(slot));
  const movingAway = fromRight ? core.playerXVel(slot) > 0 : core.playerXVel(slot) < 0;
  if (!atFace || movingAway || !isPressingIntoFace(core, slot, fromRight) || (!side && !wasTouching)) {
    entry.rockPushContacts &= ~bit;
    return;
  }
  core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_PUSHING);
  entry.rockPushContacts |= bit;
  if (!wasTouching) {
    entry.dir = direction;
    entry.animTimer = 16;
  }
  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
    return;
  }
  const nextX = add16(entry.x, direction);
  if (abs16(sub16(nextX, entry.spawnX)) > 64) return;
  entry.x = nextX;
  entry.xPos = pixelToPosition(nextX);
  core.setPlayerXPos(slot, add32(core.playerXPos(slot), pixelToPosition(direction)));
  if (terrain) {
    terrain.findFloor(entry.x, add16(entry.y, halfH), 0x0c, _objFloorScratch);
    entry.y = add16(entry.y, _objFloorScratch.dist);
    entry.yPos = pixelToPosition(entry.y);
  }
}

function stepRock(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  terrain?: StageTerrainCollision,
): void {
  if (entry.broken) {
    return;
  }

  // Frames 0..2 are the AIZ1 sizes from the spec. Frames 3..7 belong to other zones and have no
  // spec yet, so they keep the old 16 x 16 box.
  const rawFrame = rockFrame(entry.subtype);
  const frame = Math.min(rawFrame, 2);
  const halfH = rawFrame > 2 ? 16 : frame === 0 ? 39 : frame === 1 ? 23 : 15;
  // The original box is halfWidth + 11, wide enough for the player's own radius; ours adds the
  // radius, so the solid width is trimmed to land on the same 24 + 11 edge.
  const xRad = coreState.playerXRadius(slot);
  const halfW = rawFrame > 2 ? 16 : sub16(add16(24, ROCK_SOLID_MARGIN), xRad);

  const nibble = entry.subtype & 0x0f;
  const lateralRule = nibble !== 0x0f && (nibble & 0x04) !== 0;
  const verticalRule = nibble !== 0x0f && !lateralRule && (nibble & 0x08) !== 0;
  const commonRule = nibble !== 0x0f && !lateralRule && !verticalRule;
  const landingRule = commonRule && (nibble & 1) !== 0;

  const px = positionToPixel(coreState.playerXPos(slot));
  const status = coreState.playerStatus(slot);
  const savedXVel = coreState.playerXVel(slot);
  const savedYVel = coreState.playerYVel(slot);
  const wasStanding = entry.standing;
  const contact = resolveSolidBox(entry, coreState, slot, halfW, halfH);

  const spinning = (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0;
  if (commonRule && (nibble & 2) !== 0) {
    pushRock(entry, coreState, slot, halfH, contact === 'side', terrain);
  }
  if (lateralRule && contact === 'side') {
    const dx = sub16(px, entry.x);
    const towards = dx > 0 ? savedXVel < 0 : savedXVel > 0;
    const grounded = (status & STATUS_IN_AIR) === 0;
    const fireShield = (coreState.playerStatusSecondary(slot) & STATUS2_FIRE_SHIELD) !== 0;
    const knuckles = coreState.playerCharacterId(slot) === CHARACTER_KNUCKLES;
    const superForm = coreState.superSonicKnuxFlag(slot) !== 0;
    const fast = abs16(savedXVel) >= ROCK_BREAK_MIN_SPEED;
    const knuxOnly = (entry.subtype & 0x80) !== 0;
    const canBreak = knuxOnly
      ? knuckles
      : knuckles || superForm || (spinning && fast);
    if (towards && (grounded || (fireShield && spinning && fast)) && canBreak) {
      breakRock(entry);
      spawnRockFragments(state, entry, true, dx > 0 ? -1 : 1);
      coreState.setPlayerXVel(slot, savedXVel);
      coreState.setPlayerGroundVel(slot, savedXVel);
      coreState.setPlayerStatus(slot, status & ~STATUS_PUSHING);
      coreState.setPlayerXPos(
        slot,
        add32(coreState.playerXPos(slot), pixelToPosition(dx > 0 ? 4 : -4)),
      );
      return;
    }
  }

  if (landingRule && contact === 'top' && !wasStanding && spinning) {
    breakRock(entry);
    spawnRockFragments(state, entry, false, 0);
    coreState.setPlayerYVel(slot, ROCK_LANDING_BOUNCE);
    coreState.setPlayerStatus(
      slot,
      (coreState.playerStatus(slot) | STATUS_IN_AIR | STATUS_ROLLING) & ~STATUS_ON_OBJECT,
    );
    coreState.setPlayerXRadius(slot, 7);
    coreState.setPlayerYRadius(slot, 14);
    return;
  }

  if (verticalRule) {
    const above = contact === 'top';
    const below = contact === 'bottom';
    if (above || below) {
      breakRock(entry);
      spawnRockFragments(state, entry, false, 0);
      if (above) {
        coreState.setPlayerStatus(slot, (coreState.playerStatus(slot) & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
      }
      coreState.setPlayerYVel(slot, savedYVel);
    }
  }
}

function spawnStageProjectile(
  state: StageObjectsState,
  kind: number,
  x: number,
  y: number,
  xVel: number,
  yVel: number,
  gravity: number,
): void {
  for (let i = 0; i < MAX_STAGE_PROJECTILES; i = add16(i, 1)) {
    if ((state.projectileActive[i] ?? 0) === 0) {
      state.projectileActive[i] = 1;
      state.projectileKind[i] = kind;
      state.projectileHarmful[i] = 1;
      state.projectileXPos[i] = pixelToPosition(x);
      state.projectileYPos[i] = pixelToPosition(y);
      state.projectileXVel[i] = xVel;
      state.projectileYVel[i] = yVel;
      state.projectileGravity[i] = gravity;
      state.projectileCount = add16(state.projectileCount, 1);
      return;
    }
  }
}

function spawnStageBubble(
  state: StageObjectsState,
  subtype: number,
  x: number,
  y: number,
): void {
  for (let i = 0; i < MAX_STAGE_BUBBLES; i = add16(i, 1)) {
    if ((state.bubbleActive[i] ?? 0) === 0) {
      state.bubbleActive[i] = 1;
      state.bubbleSubtype[i] = subtype;
      state.bubbleBreathable[i] = 0;
      state.bubbleFrame[i] = subtype;
      state.bubbleTimer[i] = subtype === 2 ? 15 : 0;
      state.bubbleWobble[i] = 0;
      state.bubbleBaseX[i] = x;
      state.bubbleXPos[i] = pixelToPosition(x);
      state.bubbleYPos[i] = pixelToPosition(y);
      state.bubbleCount = add16(state.bubbleCount, 1);
      return;
    }
  }
}

function isPlayerInstaShieldActive(coreState: CoreState, slot: number): boolean {
  return (
    usesSonicMoves(coreState.playerCharacterId(slot)) &&
    (coreState.playerStatusSecondary(slot) & 0x73) === 0 &&
    coreState.playerDoubleJumpFlag(slot) === 1
  );
}

function isPlayerAttackingEnemy(
  coreState: CoreState,
  slot: number,
  enemyY: number,
  isInstaShield: boolean,
): boolean {
  const status2 = coreState.playerStatusSecondary(slot);
  if (isSuperFormActive(coreState, slot) || (status2 & STATUS2_INVINCIBLE) !== 0 || isInstaShield) {
    return true;
  }
  const anim = coreState.playerAnim(slot);
  const status = coreState.playerStatus(slot);
  if (anim === 2 || anim === 9 || (status & (STATUS_ROLLING | STATUS_ROLL_JUMP)) !== 0) {
    return true;
  }
  const charId = coreState.playerCharacterId(slot);
  const dbl = coreState.playerDoubleJumpFlag(slot);
  if (charId === CHARACTER_KNUCKLES && (dbl === 1 || dbl === 3)) {
    return true;
  }
  if (
    charId === CHARACTER_TAILS &&
    dbl !== 0 &&
    (status & STATUS_UNDERWATER) === 0 &&
    positionToPixel(coreState.playerYPos(slot)) > enemyY
  ) {
    return true;
  }
  return false;
}

function awardEnemyChainScore(state: StageObjectsState, coreState: CoreState): void {
  const bonusIdx = coreState.chainBonusCounter;
  const nextChain = add16(bonusIdx, 2);
  coreState.chainBonusCounter = nextChain;

  let points: number;
  if (nextChain >= 32) {
    points = 1000;
  } else if (bonusIdx === 0) {
    points = 10;
  } else if (bonusIdx === 2) {
    points = 20;
  } else if (bonusIdx === 4) {
    points = 50;
  } else {
    points = 100;
  }

  state.lastEnemyScoreAwarded = points;
  addToScore(coreState, points);
}

function destroyBadnikOnAttack(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  entry.active = false;
  entry.broken = true;
  entry.explosionTimer = 20;
  state.popSfxCount = add16(state.popSfxCount, 1);

  awardEnemyChainScore(state, coreState);

  const py = positionToPixel(coreState.playerYPos(slot));
  const yVel = coreState.playerYVel(slot);
  if (yVel < 0) {
    coreState.setPlayerYVel(slot, add16(yVel, 0x0100));
  } else if (py < entry.y) {
    coreState.setPlayerYVel(slot, neg16(yVel));
  } else {
    coreState.setPlayerYVel(slot, sub16(yVel, 0x0100));
  }

  if (entry.id === OBJECT_ID_CATERKILLER_JR && entry.childStart >= 0) {
    for (let s = 0; s < entry.childCount; s = add16(s, 1)) {
      const idx = add16(entry.childStart, s);
      if ((state.caterSegmentActive[idx] ?? 0) !== 0) {
        state.caterSegmentHarmful[idx] = 0;
        state.caterSegmentScattered[idx] = 1;
        state.caterSegmentXVel[idx] = (s & 1) === 0 ? -0x0100 : 0x0100;
        state.caterSegmentYVel[idx] = -0x0200;
      }
    }
  }
}

function checkTouchVulnerableEnemy(
  entry: StageObjectEntry,
  halfW: number,
  halfH: number,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if ((coreState.playerObjectControl(slot) & 0xa0) !== 0 || coreState.playerRoutine(slot) >= 4) {
    return;
  }

  const isInstaShield = isPlayerInstaShieldActive(coreState, slot);
  const pHalfW = isInstaShield ? 24 : 8;
  const rawYRad = coreState.playerYRadius(slot);
  const pHalfH = isInstaShield ? 24 : sub16(rawYRad > 0 ? rawYRad : 19, 3);

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));

  if (
    Math.abs(sub16(px, entry.x)) > add16(pHalfW, halfW) ||
    Math.abs(sub16(py, entry.y)) > add16(pHalfH, halfH)
  ) {
    return;
  }

  if (isPlayerAttackingEnemy(coreState, slot, entry.y, isInstaShield)) {
    destroyBadnikOnAttack(entry, state, coreState, slot);
    return;
  }

  const status2 = coreState.playerStatusSecondary(slot);
  if ((status2 & STATUS2_INVINCIBLE) === 0 && coreState.playerInvulnerabilityTimer(slot) === 0) {
    hurtCharacter(coreState, slot, entry.x, ringManager, false);
  }
}

function checkTouchHarmfulBox(
  hazardX: number,
  hazardY: number,
  halfW: number,
  halfH: number,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): boolean {
  if ((coreState.playerObjectControl(slot) & 0xa0) !== 0 || coreState.playerRoutine(slot) >= 4) {
    return false;
  }

  const isInstaShield = isPlayerInstaShieldActive(coreState, slot);
  const status2 = coreState.playerStatusSecondary(slot);
  if (isSuperFormActive(coreState, slot) || (status2 & STATUS2_INVINCIBLE) !== 0 || isInstaShield) {
    return false;
  }
  if (coreState.playerInvulnerabilityTimer(slot) !== 0) {
    return false;
  }

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const pHalfW = 8;
  const rawYRad = coreState.playerYRadius(slot);
  const pHalfH = sub16(rawYRad > 0 ? rawYRad : 19, 3);

  if (
    Math.abs(sub16(px, hazardX)) <= add16(pHalfW, halfW) &&
    Math.abs(sub16(py, hazardY)) <= add16(pHalfH, halfH)
  ) {
    hurtCharacter(coreState, slot, hazardX, ringManager, false);
    return true;
  }
  return false;
}

function stepSpikes(
  entry: StageObjectEntry,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  const mode = entry.subtype & 0x0f;
  if (mode === 1 || mode === 2) {
    if (entry.retractWait > 0) {
      entry.retractWait = sub16(entry.retractWait, 1);
    } else {
      if (entry.subPhase === 0) {
        entry.retractOffset = add16(entry.retractOffset, 0x0800);
        if (entry.retractOffset >= 0x2000) {
          entry.retractOffset = 0x2000;
          entry.subPhase = 1;
          entry.retractWait = 60;
        }
      } else {
        entry.retractOffset = sub16(entry.retractOffset, 0x0800);
        if (entry.retractOffset <= 0) {
          entry.retractOffset = 0;
          entry.subPhase = 0;
          entry.retractWait = 60;
        }
      }
    }
    const deltaPx = shiftRightArithmetic16(entry.retractOffset, 8);
    if (mode === 1) {
      entry.y = add16(entry.spawnY, deltaPx);
    } else {
      entry.x = add16(entry.spawnX, deltaPx);
    }
  }

  const frame = shiftRightLogical16(entry.subtype, 4) & 0x07;
  const halfW = frame < 4 ? add16(16, shiftLeft16(frame, 4)) : 16;
  const halfH = frame < 4 ? 16 : add16(16, shiftLeft16(sub16(frame, 4), 4));

  const prevYPos = coreState.playerYPos(slot);
  const prevYVel = coreState.playerYVel(slot);
  const px = positionToPixel(prevYPos === 0 ? coreState.playerXPos(slot) : coreState.playerXPos(slot));
  const py = positionToPixel(prevYPos);
  const xRad = coreState.playerXRadius(slot);
  const yRad = coreState.playerYRadius(slot);
  const hitBottom =
    frame < 4 &&
    entry.vflip &&
    prevYVel < 0 &&
    abs16(sub16(px, entry.x)) <= add16(halfW, xRad) &&
    py > entry.y &&
    sub16(py, yRad) <= add16(entry.y, halfH);

  resolveSolidBox(entry, coreState, slot, halfW, halfH);

  const curPx = positionToPixel(coreState.playerXPos(slot));
  const curPy = positionToPixel(coreState.playerYPos(slot));
  const status = coreState.playerStatus(slot);
  const hitTop = frame < 4 && !entry.vflip && entry.standing;
  const hitSide =
    frame >= 4 &&
    (status & STATUS_PUSHING) !== 0 &&
    abs16(sub16(curPy, entry.y)) <= add16(halfH, yRad) &&
    abs16(sub16(curPx, entry.x)) <= add16(halfW, add16(xRad, 2));

  if (hitTop || hitBottom || hitSide) {
    const status2 = coreState.playerStatusSecondary(slot);
    if (
      !isSuperFormActive(coreState, slot) && (status2 & STATUS2_INVINCIBLE) === 0 &&
      coreState.playerInvulnerabilityTimer(slot) === 0 &&
      coreState.playerRoutine(slot) < 4
    ) {
      coreState.setPlayerYPos(slot, sub32(prevYPos, speedToPositionDelta(prevYVel)));
      entry.standing = false;
      hurtCharacter(coreState, slot, entry.x, ringManager, true);
    }
  }
}

function stepBloominator(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  const onScreen = entry.x >= sub16(camX, 64) && entry.x <= add16(camX, 384);
  if (entry.routine === 0) {
    entry.mappingFrame = 0;
    if (onScreen) {
      if (entry.animTimer > 0) {
        entry.animTimer = sub16(entry.animTimer, 1);
      } else {
        entry.routine = 1;
        entry.animStep = 0;
        entry.animTimer = BLOOM_ANIM_DURATIONS[0] ?? 8;
        entry.mappingFrame = BLOOM_ANIM_FRAMES[0] ?? 0;
      }
    }
  } else {
    if (entry.animTimer > 0) {
      entry.animTimer = sub16(entry.animTimer, 1);
    }
    if (entry.animTimer <= 0) {
      const nextStep = add16(entry.animStep, 1);
      if (nextStep >= BLOOM_ANIM_FRAMES.length) {
        entry.routine = 0;
        entry.animStep = 0;
        entry.animTimer = 120;
        entry.mappingFrame = 0;
      } else {
        entry.animStep = nextStep;
        entry.mappingFrame = BLOOM_ANIM_FRAMES[nextStep] ?? 0;
        entry.animTimer = BLOOM_ANIM_DURATIONS[nextStep] ?? 5;
        if (nextStep === 3 || nextStep === 7) {
          entry.shotCount = add16(entry.shotCount, 1);
          const xVel = (entry.shotCount & 1) !== 0 ? -0x0100 : 0x0100;
          spawnStageProjectile(state, 1, entry.x, sub16(entry.y, 16), xVel, -0x0500, 0x0038);
        }
      }
    }
  }

  checkTouchVulnerableEnemy(entry, 12, 24, state, coreState, slot, ringManager);
}

// Half extents of the objects Rhinobot must not walk through (same boxes the player collides with).
let _solidHalfW = 0;
let _solidHalfH = 0;

function solidHalfExtents(other: StageObjectEntry): boolean {
  if (other.broken) {
    return false;
  }
  if (other.id === OBJECT_ID_SPIKES) {
    const frame = shiftRightLogical16(other.subtype, 4) & 0x07;
    _solidHalfW = frame < 4 ? add16(16, shiftLeft16(frame, 4)) : 16;
    _solidHalfH = frame < 4 ? 16 : add16(16, shiftLeft16(sub16(frame, 4), 4));
    return true;
  }
  if (other.id === OBJECT_ID_ROCK) {
    const frame = shiftRightLogical16(other.subtype, 4) & 0x07;
    _solidHalfW = frame < 2 ? 24 : 16;
    _solidHalfH = frame === 0 ? 36 : frame === 1 ? 24 : 16;
    if (frame === 1) _solidHalfW = 24;
    return true;
  }
  if (other.id === OBJECT_ID_MONITOR) {
    _solidHalfW = 25;
    _solidHalfH = 16;
    return true;
  }
  if (other.id === OBJECT_ID_SPRING) {
    const dir = shiftRightLogical16(other.subtype, 4) & 0x07;
    _solidHalfW = dir === 0 || dir === 2 ? 24 : dir === 1 ? 8 : 16;
    _solidHalfH = dir === 0 || dir === 2 ? 8 : 16;
    return true;
  }
  return false;
}

function rhinobotBlockedAhead(entry: StageObjectEntry, state: StageObjectsState): boolean {
  // Look one frame ahead: front edge plus this frame's travel (and the 0x0010 acceleration step).
  const reach = add16(RHINOBOT_HALF_W, add16(abs16(shiftRightArithmetic16(entry.xVel, 8)), 1));
  const aheadX = add16(entry.x, entry.dir < 0 ? -reach : reach);
  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const other = state.entries[i];
    if (other === undefined || other === entry || !solidHalfExtents(other)) {
      continue;
    }
    if (
      abs16(sub16(aheadX, other.x)) < _solidHalfW &&
      abs16(sub16(entry.y, other.y)) < add16(_solidHalfH, RHINOBOT_HALF_W)
    ) {
      return true;
    }
  }
  return false;
}

const RHINOBOT_HALF_W = 8;

function stepRhinobot(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));

  if (entry.routine === 0) {
    const dx = sub16(px, entry.x);
    const dy = sub16(py, entry.y);
    const inFront = entry.dir < 0 ? dx < 0 : dx > 0;
    if (inFront && abs16(dx) <= 96 && abs16(dy) <= 32) {
      entry.routine = 1;
      entry.animTimer = 32;
      entry.xVel = 0;
      entry.mappingFrame = 0;
    } else {
      if (terrain !== undefined) {
        const probeX = add16(entry.x, entry.dir < 0 ? -4 : 4);
        terrain.findFloor(probeX, add16(entry.y, 16), 0x0c, _objFloorScratch);
        if (_objFloorScratch.dist >= -1 && _objFloorScratch.dist < 12) {
          entry.y = add16(entry.y, _objFloorScratch.dist);
          entry.yPos = pixelToPosition(entry.y);
        } else {
          entry.xVel = 0;
          entry.dir = -entry.dir;
          entry.subPhase = 0;
        }
      }

      if (rhinobotBlockedAhead(entry, state)) {
        entry.xVel = 0;
        entry.dir = -entry.dir;
        entry.subPhase = 0;
      }

      const targetVel = entry.dir < 0 ? -0x0300 : 0x0300;
      if (entry.subPhase === 0) {
        const accel = entry.dir < 0 ? -0x0010 : 0x0010;
        entry.xVel = add16(entry.xVel, accel);
        if (entry.xVel === targetVel) {
          entry.subPhase = 1;
        }
      } else {
        const decel = entry.dir < 0 ? 0x0010 : -0x0010;
        entry.xVel = add16(entry.xVel, decel);
        entry.mappingFrame = abs16(entry.xVel) <= 0x0280 ? 2 : 0;
        if (entry.xVel === 0) {
          entry.dir = -entry.dir;
          entry.subPhase = 0;
          entry.mappingFrame = 0;
        }
      }

      entry.xPos = add32(entry.xPos, speedToPositionDelta(entry.xVel));
      entry.x = positionToPixel(entry.xPos);
      if (terrain === undefined) {
        const offset = sub16(entry.x, entry.spawnX);
        if (offset <= -64) {
          entry.x = sub16(entry.spawnX, 64);
          entry.xPos = pixelToPosition(entry.x);
          entry.xVel = 0;
          entry.dir = 1;
          entry.subPhase = 0;
        } else if (offset >= 64) {
          entry.x = add16(entry.spawnX, 64);
          entry.xPos = pixelToPosition(entry.x);
          entry.xVel = 0;
          entry.dir = -1;
          entry.subPhase = 0;
        }
      }
    }
  } else if (entry.routine === 1) {
    if (entry.animTimer > 0) {
      entry.animTimer = sub16(entry.animTimer, 1);
    }
    if (entry.animTimer <= 0) {
      entry.routine = 2;
      entry.xVel = entry.dir < 0 ? -0x0400 : 0x0400;
    }
  } else if (rhinobotBlockedAhead(entry, state)) {
    entry.xVel = 0;
    entry.dir = -entry.dir;
    entry.routine = 0;
    entry.subPhase = 0;
  } else {
    entry.xPos = add32(entry.xPos, speedToPositionDelta(entry.xVel));
    entry.x = positionToPixel(entry.xPos);
    if (terrain !== undefined) {
      const probeX = add16(entry.x, entry.dir < 0 ? -4 : 4);
      terrain.findFloor(probeX, add16(entry.y, 16), 0x0c, _objFloorScratch);
      if (_objFloorScratch.dist >= -1 && _objFloorScratch.dist < 12) {
        entry.y = add16(entry.y, _objFloorScratch.dist);
        entry.yPos = pixelToPosition(entry.y);
      } else {
        entry.xVel = 0;
        entry.dir = -entry.dir;
        entry.routine = 0;
        entry.subPhase = 0;
      }
    } else if (abs16(sub16(entry.x, entry.spawnX)) >= 128) {
      entry.xVel = 0;
      entry.dir = -entry.dir;
      entry.routine = 0;
      entry.subPhase = 0;
    }
  }

  checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, slot, ringManager);
}

interface MonkeyArmState {
  readonly x: Int16Array;
  readonly y: Int16Array;
  readonly history: Uint8Array;
  cursor: number;
  /** Shoulder angle in the unflipped object's coordinate system. */
  angle: number;
  routine: number;
  direction: number;
  wait: number;
  raised: boolean;
  handFrame: 4 | 6;
}

function placeMonkeyArm(entry: StageObjectEntry, arm: MonkeyArmState): void {
  arm.x[0] = add16(entry.x, entry.hflip ? -14 : 14);
  arm.y[0] = sub16(entry.y, entry.mappingFrame === 0 ? 2 : 4);
  for (let link = 1; link < 5; link = add16(link, 1)) {
    const delay = shiftLeft16(link, arm.raised ? 1 : 2);
    const angle = arm.history[sub16(arm.cursor, delay) & 31]!;
    const facing = entry.hflip ? neg16(angle) & 0xff : angle;
    // GetSineCosine returns 8.8. Multiplying by radius 8 then shifting by 8 is a shift by 5.
    arm.x[link] = add16(arm.x[sub16(link, 1)]!, shiftRightArithmetic(getSine(facing), 5));
    arm.y[link] = add16(arm.y[sub16(link, 1)]!, shiftRightArithmetic(getCosine(facing), 5));
  }
}

function monkeySeesPlayer(entry: StageObjectEntry, core: CoreState): boolean {
  let nearest = 128;
  let ahead = false;
  for (let player = 0; player < 2; player = add16(player, 1)) {
    if (core.playerRoutine(player) !== 2) continue;
    const dx = sub16(positionToPixel(core.playerXPos(player)), entry.x);
    const distance = Math.abs(dx);
    if (distance < nearest) {
      nearest = distance;
      ahead = entry.hflip ? dx > 0 : dx < 0;
    }
  }
  return ahead;
}

function beginMonkeySwing(arm: MonkeyArmState, core: CoreState): void {
  // Deterministic draw for direction and a 0..60-frame wait in steps of four.
  let seed = core.rngSeed || 1;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  core.rngSeed = seed >>> 0;
  arm.direction = (seed & 1) === 0 ? -1 : 1;
  arm.wait = seed & 0x3c;
  arm.routine = 2;
}

function stepMonkeyArm(entry: StageObjectEntry, state: StageObjectsState, core: CoreState): void {
  const arm = entry.monkeyArm!;
  let release = false;
  switch (arm.routine) {
    case 0:
      arm.angle = add16(arm.angle, 4);
      if (arm.angle === 0x80) beginMonkeySwing(arm, core);
      break;
    case 2:
      if (arm.wait > 0) {
        arm.wait = sub16(arm.wait, 1);
      } else {
        const next = add16(arm.angle, arm.direction);
        arm.angle = Math.max(0x20, Math.min(next, 0x80));
        if (next >= 0x80) arm.direction = -1;
        if (next <= 0x20) arm.direction = 1;
      }
      if (monkeySeesPlayer(entry, core)) {
        arm.raised = true;
        arm.handFrame = 6;
        arm.routine = 4;
      }
      break;
    case 4:
      arm.angle = Math.min(0xc0, add16(arm.angle, 4));
      if (arm.angle === 0xc0) arm.routine = 6;
      break;
    case 6:
      arm.angle = add16(arm.angle, 8) & 0xff;
      if (arm.angle === 0x60) arm.routine = 8;
      break;
    case 8:
      arm.angle = add16(arm.angle, 2);
      if (arm.angle > 0x7c && arm.handFrame === 6) {
        arm.handFrame = 4;
        release = true;
      }
      if (arm.angle === 0x80) arm.routine = 10;
      break;
    case 10:
      arm.raised = false;
      beginMonkeySwing(arm, core);
      break;
  }
  arm.cursor = add16(arm.cursor, 1) & 31;
  arm.history[arm.cursor] = arm.angle;
  placeMonkeyArm(entry, arm);
  if (release) {
    spawnStageProjectile(state, 2, arm.x[4]!, arm.y[4]!, entry.hflip ? 0x200 : -0x200, -0x400, 0x20);
    state.missileThrowSfxCount = add16(state.missileThrowSfxCount, 1);
  }
}

function stepMonkeyDude(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }
  if (!entry.active) {
    return;
  }

  const climbSteps = shiftRightLogical16(entry.subtype, 2);

  if (entry.routine === 0) {
    entry.mappingFrame = entry.phase < 8 ? 0 : 1;
    entry.phase = add16(entry.phase, 1) & 0x0f;
    if (entry.animTimer > 0) {
      entry.animTimer = sub16(entry.animTimer, 1);
    } else if (climbSteps > 0) {
      entry.routine = 1;
      entry.phase = 0;
      entry.mappingFrame = 0;
      if (entry.shotCount <= 0) {
        entry.shotCount = climbSteps;
      }
    }
  } else {
    entry.phase = add16(entry.phase, 1);
    if (entry.phase >= 8) {
      entry.phase = 0;
      const nextFrame = entry.mappingFrame === 0 ? 2 : 0;
      entry.mappingFrame = nextFrame;

      if (entry.subPhase === 0 && nextFrame === 0) {
        entry.y = add16(entry.y, 8);
        entry.yPos = pixelToPosition(entry.y);
        entry.shotCount = sub16(entry.shotCount, 1);
        if (entry.shotCount <= 1) {
          entry.subPhase = 1;
          entry.shotCount = climbSteps;
          entry.animTimer = 59;
          entry.routine = 0;
        }
      } else if (entry.subPhase === 1 && nextFrame === 2) {
        entry.shotCount = sub16(entry.shotCount, 1);
        if (entry.shotCount > 0) {
          entry.y = sub16(entry.y, 8);
          entry.yPos = pixelToPosition(entry.y);
        } else {
          entry.subPhase = 0;
          entry.shotCount = climbSteps;
          entry.animTimer = 59;
          entry.routine = 0;
        }
      }
    }
  }

  checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, slot, ringManager);
  const partner = slot ^ 1;
  if (entry.active && coreState.playerRoutine(partner) === 2) {
    checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, partner, ringManager);
  }
  if (entry.active) stepMonkeyArm(entry, state, coreState);
}

function stepCaterKillerJr(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
  ringManager?: RingManagerState,
): void {
  if (entry.explosionTimer > 0) {
    entry.explosionTimer = sub16(entry.explosionTimer, 1);
  }

  // Step body segments even after head is destroyed (for scatter fall)
  if (entry.childStart >= 0) {
    for (let s = 0; s < entry.childCount; s = add16(s, 1)) {
      const idx = add16(entry.childStart, s);
      if ((state.caterSegmentActive[idx] ?? 0) === 0) {
        continue;
      }

      if ((state.caterSegmentScattered[idx] ?? 0) !== 0) {
        let sxPos = state.caterSegmentXPos[idx] ?? 0;
        let syPos = state.caterSegmentYPos[idx] ?? 0;
        const sxVel = state.caterSegmentXVel[idx] ?? 0;
        let syVel = state.caterSegmentYVel[idx] ?? 0;
        sxPos = add32(sxPos, speedToPositionDelta(sxVel));
        syPos = add32(syPos, speedToPositionDelta(syVel));
        syVel = add16(syVel, 0x0038);
        state.caterSegmentXPos[idx] = sxPos;
        state.caterSegmentYPos[idx] = syPos;
        state.caterSegmentYVel[idx] = syVel;
        if (coreState.cameraMaxYPos > 0 && positionToPixel(syPos) > add16(coreState.cameraMaxYPos, 256)) {
          state.caterSegmentActive[idx] = 0;
        }
        continue;
      }

      const delay = state.caterSegmentDelay[idx] ?? 0;
      if (delay > 0) {
        state.caterSegmentDelay[idx] = sub16(delay, 1);
      } else {
        let sxPos = state.caterSegmentXPos[idx] ?? 0;
        let syPos = state.caterSegmentYPos[idx] ?? 0;
        let sxVel = state.caterSegmentXVel[idx] ?? 0;
        let syVel = state.caterSegmentYVel[idx] ?? 0;
        let segRoutine = state.caterSegmentRoutine[idx] ?? 4;
        let swingCount = state.caterSegmentSwingCount[idx] ?? 0;

        sxPos = add32(sxPos, speedToPositionDelta(sxVel));
        syPos = add32(syPos, speedToPositionDelta(syVel));

        if (segRoutine === 4) {
          const goingDown = (swingCount & 1) !== 0;
          syVel = add16(syVel, goingDown ? 0x0008 : -0x0008);
          if ((!goingDown && syVel <= -0x0080) || (goingDown && syVel >= 0x0080)) {
            swingCount = sub16(swingCount, 1);
            if (swingCount < 0) {
              segRoutine = 6;
              syVel = 0x0100;
            }
          }
        } else if (segRoutine === 6) {
          syVel = sub16(syVel, 0x0008);
          if (syVel <= -0x0100) {
            segRoutine = 8;
            sxVel = neg16(sxVel);
          }
        } else {
          syVel = add16(syVel, 0x0008);
          if (syVel >= 0x0100) {
            segRoutine = 4;
            syVel = 0x0080;
            swingCount = 3;
          }
        }

        state.caterSegmentXPos[idx] = sxPos;
        state.caterSegmentYPos[idx] = syPos;
        state.caterSegmentXVel[idx] = sxVel;
        state.caterSegmentYVel[idx] = syVel;
        state.caterSegmentRoutine[idx] = segRoutine;
        state.caterSegmentSwingCount[idx] = swingCount;
      }

      if ((state.caterSegmentHarmful[idx] ?? 0) !== 0) {
        const segX = positionToPixel(state.caterSegmentXPos[idx] ?? 0);
        const segY = positionToPixel(state.caterSegmentYPos[idx] ?? 0);
        const half = state.caterSegmentHalfSize[idx] ?? 8;
        checkTouchHarmfulBox(segX, segY, half, half, coreState, slot, ringManager);
      }
    }
  }

  if (!entry.active) {
    return;
  }

  entry.xPos = add32(entry.xPos, speedToPositionDelta(entry.xVel));
  entry.yPos = add32(entry.yPos, speedToPositionDelta(entry.yVel));
  entry.x = positionToPixel(entry.xPos);
  entry.y = positionToPixel(entry.yPos);

  if (entry.routine === 4) {
    const goingDown = (entry.shotCount & 1) !== 0;
    entry.yVel = add16(entry.yVel, goingDown ? 0x0008 : -0x0008);
    if ((!goingDown && entry.yVel <= -0x0080) || (goingDown && entry.yVel >= 0x0080)) {
      entry.shotCount = sub16(entry.shotCount, 1);
      if (entry.shotCount < 0) {
        entry.routine = 6;
        entry.yVel = 0x0100;
      }
    }
  } else if (entry.routine === 6) {
    entry.yVel = sub16(entry.yVel, 0x0008);
    if (entry.yVel <= -0x0100) {
      entry.routine = 8;
      entry.xVel = neg16(entry.xVel);
      entry.dir = -entry.dir;
    }
  } else {
    entry.yVel = add16(entry.yVel, 0x0008);
    if (entry.yVel >= 0x0100) {
      entry.routine = 4;
      entry.yVel = 0x0080;
      entry.shotCount = 3;
    }
  }

  checkTouchVulnerableEnemy(entry, 8, 8, state, coreState, slot, ringManager);
}

function stepBubbler(
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
): void {
  const waterLevel = coreState.waterLevel;
  if (waterLevel <= 0 || entry.y <= waterLevel) {
    return;
  }

  if (entry.animTimer > 0) {
    entry.animTimer = sub16(entry.animTimer, 1);
    return;
  }

  const period = entry.subtype & 0x7f;
  const cyclePeriod = add16(period, 1);
  const curCount = add16(entry.shotCount, 1);
  const spawnLarge = curCount >= cyclePeriod;
  entry.shotCount = spawnLarge ? 0 : curCount;

  const subtype = spawnLarge ? 2 : (entry.phase & 1);
  entry.phase = add16(entry.phase, 1) & 0x0f;
  const offsetX = sub16((entry.phase & 0x0f), 8);
  spawnStageBubble(state, subtype, add16(entry.x, offsetX), entry.y);

  // Deterministic burst spacing in [60..128] frames using levelFrameCounter
  entry.animTimer = spawnLarge ? 128 : 60;
}

function stepStageBubbles(
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  if (state.bubbleCount === 0) {
    return;
  }

  const waterLevel = coreState.waterLevel;
  const px = positionToPixel(coreState.playerXPos(slot));
  const py = positionToPixel(coreState.playerYPos(slot));
  const canBreathe =
    coreState.playerRoutine(slot) < 6 &&
    coreState.playerObjectControl(slot) < 0x80 &&
    (coreState.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) === 0;

  for (let i = 0; i < MAX_STAGE_BUBBLES; i = add16(i, 1)) {
    if ((state.bubbleActive[i] ?? 0) === 0) {
      continue;
    }

    const nextYPos = add32(state.bubbleYPos[i] ?? 0, speedToPositionDelta(-0x0088));
    const curY = positionToPixel(nextYPos);
    if (waterLevel > 0 && curY <= waterLevel) {
      state.bubbleActive[i] = 0;
      state.bubbleCount = sub16(state.bubbleCount, 1);
      continue;
    }

    state.bubbleYPos[i] = nextYPos;
    const wobble = add16(state.bubbleWobble[i] ?? 0, 1) & 0x7f;
    state.bubbleWobble[i] = wobble;
    const wobbleIdx = shiftRightLogical16(wobble, 3) & 0x0f;
    const curX = add16(state.bubbleBaseX[i] ?? 0, BUBBLE_WOBBLE_OFFSET[wobbleIdx] ?? 0);
    state.bubbleXPos[i] = pixelToPosition(curX);

    if ((state.bubbleSubtype[i] ?? 0) === 2 && (state.bubbleBreathable[i] ?? 0) === 0) {
      const timer = sub16(state.bubbleTimer[i] ?? 0, 1);
      if (timer <= 0) {
        const nextFrame = add16(state.bubbleFrame[i] ?? 2, 1);
        state.bubbleFrame[i] = nextFrame;
        if (nextFrame >= 6) {
          state.bubbleBreathable[i] = 1;
        } else {
          state.bubbleTimer[i] = 15;
        }
      } else {
        state.bubbleTimer[i] = timer;
      }
    }

    if (canBreathe && (state.bubbleBreathable[i] ?? 0) !== 0) {
      if (
        px >= sub16(curX, 16) &&
        px < add16(curX, 16) &&
        py > curY &&
        py < add16(curY, 16)
      ) {
        coreState.setPlayerAirLeft(slot, 30);
        coreState.waterAirSubTimer = 59;
        coreState.drownCountdownNumber = -1;
        coreState.setPlayerXVel(slot, 0);
        coreState.setPlayerYVel(slot, 0);
        coreState.setPlayerGroundVel(slot, 0);
        coreState.setPlayerAnim(slot, 0x15);
        coreState.setPlayerMoveLock(slot, 35);
        coreState.setPlayerJumping(slot, 0);
        const status = coreState.playerStatus(slot);
        let nextStatus = status & ~(STATUS_PUSHING | STATUS_ROLL_JUMP);
        if ((status & STATUS_ROLLING) !== 0) {
          nextStatus = nextStatus & ~STATUS_ROLLING;
          const defY = coreState.playerDefaultYRadius(slot) || 19;
          const defX = coreState.playerDefaultXRadius(slot) || 9;
          coreState.setPlayerYRadius(slot, defY);
          coreState.setPlayerXRadius(slot, defX);
          coreState.setPlayerYPos(slot, sub32(coreState.playerYPos(slot), pixelToPosition(5)));
        }
        coreState.setPlayerStatus(slot, nextStatus);
        state.bubbleSfxCount = add16(state.bubbleSfxCount, 1);
        state.bubbleActive[i] = 0;
        state.bubbleCount = sub16(state.bubbleCount, 1);
      }
    }
  }
}

function touchStageProjectile(
  state: StageObjectsState, index: number, x: number, y: number,
  core: CoreState, slot: number, ringManager?: RingManagerState,
): void {
  if (state.projectileHarmful[index] === 0 || core.playerRoutine(slot) >= 4 ||
      (core.playerObjectControl(slot) & 0xa0) !== 0) return;
  const dx = sub16(positionToPixel(core.playerXPos(slot)), x);
  const dy = sub16(positionToPixel(core.playerYPos(slot)), y);
  const canDeflect = (core.playerStatusSecondary(slot) & 0x71) !== 0 || isPlayerInstaShieldActive(core, slot);
  if (canDeflect && Math.abs(dx) <= 28 && Math.abs(dy) <= 28) {
    const angle = getArcTan(dx, dy);
    state.projectileXVel[index] = shiftRightArithmetic(mulSigned16(getCosine(angle), -0x0800), 8);
    state.projectileYVel[index] = shiftRightArithmetic(mulSigned16(getSine(angle), -0x0800), 8);
    state.projectileHarmful[index] = 0;
    return;
  }
  checkTouchHarmfulBox(x, y, 4, 4, core, slot, ringManager);
}

function stepStageProjectiles(
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  camY: number,
  slot: number,
  group: 'coconuts' | 'other',
  ringManager?: RingManagerState,
): void {
  if (state.projectileCount === 0) {
    return;
  }

  const coconuts = group === 'coconuts';
  const minX = sub16(camX, coconuts ? 7 : 128);
  const minY = sub16(camY, coconuts ? 7 : 128);
  const maxX = add16(camX, coconuts ? 327 : 448);
  const maxY = add16(camY, coconuts ? 231 : 352);

  for (let i = 0; i < MAX_STAGE_PROJECTILES; i = add16(i, 1)) {
    if ((state.projectileActive[i] ?? 0) === 0 || (state.projectileKind[i] === 2) !== coconuts) {
      continue;
    }

    let xPos = state.projectileXPos[i] ?? 0;
    let yPos = state.projectileYPos[i] ?? 0;
    const xVel = state.projectileXVel[i] ?? 0;
    let yVel = state.projectileYVel[i] ?? 0;
    const gravity = state.projectileGravity[i] ?? 0x0038;

    xPos = add32(xPos, speedToPositionDelta(xVel));
    yPos = add32(yPos, speedToPositionDelta(yVel));
    yVel = add16(yVel, gravity);

    const curX = positionToPixel(xPos);
    const curY = positionToPixel(yPos);

    if (curX < minX || curX > maxX || curY < minY || curY > maxY) {
      state.projectileActive[i] = 0;
      state.projectileCount = sub16(state.projectileCount, 1);
      continue;
    }

    state.projectileXPos[i] = xPos;
    state.projectileYPos[i] = yPos;
    state.projectileYVel[i] = yVel;
    touchStageProjectile(state, i, curX, curY, coreState, slot, ringManager);
    if (coconuts && coreState.playerRoutine(slot ^ 1) === 2) {
      touchStageProjectile(state, i, curX, curY, coreState, slot ^ 1, ringManager);
    }
  }
}

/**
 * Steps active AIZ1 stage objects near the camera window, handling foreground parallax,
 * solid collisions, springs, monitors, spikes, rocks, platforms, StarPost, Bubbler, and badniks.
 */
export function stepStageObjects(
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  camY: number,
  frameCounter: number,
  slot = 0,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  const minActiveX = sub16(camX, 192);
  const maxActiveX = add16(camX, 512);

  // Fragments spawned this frame start moving on the next one.
  stepRockFragments(state, camX, camY);
  // A newly released coconut is displayed at the hand for the launch frame.
  stepStageProjectiles(state, coreState, camX, camY, slot, 'coconuts', ringManager);
  stepRideVineClock(state.rideVine);

  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    const entry = state.entries[i];
    if (entry === undefined) continue;

    if (entry.id === OBJECT_ID_FOREGROUND_PLANT) {
      stepForegroundPlant(entry, camX, camY);
      continue;
    }

    if (
      !entry.activated &&
      !entry.standing &&
      (entry.spawnX < minActiveX || entry.spawnX > maxActiveX)
    ) {
      if (entry.explosionTimer > 0) {
        entry.explosionTimer = sub16(entry.explosionTimer, 1);
      }
      if (entry.id === OBJECT_ID_MONITOR && entry.animTimer > 0) {
        entry.animTimer = sub16(entry.animTimer, 1);
      }
      continue;
    }

    switch (entry.id) {
      case OBJECT_ID_SPRING:
        stepSpring(entry, state, coreState, slot);
        break;
      case OBJECT_ID_MONITOR:
        stepMonitor(entry, state, coreState, slot, ringManager, terrain);
        break;
      case OBJECT_ID_ROCK:
        stepRock(entry, state, coreState, slot, terrain);
        break;
      case OBJECT_ID_SPIKES:
        stepSpikes(entry, coreState, slot, ringManager);
        break;
      case OBJECT_ID_COLLAPSING_PLATFORM:
        stepCollapsingPlatform(entry, state, coreState, slot, camX, camY);
        break;
      case OBJECT_ID_FLOATING_PLATFORM:
        stepFloatingPlatform(entry, coreState, slot, frameCounter);
        break;
      case OBJECT_ID_CORK_FLOOR:
        stepCorkFloor(entry, state, coreState, slot);
        break;
      case OBJECT_ID_FALLING_LOG:
        stepFallingLog(entry, coreState, slot);
        break;
      case OBJECT_ID_RIDE_VINE:
      case OBJECT_ID_GIANT_RIDE_VINE:
        if (entry.phase >= 0) {
          stepRideVine(state.rideVine, coreState, entry.phase, frameCounter, slot);
          entry.activated = rideVineHeld(state.rideVine, entry.phase);
          entry.x = positionToPixel(state.rideVine.anchorX[entry.phase] ?? 0);
          entry.y = positionToPixel(state.rideVine.anchorY[entry.phase] ?? 0);
        }
        break;
      case OBJECT_ID_HOLLOW_TREE:
        stepHollowTree(state.hollowTree, entry.x, entry.y, coreState, slot, camX);
        // The trunk carries the player: keep the on-object bit from being treated as orphaned.
        entry.standing =
          (state.hollowTree.mounted[0] ?? 0) !== 0 || (state.hollowTree.mounted[1] ?? 0) !== 0;
        break;
      case OBJECT_ID_TWISTED_RAMP:
        stepTwistedRamp(entry, coreState, slot);
        break;
      case OBJECT_ID_AUTO_TUNNEL:
      case OBJECT_ID_AUTO_SPIN:
        stepAutoSpinAndTunnel(entry, coreState, slot);
        break;
      case OBJECT_ID_STARPOST: {
        if (!entry.activated) {
          const px = positionToPixel(coreState.playerXPos(slot));
          const py = positionToPixel(coreState.playerYPos(slot));
          const dy = sub16(py, entry.y);
          if (abs16(sub16(px, entry.x)) <= 12 && dy >= -64 && dy <= 40) {
            entry.activated = true;
            coreState.savedXPos = entry.x & 0xffff;
            coreState.savedYPos = entry.y & 0xffff;
            state.springSfxCount = add16(state.springSfxCount, 1);
          }
        }
        break;
      }
      case OBJECT_ID_BUBBLER:
        stepBubbler(entry, state, coreState);
        break;
      case OBJECT_ID_BLOOMINATOR:
        stepBloominator(entry, state, coreState, camX, slot, ringManager);
        break;
      case OBJECT_ID_RHINOBOT:
        stepRhinobot(entry, state, coreState, slot, ringManager, terrain);
        break;
      case OBJECT_ID_MONKEY_DUDE:
        stepMonkeyDude(entry, state, coreState, slot, ringManager);
        break;
      case OBJECT_ID_CATERKILLER_JR:
        stepCaterKillerJr(entry, state, coreState, slot, ringManager);
        break;
      default:
        break;
    }
  }

  stepStageProjectiles(state, coreState, camX, camY, slot, 'other', ringManager);
  stepStageBubbles(state, coreState, slot);
  releaseOrphanOnObject(state, coreState, slot);
}

// Invariant: STATUS_ON_OBJECT is only valid while some object entry is flagged as standing.
// A stale bit would make playerAnglePos skip the terrain probe and leave Sonic floating.
function releaseOrphanOnObject(
  state: StageObjectsState,
  coreState: CoreState,
  slot: number,
): void {
  const status = coreState.playerStatus(slot);
  if ((status & STATUS_ON_OBJECT) === 0) {
    return;
  }
  for (let i = 0; i < state.entries.length; i = add16(i, 1)) {
    if (state.entries[i]?.standing === true) {
      return;
    }
  }
  coreState.setPlayerStatus(slot, (status & ~STATUS_ON_OBJECT) | STATUS_IN_AIR);
}
