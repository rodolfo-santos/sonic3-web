// Verification suite for docs/specs/objects/aiz1-badniks-damage.md (VT-BD1 to VT-BD5).
// Covers AIZ1 badniks, spikes, TouchResponse, chain score, HurtCharacter, Obj_Bouncing_Ring,
// Kill_Character, GiveRing, and addToScore under strict fixed-point rules (ADR-0019).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { add16, pixelToPosition, positionToPixel } from '../fixed/index.ts';
import {
  hurtCharacter,
  initPlayerState,
  killCharacter,
  stepPlayerFrame,
  type PlayerTerrainCollision,
} from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import {
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_SHIELD,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  MAX_BOUNCING_RINGS,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_CATERKILLER_JR,
  OBJECT_ID_MONKEY_DUDE,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_SPIKES,
  addToScore,
  createRingManagerState,
  createStageObjectsState,
  giveRing,
  spillRings,
  stepBouncingRings,
  stepStageObjects,
} from './index.ts';

function makeFlatFloorTerrain(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = floorY - y;
      out.angle = 0x00;
    },
    findCeiling(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0x00;
    },
    findWall(_x: number, _y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = 32;
      out.angle = 0x00;
    },
  };
}

test('VT-BD1: destroying badnik from above rebounds vertically and escalates chain score (100..1000..10000)', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 490);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerAnim(0, 2);
  core.setPlayerYVel(0, 0x0300);

  const placements = [];
  for (let i = 0; i < 16; i = add16(i, 1)) {
    placements.push({
      id: OBJECT_ID_RHINOBOT,
      subtype: 0,
      x: add16(1000, i << 7),
      y: 500,
      hflip: false,
      vflip: false,
    });
  }
  const objects = createStageObjectsState(placements);

  // 1st badnik: +10 (100 pts), chain 0 -> 2, bounce -0x0300
  const single = createStageObjectsState([placements[0]!]);
  stepStageObjects(single, core, 840, 380, 1, 0);
  assert.equal(single.entries[0]!.active, false);
  assert.equal(single.entries[0]!.broken, true);
  assert.equal(single.entries[0]!.explosionTimer, 20);
  assert.equal(core.chainBonusCounter, 2);
  assert.equal(core.score, 10);
  assert.equal(core.playerYVel(0), -0x0300);

  // Chain escalation across 16 consecutive hits without touching ground
  const chainCore = new CoreState();
  initPlayerState(chainCore, 0, 1000, 490);
  const expectedPoints = [10, 20, 50, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 1000];
  let expectedTotal = 0;

  for (let i = 0; i < 16; i = add16(i, 1)) {
    const targetX = objects.entries[i]!.x;
    chainCore.setPlayerXPos(0, pixelToPosition(targetX));
    chainCore.setPlayerYPos(0, pixelToPosition(490));
    chainCore.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
    chainCore.setPlayerAnim(0, 2);
    chainCore.setPlayerYVel(0, 0x0200);
    stepStageObjects(objects, chainCore, targetX - 160, 380, i, 0);
    assert.equal(objects.lastEnemyScoreAwarded, expectedPoints[i]);
    expectedTotal += expectedPoints[i]!;
    assert.equal(chainCore.score, expectedTotal);
  }
  assert.equal(chainCore.chainBonusCounter, 32);

  // Landing on terrain resets chainBonusCounter to 0
  const terrain = makeFlatFloorTerrain(520);
  chainCore.setPlayerYPos(0, pixelToPosition(502));
  chainCore.setPlayerYVel(0, 0x0100);
  stepPlayerFrame(chainCore, 0, terrain, 0);
  assert.equal(chainCore.chainBonusCounter, 0);
});

test('VT-BD1 edge: upward hit adds +$0100 and lower-position hit subtracts -$0100', () => {
  const coreUp = new CoreState();
  initPlayerState(coreUp, 0, 1000, 505);
  coreUp.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  coreUp.setPlayerAnim(0, 2);
  coreUp.setPlayerYVel(0, -0x0300);

  const upObj = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(upObj, coreUp, 840, 380, 1, 0);
  assert.equal(upObj.entries[0]!.broken, true);
  assert.equal(coreUp.playerYVel(0), -0x0200);

  const coreBelow = new CoreState();
  initPlayerState(coreBelow, 0, 1000, 505);
  coreBelow.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  coreBelow.setPlayerAnim(0, 2);
  coreBelow.setPlayerYVel(0, 0x0100);

  const belowObj = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(belowObj, coreBelow, 840, 380, 1, 0);
  assert.equal(belowObj.entries[0]!.broken, true);
  assert.equal(coreBelow.playerYVel(0), 0x0000);

  // Equal Y center (player_y_pos >= obj_y_pos) with y_vel >= 0 also subtracts $0100 per spec
  const coreEqual = new CoreState();
  initPlayerState(coreEqual, 0, 1000, 500);
  coreEqual.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  coreEqual.setPlayerAnim(0, 2);
  coreEqual.setPlayerYVel(0, 0x0200);
  const equalObj = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(equalObj, coreEqual, 840, 380, 1, 0);
  assert.equal(equalObj.entries[0]!.broken, true);
  assert.equal(coreEqual.playerYVel(0), 0x0100);
});

test('VT-BD2: HurtCharacter with shield preserves rings; without shield spills rings and enters routine 4 knockback', () => {
  // Part A: with Fire Shield
  const shieldCore = new CoreState();
  initPlayerState(shieldCore, 0, 1000, 500);
  shieldCore.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_FIRE_SHIELD);
  shieldCore.ringCount = 15;
  shieldCore.chainBonusCounter = 4;

  const shieldHit = hurtCharacter(shieldCore, 0, 1010);
  assert.equal(shieldHit, true);
  assert.equal(shieldCore.playerStatusSecondary(0), 0x00);
  assert.equal(shieldCore.ringCount, 15);
  assert.equal(shieldCore.playerRoutine(0), 4);
  assert.equal(shieldCore.playerXVel(0), -0x0200);
  assert.equal(shieldCore.playerYVel(0), -0x0400);
  assert.equal(shieldCore.playerGroundVel(0), 0);
  assert.equal(shieldCore.playerAnim(0), 0x1a);
  assert.equal(shieldCore.playerInvulnerabilityTimer(0), 120);
  assert.equal(shieldCore.chainBonusCounter, 0);

  // Part B: without shield and 15 rings
  const ringCore = new CoreState();
  initPlayerState(ringCore, 0, 1000, 500);
  ringCore.ringCount = 15;
  ringCore.extraLifeFlags = 0x02;
  const ringManager = createRingManagerState();

  const ringHit = hurtCharacter(ringCore, 0, 1010, ringManager);
  assert.equal(ringHit, true);
  assert.equal(ringManager.bouncingCount, 15);
  assert.equal(ringCore.ringCount, 0);
  assert.equal(ringCore.extraLifeFlags, 0);
  assert.equal(ringManager.ringSpillAnimCounter, 255);
  assert.equal(ringCore.playerRoutine(0), 4);
  assert.equal(ringCore.playerXVel(0), -0x0200);
  assert.equal(ringCore.playerYVel(0), -0x0400);

  // Landing from routine 4 restores routine 2, clears velocities, reloads 120 invuln frames
  const floorTerrain = makeFlatFloorTerrain(520);
  ringCore.setPlayerYPos(0, pixelToPosition(502));
  ringCore.setPlayerYVel(0, 0x0100);
  ringCore.setPlayerInvulnerabilityTimer(0, 80);
  stepPlayerFrame(ringCore, 0, floorTerrain, 0);
  assert.equal(ringCore.playerRoutine(0), 2);
  assert.equal(ringCore.playerXVel(0), 0);
  assert.equal(ringCore.playerYVel(0), 0);
  assert.equal(ringCore.playerGroundVel(0), 0);
  assert.equal(ringCore.playerAnim(0), 0);
  assert.equal(ringCore.playerInvulnerabilityTimer(0), 120);

  // Underwater knockback uses halved velocities (-$0100 / -$0200) and +$0010 gravity
  const uwCore = new CoreState();
  initPlayerState(uwCore, 0, 1010, 500);
  uwCore.waterLevel = 400;
  uwCore.setPlayerStatus(0, STATUS_UNDERWATER);
  uwCore.ringCount = 5;
  hurtCharacter(uwCore, 0, 1000);
  assert.equal(uwCore.playerXVel(0), 0x0100);
  assert.equal(uwCore.playerYVel(0), -0x0200);
  stepPlayerFrame(uwCore, 0, undefined, 0);
  assert.equal(uwCore.playerYVel(0), -0x01f0);
});

test('VT-BD3: Obj_Bouncing_Ring caps at 32 rings, bounces at 75% on mod-8 frames, and locks out re-collection until invuln < 90', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 600);
  core.ringCount = 50;
  const manager = createRingManagerState();

  const spawned = spillRings(manager, core, 0);
  assert.equal(spawned, MAX_BOUNCING_RINGS);
  assert.equal(manager.bouncingCount, 32);
  assert.equal(core.ringCount, 0);
  assert.equal(manager.ringSpillAnimCounter, 255);
  // Symmetric X velocity pairs
  assert.equal(manager.bouncingXVel[0], -(manager.bouncingXVel[1] ?? 0));
  assert.equal(manager.bouncingYVel[0], manager.bouncingYVel[1]);

  // Exact VT-BD3 floor bounce check on slot 0 at frame 0 ((0 + 0) & 7 === 0)
  manager.bouncingActive.fill(0);
  manager.bouncingActive[0] = 1;
  manager.bouncingCount = 1;
  manager.bouncingXPos[0] = pixelToPosition(500);
  manager.bouncingYPos[0] = pixelToPosition(600);
  manager.bouncingXVel[0] = 0;
  manager.bouncingYVel[0] = 0x0200;
  manager.ringSpillAnimCounter = 255;

  // Player positioned far away so ring is not collected, invulnerability >= 90 tested separately
  core.setPlayerXPos(0, pixelToPosition(200));
  core.levelFrameCounter = 0;
  // Ring advances +2 px (to 602), yVel becomes 0x0218; floor at 606 -> probe at 602 + 8 = 610 -> dist = -4
  const ringFloor = makeFlatFloorTerrain(606);
  stepBouncingRings(manager, core, ringFloor, 0);
  assert.equal(positionToPixel(manager.bouncingYPos[0] ?? 0), 598);
  // 0x0218 (536) - (536 >> 2 = 134) = 402 -> negated = -402 (-0x0192)
  assert.equal(manager.bouncingYVel[0], -402);

  // Lockout check: at invulnerabilityTimer = 90 ring is NOT collected; at 89 it IS collected
  manager.bouncingXPos[0] = pixelToPosition(200);
  manager.bouncingYPos[0] = pixelToPosition(600);
  manager.bouncingYVel[0] = 0;
  core.setPlayerYPos(0, pixelToPosition(600));
  core.setPlayerInvulnerabilityTimer(0, 90);
  stepBouncingRings(manager, core, undefined, 0);
  assert.equal(core.ringCount, 0);
  assert.equal(manager.bouncingCount, 1);

  core.setPlayerInvulnerabilityTimer(0, 89);
  stepBouncingRings(manager, core, undefined, 0);
  assert.equal(core.ringCount, 1);
  assert.equal(manager.bouncingCount, 0);
});

test('VT-BD4: Kill_Character without shield/rings triggers death arc, decrements life, and sets restartLevelFlag', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500, { minX: 0, maxX: 4096, minY: 0, maxY: 700 });
  core.ringCount = 0;
  core.lifeCount = 3;
  core.cameraYPos = 400;

  // Hit by spikes with 0 rings
  const spikes = createStageObjectsState([
    { id: OBJECT_ID_SPIKES, subtype: 0x00, x: 1000, y: 535, hflip: false, vflip: false },
  ]);
  core.setPlayerYVel(0, 0x0100);
  stepStageObjects(spikes, core, 840, 400, 1, 0);

  assert.equal(core.playerRoutine(0), 6);
  assert.equal(core.playerAnim(0), 0x18);
  assert.equal(core.playerXVel(0), 0);
  assert.equal(core.playerYVel(0), -0x0700);
  assert.equal(core.playerGroundVel(0), 0);
  assert.equal(core.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
  assert.equal(core.playerArtTile(0) & 0x8000, 0x8000);
  assert.equal(core.deathSfxKind, 2);

  // Advance frames until player crosses cameraYPos + 256 (656)
  for (let f = 0; f < 100 && core.playerRoutine(0) === 6; f = add16(f, 1)) {
    stepPlayerFrame(core, 0, undefined, 0);
  }
  assert.equal(core.playerRoutine(0), 8);
  assert.equal(core.lifeCount, 2);
  assert.equal(core.routineTimer, 60);

  // Wait 60 frames in routine 8 -> restartLevelFlag = 1
  for (let f = 0; f < 60; f = add16(f, 1)) {
    stepPlayerFrame(core, 0, undefined, 0);
  }
  assert.equal(core.restartLevelFlag, 1);

  // With lifeCount = 1, dying leads to lifeCount = 0 and Game Over (restartLevelFlag stays 0)
  const gameOverCore = new CoreState();
  initPlayerState(gameOverCore, 0, 1000, 500, { minX: 0, maxX: 4096, minY: 0, maxY: 700 });
  gameOverCore.lifeCount = 1;
  gameOverCore.cameraYPos = 400;
  killCharacter(gameOverCore, 0, false);
  for (let f = 0; f < 120 && gameOverCore.playerRoutine(0) === 6; f = add16(f, 1)) {
    stepPlayerFrame(gameOverCore, 0, undefined, 0);
  }
  assert.equal(gameOverCore.lifeCount, 0);
  for (let f = 0; f < 65; f = add16(f, 1)) {
    stepPlayerFrame(gameOverCore, 0, undefined, 0);
  }
  assert.equal(gameOverCore.restartLevelFlag, 0);
});

test('VT-BD5: extra lives at 100/200 rings, Extra_life_flags reset on ring loss, and 50,000-pt thresholds', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500);
  core.lifeCount = 3;
  core.ringCount = 99;
  core.extraLifeFlags = 0;
  core.score = 4990;
  core.nextExtraLifeScore = 5000;

  // Ring 100 -> 1-UP
  giveRing(core, 1);
  assert.equal(core.ringCount, 100);
  assert.equal(core.extraLifeFlags, 0x02);
  assert.equal(core.lifeCount, 4);

  // Score 5000 (50,000 pts) -> 1-UP and next threshold = 10000
  addToScore(core, 10);
  assert.equal(core.score, 5000);
  assert.equal(core.nextExtraLifeScore, 10000);
  assert.equal(core.lifeCount, 5);

  // Ring 200 -> 1-UP
  giveRing(core, 100);
  assert.equal(core.ringCount, 200);
  assert.equal(core.extraLifeFlags, 0x06);
  assert.equal(core.lifeCount, 6);

  // Losing rings resets extraLifeFlags, allowing another 1-UP at 100 rings
  const ringManager = createRingManagerState();
  hurtCharacter(core, 0, 1020, ringManager);
  assert.equal(core.ringCount, 0);
  assert.equal(core.extraLifeFlags, 0);
  giveRing(core, 100);
  assert.equal(core.lifeCount, 7);

  // Ring cap at 999 and score cap at 999999
  giveRing(core, 950);
  assert.equal(core.ringCount, 999);
  addToScore(core, 1000000);
  assert.equal(core.score, 999999);
});

test('AIZ1 badnik behaviors: Bloominator spores, Rhinobot charge, MonkeyDude coconut, CaterKillerJr segment scatter, and horizontal spikes', () => {
  // Bloominator shoots 2 spores (-$0100 and +$0100)
  const bloomCore = new CoreState();
  initPlayerState(bloomCore, 0, 500, 500);
  const bloom = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  for (let f = 0; f < 90; f = add16(f, 1)) {
    stepStageObjects(bloom, bloomCore, 840, 380, f, 0);
  }
  assert.equal(bloom.entries[0]!.shotCount, 2);
  assert.equal(bloom.projectileCount >= 1, true);

  // Rhinobot charges player in front within 96x32 and hits on contact when standing
  const rhinoCore = new CoreState();
  initPlayerState(rhinoCore, 0, 950, 500);
  rhinoCore.ringCount = 3;
  const rhino = createStageObjectsState([
    { id: OBJECT_ID_RHINOBOT, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(rhino, rhinoCore, 840, 380, 1, 0);
  assert.equal(rhino.entries[0]!.routine, 1);
  for (let f = 0; f < 32; f = add16(f, 1)) {
    stepStageObjects(rhino, rhinoCore, 840, 380, f, 0);
  }
  assert.equal(rhino.entries[0]!.routine, 2);
  assert.equal(rhino.entries[0]!.xVel, -0x0400);

  // MonkeyDude throws coconut when player is within 128 px
  const monkeyCore = new CoreState();
  initPlayerState(monkeyCore, 0, 920, 500);
  const monkey = createStageObjectsState([
    { id: OBJECT_ID_MONKEY_DUDE, subtype: 0x10, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  for (let frame = 1; frame <= 240 && monkey.projectileCount === 0; frame++) {
    stepStageObjects(monkey, monkeyCore, 840, 380, frame, 0);
  }
  assert.equal(monkey.projectileCount, 1);
  assert.equal(monkey.projectileXVel[0], -0x0200);
  assert.equal(monkey.projectileYVel[0], -0x0400);

  // CaterKillerJr head attacked from ahead (away from trailing body segments) scatters segments harmlessly
  const caterCore = new CoreState();
  initPlayerState(caterCore, 0, 995, 500);
  caterCore.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  caterCore.setPlayerAnim(0, 2);
  caterCore.ringCount = 5;
  const cater = createStageObjectsState([
    { id: OBJECT_ID_CATERKILLER_JR, subtype: 0, x: 1012, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(cater, caterCore, 840, 380, 1, 0);
  assert.equal(cater.entries[0]!.broken, true);
  assert.equal(cater.caterSegmentHarmful[0], 0);
  assert.equal(cater.caterSegmentScattered[0], 1);

  // Horizontal spikes (subtype $40) hurt when pushing sideways
  const sideSpikeCore = new CoreState();
  initPlayerState(sideSpikeCore, 0, 980, 500);
  sideSpikeCore.ringCount = 4;
  sideSpikeCore.setPlayerStatus(0, STATUS_PUSHING);
  const sideSpikes = createStageObjectsState([
    { id: OBJECT_ID_SPIKES, subtype: 0x40, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(sideSpikes, sideSpikeCore, 840, 380, 1, 0);
  assert.equal(sideSpikeCore.playerRoutine(0), 4);
  assert.equal(sideSpikeCore.deathSfxKind, 1);

  // CaterKillerJr body segments hurt even while rolling when not invincible
  const segHurtCore = new CoreState();
  initPlayerState(segHurtCore, 0, 1000, 500);
  segHurtCore.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  segHurtCore.setPlayerAnim(0, 2);
  segHurtCore.ringCount = 5;
  const caterSeg = createStageObjectsState([
    { id: OBJECT_ID_CATERKILLER_JR, subtype: 0, x: 1024, y: 500, hflip: false, vflip: false },
  ]);
  // Offset segment 0 directly onto player while head stays away at X = 1024
  caterSeg.caterSegmentXPos[0] = pixelToPosition(1000);
  caterSeg.caterSegmentYPos[0] = pixelToPosition(500);
  stepStageObjects(caterSeg, segHurtCore, 840, 380, 1, 0);
  assert.equal(segHurtCore.playerRoutine(0), 4);
  assert.equal(segHurtCore.ringCount, 0);

  // Non-invincible standing player touching badnik takes damage
  const hurtCore = new CoreState();
  initPlayerState(hurtCore, 0, 1000, 500);
  hurtCore.ringCount = 5;
  const badnik = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(badnik, hurtCore, 840, 380, 1, 0);
  assert.equal(hurtCore.playerRoutine(0), 4);
  assert.equal(hurtCore.ringCount, 0);
  assert.equal(hurtCore.playerStatusSecondary(0) & STATUS2_INVINCIBLE, 0);
});
