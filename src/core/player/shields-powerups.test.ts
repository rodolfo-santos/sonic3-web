// Verification suite for docs/specs/player/shields-powerups.md (VT-SP1 to VT-SP5).
// Covers Obj_Monitor subtypes 1..8, Fire Dash, Lightning Double Jump + magnetic attraction,
// Bubble Bounce, Insta-Shield 48x48 attack/deflection, and Invincibility/Speed Shoes timers (ADR-0019).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath } from '../collision/index.ts';
import { add16, pixelToPosition } from '../fixed/index.ts';
import {
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_MONITOR,
  RING_STATUS_ATTRACTED,
  createRingManagerState,
  createStageObjectsState,
  loadRings,
  stepAttractedRings,
  stepStageObjects,
  testRingCollisions,
  type RingPlacement,
} from '../objects/index.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CTRL_BUTTON_A,
  CTRL_BUTTON_B,
  CTRL_BUTTON_C,
  PAD_BUTTON_A,
  PAD_BUTTON_B,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { sonicJumpHeight } from './jump.ts';
import { initPlayerState, stepPlayerFrame, type PlayerTerrainCollision } from './modes.ts';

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

test('VT-SP1: Obj_Monitor subtypes 1..8 apply exact rewards, Eggman hurts, and shields are mutually exclusive', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500);
  core.lifeCount = 3;
  core.ringCount = 5;
  core.setPlayerAirLeft(0, 10);

  const monitors = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false }, // Super Ring
    { id: OBJECT_ID_MONITOR, subtype: 4, x: 1100, y: 500, hflip: false, vflip: false }, // Speed Shoes
    { id: OBJECT_ID_MONITOR, subtype: 1, x: 1200, y: 500, hflip: false, vflip: false }, // 1-UP
    { id: OBJECT_ID_MONITOR, subtype: 5, x: 1300, y: 500, hflip: false, vflip: false }, // Fire Shield
    { id: OBJECT_ID_MONITOR, subtype: 7, x: 1400, y: 500, hflip: false, vflip: false }, // Bubble Shield
    { id: OBJECT_ID_MONITOR, subtype: 8, x: 1500, y: 500, hflip: false, vflip: false }, // Invincibility
    { id: OBJECT_ID_MONITOR, subtype: 2, x: 1600, y: 500, hflip: false, vflip: false }, // Eggman
  ]);

  // Subtype 3: Super Ring (+10)
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerAnim(0, 2);
  core.setPlayerYVel(0, 0x0200);
  stepStageObjects(monitors, core, 840, 380, 1, 0);
  assert.equal(monitors.entries[0]!.broken, true);
  assert.equal(core.ringCount, 15);
  assert.equal(core.playerYVel(0), -0x0200);

  // Subtype 4: Speed Shoes
  core.setPlayerXPos(0, pixelToPosition(1100));
  stepStageObjects(monitors, core, 940, 380, 2, 0);
  assert.equal(core.playerStatusSecondary(0) & STATUS2_SPEED_SHOES, STATUS2_SPEED_SHOES);
  assert.equal(core.playerSpeedShoesTimer(0), 150);
  assert.equal(core.maxSpeed, 0x0c00);
  assert.equal(core.acceleration, 0x0018);
  assert.equal(core.deceleration, 0x0080);

  // Subtype 1: 1-UP
  core.setPlayerXPos(0, pixelToPosition(1200));
  stepStageObjects(monitors, core, 1040, 380, 3, 0);
  assert.equal(core.lifeCount, 4);

  // Subtype 5 (Fire) then Subtype 7 (Bubble replaces Fire and restores air_left = 30)
  core.setPlayerXPos(0, pixelToPosition(1300));
  stepStageObjects(monitors, core, 1140, 380, 4, 0);
  assert.equal(
    core.playerStatusSecondary(0) & (STATUS2_SHIELD | STATUS2_FIRE_SHIELD),
    STATUS2_SHIELD | STATUS2_FIRE_SHIELD,
  );

  core.setPlayerXPos(0, pixelToPosition(1400));
  stepStageObjects(monitors, core, 1240, 380, 5, 0);
  assert.equal(
    core.playerStatusSecondary(0) &
      (STATUS2_SHIELD | STATUS2_FIRE_SHIELD | STATUS2_LIGHTNING_SHIELD | STATUS2_BUBBLE_SHIELD),
    STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD,
  );
  assert.equal(core.playerAirLeft(0), 30);

  // Subtype 2 (Eggman) hurts Sonic and strips Bubble Shield (preserving rings)
  core.setPlayerXPos(0, pixelToPosition(1600));
  stepStageObjects(monitors, core, 1440, 380, 6, 0);
  assert.equal(core.playerRoutine(0), 4);
  assert.equal(core.ringCount, 15);
  assert.equal(core.playerStatusSecondary(0) & STATUS2_SHIELD, 0);

  // Subtype 8 (Invincibility)
  core.setPlayerRoutine(0, 2);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerAnim(0, 2);
  core.setPlayerYVel(0, 0x0200);
  core.setPlayerXPos(0, pixelToPosition(1500));
  stepStageObjects(monitors, core, 1340, 380, 7, 0);
  assert.equal(core.playerStatusSecondary(0) & STATUS2_INVINCIBLE, STATUS2_INVINCIBLE);
  assert.equal(core.playerInvincibilityTimer(0), 150);
});

test('VT-SP2: Fire Shield Dash sets ±$0800 horizontal velocity, zeroes Y velocity, sets $2000 scroll delay, and dissipates in water', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP);
  core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_FIRE_SHIELD);
  core.setPlayerJumping(0, 1);
  core.setPlayerDoubleJumpFlag(0, 0);
  core.setPlayerYVel(0, -0x0200);
  core.ctrl1PressedLogical = CTRL_BUTTON_C;
  core.ctrl1HeldLogical = CTRL_BUTTON_C;

  sonicJumpHeight(core, 0);

  assert.equal(core.playerDoubleJumpFlag(0), 1);
  assert.equal(core.playerXVel(0), 0x0800);
  assert.equal(core.playerGroundVel(0), 0x0800);
  assert.equal(core.playerYVel(0), 0);
  assert.equal(core.hScrollFrameOffset, 0x2000);
  assert.equal(core.playerStatus(0) & STATUS_ROLL_JUMP, 0);

  // Facing left dashes at -$0800
  const leftCore = new CoreState();
  initPlayerState(leftCore, 0, 1000, 500);
  leftCore.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_FACING_LEFT);
  leftCore.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_FIRE_SHIELD);
  leftCore.setPlayerJumping(0, 1);
  leftCore.setPlayerYVel(0, -0x0100);
  leftCore.ctrl1PressedLogical = CTRL_BUTTON_A;
  leftCore.ctrl1HeldLogical = CTRL_BUTTON_A;
  sonicJumpHeight(leftCore, 0);
  assert.equal(leftCore.playerXVel(0), -0x0800);
  assert.equal(leftCore.playerGroundVel(0), -0x0800);

  // Entering water strips Fire Shield
  core.waterLevel = 490;
  core.setPlayerYPos(0, pixelToPosition(500));
  stepPlayerFrame(core, 0, undefined, 0);
  assert.equal(core.playerStatus(0) & STATUS_UNDERWATER, STATUS_UNDERWATER);
  assert.equal(core.playerStatusSecondary(0) & (STATUS2_SHIELD | STATUS2_FIRE_SHIELD), 0);
});

test('VT-SP3: Lightning Shield double jump (-$0580, jumping=0), ±64px magnetic attraction ($0030/$00C0), and water dissipation', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 500);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_LIGHTNING_SHIELD);
  core.setPlayerJumping(0, 1);
  core.setPlayerDoubleJumpFlag(0, 0);
  core.setPlayerYVel(0, -0x0100);
  core.ctrl1PressedLogical = CTRL_BUTTON_A;
  core.ctrl1HeldLogical = CTRL_BUTTON_A;

  sonicJumpHeight(core, 0);
  assert.equal(core.playerDoubleJumpFlag(0), 1);
  assert.equal(core.playerYVel(0), -0x0580);
  assert.equal(core.playerJumping(0), 0);

  // Ring attraction at (1050, 520) within ±64 px
  const rings: RingPlacement[] = [{ x: 1050, y: 520 }];
  const ringManager = createRingManagerState();
  loadRings(ringManager, rings, 900);
  testRingCollisions(ringManager, rings, core, 0);
  assert.equal(ringManager.ringStatusTable[0], RING_STATUS_ATTRACTED);
  assert.equal(ringManager.attractedCount, 1);

  // 1st step from rest: accelerates -$0030 on X and Y toward (1000, 500)
  stepAttractedRings(ringManager, core, 0);
  assert.equal(ringManager.attractedXVel[0], -0x0030);
  assert.equal(ringManager.attractedYVel[0], -0x0030);

  // Moving away (xVel = +$0100 while ringX >= playerX): accelerates -$00C0 (4x)
  ringManager.attractedXVel[0] = 0x0100;
  stepAttractedRings(ringManager, core, 0);
  assert.equal(ringManager.attractedXVel[0], 0x0040);

  // Losing Lightning Shield in water converts attracted ring to bouncing ring
  core.waterLevel = 490;
  stepPlayerFrame(core, 0, undefined, 0);
  assert.equal(core.playerStatusSecondary(0) & (STATUS2_SHIELD | STATUS2_LIGHTNING_SHIELD), 0);
  stepAttractedRings(ringManager, core, 0);
  assert.equal(ringManager.attractedCount, 0);
  assert.equal(ringManager.bouncingCount, 1);
});

test('VT-SP4: Bubble Shield bounce dives at +$0800, rebounds at -$0780 (or -$0400 underwater), allows consecutive bounces, and grants drowning immunity', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 1000, 480);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  core.setPlayerJumping(0, 1);
  core.setPlayerDoubleJumpFlag(0, 0);
  core.setPlayerXVel(0, 0x0300);
  core.setPlayerYVel(0, -0x0100);
  core.ctrl1PressedLogical = CTRL_BUTTON_B;
  core.ctrl1HeldLogical = CTRL_BUTTON_B;

  sonicJumpHeight(core, 0);
  assert.equal(core.playerDoubleJumpFlag(0), 1);
  assert.equal(core.playerXVel(0), 0);
  assert.equal(core.playerGroundVel(0), 0);
  assert.equal(core.playerYVel(0), 0x0800);

  // Land on flat floor at Y = 510 -> rebounds -$0780 and resets doubleJumpFlag to 0
  const floorTerrain = makeFlatFloorTerrain(510);
  core.setPlayerYPos(0, pixelToPosition(498));
  core.ctrl1PressedLogical = 0;
  core.ctrl1HeldLogical = 0;
  stepPlayerFrame(core, 0, floorTerrain, 0);

  assert.equal(core.playerYVel(0), -0x0780);
  assert.equal(core.playerStatus(0) & (STATUS_IN_AIR | STATUS_ROLLING), STATUS_IN_AIR | STATUS_ROLLING);
  assert.equal(core.playerJumping(0), 1);
  assert.equal(core.playerDoubleJumpFlag(0), 0);
  assert.equal(core.playerYRadius(0), 14);
  assert.equal(core.playerXRadius(0), 7);
  assert.equal(core.playerAnim(0), 2);

  // Underwater bounce uses -$0400 and oxygen never decays over 120 frames
  const uwCore = new CoreState();
  initPlayerState(uwCore, 0, 1000, 498);
  uwCore.waterLevel = 400;
  uwCore.setPlayerAirLeft(0, 30);
  uwCore.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_UNDERWATER);
  uwCore.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  uwCore.setPlayerJumping(0, 1);
  uwCore.setPlayerDoubleJumpFlag(0, 1);
  uwCore.setPlayerYVel(0, 0x0800);
  stepPlayerFrame(uwCore, 0, floorTerrain, 0);
  assert.equal(uwCore.playerYVel(0), -0x0400);

  for (let f = 0; f < 120; f = add16(f, 1)) {
    stepPlayerFrame(uwCore, PAD_BUTTON_B, undefined, 0);
  }
  assert.equal(uwCore.playerAirLeft(0), 30);
});

test('VT-SP5: Insta-Shield 48x48 hitbox destroys out-of-reach badnik, deflects projectiles, lasts 6 frames, and timers run 1200 frames', () => {
  // Insta-Shield activation and 48x48 attack at dx=20, dy=15
  const core = new CoreState();
  initPlayerState(core, 0, 500, 400);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerYRadius(0, 14);
  core.setPlayerXRadius(0, 7);
  core.setPlayerJumping(0, 1);
  core.setPlayerYVel(0, -0x0200);
  core.ctrl1PressedLogical = CTRL_BUTTON_C;
  core.ctrl1HeldLogical = CTRL_BUTTON_C;

  sonicJumpHeight(core, 0);
  assert.equal(core.playerDoubleJumpFlag(0), 1);
  assert.equal(core.instaShieldTimer, 6);

  const objects = createStageObjectsState([
    { id: OBJECT_ID_BLOOMINATOR, subtype: 0, x: 520, y: 415, hflip: false, vflip: false },
  ]);
  stepStageObjects(objects, core, 340, 280, 1, 0);
  assert.equal(objects.entries[0]!.broken, true);
  assert.equal(core.playerRoutine(0), 2);

  // Projectile inside 48x48 shield radius is deflected
  objects.projectileActive[0] = 1;
  objects.projectileHarmful[0] = 1;
  objects.projectileCount = 1;
  objects.projectileXPos[0] = pixelToPosition(512);
  objects.projectileYPos[0] = pixelToPosition(400);
  objects.projectileXVel[0] = -0x0100;
  objects.projectileYVel[0] = 0;
  objects.projectileGravity[0] = 0;
  stepStageObjects(objects, core, 340, 280, 2, 0);
  assert.equal(objects.projectileHarmful[0], 0);
  assert.equal(objects.projectileXVel[0] > 0, true);

  // After 6 frame steps, doubleJumpFlag transitions 1 -> 2
  for (let f = 0; f < 6; f = add16(f, 1)) {
    stepPlayerFrame(core, 0, undefined, 0);
  }
  assert.equal(core.instaShieldTimer, 0);
  assert.equal(core.playerDoubleJumpFlag(0), 2);

  // Invincibility & Speed Shoes expire after 150 * 8 = 1200 frames
  const timerCore = new CoreState();
  initPlayerState(timerCore, 0, 1000, 500);
  timerCore.setPlayerStatusSecondary(0, STATUS2_INVINCIBLE | STATUS2_SPEED_SHOES);
  timerCore.setPlayerInvincibilityTimer(0, 150);
  timerCore.setPlayerSpeedShoesTimer(0, 150);
  timerCore.maxSpeed = 0x0c00;
  timerCore.acceleration = 0x0018;
  timerCore.deceleration = 0x0080;

  // Run 1192 frames -> still active (timer = 1)
  for (let f = 0; f < 1192; f = add16(f, 1)) {
    stepPlayerFrame(timerCore, 0, undefined, 0);
  }
  assert.equal(timerCore.playerInvincibilityTimer(0), 1);
  assert.equal(timerCore.playerSpeedShoesTimer(0), 1);
  assert.equal(
    timerCore.playerStatusSecondary(0) & (STATUS2_INVINCIBLE | STATUS2_SPEED_SHOES),
    STATUS2_INVINCIBLE | STATUS2_SPEED_SHOES,
  );

  // Frame 1193 (levelFrameCounter === 1192, divisible by 8) -> drops to 0 and clears both flags & speed params
  stepPlayerFrame(timerCore, PAD_BUTTON_A & ~PAD_BUTTON_A, undefined, 0);
  assert.equal(timerCore.playerInvincibilityTimer(0), 0);
  assert.equal(timerCore.playerSpeedShoesTimer(0), 0);
  assert.equal(timerCore.playerStatusSecondary(0) & (STATUS2_INVINCIBLE | STATUS2_SPEED_SHOES), 0);
  assert.equal(timerCore.maxSpeed, 0x0600);
  assert.equal(timerCore.acceleration, 0x000c);
  assert.equal(timerCore.deceleration, 0x0080);
});
