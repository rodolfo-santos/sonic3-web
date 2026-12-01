// Verification suite for docs/specs/objects/aiz1-miniboss.md (Fire Breath, AIZ Act 1):
// cutscene encounter, combat arena, fire shield, Tails propeller cone, defeat and RNG, and
// per-frame determinism by state hash. All inputs are synthetic and made by the team.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { pixelToPosition, positionToPixel, speedToPositionDelta } from '../fixed/index.ts';
import { initPlayerState } from '../player/modes.ts';
import { CoreState } from '../state/core-state.ts';
import {
  AIZ1_MINIBOSS_MODE_COMBAT,
  AIZ1_MINIBOSS_MODE_CUTSCENE,
  AIZ1_MINIBOSS_MODE_DONE,
  AIZ1_MINIBOSS_MODE_IDLE,
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
  CHARACTER_TAILS,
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
  STATUS2_SHIELD,
  STATUS_IN_AIR,
  STATUS_ROLLING,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  R_COMBAT_ARMED,
  R_COMBAT_CROSS_FIRST,
  R_COMBAT_CROSS_SECOND,
  R_COMBAT_DESCEND,
  R_COMBAT_ENTER,
  R_COMBAT_FALL,
  R_COMBAT_PAUSE_AFTER,
  R_COMBAT_PAUSE_BEFORE,
  R_COMBAT_PREPARE_FIRST,
  R_COMBAT_PREPARE_SECOND,
  R_COMBAT_RECOIL,
  R_COMBAT_RISE,
  R_CUTSCENE_ARMED,
  R_CUTSCENE_DESCEND,
  R_CUTSCENE_ENTER,
  R_CUTSCENE_ESCAPE,
  R_CUTSCENE_EXPLODE,
  R_CUTSCENE_SWING,
  R_DEFEAT_DONE,
  R_DEFEAT_RELEASE,
  R_DEFEAT_SIGNPOST,
  R_DEFEAT_WAIT,
  armAiz1MinibossCutscene,
  createAiz1MinibossState,
  drainAiz1MinibossCues,
  hashAiz1MinibossState,
  isAiz1MinibossFlashLight,
  resetAiz1MinibossState,
  stepAiz1Miniboss,
  type Aiz1MinibossState,
} from './aiz1-miniboss.ts';
import type { StageTerrainCollision } from './stage-types.ts';

// ---------------------------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------------------------

interface Rig {
  readonly core: CoreState;
  readonly boss: Aiz1MinibossState;
  readonly cues: number[];
  terrain: StageTerrainCollision | undefined;
  readonly scratch: Uint8Array;
}

function flatFloor(floorY: number): StageTerrainCollision {
  return {
    findFloor(_x: number, y: number, _solid: SolidPath | number, out: CollisionResult): void {
      out.dist = floorY - y;
      out.angle = 0;
    },
  };
}

function makeRig(options: { camX: number; camY?: number; act: number; apparentAct: number; character?: number }): Rig {
  const core = new CoreState();
  core.currentAct = options.act;
  core.apparentAct = options.apparentAct;
  core.cameraXPos = options.camX;
  core.cameraYPos = options.camY ?? 0;
  core.cameraMinXPos = 0;
  core.cameraMaxXPos = 0x3fff;
  core.rngSeed = 0x1234abcd;
  initPlayerState(core, 0, 100, 100, undefined, options.character ?? CHARACTER_SONIC);
  core.setPlayerCharacterId(0, options.character ?? CHARACTER_SONIC);
  return { core, boss: createAiz1MinibossState(), cues: [], terrain: undefined, scratch: new Uint8Array(64) };
}

function tick(rig: Rig, count = 1): void {
  for (let i = 0; i < count; i += 1) {
    stepAiz1Miniboss(rig.boss, rig.core, undefined, rig.terrain);
    const n = drainAiz1MinibossCues(rig.boss, rig.scratch);
    for (let k = 0; k < n; k += 1) rig.cues.push(rig.scratch[k] ?? 0);
  }
}

function tickUntilRoutine(rig: Rig, routine: number, limit: number): number {
  let used = 0;
  while (rig.boss.routine !== routine && used < limit) {
    tick(rig);
    used += 1;
  }
  assert.equal(rig.boss.routine, routine, `routine ${routine} not reached in ${limit} updates`);
  return used;
}

function countCue(rig: Rig, cue: number): number {
  let n = 0;
  for (const c of rig.cues) if (c === cue) n += 1;
  return n;
}

// Independent xorshift32 used to cross-check the core RNG stream.
function xorshiftNext(seed: number): number {
  let s = seed === 0 ? 1 : seed;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  return s >>> 0;
}

const SONIC_ARENA_CAM_Y = 600;
const KNUCKLES_ARENA_CAM_Y = 1000;
const KNUCKLES_FLOOR_Y = 1210;

function bootCombat(character: number): Rig {
  const knuckles = character === CHARACTER_KNUCKLES;
  const rig = makeRig({ camX: knuckles ? 4160 : 3920, camY: knuckles ? KNUCKLES_ARENA_CAM_Y : SONIC_ARENA_CAM_Y, act: 1, apparentAct: 0, character });
  tick(rig); // creation
  rig.core.cameraXPos = knuckles ? 4288 : 4320;
  tick(rig); // lock
  return rig;
}

function bossPixel(rig: Rig): { x: number; y: number } {
  return { x: positionToPixel(rig.boss.xPos), y: positionToPixel(rig.boss.yPos) };
}

function placePlayer(core: CoreState, slot: number, x: number, y: number, character = CHARACTER_SONIC): void {
  // initPlayerState also repositions the camera; the fixture keeps the camera it was given.
  const camX = core.cameraXPos;
  const camY = core.cameraYPos;
  const camMin = core.cameraMinXPos;
  const camMax = core.cameraMaxXPos;
  initPlayerState(core, slot, x, y, undefined, character);
  core.cameraXPos = camX;
  core.cameraYPos = camY;
  core.cameraMinXPos = camMin;
  core.cameraMaxXPos = camMax;
  core.setPlayerCharacterId(slot, character);
  core.setPlayerXPos(slot, pixelToPosition(x));
  core.setPlayerYPos(slot, pixelToPosition(y));
  core.setPlayerRoutine(slot, 2);
  core.setPlayerStatus(slot, 0);
  core.setPlayerStatusSecondary(slot, 0);
  core.setPlayerInvulnerabilityTimer(slot, 0);
}

function placeAttacker(rig: Rig, slot = 0, character = CHARACTER_SONIC): void {
  const p = bossPixel(rig);
  placePlayer(rig.core, slot, p.x, p.y, character);
  rig.core.setPlayerStatus(slot, STATUS_ROLLING);
  rig.core.setPlayerAnim(slot, 2);
  rig.core.setPlayerXVel(slot, 0x0200);
  rig.core.setPlayerYVel(slot, 0x0300);
  rig.core.setPlayerGroundVel(slot, 0x0400);
}

// ---------------------------------------------------------------------------------------------
// Cutscene encounter
// ---------------------------------------------------------------------------------------------

test('MB-1: cutscene arms at camera X >= 12048, locks limits, reserves 96 HP, waits 181 updates then descends 176 px', () => {
  const rig = makeRig({ camX: 12047, act: 0, apparentAct: 0 });
  rig.core.cameraMaxXPos = 12400;
  armAiz1MinibossCutscene(rig.boss, rig.core, 12000, 700);
  assert.equal(rig.boss.mode, AIZ1_MINIBOSS_MODE_CUTSCENE);
  assert.equal(rig.boss.hp, 96);
  assert.equal(rig.boss.savedCameraMaxX, 12400);

  tick(rig); // 1 px before the threshold: waits
  assert.equal(rig.boss.routine, R_CUTSCENE_ARMED);
  assert.equal(rig.cues.length, 0);
  assert.equal(rig.core.cameraMinXPos, 0);

  rig.core.cameraXPos = 12048; // inclusive threshold
  tick(rig);
  assert.equal(rig.boss.routine, R_CUTSCENE_ENTER);
  assert.equal(rig.core.cameraMinXPos, 12048);
  assert.equal(rig.core.cameraMaxXPos, 12048);
  assert.equal(rig.boss.bossFlag, 1);
  assert.equal(rig.boss.formationShips, 6);
  assert.deepEqual(rig.cues, [CUE_FADE_OUT]);

  tick(rig, 180);
  assert.equal(rig.boss.routine, R_CUTSCENE_ENTER, 'still waiting after 180 updates');
  tick(rig);
  assert.equal(rig.boss.routine, R_CUTSCENE_DESCEND, 'the 181st update completes the wait');
  assert.deepEqual(rig.cues, [CUE_FADE_OUT, CUE_MUS_MINIBOSS]);
  assert.equal(rig.boss.currentMusic, CUE_MUS_MINIBOSS);

  tick(rig, 175);
  assert.equal(positionToPixel(rig.boss.yPos), 875);
  tick(rig);
  assert.equal(positionToPixel(rig.boss.yPos), 876, 'exactly 176 one-pixel displacements');
  assert.equal(rig.boss.routine, R_CUTSCENE_SWING);
  assert.equal(positionToPixel(rig.boss.xPos), 12000);

  // First swing update adds 176/256 px, fraction included.
  tick(rig);
  assert.equal(rig.boss.yPos, pixelToPosition(876) + speedToPositionDelta(176));
});

test('MB-2: oscillation reverses at +-192/256 with 16/256 steps; inversions at updates 24, 47, 70, 93, 116', () => {
  const rig = makeRig({ camX: 12048, act: 0, apparentAct: 0 });
  armAiz1MinibossCutscene(rig.boss, rig.core, 12000, 700);
  tickUntilRoutine(rig, R_CUTSCENE_SWING, 400);
  const inversions: number[] = [];
  for (let u = 1; u <= 128; u += 1) {
    tick(rig);
    if (rig.boss.swingInverted === 1) inversions.push(u);
    assert.ok(rig.boss.yVel >= -192 && rig.boss.yVel <= 192);
  }
  assert.deepEqual(inversions, [24, 47, 70, 93, 116]);
  assert.equal(rig.boss.routine, R_CUTSCENE_EXPLODE);
});

test('MB-3: cutscene visuals are harmless; central explosions use the core RNG; escape at +4 px/update for 289 updates signals Events_fg_5', () => {
  const rig = makeRig({ camX: 12048, camY: 600, act: 0, apparentAct: 0 });
  rig.core.cameraMaxXPos = 12400;
  rig.terrain = flatFloor(900);
  rig.core.ringCount = 7;
  armAiz1MinibossCutscene(rig.boss, rig.core, 12000, 700);
  tickUntilRoutine(rig, R_CUTSCENE_SWING, 400);

  // A rolling player glued to the ship never damages it: the reserve HP is untouchable here.
  placeAttacker(rig);
  rig.core.rngSeed = 0x00bada55;
  tickUntilRoutine(rig, R_CUTSCENE_EXPLODE, 200);
  assert.equal(rig.boss.hp, 96);
  assert.equal(rig.core.playerRoutine(0), 2);
  assert.equal(rig.boss.eventsFg5, 0);

  // The first explosion is drawn on the transition update from the core RNG (X then Y), around
  // the screen center, spread in [-32, +31].
  const r1 = xorshiftNext(0x00bada55);
  const r2 = xorshiftNext(r1);
  assert.equal(rig.boss.explosionCenterX, 12048 + 160);
  assert.equal(rig.boss.explosionCenterY, 600 + 112);
  assert.equal(rig.boss.defeatEmitted, 1);
  assert.equal(rig.boss.defeatExplosionX[0], 12048 + 160 + (r1 & 0x3f) - 32);
  assert.equal(rig.boss.defeatExplosionY[0], 600 + 112 + (r2 & 0x3f) - 32);
  assert.equal(rig.core.rngSeed, r2);

  tick(rig, 16);
  assert.equal(rig.boss.routine, R_CUTSCENE_EXPLODE);
  assert.equal(rig.boss.eventsFg5, 0);
  const fadeCuesBefore = countCue(rig, CUE_FADE_OUT);
  tick(rig); // 17th update after the explosions start
  assert.equal(rig.boss.routine, R_CUTSCENE_ESCAPE);
  assert.equal(rig.boss.eventsFg5, 1);
  assert.equal(rig.boss.xVel, 0x0400);
  assert.equal(countCue(rig, CUE_FADE_OUT), fadeCuesBefore + 1);

  const x0 = positionToPixel(rig.boss.xPos);
  tick(rig, 288);
  assert.equal(rig.boss.routine, R_CUTSCENE_ESCAPE);
  tick(rig);
  assert.equal(rig.boss.mode, AIZ1_MINIBOSS_MODE_DONE);
  // 289 updates at +4 px: 1156 px.
  assert.equal(positionToPixel(rig.boss.xPos) - x0, 1156);
  assert.equal(rig.boss.bossFlag, 0);
  assert.equal(rig.boss.cutsceneDone, 1);
  assert.equal(rig.core.cameraMaxXPos, 12400, 'previous right limit restored');
  assert.equal(rig.boss.musicRestoreRequests, 1);
});

test('MB-4: cutscene missiles launch, return (0x51) and impact the floor without any damage', () => {
  const rig = makeRig({ camX: 12048, camY: 600, act: 0, apparentAct: 0 });
  rig.terrain = flatFloor(780);
  rig.core.ringCount = 9;
  armAiz1MinibossCutscene(rig.boss, rig.core, 12000, 700);
  tickUntilRoutine(rig, R_CUTSCENE_SWING, 400);
  let impactsSeen = 0;
  for (let u = 0; u < 600 && rig.boss.mode === AIZ1_MINIBOSS_MODE_CUTSCENE; u += 1) {
    tick(rig);
    for (let i = 0; i < rig.boss.impactActive.length; i += 1) {
      if ((rig.boss.impactActive[i] ?? 0) === 0) continue;
      impactsSeen += 1;
      assert.equal(rig.boss.impactHarmful[i], 0, 'impact from the presentation has damage disabled');
      // Stand exactly on the impact: still unhurt.
      placePlayer(rig.core, 0, rig.boss.impactX[i] ?? 0, rig.boss.impactY[i] ?? 0);
      rig.core.ringCount = 9;
    }
    for (let i = 0; i < 3; i += 1) assert.equal(rig.boss.missileHarmful[i], 0);
    assert.equal(rig.core.playerRoutine(0), 2);
  }
  assert.ok(impactsSeen >= 7, 'at least one full impact of seven explosions');
  assert.ok(countCue(rig, CUE_SFX_PROJECTILE) >= 3, 'three launches');
  assert.ok(countCue(rig, CUE_SFX_MISSILE_THROW) >= 1, 'visual missile return cue');
  assert.ok(countCue(rig, CUE_SFX_MISSILE_EXPLODE) >= 1);
});

// ---------------------------------------------------------------------------------------------
// Arena creation, lock and entrance
// ---------------------------------------------------------------------------------------------

test('MB-5: arena ship is created at the route thresholds only in the burnt forest (internal act 2, apparent act 1)', () => {
  const sonic = makeRig({ camX: 3919, act: 1, apparentAct: 0 });
  tick(sonic);
  assert.equal(sonic.boss.mode, AIZ1_MINIBOSS_MODE_IDLE);
  sonic.core.cameraXPos = 3920;
  tick(sonic);
  assert.equal(sonic.boss.mode, AIZ1_MINIBOSS_MODE_COMBAT);
  assert.deepEqual(bossPixel(sonic), { x: 4592, y: 649 });
  assert.equal(sonic.boss.hp, 6);
  assert.equal(sonic.boss.bossFlag, 1);
  assert.equal(sonic.boss.route, 0);
  assert.equal(sonic.boss.bodyActive, 0);
  tick(sonic, 5);
  assert.equal(sonic.boss.combatSpawned, 1);

  const tails = makeRig({ camX: 3920, act: 1, apparentAct: 0, character: CHARACTER_TAILS });
  tick(tails);
  assert.deepEqual(bossPixel(tails), { x: 4592, y: 649 });

  const knuckles = makeRig({ camX: 4159, act: 1, apparentAct: 0, character: CHARACTER_KNUCKLES });
  tick(knuckles);
  assert.equal(knuckles.boss.mode, AIZ1_MINIBOSS_MODE_IDLE);
  knuckles.core.cameraXPos = 4160;
  tick(knuckles);
  assert.deepEqual(bossPixel(knuckles), { x: 4560, y: 1056 });
  assert.equal(knuckles.boss.route, 1);

  const secondApparent = makeRig({ camX: 5000, act: 1, apparentAct: 1 });
  tick(secondApparent, 3);
  assert.equal(secondApparent.boss.mode, AIZ1_MINIBOSS_MODE_IDLE, 'apparent act 2 skips the creation');
  const firstInternal = makeRig({ camX: 5000, act: 0, apparentAct: 0 });
  tick(firstInternal, 3);
  assert.equal(firstInternal.boss.mode, AIZ1_MINIBOSS_MODE_IDLE);
});

test('MB-6: lock at 4320 (Sonic/Tails) and 4288 (Knuckles); wait 181; descent of 176 px with the body already in contact', () => {
  const rig = makeRig({ camX: 3920, camY: SONIC_ARENA_CAM_Y, act: 1, apparentAct: 0 });
  tick(rig);
  rig.core.cameraXPos = 4319;
  tick(rig);
  assert.equal(rig.boss.routine, R_COMBAT_ARMED, 'waits one pixel before the lock');
  assert.equal(rig.cues.length, 0);
  rig.core.cameraXPos = 4320;
  tick(rig);
  assert.equal(rig.boss.routine, R_COMBAT_ENTER);
  assert.equal(rig.core.cameraMinXPos, 4320);
  assert.equal(rig.core.cameraMaxXPos, 4320);
  assert.deepEqual(rig.cues, [CUE_FADE_OUT]);

  tick(rig, 180);
  assert.equal(rig.boss.routine, R_COMBAT_ENTER);
  tick(rig);
  assert.equal(rig.boss.routine, R_COMBAT_DESCEND);
  assert.deepEqual(rig.cues, [CUE_FADE_OUT, CUE_MUS_MINIBOSS]);
  assert.equal(rig.boss.bodyActive, 1);
  assert.equal(rig.boss.escapeActive, 1);
  tick(rig, 176);
  assert.deepEqual(bossPixel(rig), { x: 4592, y: 649 + 176 });
  assert.equal(rig.boss.routine, R_COMBAT_PREPARE_FIRST);

  const knuckles = makeRig({ camX: 4160, camY: KNUCKLES_ARENA_CAM_Y, act: 1, apparentAct: 0, character: CHARACTER_KNUCKLES });
  tick(knuckles);
  knuckles.core.cameraXPos = 4287;
  tick(knuckles);
  assert.equal(knuckles.boss.routine, R_COMBAT_ARMED);
  knuckles.core.cameraXPos = 4288;
  tick(knuckles);
  assert.equal(knuckles.boss.routine, R_COMBAT_ENTER);
  assert.equal(knuckles.core.cameraMinXPos, 4288);
  assert.equal(knuckles.core.cameraMaxXPos, 4288);
});

// ---------------------------------------------------------------------------------------------
// Combat loop
// ---------------------------------------------------------------------------------------------

test('MB-7: preparation 21 + 31 updates, flame breath with 4-update segment stagger and tip 96 px away, then recoil on inversion N+1', () => {
  const rig = bootCombat(CHARACTER_SONIC);
  tickUntilRoutine(rig, R_COMBAT_PREPARE_FIRST, 400);
  const inversions: number[] = [];
  let u = 0;
  while (rig.boss.routine === R_COMBAT_PREPARE_FIRST || rig.boss.routine === R_COMBAT_PREPARE_SECOND) {
    tick(rig);
    u += 1;
    if (rig.boss.swingInverted === 1) inversions.push(u);
    if (u === 21) assert.equal(rig.boss.routine, R_COMBAT_PREPARE_SECOND);
    if (u === 20) assert.equal(rig.boss.routine, R_COMBAT_PREPARE_FIRST);
  }
  assert.equal(u, 52, '21 + 31 updates before firing');
  assert.equal(rig.boss.routine, R_COMBAT_RECOIL);
  assert.equal(countCue(rig, CUE_SFX_FLAMETHROWER), 1);
  assert.equal(rig.boss.swingCount, 8);
  assert.equal(rig.boss.dorsalEnabled, 0, 'dorsal launchers are Knuckles only');
  assert.deepEqual(inversions, [24, 47]);

  // Tip starts 96 px from the center in the firing direction (facing left).
  const p = bossPixel(rig);
  assert.equal(rig.boss.flameDir, -1);
  assert.equal(rig.boss.flameTipX, p.x - 96);
  assert.equal(rig.boss.flameTipActive, 1);

  // Segment j activates 4 updates after segment j-1 (checked on the hit box activity).
  const firstActive: number[] = [];
  for (let step = 0; step < 14; step += 1) {
    for (let j = 0; j < 4; j += 1) {
      const t = rig.boss.flameTimer[j] ?? 0;
      if (firstActive[j] === undefined && t > 0 && t <= 24) firstActive[j] = step;
    }
    tick(rig);
  }
  assert.deepEqual(firstActive, [0, 4, 8, 12]);
});

test('MB-8: full attack cycle: recoil, rise 96, pause 17, cross 4+4 inversions, pause 17, descend 96; next crossing reverses', () => {
  const rig = bootCombat(CHARACTER_SONIC);
  tickUntilRoutine(rig, R_COMBAT_RECOIL, 600);
  // Recoil leaves on the 9th inversion after firing (swing update 254) with Y velocity negative.
  let updates = 0;
  let lastY = rig.boss.yPos;
  while (rig.boss.routine === R_COMBAT_RECOIL) {
    lastY = rig.boss.yPos;
    tick(rig);
    updates += 1;
  }
  assert.equal(updates, 254 - 52, 'first done signal is inversion N+1 = 9 after firing');
  assert.equal(rig.boss.routine, R_COMBAT_RISE);
  assert.equal(rig.boss.yVel, -0x0100);
  assert.equal(rig.boss.yPos, lastY, 'the inversion update swaps the velocity without integrating');

  const yTop = positionToPixel(rig.boss.yPos);
  assert.equal(tickUntilRoutine(rig, R_COMBAT_PAUSE_BEFORE, 200), 96);
  assert.equal(yTop - positionToPixel(rig.boss.yPos), 96, 'rises exactly 96 px');
  assert.equal(rig.boss.xVel, 0);
  assert.equal(rig.boss.yVel, 0);

  assert.equal(tickUntilRoutine(rig, R_COMBAT_CROSS_FIRST, 100), 17);
  assert.equal(rig.boss.xVel, -0x0100, 'first crossing goes left');
  const facingBefore = rig.boss.facingLeft;
  const x0 = positionToPixel(rig.boss.xPos);
  assert.equal(tickUntilRoutine(rig, R_COMBAT_CROSS_SECOND, 400), 116, 'first leg: 5th inversion');
  assert.equal(rig.boss.facingLeft, facingBefore === 0 ? 1 : 0, 'drawing flips, velocity keeps its direction');
  assert.equal(rig.boss.xVel, -0x0100);
  assert.equal(tickUntilRoutine(rig, R_COMBAT_PAUSE_AFTER, 400), 115, 'second leg: 5 more inversions');
  assert.equal(x0 - positionToPixel(rig.boss.xPos), 230, '231 updates, the last one does not move');
  assert.equal(rig.boss.xVel, 0);
  assert.equal(rig.boss.yVel, 0);

  const yBottomStart = positionToPixel(rig.boss.yPos);
  assert.equal(tickUntilRoutine(rig, R_COMBAT_FALL, 100), 17);
  assert.equal(tickUntilRoutine(rig, R_COMBAT_PREPARE_FIRST, 200), 96);
  assert.equal(positionToPixel(rig.boss.yPos) - yBottomStart, 96, 'descends exactly 96 px');

  // Second cycle: the ship now faces right and the flame goes right; the crossing reverses.
  tickUntilRoutine(rig, R_COMBAT_RECOIL, 200);
  assert.equal(rig.boss.flameDir, 1);
  const p = bossPixel(rig);
  assert.equal(rig.boss.flameTipX, p.x + 96);
  tickUntilRoutine(rig, R_COMBAT_CROSS_FIRST, 700);
  assert.equal(rig.boss.xVel, 0x0100, 'second crossing starts in the opposite direction');
});

test('MB-9: Knuckles dorsal launchers open 16 updates apart, missiles rise 97, pause 9, fall 4 px/update into the floor and leave 7 staggered explosions', () => {
  const rig = bootCombat(CHARACTER_KNUCKLES);
  rig.terrain = flatFloor(KNUCKLES_FLOOR_Y);
  rig.core.ringCount = 5;
  tickUntilRoutine(rig, R_COMBAT_PREPARE_FIRST, 400);
  tick(rig, 21);
  assert.equal(rig.boss.dorsalEnabled, 1);
  // Launcher 0 opens on the signal update, the others 16 and 32 updates later.
  assert.equal(countCue(rig, CUE_SFX_PROJECTILE), 1);
  const launchAt: number[] = [];
  for (let u = 1; u <= 40; u += 1) {
    const before = countCue(rig, CUE_SFX_PROJECTILE);
    tick(rig);
    if (countCue(rig, CUE_SFX_PROJECTILE) > before) launchAt.push(u);
  }
  assert.deepEqual(launchAt, [16, 32]);

  let impactCue = 0;
  let maxLive = 0;
  for (let u = 0; u < 500 && impactCue === 0; u += 1) {
    tick(rig);
    impactCue = countCue(rig, CUE_SFX_MISSILE_EXPLODE);
    let live = 0;
    for (let i = 0; i < rig.boss.impactActive.length; i += 1) live += rig.boss.impactActive[i] ?? 0;
    if (live > maxLive) maxLive = live;
  }
  assert.equal(impactCue, 1);
  assert.equal(maxLive, 7, 'seven temporary explosions per impact');
  // Missile 0 lands in the first column group on the facing-left side, relative to the camera.
  assert.equal(rig.boss.launcherSequence[0], 1);
  const timers: number[] = [];
  for (let i = 0; i < rig.boss.impactActive.length; i += 1) {
    if ((rig.boss.impactActive[i] ?? 0) !== 0) timers.push(rig.boss.impactTimer[i] ?? 0);
  }
  timers.sort((a, b) => a - b);
  for (let k = 1; k < timers.length; k += 1) assert.equal((timers[k] ?? 0) - (timers[k - 1] ?? 0), 4);
  // Combat explosions are harmful.
  for (let i = 0; i < rig.boss.impactActive.length; i += 1) {
    if ((rig.boss.impactActive[i] ?? 0) !== 0) assert.equal(rig.boss.impactHarmful[i], 1);
  }
});

// ---------------------------------------------------------------------------------------------
// Contact and damage
// ---------------------------------------------------------------------------------------------

function bootDescent(character = CHARACTER_SONIC): Rig {
  const rig = bootCombat(character);
  tickUntilRoutine(rig, R_COMBAT_DESCEND, 400);
  return rig;
}

test('MB-10: a rolling hit removes 1 HP once, bounces the attacker, plays 0x6E, flashes 32 updates and re-enables the body after them', () => {
  const rig = bootDescent();
  placeAttacker(rig, 0);
  tick(rig);
  assert.equal(rig.boss.hp, 5);
  assert.equal(rig.boss.bodyActive, 0);
  assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 1);
  assert.equal(rig.core.playerXVel(0), -0x0200);
  assert.equal(rig.core.playerYVel(0), -0x0300);
  assert.equal(rig.core.playerGroundVel(0), -0x0400);
  assert.equal(isAiz1MinibossFlashLight(rig.boss), true, 'first flash frame is light');

  // Second player in the same window finds the disabled box.
  placeAttacker(rig, 1);
  tick(rig);
  assert.equal(rig.boss.hp, 5);
  assert.equal(isAiz1MinibossFlashLight(rig.boss), false, 'alternates every update');
  assert.equal(rig.core.playerRoutine(1), 2);

  // The reaction lasts 32 updates: still disabled 31 updates after the hit, enabled on the 32nd,
  // where the attacker still touching the body strikes again.
  tick(rig, 30);
  assert.equal(rig.boss.bodyActive, 0);
  assert.equal(rig.boss.hitTimer, 1);
  assert.equal(rig.boss.hp, 5);
  tick(rig);
  assert.equal(rig.boss.hp, 4, 'next valid attack after 32 updates');
  assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 2, 'one sound per non-lethal hit');
});

test('MB-11: two players hitting in the same window with 2 HP leave 1 HP and the next valid attack after 32 updates defeats it', () => {
  const rig = bootDescent();
  rig.boss.hp = 2;
  placeAttacker(rig, 0);
  placeAttacker(rig, 1);
  tick(rig);
  assert.equal(rig.boss.hp, 1);
  assert.equal(rig.boss.defeated, 0);
  tick(rig, 31);
  placeAttacker(rig, 0);
  tick(rig);
  assert.equal(rig.boss.hp, 0);
  assert.equal(rig.boss.defeated, 1);
});

test('MB-12: valid attackers: spin dash, invincibility, Knuckles glide; a plain contact hurts and does not damage the boss', () => {
  // Spin dash animation counts as an attack.
  const spin = bootDescent();
  placeAttacker(spin);
  spin.core.setPlayerStatus(0, 0);
  spin.core.setPlayerAnim(0, 9);
  tick(spin);
  assert.equal(spin.boss.hp, 5);

  // Invincibility counts.
  const invincible = bootDescent();
  placePlayer(invincible.core, 0, bossPixel(invincible).x, bossPixel(invincible).y);
  invincible.core.setPlayerStatusSecondary(0, STATUS2_INVINCIBLE);
  tick(invincible);
  assert.equal(invincible.boss.hp, 5);

  // Knuckles gliding counts and starts falling afterwards.
  const glide = bootDescent(CHARACTER_KNUCKLES);
  placePlayer(glide.core, 0, bossPixel(glide).x, bossPixel(glide).y, CHARACTER_KNUCKLES);
  glide.core.setPlayerDoubleJumpFlag(0, 1);
  glide.core.setPlayerStatus(0, STATUS_IN_AIR);
  tick(glide);
  assert.equal(glide.boss.hp, 5);
  assert.equal(glide.core.playerDoubleJumpFlag(0), 2);

  // A walking player is hurt and the boss keeps its HP.
  const plain = bootDescent();
  placePlayer(plain.core, 0, bossPixel(plain).x, bossPixel(plain).y);
  plain.core.ringCount = 4;
  tick(plain);
  assert.equal(plain.boss.hp, 6);
  assert.equal(plain.core.playerRoutine(0), 4);
  assert.equal(plain.core.ringCount, 0);
});

test('MB-13: Tails propeller attack counts only inside the cone [0x20, 0x5F] and never underwater', () => {
  const inside = bootDescent(CHARACTER_TAILS);
  let p = bossPixel(inside);
  placePlayer(inside.core, 0, p.x, p.y + 10, CHARACTER_TAILS); // boss above Tails: theta = 0x40
  inside.core.setPlayerStatus(0, STATUS_IN_AIR);
  inside.core.setPlayerDoubleJumpFlag(0, 1);
  inside.core.ringCount = 3;
  tick(inside);
  assert.equal(inside.boss.hp, 5);
  assert.equal(inside.core.playerRoutine(0), 2);

  const outside = bootDescent(CHARACTER_TAILS);
  p = bossPixel(outside);
  placePlayer(outside.core, 0, p.x, p.y - 30, CHARACTER_TAILS); // boss below Tails: theta = 0xC0
  outside.core.setPlayerStatus(0, STATUS_IN_AIR);
  outside.core.setPlayerDoubleJumpFlag(0, 1);
  outside.core.ringCount = 3;
  tick(outside);
  assert.equal(outside.boss.hp, 6);
  assert.equal(outside.core.playerRoutine(0), 4);

  const swimming = bootDescent(CHARACTER_TAILS);
  p = bossPixel(swimming);
  placePlayer(swimming.core, 0, p.x, p.y + 10, CHARACTER_TAILS);
  swimming.core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  swimming.core.setPlayerDoubleJumpFlag(0, 1);
  swimming.core.ringCount = 3;
  tick(swimming);
  assert.equal(swimming.boss.hp, 6);
  assert.equal(swimming.core.playerRoutine(0), 4);

  // Diagonal inside the cone (the ship descends 1 px before the contact check: dy = 9).
  const diagonal = bootDescent(CHARACTER_TAILS);
  p = bossPixel(diagonal);
  placePlayer(diagonal.core, 0, p.x + 6, p.y + 10, CHARACTER_TAILS);
  diagonal.core.setPlayerStatus(0, STATUS_IN_AIR);
  diagonal.core.setPlayerDoubleJumpFlag(0, 1);
  tick(diagonal);
  assert.equal(diagonal.boss.hp, 5);

  // Touching from the side, outside the cone: Tails is hurt and the ship keeps its HP.
  const side = bootDescent(CHARACTER_TAILS);
  p = bossPixel(side);
  placePlayer(side.core, 0, p.x + 30, p.y + 2, CHARACTER_TAILS);
  side.core.setPlayerStatus(0, STATUS_IN_AIR);
  side.core.setPlayerDoubleJumpFlag(0, 1);
  side.core.ringCount = 3;
  tick(side);
  assert.equal(side.boss.hp, 6);
  assert.equal(side.core.playerRoutine(0), 4);
});

test('MB-14: Fire Shield is immune to the escape strip and to the flame; without it the same contacts hurt', () => {
  for (const shielded of [true, false]) {
    const rig = bootDescent();
    // Under the body, clear of the 24x24 body box: inside the 24x4 strip centered 32 px below.
    const p = bossPixel(rig);
    placePlayer(rig.core, 0, p.x, p.y + 46);
    rig.core.ringCount = 6;
    rig.core.setPlayerStatusSecondary(0, shielded ? STATUS2_SHIELD | STATUS2_FIRE_SHIELD : 0);
    tick(rig);
    assert.equal(rig.boss.hp, 6, 'the strip never damages the boss');
    if (shielded) {
      assert.equal(rig.core.playerRoutine(0), 2);
      assert.equal(rig.core.ringCount, 6);
      assert.ok((rig.core.playerStatusSecondary(0) & STATUS2_FIRE_SHIELD) !== 0, 'shield kept');
    } else {
      assert.equal(rig.core.playerRoutine(0), 4);
      assert.equal(rig.core.ringCount, 0);
    }
  }

  for (const shielded of [true, false]) {
    const rig = bootDescent();
    tickUntilRoutine(rig, R_COMBAT_RECOIL, 400);
    tick(rig, 12); // all four segments are active 12 updates after the shot
    const p = bossPixel(rig);
    // Segment 1 sits 48 px from the center toward the firing side (left), outside the body box.
    placePlayer(rig.core, 0, p.x - 48, p.y);
    rig.core.ringCount = 6;
    rig.core.setPlayerStatusSecondary(0, shielded ? STATUS2_SHIELD | STATUS2_FIRE_SHIELD : 0);
    tick(rig);
    if (shielded) {
      assert.equal(rig.core.playerRoutine(0), 2);
      assert.equal(rig.core.ringCount, 6);
    } else {
      assert.equal(rig.core.playerRoutine(0), 4);
    }
  }

  // The flame tip is also fire-immune.
  const tip = bootDescent();
  tickUntilRoutine(tip, R_COMBAT_RECOIL, 400);
  tip.core.ringCount = 6;
  placePlayer(tip.core, 0, tip.boss.flameTipX, tip.boss.flameTipY);
  tip.core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_FIRE_SHIELD);
  tick(tip);
  assert.equal(tip.core.playerRoutine(0), 2);
});

// ---------------------------------------------------------------------------------------------
// Defeat
// ---------------------------------------------------------------------------------------------

function defeatRig(): { rig: Rig; hitUpdate: number } {
  const rig = bootDescent();
  rig.boss.hp = 1;
  rig.core.score = 0;
  rig.core.timerSecond = 12;
  rig.core.timerFrame = 7;
  placeAttacker(rig, 0);
  rig.core.rngSeed = 0x00c0ffee;
  tick(rig);
  return { rig, hitUpdate: 0 };
}

test('MB-15: sixth hit stops the ship and HUD timer, adds 1000 points, and runs 31 RNG-spread explosions every 3 updates in [-32, +31]', () => {
  const { rig } = defeatRig();
  assert.equal(rig.boss.hp, 0);
  assert.equal(rig.boss.defeated, 1);
  assert.equal(rig.boss.xVel, 0);
  assert.equal(rig.boss.yVel, 0);
  assert.equal(rig.boss.bodyActive, 0);
  assert.equal(rig.boss.escapeActive, 0);
  assert.equal(rig.boss.hudTimerStopped, 1);
  assert.equal(rig.core.score, 100, 'score is kept in tens: 1000 points');
  assert.equal(rig.core.timerSecond, 12);
  assert.equal(rig.core.timerFrame, 7);
  assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 0, 'the lethal hit goes straight to the defeat');

  const centerX = bossPixel(rig).x;
  const centerY = bossPixel(rig).y;
  const frozenY = rig.boss.yPos;

  // Replay the RNG independently: two draws (X then Y) per explosion, low 6 bits minus 32.
  let seed = 0x00c0ffee;
  const expected: number[] = [];
  for (let n = 0; n < 31; n += 1) {
    seed = xorshiftNext(seed);
    const dx = (seed & 0x3f) - 32;
    seed = xorshiftNext(seed);
    const dy = (seed & 0x3f) - 32;
    expected.push(centerX + dx, centerY + dy);
  }

  const emittedAt: number[] = [];
  const seen: number[] = [];
  for (let u = 1; u <= 100; u += 1) {
    const before = rig.boss.defeatEmitted;
    tick(rig);
    assert.equal(rig.boss.yPos, frozenY);
    if (rig.boss.defeatEmitted > before) {
      emittedAt.push(u);
      const idx = rig.boss.defeatEmitted - 1;
      seen.push(rig.boss.defeatExplosionX[idx] ?? 0, rig.boss.defeatExplosionY[idx] ?? 0);
    }
  }
  assert.equal(emittedAt.length, 31);
  assert.equal(emittedAt[0], 1);
  for (let k = 1; k < emittedAt.length; k += 1) assert.equal((emittedAt[k] ?? 0) - (emittedAt[k - 1] ?? 0), 3);
  assert.deepEqual(seen, expected);
  assert.equal(rig.core.rngSeed, seed, 'exactly 62 draws consumed from the core RNG');
  for (let k = 0; k < seen.length; k += 2) {
    assert.ok((seen[k] ?? 0) >= centerX - 32 && (seen[k] ?? 0) <= centerX + 31);
    assert.ok((seen[k + 1] ?? 0) >= centerY - 32 && (seen[k + 1] ?? 0) <= centerY + 31);
  }
  assert.equal(countCue(rig, CUE_SFX_EXPLODE), 31);
});

test('MB-16: after 64 updates four debris drop, after 120 more Boss_flag clears, the signpost starts, and the results cue 0x29 plays when it settles', () => {
  const { rig } = defeatRig();
  assert.equal(rig.boss.routine, R_DEFEAT_WAIT);
  tick(rig, 63);
  assert.equal(rig.boss.routine, R_DEFEAT_WAIT);
  assert.equal(rig.boss.debrisActive[0], 0);
  const fades = countCue(rig, CUE_FADE_OUT);
  tick(rig);
  assert.equal(rig.boss.routine, R_DEFEAT_RELEASE);
  assert.equal(countCue(rig, CUE_FADE_OUT), fades + 1, 'gradual music return request');
  assert.equal(rig.boss.defeatControllerActive, 1);
  for (let i = 0; i < 4; i += 1) assert.equal(rig.boss.debrisActive[i], 1);
  assert.equal(rig.boss.bossFlag, 1);

  tick(rig, 119);
  assert.equal(rig.boss.bossFlag, 1);
  assert.equal(rig.boss.signpostCreated, 0);
  tick(rig);
  assert.equal(rig.boss.bossFlag, 0);
  assert.equal(rig.boss.signpostCreated, 1);
  assert.equal(rig.boss.forestResourcesRestored, 1);
  assert.equal(rig.boss.routine, R_DEFEAT_SIGNPOST);
  assert.equal(countCue(rig, CUE_SFX_SIGNPOST), 1);
  assert.equal(countCue(rig, CUE_MUS_GOT_THROUGH_ACT), 0);

  // A player in the air keeps the results card away; on the ground it starts.
  rig.core.setPlayerStatus(0, STATUS_IN_AIR);
  tick(rig, 200);
  assert.equal(rig.boss.resultsRequested, 0);
  rig.core.setPlayerStatus(0, 0);
  tick(rig);
  assert.equal(rig.boss.resultsRequested, 1);
  assert.equal(rig.boss.routine, R_DEFEAT_DONE);
  assert.equal(rig.boss.mode, AIZ1_MINIBOSS_MODE_DONE);
  assert.equal(countCue(rig, CUE_MUS_GOT_THROUGH_ACT), 1);
  // Debris left the visible area.
  tick(rig, 60);
  for (let i = 0; i < 4; i += 1) assert.equal(rig.boss.debrisActive[i], 0);
});

test('MB-17: defeat while the ship is rising or crossing freezes both axes; escape strip and pending missiles disappear', () => {
  const rig = bootDescent(CHARACTER_KNUCKLES);
  rig.terrain = flatFloor(KNUCKLES_FLOOR_Y);
  tickUntilRoutine(rig, R_COMBAT_PREPARE_FIRST, 400);
  tickUntilRoutine(rig, R_COMBAT_RISE, 600);
  tick(rig, 10);
  assert.notEqual(rig.boss.yVel, 0);
  let missiles = 0;
  for (let i = 0; i < 3; i += 1) missiles += rig.boss.missileState[i] ?? 0;
  assert.ok(missiles > 0, 'dorsal missiles are in flight');
  rig.boss.hp = 1;
  placeAttacker(rig, 0);
  tick(rig);
  assert.equal(rig.boss.defeated, 1);
  assert.equal(rig.boss.xVel, 0);
  assert.equal(rig.boss.yVel, 0);
  const y = rig.boss.yPos;
  tick(rig, 3);
  assert.equal(rig.boss.yPos, y);
  for (let i = 0; i < 3; i += 1) assert.equal(rig.boss.missileState[i], 0);
  // The strip no longer hurts after the defeat.
  const p = bossPixel(rig);
  placePlayer(rig.core, 0, p.x, p.y + 46);
  rig.core.ringCount = 3;
  tick(rig);
  assert.equal(rig.core.playerRoutine(0), 2);
});

// ---------------------------------------------------------------------------------------------
// Determinism
// ---------------------------------------------------------------------------------------------

interface FightResult {
  readonly hashes: number[];
  readonly firstExplosionFrame: number;
  readonly defeated: boolean;
  readonly summary: string;
}

// Scripted player: strikes the ship with a rolling attack once the body is vulnerable and at
// least 150 updates passed since the last strike, so the whole attack cycle gets exercised.
function runFight(seed: number, frames: number): FightResult {
  const rig = makeRig({ camX: 4160, camY: KNUCKLES_ARENA_CAM_Y, act: 1, apparentAct: 0, character: CHARACTER_KNUCKLES });
  rig.core.rngSeed = seed;
  rig.terrain = flatFloor(KNUCKLES_FLOOR_Y);
  const hashes: number[] = [];
  let sinceStrike = 0;
  let firstExplosionFrame = -1;
  for (let f = 0; f < frames; f += 1) {
    if (f === 2) rig.core.cameraXPos = 4288;
    if (rig.boss.bodyActive === 1 && rig.boss.defeated === 0 && sinceStrike >= 150) {
      placeAttacker(rig, 0, CHARACTER_KNUCKLES);
      sinceStrike = 0;
    } else {
      placePlayer(rig.core, 0, 100, 100, CHARACTER_KNUCKLES);
      rig.core.ringCount = 50;
      sinceStrike += 1;
    }
    tick(rig);
    hashes.push(hashAiz1MinibossState(rig.boss));
    if (firstExplosionFrame < 0 && rig.boss.defeatEmitted > 0) firstExplosionFrame = f;
  }
  const summary = `mode=${rig.boss.mode} routine=${rig.boss.routine} hp=${rig.boss.hp} defeated=${rig.boss.defeated}`;
  return { hashes, firstExplosionFrame, defeated: rig.boss.mode === AIZ1_MINIBOSS_MODE_DONE, summary };
}

test('MB-18: determinism: identical runs give identical state hashes every update; a different RNG seed diverges at the first explosion', () => {
  const frames = 1800;
  const a = runFight(0x5eed1234, frames);
  const b = runFight(0x5eed1234, frames);
  assert.equal(a.defeated, true, `the scripted fight reaches the results card: ${a.summary}`);
  assert.deepEqual(a.hashes, b.hashes);
  assert.equal(new Set(a.hashes).size > 300, true, 'the state actually evolves');
  assert.ok(a.firstExplosionFrame > 500, 'six spaced hits take a full fight');

  const c = runFight(0x5eed1235, frames);
  let firstDiff = -1;
  for (let f = 0; f < frames; f += 1) {
    if (a.hashes[f] !== c.hashes[f]) {
      firstDiff = f;
      break;
    }
  }
  // Nothing before the first RNG-driven value depends on the seed: the runs are identical up to
  // the first defeat explosion and diverge exactly there.
  assert.equal(firstDiff, a.firstExplosionFrame);
});

test('MB-19: reset returns to the initial state and a replay reproduces the same hash sequence', () => {
  const rig = makeRig({ camX: 12048, act: 0, apparentAct: 0 });
  const fresh = hashAiz1MinibossState(createAiz1MinibossState());
  assert.equal(hashAiz1MinibossState(rig.boss), fresh);

  const first: number[] = [];
  armAiz1MinibossCutscene(rig.boss, rig.core, 12000, 700);
  for (let f = 0; f < 700; f += 1) {
    tick(rig);
    first.push(hashAiz1MinibossState(rig.boss));
  }
  resetAiz1MinibossState(rig.boss);
  assert.equal(hashAiz1MinibossState(rig.boss), fresh);

  const rig2 = makeRig({ camX: 12048, act: 0, apparentAct: 0 });
  const replay: number[] = [];
  armAiz1MinibossCutscene(rig2.boss, rig2.core, 12000, 700);
  for (let f = 0; f < 700; f += 1) {
    tick(rig2);
    replay.push(hashAiz1MinibossState(rig2.boss));
  }
  assert.deepEqual(replay, first);
});

test('MB-21: a standard (not rolling) Sonic with the Insta-Shield hits the body, also in the expanded 24x24 band, without being hurt', () => {
  // dx = 44 is outside the normal reach (8 + 24 = 32) but inside the Insta-Shield reach (24 + 24 = 48).
  for (const dx of [0, 44]) {
    const rig = bootDescent();
    const p = bossPixel(rig);
    placePlayer(rig.core, 0, p.x + dx, p.y);
    rig.core.setPlayerStatus(0, STATUS_IN_AIR); // jumping, not rolling
    rig.core.setPlayerAnim(0, 0);
    rig.core.setPlayerDoubleJumpFlag(0, 1); // Insta-Shield active
    rig.core.setPlayerXVel(0, 0x0200);
    rig.core.setPlayerYVel(0, 0x0300);
    rig.core.setPlayerGroundVel(0, 0x0400);
    rig.core.ringCount = 7;
    tick(rig);
    assert.equal(rig.boss.hp, 5, `dx=${dx}: HP removed`);
    assert.equal(rig.boss.bodyActive, 0);
    assert.equal(rig.boss.hitTimer, 32, 'starts the 32-update reaction');
    assert.equal(countCue(rig, CUE_SFX_BOSS_HIT), 1);
    assert.equal(isAiz1MinibossFlashLight(rig.boss), true);
    assert.equal(rig.core.playerXVel(0), -0x0200, 'attacker bounces');
    assert.equal(rig.core.playerYVel(0), -0x0300);
    assert.equal(rig.core.playerGroundVel(0), -0x0400);
    assert.equal(rig.core.playerRoutine(0), 2, 'Sonic is not hurt');
    assert.equal(rig.core.ringCount, 7);
  }

  // Control: without the Insta-Shield, dx = 44 is out of reach (nothing happens) and dx = 30 hurts.
  const far = bootDescent();
  let p = bossPixel(far);
  placePlayer(far.core, 0, p.x + 44, p.y);
  far.core.setPlayerStatus(0, STATUS_IN_AIR);
  far.core.ringCount = 7;
  tick(far);
  assert.equal(far.boss.hp, 6);
  assert.equal(far.core.playerRoutine(0), 2);
  const near = bootDescent();
  p = bossPixel(near);
  placePlayer(near.core, 0, p.x + 30, p.y);
  near.core.setPlayerStatus(0, STATUS_IN_AIR);
  near.core.ringCount = 7;
  tick(near);
  assert.equal(near.boss.hp, 6);
  assert.equal(near.core.playerRoutine(0), 4);
});

test('MB-20: audio request ids match the spec table', () => {
  assert.equal(CUE_FADE_OUT, 0xe1);
  assert.equal(CUE_MUS_MINIBOSS, 0x2e);
  assert.equal(CUE_SFX_PROJECTILE, 0x4d);
  assert.equal(CUE_SFX_MISSILE_EXPLODE, 0x4e);
  assert.equal(CUE_SFX_FLAMETHROWER, 0x4f);
  assert.equal(CUE_SFX_MISSILE_THROW, 0x51);
  assert.equal(CUE_SFX_BOSS_HIT, 0x6e);
  assert.equal(CUE_SFX_EXPLODE, 0xb4);
  assert.equal(CUE_SFX_SIGNPOST, 0xb8);
  assert.equal(CUE_MUS_GOT_THROUGH_ACT, 0x29);
});
