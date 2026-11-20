// AIZ1 hollow tree (Obj_AIZHollowTree) and its reveal counter, from docs/specs/objects/aiz-hollow-tree.md.
// The object captures a fast grounded player, spirals him up the trunk, locks the camera and drives
// the counter that the shell uses to swap the trunk chunks. The 54-entry frame table is game data
// and is loaded at run time (setHollowTreeFrameTable); it is not stored in the repository.
import { superTransformLocksMovement } from '../player/super-sonic.ts';
import {
  add16,
  abs16,
  add32,
  getSine,
  mulSigned16,
  positionToPixel,
  pixelToPosition,
  shiftLeft32,
  shiftRightArithmetic,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import { STATUS_IN_AIR, STATUS_ON_OBJECT, STATUS_ROLLING } from '../state/types.ts';

export const HOLLOW_TREE_CAMERA_LOCK_X = 0x2c60;
export const HOLLOW_TREE_RELEASE_FRAMES = 60;
export const HOLLOW_TREE_CAMERA_MIN_X = 0x1300;
export const HOLLOW_TREE_CAMERA_MAX_X = 0x4000;
export const HOLLOW_TREE_FRAME_TABLE_SIZE = 54;

const MIN_SPEED = 0x600;
const END_PHASE = 0x400;
const AXIS_RADIUS = 0x7000;
const BASE_Y_OFFSET = 0x90;
const CAPTURE_X_RANGE = 64;
const CAPTURE_Y_MIN = -90;
const CAPTURE_Y_MAX = 160;
const CAMERA_RELEASE_STEP = 4;
const CAMERA_FREE_X = 0x2d00;
const REVEAL_ALL_CAMERA_X = 0x2d30;
const REVEAL_ALL_COUNTER = 0x39;
const REVEAL_BASE_Y = 0x480;
const REVEAL_STAGE_COUNTERS = [0x14, 0x24, 0x34] as const;
const REVEAL_STAGES = 4;
const OBJECT_CONTROL_MOUNTED = 0x42;
const FRAME_DIVIDE_BY_11 = 5958; // (n * 5958) >> 16 == n / 11 for 0 <= n < 1024

export interface HollowTreeState {
  /** 1 while the player in that slot is riding the trunk. */
  readonly mounted: Uint8Array;
  /** Spiral phase per player, 16.16. */
  readonly phase: Int32Array;
  /** Player mapping frame ($69..$77) while mounted, 0 otherwise; the shell draws from it. */
  readonly treeFrame: Uint8Array;
  /** Frames left before the camera window returns to normal; 0 when idle. */
  releaseTimer: number;
  /** Events_fg_4: how many trunk bands have been revealed (0 = inactive). */
  revealCounter: number;
  /** 0..4: how many chunk swaps have been applied; never goes down. */
  revealStage: number;
  /** +1 for each new stage, so the shell rebuilds the foreground only when it changes. */
  layoutVersion: number;
  revealActive: boolean;
  revealParity: number;
  frameTable: Uint8Array | null;
}

export function createHollowTreeState(): HollowTreeState {
  return {
    mounted: new Uint8Array(2),
    phase: new Int32Array(2),
    treeFrame: new Uint8Array(2),
    releaseTimer: 0,
    revealCounter: 0,
    revealStage: 0,
    layoutVersion: 0,
    revealActive: false,
    revealParity: 0,
    frameTable: null,
  };
}

export function resetHollowTreeState(tree: HollowTreeState): void {
  tree.mounted.fill(0);
  tree.phase.fill(0);
  tree.treeFrame.fill(0);
  tree.releaseTimer = 0;
  tree.revealCounter = 0;
  tree.revealStage = 0;
  tree.layoutVersion = 0;
  tree.revealActive = false;
  tree.revealParity = 0;
}

/** Loads the 54 per-step player frames read from the user's ROM at run time. */
export function setHollowTreeFrameTable(tree: HollowTreeState, table: Uint8Array): void {
  tree.frameTable = table.length === HOLLOW_TREE_FRAME_TABLE_SIZE ? table : null;
}

/** Target the reveal counter chases: ((1152 - player Y) / 8) + 3. */
export function hollowTreeRevealTarget(playerY: number): number {
  return add16(shiftRightArithmetic(sub16(REVEAL_BASE_Y, playerY), 3), 3);
}

function anyMounted(tree: HollowTreeState): boolean {
  return (tree.mounted[0] ?? 0) !== 0 || (tree.mounted[1] ?? 0) !== 0;
}

function tryCapture(
  tree: HollowTreeState,
  treeX: number,
  treeY: number,
  core: CoreState,
  slot: number,
): void {
  if (
    (core.playerStatus(slot) & STATUS_IN_AIR) !== 0 ||
    core.playerObjectControl(slot) !== 0 || superTransformLocksMovement(core, slot) ||
    core.playerXVel(slot) < MIN_SPEED
  ) {
    return;
  }
  const px = positionToPixel(core.playerXPos(slot));
  const py = positionToPixel(core.playerYPos(slot));
  const dx = sub16(add16(px, 16), treeX);
  const dy = sub16(py, treeY);
  if (dx < 0 || dx >= CAPTURE_X_RANGE || dy < CAPTURE_Y_MIN || dy > CAPTURE_Y_MAX) {
    return;
  }

  tree.mounted[slot] = 1;
  tree.phase[slot] = 0;
  core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_ON_OBJECT);
  core.setPlayerObjectControl(slot, OBJECT_CONTROL_MOUNTED);
  core.setPlayerAnim(slot, 0);
  if (slot === 0) {
    core.cameraMinXPos = HOLLOW_TREE_CAMERA_LOCK_X;
    core.cameraMaxXPos = HOLLOW_TREE_CAMERA_LOCK_X;
    tree.releaseTimer = HOLLOW_TREE_RELEASE_FRAMES;
    tree.revealActive = true;
    tree.revealParity = 0;
  }
}

function leaveTree(tree: HollowTreeState, core: CoreState, slot: number): void {
  tree.mounted[slot] = 0;
  tree.treeFrame[slot] = 0;
  core.setPlayerStatus(
    slot,
    (core.playerStatus(slot) | STATUS_IN_AIR) & ~(STATUS_ON_OBJECT | STATUS_ROLLING),
  );
  core.setPlayerYRadius(slot, 19);
  core.setPlayerXRadius(slot, 9);
  core.setPlayerAnim(slot, 1);
  core.setPlayerObjectControl(slot, core.playerObjectControl(slot) & ~OBJECT_CONTROL_MOUNTED);
  core.setPlayerFlipsRemaining(slot, 0);
  core.setPlayerFlipSpeed(slot, 4);
  core.setPlayerXVel(slot, shiftRightArithmetic(core.playerXVel(slot), 1));
  core.setPlayerYVel(slot, shiftRightArithmetic(core.playerYVel(slot), 1));
}

const AIR_X_MIN = 0x2c99;
const AIR_X_MAX = 0x2d66;
const AIR_X_SPEED = 0x400;
const BAND_MAX = 0x130;

function updatePosition(
  tree: HollowTreeState,
  treeX: number,
  treeY: number,
  core: CoreState,
  slot: number,
  groundVel: number,
): boolean {
  const phase = add32(tree.phase[slot] ?? 0, shiftLeft32(groundVel, 8));
  if (phase < 0) {
    return false;
  }
  tree.phase[slot] = phase;
  const phaseInt = shiftRightArithmetic(phase, 16);

  if (slot === 0 && phaseInt >= END_PHASE) {
    core.cameraMinXPos = HOLLOW_TREE_CAMERA_MIN_X;
    core.cameraMaxXPos = HOLLOW_TREE_CAMERA_MAX_X;
  }

  const oldX = positionToPixel(core.playerXPos(slot));
  const oldY = positionToPixel(core.playerYPos(slot));
  const offsetX = shiftRightArithmetic(
    mulSigned16(getSine(shiftRightArithmetic(phaseInt, 1)), AXIS_RADIUS),
    16,
  );
  const newX = add16(treeX, offsetX);
  const newY = sub16(add16(treeY, BASE_Y_OFFSET), shiftRightArithmetic(phaseInt, 2));
  core.setPlayerXPos(slot, pixelToPosition(newX));
  core.setPlayerYPos(slot, pixelToPosition(newY));
  core.setPlayerXVel(slot, shiftLeft32(sub16(newX, oldX), 8));
  core.setPlayerYVel(slot, shiftLeft32(sub16(newY, oldY), 8));

  const table = tree.frameTable;
  if (table !== null) {
    const step = shiftRightArithmetic(
      mulSigned16(shiftRightArithmetic(phaseInt, 1), FRAME_DIVIDE_BY_11),
      16,
    );
    const frame = table[Math.min(step, HOLLOW_TREE_FRAME_TABLE_SIZE - 1)] ?? 0;
    tree.treeFrame[slot] = frame;
    core.setPlayerMappingFrame(slot, frame);
  }
  return true;
}

function spiral(
  tree: HollowTreeState,
  treeX: number,
  treeY: number,
  core: CoreState,
  slot: number,
): void {
  const py = positionToPixel(core.playerYPos(slot));
  const band = add16(sub16(py, treeY), BASE_Y_OFFSET);
  if (band < 0 || band > BAND_MAX) {
    leaveTree(tree, core, slot);
    return;
  }

  if ((core.playerStatus(slot) & STATUS_IN_AIR) !== 0) {
    // Something else lifted him off the trunk: pin X to the trunk edges and let him go.
    const px = positionToPixel(core.playerXPos(slot));
    if (px < AIR_X_MIN) {
      core.setPlayerXPos(slot, pixelToPosition(AIR_X_MIN));
      core.setPlayerXVel(slot, AIR_X_SPEED);
    } else if (px > AIR_X_MAX) {
      core.setPlayerXPos(slot, pixelToPosition(AIR_X_MAX));
      core.setPlayerXVel(slot, -AIR_X_SPEED);
    }
    leaveTree(tree, core, slot);
    return;
  }

  const groundVel = core.playerGroundVel(slot);
  if (abs16(groundVel) < MIN_SPEED) {
    if (shiftRightArithmetic(tree.phase[slot] ?? 0, 16) < END_PHASE) {
      updatePosition(tree, treeX, treeY, core, slot, groundVel);
    }
    leaveTree(tree, core, slot);
    return;
  }

  if (!updatePosition(tree, treeX, treeY, core, slot, groundVel)) {
    leaveTree(tree, core, slot);
  }
}

function relaxCamera(tree: HollowTreeState, core: CoreState, slot: number): void {
  if (tree.releaseTimer <= 0 || anyMounted(tree)) {
    return;
  }
  tree.releaseTimer = sub16(tree.releaseTimer, 1);
  if (tree.releaseTimer === 0) {
    core.cameraMinXPos = HOLLOW_TREE_CAMERA_MIN_X;
    core.cameraMaxXPos = HOLLOW_TREE_CAMERA_MAX_X;
    return;
  }
  const px = positionToPixel(core.playerXPos(slot));
  const lower = sub16(core.cameraMinXPos, CAMERA_RELEASE_STEP);
  const upper = add16(core.cameraMaxXPos, CAMERA_RELEASE_STEP);
  core.cameraMinXPos = lower < HOLLOW_TREE_CAMERA_MIN_X ? HOLLOW_TREE_CAMERA_MIN_X : lower;
  core.cameraMaxXPos = upper > HOLLOW_TREE_CAMERA_MAX_X ? HOLLOW_TREE_CAMERA_MAX_X : upper;
  if (px > CAMERA_FREE_X) {
    core.cameraMaxXPos = HOLLOW_TREE_CAMERA_MAX_X;
  }
}

function stepReveal(tree: HollowTreeState, core: CoreState, camX: number): void {
  if (!tree.revealActive) {
    return;
  }
  const target = hollowTreeRevealTarget(positionToPixel(core.playerYPos(0)));
  if (tree.revealCounter <= target) {
    tree.revealCounter = add16(tree.revealCounter, 1);
  } else {
    tree.revealParity = tree.revealParity ^ 1;
    if (tree.revealParity === 1) {
      tree.revealCounter = add16(tree.revealCounter, 1);
    }
  }

  if (tree.revealCounter === 0) {
    return;
  }
  let stage = tree.revealStage;
  if (camX >= REVEAL_ALL_CAMERA_X || tree.revealCounter >= REVEAL_ALL_COUNTER) {
    stage = REVEAL_STAGES;
  } else {
    for (let i = 0; i < REVEAL_STAGE_COUNTERS.length; i = add16(i, 1)) {
      if (tree.revealCounter >= (REVEAL_STAGE_COUNTERS[i] ?? 0xffff) && stage < add16(i, 1)) {
        stage = add16(i, 1);
      }
    }
  }
  if (stage > tree.revealStage) {
    tree.layoutVersion = add16(tree.layoutVersion, sub16(stage, tree.revealStage));
    tree.revealStage = stage;
  }
  if (stage === REVEAL_STAGES) {
    tree.revealCounter = 0;
    tree.revealActive = false;
  }
}

/** One frame of the hollow tree for one player slot. Slot 0 also runs the reveal counter. */
export function stepHollowTree(
  tree: HollowTreeState,
  treeX: number,
  treeY: number,
  core: CoreState,
  slot: number,
  camX: number,
): void {
  if ((tree.mounted[slot] ?? 0) !== 0) {
    spiral(tree, treeX, treeY, core, slot);
  } else {
    tryCapture(tree, treeX, treeY, core, slot);
    if (slot === 0 && (tree.mounted[0] ?? 0) === 0) {
      relaxCamera(tree, core, slot);
    }
  }
  if (slot === 0) {
    stepReveal(tree, core, camX);
  }
}
