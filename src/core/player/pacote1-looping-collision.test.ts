import assert from 'node:assert/strict';
import test from 'node:test';
import { add16, pixelToPosition, positionToPixel } from '../fixed/index.ts';
import {
  OBJECT_ID_MONITOR,
  OBJECT_ID_SPRING,
  createStageObjectsState,
  stepStageObjects,
} from '../objects/stage-objects.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CTRL_LEFT,
  CTRL_RIGHT,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_SHIELD,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
} from '../state/types.ts';
import { sonicChgJumpDir } from './jump.ts';
import {
  checkGroundWallCollision,
  initPlayerState,
  playerLevelBound,
  sonicKnuxDoLevelCollision,
  stepPlayerFrame,
  type PlayerTerrainCollision,
} from './modes.ts';
import type { CollisionResult, SolidPath, WallDirection } from '../collision/types.ts';

test('Pacote 1.1: CalcRoomInFront skips non-cardinal steep angles ($41..$7F, $81..$BF) and rotates probes in loops', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 200, 200);

  let wallCalled = false;
  let ceilingCalled = false;

  const loopTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      ceilingCalled = true;
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      _x: number,
      _y: number,
      _path: SolidPath | number,
      out: CollisionResult,
      _direction?: WallDirection,
    ): void {
      void _direction;
      wallCalled = true;
      out.dist = -4;
      out.angle = 0x40;
    },
  };

  // Steep looping angle $50 (between $41 and $7F): must ignore CalcRoomInFront
  state.setPlayerAngle(0, 0x50);
  state.setPlayerGroundVel(0, 0x0800);
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerYVel(0, 0x0600);
  checkGroundWallCollision(state, 0, loopTerrain);
  assert.equal(wallCalled, false);
  assert.equal(state.playerGroundVel(0), 0x0800);

  // Vertical right wall of loop ($C0) moving right/up: D = ($C0 - $40) & $FF = $80 -> probes ceiling, not wall
  state.setPlayerAngle(0, 0xc0);
  state.setPlayerGroundVel(0, 0x0800);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, -0x0800);
  checkGroundWallCollision(state, 0, loopTerrain);
  assert.equal(ceilingCalled, true);
  assert.equal(wallCalled, false);
  assert.equal(state.playerGroundVel(0), 0x0800);
});

test('Pacote 1.2: sonicKnuxDoLevelCollision uses Q_air via getArcTan and transfers groundVel = yVel on $40/$C0 walls', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0x0600); // Q_air = $C0 (moving right)
  state.setPlayerYVel(0, 0x0240);

  let floorCalled = false;
  let ceilingCalled = false;
  const rightWallTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      floorCalled = true;
      out.dist = 16;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      ceilingCalled = true;
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      _x: number,
      _y: number,
      _path: SolidPath | number,
      out: CollisionResult,
      direction?: WallDirection,
    ): void {
      if (direction === 'right') {
        out.dist = -3;
        out.angle = 0xc0;
      } else {
        out.dist = 16;
        out.angle = 0;
      }
    },
  };

  sonicKnuxDoLevelCollision(state, 0, rightWallTerrain);
  assert.equal(positionToPixel(state.playerXPos(0)), 97);
  assert.equal(state.playerXVel(0), 0);
  assert.equal(state.playerGroundVel(0), 0x0240);
  assert.equal(ceilingCalled, false, 'yVel >= 0 checks floor instead of ceiling in $C0');
  assert.equal(floorCalled, true);

  // Moving left and upward (Q_air = $40, yVel < 0) checks ceiling instead of floor
  const leftState = new CoreState();
  initPlayerState(leftState, 0, 100, 200);
  leftState.setPlayerStatus(0, STATUS_IN_AIR);
  leftState.setPlayerXVel(0, -0x0600);
  leftState.setPlayerYVel(0, -0x0100);
  floorCalled = false;
  ceilingCalled = false;
  const ceilingHitTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      floorCalled = true;
      out.dist = -5;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      ceilingCalled = true;
      out.dist = -2;
      out.angle = 0x80;
    },
    findWall(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
  };
  sonicKnuxDoLevelCollision(leftState, 0, ceilingHitTerrain);
  assert.equal(ceilingCalled, true);
  assert.equal(floorCalled, false);
  assert.equal(leftState.playerYVel(0), 0);
  assert.equal(positionToPixel(leftState.playerYPos(0)), 202);
});

test('Pacote 2: Q_air === 0x80 attaches to curved loop ceiling ($20..$5F / $A0..$DF) and zeroes yVel on flat ceiling ($80)', () => {
  const curvedTerrain = (ceilAngle: number): PlayerTerrainCollision => ({
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = -3;
      out.angle = ceilAngle;
    },
    findWall(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
  });

  // Right-side curved loop ceiling ($B0 -> bit 7 set -> groundVel = -yVel = +$0600)
  const rightCurve = new CoreState();
  initPlayerState(rightCurve, 0, 200, 200);
  rightCurve.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_PUSHING);
  rightCurve.setPlayerYRadius(0, 14);
  rightCurve.setPlayerXRadius(0, 7);
  rightCurve.setPlayerJumping(0, 1);
  rightCurve.setPlayerDoubleJumpFlag(0, 1);
  rightCurve.chainBonusCounter = 3;
  rightCurve.instaShieldTimer = 4;
  rightCurve.setPlayerXVel(0, 0);
  rightCurve.setPlayerYVel(0, -0x0600); // Q_air === $80

  sonicKnuxDoLevelCollision(rightCurve, 0, curvedTerrain(0xb0));

  assert.equal(positionToPixel(rightCurve.playerYPos(0)), 203);
  assert.equal(rightCurve.playerAngle(0), 0xb0);
  assert.equal(rightCurve.playerGroundVel(0), 0x0600);
  assert.equal(rightCurve.playerStatus(0) & (STATUS_IN_AIR | STATUS_PUSHING | STATUS_ROLL_JUMP), 0);
  assert.equal(rightCurve.playerJumping(0), 0);
  assert.equal(rightCurve.playerDoubleJumpFlag(0), 0);
  assert.equal(rightCurve.chainBonusCounter, 0);
  assert.equal(rightCurve.instaShieldTimer, 0);
  assert.equal(rightCurve.playerAnim(0), 0);
  assert.equal(rightCurve.playerYRadius(0), 19);
  assert.equal(rightCurve.playerXRadius(0), 9);

  // Left-side curved loop ceiling ($50 -> bit 7 clear -> groundVel = yVel = -$0600)
  const leftCurve = new CoreState();
  initPlayerState(leftCurve, 0, 200, 200);
  leftCurve.setPlayerStatus(0, STATUS_IN_AIR);
  leftCurve.setPlayerXVel(0, 0);
  leftCurve.setPlayerYVel(0, -0x0600);
  sonicKnuxDoLevelCollision(leftCurve, 0, curvedTerrain(0x50));
  assert.equal(leftCurve.playerAngle(0), 0x50);
  assert.equal(leftCurve.playerGroundVel(0), -0x0600);
  assert.equal(leftCurve.playerStatus(0) & STATUS_IN_AIR, 0);

  // Flat ceiling ($80): zeroes yVel and remains in air
  const flatCeil = new CoreState();
  initPlayerState(flatCeil, 0, 200, 200);
  flatCeil.setPlayerStatus(0, STATUS_IN_AIR);
  flatCeil.setPlayerXVel(0, 0);
  flatCeil.setPlayerYVel(0, -0x0500);
  sonicKnuxDoLevelCollision(flatCeil, 0, curvedTerrain(0x80));
  assert.equal(flatCeil.playerYVel(0), 0);
  assert.equal(flatCeil.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
});

test('Pacote 1.2b: Bubble Shield bounce on sloped landing zeroes prior velocity before rebounding', () => {
  const core = new CoreState();
  initPlayerState(core, 0, 200, 498);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerStatusSecondary(0, STATUS2_SHIELD | STATUS2_BUBBLE_SHIELD);
  core.setPlayerYRadius(0, 14);
  core.setPlayerXRadius(0, 7);
  core.setPlayerJumping(0, 1);
  core.setPlayerDoubleJumpFlag(0, 1);
  core.setPlayerXVel(0, 0x0100);
  core.setPlayerYVel(0, 0x0800);

  const slopeTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 510 - y;
      out.angle = 0x10; // gentle/moderate slope so landing sets yVel = 0x0400 without bubble zeroing
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
  };

  sonicKnuxDoLevelCollision(core, 0, slopeTerrain);
  // Prior downward velocity (+0x0400) was cleared before applying perpendicular $0780 rebound (~ -1770 at angle $10)
  assert.equal(core.playerYVel(0) <= -0x0600, true);
  assert.equal(core.playerGroundVel(0), 0);
});

test('Pacote 1.3: playerLevelBound triggers Kill_Character below cameraMaxYPos + 256', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 500, 500);
  state.cameraMaxYPos = 912;
  state.setPlayerYPos(0, pixelToPosition(912 + 257));

  playerLevelBound(state, 0);

  assert.equal(state.playerRoutine(0), 6);
  assert.equal(state.playerYVel(0), -0x0700);
  assert.equal(state.playerXVel(0), 0);
  assert.equal(state.playerGroundVel(0), 0);
});

test('Pacote 1.4: sonicChgJumpDir locks air steering during moveLock, springs clear jump/roll flags, and monitors support halfW=25 + bottom bounce', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 1000, 500);
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP);
  state.setPlayerJumping(0, 1);
  state.setPlayerDoubleJumpFlag(0, 1);
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerYVel(0, 0x0100);
  state.setPlayerMoveLock(0, 15);
  state.ctrl1HeldLogical = CTRL_LEFT;

  sonicChgJumpDir(state, 0);
  assert.equal(state.playerXVel(0), 0x0400, 'air direction ignored while playerMoveLock > 0');

  // stepPlayerFrame decrements moveLock while airborne; after 15 frames control is restored
  for (let f = 0; f < 15; f = add16(f, 1)) {
    stepPlayerFrame(state, CTRL_LEFT, undefined, 0);
  }
  assert.equal(state.playerMoveLock(0), 0);
  assert.equal(state.playerXVel(0), 0x0400);

  state.setPlayerStatus(0, STATUS_IN_AIR);
  stepPlayerFrame(state, CTRL_RIGHT, undefined, 0);
  assert.equal(state.playerXVel(0) > 0x0400, true);

  // Upward spring clears jumping, doubleJumpFlag, rolling and rollJump, sets routine = 2
  const springCore = new CoreState();
  initPlayerState(springCore, 0, 1000, 480);
  springCore.setPlayerStatus(0, STATUS_ON_OBJECT | STATUS_ROLLING | STATUS_ROLL_JUMP);
  springCore.setPlayerJumping(0, 1);
  springCore.setPlayerDoubleJumpFlag(0, 1);
  springCore.setPlayerYVel(0, 0x0200);
  const springs = createStageObjectsState([
    { id: OBJECT_ID_SPRING, subtype: 0x00, x: 1000, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(springs, springCore, 840, 380, 1, 0);
  assert.equal(springCore.playerJumping(0), 0);
  assert.equal(springCore.playerDoubleJumpFlag(0), 0);
  assert.equal(springCore.playerStatus(0) & (STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT), 0);
  assert.equal(springCore.playerRoutine(0), 2);

  // Monitor solid halfW = 25 allows standing at x + 22 and bottom hit (yVel < 0) rebounds yVel
  const monCore = new CoreState();
  initPlayerState(monCore, 0, 1022, 470);
  monCore.setPlayerYVel(0, 0x0100);
  const monitors = createStageObjectsState([
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1000, y: 500, hflip: false, vflip: false },
    { id: OBJECT_ID_MONITOR, subtype: 3, x: 1200, y: 500, hflip: false, vflip: false },
  ]);
  stepStageObjects(monitors, monCore, 840, 380, 1, 0);
  assert.equal(monitors.entries[0]!.broken, false);
  assert.equal(monCore.playerStatus(0) & STATUS_ON_OBJECT, STATUS_ON_OBJECT);

  const botCore = new CoreState();
  initPlayerState(botCore, 0, 1200, 520);
  botCore.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  botCore.setPlayerYRadius(0, 14);
  botCore.setPlayerXRadius(0, 7);
  botCore.setPlayerAnim(0, 2);
  botCore.setPlayerYVel(0, -0x0400);
  stepStageObjects(monitors, botCore, 1040, 380, 2, 0);
  assert.equal(monitors.entries[1]!.broken, true);
  assert.equal(botCore.playerYVel(0), 0x0400);
  assert.equal(add16(botCore.ringCount, 0), 10);
});
