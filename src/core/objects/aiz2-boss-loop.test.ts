// Loop integration, legacy 256B snapshot parity, versioned snapshot/restore, and per-frame hash
// determinism suite for the AIZ2 boss core (docs/specs/objects/aiz2-boss.md).
// Strict 32-bit fixed-point rules apply in src/core/**/*.ts (no *, /, %, or fractional literals).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { add16, pixelToPosition, positionToPixel, sub16 } from '../fixed/index.ts';
import { initPlayerState, respawnPlayerAtCheckpoint, stepPlayerFrame, type PlayerTerrainCollision } from '../player/modes.ts';
import { stepLevelClock } from '../player/water-and-damage.ts';
import {
  AIZ2_BOSS_CUE_RING_SIZE,
  AIZ2_BOSS_SNAPSHOT_SIZE,
  AIZ2_BOSS_STATE_VERSION,
  createAiz2BossState,
  drainAiz2BossCues,
  hashAiz2BossState,
  isAiz2BossActive,
  pushAiz2BossCue,
  resetAiz2BossState,
} from '../state/aiz2-boss-state.ts';
import { activateAiz2, updateAiz2CameraBounds } from '../state/aiz2-events.ts';
import { CoreState } from '../state/core-state.ts';
import { activateHcz1, HCZ1_INITIAL_WATER } from '../state/hcz1-events.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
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
  STATUS_ROLLING,
} from '../state/types.ts';
import { SHIP_BOMBING, SHIP_IDLE } from './aiz2-bomber-ship.ts';
import { AIZ2_SHIP_CAMERA_PHASE, armAiz2EndBossEntry, stepAiz2Boss } from './aiz2-boss.ts';
import {
  BOSS_LOCK_X,
  BOSS_LOCK_X_KNUCKLES,
  R_BOSS_ARENA_WAIT,
  R_BOSS_DEFEATED,
  R_BOSS_DONE,
  R_BOSS_IDLE,
  R_BOSS_WAIT_CAMERA,
  aiz2BossPixelX,
  aiz2BossPixelY,
  releaseAiz2BossResults,
} from './aiz2-end-boss.ts';
import {
  OBJECT_ID_AIZ2_END_BOSS,
  createStageObjectsState,
  getStageObjectHandler,
  stepStageObjects,
  type StageObjectPlacement,
  type StageTerrainCollision,
} from './stage-objects.ts';

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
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

function makeScene(placements: readonly StageObjectPlacement[] = [], character = CHARACTER_SONIC) {
  const core = new CoreState();
  initPlayerState(core, 0, 200, 300, undefined, character);
  const objects = createStageObjectsState(placements);
  function step(terrain?: StageTerrainCollision): void {
    stepStageObjects(objects, core, core.cameraXPos, core.cameraYPos, core.levelFrameCounter, 0, undefined, terrain);
  }
  return { core, objects, step };
}

test('AL-1: stage object $92 is registered, inactive outside AIZ2, auto-starts Bomber Ship at phase 7 for Sonic/Tails only, and arms matching route', () => {
  assert.equal(typeof getStageObjectHandler(OBJECT_ID_AIZ2_END_BOSS), 'function');

  // Outside AIZ2 (AIZ1: zone 0, act 0): both facade helpers are no-ops.
  const aiz1 = makeScene([{ id: OBJECT_ID_AIZ2_END_BOSS, x: 18592, y: 448, subtype: 0, hflip: false, vflip: false }]);
  aiz1.core.cameraXPos = BOSS_LOCK_X;
  aiz1.core.aiz2.cameraPhase = AIZ2_SHIP_CAMERA_PHASE;
  assert.equal(armAiz2EndBossEntry(aiz1.core, 18592, 448), false);
  stepAiz2Boss(aiz1.core);
  aiz1.step();
  assert.equal(aiz1.core.aiz2Boss.shipPhase, SHIP_IDLE);
  assert.equal(aiz1.core.aiz2Boss.bossRoutine, R_BOSS_IDLE);

  // In AIZ2 with Sonic: reaching X >= 0x4160 sets cameraPhase = 7 -> stepStageObjects auto-starts Bomber Ship,
  // and reaching the $92 window arms the Sonic/Tails boss while ignoring Knuckles's $92 entry.
  const sonicAiz2 = makeScene([
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 16672, y: 1600, subtype: 0, hflip: false, vflip: false },
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 18592, y: 448, subtype: 0, hflip: false, vflip: false },
  ], CHARACTER_SONIC);
  activateAiz2(sonicAiz2.core, 'direct');
  sonicAiz2.core.cameraXPos = 0x4160;
  updateAiz2CameraBounds(sonicAiz2.core);
  assert.equal(sonicAiz2.core.aiz2.cameraPhase, AIZ2_SHIP_CAMERA_PHASE);
  sonicAiz2.step();
  assert.equal(sonicAiz2.core.aiz2Boss.shipPhase, SHIP_BOMBING);
  assert.equal(sonicAiz2.core.aiz2Boss.bossRoutine, R_BOSS_IDLE, 'Knuckles $92 at 16672 ignored by Sonic');

  sonicAiz2.core.cameraXPos = 18500;
  sonicAiz2.step();
  assert.equal(sonicAiz2.core.aiz2Boss.bossRoutine, R_BOSS_WAIT_CAMERA);

  // In AIZ2 with Knuckles: Bomber Ship never auto-starts, and Knuckles's $92 at 16672 arms.
  const knuxAiz2 = makeScene([
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 16672, y: 1600, subtype: 0, hflip: false, vflip: false },
  ], CHARACTER_KNUCKLES);
  activateAiz2(knuxAiz2.core, 'direct');
  knuxAiz2.core.aiz2.cameraPhase = AIZ2_SHIP_CAMERA_PHASE;
  knuxAiz2.core.cameraXPos = BOSS_LOCK_X_KNUCKLES;
  knuxAiz2.step();
  assert.equal(knuxAiz2.core.aiz2Boss.shipPhase, SHIP_IDLE);
  assert.equal(knuxAiz2.core.aiz2Boss.bossRoutine, R_BOSS_ARENA_WAIT);
});

test('AL-2: Flame Boss defeat freezes HUD timer at 9:59:59, checkpoint respawn resets boss on death, and HCZ1 transition survives until activateHcz1', () => {
  const { core, step } = makeScene([
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 18592, y: 448, subtype: 0, hflip: false, vflip: false },
  ]);
  activateAiz2(core, 'direct');
  core.cameraXPos = BOSS_LOCK_X;
  for (let i = 0; i < 140; i += 1) step();
  assert.equal(core.aiz2Boss.collisionActive, 1);

  // Defeat on 9:59:58 -> advances one tick before defeat, then freezes at 9:59:59 without Time Over.
  core.aiz2Boss.hp = 1;
  core.setPlayerXPos(0, core.aiz2Boss.xPos);
  core.setPlayerYPos(0, core.aiz2Boss.yPos);
  core.setPlayerStatus(0, STATUS_ROLLING);
  core.setPlayerAnim(0, 2);
  core.timerMinute = 9;
  core.timerSecond = 59;
  core.timerFrame = 58;
  stepLevelClock(core, 0); // 9:59:59
  step(); // spends last hit
  core.setPlayerXPos(0, pixelToPosition(BOSS_LOCK_X));
  step(); // beginDefeat -> hudTimerStopped = 1
  assert.equal(core.aiz2Boss.hudTimerStopped, 1);

  for (let i = 0; i < 45; i += 1) {
    stepPlayerFrame(core, 0);
    step();
  }
  assert.deepEqual([core.timerMinute, core.timerSecond, core.timerFrame], [9, 59, 59]);
  assert.equal(core.timeOverFlag, 0);

  // Normal checkpoint respawn (transitionRequested === 0) clears aiz2Boss back to idle.
  const snapActive = new CoreState();
  snapActive.restore(core.snapshot());
  respawnPlayerAtCheckpoint(snapActive, 0);
  assert.equal(isAiz2BossActive(snapActive.aiz2Boss), false);

  // When transitionRequested === 1 (fall into HCZ1), respawnPlayerAtCheckpoint preserves the signal,
  // and activateHcz1 consumes it cleanly into Zone 1 Act 0.
  releaseAiz2BossResults(core.aiz2Boss);
  step();
  core.setPlayerXPos(0, pixelToPosition(19160));
  step();
  core.ctrl1Locked = 0;
  core.setPlayerYPos(0, pixelToPosition(832));
  step();
  assert.equal(core.aiz2Boss.transitionRequested, 1);
  assert.equal(core.restartLevelFlag, 1);

  respawnPlayerAtCheckpoint(core, 0);
  assert.equal(core.aiz2Boss.transitionRequested, 1, 'preserved across checkpoint respawn helper');

  activateHcz1(core);
  assert.equal(core.currentZone, 1);
  assert.equal(core.currentAct, 0);
  assert.equal(core.waterLevel, HCZ1_INITIAL_WATER);
  assert.equal(core.aiz2Boss.transitionRequested, 0);
  assert.equal(isAiz2BossActive(core.aiz2Boss), false);
});

test('AL-3: idle CoreState preserves exact 256-byte legacy snapshot; active aiz2Boss round-trips state, ring-wrapped cues, and replay digests', () => {
  // 1. Idle in AIZ1: exact 256B legacy snapshot preserved byte-for-byte.
  const idle = makeScene();
  const reference = new CoreState();
  initPlayerState(reference, 0, 200, 300, undefined, CHARACTER_SONIC);
  for (let f = 0; f < 60; f += 1) {
    stepPlayerFrame(idle.core, 0);
    idle.step();
    stepPlayerFrame(reference, 0);
    const snap = idle.core.snapshot();
    assert.equal(snap.byteLength, 256);
    assert.deepEqual(snap, reference.bytes);
  }
  const idleCheckpoint = idle.core.snapshot().slice();

  // 2. Active in AIZ2: snapshot appends AIZ2_BOSS_SNAPSHOT_SIZE, round-trips state and wrapped cue ring,
  //    rejects unknown version, and restoring idle 256B snapshot clears the active boss.
  const a = makeScene([
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 18592, y: 448, subtype: 0, hflip: false, vflip: false },
  ]);
  activateAiz2(a.core, 'direct');
  const aiz2IdleLen = a.core.snapshot().byteLength;
  a.core.cameraXPos = BOSS_LOCK_X;
  for (let i = 0; i < 165; i += 1) a.step();
  assert.equal(isAiz2BossActive(a.core.aiz2Boss), true);

  // Exercise cue ring wrap-around + overflow drop before snapshotting.
  for (let k = 0; k < AIZ2_BOSS_CUE_RING_SIZE + 4; k += 1) {
    pushAiz2BossCue(a.core.aiz2Boss, k & 0xff);
  }
  const expectedCues = [
    CUE_FADE_OUT, CUE_MUS_FINAL_BOSS, CUE_MUS_KNUCKLES, CUE_SFX_SPLASH,
    CUE_SFX_BOMBER_SHIP, CUE_SFX_SIREN, CUE_SFX_BOSS_HIT, CUE_SFX_PROJECTILE,
    CUE_SFX_MISSILE_THROW, CUE_SFX_MISSILE_EXPLODE,
  ];
  const drainScratch = new Uint8Array(AIZ2_BOSS_CUE_RING_SIZE);
  assert.equal(drainAiz2BossCues(a.core.aiz2Boss, drainScratch), AIZ2_BOSS_CUE_RING_SIZE);
  a.core.aiz2Boss.cueRead = 60;
  a.core.aiz2Boss.cueWrite = 60;
  for (const cue of expectedCues) pushAiz2BossCue(a.core.aiz2Boss, cue);

  const activeSnap = a.core.snapshot().slice();
  assert.equal(activeSnap.byteLength, add16(aiz2IdleLen, AIZ2_BOSS_SNAPSHOT_SIZE));
  assert.equal(activeSnap[aiz2IdleLen], AIZ2_BOSS_STATE_VERSION);

  // Corrupting the version byte throws RangeError.
  const badSnap = activeSnap.slice();
  badSnap[aiz2IdleLen] = 99;
  const badCore = new CoreState();
  assert.throws(() => badCore.restore(badSnap), RangeError);

  // Restore into fresh scene B and verify cues + 200 subsequent frames produce identical SHA-256 digests.
  const b = makeScene([
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 18592, y: 448, subtype: 0, hflip: false, vflip: false },
  ]);
  b.core.restore(activeSnap);
  assert.deepEqual(b.core.aiz2Boss, a.core.aiz2Boss);

  const outPart1 = new Uint8Array(6);
  const outPart2 = new Uint8Array(6);
  assert.equal(drainAiz2BossCues(b.core.aiz2Boss, outPart1), 6);
  assert.equal(drainAiz2BossCues(b.core.aiz2Boss, outPart2), 4);
  assert.deepEqual([...outPart1, ...outPart2.subarray(0, 4)], expectedCues);

  // Restore again so A and B start from the exact same undrained snapshot.
  b.core.restore(activeSnap);
  const floor = flatFloor(500);
  for (let f = 0; f < 200; f += 1) {
    stepPlayerFrame(a.core, 0, floor);
    a.step(floor);
    stepPlayerFrame(b.core, 0, floor);
    b.step(floor);
    assert.equal(sha256(b.core.snapshot()), sha256(a.core.snapshot()), `frame ${f}`);
  }

  // Restoring the 256B legacy snapshot resets aiz2Boss cleanly.
  b.core.restore(idleCheckpoint);
  assert.equal(isAiz2BossActive(b.core.aiz2Boss), false);
  assert.equal(b.core.snapshot().byteLength, 256);
  assert.deepEqual(b.core.snapshot(), idleCheckpoint);
});

interface ScriptedRun {
  readonly bossHashes: number[];
  readonly coreDigests: string[];
  readonly firstFlightFrame: number;
  readonly transitioned: boolean;
}

function runScriptedEncounter(seed: number, totalFrames: number): ScriptedRun {
  const { core, step } = makeScene([
    { id: OBJECT_ID_AIZ2_END_BOSS, x: 18592, y: 448, subtype: 0, hflip: false, vflip: false },
  ], CHARACTER_SONIC);
  const floor = flatFloor(400);
  activateAiz2(core, 'direct');
  core.rngSeed = seed;
  core.cameraXPos = BOSS_LOCK_X;
  core.cameraYPos = 346;

  const bossHashes: number[] = [];
  const coreDigests: string[] = [];
  let cooldown = 0;
  let hitsDone = 0;
  let resultsReleased = false;
  let firstFlightFrame = -1;

  for (let f = 0; f < totalFrames; f += 1) {
    const boss = core.aiz2Boss;
    // Space out the 8 hits across at least two flights so RNG landing selection is exercised.
    if (boss.collisionActive === 1 && boss.defeated === 0 && cooldown === 0 && (hitsDone < 4 || boss.vanishCount >= 1)) {
      core.setPlayerXPos(0, pixelToPosition(aiz2BossPixelX(boss)));
      core.setPlayerYPos(0, pixelToPosition(aiz2BossPixelY(boss)));
      core.setPlayerStatus(0, STATUS_ROLLING);
      core.setPlayerAnim(0, 2);
      core.setPlayerXVel(0, 0x0200);
      core.setPlayerYVel(0, 0x0200);
      cooldown = 40;
      hitsDone += 1;
    } else if (boss.defeated === 0) {
      core.setPlayerXPos(0, pixelToPosition(18600));
      core.setPlayerYPos(0, pixelToPosition(360));
      core.setPlayerStatus(0, 0);
      core.setPlayerAnim(0, 0);
      if (cooldown > 0) cooldown = sub16(cooldown, 1);
    }

    if (boss.bossRoutine === R_BOSS_DEFEATED && !resultsReleased) {
      releaseAiz2BossResults(boss);
      resultsReleased = true;
    }

    // Drive player forward during END_RUN and let them fall once button unlocks ctrl1Locked.
    if (boss.bossRoutine > R_BOSS_DEFEATED && boss.bossRoutine < R_BOSS_DONE) {
      if (positionToPixel(core.playerXPos(0)) < 19160) {
        core.setPlayerXPos(0, pixelToPosition(add16(positionToPixel(core.playerXPos(0)), 4)));
      } else if (core.ctrl1Locked === 0) {
        core.setPlayerYPos(0, pixelToPosition(add16(positionToPixel(core.playerYPos(0)), 16)));
      }
    }

    const prevVanish = boss.vanishCount;
    step(floor);
    if (firstFlightFrame < 0 && boss.vanishCount > prevVanish) firstFlightFrame = f;

    bossHashes.push(hashAiz2BossState(boss));
    coreDigests.push(sha256(core.snapshot()));
  }

  return {
    bossHashes,
    coreDigests,
    firstFlightFrame,
    transitioned: core.aiz2Boss.transitionRequested === 1 && core.aiz2Boss.bossRoutine === R_BOSS_DONE,
  };
}

test('AL-4: per-frame determinism: identical seeds match every hash through HCZ1 transition; altered seed diverges on exact flight RNG frame; reset restores initial hash', () => {
  const initialHash = hashAiz2BossState(createAiz2BossState());
  const frames = 1600;
  const runA = runScriptedEncounter(0x2468ace1, frames);
  const runB = runScriptedEncounter(0x2468ace1, frames);

  assert.equal(runA.transitioned, true, 'scripted fight completes defeat, cutscene, button and HCZ1 transition');
  assert.ok(runA.firstFlightFrame > 300, 'at least one RNG flight occurred');
  assert.deepEqual(runA.bossHashes, runB.bossHashes);
  assert.deepEqual(runA.coreDigests, runB.coreDigests);
  assert.ok(new Set(runA.bossHashes).size > 400, 'boss state evolves across hundreds of distinct hashes');

  // Seed 0x2468ace1 vs a seed selecting a different landing spot on the 1st flight:
  // bossHashes are identical before firstFlightFrame and diverge on that exact frame!
  const runC = runScriptedEncounter(0x00000001, frames);
  let firstBossDiff = -1;
  for (let f = 0; f < frames; f += 1) {
    if (runA.bossHashes[f] !== runC.bossHashes[f]) {
      firstBossDiff = f;
      break;
    }
  }
  assert.equal(firstBossDiff, runA.firstFlightFrame);

  // resetAiz2BossState restores exact initial hash.
  const dirty = createAiz2BossState();
  dirty.shipPhase = SHIP_BOMBING;
  dirty.hp = 5;
  dirty.fireballActive[1] = 1;
  assert.notEqual(hashAiz2BossState(dirty), initialHash);
  resetAiz2BossState(dirty);
  assert.equal(hashAiz2BossState(dirty), initialHash);
});
