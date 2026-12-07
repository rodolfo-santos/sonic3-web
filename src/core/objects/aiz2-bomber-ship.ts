// Angel Island Act 2 bomber ship: the background warship driven by a second camera, its two
// propellers, the scripted bombs, the explosion fragments with screen shake, the background tree
// generator and Eggman's small escape ship. Clean-room specification:
// docs/specs/objects/aiz2-boss.md, section 1. Strict 32-bit fixed point (ADR-0019 rule 4) and
// zero per-frame allocations (ADR-0016).
//
// Timing convention (spec "Convenções"): a counter loaded with N wins on update N+1, because the
// routine decrements first and only acts when the result goes negative.
//
// Every ROM table (sway offsets, bomb script, fragment records, tree script) comes from
// Aiz2BossTables, filled at runtime by the loader from the user's ROM.

import type { CollisionResult } from '../collision/index.ts';
import {
  add16,
  add32,
  pixelToPosition,
  positionToPixel,
  shiftRightArithmetic16,
  sub16,
  sub32,
} from '../fixed/index.ts';
import {
  AIZ2_MAX_BOMBS,
  AIZ2_MAX_FRAGMENTS,
  AIZ2_MAX_TREES,
  pushAiz2BossCue,
  type Aiz2BossState,
} from '../state/aiz2-boss-state.ts';
import {
  AIZ2_FRAGMENT_ANIMS,
  AIZ2_FRAGMENT_COUNT,
  AIZ2_SHAKE_TABLE_SIZE,
  fragmentAnimIndex,
  type Aiz2BossTables,
} from '../state/aiz2-boss-tables.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CUE_SFX_BOMBER_SHIP,
  CUE_SFX_MISSILE_EXPLODE,
  CUE_SFX_MISSILE_THROW,
  CUE_SFX_SIREN,
} from '../state/types.ts';
import { checkTouchHarmfulBox } from './combat-touch.ts';
import type { RingManagerState } from './rings.ts';
import type { StageTerrainCollision } from './stage-types.ts';

// ---------------------------------------------------------------------------------------------
// Constants (docs/specs/objects/aiz2-boss.md, section 1)
// ---------------------------------------------------------------------------------------------

export const SHIP_IDLE = 0;
export const SHIP_BOMBING = 1;
export const SHIP_SMALL_WAITING = 2;
export const SHIP_SMALL_DECEL = 3;
export const SHIP_SMALL_ACCEL = 4;
export const SHIP_DONE = 5;

export const SHIP_START_CAM_X = 0x4020; // 16416 px
export const SHIP_BASE_Y_OFFSET = 0x8f0; // 2288 px
/** [dedução] "alinhado pela máscara de Y": alinhamento a 16 px; a casca pode passar a máscara da fase. */
export const SHIP_DEFAULT_Y_MASK = 0xfff0;
export const SHIP_FIRST_BOMB_WAIT = 0x1a4; // 420: first bomb on update 421
export const SHIP_STEP_X = 0x8800; // 0.53125 px per update (16.16)
export const SHIP_EXIT_X = 0x3cdc; // 15580 px
export const SHIP_SWAY_LIMIT_X = 0x3d5c; // 15708 px
const SHIP_SOUND_MASK = 15; // every 16 updates

export const PROPELLER_Y = 0xa71; // 2673, second-camera coordinates
export const PROPELLER_FRONT_X = 0x3fbc; // 16316
export const PROPELLER_BACK_X = 0x3dcc; // 15820
export const PROPELLER_FRAME_DELAY = 2;
const PROPELLER_FRAME_MASK = 3; // four frames

export const BOMB_OFF = 0;
export const BOMB_PLACING = 1;
export const BOMB_ARMED = 2;
export const BOMB_FALLING = 3;
export const BOMB_START_Y = 0xa60; // 2656
export const BOMB_PLACED_Y = 0xa80; // 2688
export const BOMB_PLACE_STEP = 2;
export const BOMB_ARMED_UPDATES = 6;
export const BOMB_GRAVITY = 0x2000; // 0.125 px per update squared (16.16)
export const BOMB_BURY_DEPTH = -8;
/** [dedução] Saída de segurança sem terreno, como os mísseis do Fire Breath. */
export const BOMB_DESPAWN_BELOW_CAMERA = 256;

export const SHAKE_FRAMES = 0x10;

export const SMALL_SHIP_START_X = 48;
export const SMALL_SHIP_Y = 216;
export const SMALL_SHIP_START_SPEED = 0x50000; // 5 px per update (16.16)
export const SMALL_SHIP_CAMERA_X = 0x4670; // 18032
export const SMALL_SHIP_ACCELERATION = 0xe80;
export const SMALL_SHIP_MIN_SPEED = -0x10000; // -1 px per update
/** "Passar de 576": X inteiro ≥ 576 reproduz as 231 atualizações do vetor da spec. */
export const SMALL_SHIP_EXIT_X = 0x240;
export const PASSAGE_CAMERA_MAX_X = 0x6000;

export const TREES_IDLE = 0;
export const TREES_WAITING = 1;
export const TREES_SPAWNING = 2;
export const TREES_SPAWNED = 3;
export const TREES_CLEARED = 4;
export const TREE_START_CAMERA_X = 0x44d0; // 17616
export const TREE_END_CAMERA_X = 0x4880; // 18560
export const TREE_Y = 233;
export const TREE_START_X = 0x1c0; // 448

const CAMERA_HEIGHT = 224;

// ---------------------------------------------------------------------------------------------
// Observation helpers (renderer and tests)
// ---------------------------------------------------------------------------------------------

/** Integer X of the second camera. */
export function aiz2ShipCameraX(state: Aiz2BossState): number {
  return positionToPixel(state.shipCamX);
}

/** Second-camera X converted to the world: X - second camera X + camera X. */
export function aiz2ShipToWorldX(state: Aiz2BossState, core: CoreState, x: number): number {
  return add16(sub16(x, aiz2ShipCameraX(state)), core.cameraXPos);
}

/** Second-camera Y converted to the world, with the shake offset already applied to the camera. */
export function aiz2ShipToWorldY(state: Aiz2BossState, core: CoreState, y: number): number {
  return add16(sub16(y, state.shipCamY), add16(core.cameraYPos, state.shakeOffset));
}

export function aiz2SmallShipX(state: Aiz2BossState): number {
  return positionToPixel(state.smallShipX);
}

export function isAiz2FragmentHarmful(state: Aiz2BossState, index: number): boolean {
  if ((state.fragActive[index] ?? 0) === 0 || (state.fragDelay[index] ?? 0) >= 0) return false;
  return (state.fragFrame[index] ?? 0) < add16(4, state.fragAnim[index] ?? 0);
}

export function isAiz2TreeVisible(state: Aiz2BossState, index: number): boolean {
  return (state.treeActive[index] ?? 0) !== 0 && (state.treeX[index] ?? 0) < TREE_START_X;
}

// ---------------------------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------------------------

/**
 * Creates the bomber ship when the screen event reaches the ship state. Idempotent.
 * `yMask` is the level camera Y mask; the base Y is the camera Y + 2288 aligned by it.
 */
export function startAiz2BomberShip(state: Aiz2BossState, core: CoreState, yMask = SHIP_DEFAULT_Y_MASK): void {
  if (state.shipPhase !== SHIP_IDLE) return;
  state.shipPhase = SHIP_BOMBING;
  state.shipCamX = pixelToPosition(SHIP_START_CAM_X);
  state.shipBaseY = add16(core.cameraYPos, SHIP_BASE_Y_OFFSET) & yMask;
  state.shipCamY = state.shipBaseY;
  state.shipBombTimer = SHIP_FIRST_BOMB_WAIT;
  state.shipBombIndex = 0;
  state.shipPalette = 1;
  state.propellersActive = 1;
  state.propellerFrame = 0;
  state.propellerTimer = PROPELLER_FRAME_DELAY;
}

// ---------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------

const _floorScratch: CollisionResult = { dist: 0, angle: 0 };

function shipSoundDue(core: CoreState): boolean {
  return (sub16(core.levelFrameCounter, 1) & SHIP_SOUND_MASK) === 0;
}

function stepShake(state: Aiz2BossState, tables: Aiz2BossTables): void {
  if (state.shakeTimer <= 0) {
    state.shakeOffset = 0;
    return;
  }
  state.shakeTimer = sub16(state.shakeTimer, 1);
  state.shakeOffset = tables.shakeOffset[state.shakeTimer & (AIZ2_SHAKE_TABLE_SIZE - 1)] ?? 0;
}

function spawnFragments(state: Aiz2BossState, tables: Aiz2BossTables, x: number, y: number): void {
  let slot = 0;
  for (let k = 0; k < AIZ2_FRAGMENT_COUNT; k = add16(k, 1)) {
    while (slot < AIZ2_MAX_FRAGMENTS && (state.fragActive[slot] ?? 0) !== 0) slot = add16(slot, 1);
    // Stops at the first allocation failure and keeps the fragments created so far.
    if (slot >= AIZ2_MAX_FRAGMENTS) return;
    state.fragActive[slot] = 1;
    state.fragDelay[slot] = tables.fragmentDelay[k] ?? 0;
    state.fragAnim[slot] = (tables.fragmentAnim[k] ?? 0) & (AIZ2_FRAGMENT_ANIMS - 1);
    state.fragStep[slot] = 0;
    state.fragTimer[slot] = 0;
    state.fragFrame[slot] = 0;
    state.fragX[slot] = add16(x, tables.fragmentDx[k] ?? 0);
    state.fragY[slot] = add16(y, tables.fragmentDy[k] ?? 0);
    slot = add16(slot, 1);
  }
}

function stepFragments(state: Aiz2BossState, tables: Aiz2BossTables, repeatShiftX: number): void {
  for (let i = 0; i < AIZ2_MAX_FRAGMENTS; i = add16(i, 1)) {
    if ((state.fragActive[i] ?? 0) === 0) continue;
    // While the repeat scroll is active the fragment follows the same backward shift.
    if (repeatShiftX !== 0) state.fragX[i] = sub16(state.fragX[i] ?? 0, repeatShiftX);
    const anim = state.fragAnim[i] ?? 0;
    const delay = state.fragDelay[i] ?? 0;
    if (delay >= 0) {
      const next = sub16(delay, 1);
      state.fragDelay[i] = next;
      if (next < 0) {
        const at = fragmentAnimIndex(anim, 0);
        state.fragStep[i] = 0;
        state.fragFrame[i] = tables.fragmentAnimFrame[at] ?? 0;
        state.fragTimer[i] = tables.fragmentAnimDelay[at] ?? 0;
      }
      continue;
    }
    const timer = sub16(state.fragTimer[i] ?? 0, 1);
    state.fragTimer[i] = timer;
    if (timer >= 0) continue;
    const step = add16(state.fragStep[i] ?? 0, 1);
    if (step >= (tables.fragmentAnimLength[anim] ?? 0)) {
      state.fragActive[i] = 0;
      continue;
    }
    const at = fragmentAnimIndex(anim, step);
    state.fragStep[i] = step;
    state.fragFrame[i] = tables.fragmentAnimFrame[at] ?? 0;
    state.fragTimer[i] = tables.fragmentAnimDelay[at] ?? 0;
  }
}

function spawnBomb(state: Aiz2BossState, core: CoreState, x: number): void {
  for (let i = 0; i < AIZ2_MAX_BOMBS; i = add16(i, 1)) {
    if ((state.bombPhase[i] ?? BOMB_OFF) !== BOMB_OFF) continue;
    state.bombPhase[i] = BOMB_PLACING;
    state.bombTimer[i] = 0;
    state.bombX[i] = x;
    state.bombBaseY[i] = BOMB_START_Y;
    state.bombWorldX[i] = aiz2ShipToWorldX(state, core, x);
    state.bombYPos[i] = pixelToPosition(aiz2ShipToWorldY(state, core, BOMB_START_Y));
    state.bombYVel[i] = 0;
    return;
  }
}

function explodeBomb(state: Aiz2BossState, tables: Aiz2BossTables, index: number, x: number, y: number): void {
  state.shakeTimer = SHAKE_FRAMES;
  pushAiz2BossCue(state, CUE_SFX_MISSILE_EXPLODE);
  spawnFragments(state, tables, x, y);
  state.bombPhase[index] = BOMB_OFF;
}

function stepBombs(
  state: Aiz2BossState,
  core: CoreState,
  tables: Aiz2BossTables,
  terrain: StageTerrainCollision | undefined,
): void {
  for (let i = 0; i < AIZ2_MAX_BOMBS; i = add16(i, 1)) {
    const phase = state.bombPhase[i] ?? BOMB_OFF;
    if (phase === BOMB_OFF) continue;
    const bombX = state.bombX[i] ?? 0;
    state.bombWorldX[i] = aiz2ShipToWorldX(state, core, bombX);
    if (phase === BOMB_PLACING) {
      const baseY = add16(state.bombBaseY[i] ?? 0, BOMB_PLACE_STEP);
      state.bombBaseY[i] = baseY;
      state.bombYPos[i] = pixelToPosition(aiz2ShipToWorldY(state, core, baseY));
      if (baseY >= BOMB_PLACED_Y) {
        state.bombPhase[i] = BOMB_ARMED;
        state.bombTimer[i] = BOMB_ARMED_UPDATES;
      }
      continue;
    }
    if (phase === BOMB_ARMED) {
      state.bombYPos[i] = pixelToPosition(aiz2ShipToWorldY(state, core, state.bombBaseY[i] ?? 0));
      const timer = sub16(state.bombTimer[i] ?? 0, 1);
      state.bombTimer[i] = timer;
      if (timer === 0) {
        pushAiz2BossCue(state, CUE_SFX_MISSILE_THROW);
        state.bombPhase[i] = BOMB_FALLING;
        state.bombYVel[i] = 0;
      }
      continue;
    }
    // Falling: the position adds the velocity before it grows; X keeps the camera conversion.
    const yVel = state.bombYVel[i] ?? 0;
    state.bombYPos[i] = add32(state.bombYPos[i] ?? 0, yVel);
    state.bombYVel[i] = add32(yVel, BOMB_GRAVITY);
    const x = state.bombWorldX[i] ?? 0;
    const y = positionToPixel(state.bombYPos[i] ?? 0);
    if (terrain !== undefined) {
      terrain.findFloor(x, y, core.playerTopSolidBit(0), _floorScratch);
      if (_floorScratch.dist <= BOMB_BURY_DEPTH) {
        explodeBomb(state, tables, i, x, y);
        continue;
      }
    }
    if (y > add16(core.cameraYPos, add16(CAMERA_HEIGHT, BOMB_DESPAWN_BELOW_CAMERA))) {
      state.bombPhase[i] = BOMB_OFF;
    }
  }
}

function stepBombScript(state: Aiz2BossState, core: CoreState, tables: Aiz2BossTables): void {
  // The terminator ($FFFF) was reached: nothing else to read.
  if (state.shipBombIndex >= tables.bombCount) return;
  state.shipBombTimer = sub16(state.shipBombTimer, 1);
  if (state.shipBombTimer >= 0) return;
  const index = state.shipBombIndex;
  state.shipBombTimer = tables.bombWait[index] ?? 0;
  spawnBomb(state, core, tables.bombX[index] ?? 0);
  state.shipBombIndex = add16(index, 1);
}

function becomeSmallShip(state: Aiz2BossState, core: CoreState): void {
  state.shipPhase = SHIP_SMALL_WAITING;
  state.shipPalette = 2;
  state.smallShipX = pixelToPosition(SMALL_SHIP_START_X);
  state.smallShipVel = SMALL_SHIP_START_SPEED;
  // [dedução] The end-of-passage screen event creates the tree generator after the ship leaves.
  state.treePhase = TREES_WAITING;
  state.treeOriginCamX = core.cameraXPos;
  state.treeIndex = 0;
}

function stepBomberShip(state: Aiz2BossState, core: CoreState, tables: Aiz2BossTables): void {
  // (1) The second camera slides left.
  state.shipCamX = sub32(state.shipCamX, SHIP_STEP_X);
  const x = positionToPixel(state.shipCamX);
  // (2) Past the exit limit the object becomes the small escape ship.
  if (x < SHIP_EXIT_X) {
    becomeSmallShip(state, core);
    return;
  }
  // (3) Sway while X >= 15708, then the climb out (the second camera Y grows).
  state.shipCamY = x >= SHIP_SWAY_LIMIT_X
    ? add16(state.shipBaseY, tables.sway[(x >> 2) & 15] ?? 0)
    : add16(state.shipBaseY, shiftRightArithmetic16(sub16(SHIP_SWAY_LIMIT_X, x), 1));
  // (4) Engine sound every 16 updates, by the global frame counter minus 1.
  if (shipSoundDue(core)) pushAiz2BossCue(state, CUE_SFX_BOMBER_SHIP);
  // (5) Bomb script.
  stepBombScript(state, core, tables);
}

function finishPassage(state: Aiz2BossState, core: CoreState): void {
  core.cameraMaxXPos = PASSAGE_CAMERA_MAX_X;
  state.passageDone = 1;
  // [dedução] The propellers leave with the passage (the final screen event state is not modeled).
  state.propellersActive = 0;
  state.shipPhase = SHIP_DONE;
}

function stepSmallShip(state: Aiz2BossState, core: CoreState): void {
  if (state.shipPhase === SHIP_SMALL_WAITING) {
    // The camera gate update does not move; motion starts on the next update.
    if (core.cameraXPos >= SMALL_SHIP_CAMERA_X) state.shipPhase = SHIP_SMALL_DECEL;
    return;
  }
  // Adds the velocity, then changes it.
  state.smallShipX = add32(state.smallShipX, state.smallShipVel);
  if (state.shipPhase === SHIP_SMALL_DECEL) {
    state.smallShipVel = sub32(state.smallShipVel, SMALL_SHIP_ACCELERATION);
    if (state.smallShipVel <= SMALL_SHIP_MIN_SPEED) state.shipPhase = SHIP_SMALL_ACCEL;
  } else {
    state.smallShipVel = add32(state.smallShipVel, SMALL_SHIP_ACCELERATION);
  }
  // [dedução] The siren follows the same frame-counter cadence as the ship sound.
  if (shipSoundDue(core)) pushAiz2BossCue(state, CUE_SFX_SIREN);
  if (state.shipPhase === SHIP_SMALL_ACCEL && positionToPixel(state.smallShipX) >= SMALL_SHIP_EXIT_X) {
    finishPassage(state, core);
  }
}

function stepPropellers(state: Aiz2BossState): void {
  if (state.propellersActive === 0) return;
  state.propellerTimer = sub16(state.propellerTimer, 1);
  if (state.propellerTimer >= 0) return;
  state.propellerTimer = PROPELLER_FRAME_DELAY;
  state.propellerFrame = add16(state.propellerFrame, 1) & PROPELLER_FRAME_MASK;
}

function spawnTree(state: Aiz2BossState, scroll: number, priority: number): void {
  for (let i = 0; i < AIZ2_MAX_TREES; i = add16(i, 1)) {
    if ((state.treeActive[i] ?? 0) !== 0) continue;
    state.treeActive[i] = 1;
    state.treeBirthScroll[i] = scroll;
    state.treeX[i] = TREE_START_X;
    state.treePriority[i] = priority;
    return;
  }
}

function stepTrees(state: Aiz2BossState, core: CoreState, tables: Aiz2BossTables): void {
  if (state.treePhase === TREES_IDLE || state.treePhase === TREES_CLEARED) return;
  const camX = core.cameraXPos;
  if (camX >= TREE_END_CAMERA_X) {
    state.treeActive.fill(0);
    state.treePhase = TREES_CLEARED;
    return;
  }
  if (state.treePhase === TREES_WAITING) {
    if (camX < TREE_START_CAMERA_X) return;
    state.treePhase = TREES_SPAWNING;
  }
  const scroll = sub16(camX, state.treeOriginCamX);
  if (state.treePhase === TREES_SPAWNING) {
    const index = state.treeIndex;
    if (index < tables.treeCount && scroll >= (tables.treeThreshold[index] ?? 0)) {
      spawnTree(state, scroll, tables.treePriority[index] ?? 0);
      state.treeIndex = add16(index, 1);
    }
    // Reading the terminator removes the generator; the trees stay.
    if (state.treeIndex >= tables.treeCount) state.treePhase = TREES_SPAWNED;
  }
  for (let i = 0; i < AIZ2_MAX_TREES; i = add16(i, 1)) {
    if ((state.treeActive[i] ?? 0) === 0) continue;
    // 3/4 of the foreground scroll since the tree was born: scroll - scroll / 4 (arithmetic shift).
    const moved = sub16(scroll, state.treeBirthScroll[i] ?? 0);
    state.treeX[i] = sub16(TREE_START_X, sub16(moved, shiftRightArithmetic16(moved, 2)));
  }
}

function stepFragmentContacts(
  state: Aiz2BossState,
  core: CoreState,
  tables: Aiz2BossTables,
  ringManager: RingManagerState | undefined,
): void {
  for (let i = 0; i < AIZ2_MAX_FRAGMENTS; i = add16(i, 1)) {
    if (!isAiz2FragmentHarmful(state, i)) continue;
    for (let slot = 0; slot < 2; slot = add16(slot, 1)) {
      checkTouchHarmfulBox(
        state.fragX[i] ?? 0, state.fragY[i] ?? 0,
        tables.fragmentHalfWidth, tables.fragmentHalfHeight, core, slot, ringManager,
      );
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Frame step
// ---------------------------------------------------------------------------------------------

/**
 * One update of the bomber section. Children run before their parents, so an object created
 * in this update starts moving on the next one. `repeatShiftX` is the backward shift the repeat
 * scroll applied this update (0 when inactive).
 */
export function stepAiz2BomberShip(
  state: Aiz2BossState,
  core: CoreState,
  tables: Aiz2BossTables,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
  repeatShiftX = 0,
): void {
  if (state.shipPhase === SHIP_IDLE && state.treePhase === TREES_IDLE) return;
  stepShake(state, tables);
  stepFragments(state, tables, repeatShiftX);
  stepBombs(state, core, tables, terrain);
  if (state.shipPhase === SHIP_BOMBING) {
    stepBomberShip(state, core, tables);
  } else if (state.shipPhase >= SHIP_SMALL_WAITING && state.shipPhase <= SHIP_SMALL_ACCEL) {
    stepSmallShip(state, core);
  }
  stepPropellers(state);
  stepTrees(state, core, tables);
  stepFragmentContacts(state, core, tables, ringManager);
}
