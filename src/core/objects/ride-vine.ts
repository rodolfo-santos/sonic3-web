// AIZ swing vines (Obj_AIZRideVine id $06, Obj_AIZGiantRideVine id $0C), from
// docs/specs/objects/aiz-ride-vine.md ("Correcoes e dados exatos" prevails over the older text).
// Each vine is a chain: anchor, pivot (same spot), three segments and the handle. The chain is
// computed here because the handle decides where the player hangs; the shell only draws.
import { superTransformLocksMovement } from '../player/super-sonic.ts';
import {
  abs16,
  add16,
  add32,
  getCosine,
  getSine,
  mulSigned16,
  pixelToPosition,
  positionToPixel,
  shiftLeft32,
  shiftRightArithmetic,
  shiftRightLogical16,
  sub16,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CTRL_LEFT,
  CTRL_RIGHT,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';

export const MAX_RIDE_VINES = 16;
export const MAX_VINE_LINKS = 32;

export const VINE_MODE_WAIT = 0;
export const VINE_MODE_SLIDE = 1;
export const VINE_MODE_FALL = 2;
export const VINE_MODE_SPIN = 3;
export const VINE_MODE_SETTLE = 4;
export const VINE_MODE_GIANT_CLOCK = 5;
export const VINE_MODE_GIANT_SWING = 6;

const SLIDE_X = 8;
const SLIDE_Y = 2;
const NORMAL_VECTORS = 4;
const HANDLE_PLAYER_Y = 20;
const REGRAB_FRAMES = 60;
const RELEASE_Y_BASE = 0x380;
const RELEASE_X_DIRECTION = 0x200;
const FORCED_FALL_X = 0x300;
const FORCED_FALL_Y = 0x200;
const SPIN_STEP = 0x400;
const SPIN_EXIT_BAND = 0x10;
const SETTLE_START_VELOCITY = -0x300;
const SETTLE_START_PARAM = 0x1000;
const SETTLE_END_PARAM = 0xc00;
const SETTLE_PARAM_STEP = 0x40;
const GIANT_START_VELOCITY = -0x1b0;
const GIANT_ACCEL = 8;
const GIANT_AMPLITUDE = 0x2c;
const GIANT_CLOCK_STEP = 0x180;
const GRAB_X_RANGE = 32;
const GRAB_Y_RANGE = 24;
const OBJECT_CONTROL_GRABBED = 3;
const CTRL_ABC = 0x70;

// Octant offsets for the spinning pose (radius 24 around the handle) and the frames used there.
const OCTANT_FRAMES = [0x78, 0x7f, 0x7e, 0x7d, 0x7c, 0x7b, 0x7a, 0x79] as const;
const OCTANT_DX = [0, -18, -24, -18, 0, 18, 24, 18] as const;
const OCTANT_DY = [24, 19, 0, -19, -24, -19, 0, 19] as const;

export interface RideVineTables {
  /** 16 frames ($90..$92) indexed by (angle + 8) >> 4; optional override read from the ROM. */
  readonly hang?: Uint8Array;
  /** 8 frames ($78..$7F) indexed by octant; optional override. */
  readonly slide?: Uint8Array;
}

export interface RideVineState {
  count: number;
  /** Index of each vine in the stage entry list. */
  readonly entryIndex: Int16Array;
  readonly mode: Uint8Array;
  readonly anchorX: Int32Array; // 16.16
  readonly anchorY: Int32Array; // 16.16
  readonly targetX: Int16Array;
  readonly fallAfterSlide: Uint8Array;
  readonly giant: Uint8Array;
  readonly giantLinks: Uint8Array;
  readonly giantPhase: Uint8Array;
  /** Pivot angle, 8.8 word. */
  readonly angle: Int16Array;
  readonly oscVelocity: Int16Array;
  readonly oscParam: Int16Array;
  readonly oscPhase: Uint8Array;
  readonly oscAccelBase: Uint8Array;
  readonly linkCount: Uint8Array;
  readonly linkX: Int16Array; // [vine * MAX_VINE_LINKS + k], world pixels
  readonly linkY: Int16Array;
  readonly linkFrame: Uint8Array;
  readonly handleX: Int16Array;
  readonly handleY: Int16Array;
  /** Last angle byte (signed) of the final link, used by the pose and the release speed. */
  readonly lastAngle: Int8Array;
  /** [vine * 2 + slot] */
  readonly grabbed: Uint8Array;
  readonly regrab: Uint8Array;
  readonly prevHandleX: Int16Array;
  readonly prevHandleY: Int16Array;
  readonly lastMoveX: Int16Array;
  readonly lastMoveY: Int16Array;
  /** Per player slot: frame to draw while hanging (0 when not on a vine). */
  readonly poseFrame: Uint8Array;
  grabSfxCount: number;
  clock: number;
  tables: RideVineTables;
}

export function createRideVineState(): RideVineState {
  const links = shiftLeft32(MAX_RIDE_VINES, 5);
  const slots = shiftLeft32(MAX_RIDE_VINES, 1);
  return {
    count: 0,
    entryIndex: new Int16Array(MAX_RIDE_VINES),
    mode: new Uint8Array(MAX_RIDE_VINES),
    anchorX: new Int32Array(MAX_RIDE_VINES),
    anchorY: new Int32Array(MAX_RIDE_VINES),
    targetX: new Int16Array(MAX_RIDE_VINES),
    fallAfterSlide: new Uint8Array(MAX_RIDE_VINES),
    giant: new Uint8Array(MAX_RIDE_VINES),
    giantLinks: new Uint8Array(MAX_RIDE_VINES),
    giantPhase: new Uint8Array(MAX_RIDE_VINES),
    angle: new Int16Array(MAX_RIDE_VINES),
    oscVelocity: new Int16Array(MAX_RIDE_VINES),
    oscParam: new Int16Array(MAX_RIDE_VINES),
    oscPhase: new Uint8Array(MAX_RIDE_VINES),
    oscAccelBase: new Uint8Array(MAX_RIDE_VINES),
    linkCount: new Uint8Array(MAX_RIDE_VINES),
    linkX: new Int16Array(links),
    linkY: new Int16Array(links),
    linkFrame: new Uint8Array(links),
    handleX: new Int16Array(MAX_RIDE_VINES),
    handleY: new Int16Array(MAX_RIDE_VINES),
    lastAngle: new Int8Array(MAX_RIDE_VINES),
    grabbed: new Uint8Array(slots),
    regrab: new Uint8Array(slots),
    prevHandleX: new Int16Array(slots),
    prevHandleY: new Int16Array(slots),
    lastMoveX: new Int16Array(slots),
    lastMoveY: new Int16Array(slots),
    poseFrame: new Uint8Array(2),
    grabSfxCount: 0,
    clock: 0,
    tables: {},
  };
}

export function resetRideVineState(state: RideVineState): void {
  state.count = 0;
  state.entryIndex.fill(0);
  state.mode.fill(0);
  state.anchorX.fill(0);
  state.anchorY.fill(0);
  state.targetX.fill(0);
  state.angle.fill(0);
  state.oscVelocity.fill(0);
  state.oscParam.fill(0);
  state.oscPhase.fill(0);
  state.oscAccelBase.fill(0);
  state.linkCount.fill(0);
  state.linkX.fill(0);
  state.linkY.fill(0);
  state.linkFrame.fill(0);
  state.handleX.fill(0);
  state.handleY.fill(0);
  state.lastAngle.fill(0);
  state.grabbed.fill(0);
  state.regrab.fill(0);
  state.prevHandleX.fill(0);
  state.prevHandleY.fill(0);
  state.lastMoveX.fill(0);
  state.lastMoveY.fill(0);
  state.poseFrame.fill(0);
  state.grabSfxCount = 0;
  state.clock = 0;
}

/** Registers a vine placed at (x, y); returns its index in the vine state, or -1 when full. */
export function addRideVine(
  state: RideVineState,
  entryIndex: number,
  giant: boolean,
  subtype: number,
  x: number,
  y: number,
): number {
  if (state.count >= MAX_RIDE_VINES) {
    return -1;
  }
  const i = state.count;
  state.count = add16(state.count, 1);
  state.entryIndex[i] = entryIndex;
  state.anchorX[i] = pixelToPosition(x);
  state.anchorY[i] = pixelToPosition(y);
  state.giant[i] = giant ? 1 : 0;
  if (giant) {
    const links = subtype & 0x0f;
    state.giantLinks[i] = links < 2 ? 2 : links;
    state.giantPhase[i] = shiftLeft32(shiftRightLogical16(subtype, 4) & 0x0f, 4) & 0xff;
    state.mode[i] = VINE_MODE_GIANT_CLOCK;
  } else {
    state.targetX[i] = add16(x, shiftLeft32(subtype & 0x7f, 4));
    state.fallAfterSlide[i] = (subtype & 0x80) !== 0 ? 1 : 0;
    state.mode[i] = VINE_MODE_WAIT;
  }
  return i;
}

/** Optional ROM-read overrides for the pose frame tables (the spec rule is used when absent). */
export function setRideVineTables(state: RideVineState, tables: RideVineTables): void {
  state.tables = tables;
}

function vectorCount(state: RideVineState, i: number): number {
  return (state.giant[i] ?? 0) !== 0 ? sub16(state.giantLinks[i] ?? 2, 1) : NORMAL_VECTORS;
}

function angleByte(angle: number): number {
  return (angle >> 8) & 0xff;
}

// Chain geometry: each link sits one vector past the previous one, computed from the previous
// link's angle rounded to a multiple of 8 (spec "Cadeia e posicao").
function buildChain(state: RideVineState, i: number): void {
  const base = shiftLeft32(i, 5);
  const vectors = vectorCount(state, i);
  const mode = state.mode[i] ?? 0;
  const curved = mode === VINE_MODE_SETTLE || mode === VINE_MODE_GIANT_CLOCK || mode === VINE_MODE_GIANT_SWING;
  const pivotAngle = state.angle[i] ?? 0;
  const increment = curved ? shiftRightArithmetic(pivotAngle, 3) : 0;

  let x = positionToPixel(state.anchorX[i] ?? 0);
  let y = positionToPixel(state.anchorY[i] ?? 0);
  let angle = pivotAngle;
  state.linkX[base] = x;
  state.linkY[base] = y;
  state.linkFrame[base] = 0;
  for (let k = 1; k <= vectors; k = add16(k, 1)) {
    const a = (angleByte(angle) + 4) & 0xf8;
    x = add16(x, shiftRightArithmetic(add16(-getSine(a), 8), 4));
    y = add16(y, shiftRightArithmetic(add16(getCosine(a), 8), 4));
    angle = add16(angle, increment);
    state.linkX[base | k] = x;
    state.linkY[base | k] = y;
    state.linkFrame[base | k] = shiftRightLogical16((angleByte(angle) + 4) & 0xff, 3);
  }
  state.linkCount[i] = add16(vectors, 1);
  state.handleX[i] = x;
  state.handleY[i] = y;
  state.lastAngle[i] = angleByte(angle) << 24 >> 24;
}

// Damped oscillator shared by the settling vine and the grabbed giant (spec "Parada").
function stepOscillator(state: RideVineState, i: number): void {
  let velocity = state.oscVelocity[i] ?? 0;
  let position = state.angle[i] ?? 0;
  const accel = state.oscAccelBase[i] ?? 0;
  const phase = state.oscPhase[i] ?? 0;
  if (phase === 0) {
    velocity = add16(velocity, accel);
    position = add16(position, velocity);
    if (angleByte(position) < 0x80) {
      velocity = sub16(velocity, shiftRightArithmetic(velocity, 4));
      state.oscPhase[i] = 1;
      shrinkOscillator(state, i);
    }
  } else {
    velocity = sub16(velocity, accel);
    position = add16(position, velocity);
    if (angleByte(position) >= 0x80) {
      velocity = sub16(velocity, shiftRightArithmetic(velocity, 4));
      state.oscPhase[i] = 0;
      shrinkOscillator(state, i);
    }
  }
  state.oscVelocity[i] = velocity;
  state.angle[i] = position;
}

function shrinkOscillator(state: RideVineState, i: number): void {
  if ((state.giant[i] ?? 0) !== 0) {
    return;
  }
  const param = sub16(state.oscParam[i] ?? 0, SETTLE_PARAM_STEP);
  if (param <= SETTLE_END_PARAM) {
    state.oscParam[i] = SETTLE_END_PARAM;
    state.mode[i] = VINE_MODE_WAIT;
    state.angle[i] = 0;
    return;
  }
  state.oscParam[i] = param;
  state.oscAccelBase[i] = angleByte(param);
}

function startSettle(state: RideVineState, i: number): void {
  state.mode[i] = VINE_MODE_SETTLE;
  state.angle[i] = 0;
  state.oscVelocity[i] = SETTLE_START_VELOCITY;
  state.oscParam[i] = SETTLE_START_PARAM;
  state.oscAccelBase[i] = angleByte(SETTLE_START_PARAM);
  state.oscPhase[i] = 0;
}

function anyGrabbed(state: RideVineState, i: number): boolean {
  const base = shiftLeft32(i, 1);
  return (state.grabbed[base] ?? 0) !== 0 || (state.grabbed[base | 1] ?? 0) !== 0;
}

function releasePlayerForced(core: CoreState, slot: number): void {
  core.setPlayerObjectControl(slot, 0);
  core.setPlayerXVel(slot, FORCED_FALL_X);
  core.setPlayerYVel(slot, FORCED_FALL_Y);
  core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_IN_AIR);
}

function stepAnchor(state: RideVineState, core: CoreState, i: number, frameCounter: number): void {
  const mode = state.mode[i] ?? 0;
  const held = anyGrabbed(state, i);

  if ((state.giant[i] ?? 0) !== 0) {
    if (mode === VINE_MODE_GIANT_CLOCK) {
      const index = (angleByte(state.clock) + (state.giantPhase[i] ?? 0)) & 0xff;
      state.angle[i] = mulSigned16(getSine(index), GIANT_AMPLITUDE);
      if (held) {
        state.mode[i] = VINE_MODE_GIANT_SWING;
        state.oscVelocity[i] = GIANT_START_VELOCITY;
        state.oscAccelBase[i] = GIANT_ACCEL;
        state.oscPhase[i] = 0;
      }
    } else if (mode === VINE_MODE_GIANT_SWING) {
      stepOscillator(state, i);
      if (!held) {
        state.mode[i] = VINE_MODE_GIANT_CLOCK;
      }
    }
    return;
  }

  if (mode === VINE_MODE_WAIT) {
    if (held) {
      state.mode[i] = VINE_MODE_SLIDE;
      stepAnchor(state, core, i, frameCounter);
    }
    return;
  }

  if (mode === VINE_MODE_SLIDE) {
    // The end of the slide is noticed at the start of the next turn, after the last move.
    if (positionToPixel(state.anchorX[i] ?? 0) >= (state.targetX[i] ?? 0)) {
      if ((state.fallAfterSlide[i] ?? 0) !== 0) {
        state.mode[i] = VINE_MODE_FALL;
        for (let slot = 0; slot < 2; slot = add16(slot, 1)) {
          if ((state.grabbed[shiftLeft32(i, 1) | slot] ?? 0) !== 0) {
            state.grabbed[shiftLeft32(i, 1) | slot] = 0;
            state.regrab[shiftLeft32(i, 1) | slot] = REGRAB_FRAMES;
            state.poseFrame[slot] = 0;
            releasePlayerForced(core, slot);
          }
        }
      } else {
        state.mode[i] = VINE_MODE_SPIN;
      }
      return;
    }
    state.anchorX[i] = add32(state.anchorX[i] ?? 0, shiftLeft32(SLIDE_X, 16));
    state.anchorY[i] = add32(state.anchorY[i] ?? 0, shiftLeft32(SLIDE_Y, 16));
    return;
  }

  if (mode === VINE_MODE_FALL) {
    state.anchorX[i] = add32(state.anchorX[i] ?? 0, shiftLeft32(SLIDE_X, 16));
    state.anchorY[i] = add32(state.anchorY[i] ?? 0, shiftLeft32(SLIDE_Y, 16));
    return;
  }

  if (mode === VINE_MODE_SPIN) {
    const m = abs16(shiftRightArithmetic(angleByte(state.angle[i] ?? 0) << 24, 24));
    state.angle[i] = sub16(state.angle[i] ?? 0, sub16(SPIN_STEP, add16(m, m)));
    if (!held && ((angleByte(state.angle[i] ?? 0) + 8) & 0xff) < SPIN_EXIT_BAND) {
      startSettle(state, i);
    }
    return;
  }

  if (mode === VINE_MODE_SETTLE) {
    stepOscillator(state, i);
  }
}

function poseFrameFor(state: RideVineState, i: number, facingLeft: boolean): number {
  const mode = state.mode[i] ?? 0;
  const raw = state.lastAngle[i] ?? 0;
  const angle = facingLeft ? -raw : raw;
  const spinning =
    mode === VINE_MODE_SPIN || mode === VINE_MODE_SETTLE || mode === VINE_MODE_GIANT_SWING;
  if (spinning) {
    const octant = ((angle + 0x10) & 0xff) >> 5;
    return state.tables.slide?.[octant] ?? OCTANT_FRAMES[octant] ?? 0x78;
  }
  const index = ((angle + 8) & 0xff) >> 4;
  const table = state.tables.hang;
  if (table !== undefined && table.length >= 16) {
    return table[index] ?? 0x91;
  }
  // Spec rule: $91 for indexes 14, 15 and 0; $90 for 1..7; $92 for 8..13.
  if (index === 0 || index >= 14) {
    return 0x91;
  }
  return index <= 7 ? 0x90 : 0x92;
}

function placePlayer(state: RideVineState, core: CoreState, i: number, slot: number): void {
  const facingLeft = (core.playerStatus(slot) & STATUS_FACING_LEFT) !== 0;
  const mode = state.mode[i] ?? 0;
  const frame = poseFrameFor(state, i, facingLeft);
  state.poseFrame[slot] = frame;
  core.setPlayerMappingFrame(slot, frame);
  let x = state.handleX[i] ?? 0;
  let y = add16(state.handleY[i] ?? 0, HANDLE_PLAYER_Y);
  const spinning =
    mode === VINE_MODE_SPIN || mode === VINE_MODE_SETTLE || mode === VINE_MODE_GIANT_SWING;
  if (spinning) {
    const raw = state.lastAngle[i] ?? 0;
    const angle = facingLeft ? -raw : raw;
    const octant = ((angle + 0x10) & 0xff) >> 5;
    const dx = OCTANT_DX[octant] ?? 0;
    x = add16(state.handleX[i] ?? 0, facingLeft ? -dx : dx);
    y = add16(state.handleY[i] ?? 0, OCTANT_DY[octant] ?? 0);
  }
  core.setPlayerXPos(slot, pixelToPosition(x));
  core.setPlayerYPos(slot, pixelToPosition(y));
  core.setPlayerXVel(slot, 0);
  core.setPlayerYVel(slot, 0);
  core.setPlayerGroundVel(slot, 0);
  // The player hangs; the pose comes from the forced frame, never from a rolling ball.
  core.setPlayerStatus(
    slot,
    core.playerStatus(slot) & ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_IN_AIR | STATUS_ON_OBJECT),
  );
  core.setPlayerObjectControl(slot, OBJECT_CONTROL_GRABBED);
  core.setPlayerAnim(slot, 0x14);
}

function releaseByButton(state: RideVineState, core: CoreState, i: number, slot: number): void {
  const k = shiftLeft32(i, 1) | slot;
  const mode = state.mode[i] ?? 0;
  const spinning =
    mode === VINE_MODE_SPIN || mode === VINE_MODE_SETTLE || (state.giant[i] ?? 0) !== 0;
  let xVel: number;
  let yVel: number;
  if (spinning) {
    const a = state.lastAngle[i] ?? 0;
    xVel = shiftLeft32(getCosine(a & 0xff), 3);
    yVel = shiftLeft32(getSine(a & 0xff), 3);
  } else {
    xVel = shiftLeft32(sub16(state.handleX[i] ?? 0, state.prevHandleX[k] ?? 0), 7);
    yVel = sub16(shiftLeft32(sub16(state.handleY[i] ?? 0, state.prevHandleY[k] ?? 0), 7), RELEASE_Y_BASE);
    if ((core.ctrl1HeldLogical & CTRL_LEFT) !== 0) {
      xVel = -RELEASE_X_DIRECTION;
    } else if ((core.ctrl1HeldLogical & CTRL_RIGHT) !== 0) {
      xVel = RELEASE_X_DIRECTION;
    }
  }
  state.grabbed[k] = 0;
  state.regrab[k] = REGRAB_FRAMES;
  state.poseFrame[slot] = 0;
  core.setPlayerObjectControl(slot, 0);
  core.setPlayerXVel(slot, xVel);
  core.setPlayerYVel(slot, yVel);
  core.setPlayerGroundVel(slot, 0);
  core.setPlayerJumping(slot, 1);
  core.setPlayerYRadius(slot, 14);
  core.setPlayerXRadius(slot, 7);
  core.setPlayerAnim(slot, 2);
  core.setPlayerStatus(slot, core.playerStatus(slot) | STATUS_IN_AIR | STATUS_ROLLING);
}

function stepHandle(state: RideVineState, core: CoreState, i: number, slot: number): void {
  const k = shiftLeft32(i, 1) | slot;
  if ((state.grabbed[k] ?? 0) !== 0) {
    if (core.playerRoutine(slot) >= 4) {
      state.grabbed[k] = 0;
      state.poseFrame[slot] = 0;
      core.setPlayerObjectControl(slot, 0);
      return;
    }
    const pressed = slot === 0 ? core.ctrl1PressedLogical : 0;
    if ((pressed & CTRL_ABC) !== 0) {
      releaseByButton(state, core, i, slot);
      return;
    }
    placePlayer(state, core, i, slot);
    return;
  }

  const wait = state.regrab[k] ?? 0;
  if (wait > 0) {
    state.regrab[k] = sub16(wait, 1);
    return;
  }
  if (core.playerObjectControl(slot) !== 0 || core.playerRoutine(slot) >= 4 || superTransformLocksMovement(core, slot)) {
    return;
  }
  const px = positionToPixel(core.playerXPos(slot));
  const py = positionToPixel(core.playerYPos(slot));
  const dx = add16(sub16(state.handleX[i] ?? 0, px), 16);
  const dy = sub16(py, state.handleY[i] ?? 0);
  if (dx < 0 || dx >= GRAB_X_RANGE || dy < 0 || dy >= GRAB_Y_RANGE) {
    return;
  }
  state.grabbed[k] = 1;
  state.prevHandleX[k] = state.handleX[i] ?? 0;
  state.prevHandleY[k] = state.handleY[i] ?? 0;
  state.lastMoveX[k] = 0;
  state.lastMoveY[k] = 0;
  core.setPlayerSpinDashFlag(slot, 0);
  state.grabSfxCount = add16(state.grabSfxCount, 1);
  placePlayer(state, core, i, slot);
}

/** One frame for vine `i`: the anchor first, then the chain, then each player's handle logic. */
export function stepRideVine(
  state: RideVineState,
  core: CoreState,
  i: number,
  frameCounter: number,
  slot: number,
): void {
  const k = shiftLeft32(i, 1) | slot;
  const oldX = state.handleX[i] ?? 0;
  const oldY = state.handleY[i] ?? 0;
  stepAnchor(state, core, i, frameCounter);
  buildChain(state, i);
  // "Previous" handle position is the one from the last frame in which the handle moved.
  if (state.handleX[i] !== oldX || state.handleY[i] !== oldY) {
    state.prevHandleX[k] = oldX;
    state.prevHandleY[k] = oldY;
  }
  stepHandle(state, core, i, slot);
}

/** Advances the shared swing clock of the giant vines (AIZ_vine_angle += $0180 each frame). */
export function stepRideVineClock(state: RideVineState): void {
  state.clock = add16(state.clock, GIANT_CLOCK_STEP);
}

export function rideVineHeld(state: RideVineState, i: number): boolean {
  return anyGrabbed(state, i);
}
