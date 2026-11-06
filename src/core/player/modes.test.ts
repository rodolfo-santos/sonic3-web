import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CTRL_ACTION_BUTTONS,
  CTRL_DOWN,
  CTRL_RIGHT,
  CTRL_UP,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  initPlayerState,
  stepPlayerFrame,
  stepPlayerMode,
  type PlayerTerrainCollision,
} from './modes.ts';

function createFlatFloorTerrain(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(x: number, y: number, _path: SolidPath, out: CollisionResult): void {
      void x;
      out.dist = floorY - y;
      out.angle = 0;
    },
    findCeiling(x: number, y: number, _path: SolidPath, out: CollisionResult): void {
      void x;
      void y;
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      x: number,
      y: number,
      _path: SolidPath,
      out: CollisionResult,
      _direction?: WallDirection,
    ): void {
      void x;
      void y;
      void _direction;
      out.dist = 16;
      out.angle = 0;
    },
  };
}

// Test vectors MD-1 to MD-4 from docs/specs/player/modes.md:108-114

test('MD-1: Sonic_Modes selects Sonic_MdNormal when player_status & $06 == 0', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 512);
  const terrain = createFlatFloorTerrain(512 + 19);

  stepPlayerMode(state, 0, terrain);

  assert.equal(state.playerXPos(0), 0x01000000);
  assert.equal(state.playerYPos(0), 0x02000000);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('MD-2: Sonic_MdNormal exits early on jump frame without running MoveSprite', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 512);
  state.setPlayerGroundVel(0, 0x0200);
  state.setPlayerXVel(0, 0x0200);
  state.ctrl1PressedLogical = CTRL_ACTION_BUTTONS;
  const terrain = createFlatFloorTerrain(512 + 19);

  stepPlayerMode(state, 0, terrain);

  assert.equal(state.playerStatus(0) & 0x06, STATUS_IN_AIR | STATUS_ROLLING);
  assert.equal(state.playerJumping(0), 1);
  assert.equal(state.playerXVel(0), 0x0200);
  assert.equal(state.playerYVel(0), -0x0680);
  // Early exit: x_pos did NOT advance on the jump frame!
  assert.equal(state.playerXPos(0), 0x01000000);
  // y_pos shifted by +5 pixels for radius change (19 -> 14)
  assert.equal(state.playerYPos(0), 0x02050000);
});

test('MD-3: Frame after jump enters Sonic_MdJump and integrates velocity with +$38 gravity', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 517);
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  state.setPlayerJumping(0, 1);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerXVel(0, 0x0200);
  state.setPlayerYVel(0, -0x0680);
  state.ctrl1HeldLogical = CTRL_ACTION_BUTTONS;
  const terrain = createFlatFloorTerrain(600);

  stepPlayerMode(state, 0, terrain);

  assert.equal(state.playerXPos(0), 0x01020000);
  assert.equal(state.playerYPos(0), 0x01fe8000);
  assert.equal(state.playerYVel(0), -0x0648); // $F9B8 (-1608)
});

test('MD-4: Sonic_MdJump underwater subtracts $28 after MoveSprite_TestGravity for net +$10 gravity', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 256, 512);
  state.setPlayerStatus(0, STATUS_UNDERWATER | STATUS_IN_AIR | STATUS_ROLLING);
  state.setPlayerJumping(0, 1);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, -0x0380); // $FC80 (-896)
  state.ctrl1HeldLogical = CTRL_ACTION_BUTTONS;
  const terrain = createFlatFloorTerrain(600);

  stepPlayerMode(state, 0, terrain);

  assert.equal(state.playerYPos(0), 0x01fc8000);
  assert.equal(state.playerYVel(0), -0x0370); // $FC90 (-880)
});

test('Two-sensor foot collision keeps player supported on ledge when center X is over empty air', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 200, 100);
  // Ledge ends at x = 195: center (200) and right foot (209) are over empty abyss,
  // but left foot (200 - 9 = 191) is still on the ledge at y = 119!
  const ledgeTerrain: PlayerTerrainCollision = {
    findFloor(x: number, y: number, _path: SolidPath, out: CollisionResult): void {
      if (x <= 195) {
        out.dist = 119 - y;
        out.angle = 0;
      } else {
        out.dist = 31;
        out.angle = 0;
      }
    },
    findCeiling(_x: number, _y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(_x: number, _y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
  };

  stepPlayerMode(state, 0, ledgeTerrain);

  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0, 'supported by left foot sensor');
  assert.equal(state.playerYPos(0), 0x00640000);

  // Move X to 206 so both feet (197 and 215) are past the ledge (x > 195)
  state.setPlayerXPos(0, 0x00ce0000);
  stepPlayerMode(state, 0, ledgeTerrain);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR, 'walks off ledge when both sensors see air');
});

test('Ground and air wall collision stops horizontal movement and sets pushing on ground', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  state.setPlayerGroundVel(0, 0x0400);
  state.ctrl1HeldLogical = CTRL_RIGHT;

  // Vertical wall at X = 112
  const wallTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 119 - y;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      x: number,
      _y: number,
      _path: SolidPath,
      out: CollisionResult,
      direction?: WallDirection,
    ): void {
      if (direction === 'right') {
        out.dist = 112 - x;
        out.angle = 0x40;
      } else {
        out.dist = 16;
        out.angle = 0;
      }
    },
  };

  stepPlayerMode(state, 0, wallTerrain);

  assert.equal(state.playerGroundVel(0), 0);
  assert.equal(state.playerXVel(0), 0);
  assert.equal(state.playerStatus(0) & STATUS_PUSHING, STATUS_PUSHING);
});

test('Landing from jump restores standing radius and converts slope landing velocity to ground_vel', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 106);
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  state.setPlayerJumping(0, 1);
  state.setPlayerYRadius(0, 14);
  state.setPlayerXRadius(0, 7);
  state.setPlayerXVel(0, 0x0100);
  state.setPlayerYVel(0, 0x0400); // falling at 4 px/frame

  // Slope of angle $20 (45 degrees) with surface at Y = 120
  const slopeTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 120 - y;
      out.angle = 0x20;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(_x: number, _y: number, _path: SolidPath, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
  };

  stepPlayerMode(state, 0, slopeTerrain);

  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
  assert.equal(state.playerStatus(0) & STATUS_ROLLING, 0);
  assert.equal(state.playerJumping(0), 0);
  assert.equal(state.playerYRadius(0), 19, 'restored default standing y_radius');
  assert.equal(state.playerXRadius(0), 9, 'restored default standing x_radius');
  assert.equal(state.playerYPos(0) >> 16, 120 - 19, 'center Y placed at surfaceY - standingYRadius');
  assert.equal(state.playerAngle(0), 0x20);
  assert.equal(state.playerGroundVel(0) > 0, true);
});

test('Sonic_MdRoll enters from crouch in motion and executes roll physics and unroll', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  state.setPlayerCharacterId(0, CHARACTER_SONIC);
  state.setPlayerGroundVel(0, 0x0200);
  const terrain = createFlatFloorTerrain(119);

  // Press down while moving at $0200 -> sonicMove applies ground friction (-12 -> $01F4), then sonicKnuxRoll enters rolling in step 5
  stepPlayerFrame(state, CTRL_DOWN, terrain);
  assert.equal(state.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  assert.equal(state.playerYRadius(0), 14);
  assert.equal(state.playerGroundVel(0), 0x01f4);

  // Next frame dispatches to Sonic_MdRoll (mode 4), applying roll friction (-6 -> $01EE)
  stepPlayerFrame(state, 0, terrain);
  assert.equal(state.playerStatus(0) & STATUS_ROLLING, STATUS_ROLLING);
  assert.equal(state.playerGroundVel(0), 0x01ee);
});

test('Look up and crouch delay camera Distance_from_top by 120 frames', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  const terrain = createFlatFloorTerrain(119);

  for (let i = 0; i < 119; i += 1) {
    stepPlayerFrame(state, CTRL_UP, terrain);
  }
  assert.equal(state.distanceFromTop, 0x0060, 'does not scroll before 120 frames');

  stepPlayerFrame(state, CTRL_UP, terrain);
  assert.equal(state.distanceFromTop, 0x005e, 'decrements by 2 on frame 120');

  // Releasing UP returns Distance_from_top to $60
  stepPlayerFrame(state, 0, terrain);
  assert.equal(state.distanceFromTop, 0x0060);
});
