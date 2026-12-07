// Unit tests for docs/specs/objects/aiz2-boss.md (Angel Island Act 2):
// parameterized ROM table decoders (synthetic inputs only, zero Sega data copied), Bomber Ship,
// propellers, bombs, explosion fragments with screen shake, background trees, small escape ship,
// Flame Boss routes/arena/cycle/damage/flamethrowers/defeat, Knuckles cutscene + floor button,
// Knuckles playable route, and the AIZ2 -> HCZ1 transition.
// Strict 32-bit fixed-point rules apply in src/core/**/*.ts (no *, /, %, or fractional literals).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { add16, pixelToPosition, positionToPixel, sub16 } from '../fixed/index.ts';
import { initPlayerState, stepPlayerFrame, type PlayerTerrainCollision } from '../player/modes.ts';
import { drainAiz2BossCues, type Aiz2BossState } from '../state/aiz2-boss-state.ts';
import {
  AIZ2_BLINK_HIDDEN_FRAME,
  AIZ2_BLINK_STEPS,
  AIZ2_BOMB_SCRIPT_MAX,
  AIZ2_FRAGMENT_COUNT,
  AIZ2_SWAY_TABLE_SIZE,
  AIZ2_TREE_SCRIPT_MAX,
  createAiz2BossTables,
  fragmentAnimIndex,
  loadAiz2BombScript,
  loadAiz2ExplosionFragments,
  loadAiz2SwayTable,
  loadAiz2TreeScript,
  setAiz2FragmentAnimation,
} from '../state/aiz2-boss-tables.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  CTRL_BUTTON_C,
  CTRL_RIGHT,
  CTRL_UP,
  CUE_FADE_OUT,
  CUE_MUS_FINAL_BOSS,
  CUE_MUS_KNUCKLES,
  CUE_SFX_BOMBER_SHIP,
  CUE_SFX_BOSS_HIT,
  CUE_SFX_MISSILE_EXPLODE,
  CUE_SFX_MISSILE_THROW,
  CUE_SFX_PROJECTILE,
  CUE_SFX_SIREN,
  CUE_SFX_SPLASH,
  STATUS2_FIRE_SHIELD,
  STATUS2_SHIELD,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_ROLLING,
} from '../state/types.ts';
import {
  BOMB_ARMED,
  BOMB_FALLING,
  BOMB_OFF,
  BOMB_PLACING,
  PASSAGE_CAMERA_MAX_X,
  SHIP_BOMBING,
  SHIP_DONE,
  SHIP_SMALL_ACCEL,
  SHIP_SMALL_DECEL,
  SHIP_SMALL_WAITING,
  SMALL_SHIP_CAMERA_X,
  SMALL_SHIP_EXIT_X,
  TREES_CLEARED,
  TREES_SPAWNED,
  TREES_SPAWNING,
  TREES_WAITING,
  TREE_END_CAMERA_X,
  TREE_START_CAMERA_X,
  TREE_START_X,
  aiz2ShipCameraX,
  aiz2ShipToWorldX,
  aiz2ShipToWorldY,
  aiz2SmallShipX,
  isAiz2FragmentHarmful,
  isAiz2TreeVisible,
  startAiz2BomberShip,
  stepAiz2BomberShip,
} from './aiz2-bomber-ship.ts';
import {
  AIZ2_ROUTE_KNUCKLES,
  AIZ2_ROUTE_SONIC_TAILS,
  BLOCK_X,
  BLOCK_Y,
  BOSS_BASE_X,
  BOSS_BASE_X_KNUCKLES,
  BOSS_BASE_Y,
  BOSS_BASE_Y_KNUCKLES,
  BOSS_HP,
  BOSS_LOCK_X,
  BOSS_LOCK_X_KNUCKLES,
  BUTTON_ABSENT,
  BUTTON_DROP,
  BUTTON_IDLE,
  BUTTON_PRESSED,
  BUTTON_Y,
  END_CAMERA_MAX_Y_TARGET,
  HCZ1_ACT,
  HCZ1_ZONE,
  KNUCKLES_FALL_FRAME,
  KNUX_LANDED,
  KNUX_STAND_FRAME,
  KNUX_STANDING,
  KNUX_START_X,
  KNUX_START_Y,
  KNUX_WALKING,
  KNUX_WALK_LIMIT,
  LAUNCHER_COOLDOWN_PHASE,
  LAUNCHER_GAP,
  LAUNCHER_IDLE,
  LAUNCHER_PREWAIT,
  LAUNCHER_RISE,
  R_BOSS_APPEAR,
  R_BOSS_ARENA_WAIT,
  R_BOSS_ARM_FIRST,
  R_BOSS_ARM_HOLD,
  R_BOSS_DEFEATED,
  R_BOSS_DONE,
  R_BOSS_END_CUTSCENE,
  R_BOSS_END_FALL,
  R_BOSS_END_JUMP,
  R_BOSS_END_RUN,
  R_BOSS_ENTRY,
  R_BOSS_FLY,
  R_BOSS_IDLE,
  R_BOSS_PAUSE,
  R_BOSS_SWING,
  R_BOSS_VANISH,
  R_BOSS_WAIT_CAMERA,
  aiz2BossPixelX,
  aiz2BossPixelY,
  aiz2LandingX,
  aiz2LandingY,
  armAiz2FlameBoss,
  isAiz2BossDefeated,
  isAiz2BossFlashLight,
  releaseAiz2BossResults,
  stepAiz2FlameBoss,
} from './aiz2-end-boss.ts';
import type { StageTerrainCollision } from './stage-types.ts';

// ---------------------------------------------------------------------------------------------
// Synthetic test helpers
// ---------------------------------------------------------------------------------------------

function writeWordBE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >> 8) & 0xff;
  buf[offset + 1] = value & 0xff;
}

function flatFloor(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = sub16(floorY, y);
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 64;
      out.angle = 0x80;
    },
    findWall(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 64;
      out.angle = 0;
    },
  };
}

interface BossRig {
  readonly core: CoreState;
  readonly state: Aiz2BossState;
  readonly cues: number[];
  terrain: (PlayerTerrainCollision & StageTerrainCollision) | undefined;
  readonly scratch: Uint8Array;
}

function makeRig(character = CHARACTER_SONIC, camX = 0, camY = 200): BossRig {
  const core = new CoreState();
  core.currentZone = 0;
  core.currentAct = 1;
  core.apparentZone = 0;
  core.apparentAct = 1;
  core.rngSeed = 0x13579bdf;
  initPlayerState(core, 0, 100, 300, undefined, character);
  core.cameraXPos = camX;
  core.cameraYPos = camY;
  core.cameraMinXPos = 0;
  core.cameraMaxXPos = 0x6000;
  core.cameraMinYPos = 0;
  core.cameraMaxYPos = 0x0590;
  return {
    core,
    state: core.aiz2Boss,
    cues: [],
    terrain: undefined,
    scratch: new Uint8Array(64),
  };
}

function drainInto(rig: BossRig): void {
  const n = drainAiz2BossCues(rig.state, rig.scratch);
  for (let i = 0; i < n; i += 1) rig.cues.push(rig.scratch[i] ?? 0);
}

function stepShip(rig: BossRig, count = 1, repeatShiftX = 0): void {
  for (let i = 0; i < count; i += 1) {
    rig.core.levelFrameCounter = add16(rig.core.levelFrameCounter, 1);
    stepAiz2BomberShip(rig.state, rig.core, rig.core.aiz2BossTables, undefined, rig.terrain, repeatShiftX);
    drainInto(rig);
  }
}

function stepBoss(rig: BossRig, count = 1): void {
  for (let i = 0; i < count; i += 1) {
    rig.core.levelFrameCounter = add16(rig.core.levelFrameCounter, 1);
    stepAiz2FlameBoss(rig.state, rig.core, rig.core.aiz2BossTables, undefined, rig.terrain);
    drainInto(rig);
  }
}

function stepBossUntil(rig: BossRig, routine: number, limit = 1000): number {
  let used = 0;
  while (rig.state.bossRoutine !== routine && used < limit) {
    stepBoss(rig);
    used += 1;
  }
  assert.equal(rig.state.bossRoutine, routine, `expected routine ${routine} within ${limit} updates`);
  return used;
}

function countCue(rig: BossRig, cue: number): number {
  let total = 0;
  for (const c of rig.cues) if (c === cue) total += 1;
  return total;
}

function placePlayer(core: CoreState, slot: number, x: number, y: number, character = core.playerCharacterId(slot)): void {
  const camX = core.cameraXPos;
  const camY = core.cameraYPos;
  const minX = core.cameraMinXPos;
  const maxX = core.cameraMaxXPos;
  const minY = core.cameraMinYPos;
  const maxY = core.cameraMaxYPos;
  initPlayerState(core, slot, x, y, undefined, character);
  core.cameraXPos = camX;
  core.cameraYPos = camY;
  core.cameraMinXPos = minX;
  core.cameraMaxXPos = maxX;
  core.cameraMinYPos = minY;
  core.cameraMaxYPos = maxY;
  core.setPlayerXPos(slot, pixelToPosition(x));
  core.setPlayerYPos(slot, pixelToPosition(y));
  core.setPlayerRoutine(slot, 2);
  core.setPlayerStatus(slot, 0);
  core.setPlayerStatusSecondary(slot, 0);
  core.setPlayerInvulnerabilityTimer(slot, 0);
}

function placeRollingAttacker(rig: BossRig, slot = 0): void {
  const bx = aiz2BossPixelX(rig.state);
  const by = aiz2BossPixelY(rig.state);
  placePlayer(rig.core, slot, bx, by, rig.core.playerCharacterId(slot));
  rig.core.setPlayerStatus(slot, STATUS_ROLLING);
  rig.core.setPlayerAnim(slot, 2);
  rig.core.setPlayerXVel(slot, 0x0200);
  rig.core.setPlayerYVel(slot, 0x0300);
  rig.core.setPlayerGroundVel(slot, 0x0400);
}

function bootVulnerableBoss(character = CHARACTER_SONIC): BossRig {
  const knuckles = character === CHARACTER_KNUCKLES;
  const lockX = knuckles ? BOSS_LOCK_X_KNUCKLES : BOSS_LOCK_X;
  const spawnX = add16(lockX, 32);
  const spawnY = knuckles ? 1600 : 448;
  const rig = makeRig(character, lockX, knuckles ? 1498 : 346);
  assert.equal(armAiz2FlameBoss(rig.state, rig.core, spawnX, spawnY), true);
  stepBossUntil(rig, R_BOSS_ENTRY, 300);
  return rig;
}

// ---------------------------------------------------------------------------------------------
// Parameterized ROM tables (synthetic bytes only, zero Sega values)
// ---------------------------------------------------------------------------------------------

test('AB-0: parameterized Aiz2BossTables decode synthetic big-endian records and reject malformed inputs', () => {
  const tables = createAiz2BossTables();
  assert.equal(tables.bombCount, 0);
  assert.equal(tables.treeCount, 0);
  assert.equal(tables.fragmentAnimLength[0], 5);
  assert.equal(tables.fragmentAnimLength[1], 6);
  assert.equal(tables.blinkFrame[0], AIZ2_BLINK_HIDDEN_FRAME);
  assert.equal(tables.blinkFrame[1], 0);

  // Sway table: 16 synthetic unsigned bytes.
  const swayBytes = new Uint8Array(AIZ2_SWAY_TABLE_SIZE);
  for (let i = 0; i < AIZ2_SWAY_TABLE_SIZE; i += 1) swayBytes[i] = add16(i, 10);
  loadAiz2SwayTable(tables, swayBytes);
  assert.equal(tables.sway[0], 10);
  assert.equal(tables.sway[15], 25);
  assert.throws(() => loadAiz2SwayTable(tables, new Uint8Array(15)), RangeError);

  // Bomb script: big-endian (wait, signedX) pairs terminated by 0xFFFF.
  const bombBytes = new Uint8Array(10);
  writeWordBE(bombBytes, 0, 32);
  writeWordBE(bombBytes, 2, 0x3f80);
  writeWordBE(bombBytes, 4, 19);
  writeWordBE(bombBytes, 6, 0xfff0); // -16 signed
  writeWordBE(bombBytes, 8, 0xffff);
  assert.equal(loadAiz2BombScript(tables, bombBytes), 2);
  assert.equal(tables.bombWait[0], 32);
  assert.equal(tables.bombX[0], 0x3f80);
  assert.equal(tables.bombWait[1], 19);
  assert.equal(tables.bombX[1], -16);
  assert.throws(() => loadAiz2BombScript(tables, new Uint8Array(4)), RangeError, 'missing terminator');
  const truncatedBomb = new Uint8Array(3);
  writeWordBE(truncatedBomb, 0, 10);
  assert.throws(() => loadAiz2BombScript(tables, truncatedBomb), RangeError, 'truncated record');
  const tooManyBombs = new Uint8Array(((AIZ2_BOMB_SCRIPT_MAX + 1) << 2) + 2);
  writeWordBE(tooManyBombs, (AIZ2_BOMB_SCRIPT_MAX + 1) << 2, 0xffff);
  assert.throws(() => loadAiz2BombScript(tables, tooManyBombs), RangeError, 'overflow');

  // Fragment records: 8 records x 8 bytes = 64 bytes.
  const fragBytes = new Uint8Array(64);
  for (let i = 0; i < AIZ2_FRAGMENT_COUNT; i += 1) {
    const base = i << 3;
    writeWordBE(fragBytes, base, sub16(i, 4));
    writeWordBE(fragBytes, base + 2, sub16(0, i));
    writeWordBE(fragBytes, base + 4, i & 1);
    writeWordBE(fragBytes, base + 6, sub16(14, i << 1));
  }
  loadAiz2ExplosionFragments(tables, fragBytes);
  assert.equal(tables.fragmentDx[0], -4);
  assert.equal(tables.fragmentDy[3], -3);
  assert.equal(tables.fragmentAnim[5], 1);
  assert.equal(tables.fragmentDelay[7], 0);
  assert.throws(() => loadAiz2ExplosionFragments(tables, new Uint8Array(63)), RangeError);
  const badAnimFrag = new Uint8Array(64);
  writeWordBE(badAnimFrag, 4, 2);
  assert.throws(() => loadAiz2ExplosionFragments(tables, badAnimFrag), RangeError);

  // Tree script: big-endian (threshold, priority) pairs terminated by 0xFFFF.
  const treeBytes = new Uint8Array(10);
  writeWordBE(treeBytes, 0, 16);
  writeWordBE(treeBytes, 2, 0x0280);
  writeWordBE(treeBytes, 4, 48);
  writeWordBE(treeBytes, 6, 0x0380);
  writeWordBE(treeBytes, 8, 0xffff);
  assert.equal(loadAiz2TreeScript(tables, treeBytes), 2);
  assert.equal(tables.treeThreshold[0], 16);
  assert.equal(tables.treePriority[0], 0x0280);
  assert.equal(tables.treeThreshold[1], 48);
  assert.equal(tables.treePriority[1], 0x0380);
  assert.throws(() => loadAiz2TreeScript(tables, new Uint8Array(4)), RangeError);
  const tooManyTrees = new Uint8Array(((AIZ2_TREE_SCRIPT_MAX + 1) << 2) + 2);
  writeWordBE(tooManyTrees, (AIZ2_TREE_SCRIPT_MAX + 1) << 2, 0xffff);
  assert.throws(() => loadAiz2TreeScript(tables, tooManyTrees), RangeError);

  // Fragment animation script setter.
  setAiz2FragmentAnimation(tables, 0, [1, 2, 4], [2, 3, 1]);
  assert.equal(tables.fragmentAnimLength[0], 3);
  assert.equal(tables.fragmentAnimFrame[fragmentAnimIndex(0, 2)], 4);
  assert.equal(tables.fragmentAnimDelay[fragmentAnimIndex(0, 1)], 3);
  assert.throws(() => setAiz2FragmentAnimation(tables, 2, [0], [1]), RangeError);
  assert.throws(() => setAiz2FragmentAnimation(tables, 0, [], []), RangeError);
  assert.throws(() => setAiz2FragmentAnimation(tables, 0, [1, 2], [1]), RangeError);
});

// ---------------------------------------------------------------------------------------------
// Section 1: Bomber Ship, bombs, fragments, trees and small escape ship
// ---------------------------------------------------------------------------------------------

test('AB-1: Bomber Ship sways on updates 1..1332, climbs on 1333..1573, and becomes the small ship on 1574', () => {
  const rig = makeRig(CHARACTER_SONIC, 16800, 205);
  const sway = new Uint8Array(AIZ2_SWAY_TABLE_SIZE);
  for (let i = 0; i < AIZ2_SWAY_TABLE_SIZE; i += 1) sway[i] = i;
  loadAiz2SwayTable(rig.core.aiz2BossTables, sway);

  startAiz2BomberShip(rig.state, rig.core);
  // Idempotent while active.
  rig.core.cameraYPos = 999;
  startAiz2BomberShip(rig.state, rig.core);
  rig.core.cameraYPos = 205;

  assert.equal(rig.state.shipPhase, SHIP_BOMBING);
  assert.equal(aiz2ShipCameraX(rig.state), 0x4020);
  // (205 + 2288) & 0xfff0 = 2493 & 0xfff0 = 2480.
  assert.equal(rig.state.shipBaseY, 2480);
  assert.equal(rig.state.shipPalette, 1);
  assert.equal(rig.state.propellersActive, 1);

  // Update 1: frame counter 1 triggers ship sound 0xBD; propellers step with delay 2 (3 updates/frame).
  stepShip(rig, 1);
  assert.equal(countCue(rig, CUE_SFX_BOMBER_SHIP), 1);
  assert.equal(rig.state.propellerFrame, 0);
  stepShip(rig, 2);
  assert.equal(rig.state.propellerFrame, 1);

  // Advance to update 1332: still swaying (X integer == 15708).
  stepShip(rig, 1329);
  const xAt1332 = aiz2ShipCameraX(rig.state);
  assert.equal(xAt1332, 15708);
  assert.equal(rig.state.shipCamY, add16(2480, (xAt1332 >> 2) & 15));

  // Update 1333: X integer drops to 15707 (< 15708), beginning climb out.
  // Fractional X at 1333 is 0xd800, so update 1334 stays at integer 15707 (0x5000) and 1335 drops to 15706.
  stepShip(rig, 1);
  assert.equal(aiz2ShipCameraX(rig.state), 15707);
  assert.equal(rig.state.shipCamY, 2480); // (15708 - 15707) >> 1 === 0
  stepShip(rig, 1);
  assert.equal(aiz2ShipCameraX(rig.state), 15707);
  assert.equal(rig.state.shipCamY, 2480);
  stepShip(rig, 1);
  assert.equal(aiz2ShipCameraX(rig.state), 15706);
  assert.equal(rig.state.shipCamY, 2481); // (15708 - 15706) >> 1 === 1

  // Advance to update 1573 (238 more updates): last climb update, X integer == 15580.
  stepShip(rig, 238);
  assert.equal(rig.state.shipPhase, SHIP_BOMBING);
  assert.equal(aiz2ShipCameraX(rig.state), 15580);
  assert.equal(rig.state.shipCamY, add16(2480, 64)); // (15708 - 15580) >> 1 === 64

  // Update 1574: X integer drops to 15579 (< 15580), transforming into the small escape ship.
  stepShip(rig, 1);
  assert.equal(rig.state.shipPhase, SHIP_SMALL_WAITING);
  assert.equal(rig.state.shipPalette, 2);
  assert.equal(aiz2SmallShipX(rig.state), 48);
  assert.equal(rig.state.treePhase, TREES_WAITING);
});

test('AB-2: bombs spawn at 421 and +wait+1, place in 16, arm in 6, fall 64 px in 33 updates, shake screen and spawn harmful fragments', () => {
  const rig = makeRig(CHARACTER_SONIC, 16800, 200);
  const tables = rig.core.aiz2BossTables;

  // Synthetic bomb script: 2 bombs with wait 32 and wait 19.
  const bombScript = new Uint8Array(10);
  writeWordBE(bombScript, 0, 32);
  writeWordBE(bombScript, 2, 16300);
  writeWordBE(bombScript, 4, 19);
  writeWordBE(bombScript, 6, 16252);
  writeWordBE(bombScript, 8, 0xffff);
  loadAiz2BombScript(tables, bombScript);

  // Synthetic fragment table: decreasing delays 7..0, alternating animations 0 and 1.
  const fragBytes = new Uint8Array(64);
  for (let i = 0; i < AIZ2_FRAGMENT_COUNT; i += 1) {
    const base = i << 3;
    writeWordBE(fragBytes, base, sub16(i << 2, 12));
    writeWordBE(fragBytes, base + 2, sub16(0, i));
    writeWordBE(fragBytes, base + 4, i & 1);
    writeWordBE(fragBytes, base + 6, sub16(7, i));
  }
  loadAiz2ExplosionFragments(tables, fragBytes);
  setAiz2FragmentAnimation(tables, 0, [0, 3, 4], [1, 1, 1]);
  setAiz2FragmentAnimation(tables, 1, [0, 4, 5], [1, 1, 1]);
  tables.shakeOffset[15] = -3;
  tables.shakeOffset[14] = 2;

  startAiz2BomberShip(rig.state, rig.core);
  // shipBaseY = (200 + 2288) & 0xfff0 = 2480; placed bomb world Y = 2688 - 2480 + 200 = 408.
  // Floor at 464 (56 px below 408) requires burying 8 px -> total fall >= 64 px (472).
  rig.terrain = flatFloor(464);

  stepShip(rig, 420);
  assert.equal(rig.state.bombPhase[0], BOMB_OFF, 'no bomb before update 421');

  // Update 421: Bomb 0 spawns in BOMB_PLACING at baseY 2656.
  stepShip(rig, 1);
  assert.equal(rig.state.bombPhase[0], BOMB_PLACING);
  assert.equal(rig.state.bombBaseY[0], 2656);
  assert.equal(rig.state.bombWorldX[0], aiz2ShipToWorldX(rig.state, rig.core, 16300));

  // 16 placing updates (422..437): baseY reaches 2688 and transitions to BOMB_ARMED.
  stepShip(rig, 15);
  assert.equal(rig.state.bombPhase[0], BOMB_PLACING);
  assert.equal(rig.state.bombBaseY[0], 2686);
  stepShip(rig, 1);
  assert.equal(rig.state.bombPhase[0], BOMB_ARMED);
  assert.equal(rig.state.bombBaseY[0], 2688);

  // 6 armed updates (438..443): emits 0x51 on the 6th and enters BOMB_FALLING.
  stepShip(rig, 5);
  assert.equal(rig.state.bombPhase[0], BOMB_ARMED);
  assert.equal(countCue(rig, CUE_SFX_MISSILE_THROW), 0);
  stepShip(rig, 1);
  assert.equal(rig.state.bombPhase[0], BOMB_FALLING);
  assert.equal(countCue(rig, CUE_SFX_MISSILE_THROW), 1);

  // Bomb 1 spawns on update 454 (421 + 32 + 1), which is 11 updates into Bomb 0's fall.
  stepShip(rig, 10); // update 453
  assert.equal(rig.state.bombPhase[1], BOMB_OFF);
  stepShip(rig, 1); // update 454
  assert.equal(rig.state.bombPhase[1], BOMB_PLACING);

  // Remaining 21 updates of Bomb 0's 32nd falling step (updates 455..475): 62 px fallen, dist = -6 > -8.
  stepShip(rig, 21);
  assert.equal(rig.state.bombPhase[0], BOMB_FALLING);
  assert.equal(positionToPixel(rig.state.bombYPos[0] ?? 0), add16(408, 62));

  // 33rd falling update (update 476): 66 px fallen (>= 64 px, dist = -10 <= -8) -> explodes!
  stepShip(rig, 1);
  assert.equal(rig.state.bombPhase[0], BOMB_OFF);
  assert.equal(rig.state.shakeTimer, 16);
  assert.equal(countCue(rig, CUE_SFX_MISSILE_EXPLODE), 1);
  for (let k = 0; k < AIZ2_FRAGMENT_COUNT; k += 1) assert.equal(rig.state.fragActive[k], 1);
  assert.equal(isAiz2FragmentHarmful(rig.state, 7), false, 'still waiting on initial delay 0');

  // Next update with repeatShiftX = 4: shakeTimer -> 15 (offset -3), fragment 7 delay -> -1 (active frame 0, harmful!),
  // and Sonic standing on fragment 7 takes damage.
  const frag7ExpectedX = sub16(rig.state.fragX[7] ?? 0, 4);
  const frag7Y = rig.state.fragY[7] ?? 0;
  placePlayer(rig.core, 0, frag7ExpectedX, frag7Y);
  rig.core.ringCount = 5;
  stepShip(rig, 1, 4);
  assert.equal(rig.state.shakeTimer, 15);
  assert.equal(rig.state.shakeOffset, -3);
  assert.equal(aiz2ShipToWorldY(rig.state, rig.core, 2688), sub16(add16(sub16(2688, rig.state.shipCamY), 200), 3));
  assert.equal(rig.state.fragX[7], frag7ExpectedX);
  assert.equal(isAiz2FragmentHarmful(rig.state, 7), true);
  assert.equal(rig.core.playerRoutine(0), 4, 'fragment harms vulnerable player during early frames');
  assert.equal(rig.core.ringCount, 0);

  // Advance fragment 7 to frame 5 (anim 1: harmful only while frame < 4 + 1 = 5).
  stepShip(rig, 4);
  assert.equal(rig.state.fragFrame[7], 5);
  assert.equal(isAiz2FragmentHarmful(rig.state, 7), false, 'frame 5 of anim 1 is no longer harmful');
});

test('AB-3: background trees follow 3/4 foreground scroll and small escape ship exits in 231 updates', () => {
  const rig = makeRig(CHARACTER_SONIC, 17500, 200);
  const treeBytes = new Uint8Array(10);
  writeWordBE(treeBytes, 0, 120);
  writeWordBE(treeBytes, 2, 0x0280);
  writeWordBE(treeBytes, 4, 160);
  writeWordBE(treeBytes, 6, 0x0380);
  writeWordBE(treeBytes, 8, 0xffff);
  loadAiz2TreeScript(rig.core.aiz2BossTables, treeBytes);

  startAiz2BomberShip(rig.state, rig.core);
  stepShip(rig, 1574);
  assert.equal(rig.state.shipPhase, SHIP_SMALL_WAITING);
  assert.equal(rig.state.treePhase, TREES_WAITING);
  assert.equal(rig.state.treeOriginCamX, 17500);

  // Below 17616: trees wait.
  rig.core.cameraXPos = sub16(TREE_START_CAMERA_X, 1);
  stepShip(rig, 1);
  assert.equal(rig.state.treePhase, TREES_WAITING);

  // At 17620 (>= 17616), scroll = 17620 - 17500 = 120: spawns tree 0 at X = 448 (not yet visible).
  rig.core.cameraXPos = 17620;
  stepShip(rig, 1);
  assert.equal(rig.state.treePhase, TREES_SPAWNING);
  assert.equal(rig.state.treeActive[0], 1);
  assert.equal(rig.state.treePriority[0], 0x0280);
  assert.equal(rig.state.treeX[0], TREE_START_X);
  assert.equal(isAiz2TreeVisible(rig.state, 0), false);

  // At 17660, scroll = 160: spawns tree 1 (finishing script -> TREES_SPAWNED), and tree 0 moved 40 px
  // of foreground scroll -> 40 - (40 >> 2) = 30 px left -> X = 418 (< 448, visible!).
  rig.core.cameraXPos = 17660;
  stepShip(rig, 1);
  assert.equal(rig.state.treePhase, TREES_SPAWNED);
  assert.equal(rig.state.treeActive[1], 1);
  assert.equal(rig.state.treePriority[1], 0x0380);
  assert.equal(rig.state.treeX[0], sub16(TREE_START_X, 30));
  assert.equal(isAiz2TreeVisible(rig.state, 0), true);

  // Small escape ship gate at camera X = 18032: gate update changes phase without moving.
  rig.core.cameraXPos = SMALL_SHIP_CAMERA_X;
  stepShip(rig, 1);
  assert.equal(rig.state.shipPhase, SHIP_SMALL_DECEL);
  assert.equal(aiz2SmallShipX(rig.state), 48);

  // Synthetic vector from spec: 231 motion updates from the first update after the camera gate.
  let enteredAccel = false;
  for (let u = 1; u <= 230; u += 1) {
    stepShip(rig, 1);
    if (rig.state.shipPhase === SHIP_SMALL_ACCEL) enteredAccel = true;
    assert.ok(aiz2SmallShipX(rig.state) < SMALL_SHIP_EXIT_X, `still inside screen at update ${u}`);
    assert.notEqual(rig.state.shipPhase, SHIP_DONE);
  }
  assert.equal(enteredAccel, true);
  stepShip(rig, 1); // 231st motion update
  assert.equal(rig.state.shipPhase, SHIP_DONE);
  assert.ok(aiz2SmallShipX(rig.state) >= SMALL_SHIP_EXIT_X);
  assert.equal(rig.state.passageDone, 1);
  assert.equal(rig.state.propellersActive, 0);
  assert.equal(rig.core.cameraMaxXPos, PASSAGE_CAMERA_MAX_X);
  assert.ok(countCue(rig, CUE_SFX_SIREN) >= 14);

  // Trees clear once camera reaches 18560.
  rig.core.cameraXPos = TREE_END_CAMERA_X;
  stepShip(rig, 1);
  assert.equal(rig.state.treePhase, TREES_CLEARED);
  assert.equal(rig.state.treeActive[0], 0);
  assert.equal(rig.state.treeActive[1], 0);
});

// ---------------------------------------------------------------------------------------------
// Section 2: Flame Boss — routes, arena lock, cycle, damage and flamethrowers
// ---------------------------------------------------------------------------------------------

test('AB-4: Flame Boss copies route constants, ignores the other route object $92, locks arena and waits 121 updates', () => {
  // Sonic route rejects Knuckles entry (16672, 1600) and accepts (18592, 448).
  const sonic = makeRig(CHARACTER_SONIC, sub16(BOSS_LOCK_X, 1), 346);
  assert.equal(armAiz2FlameBoss(sonic.state, sonic.core, 16672, 1600), false);
  assert.equal(sonic.state.bossRoutine, R_BOSS_IDLE);
  assert.equal(armAiz2FlameBoss(sonic.state, sonic.core, 18592, 448), true);
  assert.equal(sonic.state.route, AIZ2_ROUTE_SONIC_TAILS);
  assert.equal(sonic.state.lockX, BOSS_LOCK_X);
  assert.equal(sonic.state.baseX, BOSS_BASE_X);
  assert.equal(sonic.state.baseY, BOSS_BASE_Y);
  assert.equal(sonic.state.hp, BOSS_HP);
  assert.equal(sonic.state.buttonState, BUTTON_IDLE);
  assert.equal(sonic.state.buttonY, add16(BUTTON_Y, BUTTON_DROP));

  // 1 px before lockX: waits quietly.
  stepBoss(sonic, 1);
  assert.equal(sonic.state.bossRoutine, R_BOSS_WAIT_CAMERA);
  assert.equal(sonic.cues.length, 0);

  // At lockX (18560): locks camera, emits fade out, sets Boss_flag, waits 120->wins on 121st update.
  sonic.core.cameraXPos = BOSS_LOCK_X;
  stepBoss(sonic, 1);
  assert.equal(sonic.state.bossRoutine, R_BOSS_ARENA_WAIT);
  assert.equal(sonic.core.cameraMinXPos, BOSS_LOCK_X);
  assert.equal(sonic.core.cameraMaxXPos, BOSS_LOCK_X);
  assert.equal(sonic.state.bossFlag, 1);
  assert.equal(sonic.state.bossPaletteLoaded, 1);
  assert.deepEqual(sonic.cues, [CUE_FADE_OUT]);

  stepBoss(sonic, 120);
  assert.equal(sonic.state.bossRoutine, R_BOSS_ARENA_WAIT);
  stepBoss(sonic, 1); // 121st update
  assert.equal(sonic.state.bossRoutine, R_BOSS_APPEAR);
  assert.equal(sonic.state.currentMusic, CUE_MUS_FINAL_BOSS);
  assert.deepEqual(sonic.cues, [CUE_FADE_OUT, CUE_MUS_FINAL_BOSS, CUE_SFX_SPLASH]);

  // Knuckles route rejects Sonic entry (18592, 448), accepts (16672, 1600), and removes floor button.
  const knux = makeRig(CHARACTER_KNUCKLES, BOSS_LOCK_X_KNUCKLES, 1498);
  assert.equal(armAiz2FlameBoss(knux.state, knux.core, 18592, 448), false);
  assert.equal(armAiz2FlameBoss(knux.state, knux.core, 16672, 1600), true);
  assert.equal(knux.state.route, AIZ2_ROUTE_KNUCKLES);
  assert.equal(knux.state.lockX, BOSS_LOCK_X_KNUCKLES);
  assert.equal(knux.state.baseX, BOSS_BASE_X_KNUCKLES);
  assert.equal(knux.state.baseY, BOSS_BASE_Y_KNUCKLES);
  assert.equal(knux.state.buttonState, BUTTON_ABSENT);
});

test('AB-5: appear/entry/swing/arm/pause/vanish/fly cycle, camera opening on 1st flight only, and flight velocity vector', () => {
  const rig = makeRig(CHARACTER_SONIC, BOSS_LOCK_X, 346);
  // Start directly at landing spot 0 (18744, 464) to verify the exact spec flight vector to spot 4 (18816, 416).
  armAiz2FlameBoss(rig.state, rig.core, 18744, 464);
  stepBossUntil(rig, R_BOSS_APPEAR, 200);

  // 13 blink steps: alternates hidden (0x2B) and visible (0), then enters R_BOSS_ENTRY with collision active.
  let visibleSteps = 0;
  for (let s = 0; s < AIZ2_BLINK_STEPS; s += 1) {
    if (rig.state.hidden === 0) visibleSteps += 1;
    stepBoss(rig, 1);
  }
  assert.ok(visibleSteps > 0);
  assert.equal(rig.state.bossRoutine, R_BOSS_ENTRY);
  assert.equal(rig.state.hidden, 0);
  assert.equal(rig.state.collisionActive, 1);
  assert.equal(rig.state.topChildActive, 1);
  assert.equal(rig.state.facingLeft, 0, 'index 0 (< 8) faces right');

  // Entry animation (5 steps of delay 3 -> 5 * 4 = 20 updates) -> R_BOSS_SWING (32 updates).
  assert.equal(stepBossUntil(rig, R_BOSS_SWING, 50), 20);
  assert.equal(stepBossUntil(rig, R_BOSS_ARM_FIRST, 50), 32);
  assert.equal(rig.state.attackSignal, 1);
  assert.equal(rig.state.positionIndex, 4);
  assert.equal(rig.state.signal1, 0);

  // First pass: 48 updates in ARM_FIRST -> signal1 = 1 -> 144 updates in ARM_HOLD -> 64 updates in PAUSE.
  assert.equal(stepBossUntil(rig, R_BOSS_ARM_HOLD, 80), 48);
  assert.equal(rig.state.signal1, 1);
  assert.equal(stepBossUntil(rig, R_BOSS_PAUSE, 200), 144);
  assert.equal(rig.state.yVel, 0);
  assert.equal(rig.state.collisionActive, 1, 'remains vulnerable during pause');
  assert.equal(stepBossUntil(rig, R_BOSS_VANISH, 100), 64);
  assert.equal(rig.state.attackSignal, 0);
  assert.equal(rig.state.collisionActive, 0);

  // Force the RNG so nextCoreRandom & 0x0c === 0 -> from positionIndex 0 (set below) it would collide and pick 4!
  rig.state.positionIndex = 0;
  rig.state.xPos = pixelToPosition(aiz2LandingX(rig.state, 0)); // 18744
  rig.state.yPos = pixelToPosition(aiz2LandingY(rig.state, 0)); // 464
  // Find a seed whose xorshift draw has (draw & 0x0c) === 4 (landing spot 4: 18816, 416).
  rig.core.rngSeed = 4; // 4 ^ (4<<13) = 32772; ^(>>>17)=32772; ^(<<5)=1048708; & 0x0c === 4!
  assert.equal(stepBossUntil(rig, R_BOSS_FLY, 30), AIZ2_BLINK_STEPS);
  assert.equal(rig.state.hidden, 1);
  assert.equal(rig.state.topChildActive, 0);
  assert.equal(rig.state.vanishCount, 1);
  assert.equal(rig.state.positionIndex, 4);
  // Spec vector: from (18744, 464) to (18816, 416) -> dx = +72, dy = -48 -> xVel = 144, yVel = -96!
  assert.equal(rig.state.xVel, 144);
  assert.equal(rig.state.yVel, -96);
  assert.equal(rig.state.facingLeft, 0);

  // 128 flight updates: opens cameraMinXPos to baseX (18656) and cameraMaxXPos by +256 (18560 + 256 = 18816).
  assert.equal(stepBossUntil(rig, R_BOSS_APPEAR, 150), 128);
  assert.equal(aiz2BossPixelX(rig.state), 18816);
  assert.equal(aiz2BossPixelY(rig.state), 416);
  assert.equal(rig.core.cameraMinXPos, BOSS_BASE_X);
  assert.equal(rig.core.cameraMaxXPos, add16(BOSS_LOCK_X, 256));

  // Second pass uses 192 updates in ARM_HOLD (no ARM_FIRST) and 2nd flight does NOT move camera bounds.
  stepBossUntil(rig, R_BOSS_SWING, 60);
  assert.equal(stepBossUntil(rig, R_BOSS_ARM_HOLD, 50), 32);
  assert.equal(stepBossUntil(rig, R_BOSS_PAUSE, 250), 192);
  stepBossUntil(rig, R_BOSS_FLY, 100);
  const maxBeforeSecondFlight = rig.core.cameraMaxXPos;
  stepBossUntil(rig, R_BOSS_APPEAR, 150);
  assert.equal(rig.core.cameraMaxXPos, maxBeforeSecondFlight, '2nd flight leaves camera bounds untouched');

  // Knuckles 2nd pass hold lasts 256 updates instead of 192.
  const knux = bootVulnerableBoss(CHARACTER_KNUCKLES);
  knux.state.vanishCount = 1;
  stepBossUntil(knux, R_BOSS_SWING, 50);
  stepBossUntil(knux, R_BOSS_ARM_HOLD, 50);
  assert.equal(stepBossUntil(knux, R_BOSS_PAUSE, 300), 256);
});

test('AB-6: 8-hit life, bounce, 32-update flash, frame-0 re-arm quirk, Insta-Shield, Knuckles glide and Tails cone', () => {
  const rig = bootVulnerableBoss(CHARACTER_SONIC);
  // Make entryAnimFrame[0] = 0 so mappingFrame is 0 when the flash expires.
  rig.state.bossRoutine = R_BOSS_PAUSE;
  rig.state.wait = 200;
  rig.state.mappingFrame = 0;

  placeRollingAttacker(rig, 0);
  stepBoss(rig, 1);
  assert.equal(rig.state.hp, 7);
  assert.equal(rig.state.collisionActive, 0);
  assert.equal(rig.core.playerXVel(0), -0x0200);
  assert.equal(rig.core.playerYVel(0), -0x0300);
  assert.equal(rig.core.playerGroundVel(0), -0x0400);

  // Next update starts the 32-update flash and plays 0x6E; first frame is light (flashTimer === 31).
  placePlayer(rig.core, 0, 100, 300);
  stepBoss(rig, 1);
  assert.equal(rig.state.flashing, 1);
  assert.equal(rig.state.flashTimer, 31);
  assert.equal(isAiz2BossFlashLight(rig.state), true);
  assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 1);

  stepBoss(rig, 1);
  assert.equal(isAiz2BossFlashLight(rig.state), false, 'even flashTimer uses normal colors');

  // After 30 more updates (32 updates of stepDamage total), flash ends and mappingFrame === 0 restores collision!
  stepBoss(rig, 29);
  assert.equal(rig.state.collisionActive, 0);
  stepBoss(rig, 1);
  assert.equal(rig.state.flashing, 0);
  assert.equal(rig.state.collisionActive, 1);
  assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 1);

  // Non-zero mappingFrame quirk: if mappingFrame !== 0 when flash ends, collision stays off and flash repeats without HP loss!
  rig.state.mappingFrame = 2;
  placeRollingAttacker(rig, 0);
  stepBoss(rig, 1); // hit -> hp = 6
  placePlayer(rig.core, 0, 100, 300);
  stepBoss(rig, 32); // 1st 32-update flash expires while mappingFrame === 2
  assert.equal(rig.state.hp, 6);
  assert.equal(rig.state.collisionActive, 0, 'collision withheld while mappingFrame !== 0');
  stepBoss(rig, 1); // restarts another 32-update flash + 0x6E without losing HP!
  assert.equal(rig.state.hp, 6);
  assert.equal(rig.state.flashTimer, 31);
  assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 3);
  rig.state.mappingFrame = 0;
  stepBoss(rig, 31);
  assert.equal(rig.state.collisionActive, 1, 'restored once mappingFrame returns to 0');

  // Insta-Shield expanded 24x24 reach (dx = 36 > 8+16=24, <= 24+16=40) hits without hurting Sonic.
  const bx = aiz2BossPixelX(rig.state);
  const by = aiz2BossPixelY(rig.state);
  placePlayer(rig.core, 0, add16(bx, 36), by, CHARACTER_SONIC);
  rig.core.setPlayerStatus(0, STATUS_IN_AIR);
  rig.core.setPlayerDoubleJumpFlag(0, 1);
  rig.core.ringCount = 5;
  stepBoss(rig, 1);
  assert.equal(rig.state.hp, 5);
  assert.equal(rig.core.playerRoutine(0), 2);

  // Plain touch without attack hurts player and leaves boss HP intact.
  const plain = bootVulnerableBoss(CHARACTER_SONIC);
  placePlayer(plain.core, 0, aiz2BossPixelX(plain.state), aiz2BossPixelY(plain.state));
  plain.core.ringCount = 4;
  stepBoss(plain, 1);
  assert.equal(plain.state.hp, BOSS_HP);
  assert.equal(plain.core.playerRoutine(0), 4);
  assert.equal(plain.core.ringCount, 0);

  // Knuckles glide hits boss and transitions doubleJumpFlag 1 -> 2.
  const glide = bootVulnerableBoss(CHARACTER_KNUCKLES);
  placePlayer(glide.core, 0, aiz2BossPixelX(glide.state), aiz2BossPixelY(glide.state), CHARACTER_KNUCKLES);
  glide.core.setPlayerStatus(0, STATUS_IN_AIR);
  glide.core.setPlayerDoubleJumpFlag(0, 1);
  stepBoss(glide, 1);
  assert.equal(glide.state.hp, sub16(BOSS_HP, 1));
  assert.equal(glide.core.playerDoubleJumpFlag(0), 2);

  // Tails propeller hits from below (boss above Tails -> inside cone) and hurts from above.
  const tails = bootVulnerableBoss(CHARACTER_TAILS);
  placePlayer(tails.core, 0, aiz2BossPixelX(tails.state), add16(aiz2BossPixelY(tails.state), 12), CHARACTER_TAILS);
  tails.core.setPlayerStatus(0, STATUS_IN_AIR);
  tails.core.setPlayerDoubleJumpFlag(0, 1);
  stepBoss(tails, 1);
  assert.equal(tails.state.hp, sub16(BOSS_HP, 1));
});

test('AB-7: flamethrowers stagger by 80 updates, Knuckles fires double bursts, diagonal fireballs crawl on floor, vertical cross terrain, and Fire Shield blocks both', () => {
  // Sonic at landing index 0: diagonal fireball crawls along the floor.
  const diag = bootVulnerableBoss(CHARACTER_SONIC);
  diag.terrain = flatFloor(500);
  diag.state.bossRoutine = R_BOSS_PAUSE;
  diag.state.wait = 400;
  diag.state.positionIndex = 0;
  diag.state.xPos = pixelToPosition(aiz2LandingX(diag.state, 0)); // 18744
  diag.state.yPos = pixelToPosition(aiz2LandingY(diag.state, 0)); // 464
  diag.state.attackSignal = 1;

  // Update 1 latches signal: launcher 0 -> RISE, launcher 1 -> PREWAIT (79 -> 80 updates).
  stepBoss(diag, 1);
  assert.equal(diag.state.launcherPhase[0], LAUNCHER_RISE);
  assert.equal(diag.state.launcherPhase[1], LAUNCHER_PREWAIT);

  // 8 more updates -> launcher 0 bursts nozzle 0 and enters COOLDOWN (1 burst for Sonic).
  stepBoss(diag, 8);
  assert.equal(diag.state.nozzleActive[0], 1);
  assert.equal(diag.state.launcherPhase[0], LAUNCHER_COOLDOWN_PHASE);

  // Nozzle fire damage (stand 12 px left of nozzle so we touch only the nozzle, outside the boss hull):
  // Fire Shield cancels it; unshielded takes damage.
  const nx = diag.state.nozzleX[0] ?? 0;
  const ny = diag.state.nozzleY[0] ?? 0;
  placePlayer(diag.core, 0, sub16(nx, 12), ny);
  diag.core.ringCount = 5;
  diag.core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_FIRE_SHIELD);
  stepBoss(diag, 1);
  assert.equal(diag.core.playerRoutine(0), 2);
  assert.equal(diag.core.ringCount, 5);

  diag.core.setPlayerStatusSecondary(0, 0);
  stepBoss(diag, 1);
  assert.equal(diag.core.playerRoutine(0), 4);
  placePlayer(diag.core, 0, 100, 300);

  // Remaining 18 nozzle updates -> spawns diagonal fireball (xVel = +0x300, yVel = +0x300) + 0x4D.
  stepBoss(diag, 18);
  assert.equal(diag.state.nozzleActive[0], 0);
  assert.equal(diag.state.fireballActive[0], 1);
  assert.equal(diag.state.fireballXVel[0], 0x0300);
  assert.equal(diag.state.fireballYVel[0], 0x0300);
  assert.equal(countCue(diag, CUE_SFX_PROJECTILE), 1);

  // Step until fireball reaches floor 500: starts crawling (yVel === 0, crawling === 1) and leaves trails.
  stepBoss(diag, 12);
  assert.equal(diag.state.fireballCrawling[0], 1);
  assert.equal(diag.state.fireballYVel[0], 0);
  assert.equal(diag.state.trailActive[0], 1);

  // Fire Shield also cancels fireball touch.
  placePlayer(
    diag.core,
    0,
    positionToPixel(diag.state.fireballXPos[0] ?? 0),
    positionToPixel(diag.state.fireballYPos[0] ?? 0),
  );
  diag.core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_FIRE_SHIELD);
  diag.core.ringCount = 3;
  stepBoss(diag, 1);
  assert.equal(diag.core.playerRoutine(0), 2);

  // Launcher 1 finishes its 80-update prewait + 8-update rise on update 89 after attackSignal!
  // We have run 1 + 8 + 1 + 1 + 18 + 12 + 1 = 42 updates so far; 47 more reaches update 89.
  stepBoss(diag, 46);
  assert.equal(diag.state.launcherPhase[1], LAUNCHER_RISE);
  stepBoss(diag, 1);
  assert.equal(diag.state.launcherPhase[1], LAUNCHER_COOLDOWN_PHASE);
  assert.equal(countCue(diag, CUE_SFX_PROJECTILE), 1);

  // Vertical fireball at positionIndex 4 (xVel = 0, yVel = 0x400) crosses terrain without crawling,
  // and disappears on its 160th update.
  const vert = bootVulnerableBoss(CHARACTER_SONIC);
  vert.terrain = flatFloor(430);
  vert.state.bossRoutine = R_BOSS_PAUSE;
  vert.state.wait = 500;
  vert.state.positionIndex = 4;
  vert.state.xPos = pixelToPosition(aiz2LandingX(vert.state, 4));
  vert.state.yPos = pixelToPosition(aiz2LandingY(vert.state, 4)); // 416
  vert.state.attackSignal = 1;
  stepBoss(vert, 29); // 1 latch + 8 rise + 20 nozzle -> fireball active!
  assert.equal(vert.state.fireballActive[0], 1);
  assert.equal(vert.state.fireballXVel[0], 0);
  assert.equal(vert.state.fireballYVel[0], 0x0400);
  stepBoss(vert, 20); // well below floorY 430
  assert.equal(vert.state.fireballCrawling[0], 0);
  assert.ok(positionToPixel(vert.state.fireballYPos[0] ?? 0) > 480, 'vertical fireball crosses floor');
  stepBoss(vert, 139); // 159th fireball update: still alive (life === 0)
  assert.equal(vert.state.fireballActive[0], 1);
  stepBoss(vert, 1); // 160th fireball update: gone!
  assert.equal(vert.state.fireballActive[0], 0);

  // Knuckles route fires TWO bursts separated by 48 updates (LAUNCHER_BURST_GAP = 47).
  const knux = bootVulnerableBoss(CHARACTER_KNUCKLES);
  knux.state.bossRoutine = R_BOSS_PAUSE;
  knux.state.wait = 400;
  knux.state.attackSignal = 1;
  stepBoss(knux, 9); // 1st burst on launcher 0
  assert.equal(knux.state.launcherPhase[0], LAUNCHER_GAP);
  assert.equal(knux.state.launcherBursts[0], 1);
  stepBoss(knux, 47);
  assert.equal(knux.state.launcherPhase[0], LAUNCHER_GAP);
  stepBoss(knux, 1); // 48th update after 1st burst -> 2nd burst -> COOLDOWN!
  assert.equal(knux.state.launcherPhase[0], LAUNCHER_COOLDOWN_PHASE);
  assert.equal(knux.state.launcherBursts[0], 2);
});

// ---------------------------------------------------------------------------------------------
// Sections 3, 4 & 5: Defeat, Knuckles cutscene + button, Knuckles route, AIZ2 -> HCZ1
// ---------------------------------------------------------------------------------------------

function defeatFlameBoss(character: number): BossRig {
  const rig = bootVulnerableBoss(character);
  rig.state.bossRoutine = R_BOSS_PAUSE;
  rig.state.wait = 200;
  rig.state.hp = 1;
  rig.state.attackSignal = 1;
  stepBoss(rig, 9); // active nozzle present when defeated
  assert.equal(rig.state.nozzleActive[0], 1);
  placeRollingAttacker(rig, 0);
  stepBoss(rig, 1); // spends last HP
  placePlayer(rig.core, 0, rig.state.baseX, add16(rig.state.baseY, 32), character);
  stepBoss(rig, 1); // beginDefeat runs
  return rig;
}

test('AB-8: 8th hit stops HUD clock, clears Boss_flag and active nozzles, spawns 6 debris, requests capsule and waits for results', () => {
  const rig = defeatFlameBoss(CHARACTER_SONIC);
  assert.equal(isAiz2BossDefeated(rig.state), true);
  assert.equal(rig.state.bossRoutine, R_BOSS_DEFEATED);
  assert.equal(rig.state.hudTimerStopped, 1);
  assert.equal(rig.state.hidden, 1);
  assert.equal(rig.state.bossFlag, 0);
  assert.equal(rig.state.signal2, 1);
  assert.equal(rig.state.capsuleRequested, 1);
  assert.equal(rig.state.awaitingResults, 1);
  assert.equal(rig.state.nozzleActive[0], 0);
  assert.equal(rig.state.launcherPhase[0], LAUNCHER_IDLE);
  for (let i = 0; i < 6; i += 1) assert.equal(rig.state.debrisActive[i], 1);

  // Stays in R_BOSS_DEFEATED until the results screen lowers awaitingResults.
  stepBoss(rig, 30);
  assert.equal(rig.state.bossRoutine, R_BOSS_DEFEATED);

  releaseAiz2BossResults(rig.state);
  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_RUN);
  assert.equal(rig.state.musicRestoreRequests, 1);
  assert.equal(rig.core.ctrl1Locked, 1);
  assert.equal(rig.state.cameraMaxXTarget, 19000); // 18656 + 344
});

test('AB-9: Sonic/Tails post-results run spawns Cutscene Knuckles + solid block, button unlocks player and opens camera Y to 4096, and Y >= 832 loads HCZ1', () => {
  const rig = defeatFlameBoss(CHARACTER_TAILS);
  // Floor at Y = 400 supports Cutscene Knuckles (381 + 19 = 400).
  rig.terrain = flatFloor(400);
  releaseAiz2BossResults(rig.state);
  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_RUN);

  // Before X = 19160 (18656 + 504): holds CTRL_RIGHT and expands cameraMaxXPos up to 19000.
  placePlayer(rig.core, 0, 19159, 360, CHARACTER_TAILS);
  stepBoss(rig, 60);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_RUN);
  assert.equal(rig.core.ctrl1HeldLogical, CTRL_RIGHT);
  assert.equal(rig.core.cameraMaxXPos, 19000);

  // At X = 19160: stops player, spawns Cutscene Knuckles at (19342, 381) + solid block at (19208, 376), plays 0x1F.
  rig.core.setPlayerXPos(0, pixelToPosition(19160));
  rig.core.setPlayerXVel(0, 0x0300);
  rig.core.setPlayerGroundVel(0, 0x0300);
  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_CUTSCENE);
  assert.equal(rig.core.playerXVel(0), 0);
  assert.equal(rig.core.playerGroundVel(0), 0);
  assert.equal(positionToPixel(rig.state.knuxX), KNUX_START_X);
  assert.equal(positionToPixel(rig.state.knuxY), KNUX_START_Y);
  assert.equal(rig.state.knuxFacingLeft, 1);
  assert.equal(rig.state.currentMusic, CUE_MUS_KNUCKLES);
  assert.equal(rig.state.cutscenePaletteLoaded, 1);
  assert.equal(rig.state.blockActive, 1);
  assert.equal(countCue(rig, CUE_MUS_KNUCKLES), 1);

  // Solid block child at (19208, 376) supports player 1 standing on top of it.
  placePlayer(rig.core, 0, BLOCK_X, sub16(BLOCK_Y, 46), CHARACTER_TAILS);
  rig.core.setPlayerYVel(0, 0x0100);
  rig.core.setPlayerStatus(0, STATUS_IN_AIR);

  // Cutscene Knuckles: waits 120 updates -> walks left 2 px/update down to 19260 (41 updates) -> stands 96 updates.
  stepBoss(rig, 120);
  assert.equal(rig.state.knuxPhase, KNUX_WALKING);
  assert.equal(rig.core.ctrl1HeldLogical, CTRL_UP, 'player 1 holds UP while locked');
  assert.equal(rig.state.tailsAssistTimer, 5);
  assert.ok((rig.core.playerStatus(0) & STATUS_ON_OBJECT) !== 0 || rig.state.blockStanding === 1);

  stepBoss(rig, 41);
  assert.equal(positionToPixel(rig.state.knuxX), KNUX_WALK_LIMIT);
  stepBoss(rig, 1); // 19260 - 2 < 19260 -> turns right, pose 0x1C, stands 96 updates
  assert.equal(rig.state.knuxPhase, KNUX_STANDING);
  assert.equal(rig.state.knuxFacingLeft, 0);
  assert.equal(rig.state.knuxFrame, KNUX_STAND_FRAME);

  stepBoss(rig, 96);
  // Jumping: presses button at (19224, 397), ricochets once on floor, then lands on 2nd floor contact.
  let ricocheted = false;
  for (let u = 0; u < 120 && rig.state.knuxPhase !== KNUX_LANDED; u += 1) {
    stepBoss(rig, 1);
    if (rig.state.knuxTouches === 1) ricocheted = true;
  }
  assert.equal(ricocheted, true, 'first floor contact ricochets both velocities');
  assert.equal(rig.state.knuxPhase, KNUX_LANDED);
  assert.equal(rig.state.knuxFrame, KNUX_STAND_FRAME);
  assert.equal(rig.state.buttonState, BUTTON_PRESSED);
  assert.equal(rig.core.ctrl1Locked, 0, 'button subtype 0 unlocks player 1');
  assert.equal(rig.state.cameraMaxYTarget, END_CAMERA_MAX_Y_TARGET);
  assert.ok(rig.core.cameraMaxYPos > 346, 'bottom camera bound expands downward');

  // Fall threshold for Sonic/Tails: 346 + 486 = 832.
  rig.core.setPlayerYPos(0, pixelToPosition(831));
  stepBoss(rig, 1);
  assert.equal(rig.state.transitionRequested, 0);
  rig.core.setPlayerYPos(0, pixelToPosition(832));
  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_DONE);
  assert.equal(rig.state.transitionRequested, 1);
  assert.equal(rig.core.currentZone, HCZ1_ZONE);
  assert.equal(rig.core.currentAct, HCZ1_ACT);
  assert.equal(rig.core.apparentZone, HCZ1_ZONE);
  assert.equal(rig.core.apparentAct, HCZ1_ACT);
  assert.equal(rig.core.restartLevelFlag, 1);
});

test('AB-10: Knuckles playable route skips cutscene/button, runs to 17240, holds C to jump without gliding, locks pose 0xCB at apex, and loads HCZ1 at Y >= 1984', () => {
  const rig = defeatFlameBoss(CHARACTER_KNUCKLES);
  rig.terrain = flatFloor(1620);
  releaseAiz2BossResults(rig.state);
  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_RUN);
  assert.equal(rig.state.cameraMaxXTarget, 17080); // 16736 + 344

  // Run threshold for Knuckles: 16736 + 504 = 17240.
  placePlayer(rig.core, 0, 17240, 1601, CHARACTER_KNUCKLES);
  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_JUMP);
  assert.equal(rig.state.knuxPhase, 0, 'no cutscene Knuckles on Knuckles route');
  assert.equal(rig.state.buttonState, BUTTON_ABSENT);

  // First END_JUMP update presses C once; subsequent updates hold C without re-pressing so Knuckles never glides.
  stepBoss(rig, 1);
  assert.equal(rig.core.ctrl1HeldLogical, CTRL_BUTTON_C);
  assert.equal(rig.core.ctrl1PressedLogical, CTRL_BUTTON_C);

  // Step player physics with locked logical jump input: Knuckles jumps into the air with yVel < 0.
  rig.core.ctrl1Locked = 1;
  stepPlayerFrame(rig.core, 0, rig.terrain);
  assert.ok((rig.core.playerStatus(0) & STATUS_IN_AIR) !== 0);
  assert.ok(rig.core.playerYVel(0) < 0);

  stepBoss(rig, 1);
  assert.equal(rig.state.bossRoutine, R_BOSS_END_JUMP);
  assert.equal(rig.core.ctrl1HeldLogical, CTRL_BUTTON_C);
  assert.equal(rig.core.ctrl1PressedLogical, 0, 'not re-pressed in air');

  // Advance until Knuckles reaches the jump apex (yVel >= 0) -> locks fall pose 0xCB and opens camera Y to 4096.
  for (let u = 0; u < 40 && rig.state.bossRoutine === R_BOSS_END_JUMP; u += 1) {
    stepPlayerFrame(rig.core, 0, rig.terrain);
    stepBoss(rig, 1);
  }
  assert.equal(rig.state.bossRoutine, R_BOSS_END_FALL);
  assert.equal(rig.core.playerMappingFrame(0), KNUCKLES_FALL_FRAME);
  assert.equal(rig.core.playerDoubleJumpFlag(0), 0, 'never entered glide');
  assert.equal(rig.state.cameraMaxYTarget, END_CAMERA_MAX_Y_TARGET);

  // R_BOSS_END_FALL applies 0x38 gravity directly until Y >= 1984 (1498 + 486).
  rig.core.setPlayerYPos(0, pixelToPosition(1980));
  rig.core.setPlayerYVel(0, 0x0200);
  stepBoss(rig, 1);
  assert.equal(rig.state.transitionRequested, 0);
  stepBoss(rig, 2);
  assert.equal(rig.state.bossRoutine, R_BOSS_DONE);
  assert.equal(rig.state.transitionRequested, 1);
  assert.equal(rig.core.currentZone, HCZ1_ZONE);
  assert.equal(rig.core.currentAct, HCZ1_ACT);
  assert.equal(rig.core.restartLevelFlag, 1);
});
