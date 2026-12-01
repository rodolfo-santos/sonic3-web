// Angel Island Zone Act 1 miniboss "Fire Breath": the forest-fire cutscene encounter and the
// six-hit combat arena. Clean-room specification: docs/specs/objects/aiz1-miniboss.md.
// Strict 32-bit fixed point (ADR-0019 rule 4) and zero per-frame allocations (ADR-0016): the
// whole state lives in scalars and pre-allocated typed arrays.
//
// Timing convention (spec "Convencao de tempo"): every duration below counts updates of the
// state, from the first update after the state was entered. A state loaded with N lasts N
// updates and its last update already performs the transition. States that move displace on
// every one of those updates, so a 176-update descent displaces exactly 176 times.
//
// [dedução] Geometry and animation lengths that the spec leaves to ROM tables (flame segment
// offsets, tip advance, missile columns, impact offsets, animation lifetimes, debris launch)
// use the placeholder defaults below; the loader may overwrite them in the state arrays.

import type { CollisionResult } from '../collision/index.ts';
import {
  add16,
  add32,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  speedToPositionDelta,
  sub16,
  sub8,
} from '../fixed/index.ts';
import { hurtCharacter } from '../player/water-and-damage.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  AIZ1_MINIBOSS_MODE_COMBAT,
  AIZ1_MINIBOSS_MODE_CUTSCENE,
  AIZ1_MINIBOSS_MODE_DONE,
  AIZ1_MINIBOSS_MODE_IDLE,
  CHARACTER_KNUCKLES,
  CUE_FADE_OUT,
  CUE_MUS_GOT_THROUGH_ACT,
  CUE_MUS_MINIBOSS,
  CUE_SFX_BOSS_HIT,
  CUE_SFX_EXPLODE,
  CUE_SFX_FLAMETHROWER,
  CUE_SFX_MISSILE_EXPLODE,
  CUE_SFX_MISSILE_THROW,
  CUE_SFX_PROJECTILE,
  CUE_SFX_SIGNPOST,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS_IN_AIR,
} from '../state/types.ts';
import { checkTouchHarmfulBox, isPlayerAttackingEnemy, isPlayerInstaShieldActive } from './combat-touch.ts';
import { nextCoreRandom } from './core-random.ts';
import { addToScore, type RingManagerState } from './rings.ts';
import type { StageTerrainCollision } from './stage-types.ts';

// ---------------------------------------------------------------------------------------------
// Constants (spec tables; line references in docs/specs/objects/aiz1-miniboss.md)
// ---------------------------------------------------------------------------------------------

export const MINIBOSS_ROUTE_SONIC_TAILS = 0;
export const MINIBOSS_ROUTE_KNUCKLES = 1;

// Cutscene encounter
export const CUTSCENE_TRIGGER_CAMERA_X = 12048;
export const CUTSCENE_RESERVE_HP = 96;
export const CUTSCENE_ENTER_WAIT = 181;
export const CUTSCENE_SWING_UPDATES = 128;
export const CUTSCENE_EXPLOSION_WAIT = 17;
export const CUTSCENE_ESCAPE_UPDATES = 289;
export const CUTSCENE_ESCAPE_SPEED = 0x0400; // +4 px/update
export const CUTSCENE_FORMATION_SHIPS = 6;

// Combat arena
export const COMBAT_SPAWN_CAMERA_X = 3920;
export const COMBAT_SPAWN_X = 4592;
export const COMBAT_SPAWN_Y = 649;
export const COMBAT_LOCK_CAMERA_X = 4320;
export const COMBAT_SPAWN_CAMERA_X_KNUCKLES = 4160;
export const COMBAT_SPAWN_X_KNUCKLES = 4560;
export const COMBAT_SPAWN_Y_KNUCKLES = 1056;
export const COMBAT_LOCK_CAMERA_X_KNUCKLES = 4288;
export const COMBAT_HP = 6;
export const COMBAT_ENTER_WAIT = 181;
export const DESCENT_UPDATES = 176;
export const DESCENT_SPEED = 0x0100; // 1 px/update
export const SWING_START_VELOCITY = 0x00c0; // 192/256
export const SWING_LIMIT = 0x00c0;
export const SWING_ACCELERATION = 0x0010; // 16/256
export const PREPARE_FIRST_WAIT = 21;
export const PREPARE_SECOND_WAIT = 31;
export const RECOIL_SWING_COUNT = 8;
export const VERTICAL_TRAVEL_UPDATES = 96;
export const VERTICAL_TRAVEL_SPEED = 0x0100;
export const CROSSING_PAUSE = 17;
export const CROSSING_SPEED = 0x0100;
export const CROSSING_SWING_COUNT = 4;
export const HIT_REACTION_UPDATES = 32;

// Hit boxes: half width x half height (spec "Armas, colisoes e dano")
export const BODY_HALF_W = 24;
export const BODY_HALF_H = 24;
export const ESCAPE_HALF_W = 24;
export const ESCAPE_HALF_H = 4;
export const ESCAPE_OFFSET_Y = 32;
export const FLAME_HALF = 8;
export const MISSILE_HALF = 4;
export const MISSILE_FLOOR_RADIUS = 8;
export const IMPACT_HALF = 8;

// Flame breath
export const FLAME_SEGMENTS = 4;
export const FLAME_SEGMENT_STAGGER = 4;
export const FLAME_TIP_START_DISTANCE = 96;
export const FLAME_TIP_STEP = 8; // [dedução] placeholder for the ROM advance table
export const FLAME_TIP_FRAME_UPDATES = 4; // [dedução]
export const FLAME_ACTIVE_UPDATES = 24; // [dedução] animation length
const FLAME_SEGMENT_OFFSET_DEFAULT = [32, 48, 64, 80] as const; // [dedução]

// Dorsal launchers and missiles
export const LAUNCHER_COUNT = 3;
export const LAUNCHER_OPEN_STAGGER = 16;
export const MISSILE_RISE_UPDATES = 97;
export const MISSILE_PAUSE_UPDATES = 9;
export const MISSILE_SPEED = 0x0400; // 4 px/update
export const MISSILE_REENTRY_OFFSET_Y = 32; // above the camera top
export const MISSILE_LAUNCH_DELAY_STEP = 32;
export const MISSILE_DESPAWN_BELOW_CAMERA = 256; // fallback without terrain
export const IMPACT_EXPLOSIONS = 7;
export const IMPACT_STAGGER = 4;
export const IMPACT_LIFETIME = 16; // [dedução] animation length
export const MAX_IMPACT_EXPLOSIONS = 24;
export const MISSILE_COLUMN_GROUPS = 4;
const MISSILE_COLUMN_COUNT = 12; // groups x launchers
// [dedução] arena columns (pixels from the left camera edge) when the ship faces left.
const MISSILE_COLUMN_DEFAULT = [48, 128, 208, 80, 160, 240, 32, 112, 192, 64, 144, 224] as const;
const CAMERA_WIDTH = 320;
const CAMERA_HEIGHT = 224;

// Defeat
export const DEFEAT_SCORE_TENS = 100; // 1000 points; the score counter is stored in tens
export const DEFEAT_EXPLOSION_COUNT = 31;
export const DEFEAT_EXPLOSION_INTERVAL = 3;
export const DEFEAT_EXPLOSION_SPREAD = 32;
export const DEFEAT_EXPLOSION_LIFETIME = 24; // [dedução]
export const DEFEAT_WAIT = 64;
export const DEFEAT_DEBRIS = 4;
export const DEFEAT_RELEASE_WAIT = 120;
export const DEBRIS_GRAVITY = 0x0038;
const DEBRIS_X_VEL = [-0x0200, -0x0100, 0x0100, 0x0200] as const; // [dedução]
const DEBRIS_Y_VEL = [-0x0400, -0x0300, -0x0300, -0x0400] as const; // [dedução]
export const SIGNPOST_SETTLE_UPDATES = 90; // [dedução] fall and bounce before the results card

// Boss routines. Cutscene 1-7, combat 10-21, defeat 30-32.
export const R_CUTSCENE_ARMED = 1;
export const R_CUTSCENE_ENTER = 2;
export const R_CUTSCENE_DESCEND = 3;
export const R_CUTSCENE_SWING = 4;
export const R_CUTSCENE_EXPLODE = 5;
export const R_CUTSCENE_ESCAPE = 6;
export const R_CUTSCENE_DONE = 7;
export const R_COMBAT_ARMED = 10;
export const R_COMBAT_ENTER = 11;
export const R_COMBAT_DESCEND = 12;
export const R_COMBAT_PREPARE_FIRST = 13;
export const R_COMBAT_PREPARE_SECOND = 14;
export const R_COMBAT_RECOIL = 15;
export const R_COMBAT_RISE = 16;
export const R_COMBAT_PAUSE_BEFORE = 17;
export const R_COMBAT_CROSS_FIRST = 18;
export const R_COMBAT_CROSS_SECOND = 19;
export const R_COMBAT_PAUSE_AFTER = 20;
export const R_COMBAT_FALL = 21;
export const R_DEFEAT_WAIT = 30;
export const R_DEFEAT_RELEASE = 31;
export const R_DEFEAT_SIGNPOST = 32;
export const R_DEFEAT_DONE = 33;

// Launcher states
const LAUNCHER_IDLE = 0;
const LAUNCHER_OPENING = 1;
// Missile states
const MISSILE_OFF = 0;
const MISSILE_RISING = 1;
const MISSILE_PAUSED = 2;
const MISSILE_WAITING = 3;
const MISSILE_FALLING = 4;

const CUE_RING_SIZE = 64;

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

export interface Aiz1MinibossState {
  mode: number;
  routine: number;
  route: number;
  /** 1 once the combat object was created; the arena event never creates a second one. */
  combatSpawned: number;
  /** 1 once the cutscene object finished its exit. */
  cutsceneDone: number;
  /** Position longwords (16.16) and signed 8.8 velocities. */
  xPos: number;
  yPos: number;
  xVel: number;
  yVel: number;
  wait: number;
  facingLeft: number;
  /** 0: acceleration pulls up (negative Y), 1: pulls down. */
  swingDir: number;
  swingCount: number;
  swingInverted: number;
  crossingSign: number;
  hp: number;
  hitTimer: number;
  bodyActive: number;
  defeated: number;
  escapeActive: number;
  accessoriesActive: number;
  dorsalEnabled: number;
  lockCameraX: number;
  savedCameraMaxX: number;
  // Shared engine-facing signals
  bossFlag: number;
  eventsFg5: number;
  currentMusic: number;
  hudTimerStopped: number;
  musicRestoreRequests: number;
  artRequests: number;
  paletteRestoreRequests: number;
  formationShips: number;
  forestResourcesRestored: number;
  signpostCreated: number;
  signpostTimer: number;
  resultsRequested: number;
  // Defeat sequence
  defeatEmitted: number;
  defeatEmitTimer: number;
  defeatControllerActive: number;
  explosionCenterX: number;
  explosionCenterY: number;
  // Audio request ring (drained by the shell)
  cueWrite: number;
  cueRead: number;
  readonly cueBuffer: Uint8Array;
  // Flame breath: segment j=0 is the one nearest the mouth.
  readonly flameTimer: Uint8Array;
  readonly flameOffsetX: Int16Array;
  flameDir: number;
  flameTipActive: number;
  flameTipTimer: number;
  flameTipX: number;
  flameTipY: number;
  // Dorsal launchers
  readonly launcherState: Uint8Array;
  readonly launcherTimer: Uint8Array;
  readonly launcherSequence: Uint8Array;
  // One missile per launcher
  readonly missileState: Uint8Array;
  readonly missileHarmful: Uint8Array;
  readonly missileTimer: Uint16Array;
  readonly missileDelay: Uint8Array;
  readonly missileXPos: Int32Array;
  readonly missileYPos: Int32Array;
  readonly missileColumnX: Int16Array;
  // Impact explosions at the floor (7 per missile)
  readonly impactActive: Uint8Array;
  readonly impactHarmful: Uint8Array;
  readonly impactTimer: Uint8Array;
  readonly impactX: Int16Array;
  readonly impactY: Int16Array;
  // Defeat visual explosions and debris
  readonly defeatExplosionTimer: Uint8Array;
  readonly defeatExplosionX: Int16Array;
  readonly defeatExplosionY: Int16Array;
  readonly debrisActive: Uint8Array;
  readonly debrisXPos: Int32Array;
  readonly debrisYPos: Int32Array;
  readonly debrisXVel: Int16Array;
  readonly debrisYVel: Int16Array;
}

export function createAiz1MinibossState(): Aiz1MinibossState {
  const state: Aiz1MinibossState = {
    mode: AIZ1_MINIBOSS_MODE_IDLE,
    routine: 0,
    route: MINIBOSS_ROUTE_SONIC_TAILS,
    combatSpawned: 0,
    cutsceneDone: 0,
    xPos: 0,
    yPos: 0,
    xVel: 0,
    yVel: 0,
    wait: 0,
    facingLeft: 1,
    swingDir: 0,
    swingCount: 0,
    swingInverted: 0,
    crossingSign: -1,
    hp: 0,
    hitTimer: 0,
    bodyActive: 0,
    defeated: 0,
    escapeActive: 0,
    accessoriesActive: 0,
    dorsalEnabled: 0,
    lockCameraX: 0,
    savedCameraMaxX: 0,
    bossFlag: 0,
    eventsFg5: 0,
    currentMusic: 0,
    hudTimerStopped: 0,
    musicRestoreRequests: 0,
    artRequests: 0,
    paletteRestoreRequests: 0,
    formationShips: 0,
    forestResourcesRestored: 0,
    signpostCreated: 0,
    signpostTimer: 0,
    resultsRequested: 0,
    defeatEmitted: 0,
    defeatEmitTimer: 0,
    defeatControllerActive: 0,
    explosionCenterX: 0,
    explosionCenterY: 0,
    cueWrite: 0,
    cueRead: 0,
    cueBuffer: new Uint8Array(CUE_RING_SIZE),
    flameTimer: new Uint8Array(FLAME_SEGMENTS),
    flameOffsetX: new Int16Array(FLAME_SEGMENTS),
    flameDir: -1,
    flameTipActive: 0,
    flameTipTimer: 0,
    flameTipX: 0,
    flameTipY: 0,
    launcherState: new Uint8Array(LAUNCHER_COUNT),
    launcherTimer: new Uint8Array(LAUNCHER_COUNT),
    launcherSequence: new Uint8Array(LAUNCHER_COUNT),
    missileState: new Uint8Array(LAUNCHER_COUNT),
    missileHarmful: new Uint8Array(LAUNCHER_COUNT),
    missileTimer: new Uint16Array(LAUNCHER_COUNT),
    missileDelay: new Uint8Array(LAUNCHER_COUNT),
    missileXPos: new Int32Array(LAUNCHER_COUNT),
    missileYPos: new Int32Array(LAUNCHER_COUNT),
    missileColumnX: new Int16Array(MISSILE_COLUMN_COUNT),
    impactActive: new Uint8Array(MAX_IMPACT_EXPLOSIONS),
    impactHarmful: new Uint8Array(MAX_IMPACT_EXPLOSIONS),
    impactTimer: new Uint8Array(MAX_IMPACT_EXPLOSIONS),
    impactX: new Int16Array(MAX_IMPACT_EXPLOSIONS),
    impactY: new Int16Array(MAX_IMPACT_EXPLOSIONS),
    defeatExplosionTimer: new Uint8Array(DEFEAT_EXPLOSION_COUNT),
    defeatExplosionX: new Int16Array(DEFEAT_EXPLOSION_COUNT),
    defeatExplosionY: new Int16Array(DEFEAT_EXPLOSION_COUNT),
    debrisActive: new Uint8Array(DEFEAT_DEBRIS),
    debrisXPos: new Int32Array(DEFEAT_DEBRIS),
    debrisYPos: new Int32Array(DEFEAT_DEBRIS),
    debrisXVel: new Int16Array(DEFEAT_DEBRIS),
    debrisYVel: new Int16Array(DEFEAT_DEBRIS),
  };
  loadDefaultGeometry(state);
  return state;
}

function loadDefaultGeometry(state: Aiz1MinibossState): void {
  for (let j = 0; j < FLAME_SEGMENTS; j = add16(j, 1)) {
    state.flameOffsetX[j] = FLAME_SEGMENT_OFFSET_DEFAULT[j] ?? 0;
  }
  for (let k = 0; k < MISSILE_COLUMN_DEFAULT.length; k = add16(k, 1)) {
    state.missileColumnX[k] = MISSILE_COLUMN_DEFAULT[k] ?? 0;
  }
}

export function resetAiz1MinibossState(state: Aiz1MinibossState): void {
  state.mode = AIZ1_MINIBOSS_MODE_IDLE;
  state.routine = 0;
  state.route = MINIBOSS_ROUTE_SONIC_TAILS;
  state.combatSpawned = 0;
  state.cutsceneDone = 0;
  state.xPos = 0;
  state.yPos = 0;
  state.xVel = 0;
  state.yVel = 0;
  state.wait = 0;
  state.facingLeft = 1;
  state.swingDir = 0;
  state.swingCount = 0;
  state.swingInverted = 0;
  state.crossingSign = -1;
  state.hp = 0;
  state.hitTimer = 0;
  state.bodyActive = 0;
  state.defeated = 0;
  state.escapeActive = 0;
  state.accessoriesActive = 0;
  state.dorsalEnabled = 0;
  state.lockCameraX = 0;
  state.savedCameraMaxX = 0;
  state.bossFlag = 0;
  state.eventsFg5 = 0;
  state.currentMusic = 0;
  state.hudTimerStopped = 0;
  state.musicRestoreRequests = 0;
  state.artRequests = 0;
  state.paletteRestoreRequests = 0;
  state.formationShips = 0;
  state.forestResourcesRestored = 0;
  state.signpostCreated = 0;
  state.signpostTimer = 0;
  state.resultsRequested = 0;
  state.defeatEmitted = 0;
  state.defeatEmitTimer = 0;
  state.defeatControllerActive = 0;
  state.explosionCenterX = 0;
  state.explosionCenterY = 0;
  state.cueWrite = 0;
  state.cueRead = 0;
  state.cueBuffer.fill(0);
  state.flameTimer.fill(0);
  state.flameDir = -1;
  state.flameTipActive = 0;
  state.flameTipTimer = 0;
  state.flameTipX = 0;
  state.flameTipY = 0;
  state.launcherState.fill(0);
  state.launcherTimer.fill(0);
  state.launcherSequence.fill(0);
  state.missileState.fill(0);
  state.missileHarmful.fill(0);
  state.missileTimer.fill(0);
  state.missileDelay.fill(0);
  state.missileXPos.fill(0);
  state.missileYPos.fill(0);
  state.impactActive.fill(0);
  state.impactHarmful.fill(0);
  state.impactTimer.fill(0);
  state.impactX.fill(0);
  state.impactY.fill(0);
  state.defeatExplosionTimer.fill(0);
  state.defeatExplosionX.fill(0);
  state.defeatExplosionY.fill(0);
  state.debrisActive.fill(0);
  state.debrisXPos.fill(0);
  state.debrisYPos.fill(0);
  state.debrisXVel.fill(0);
  state.debrisYVel.fill(0);
  loadDefaultGeometry(state);
}

// ---------------------------------------------------------------------------------------------
// Public observation helpers
// ---------------------------------------------------------------------------------------------

export function aiz1MinibossPixelX(state: Aiz1MinibossState): number {
  return positionToPixel(state.xPos);
}

export function aiz1MinibossPixelY(state: Aiz1MinibossState): number {
  return positionToPixel(state.yPos);
}

/** True when the palette flash shows the light colors (first frame of the reaction is light). */
export function isAiz1MinibossFlashLight(state: Aiz1MinibossState): boolean {
  if (state.hitTimer === 0) return false;
  return ((sub16(HIT_REACTION_UPDATES, state.hitTimer)) & 1) === 0;
}

/** Copies pending audio requests into out and returns how many were copied. */
export function drainAiz1MinibossCues(state: Aiz1MinibossState, out: Uint8Array): number {
  let n = 0;
  while (state.cueRead !== state.cueWrite && n < out.length) {
    out[n] = state.cueBuffer[state.cueRead & (CUE_RING_SIZE - 1)] ?? 0;
    state.cueRead = add16(state.cueRead, 1);
    n = add16(n, 1);
  }
  return n;
}

/** Stable 32-bit hash of the whole boss state, for per-frame determinism checks. */
export function hashAiz1MinibossState(state: Aiz1MinibossState): number {
  let h = 0x811c9dc5 | 0;
  const mix = (v: number): void => {
    h = Math.imul(h ^ (v | 0), 0x01000193);
  };
  mix(state.mode); mix(state.routine); mix(state.route); mix(state.combatSpawned);
  mix(state.cutsceneDone); mix(state.xPos); mix(state.yPos); mix(state.xVel); mix(state.yVel);
  mix(state.wait); mix(state.facingLeft); mix(state.swingDir); mix(state.swingCount);
  mix(state.swingInverted); mix(state.crossingSign); mix(state.hp); mix(state.hitTimer);
  mix(state.bodyActive); mix(state.defeated); mix(state.escapeActive);
  mix(state.accessoriesActive); mix(state.dorsalEnabled); mix(state.lockCameraX);
  mix(state.savedCameraMaxX); mix(state.bossFlag); mix(state.eventsFg5);
  mix(state.currentMusic); mix(state.hudTimerStopped); mix(state.musicRestoreRequests);
  mix(state.artRequests); mix(state.paletteRestoreRequests); mix(state.formationShips);
  mix(state.forestResourcesRestored); mix(state.signpostCreated); mix(state.signpostTimer);
  mix(state.resultsRequested); mix(state.defeatEmitted); mix(state.defeatEmitTimer);
  mix(state.defeatControllerActive); mix(state.explosionCenterX); mix(state.explosionCenterY);
  mix(state.cueWrite); mix(state.cueRead); mix(state.flameDir); mix(state.flameTipActive);
  mix(state.flameTipTimer); mix(state.flameTipX); mix(state.flameTipY);
  for (let i = 0; i < CUE_RING_SIZE; i = add16(i, 1)) mix(state.cueBuffer[i] ?? 0);
  for (let i = 0; i < FLAME_SEGMENTS; i = add16(i, 1)) mix(state.flameTimer[i] ?? 0);
  for (let i = 0; i < LAUNCHER_COUNT; i = add16(i, 1)) {
    mix(state.launcherState[i] ?? 0); mix(state.launcherTimer[i] ?? 0);
    mix(state.launcherSequence[i] ?? 0); mix(state.missileState[i] ?? 0);
    mix(state.missileHarmful[i] ?? 0); mix(state.missileTimer[i] ?? 0);
    mix(state.missileDelay[i] ?? 0); mix(state.missileXPos[i] ?? 0);
    mix(state.missileYPos[i] ?? 0);
  }
  for (let i = 0; i < MAX_IMPACT_EXPLOSIONS; i = add16(i, 1)) {
    mix(state.impactActive[i] ?? 0); mix(state.impactHarmful[i] ?? 0);
    mix(state.impactTimer[i] ?? 0); mix(state.impactX[i] ?? 0); mix(state.impactY[i] ?? 0);
  }
  for (let i = 0; i < DEFEAT_EXPLOSION_COUNT; i = add16(i, 1)) {
    mix(state.defeatExplosionTimer[i] ?? 0); mix(state.defeatExplosionX[i] ?? 0);
    mix(state.defeatExplosionY[i] ?? 0);
  }
  for (let i = 0; i < DEFEAT_DEBRIS; i = add16(i, 1)) {
    mix(state.debrisActive[i] ?? 0); mix(state.debrisXPos[i] ?? 0);
    mix(state.debrisYPos[i] ?? 0); mix(state.debrisXVel[i] ?? 0); mix(state.debrisYVel[i] ?? 0);
  }
  return h;
}

// ---------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------

const _floorScratch: CollisionResult = { dist: 0, angle: 0 };

function pushCue(state: Aiz1MinibossState, cue: number): void {
  state.cueBuffer[state.cueWrite & (CUE_RING_SIZE - 1)] = cue;
  state.cueWrite = add16(state.cueWrite, 1);
}

function facingSign(state: Aiz1MinibossState): number {
  return state.facingLeft !== 0 ? -1 : 1;
}

function integrate(state: Aiz1MinibossState): void {
  state.xPos = add32(state.xPos, speedToPositionDelta(state.xVel));
  state.yPos = add32(state.yPos, speedToPositionDelta(state.yVel));
}

function initSwing(state: Aiz1MinibossState): void {
  state.yVel = SWING_START_VELOCITY;
  state.swingDir = 0;
  state.swingInverted = 0;
}

// Constant vertical acceleration with alternating sign. On reaching the limit the direction
// flips and the velocity takes one step back within the same update (spec "Forma do voo").
function swingStep(state: Aiz1MinibossState): void {
  state.swingInverted = 0;
  if (state.swingDir === 0) {
    state.yVel = sub16(state.yVel, SWING_ACCELERATION);
    if (state.yVel <= neg16(SWING_LIMIT)) {
      state.swingDir = 1;
      state.yVel = add16(state.yVel, SWING_ACCELERATION);
      state.swingInverted = 1;
    }
  } else {
    state.yVel = add16(state.yVel, SWING_ACCELERATION);
    if (state.yVel >= SWING_LIMIT) {
      state.swingDir = 0;
      state.yVel = sub16(state.yVel, SWING_ACCELERATION);
      state.swingInverted = 1;
    }
  }
}

// Swing_UpAndDown_Count: only inversions count; with initial count N the first done signal
// is the (N+1)th inversion.
function swingCountStep(state: Aiz1MinibossState): boolean {
  swingStep(state);
  if (state.swingInverted === 0) return false;
  state.swingCount = sub8(state.swingCount, 1);
  return state.swingCount < 0;
}

function tickWait(state: Aiz1MinibossState): boolean {
  state.wait = sub16(state.wait, 1);
  return state.wait <= 0;
}

function setRoutine(state: Aiz1MinibossState, routine: number, wait: number): void {
  state.routine = routine;
  state.wait = wait;
}

function resetPlayerPools(state: Aiz1MinibossState): void {
  state.flameTimer.fill(0);
  state.flameTipActive = 0;
  state.launcherState.fill(0);
  state.missileState.fill(0);
}

// --- Explosion emitter (cutscene center and defeat) ------------------------------------------

function startExplosionEmitter(state: Aiz1MinibossState, centerX: number, centerY: number): void {
  state.explosionCenterX = centerX;
  state.explosionCenterY = centerY;
  state.defeatEmitted = 0;
  state.defeatEmitTimer = 1;
  state.defeatExplosionTimer.fill(0);
}

function stepExplosionEmitter(state: Aiz1MinibossState, core: CoreState): void {
  for (let i = 0; i < DEFEAT_EXPLOSION_COUNT; i = add16(i, 1)) {
    const t = state.defeatExplosionTimer[i] ?? 0;
    if (t > 0) state.defeatExplosionTimer[i] = sub16(t, 1);
  }
  if (state.defeatEmitted >= DEFEAT_EXPLOSION_COUNT || state.defeatEmitTimer === 0) return;
  state.defeatEmitTimer = sub16(state.defeatEmitTimer, 1);
  if (state.defeatEmitTimer !== 0) return;
  const index = state.defeatEmitted;
  const dx = sub16(nextCoreRandom(core) & 0x3f, DEFEAT_EXPLOSION_SPREAD);
  const dy = sub16(nextCoreRandom(core) & 0x3f, DEFEAT_EXPLOSION_SPREAD);
  state.defeatExplosionX[index] = add16(state.explosionCenterX, dx);
  state.defeatExplosionY[index] = add16(state.explosionCenterY, dy);
  state.defeatExplosionTimer[index] = DEFEAT_EXPLOSION_LIFETIME;
  pushCue(state, CUE_SFX_EXPLODE);
  state.defeatEmitted = add16(index, 1);
  state.defeatEmitTimer = state.defeatEmitted < DEFEAT_EXPLOSION_COUNT ? DEFEAT_EXPLOSION_INTERVAL : 0;
}

// --- Flame breath -----------------------------------------------------------------------------

function fireFlame(state: Aiz1MinibossState): void {
  state.flameDir = facingSign(state);
  for (let j = 0; j < FLAME_SEGMENTS; j = add16(j, 1)) {
    // Segment 0 is the nearest to the mouth and starts first; the rest follow 4 updates apart.
    // +1 because the creation update already consumes one unit of the counter.
    state.flameTimer[j] = add16(shiftLeft16(j, 2), add16(FLAME_ACTIVE_UPDATES, 1));
  }
  state.flameTipActive = 1;
  state.flameTipTimer = FLAME_ACTIVE_UPDATES;
  state.flameTipX = add16(positionToPixel(state.xPos), state.flameDir === -1 ? neg16(FLAME_TIP_START_DISTANCE) : FLAME_TIP_START_DISTANCE);
  state.flameTipY = positionToPixel(state.yPos);
  pushCue(state, CUE_SFX_FLAMETHROWER);
}

function stepFlame(state: Aiz1MinibossState): void {
  for (let j = 0; j < FLAME_SEGMENTS; j = add16(j, 1)) {
    const t = state.flameTimer[j] ?? 0;
    if (t > 0) state.flameTimer[j] = sub16(t, 1);
  }
  if (state.flameTipActive !== 0) {
    state.flameTipTimer = sub16(state.flameTipTimer, 1);
    if (state.flameTipTimer <= 0) {
      state.flameTipActive = 0;
    } else if (((sub16(FLAME_ACTIVE_UPDATES, state.flameTipTimer)) & (FLAME_TIP_FRAME_UPDATES - 1)) === 0) {
      // Frame change: the tip jumps forward; repeated frames keep the position.
      state.flameTipX = add16(state.flameTipX, state.flameDir === -1 ? neg16(FLAME_TIP_STEP) : FLAME_TIP_STEP);
    }
  }
}

function flameSegmentActive(state: Aiz1MinibossState, j: number): boolean {
  const t = state.flameTimer[j] ?? 0;
  return t > 0 && t <= FLAME_ACTIVE_UPDATES;
}

// --- Dorsal launchers and missiles -----------------------------------------------------------

function signalLaunchers(state: Aiz1MinibossState): void {
  for (let i = 0; i < LAUNCHER_COUNT; i = add16(i, 1)) {
    if ((state.launcherState[i] ?? 0) !== LAUNCHER_IDLE) continue;
    state.launcherState[i] = LAUNCHER_OPENING;
    state.launcherTimer[i] = add16(shiftLeft16(i, 4), 1); // 16 updates between adjacent launchers
  }
}

function launchMissile(state: Aiz1MinibossState, index: number, harmful: boolean): void {
  state.missileState[index] = MISSILE_RISING;
  state.missileHarmful[index] = harmful ? 1 : 0;
  state.missileTimer[index] = MISSILE_RISE_UPDATES;
  state.missileXPos[index] = state.xPos;
  state.missileYPos[index] = state.yPos;
  state.missileDelay[index] = shiftLeft16(index, 5); // 32 updates extra per adjacent launcher
  pushCue(state, CUE_SFX_PROJECTILE);
}

function stepLaunchers(state: Aiz1MinibossState): void {
  const harmful = state.mode === AIZ1_MINIBOSS_MODE_COMBAT;
  for (let i = 0; i < LAUNCHER_COUNT; i = add16(i, 1)) {
    if ((state.launcherState[i] ?? 0) !== LAUNCHER_OPENING) continue;
    const t = sub16(state.launcherTimer[i] ?? 0, 1);
    state.launcherTimer[i] = t;
    if (t === 0) {
      launchMissile(state, i, harmful);
      state.launcherState[i] = LAUNCHER_IDLE;
    }
  }
}

function spawnImpact(state: Aiz1MinibossState, x: number, y: number, harmful: boolean): void {
  // Seven staggered temporary explosions: the last-activated child has the longest delay.
  let slot = 0;
  for (let k = 0; k < IMPACT_EXPLOSIONS; k = add16(k, 1)) {
    while (slot < MAX_IMPACT_EXPLOSIONS && (state.impactActive[slot] ?? 0) !== 0) slot = add16(slot, 1);
    if (slot >= MAX_IMPACT_EXPLOSIONS) return; // pool full: keep the children created so far
    state.impactActive[slot] = 1;
    state.impactHarmful[slot] = harmful ? 1 : 0;
    state.impactTimer[slot] = add16(IMPACT_LIFETIME, shiftLeft16(sub16(IMPACT_EXPLOSIONS - 1, k), 2));
    state.impactX[slot] = add16(x, shiftLeft16(sub16(k, 3), 3)); // [dedução] spread of 8 px
    state.impactY[slot] = y;
    slot = add16(slot, 1);
  }
}

function impactIsLive(state: Aiz1MinibossState, i: number): boolean {
  const t = state.impactTimer[i] ?? 0;
  return t > 0 && t <= IMPACT_LIFETIME;
}

function stepImpacts(state: Aiz1MinibossState): void {
  for (let i = 0; i < MAX_IMPACT_EXPLOSIONS; i = add16(i, 1)) {
    if ((state.impactActive[i] ?? 0) === 0) continue;
    const t = sub16(state.impactTimer[i] ?? 0, 1);
    state.impactTimer[i] = t;
    if (t <= 0) state.impactActive[i] = 0;
  }
}

function missileColumn(state: Aiz1MinibossState, index: number): number {
  const group = (state.launcherSequence[index] ?? 0) & (MISSILE_COLUMN_GROUPS - 1);
  const raw = state.missileColumnX[sub16(shiftLeft16(group, 2), group) + index] ?? 0; // group*3 + index
  return state.facingLeft !== 0 ? raw : sub16(CAMERA_WIDTH - 1, raw);
}

function stepMissiles(
  state: Aiz1MinibossState,
  camX: number,
  camY: number,
  terrain: StageTerrainCollision | undefined,
  topSolidBit: number,
): void {
  for (let i = 0; i < LAUNCHER_COUNT; i = add16(i, 1)) {
    const ms = state.missileState[i] ?? MISSILE_OFF;
    if (ms === MISSILE_OFF) continue;
    if (state.defeated !== 0) {
      // A pending missile observes the boss defeat and leaves the object list.
      state.missileState[i] = MISSILE_OFF;
      continue;
    }
    const harmful = (state.missileHarmful[i] ?? 0) !== 0;
    if (ms === MISSILE_RISING) {
      state.missileYPos[i] = add32(state.missileYPos[i] ?? 0, speedToPositionDelta(neg16(MISSILE_SPEED)));
      const t = sub16(state.missileTimer[i] ?? 0, 1);
      state.missileTimer[i] = t;
      if (t === 0) {
        state.missileState[i] = MISSILE_PAUSED;
        state.missileTimer[i] = MISSILE_PAUSE_UPDATES;
      }
    } else if (ms === MISSILE_PAUSED) {
      const t = sub16(state.missileTimer[i] ?? 0, 1);
      state.missileTimer[i] = t;
      if (t === 0) {
        // Reappears above the camera, in the column chosen for this launcher.
        state.missileXPos[i] = pixelToPosition(add16(camX, missileColumn(state, i)));
        state.missileYPos[i] = pixelToPosition(sub16(camY, MISSILE_REENTRY_OFFSET_Y));
        state.missileState[i] = MISSILE_WAITING;
        state.missileTimer[i] = state.missileDelay[i] ?? 0;
        if (!harmful) pushCue(state, CUE_SFX_MISSILE_THROW);
        if (state.missileTimer[i] === 0) state.missileState[i] = MISSILE_FALLING;
      }
    } else if (ms === MISSILE_WAITING) {
      const t = sub16(state.missileTimer[i] ?? 0, 1);
      state.missileTimer[i] = t;
      if (t <= 0) state.missileState[i] = MISSILE_FALLING;
    } else {
      state.missileYPos[i] = add32(state.missileYPos[i] ?? 0, speedToPositionDelta(MISSILE_SPEED));
      const px = positionToPixel(state.missileXPos[i] ?? 0);
      const py = positionToPixel(state.missileYPos[i] ?? 0);
      let landed = false;
      if (terrain !== undefined) {
        terrain.findFloor(px, add16(py, MISSILE_FLOOR_RADIUS), topSolidBit, _floorScratch);
        if (_floorScratch.dist <= 0) {
          const surfaceY = add16(py, _floorScratch.dist);
          state.missileYPos[i] = pixelToPosition(surfaceY);
          spawnImpact(state, px, surfaceY, harmful);
          pushCue(state, CUE_SFX_MISSILE_EXPLODE);
          state.missileState[i] = MISSILE_OFF;
          state.launcherSequence[i] = add16(state.launcherSequence[i] ?? 0, 1) & (MISSILE_COLUMN_GROUPS - 1);
          landed = true;
        }
      }
      if (!landed && py > add16(camY, MISSILE_DESPAWN_BELOW_CAMERA)) {
        state.missileState[i] = MISSILE_OFF;
      }
    }
  }
}

// --- Player contact ---------------------------------------------------------------------------

function touchHazard(
  core: CoreState,
  slot: number,
  x: number,
  y: number,
  halfW: number,
  halfH: number,
  fireImmune: boolean,
  ringManager: RingManagerState | undefined,
): void {
  // The fire shield protects against objects that declare the reaction (escape, flame).
  if (fireImmune && (core.playerStatusSecondary(slot) & STATUS2_FIRE_SHIELD) !== 0) return;
  checkTouchHarmfulBox(x, y, halfW, halfH, core, slot, ringManager);
}

function hitBody(state: Aiz1MinibossState, core: CoreState, slot: number): void {
  state.hp = sub16(state.hp, 1);
  state.bodyActive = 0;
  // The attacker bounces: X, Y and ground velocities invert.
  core.setPlayerXVel(slot, neg16(core.playerXVel(slot)));
  core.setPlayerYVel(slot, neg16(core.playerYVel(slot)));
  core.setPlayerGroundVel(slot, neg16(core.playerGroundVel(slot)));
  if (core.playerCharacterId(slot) === CHARACTER_KNUCKLES && core.playerDoubleJumpFlag(slot) === 1) {
    core.setPlayerDoubleJumpFlag(slot, 2); // [dedução] gliding Knuckles starts falling
  }
  if (state.hp > 0) {
    state.hitTimer = HIT_REACTION_UPDATES;
    pushCue(state, CUE_SFX_BOSS_HIT);
    return;
  }
  beginDefeat(state, core);
}

function touchBody(
  state: Aiz1MinibossState,
  core: CoreState,
  slot: number,
  ringManager: RingManagerState | undefined,
): void {
  if ((core.playerObjectControl(slot) & 0xa0) !== 0 || core.playerRoutine(slot) >= 4) return;
  const insta = isPlayerInstaShieldActive(core, slot);
  const rawYRad = core.playerYRadius(slot);
  const pHalfW = insta ? 24 : 8;
  const pHalfH = insta ? 24 : sub16(rawYRad > 0 ? rawYRad : 19, 3);
  const bx = positionToPixel(state.xPos);
  const by = positionToPixel(state.yPos);
  const px = positionToPixel(core.playerXPos(slot));
  const py = positionToPixel(core.playerYPos(slot));
  if (Math.abs(sub16(px, bx)) > add16(pHalfW, BODY_HALF_W) || Math.abs(sub16(py, by)) > add16(pHalfH, BODY_HALF_H)) {
    return;
  }
  // Same Touch_Enemy rule as the badniks: the Insta-Shield hits the body inside the expanded box.
  if (isPlayerAttackingEnemy(core, slot, bx, by, insta)) {
    hitBody(state, core, slot);
    return;
  }
  const status2 = core.playerStatusSecondary(slot);
  if ((status2 & STATUS2_INVINCIBLE) === 0 && core.playerInvulnerabilityTimer(slot) === 0) {
    hurtCharacter(core, slot, bx, ringManager, false);
  }
}

function stepContacts(state: Aiz1MinibossState, core: CoreState, ringManager: RingManagerState | undefined): void {
  const bx = positionToPixel(state.xPos);
  const by = positionToPixel(state.yPos);
  for (let slot = 0; slot < 2; slot = add16(slot, 1)) {
    if (state.defeated === 0 && state.bodyActive !== 0) {
      touchBody(state, core, slot, ringManager);
    }
    if (state.mode !== AIZ1_MINIBOSS_MODE_COMBAT || state.defeated !== 0) continue;
    if (state.escapeActive !== 0) {
      touchHazard(core, slot, bx, add16(by, ESCAPE_OFFSET_Y), ESCAPE_HALF_W, ESCAPE_HALF_H, true, ringManager);
    }
    for (let j = 0; j < FLAME_SEGMENTS; j = add16(j, 1)) {
      if (!flameSegmentActive(state, j)) continue;
      const offset = state.flameOffsetX[j] ?? 0;
      const sx = add16(bx, state.flameDir === -1 ? neg16(offset) : offset);
      touchHazard(core, slot, sx, by, FLAME_HALF, FLAME_HALF, true, ringManager);
    }
    if (state.flameTipActive !== 0) {
      touchHazard(core, slot, state.flameTipX, state.flameTipY, FLAME_HALF, FLAME_HALF, true, ringManager);
    }
    for (let i = 0; i < LAUNCHER_COUNT; i = add16(i, 1)) {
      if ((state.missileHarmful[i] ?? 0) === 0) continue;
      const ms = state.missileState[i] ?? MISSILE_OFF;
      if (ms === MISSILE_OFF || ms === MISSILE_WAITING) continue;
      touchHazard(
        core, slot,
        positionToPixel(state.missileXPos[i] ?? 0), positionToPixel(state.missileYPos[i] ?? 0),
        MISSILE_HALF, MISSILE_HALF, false, ringManager,
      );
    }
    for (let i = 0; i < MAX_IMPACT_EXPLOSIONS; i = add16(i, 1)) {
      if ((state.impactActive[i] ?? 0) === 0 || (state.impactHarmful[i] ?? 0) === 0 || !impactIsLive(state, i)) continue;
      touchHazard(core, slot, state.impactX[i] ?? 0, state.impactY[i] ?? 0, IMPACT_HALF, IMPACT_HALF, false, ringManager);
    }
  }
}

// --- Defeat -----------------------------------------------------------------------------------

function beginDefeat(state: Aiz1MinibossState, core: CoreState): void {
  state.hp = 0;
  state.defeated = 1;
  state.bodyActive = 0;
  state.escapeActive = 0;
  state.xVel = 0;
  state.yVel = 0;
  state.hitTimer = 0;
  state.hudTimerStopped = 1;
  addToScore(core, DEFEAT_SCORE_TENS);
  resetPlayerPools(state);
  startExplosionEmitter(state, positionToPixel(state.xPos), positionToPixel(state.yPos));
  setRoutine(state, R_DEFEAT_WAIT, DEFEAT_WAIT);
}

function spawnDebris(state: Aiz1MinibossState): void {
  for (let i = 0; i < DEFEAT_DEBRIS; i = add16(i, 1)) {
    state.debrisActive[i] = 1;
    state.debrisXPos[i] = state.xPos;
    state.debrisYPos[i] = state.yPos;
    state.debrisXVel[i] = DEBRIS_X_VEL[i] ?? 0;
    state.debrisYVel[i] = DEBRIS_Y_VEL[i] ?? 0;
  }
}

function stepDebris(state: Aiz1MinibossState, camY: number): void {
  for (let i = 0; i < DEFEAT_DEBRIS; i = add16(i, 1)) {
    if ((state.debrisActive[i] ?? 0) === 0) continue;
    state.debrisXPos[i] = add32(state.debrisXPos[i] ?? 0, speedToPositionDelta(state.debrisXVel[i] ?? 0));
    state.debrisYPos[i] = add32(state.debrisYPos[i] ?? 0, speedToPositionDelta(state.debrisYVel[i] ?? 0));
    state.debrisYVel[i] = add16(state.debrisYVel[i] ?? 0, DEBRIS_GRAVITY);
    if (positionToPixel(state.debrisYPos[i] ?? 0) > add16(camY, add16(CAMERA_HEIGHT, 32))) {
      state.debrisActive[i] = 0;
    }
  }
}

function stepDefeat(state: Aiz1MinibossState, core: CoreState): void {
  if (state.routine === R_DEFEAT_WAIT) {
    if (tickWait(state)) {
      // The body becomes the end-of-act controller and drops four debris pieces.
      state.defeatControllerActive = 1;
      pushCue(state, CUE_FADE_OUT);
      state.musicRestoreRequests = add16(state.musicRestoreRequests, 1);
      spawnDebris(state);
      setRoutine(state, R_DEFEAT_RELEASE, DEFEAT_RELEASE_WAIT);
    }
  } else if (state.routine === R_DEFEAT_RELEASE) {
    if (tickWait(state)) {
      state.bossFlag = 0;
      state.forestResourcesRestored = 1;
      state.signpostCreated = 1;
      state.signpostTimer = 0;
      pushCue(state, CUE_SFX_SIGNPOST);
      setRoutine(state, R_DEFEAT_SIGNPOST, 0);
    }
  } else if (state.routine === R_DEFEAT_SIGNPOST) {
    state.signpostTimer = add16(state.signpostTimer, 1);
    // The sign settles; once a player stands on the ground the results card starts.
    if (state.signpostTimer >= SIGNPOST_SETTLE_UPDATES && (core.playerStatus(0) & STATUS_IN_AIR) === 0) {
      state.resultsRequested = 1;
      pushCue(state, CUE_MUS_GOT_THROUGH_ACT);
      state.routine = R_DEFEAT_DONE;
      state.mode = AIZ1_MINIBOSS_MODE_DONE;
    }
  }
}

// --- Cutscene --------------------------------------------------------------------------------

/**
 * Arms the first (cutscene) encounter when the object loader instantiates it. Stores the
 * camera right limit to restore at the end and reserves 96 hit points that are never spent.
 */
export function armAiz1MinibossCutscene(state: Aiz1MinibossState, core: CoreState, x: number, y: number): void {
  state.mode = AIZ1_MINIBOSS_MODE_CUTSCENE;
  state.routine = R_CUTSCENE_ARMED;
  state.cutsceneDone = 0;
  state.savedCameraMaxX = core.cameraMaxXPos;
  state.xPos = pixelToPosition(x);
  state.yPos = pixelToPosition(y);
  state.xVel = 0;
  state.yVel = 0;
  state.hp = CUTSCENE_RESERVE_HP;
  state.bodyActive = 0;
  state.facingLeft = 1;
  state.artRequests = add16(state.artRequests, 1);
}

function stepCutscene(state: Aiz1MinibossState, core: CoreState, camX: number, camY: number): void {
  switch (state.routine) {
    case R_CUTSCENE_ARMED:
      if (camX >= CUTSCENE_TRIGGER_CAMERA_X) {
        state.lockCameraX = CUTSCENE_TRIGGER_CAMERA_X;
        core.cameraMinXPos = CUTSCENE_TRIGGER_CAMERA_X;
        core.cameraMaxXPos = CUTSCENE_TRIGGER_CAMERA_X;
        state.bossFlag = 1;
        state.paletteRestoreRequests = add16(state.paletteRestoreRequests, 1);
        pushCue(state, CUE_FADE_OUT);
        state.formationShips = CUTSCENE_FORMATION_SHIPS;
        setRoutine(state, R_CUTSCENE_ENTER, CUTSCENE_ENTER_WAIT);
      }
      break;
    case R_CUTSCENE_ENTER:
      if (tickWait(state)) {
        pushCue(state, CUE_MUS_MINIBOSS);
        state.currentMusic = CUE_MUS_MINIBOSS;
        state.accessoriesActive = 1;
        state.yVel = DESCENT_SPEED;
        setRoutine(state, R_CUTSCENE_DESCEND, DESCENT_UPDATES);
      }
      break;
    case R_CUTSCENE_DESCEND:
      integrate(state);
      if (tickWait(state)) {
        state.yVel = 0;
        initSwing(state);
        signalLaunchers(state);
        setRoutine(state, R_CUTSCENE_SWING, CUTSCENE_SWING_UPDATES);
      }
      break;
    case R_CUTSCENE_SWING:
      swingStep(state);
      integrate(state);
      if (tickWait(state)) {
        state.xVel = 0;
        state.yVel = 0;
        // Explosions start at the center of the screen.
        startExplosionEmitter(state, add16(camX, CAMERA_WIDTH >> 1), add16(camY, CAMERA_HEIGHT >> 1));
        setRoutine(state, R_CUTSCENE_EXPLODE, CUTSCENE_EXPLOSION_WAIT);
      }
      break;
    case R_CUTSCENE_EXPLODE:
      if (tickWait(state)) {
        state.paletteRestoreRequests = add16(state.paletteRestoreRequests, 1);
        pushCue(state, CUE_FADE_OUT);
        state.currentMusic = 0;
        state.xVel = CUTSCENE_ESCAPE_SPEED;
        state.eventsFg5 = 1;
        setRoutine(state, R_CUTSCENE_ESCAPE, CUTSCENE_ESCAPE_UPDATES);
      }
      break;
    case R_CUTSCENE_ESCAPE:
      integrate(state);
      if (tickWait(state)) {
        state.xVel = 0;
        state.bossFlag = 0;
        state.musicRestoreRequests = add16(state.musicRestoreRequests, 1);
        state.accessoriesActive = 0;
        core.cameraMaxXPos = state.savedCameraMaxX;
        state.cutsceneDone = 1;
        state.routine = R_CUTSCENE_DONE;
        state.mode = AIZ1_MINIBOSS_MODE_DONE;
      }
      break;
    default:
      break;
  }
}

// --- Combat ----------------------------------------------------------------------------------

function spawnCombatBoss(state: Aiz1MinibossState, core: CoreState, knuckles: boolean): void {
  state.mode = AIZ1_MINIBOSS_MODE_COMBAT;
  state.combatSpawned = 1;
  state.route = knuckles ? MINIBOSS_ROUTE_KNUCKLES : MINIBOSS_ROUTE_SONIC_TAILS;
  state.xPos = pixelToPosition(knuckles ? COMBAT_SPAWN_X_KNUCKLES : COMBAT_SPAWN_X);
  state.yPos = pixelToPosition(knuckles ? COMBAT_SPAWN_Y_KNUCKLES : COMBAT_SPAWN_Y);
  state.xVel = 0;
  state.yVel = 0;
  state.hp = COMBAT_HP;
  state.hitTimer = 0;
  state.bodyActive = 0;
  state.defeated = 0;
  state.facingLeft = 1;
  state.crossingSign = -1;
  state.bossFlag = 1;
  state.lockCameraX = knuckles ? COMBAT_LOCK_CAMERA_X_KNUCKLES : COMBAT_LOCK_CAMERA_X;
  // The creation event fixes the left camera limit at the creation threshold.
  core.cameraMinXPos = knuckles ? COMBAT_SPAWN_CAMERA_X_KNUCKLES : COMBAT_SPAWN_CAMERA_X;
  state.artRequests = add16(state.artRequests, 1);
  state.paletteRestoreRequests = add16(state.paletteRestoreRequests, 1);
  state.routine = R_COMBAT_ARMED;
  state.wait = 0;
}

function stepCombat(state: Aiz1MinibossState, core: CoreState, camX: number): void {
  switch (state.routine) {
    case R_COMBAT_ARMED:
      if (camX >= state.lockCameraX) {
        core.cameraMinXPos = state.lockCameraX;
        core.cameraMaxXPos = state.lockCameraX;
        pushCue(state, CUE_FADE_OUT);
        setRoutine(state, R_COMBAT_ENTER, COMBAT_ENTER_WAIT);
      }
      break;
    case R_COMBAT_ENTER:
      if (tickWait(state)) {
        pushCue(state, CUE_MUS_MINIBOSS);
        state.currentMusic = CUE_MUS_MINIBOSS;
        state.accessoriesActive = 1;
        state.escapeActive = 1;
        state.bodyActive = 1; // the body already takes part in contacts while descending
        state.yVel = DESCENT_SPEED;
        setRoutine(state, R_COMBAT_DESCEND, DESCENT_UPDATES);
      }
      break;
    case R_COMBAT_DESCEND:
      integrate(state);
      if (tickWait(state)) {
        state.yVel = 0;
        initSwing(state);
        setRoutine(state, R_COMBAT_PREPARE_FIRST, PREPARE_FIRST_WAIT);
      }
      break;
    case R_COMBAT_PREPARE_FIRST:
      swingStep(state);
      integrate(state);
      if (tickWait(state)) {
        if (state.route === MINIBOSS_ROUTE_KNUCKLES) {
          state.dorsalEnabled = 1;
          signalLaunchers(state);
        }
        setRoutine(state, R_COMBAT_PREPARE_SECOND, PREPARE_SECOND_WAIT);
      }
      break;
    case R_COMBAT_PREPARE_SECOND:
      swingStep(state);
      integrate(state);
      if (tickWait(state)) {
        fireFlame(state);
        state.swingCount = RECOIL_SWING_COUNT;
        state.routine = R_COMBAT_RECOIL;
      }
      break;
    case R_COMBAT_RECOIL: {
      // Leaves only on an inversion with the counter already negative and Y velocity negative;
      // on that update the velocity is replaced and the position is not integrated.
      const done = swingCountStep(state);
      if (done && state.yVel < 0) {
        state.yVel = neg16(VERTICAL_TRAVEL_SPEED);
        setRoutine(state, R_COMBAT_RISE, VERTICAL_TRAVEL_UPDATES);
      } else {
        integrate(state);
      }
      break;
    }
    case R_COMBAT_RISE:
      integrate(state);
      if (tickWait(state)) {
        state.xVel = 0;
        state.yVel = 0;
        setRoutine(state, R_COMBAT_PAUSE_BEFORE, CROSSING_PAUSE);
      }
      break;
    case R_COMBAT_PAUSE_BEFORE:
      if (tickWait(state)) {
        state.xVel = state.crossingSign < 0 ? neg16(CROSSING_SPEED) : CROSSING_SPEED;
        initSwing(state);
        state.swingCount = CROSSING_SWING_COUNT;
        state.routine = R_COMBAT_CROSS_FIRST;
      }
      break;
    case R_COMBAT_CROSS_FIRST:
      if (swingCountStep(state)) {
        // Turns the drawing around; the horizontal velocity keeps its direction.
        state.facingLeft = state.facingLeft !== 0 ? 0 : 1;
        state.swingCount = CROSSING_SWING_COUNT;
        state.routine = R_COMBAT_CROSS_SECOND;
      }
      integrate(state);
      break;
    case R_COMBAT_CROSS_SECOND:
      if (swingCountStep(state)) {
        state.xVel = 0;
        state.yVel = 0;
        state.crossingSign = neg16(state.crossingSign); // next crossing goes the other way
        setRoutine(state, R_COMBAT_PAUSE_AFTER, CROSSING_PAUSE);
      } else {
        integrate(state);
      }
      break;
    case R_COMBAT_PAUSE_AFTER:
      if (tickWait(state)) {
        state.yVel = VERTICAL_TRAVEL_SPEED;
        setRoutine(state, R_COMBAT_FALL, VERTICAL_TRAVEL_UPDATES);
      }
      break;
    case R_COMBAT_FALL:
      integrate(state);
      if (tickWait(state)) {
        state.yVel = 0;
        initSwing(state);
        setRoutine(state, R_COMBAT_PREPARE_FIRST, PREPARE_FIRST_WAIT);
      }
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------------------------------------
// Frame step
// ---------------------------------------------------------------------------------------------

/**
 * Advances the miniboss one update: arena creation event, state machine, weapons, then the
 * contact and damage response. `terrain` is only used by the dorsal missiles.
 */
export function stepAiz1Miniboss(
  state: Aiz1MinibossState,
  core: CoreState,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  // Camera coordinates are whole pixels in the core state.
  const camX = core.cameraXPos;
  const camY = core.cameraYPos;

  // Arena event (resize event of the burnt forest): creates the combat ship on the way in.
  if (state.mode === AIZ1_MINIBOSS_MODE_IDLE && state.combatSpawned === 0 && core.currentAct === 1 && core.apparentAct === 0) {
    const knuckles = core.playerCharacterId(0) === CHARACTER_KNUCKLES;
    if (camX >= (knuckles ? COMBAT_SPAWN_CAMERA_X_KNUCKLES : COMBAT_SPAWN_CAMERA_X)) {
      spawnCombatBoss(state, core, knuckles);
    }
    return;
  }

  if (state.mode === AIZ1_MINIBOSS_MODE_IDLE) return;

  if (state.mode === AIZ1_MINIBOSS_MODE_CUTSCENE) {
    stepCutscene(state, core, camX, camY);
  } else if (state.mode === AIZ1_MINIBOSS_MODE_COMBAT) {
    if (state.defeated === 0) stepCombat(state, core, camX);
  }
  if (state.defeated !== 0) stepDefeat(state, core);

  stepLaunchers(state);
  stepFlame(state);
  stepMissiles(state, camX, camY, terrain, core.playerTopSolidBit(0));
  stepImpacts(state);
  stepExplosionEmitter(state, core);
  stepDebris(state, camY);

  // Damage response: the reaction timer re-enables the body after 32 updates.
  if (state.hitTimer > 0) {
    state.hitTimer = sub16(state.hitTimer, 1);
    if (state.hitTimer === 0 && state.defeated === 0) state.bodyActive = 1;
  }

  if (state.mode === AIZ1_MINIBOSS_MODE_COMBAT) {
    stepContacts(state, core, ringManager);
  }
}
