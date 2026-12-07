// Angel Island Act 2 end boss "Flame Boss" (object $92): arena lock, eight-hit body with the
// palette flash, the appear/attack/vanish/fly cycle over four landing spots, the two flamethrower
// launchers with nozzles and fireballs, the defeat, the post-results run, the Knuckles cutscene
// with the floor button (Sonic and Tails), the Knuckles jump-and-fall route and the signal that
// loads Hydrocity Act 1. Clean-room specification: docs/specs/objects/aiz2-boss.md, sections 2-5.
// Strict 32-bit fixed point (ADR-0019 rule 4) and zero per-frame allocations (ADR-0016).
//
// Timing convention (spec "Convenções"): a counter loaded with N wins on update N+1.
// Children run before their parents, so anything created in an update moves from the next one.

import type { CollisionResult } from '../collision/index.ts';
import {
  add16,
  add32,
  neg16,
  pixelToPosition,
  positionToPixel,
  speedToPositionDelta,
  sub16,
  sub32,
} from '../fixed/index.ts';
import { hurtCharacter } from '../player/water-and-damage.ts';
import {
  AIZ2_LAUNCHER_COUNT,
  AIZ2_MAX_FIREBALLS,
  AIZ2_MAX_NOZZLES,
  AIZ2_MAX_TRAILS,
  AIZ2_BOSS_DEBRIS_COUNT,
  pushAiz2BossCue,
  type Aiz2BossState,
} from '../state/aiz2-boss-state.ts';
import {
  AIZ2_BLINK_HIDDEN_FRAME,
  AIZ2_BLINK_STEPS,
  AIZ2_ENTRY_ANIM_STEPS,
  type Aiz2BossTables,
} from '../state/aiz2-boss-tables.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CTRL_BUTTON_C,
  CTRL_RIGHT,
  CTRL_UP,
  CUE_FADE_OUT,
  CUE_MUS_FINAL_BOSS,
  CUE_MUS_KNUCKLES,
  CUE_SFX_BOSS_HIT,
  CUE_SFX_PROJECTILE,
  CUE_SFX_SPLASH,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS_IN_AIR,
} from '../state/types.ts';
import { checkTouchHarmfulBox, isPlayerAttackingEnemy, isPlayerInstaShieldActive } from './combat-touch.ts';
import { nextCoreRandom } from './core-random.ts';
import type { RingManagerState } from './rings.ts';
import { resolveSolidBox } from './solid-support.ts';
import type { StageObjectEntry, StageTerrainCollision } from './stage-types.ts';

// ---------------------------------------------------------------------------------------------
// Constants (docs/specs/objects/aiz2-boss.md)
// ---------------------------------------------------------------------------------------------

export const AIZ2_ROUTE_SONIC_TAILS = 0;
export const AIZ2_ROUTE_KNUCKLES = 1;

// Route constants copied at creation (sonic3k.asm:138056-138059@73de97c).
export const BOSS_LOCK_X = 0x4880;
export const BOSS_BASE_X = 0x48e0;
export const BOSS_BASE_Y = 0x15a;
export const BOSS_LOCK_X_KNUCKLES = 0x4100;
export const BOSS_BASE_X_KNUCKLES = 0x4160;
export const BOSS_BASE_Y_KNUCKLES = 0x5da;

export const BOSS_HP = 8;
export const BOSS_ARENA_WAIT = 120; // 2*60: wins on update 121
export const BOSS_FLASH_UPDATES = 0x20;
export const BOSS_SWING_START = 0x00c0; // 192/256
export const BOSS_SWING_LIMIT = 0x00c0;
export const BOSS_SWING_ACCELERATION = 0x0010; // 16/256
export const BOSS_SWING_WAIT = 31; // 32 updates
export const BOSS_FIRST_ARM_WAIT = 47; // 48 updates, then signal 1
export const BOSS_FIRST_ARM_SECOND_WAIT = 143; // 144 updates
export const BOSS_ARM_WAIT = 191; // 192 updates (Sonic and Tails)
export const BOSS_ARM_WAIT_KNUCKLES = 255; // 256 updates
export const BOSS_PAUSE_WAIT = 63; // 64 updates
export const BOSS_FLIGHT_WAIT = 127; // 128 updates
export const BOSS_CAMERA_OPEN_STEP = 2;
export const BOSS_TOP_CHILD_OFFSET_Y = 48;
export const BOSS_FIRST_PASS_INDEX = 4;
/** Screen width used by the arming guard (one arena screen to the right of the lock X). */
export const ARENA_SCREEN_WIDTH = 320;
const POSITION_INDEX_MASK = 0x0c;
const LANDING_DX = [0x58, 0xa0, 0x160, 0x1a8] as const;
const LANDING_DY = [0x76, 0x46, 0x46, 0x76] as const;

// Flamethrowers (sonic3k.asm:138427-138681@73de97c)
export const LAUNCHER_OFFSET_X = 20;
export const LAUNCHER_OFFSET_Y = -4;
export const LAUNCHER_SECOND_WAIT = 0x4f; // wins on update 80
export const LAUNCHER_RISE_WAIT = 3; // one rise step every 4 updates
export const LAUNCHER_RISE_STEPS = 2;
export const LAUNCHER_BURST_GAP = 47; // Knuckles: second burst 48 updates later
export const LAUNCHER_COOLDOWN = 95; // 96 updates before accepting a new signal
export const LAUNCHER_IDLE = 0;
export const LAUNCHER_PREWAIT = 1;
export const LAUNCHER_RISE = 2;
export const LAUNCHER_GAP = 3;
export const LAUNCHER_COOLDOWN_PHASE = 4;
const NOZZLE_EXIT_DX = [3, 0, 0, -3] as const;
const NOZZLE_EXIT_DY = [5, 7, 7, 5] as const;
export const NOZZLE_UPDATES = 20;
export const FIREBALL_LIFE = 0x9f; // gone on update 160
export const FIREBALL_Y_RADIUS = 12;
const FIREBALL_DX = [20, 0, 0, -20] as const;
const FIREBALL_DY = [20, 24, 24, 20] as const;
const FIREBALL_X_VEL = [0x0300, 0, 0, -0x0300] as const;
const FIREBALL_Y_VEL = [0x0300, 0x0400, 0x0400, 0x0300] as const;
export const FIREBALL_TRAIL_WAIT = 3; // one flame sprite every 4 updates
/** [dedução] Duração do sprite de rastro (só visual, sem colisão). */
export const TRAIL_LIFETIME = 16;
/** [dedução] Distância máxima para a bola rastejante acompanhar um piso que desce. */
const FIREBALL_CRAWL_SNAP = 16;

// Defeat (sonic3k.asm:139134-139151@73de97c). [dedução] X sign alternates left, right.
const DEBRIS_DX = [-16, 16, -16, 16, -12, 12] as const;
const DEBRIS_DY = [-16, -16, 8, 8, 24, 24] as const;
/** [dedução] Gravidade comum de objeto para os detritos. */
export const DEBRIS_GRAVITY = 0x38;
const CAMERA_HEIGHT = 224;

// After the results (sonic3k.asm:138323-138424@73de97c)
export const END_CAMERA_MAX_X_OFFSET = 0x158; // X base + 344
export const END_RUN_X_OFFSET = 0x1f8; // X base + 504
export const END_FALL_Y_OFFSET = 0x1e6; // Y base + 486
export const END_CAMERA_MAX_X_ACCELERATION = 0x4000; // 0.25 px per update squared (16.16)
export const END_CAMERA_MAX_Y_TARGET = 0x1000;
export const END_CAMERA_MAX_Y_ACCELERATION = 0x8000; // 0.5 px per update squared (16.16)
export const TAILS_ASSIST_TIMER = 5;
export const KNUCKLES_FALL_FRAME = 0xcb;
export const KNUCKLES_FALL_OBJECT_CONTROL = 0x83;
/** Convenção deste motor para suspender o movimento do jogador (modes.ts, bit 0x40). */
const ENGINE_SUSPEND_MOVEMENT = 0x40;
export const PLAYER_GRAVITY = 0x38;

// Knuckles cutscene, subtype 4 (sonic3k.asm:128849-128962@73de97c)
export const KNUX_START_X = 0x4b8e;
export const KNUX_START_Y = 0x17d;
export const KNUX_WAIT = 119;
export const KNUX_WALK_STEP = 2;
export const KNUX_WALK_LIMIT = 0x4b3c;
export const KNUX_STAND_FRAME = 0x1c;
export const KNUX_STAND_WAIT = 0x5f;
export const KNUX_JUMP_X_VEL = -0x0100;
export const KNUX_JUMP_Y_VEL = -0x0400;
export const KNUX_Y_RADIUS = 19;
export const KNUX_NONE = 0;
export const KNUX_WAITING = 1;
export const KNUX_WALKING = 2;
export const KNUX_STANDING = 3;
export const KNUX_JUMPING = 4;
export const KNUX_LANDED = 5;
export const KNUX_ANIM_STAND = 0;
export const KNUX_ANIM_RUN = 1;
export const KNUX_ANIM_SPIN = 2;
export const BLOCK_X = 0x4b08;
export const BLOCK_Y = 0x178;
/** Largura 19 do original = meia largura 8 + 11; este motor soma o raio do jogador. */
export const BLOCK_HALF_WIDTH = 8;
/** [dedução] O auxiliar de sólido deste motor usa uma altura; vale a menor das duas (32 e 64). */
export const BLOCK_HALF_HEIGHT = 32;

// Floor button, object $83 subtype 0 (sonic3k.asm:133973-134026@73de97c)
export const BUTTON_X = 0x4b18;
export const BUTTON_Y = 0x189;
export const BUTTON_DROP = 4;
export const BUTTON_WINDOW = 24;
export const BUTTON_ABSENT = 0;
export const BUTTON_IDLE = 1;
export const BUTTON_PRESSED = 2;

// Hydrocity Act 1 (sonic3k.asm:138397-138401@73de97c)
export const HCZ1_ZONE = 1;
export const HCZ1_ACT = 0;

// Routines
export const R_BOSS_IDLE = 0;
export const R_BOSS_WAIT_CAMERA = 1;
export const R_BOSS_ARENA_WAIT = 2;
export const R_BOSS_APPEAR = 3;
export const R_BOSS_ENTRY = 4;
export const R_BOSS_SWING = 5;
export const R_BOSS_ARM_FIRST = 6;
export const R_BOSS_ARM_HOLD = 7;
export const R_BOSS_PAUSE = 8;
export const R_BOSS_VANISH = 9;
export const R_BOSS_FLY = 10;
export const R_BOSS_DEFEATED = 11;
export const R_BOSS_END_RUN = 12;
export const R_BOSS_END_CUTSCENE = 13;
export const R_BOSS_END_JUMP = 14;
export const R_BOSS_END_FALL = 15;
export const R_BOSS_DONE = 16;

// ---------------------------------------------------------------------------------------------
// Observation helpers
// ---------------------------------------------------------------------------------------------

export function aiz2BossPixelX(state: Aiz2BossState): number {
  return positionToPixel(state.xPos);
}

export function aiz2BossPixelY(state: Aiz2BossState): number {
  return positionToPixel(state.yPos);
}

/** World position of a landing index (0, 4, 8 or 12) for the armed route. */
export function aiz2LandingX(state: Aiz2BossState, index: number): number {
  return add16(state.baseX, LANDING_DX[(index & POSITION_INDEX_MASK) >> 2] ?? 0);
}

export function aiz2LandingY(state: Aiz2BossState, index: number): number {
  return add16(state.baseY, LANDING_DY[(index & POSITION_INDEX_MASK) >> 2] ?? 0);
}

/** [dedução] Conjunto claro nos valores ímpares do contador (o primeiro quadro do flash é claro). */
export function isAiz2BossFlashLight(state: Aiz2BossState): boolean {
  return state.flashTimer !== 0 && (state.flashTimer & 1) === 1;
}

/** The eight hits ran out and the defeat sequence started. */
export function isAiz2BossDefeated(state: Aiz2BossState): boolean {
  return state.defeated !== 0;
}

// ---------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------

const _floorScratch: CollisionResult = { dist: 0, angle: 0 };

// Pre-allocated entry for the shared solid helper; its standing flag is mirrored in the state.
const _blockEntry: StageObjectEntry = {
  rockPushContacts: 0,
  id: 0,
  subtype: 0,
  spawnX: BLOCK_X,
  spawnY: BLOCK_Y,
  hflip: false,
  vflip: false,
  x: BLOCK_X,
  y: BLOCK_Y,
  active: true,
  broken: false,
  activated: false,
  animTimer: 0,
  explosionTimer: 0,
  dir: 0,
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
  childStart: 0,
  childCount: 0,
  retractOffset: 0,
  retractWait: 0,
};

function tickWait(state: Aiz2BossState): boolean {
  state.wait = sub16(state.wait, 1);
  return state.wait < 0;
}

function integrate(state: Aiz2BossState): void {
  state.xPos = add32(state.xPos, speedToPositionDelta(state.xVel));
  state.yPos = add32(state.yPos, speedToPositionDelta(state.yVel));
}

function initSwing(state: Aiz2BossState): void {
  state.yVel = BOSS_SWING_START;
  state.swingDir = 0;
}

// Same swing as the Fire Breath: constant acceleration with alternating sign; at the limit the
// direction flips and the velocity takes one step back in the same update.
function swingStep(state: Aiz2BossState): void {
  if (state.swingDir === 0) {
    state.yVel = sub16(state.yVel, BOSS_SWING_ACCELERATION);
    if (state.yVel <= neg16(BOSS_SWING_LIMIT)) {
      state.swingDir = 1;
      state.yVel = add16(state.yVel, BOSS_SWING_ACCELERATION);
    }
  } else {
    state.yVel = add16(state.yVel, BOSS_SWING_ACCELERATION);
    if (state.yVel >= BOSS_SWING_LIMIT) {
      state.swingDir = 0;
      state.yVel = sub16(state.yVel, BOSS_SWING_ACCELERATION);
    }
  }
}

function swingAndMove(state: Aiz2BossState): void {
  swingStep(state);
  integrate(state);
}

function isMeleeRoutine(routine: number): boolean {
  return routine >= R_BOSS_ENTRY && routine <= R_BOSS_PAUSE;
}

function restoreColors(state: Aiz2BossState): void {
  state.flashTimer = 0;
  state.flashing = 0;
}

function requestSplash(state: Aiz2BossState): void {
  pushAiz2BossCue(state, CUE_SFX_SPLASH);
  state.splashRequests = add16(state.splashRequests, 1);
  state.splashX = aiz2BossPixelX(state);
  state.splashY = aiz2BossPixelY(state);
}

function startBlink(state: Aiz2BossState, tables: Aiz2BossTables): void {
  state.animStep = 0;
  state.animTimer = 0;
  state.mappingFrame = tables.blinkFrame[0] ?? 0;
  state.hidden = state.mappingFrame === AIZ2_BLINK_HIDDEN_FRAME ? 1 : 0;
}

/** Thirteen one-update steps; $2B sets the hidden mark and 0 clears it. True when finished. */
function stepBlink(state: Aiz2BossState, tables: Aiz2BossTables): boolean {
  state.animTimer = sub16(state.animTimer, 1);
  if (state.animTimer >= 0) return false;
  const step = add16(state.animStep, 1);
  if (step >= AIZ2_BLINK_STEPS) return true;
  state.animStep = step;
  state.animTimer = 0;
  state.mappingFrame = tables.blinkFrame[step] ?? 0;
  state.hidden = state.mappingFrame === AIZ2_BLINK_HIDDEN_FRAME ? 1 : 0;
  return false;
}

function startEntryAnimation(state: Aiz2BossState, tables: Aiz2BossTables): void {
  state.animStep = 0;
  state.mappingFrame = tables.entryAnimFrame[0] ?? 0;
  state.animTimer = tables.entryAnimDelay[0] ?? 0;
}

/** Five steps with their own delay; the last frame stays when it ends. True when finished. */
function stepEntryAnimation(state: Aiz2BossState, tables: Aiz2BossTables): boolean {
  state.animTimer = sub16(state.animTimer, 1);
  if (state.animTimer >= 0) return false;
  const step = add16(state.animStep, 1);
  if (step >= AIZ2_ENTRY_ANIM_STEPS) return true;
  state.animStep = step;
  state.mappingFrame = tables.entryAnimFrame[step] ?? 0;
  state.animTimer = tables.entryAnimDelay[step] ?? 0;
  return false;
}

function beginAppear(state: Aiz2BossState, tables: Aiz2BossTables): void {
  requestSplash(state);
  state.collisionActive = 0;
  restoreColors(state);
  // Facing right on the left half of the arena (index below 8).
  state.facingLeft = state.positionIndex >= 8 ? 1 : 0;
  state.highPriority = 1;
  startBlink(state, tables);
  state.bossRoutine = R_BOSS_APPEAR;
}

function beginVanish(state: Aiz2BossState, tables: Aiz2BossTables): void {
  requestSplash(state);
  state.collisionActive = 0;
  restoreColors(state);
  startBlink(state, tables);
  state.bossRoutine = R_BOSS_VANISH;
}

function beginFlight(state: Aiz2BossState, core: CoreState): void {
  // [dedução] One RNG draw; a repeated index moves to the next one.
  let index = nextCoreRandom(core) & POSITION_INDEX_MASK;
  if (index === state.positionIndex) index = add16(index, 4) & POSITION_INDEX_MASK;
  state.positionIndex = index;
  const dx = sub16(aiz2LandingX(state, index), aiz2BossPixelX(state));
  const dy = sub16(aiz2LandingY(state, index), aiz2BossPixelY(state));
  // 8.8 velocity of twice the pixel distance covers it in 128 updates.
  state.xVel = add16(dx, dx);
  state.yVel = add16(dy, dy);
  if (dx < 0) state.facingLeft = 1;
  else if (dx > 0) state.facingLeft = 0;
  state.wait = BOSS_FLIGHT_WAIT;
  if (state.cameraOpened === 0) state.cameraOpened = 1;
  state.bossRoutine = R_BOSS_FLY;
}

function openCamera(state: Aiz2BossState, core: CoreState): void {
  if (core.cameraMinXPos < state.baseX) {
    const next = add16(core.cameraMinXPos, BOSS_CAMERA_OPEN_STEP);
    core.cameraMinXPos = next > state.baseX ? state.baseX : next;
  }
  core.cameraMaxXPos = add16(core.cameraMaxXPos, BOSS_CAMERA_OPEN_STEP);
}

// --- Damage and defeat ------------------------------------------------------------------------

function spawnDebris(state: Aiz2BossState, tables: Aiz2BossTables): void {
  const x = aiz2BossPixelX(state);
  const y = aiz2BossPixelY(state);
  for (let i = 0; i < AIZ2_BOSS_DEBRIS_COUNT; i = add16(i, 1)) {
    state.debrisActive[i] = 1;
    state.debrisFrame[i] = tables.debrisFrame[i] ?? 0;
    state.debrisXPos[i] = pixelToPosition(add16(x, DEBRIS_DX[i] ?? 0));
    state.debrisYPos[i] = pixelToPosition(add16(y, DEBRIS_DY[i] ?? 0));
    state.debrisXVel[i] = tables.debrisXVel[i] ?? 0;
    state.debrisYVel[i] = tables.debrisYVel[i] ?? 0;
  }
}

function beginDefeat(state: Aiz2BossState, tables: Aiz2BossTables): void {
  pushAiz2BossCue(state, CUE_FADE_OUT);
  state.hudTimerStopped = 1;
  state.hidden = 1;
  state.defeated = 1;
  state.collisionActive = 0;
  restoreColors(state);
  state.xVel = 0;
  state.yVel = 0;
  state.attackSignal = 0;
  state.topChildActive = 0;
  state.launcherPhase.fill(LAUNCHER_IDLE);
  state.nozzleActive.fill(0);
  state.signal2 = 1;
  spawnDebris(state, tables);
  state.bossFlag = 0;
  state.artRequests = add16(state.artRequests, 1);
  state.capsuleRequested = 1;
  state.awaitingResults = 1;
  state.bossRoutine = R_BOSS_DEFEATED;
}

/**
 * Damage routine of the visible melee states. A touch clears the collision; the next update
 * starts the 32-update flash, or the defeat when no hit is left. The collision only comes back
 * if the mapping frame is 0 when the flash ends; otherwise the flash restarts without losing a
 * hit (spec "Comportamentos do original", reproduced as the original does).
 */
function stepDamage(state: Aiz2BossState, tables: Aiz2BossTables): boolean {
  if (state.collisionActive !== 0) return false;
  if (state.flashTimer === 0) {
    if (state.hp <= 0) {
      beginDefeat(state, tables);
      return true;
    }
    state.flashTimer = BOSS_FLASH_UPDATES;
    state.flashing = 1;
    pushAiz2BossCue(state, CUE_SFX_BOSS_HIT);
  }
  state.flashTimer = sub16(state.flashTimer, 1);
  if (state.flashTimer === 0) {
    state.flashing = 0;
    if (state.mappingFrame === 0) state.collisionActive = 1;
  }
  return false;
}

// --- Flamethrowers ----------------------------------------------------------------------------

/** X of a launcher: launcher 0 sits 20 px to the left of the body and launcher 1 to the right. */
export function aiz2LauncherX(state: Aiz2BossState, side: number): number {
  return add16(aiz2BossPixelX(state), side === 0 ? neg16(LAUNCHER_OFFSET_X) : LAUNCHER_OFFSET_X);
}

export function aiz2LauncherY(state: Aiz2BossState): number {
  return add16(aiz2BossPixelY(state), LAUNCHER_OFFSET_Y);
}

// The nozzle follows its launcher every update, shifted by the exit offset of the landing index.
function placeNozzle(state: Aiz2BossState, slot: number): void {
  const k = ((state.nozzleIndex[slot] ?? 0) & POSITION_INDEX_MASK) >> 2;
  state.nozzleX[slot] = add16(aiz2LauncherX(state, state.nozzleSide[slot] ?? 0), NOZZLE_EXIT_DX[k] ?? 0);
  state.nozzleY[slot] = add16(aiz2LauncherY(state), NOZZLE_EXIT_DY[k] ?? 0);
}

function spawnNozzle(state: Aiz2BossState, side: number): void {
  for (let i = 0; i < AIZ2_MAX_NOZZLES; i = add16(i, 1)) {
    if ((state.nozzleActive[i] ?? 0) !== 0) continue;
    state.nozzleActive[i] = 1;
    state.nozzleTimer[i] = NOZZLE_UPDATES;
    state.nozzleSide[i] = side;
    state.nozzleIndex[i] = state.positionIndex;
    placeNozzle(state, i);
    return;
  }
}

function burst(state: Aiz2BossState, launcher: number): void {
  spawnNozzle(state, launcher);
  const bursts = add16(state.launcherBursts[launcher] ?? 0, 1);
  state.launcherBursts[launcher] = bursts;
  const total = state.route === AIZ2_ROUTE_KNUCKLES ? 2 : 1;
  if (bursts < total) {
    state.launcherPhase[launcher] = LAUNCHER_GAP;
    state.launcherTimer[launcher] = LAUNCHER_BURST_GAP;
  } else {
    state.launcherPhase[launcher] = LAUNCHER_COOLDOWN_PHASE;
    state.launcherTimer[launcher] = LAUNCHER_COOLDOWN;
  }
}

function launcherTick(state: Aiz2BossState, i: number): boolean {
  const timer = sub16(state.launcherTimer[i] ?? 0, 1);
  state.launcherTimer[i] = timer;
  return timer < 0;
}

function startRise(state: Aiz2BossState, i: number): void {
  state.launcherPhase[i] = LAUNCHER_RISE;
  state.launcherTimer[i] = LAUNCHER_RISE_WAIT;
  state.launcherStep[i] = 0;
}

function stepLaunchers(state: Aiz2BossState): void {
  for (let i = 0; i < AIZ2_LAUNCHER_COUNT; i = add16(i, 1)) {
    const phase = state.launcherPhase[i] ?? LAUNCHER_IDLE;
    if (phase === LAUNCHER_IDLE) {
      // Edge-triggered: a launcher fires once per arming and waits for the signal to drop.
      if (state.attackSignal === 0) {
        state.launcherLatched[i] = 0;
        continue;
      }
      if ((state.launcherLatched[i] ?? 0) !== 0) continue;
      state.launcherLatched[i] = 1;
      state.launcherBursts[i] = 0;
      if (i === 1) {
        // [dedução] Which side waits is pending a replay; the second child is the right one here.
        state.launcherPhase[i] = LAUNCHER_PREWAIT;
        state.launcherTimer[i] = LAUNCHER_SECOND_WAIT;
      } else {
        startRise(state, i);
      }
      continue;
    }
    if (!launcherTick(state, i)) continue;
    if (phase === LAUNCHER_PREWAIT) {
      startRise(state, i);
    } else if (phase === LAUNCHER_RISE) {
      const step = add16(state.launcherStep[i] ?? 0, 1);
      state.launcherStep[i] = step;
      if (step >= LAUNCHER_RISE_STEPS) burst(state, i);
      else state.launcherTimer[i] = LAUNCHER_RISE_WAIT;
    } else if (phase === LAUNCHER_GAP) {
      burst(state, i);
    } else {
      state.launcherPhase[i] = LAUNCHER_IDLE;
    }
  }
}

function spawnFireball(state: Aiz2BossState, x: number, y: number, index: number): void {
  const k = (index & POSITION_INDEX_MASK) >> 2;
  for (let i = 0; i < AIZ2_MAX_FIREBALLS; i = add16(i, 1)) {
    if ((state.fireballActive[i] ?? 0) !== 0) continue;
    state.fireballActive[i] = 1;
    state.fireballLife[i] = FIREBALL_LIFE;
    state.fireballCrawling[i] = 0;
    state.fireballTrailTimer[i] = FIREBALL_TRAIL_WAIT;
    state.fireballXPos[i] = pixelToPosition(add16(x, FIREBALL_DX[k] ?? 0));
    state.fireballYPos[i] = pixelToPosition(add16(y, FIREBALL_DY[k] ?? 0));
    state.fireballXVel[i] = FIREBALL_X_VEL[k] ?? 0;
    state.fireballYVel[i] = FIREBALL_Y_VEL[k] ?? 0;
    pushAiz2BossCue(state, CUE_SFX_PROJECTILE);
    return;
  }
}

function stepNozzles(state: Aiz2BossState): void {
  for (let i = 0; i < AIZ2_MAX_NOZZLES; i = add16(i, 1)) {
    if ((state.nozzleActive[i] ?? 0) === 0) continue;
    if (state.defeated !== 0) {
      state.nozzleActive[i] = 0;
      continue;
    }
    placeNozzle(state, i);
    const timer = sub16(state.nozzleTimer[i] ?? 0, 1);
    state.nozzleTimer[i] = timer;
    if (timer > 0) continue;
    spawnFireball(state, state.nozzleX[i] ?? 0, state.nozzleY[i] ?? 0, state.nozzleIndex[i] ?? 0);
    state.nozzleActive[i] = 0;
  }
}

function spawnTrail(state: Aiz2BossState, x: number, y: number): void {
  for (let i = 0; i < AIZ2_MAX_TRAILS; i = add16(i, 1)) {
    if ((state.trailActive[i] ?? 0) !== 0) continue;
    state.trailActive[i] = 1;
    state.trailTimer[i] = TRAIL_LIFETIME;
    state.trailX[i] = x;
    state.trailY[i] = y;
    return;
  }
}

function stepTrails(state: Aiz2BossState): void {
  for (let i = 0; i < AIZ2_MAX_TRAILS; i = add16(i, 1)) {
    if ((state.trailActive[i] ?? 0) === 0) continue;
    const timer = sub16(state.trailTimer[i] ?? 0, 1);
    state.trailTimer[i] = timer;
    if (timer <= 0) state.trailActive[i] = 0;
  }
}

function stepFireballs(state: Aiz2BossState, core: CoreState, terrain: StageTerrainCollision | undefined): void {
  for (let i = 0; i < AIZ2_MAX_FIREBALLS; i = add16(i, 1)) {
    if ((state.fireballActive[i] ?? 0) === 0) continue;
    const life = sub16(state.fireballLife[i] ?? 0, 1);
    state.fireballLife[i] = life;
    if (life < 0) {
      state.fireballActive[i] = 0;
      continue;
    }
    const xVel = state.fireballXVel[i] ?? 0;
    state.fireballXPos[i] = add32(state.fireballXPos[i] ?? 0, speedToPositionDelta(xVel));
    state.fireballYPos[i] = add32(state.fireballYPos[i] ?? 0, speedToPositionDelta(state.fireballYVel[i] ?? 0));
    const x = positionToPixel(state.fireballXPos[i] ?? 0);
    let y = positionToPixel(state.fireballYPos[i] ?? 0);
    // Only the diagonal balls test the floor; the vertical ones cross the terrain.
    if (xVel !== 0 && terrain !== undefined) {
      terrain.findFloor(x, add16(y, FIREBALL_Y_RADIUS), core.playerTopSolidBit(0), _floorScratch);
      const dist = _floorScratch.dist;
      const crawling = (state.fireballCrawling[i] ?? 0) !== 0;
      if (dist < 0 || (crawling && dist < FIREBALL_CRAWL_SNAP)) {
        y = add16(y, dist);
        state.fireballYPos[i] = pixelToPosition(y);
        state.fireballYVel[i] = 0;
        state.fireballCrawling[i] = 1;
      }
    }
    const trail = sub16(state.fireballTrailTimer[i] ?? 0, 1);
    if (trail < 0) {
      spawnTrail(state, x, y);
      state.fireballTrailTimer[i] = FIREBALL_TRAIL_WAIT;
    } else {
      state.fireballTrailTimer[i] = trail;
    }
  }
}

function stepDebris(state: Aiz2BossState, core: CoreState): void {
  for (let i = 0; i < AIZ2_BOSS_DEBRIS_COUNT; i = add16(i, 1)) {
    if ((state.debrisActive[i] ?? 0) === 0) continue;
    state.debrisXPos[i] = add32(state.debrisXPos[i] ?? 0, speedToPositionDelta(state.debrisXVel[i] ?? 0));
    state.debrisYPos[i] = add32(state.debrisYPos[i] ?? 0, speedToPositionDelta(state.debrisYVel[i] ?? 0));
    state.debrisYVel[i] = add16(state.debrisYVel[i] ?? 0, DEBRIS_GRAVITY);
    if (positionToPixel(state.debrisYPos[i] ?? 0) > add16(core.cameraYPos, add16(CAMERA_HEIGHT, 32))) {
      state.debrisActive[i] = 0;
    }
  }
}

// --- Contacts ---------------------------------------------------------------------------------

function hitBody(state: Aiz2BossState, core: CoreState, slot: number): void {
  // The touch spends one hit and clears the collision; the damage routine reacts next update.
  if (state.hp > 0) state.hp = sub16(state.hp, 1);
  state.collisionActive = 0;
  // Generic boss touch (docs/specs/objects/aiz1-miniboss.md:104): the attacker bounces.
  core.setPlayerXVel(slot, neg16(core.playerXVel(slot)));
  core.setPlayerYVel(slot, neg16(core.playerYVel(slot)));
  core.setPlayerGroundVel(slot, neg16(core.playerGroundVel(slot)));
  if (core.playerCharacterId(slot) === CHARACTER_KNUCKLES && core.playerDoubleJumpFlag(slot) === 1) {
    core.setPlayerDoubleJumpFlag(slot, 2);
  }
}

function touchBody(
  state: Aiz2BossState,
  core: CoreState,
  tables: Aiz2BossTables,
  slot: number,
  ringManager: RingManagerState | undefined,
): void {
  if ((core.playerObjectControl(slot) & 0xa0) !== 0 || core.playerRoutine(slot) >= 4) return;
  const insta = isPlayerInstaShieldActive(core, slot);
  const rawYRad = core.playerYRadius(slot);
  const pHalfW = insta ? 24 : 8;
  const pHalfH = insta ? 24 : sub16(rawYRad > 0 ? rawYRad : 19, 3);
  const bx = aiz2BossPixelX(state);
  const by = aiz2BossPixelY(state);
  const px = positionToPixel(core.playerXPos(slot));
  const py = positionToPixel(core.playerYPos(slot));
  if (Math.abs(sub16(px, bx)) > add16(pHalfW, tables.bodyHalfWidth) ||
    Math.abs(sub16(py, by)) > add16(pHalfH, tables.bodyHalfHeight)) {
    return;
  }
  if (isPlayerAttackingEnemy(core, slot, bx, by, insta)) {
    hitBody(state, core, slot);
    return;
  }
  if ((core.playerStatusSecondary(slot) & STATUS2_INVINCIBLE) === 0 && core.playerInvulnerabilityTimer(slot) === 0) {
    hurtCharacter(core, slot, bx, ringManager, false);
  }
}

function touchFire(
  core: CoreState,
  slot: number,
  x: number,
  y: number,
  halfW: number,
  halfH: number,
  ringManager: RingManagerState | undefined,
): void {
  // Fire damage ($97 and $9A): the fire shield cancels it.
  if ((core.playerStatusSecondary(slot) & STATUS2_FIRE_SHIELD) !== 0) return;
  checkTouchHarmfulBox(x, y, halfW, halfH, core, slot, ringManager);
}

function stepContacts(
  state: Aiz2BossState,
  core: CoreState,
  tables: Aiz2BossTables,
  ringManager: RingManagerState | undefined,
): void {
  for (let slot = 0; slot < 2; slot = add16(slot, 1)) {
    if (state.collisionActive !== 0 && state.defeated === 0) touchBody(state, core, tables, slot, ringManager);
    for (let i = 0; i < AIZ2_MAX_NOZZLES; i = add16(i, 1)) {
      if ((state.nozzleActive[i] ?? 0) === 0) continue;
      touchFire(core, slot, state.nozzleX[i] ?? 0, state.nozzleY[i] ?? 0,
        tables.nozzleHalfWidth, tables.nozzleHalfHeight, ringManager);
    }
    for (let i = 0; i < AIZ2_MAX_FIREBALLS; i = add16(i, 1)) {
      if ((state.fireballActive[i] ?? 0) === 0) continue;
      touchFire(core, slot,
        positionToPixel(state.fireballXPos[i] ?? 0), positionToPixel(state.fireballYPos[i] ?? 0),
        tables.fireballHalfWidth, tables.fireballHalfHeight, ringManager);
    }
  }
}

// --- After the results ------------------------------------------------------------------------

function stepCameraExpanders(state: Aiz2BossState, core: CoreState): void {
  if (state.cameraMaxXTarget !== 0 && core.cameraMaxXPos < state.cameraMaxXTarget) {
    state.cameraMaxXSpeed = add32(state.cameraMaxXSpeed, END_CAMERA_MAX_X_ACCELERATION);
    state.cameraMaxXFrac = add32(state.cameraMaxXFrac, state.cameraMaxXSpeed);
    const next = positionToPixel(state.cameraMaxXFrac);
    core.cameraMaxXPos = next > state.cameraMaxXTarget ? state.cameraMaxXTarget : next;
  }
  if (state.cameraMaxYTarget !== 0 && core.cameraMaxYPos < state.cameraMaxYTarget) {
    state.cameraMaxYSpeed = add32(state.cameraMaxYSpeed, END_CAMERA_MAX_Y_ACCELERATION);
    state.cameraMaxYFrac = add32(state.cameraMaxYFrac, state.cameraMaxYSpeed);
    const next = positionToPixel(state.cameraMaxYFrac);
    core.cameraMaxYPos = next > state.cameraMaxYTarget ? state.cameraMaxYTarget : next;
  }
}

function openCameraBottom(state: Aiz2BossState, core: CoreState): void {
  state.cameraMaxYTarget = END_CAMERA_MAX_Y_TARGET;
  state.cameraMaxYSpeed = 0;
  state.cameraMaxYFrac = pixelToPosition(core.cameraMaxYPos);
}

function releaseAfterResults(state: Aiz2BossState, core: CoreState): void {
  // Control returns to both players and player 1 is locked again with zeroed logical input.
  state.musicRestoreRequests = add16(state.musicRestoreRequests, 1);
  core.ctrl1Locked = 1;
  core.ctrl1HeldLogical = 0;
  core.ctrl1PressedLogical = 0;
  state.cameraMaxXTarget = add16(state.baseX, END_CAMERA_MAX_X_OFFSET);
  state.cameraMaxXSpeed = 0;
  state.cameraMaxXFrac = pixelToPosition(core.cameraMaxXPos);
  state.bossRoutine = R_BOSS_END_RUN;
}

function spawnCutsceneKnuckles(state: Aiz2BossState): void {
  state.knuxPhase = KNUX_WAITING;
  state.knuxX = pixelToPosition(KNUX_START_X);
  state.knuxY = pixelToPosition(KNUX_START_Y);
  state.knuxXVel = 0;
  state.knuxYVel = 0;
  state.knuxFacingLeft = 1;
  state.knuxAnim = KNUX_ANIM_STAND;
  state.knuxFrame = 0;
  state.knuxTouches = 0;
  state.knuxWait = KNUX_WAIT;
  pushAiz2BossCue(state, CUE_MUS_KNUCKLES);
  state.currentMusic = CUE_MUS_KNUCKLES;
  state.cutscenePaletteLoaded = 1;
  state.blockActive = 1;
}

/** Writes the Hydrocity Act 1 zone and act and asks the loader to restart into it. */
function requestHcz1(state: Aiz2BossState, core: CoreState): void {
  core.currentZone = HCZ1_ZONE;
  core.currentAct = HCZ1_ACT;
  core.apparentZone = HCZ1_ZONE;
  core.apparentAct = HCZ1_ACT;
  core.restartLevelFlag = 1;
  // The shell clears the last star post and the bonus-stage entry marker.
  state.transitionRequested = 1;
  state.bossRoutine = R_BOSS_DONE;
}

function fallThresholdReached(state: Aiz2BossState, core: CoreState): boolean {
  return positionToPixel(core.playerYPos(0)) >= add16(state.baseY, END_FALL_Y_OFFSET);
}

function stepEndRun(state: Aiz2BossState, core: CoreState): void {
  if (positionToPixel(core.playerXPos(0)) < add16(state.baseX, END_RUN_X_OFFSET)) {
    // [dedução] The boss runs player 1 to the run X by holding right on the logical input.
    core.ctrl1HeldLogical = CTRL_RIGHT;
    core.ctrl1PressedLogical = 0;
    return;
  }
  core.setPlayerGroundVel(0, 0);
  core.setPlayerXVel(0, 0);
  core.ctrl1HeldLogical = 0;
  core.ctrl1PressedLogical = 0;
  if (state.route === AIZ2_ROUTE_KNUCKLES) {
    state.endJumpPressed = 0;
    state.bossRoutine = R_BOSS_END_JUMP;
    return;
  }
  spawnCutsceneKnuckles(state);
  state.artRequests = add16(state.artRequests, 1);
  state.bossRoutine = R_BOSS_END_CUTSCENE;
}

function stepEndCutscene(state: Aiz2BossState, core: CoreState): void {
  state.tailsAssistTimer = TAILS_ASSIST_TIMER;
  if (core.ctrl1Locked !== 0) {
    core.ctrl1HeldLogical = CTRL_UP;
    core.ctrl1PressedLogical = 0;
    return;
  }
  if (fallThresholdReached(state, core)) requestHcz1(state, core);
}

function stepEndJump(state: Aiz2BossState, core: CoreState): void {
  // Holds C (pressed once, so no glide starts) until Knuckles begins to fall.
  core.ctrl1HeldLogical = CTRL_BUTTON_C;
  core.ctrl1PressedLogical = state.endJumpPressed === 0 ? CTRL_BUTTON_C : 0;
  state.endJumpPressed = 1;
  // [dedução] Only in the air: on the ground the Y velocity is already 0 before the jump.
  if ((core.playerStatus(0) & STATUS_IN_AIR) === 0 || core.playerYVel(0) < 0) return;
  core.setPlayerObjectControl(0, KNUCKLES_FALL_OBJECT_CONTROL | ENGINE_SUSPEND_MOVEMENT);
  core.setPlayerMappingFrame(0, KNUCKLES_FALL_FRAME);
  core.ctrl1HeldLogical = 0;
  core.ctrl1PressedLogical = 0;
  state.artRequests = add16(state.artRequests, 1);
  openCameraBottom(state, core);
  state.bossRoutine = R_BOSS_END_FALL;
}

function stepEndFall(state: Aiz2BossState, core: CoreState): void {
  // Common gravity applied by the object: move, then accelerate.
  const yVel = core.playerYVel(0);
  core.setPlayerXPos(0, add32(core.playerXPos(0), speedToPositionDelta(core.playerXVel(0))));
  core.setPlayerYPos(0, add32(core.playerYPos(0), speedToPositionDelta(yVel)));
  core.setPlayerYVel(0, add16(yVel, PLAYER_GRAVITY));
  core.setPlayerMappingFrame(0, KNUCKLES_FALL_FRAME);
  if (fallThresholdReached(state, core)) requestHcz1(state, core);
}

function stepCutsceneKnuckles(state: Aiz2BossState, core: CoreState, terrain: StageTerrainCollision | undefined): void {
  switch (state.knuxPhase) {
    case KNUX_WAITING:
      state.knuxWait = sub16(state.knuxWait, 1);
      if (state.knuxWait < 0) {
        state.knuxAnim = KNUX_ANIM_RUN;
        state.knuxPhase = KNUX_WALKING;
      }
      break;
    case KNUX_WALKING:
      if (sub16(positionToPixel(state.knuxX), KNUX_WALK_STEP) >= KNUX_WALK_LIMIT) {
        state.knuxX = sub32(state.knuxX, pixelToPosition(KNUX_WALK_STEP));
      } else {
        state.knuxFacingLeft = 0;
        state.knuxAnim = KNUX_ANIM_STAND;
        state.knuxFrame = KNUX_STAND_FRAME;
        state.knuxWait = KNUX_STAND_WAIT;
        state.knuxPhase = KNUX_STANDING;
      }
      break;
    case KNUX_STANDING:
      state.knuxWait = sub16(state.knuxWait, 1);
      if (state.knuxWait < 0) {
        state.knuxXVel = KNUX_JUMP_X_VEL;
        state.knuxYVel = KNUX_JUMP_Y_VEL;
        state.knuxAnim = KNUX_ANIM_SPIN;
        state.knuxPhase = KNUX_JUMPING;
      }
      break;
    case KNUX_JUMPING: {
      state.knuxX = add32(state.knuxX, speedToPositionDelta(state.knuxXVel));
      state.knuxY = add32(state.knuxY, speedToPositionDelta(state.knuxYVel));
      state.knuxYVel = add16(state.knuxYVel, PLAYER_GRAVITY);
      if (state.knuxYVel < 0 || terrain === undefined) break;
      const x = positionToPixel(state.knuxX);
      const y = positionToPixel(state.knuxY);
      terrain.findFloor(x, add16(y, KNUX_Y_RADIUS), core.playerTopSolidBit(0), _floorScratch);
      if (_floorScratch.dist >= 0) break;
      if (state.knuxTouches === 0) {
        // First touch: a ricochet that inverts both velocities.
        state.knuxXVel = neg16(state.knuxXVel);
        state.knuxYVel = neg16(state.knuxYVel);
        state.knuxTouches = 1;
      } else {
        state.knuxY = pixelToPosition(add16(y, _floorScratch.dist));
        state.knuxXVel = 0;
        state.knuxYVel = 0;
        state.knuxAnim = KNUX_ANIM_STAND;
        state.knuxFrame = KNUX_STAND_FRAME;
        state.knuxPhase = KNUX_LANDED;
      }
      break;
    }
    default:
      break;
  }
}

function stepButton(state: Aiz2BossState, core: CoreState): void {
  if (state.buttonState !== BUTTON_IDLE || state.knuxPhase === KNUX_NONE) return;
  const dx = sub16(positionToPixel(state.knuxX), BUTTON_X);
  const dy = sub16(positionToPixel(state.knuxY), state.buttonY);
  if (dx < -BUTTON_WINDOW || dx >= BUTTON_WINDOW || dy < -BUTTON_WINDOW || dy >= BUTTON_WINDOW) return;
  // Subtype 0: unlock player 1 and open the camera downwards for the fall.
  state.buttonState = BUTTON_PRESSED;
  core.ctrl1Locked = 0;
  openCameraBottom(state, core);
}

function stepBlock(state: Aiz2BossState, core: CoreState): void {
  if (state.blockActive === 0) return;
  _blockEntry.standing = state.blockStanding !== 0;
  resolveSolidBox(_blockEntry, core, 0, BLOCK_HALF_WIDTH, BLOCK_HALF_HEIGHT);
  state.blockStanding = _blockEntry.standing ? 1 : 0;
}

// --- Main cycle -------------------------------------------------------------------------------

function stepRoutine(state: Aiz2BossState, core: CoreState, tables: Aiz2BossTables): void {
  switch (state.bossRoutine) {
    case R_BOSS_WAIT_CAMERA:
      if (core.cameraXPos >= state.lockX) {
        core.cameraMinXPos = state.lockX;
        core.cameraMaxXPos = state.lockX;
        state.wait = BOSS_ARENA_WAIT;
        pushAiz2BossCue(state, CUE_FADE_OUT);
        state.bossFlag = 1;
        state.signal1 = 0;
        state.signal2 = 0;
        state.artRequests = add16(state.artRequests, 1);
        state.bossPaletteLoaded = 1;
        state.bossRoutine = R_BOSS_ARENA_WAIT;
      }
      break;
    case R_BOSS_ARENA_WAIT:
      if (tickWait(state)) {
        pushAiz2BossCue(state, CUE_MUS_FINAL_BOSS);
        state.currentMusic = CUE_MUS_FINAL_BOSS;
        beginAppear(state, tables);
      }
      break;
    case R_BOSS_APPEAR:
      if (stepBlink(state, tables)) {
        state.hidden = 0;
        state.mappingFrame = 0;
        state.collisionActive = 1;
        state.topChildActive = 1;
        startEntryAnimation(state, tables);
        state.bossRoutine = R_BOSS_ENTRY;
      }
      break;
    case R_BOSS_ENTRY:
      if (stepEntryAnimation(state, tables)) {
        initSwing(state);
        state.wait = BOSS_SWING_WAIT;
        state.bossRoutine = R_BOSS_SWING;
      }
      break;
    case R_BOSS_SWING:
      swingAndMove(state);
      if (tickWait(state)) {
        state.attackSignal = 1;
        if (state.vanishCount === 0) {
          state.positionIndex = BOSS_FIRST_PASS_INDEX;
          state.wait = BOSS_FIRST_ARM_WAIT;
          state.bossRoutine = R_BOSS_ARM_FIRST;
        } else {
          state.wait = state.route === AIZ2_ROUTE_KNUCKLES ? BOSS_ARM_WAIT_KNUCKLES : BOSS_ARM_WAIT;
          state.bossRoutine = R_BOSS_ARM_HOLD;
        }
      }
      break;
    case R_BOSS_ARM_FIRST:
      swingAndMove(state);
      if (tickWait(state)) {
        state.signal1 = 1;
        state.wait = BOSS_FIRST_ARM_SECOND_WAIT;
        state.bossRoutine = R_BOSS_ARM_HOLD;
      }
      break;
    case R_BOSS_ARM_HOLD:
      swingAndMove(state);
      if (tickWait(state)) {
        state.yVel = 0;
        state.wait = BOSS_PAUSE_WAIT;
        state.bossRoutine = R_BOSS_PAUSE;
      }
      break;
    case R_BOSS_PAUSE:
      if (tickWait(state)) {
        state.attackSignal = 0;
        beginVanish(state, tables);
      }
      break;
    case R_BOSS_VANISH:
      if (stepBlink(state, tables)) {
        state.hidden = 1;
        state.highPriority = 0;
        state.topChildActive = 0;
        state.vanishCount = add16(state.vanishCount, 1);
        beginFlight(state, core);
      }
      break;
    case R_BOSS_FLY:
      integrate(state);
      if (state.cameraOpened === 1) openCamera(state, core);
      if (tickWait(state)) {
        state.xVel = 0;
        state.yVel = 0;
        if (state.cameraOpened === 1) state.cameraOpened = 2;
        beginAppear(state, tables);
      }
      break;
    case R_BOSS_DEFEATED:
      if (state.awaitingResults === 0) releaseAfterResults(state, core);
      break;
    case R_BOSS_END_RUN:
      stepEndRun(state, core);
      break;
    case R_BOSS_END_CUTSCENE:
      stepEndCutscene(state, core);
      break;
    case R_BOSS_END_JUMP:
      stepEndJump(state, core);
      break;
    case R_BOSS_END_FALL:
      stepEndFall(state, core);
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------

/**
 * Arms the boss when the object loader instantiates an object $92 entry. The constants come
 * from the main character (Knuckles uses the lower arena); the entry gives only the start
 * position. Idempotent. [dedução] Only the entry inside the arena screen of the current route
 * arms (the two $92 entries sit 32 px right of their lock X), so the other route's entry, loaded
 * by X alone, never starts a boss outside the arena. Returns true when this call armed it.
 */
export function armAiz2FlameBoss(state: Aiz2BossState, core: CoreState, spawnX: number, spawnY: number): boolean {
  if (state.bossRoutine !== R_BOSS_IDLE) return false;
  const knuckles = core.playerCharacterId(0) === CHARACTER_KNUCKLES;
  const lockX = knuckles ? BOSS_LOCK_X_KNUCKLES : BOSS_LOCK_X;
  if (spawnX < lockX || spawnX >= add16(lockX, ARENA_SCREEN_WIDTH)) return false;
  state.route = knuckles ? AIZ2_ROUTE_KNUCKLES : AIZ2_ROUTE_SONIC_TAILS;
  state.lockX = lockX;
  state.baseX = knuckles ? BOSS_BASE_X_KNUCKLES : BOSS_BASE_X;
  state.baseY = knuckles ? BOSS_BASE_Y_KNUCKLES : BOSS_BASE_Y;
  state.xPos = pixelToPosition(spawnX);
  state.yPos = pixelToPosition(spawnY);
  state.xVel = 0;
  state.yVel = 0;
  state.hp = BOSS_HP;
  state.positionIndex = 0;
  state.hidden = 1;
  state.collisionActive = 0;
  // The floor button deletes itself on the Knuckles route; otherwise it drops 4 px.
  state.buttonState = knuckles ? BUTTON_ABSENT : BUTTON_IDLE;
  state.buttonY = knuckles ? 0 : add16(BUTTON_Y, BUTTON_DROP);
  state.bossRoutine = R_BOSS_WAIT_CAMERA;
  return true;
}

/** Lowered by the act 2 results routine when the score tally closes. */
export function releaseAiz2BossResults(state: Aiz2BossState): void {
  state.awaitingResults = 0;
}

/** One update of the Flame Boss, its weapons and the end sequence. */
export function stepAiz2FlameBoss(
  state: Aiz2BossState,
  core: CoreState,
  tables: Aiz2BossTables,
  ringManager?: RingManagerState,
  terrain?: StageTerrainCollision,
): void {
  if (state.bossRoutine === R_BOSS_IDLE) return;
  stepDebris(state, core);
  stepTrails(state);
  stepFireballs(state, core, terrain);
  stepNozzles(state);
  if (state.defeated === 0) stepLaunchers(state);
  if (state.bossRoutine === R_BOSS_DONE) return;
  if (isMeleeRoutine(state.bossRoutine) && stepDamage(state, tables)) {
    // Defeated this update: the rest of the routine waits for the next one.
  } else {
    stepRoutine(state, core, tables);
  }
  if (state.bossRoutine >= R_BOSS_DEFEATED) {
    stepCameraExpanders(state, core);
    stepCutsceneKnuckles(state, core, terrain);
    stepButton(state, core);
    stepBlock(state, core);
  }
  stepContacts(state, core, tables, ringManager);
}
