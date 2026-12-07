// Shared types, object IDs, capacities, and handler signature for Angel Island stage objects.
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import type { CoreState } from '../state/core-state.ts';
import type { HollowTreeState } from './hollow-tree.ts';
import type { RideVineState } from './ride-vine.ts';
import type { RingManagerState } from './rings.ts';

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

export const OBJECT_ID_AIZ1_MINIBOSS_CUTSCENE = 0x90;
// AIZ2 end boss "Flame Boss" (docs/specs/objects/aiz2-boss.md, section 2).
export const OBJECT_ID_AIZ2_END_BOSS = 0x92;

export const MAX_STAGE_PROJECTILES = 32;
export const MAX_ROCK_FRAGMENTS = 32;
export const MAX_STAGE_BUBBLES = 32;
export const MAX_CATERKILLER_SEGMENTS = 64;

export interface StageObjectPlacement {
  readonly x: number;
  readonly y: number;
  readonly id: number;
  readonly subtype: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
}

export interface CollapseData {
  readonly delays: Uint8Array;
  readonly heights?: Uint8Array;
}

export interface CollapsePieces {
  readonly active: Uint8Array;
  readonly delay: Uint8Array;
  readonly yOffset: Int32Array;
  readonly yVelocity: Int16Array;
  support: number;
  remaining: number;
}

export interface MonkeyArmState {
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

export type StageObjectStepFn = (
  entry: StageObjectEntry,
  state: StageObjectsState,
  coreState: CoreState,
  camX: number,
  camY: number,
  frameCounter: number,
  slot: number,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
) => void;
