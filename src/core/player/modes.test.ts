import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import { positionToPixel } from '../fixed/index.ts';
import { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CTRL_ACTION_BUTTONS,
  CTRL_DOWN,
  CTRL_LEFT,
  CTRL_RIGHT,
  CTRL_UP,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { sonicMove } from './ground-movement.ts';
import {
  checkGroundWallCollision,
  computeSonicSlopeAnimation,
  createCameraHistoryState,
  initPlayerState,
  moveCameraX,
  moveCameraY,
  playerAnglePos,
  playerLevelBound,
  sonicKnuxDoLevelCollision,
  stepPlayerFrame,
  stepPlayerMode,
  updateAIZ1CameraBounds,
  type CameraHistoryState,
  type PlayerTerrainCollision,
} from './modes.ts';

function createFlatFloorTerrain(floorY: number): PlayerTerrainCollision {
  return {
    findFloor(x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      void x;
      out.dist = floorY - y;
      out.angle = 0;
    },
    findCeiling(x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      void x;
      void y;
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      x: number,
      y: number,
      _path: SolidPath | number,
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
    findFloor(x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      if (x <= 195) {
        out.dist = 119 - y;
        out.angle = 0;
      } else {
        out.dist = 31;
        out.angle = 0;
      }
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
    findFloor(_x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 119 - y;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      x: number,
      _y: number,
      _path: SolidPath | number,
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
    findFloor(_x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 120 - y;
      out.angle = 0x20;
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

// Spec sonic-move.md (corrected 2026-11-19): holding UP moves Distance_from_top toward $C8 (camera
// goes up), holding DOWN toward 8 (camera goes down), only after the 120-frame delay.
test('Look up and crouch delay camera Distance_from_top by 120 frames', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 100);
  const terrain = createFlatFloorTerrain(119);

  for (let i = 0; i < 119; i += 1) {
    stepPlayerFrame(state, CTRL_UP, terrain);
  }
  assert.equal(state.distanceFromTop, 0x0060, 'does not scroll before 120 frames');

  stepPlayerFrame(state, CTRL_UP, terrain);
  assert.equal(state.distanceFromTop, 0x0062, 'looking up increases by 2 on frame 120');

  // Releasing UP returns Distance_from_top to $60
  stepPlayerFrame(state, 0, terrain);
  assert.equal(state.distanceFromTop, 0x0060);

  const down = new CoreState();
  initPlayerState(down, 0, 100, 100);
  for (let i = 0; i < 120; i += 1) {
    stepPlayerFrame(down, CTRL_DOWN, terrain);
  }
  assert.equal(down.distanceFromTop, 0x005e, 'crouching decreases by 2 on frame 120');
});

test('Look up and crouch stop at the $C8 and 8 limits', () => {
  const up = new CoreState();
  initPlayerState(up, 0, 100, 100);
  const terrain = createFlatFloorTerrain(119);
  for (let i = 0; i < 400; i += 1) {
    stepPlayerFrame(up, CTRL_UP, terrain);
  }
  assert.equal(up.distanceFromTop, 0x00c8);

  const down = new CoreState();
  initPlayerState(down, 0, 100, 100);
  for (let i = 0; i < 400; i += 1) {
    stepPlayerFrame(down, CTRL_DOWN, terrain);
  }
  assert.equal(down.distanceFromTop, 0x0008);
});

test('Look up and crouch swap direction and limits under reverse gravity ($D8 and $18)', () => {
  const terrain = createFlatFloorTerrain(119);
  const up = new CoreState();
  initPlayerState(up, 0, 100, 100);
  up.reverseGravityFlag = 1;
  for (let i = 0; i < 120; i += 1) {
    stepPlayerFrame(up, CTRL_UP, terrain);
  }
  assert.equal(up.distanceFromTop, 0x005e, 'looking up decreases under reverse gravity');
  for (let i = 0; i < 400; i += 1) {
    stepPlayerFrame(up, CTRL_UP, terrain);
  }
  assert.equal(up.distanceFromTop, 0x0018);

  const down = new CoreState();
  initPlayerState(down, 0, 100, 100);
  down.reverseGravityFlag = 1;
  for (let i = 0; i < 520; i += 1) {
    stepPlayerFrame(down, CTRL_DOWN, terrain);
  }
  assert.equal(down.distanceFromTop, 0x00d8);
});

// Test vectors CL-6, CL-7 (docs/specs/level/collision.md:274-275) and PL-COL-01..PL-COL-10 (docs/specs/player/collision.md:298-309)

function createDualSensorFloorTerrain(
  distRight: number,
  angleRight: number,
  distLeft: number,
  angleLeft: number,
): PlayerTerrainCollision {
  return {
    findFloor(x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      if (x >= 100) {
        out.dist = distRight;
        if (angleRight !== 0x03) {
          out.angle = angleRight;
        }
      } else {
        out.dist = distLeft;
        if (angleLeft !== 0x03) {
          out.angle = angleLeft;
        }
      }
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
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
      out.dist = 16;
      out.angle = 0;
    },
  };
}

test('PL-COL-01: Flat ground with both sensors supported (dist_R = 0, dist_L = 0)', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0x00);

  playerAnglePos(state, 0, createDualSensorFloorTerrain(0, 0x00, 0, 0x00));

  assert.equal(state.playerAngle(0), 0x00);
  assert.equal(state.playerYPos(0) >> 16, 200);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('PL-COL-02 & CL-6: 45-degree slope selects closer sensor and adjusts penetration/snap', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0x20);
  state.setPlayerXVel(0, 0x0400);

  // PL-COL-02: dist_R = -2 (Primary = $20), dist_L = +3 (Secondary = $20) -> d_min = -2, y_pos += -2
  playerAnglePos(state, 0, createDualSensorFloorTerrain(-2, 0x20, 3, 0x20));
  assert.equal(state.playerAngle(0), 0x20);
  assert.equal(state.playerYPos(0) >> 16, 198);

  // CL-6: angle = $00, x_vel = $0200, dist_R = +3 ($F0), dist_L = +1 ($F4) -> d_min = +1, angle = $F4, y_pos += +1
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0x00);
  state.setPlayerXVel(0, 0x0200);
  playerAnglePos(state, 0, createDualSensorFloorTerrain(3, 0xf0, 1, 0xf4));
  assert.equal(state.playerAngle(0), 0xf4);
  assert.equal(state.playerYPos(0) >> 16, 201);
});

test('PL-COL-03 & CL-7: Platform ledge with one foot in empty air and odd-angle filter', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0x04);

  // dist_R = +24 (empty, sentinel $03), dist_L = 0, Secondary_Angle = $01 (odd)
  playerAnglePos(state, 0, createDualSensorFloorTerrain(24, 0x03, 0, 0x01));

  assert.equal(state.playerAngle(0), 0x00, 'odd angle rounds (0x04 + 0x20) & 0xC0 to 0x00');
  assert.equal(state.playerYPos(0) >> 16, 200);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('PL-COL-04: Abrupt angular step (>= 45 degrees / $20) snaps angle to cardinal quadrant', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0x00);

  // dist_R = -1, Primary_Angle = $30 (diff = $30 >= $20)
  playerAnglePos(state, 0, createDualSensorFloorTerrain(-1, 0x30, 4, 0x30));

  assert.equal(state.playerAngle(0), 0x00, 'rejects >= $20 angular jump and snaps to cardinal $00');
  assert.equal(state.playerYPos(0) >> 16, 199);
});

test('PL-COL-05: Fast downhill slope adhesion via dynamic max_snap = min(14, V + 4)', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0xe0);
  state.setPlayerXVel(0, 0x0600); // V = 6 -> max_snap = min(14, 6 + 4) = 10

  // dist_R = +8, dist_L = +9 -> d_min = 8 <= 10 -> adheres!
  playerAnglePos(state, 0, createDualSensorFloorTerrain(8, 0xe0, 9, 0xe0));

  assert.equal(state.playerYPos(0) >> 16, 208);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('PL-COL-06: Detachment into air when floor distance exceeds max_snap', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerAngle(0, 0x00);
  state.setPlayerXVel(0, 0x0200); // V = 2 -> max_snap = min(14, 2 + 4) = 6

  // dist_R = +15, dist_L = +18 -> d_min = 15 > 6 -> detaches!
  playerAnglePos(state, 0, createDualSensorFloorTerrain(15, 0x00, 18, 0x00));

  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, STATUS_IN_AIR);
  assert.equal(state.playerPrevAnim(0), 1);
});

test('PL-COL-07: Airborne landing on flat floor within penetration tolerance T = -(V + 8)', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0x0300);
  state.setPlayerYVel(0, 0x0400); // 4 px/frame -> T = -(4 + 8) = -12

  // dist_R = -3 >= -12 -> lands!
  sonicKnuxDoLevelCollision(state, 0, createDualSensorFloorTerrain(-3, 0x00, 2, 0x00));

  assert.equal(state.playerYPos(0) >> 16, 197);
  assert.equal(state.playerYVel(0), 0);
  assert.equal(state.playerGroundVel(0), 0x0300);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
});

test('PL-COL-08: Ceiling impact during jump pushes player down and zeroes upward velocity', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerYVel(0, -0x0500);

  const ceilingTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = -4;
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
      out.dist = 16;
      out.angle = 0;
    },
  };

  sonicKnuxDoLevelCollision(state, 0, ceilingTerrain);

  assert.equal(state.playerYPos(0) >> 16, 204, 'pushed 4 pixels downward (y_pos -= -4)');
  assert.equal(state.playerYVel(0), 0);
});

test('PL-COL-09 & PL-COL-10: Predictive ground wall sensor sets Status_Push and reversing direction clears it', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerGroundVel(0, 0x0500);
  state.setPlayerXVel(0, 0x0500);

  state.ctrl1HeldLogical = CTRL_RIGHT;
  let probedY = 0;
  const wallTerrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 0;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      _x: number,
      y: number,
      _path: SolidPath | number,
      out: CollisionResult,
      _direction?: WallDirection,
    ): void {
      void _direction;
      probedY = y;
      out.dist = -2;
      out.angle = 0x40;
    },
  };

  // PL-COL-09: Predictive wall collision on flat ground (adds +8px to Y_pred = 200 + 8 = 208)
  checkGroundWallCollision(state, 0, wallTerrain);
  assert.equal(probedY, 208, 'flat ground adds +8px vertical offset to predictive wall probe');
  assert.equal(state.playerGroundVel(0), 0);
  assert.equal(state.playerXVel(0), 0);
  assert.equal(state.playerStatus(0) & STATUS_PUSHING, STATUS_PUSHING);

  // PL-COL-10: Pressing left while stopped against right wall clears Status_Push and sets prev_anim = 1
  state.ctrl1HeldLogical = CTRL_LEFT;
  sonicMove(state, 0);
  assert.equal(state.playerStatus(0) & STATUS_PUSHING, 0);
  assert.equal(state.playerPrevAnim(0), 1);
});

test('SP-5 & Sonic_Ani_Slope: computeSonicSlopeAnimation calculates slopeBank (0..3) and objHFlip/objVFlip across all quadrants', () => {
  // 0° flat ground facing right ($00, status = 0)
  const flatRight = computeSonicSlopeAnimation(0x00, 0x00);
  assert.equal(flatRight.slopeBank, 0);
  assert.equal(flatRight.objHFlip, false);
  assert.equal(flatRight.objVFlip, false);

  // 0° flat ground facing left ($00, status = STATUS_FACING_LEFT)
  const flatLeft = computeSonicSlopeAnimation(0x00, STATUS_FACING_LEFT);
  assert.equal(flatLeft.slopeBank, 0);
  assert.equal(flatLeft.objHFlip, true);
  assert.equal(flatLeft.objVFlip, false);

  // 45° diagonal slope rising right ($E0, facing right) -> slopeBank = 1 (45°)
  const slope45Right = computeSonicSlopeAnimation(0xe0, 0x00);
  assert.equal(slope45Right.slopeBank, 1);
  assert.equal(slope45Right.objHFlip, false);
  assert.equal(slope45Right.objVFlip, false);

  // 45° diagonal slope rising left ($20, facing left) -> slopeBank = 1 (45°)
  const slope45Left = computeSonicSlopeAnimation(0x20, STATUS_FACING_LEFT);
  assert.equal(slope45Left.slopeBank, 1);
  assert.equal(slope45Left.objHFlip, true);
  assert.equal(slope45Left.objVFlip, false);

  // SP-5: 270° right vertical wall ($C0, facing right) -> slopeBank = 2 (90°), bank_offset = 16 ($10)
  const wallRight = computeSonicSlopeAnimation(0xc0, 0x00);
  assert.equal(wallRight.slopeBank, 2);
  assert.equal(wallRight.objHFlip, false);
  assert.equal(wallRight.objVFlip, false);

  // 90° left vertical wall ($40, facing left) -> slopeBank = 2 (90°), H-flipped
  const wallLeft = computeSonicSlopeAnimation(0x40, STATUS_FACING_LEFT);
  assert.equal(wallLeft.slopeBank, 2);
  assert.equal(wallLeft.objHFlip, true);
  assert.equal(wallLeft.objVFlip, false);

  // 135° upper-right ceiling slope ($A0, facing right) -> slopeBank = 3 (135°)
  const slope135Right = computeSonicSlopeAnimation(0xa0, 0x00);
  assert.equal(slope135Right.slopeBank, 3);
  assert.equal(slope135Right.objHFlip, false);
  assert.equal(slope135Right.objVFlip, false);

  // 180° inverted ceiling ($80, facing right) -> upper quadrant inverts both H and V flip (render_flags ^= $03)
  const ceilingRight = computeSonicSlopeAnimation(0x80, 0x00);
  assert.equal(ceilingRight.slopeBank, 0);
  assert.equal(ceilingRight.objHFlip, true);
  assert.equal(ceilingRight.objVFlip, true);
});

test('CAM-1: MoveCameraX horizontal deadzone [144..160) and 24 px/frame saturated damping', () => {
  const state = new CoreState();
  state.cameraXPos = 1000;
  state.cameraMinXPos = 100;
  state.cameraMaxXPos = 5000;

  // Passo 1: player_x = 1150 -> player_screen_x = 150 (dentro de [144, 160))
  initPlayerState(state, 0, 1150, 100);
  state.cameraXPos = 1000;
  const step1 = moveCameraX(state, 0);
  assert.equal(state.cameraXPos, 1000, 'camera does not move in deadzone');
  assert.equal(step1, 0);

  // Passo 2: player_x = 1170 -> player_screen_x = 170 -> diff_right = 10 < 24
  initPlayerState(state, 0, 1170, 100);
  state.cameraXPos = 1000;
  const step2 = moveCameraX(state, 0);
  assert.equal(state.cameraXPos, 1010, 'camera moves +10 px right proportionally');
  assert.equal(step2, 10);

  // Passo 3: player_x = 1250, camera = 1010 -> player_screen_x = 240 -> diff_right = 80 -> saturado em 24
  initPlayerState(state, 0, 1250, 100);
  state.cameraXPos = 1010;
  const step3 = moveCameraX(state, 0);
  assert.equal(state.cameraXPos, 1034, 'camera saturated at +24 px right');
  assert.equal(step3, 24);

  // Passo 4: player_x = 1100, camera = 1034 -> player_screen_x = 66 -> diff_left = -78 -> saturado em -24
  initPlayerState(state, 0, 1100, 100);
  state.cameraXPos = 1034;
  const step4 = moveCameraX(state, 0);
  assert.equal(state.cameraXPos, 1010, 'camera saturated at -24 px left');
  assert.equal(step4, -24);
});

test('CAM-2: H_scroll_frame_offset delays horizontal camera tracking via Pos_table', () => {
  const state = new CoreState();
  state.cameraXPos = 2000;
  state.cameraMinXPos = 0;
  state.cameraMaxXPos = 10000;
  initPlayerState(state, 0, 2300, 100);
  state.cameraXPos = 2000;

  // Buffer circular Pos_table de 256 bytes (64 entradas de 4 bytes)
  const posTable = new Uint16Array(256);
  // No hist_index = 68, armazena a posição de 2 quadros atrás: 2150
  posTable[68] = 2150;

  const history: CameraHistoryState = {
    hScrollFrameOffset: 0x0200,
    posTableIndex: 80,
    posTable,
  };

  const step = moveCameraX(state, 0, history);
  assert.equal(history.hScrollFrameOffset, 0x0100, 'decremented by $0100');
  assert.equal(state.cameraXPos, 2000, 'camera ignored current X=2300 and remained at 2000 using historical X=2150');
  assert.equal(step, 0);
});

test('CAM-3: MoveCameraY smooth 6 px/frame and fast 24 px/frame ground vertical damping', () => {
  const state = new CoreState();
  state.distanceFromTop = 96;
  state.cameraMinYPos = 0;
  state.cameraMaxYPos = 2000;
  state.cameraYPos = 500;

  // Passo 1: solo suave, ground_vel = $0400 (< $0800), player_y = 620
  initPlayerState(state, 0, 100, 620);
  state.distanceFromTop = 96;
  state.cameraMinYPos = 0;
  state.cameraMaxYPos = 2000;
  state.cameraYPos = 500;
  state.setPlayerGroundVel(0, 0x0400);
  state.setPlayerStatus(0, 0); // on ground, not rolling

  const step1 = moveCameraY(state, 0);
  assert.equal(state.cameraYPos, 506, 'smooth damping limits step to +6 px');
  assert.equal(step1, 6);

  // Passo 2: solo rápido, ground_vel = $0900 (>= $0800), player_y = 650
  initPlayerState(state, 0, 100, 650);
  state.distanceFromTop = 96;
  state.cameraMinYPos = 0;
  state.cameraMaxYPos = 2000;
  state.cameraYPos = 506;
  state.setPlayerGroundVel(0, 0x0900);
  state.setPlayerStatus(0, 0); // on ground

  const step2 = moveCameraY(state, 0);
  assert.equal(state.cameraYPos, 530, 'fast damping limits step to +24 px');
  assert.equal(step2, 24);
});

test('CAM-4: MoveCameraY 64 px airborne deadzone and 24 px vertical fall catchup', () => {
  const state = new CoreState();
  state.distanceFromTop = 96;
  state.cameraYPos = 400;

  // Passo 1: ápice do pulo player_y = 480, rolando (Status_InAir | Status_Roll)
  initPlayerState(state, 0, 100, 480);
  state.distanceFromTop = 96;
  state.cameraYPos = 400;
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);

  const step1 = moveCameraY(state, 0);
  assert.equal(state.cameraYPos, 400, 'air deadzone of 64px prevents camera oscillation');
  assert.equal(step1, 0);

  // Passo 2: queda suave player_y = 550 (ainda no ar e rolando) -> diff_air = 81 -> step = 81 - 64 = 17
  initPlayerState(state, 0, 100, 550);
  state.distanceFromTop = 96;
  state.cameraYPos = 400;
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);

  const step2 = moveCameraY(state, 0);
  assert.equal(state.cameraYPos, 417, 'falling smoothly below air deadzone moves camera at +17 px/frame');
  assert.equal(step2, 17);

  // Passo 3: queda rápida saturada player_y = 600 -> screen_y = 600 - 417 - 5 = 178 -> diff_air = 114 -> step = min(24, 114 - 64) = 24
  initPlayerState(state, 0, 100, 600);
  state.distanceFromTop = 96;
  state.cameraYPos = 417;
  state.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);

  const step3 = moveCameraY(state, 0);
  assert.equal(state.cameraYPos, 441, 'fast falling below air deadzone saturates camera step at +24 px/frame');
  assert.equal(step3, 24);
});

test('CAM-5: updateAIZ1CameraBounds dynamically adjusts cameraMaxYPos across AIZ1 sectors', () => {
  const state = new CoreState();

  // Teste 1: camX = 5376 ($1500 <= $1650 / 5712) -> maxY = 912 ($0390)
  state.cameraXPos = 5376;
  updateAIZ1CameraBounds(state);
  assert.equal(state.cameraMaxYPos, 912);

  // Teste 2: camX = 6144 ($1800, 5712 < camX <= 6912) -> maxY = 944 ($03B0)
  state.cameraXPos = 6144;
  updateAIZ1CameraBounds(state);
  assert.equal(state.cameraMaxYPos, 944);

  // Teste 3: camX = 9472 ($2500, 8192 < camX <= 11008) -> maxY = 1216 ($04C0)
  state.cameraXPos = 9472;
  updateAIZ1CameraBounds(state);
  assert.equal(state.cameraMaxYPos, 1216);

  // Teste 4: camX = 11856 ($2E50 > 11648 / $2D80) -> maxY = 736 ($02E0, miniboss arena)
  state.cameraXPos = 11856;
  updateAIZ1CameraBounds(state);
  assert.equal(state.cameraMaxYPos, 736);
});

function createRigidWallTerrain(
  wallX: number,
  side: 'right' | 'left',
  floorY = 200,
): PlayerTerrainCollision {
  return {
    findFloor(_x: number, y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = floorY - y;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(
      x: number,
      _y: number,
      _path: SolidPath | number,
      out: CollisionResult,
      direction?: WallDirection,
    ): void {
      if (side === 'right' && (direction === undefined || direction === 'right')) {
        out.dist = wallX - x;
        out.angle = 0x40;
      } else if (side === 'left' && (direction === undefined || direction === 'left')) {
        out.dist = x - wallX;
        out.angle = 0xc0;
      } else {
        out.dist = 16;
        out.angle = 0;
      }
    },
  };
}

test('Anti-tunneling invariant: Sonic running right into solid wall at 1, 4, 8, 12 px/frame stops firmly without clipping', () => {
  const wallX = 300;
  const terrain = createRigidWallTerrain(wallX, 'right', 200);
  const speeds = [1, 4, 8, 12];

  for (const spd of speeds) {
    const state = new CoreState();
    initPlayerState(state, 0, 270, 200);
    state.setPlayerGroundVel(0, spd << 8);
    state.setPlayerXVel(0, spd << 8);
    state.ctrl1HeldLogical = CTRL_RIGHT;

    let sawWallStop = false;
    for (let f = 0; f < 30; f++) {
      stepPlayerMode(state, 0, terrain);
      const px = positionToPixel(state.playerXPos(0));
      assert.ok(
        px <= 290,
        `Speed ${spd} at frame ${f}: player penetrated wall (X=${px} > 290)`,
      );
      if ((state.playerStatus(0) & STATUS_PUSHING) !== 0 && state.playerGroundVel(0) === 0) {
        sawWallStop = true;
      }
    }

    const finalX = positionToPixel(state.playerXPos(0));
    assert.equal(finalX, 290, `Speed ${spd}: player should stop firmly at X=290 against wall at X=300`);
    assert.ok(
      sawWallStop,
      `Speed ${spd}: real wall penetration (dist < 0) must zero groundVel and set STATUS_PUSHING`,
    );
    assert.ok(
      state.playerGroundVel(0) >= 0 && state.playerGroundVel(0) < 0x0080,
      `Speed ${spd}: groundVel stays bounded to subpixel creep at dist === 0 boundary (got ${state.playerGroundVel(0)})`,
    );
  }
});

test('Anti-tunneling invariant: Sonic running left into solid wall at -1, -4, -8, -12 px/frame stops firmly without clipping', () => {
  const wallX = 100;
  const terrain = createRigidWallTerrain(wallX, 'left', 200);
  const speeds = [-1, -4, -8, -12];

  for (const spd of speeds) {
    const state = new CoreState();
    initPlayerState(state, 0, 130, 200);
    state.setPlayerGroundVel(0, spd << 8);
    state.setPlayerXVel(0, spd << 8);
    state.setPlayerStatus(0, STATUS_FACING_LEFT);
    state.ctrl1HeldLogical = CTRL_LEFT;

    let sawWallStop = false;
    for (let f = 0; f < 30; f++) {
      stepPlayerMode(state, 0, terrain);
      const px = positionToPixel(state.playerXPos(0));
      assert.ok(
        px >= 110,
        `Speed ${spd} at frame ${f}: player penetrated left wall (X=${px} < 110)`,
      );
      if ((state.playerStatus(0) & STATUS_PUSHING) !== 0 && state.playerGroundVel(0) === 0) {
        sawWallStop = true;
      }
    }

    const finalX = positionToPixel(state.playerXPos(0));
    assert.equal(finalX, 110, `Speed ${spd}: player should stop firmly at X=110 against wall at X=100`);
    assert.ok(
      sawWallStop,
      `Speed ${spd}: real wall penetration (dist < 0) must zero groundVel and set STATUS_PUSHING`,
    );
    assert.ok(
      state.playerGroundVel(0) <= 0 && state.playerGroundVel(0) > -0x0080,
      `Speed ${spd}: groundVel stays bounded to subpixel creep at dist === 0 boundary (got ${state.playerGroundVel(0)})`,
    );
  }
});

test('Anti-tunneling invariant: Sonic jumping into wall in air stops, zeroes velocity, and does not penetrate', () => {
  const wallX = 300;
  const terrain = createRigidWallTerrain(wallX, 'right', 500);

  const state = new CoreState();
  initPlayerState(state, 0, 275, 200);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0x0600); // 6 px/frame right
  state.setPlayerYVel(0, -0x0200); // rising in jump

  for (let f = 0; f < 5; f++) {
    stepPlayerMode(state, 0, terrain);
    const px = positionToPixel(state.playerXPos(0));
    assert.ok(
      px <= 290,
      `Air jump frame ${f}: player penetrated wall (X=${px} > 290)`,
    );
  }

  const finalX = positionToPixel(state.playerXPos(0));
  assert.equal(finalX, 290, 'airborne collision stops and ejects player firmly at X=290');
  assert.equal(state.playerXVel(0), 0, 'xVel must be zeroed upon colliding with wall in air');
});

test('Anti-tunneling invariant: Sonic falling vertically near corner does not penetrate wall', () => {
  const wallX = 300;
  const terrain = createRigidWallTerrain(wallX, 'right', 500);

  const state = new CoreState();
  initPlayerState(state, 0, 292, 200);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, 0x0400); // 4 px/frame downward

  stepPlayerMode(state, 0, terrain);
  const px = positionToPixel(state.playerXPos(0));
  assert.ok(px <= 290, `ejected out of wall on downward fall (X=${px} <= 290)`);
  assert.equal(px, 290);
  assert.equal(state.playerXVel(0), 0);
});

test('Ceiling rejection invariant: falling downward into an inverted ceiling block does NOT trigger floor landing', () => {
  const terrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = -14;
      out.angle = 0x81; // Inverted ceiling angle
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

  const state = new CoreState();
  initPlayerState(state, 0, 200, 200);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0);
  state.setPlayerYVel(0, 0x0400); // 4 px/frame downward

  sonicKnuxDoLevelCollision(state, 0, terrain);

  // Invariant: Player MUST remain in air and NOT be snapped upwards onto the ceiling
  assert.ok((state.playerStatus(0) & STATUS_IN_AIR) !== 0, 'player must remain in air when encountering ceiling block');
  assert.equal(state.playerGroundVel(0), 0, 'groundVel must remain 0');
  assert.equal(positionToPixel(state.playerYPos(0)), 200, 'Y position must not be snapped upwards onto ceiling');
});

test('Airborne overhang invariant: Sonic jumping into elevated overhang wall ejects X and does not penetrate', () => {
  const wallX = 300;
  const overhangBottomY = 200;
  const terrain: PlayerTerrainCollision = {
    findFloor(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0;
    },
    findCeiling(_x: number, _y: number, _path: SolidPath | number, out: CollisionResult): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(x: number, y: number, _path: SolidPath | number, out: CollisionResult, direction?: WallDirection): void {
      if (y <= overhangBottomY && (direction === undefined || direction === 'right')) {
        out.dist = wallX - x;
        out.angle = 0x40;
      } else {
        out.dist = 16;
        out.angle = 0;
      }
    },
  };

  const state = new CoreState();
  initPlayerState(state, 0, 296, 205); // Sonic center at Y=205, upper sensor at Y-8=197
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerXVel(0, 0x0400); // 4 px/frame right
  state.setPlayerYVel(0, 0x0100);

  stepPlayerMode(state, 0, terrain);

  const px = positionToPixel(state.playerXPos(0));
  assert.ok(px <= 290, `Sonic must be ejected out of overhang (X=${px} <= 290)`);
  assert.equal(px, 290, 'Sonic must stop firmly at X=290 (wall at 300 - 10px radius)');
  assert.equal(state.playerXVel(0), 0, 'xVel must be zeroed upon hitting overhang');
});

test('Bottomless pit invariant: player falling below cameraMaxYPos + 256 triggers Kill_Character', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 500, 500);
  state.cameraMaxYPos = 912;
  state.cameraMinXPos = 0x0100;
  state.cameraMinYPos = 0x0200;

  const pitY = 912 + 257;
  state.setPlayerYPos(0, pitY << 16);
  state.setPlayerXPos(0, 500 << 16);
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerYVel(0, 0x0800);

  playerLevelBound(state, 0);

  assert.equal(state.playerRoutine(0), 6, 'triggers Kill_Character death routine');
  assert.equal(state.playerXVel(0), 0, 'xVel zeroed on pit death');
  assert.equal(state.playerYVel(0), -0x0700, 'yVel set to -$0700 death bounce');
  assert.equal(state.playerGroundVel(0), 0, 'groundVel zeroed on pit death');
  assert.ok((state.playerStatus(0) & STATUS_IN_AIR) !== 0, 'player marked in air on pit death');
});

test('CalcRoomInFront dynamically checks player_lrb_solid_bit: ignores top-solid-only platforms and stops at LRB walls', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 100, 200);
  state.setPlayerGroundVel(0, 0x0400); // Running right
  state.setPlayerXVel(0, 0x0400);
  state.setPlayerTopSolidBit(0, 12);
  state.setPlayerLrbSolidBit(0, 13);

  state.ctrl1HeldLogical = CTRL_RIGHT;
  let wallTestedBit: SolidPath | number = 0;

  const selectiveTerrain: PlayerTerrainCollision = {
    findFloor(_x, _y, _path, out): void {
      out.dist = 0;
      out.angle = 0;
    },
    findCeiling(_x, _y, _path, out): void {
      out.dist = 16;
      out.angle = 0x80;
    },
    findWall(x, _y, solid, out): void {
      wallTestedBit = solid;
      // If probing with bit 12 (top solid), it would think it's a wall.
      // But CalcRoomInFront MUST probe with lrb_solid_bit (13 or 15).
      // Platform at X >= 114 is top-solid only (bit 12), not LRB-solid (bit 13).
      if (solid === 12 && x >= 114) {
        out.dist = -1;
      } else {
        out.dist = 16; // free air
      }
      out.angle = 0x40;
    },
  };

  checkGroundWallCollision(state, 0, selectiveTerrain);
  assert.equal(wallTestedBit, 13, 'CalcRoomInFront must dynamically test player_lrb_solid_bit (13)');
  assert.equal(state.playerGroundVel(0), 0x0400, 'Sonic runs through top-solid only platform horizontally');
  assert.equal(state.playerStatus(0) & STATUS_PUSHING, 0, 'Not pushing');

  // Now change terrain to have solid wall on LRB bit 13 (real penetration dist < 0)
  const solidWallTerrain: PlayerTerrainCollision = {
    findFloor: selectiveTerrain.findFloor,
    findCeiling: selectiveTerrain.findCeiling,
    findWall(x, _y, solid, out): void {
      wallTestedBit = solid;
      if (solid === 13 && x >= 110) {
        out.dist = -1; // Penetrates solid wall on bit 13
      } else {
        out.dist = 16;
      }
      out.angle = 0x40;
    },
  };

  checkGroundWallCollision(state, 0, solidWallTerrain);
  assert.equal(wallTestedBit, 13);
  assert.equal(state.playerGroundVel(0), 0, 'Sonic stops when hitting LRB-solid wall');
  assert.ok((state.playerStatus(0) & STATUS_PUSHING) !== 0, 'Pushing flag set');
});

test('landing at the AIZ1 arch lip uses one foot when the other meets a wall or empty air', () => {
  for (const sideDepth of [-12, -24, 31]) {
    for (const sideOnLeft of [true, false]) {
      assertArchLanding(sideDepth, sideOnLeft);
    }
  }
});

function assertArchLanding(sideDepth: number, sideOnLeft: boolean): void {
  const state = new CoreState();
  initPlayerState(state, 0, 10488, 759);
  state.setPlayerStatus(0, STATUS_IN_AIR);
  state.setPlayerYVel(0, 0x100);
  const terrain = createFlatFloorTerrain(0);
  terrain.findFloor = (x, y, path, out) => {
    assert.ok(x === 10479 || x === 10497, 'floor sensor at either foot');
    assert.equal(y, 778);
    assert.equal(path, 12, 'top-solid path');
    const side = (x < 10488) === sideOnLeft;
    out.dist = side ? sideDepth : -2;
    out.angle = side ? 0x40 : 0xf8;
  };
  sonicKnuxDoLevelCollision(state, 0, terrain);
  assert.equal(state.playerStatus(0) & STATUS_IN_AIR, 0);
  assert.equal(positionToPixel(state.playerYPos(0)), 757);
  assert.equal(state.playerAngle(0), 0xf8);
  assert.equal(state.playerYVel(0), 0);
}

test('stepPlayerMode suspends normal mode physics when playerObjectControl bit 6 (0x40) is set', () => {
  const state = new CoreState();
  initPlayerState(state, 0, 512, 640);
  state.setPlayerGroundVel(0, 0x0732);
  state.setPlayerXVel(0, 0x0700);
  state.setPlayerYVel(0, -0x0100);
  state.setPlayerAngle(0, 0x20);
  state.setPlayerStatus(0, STATUS_PUSHING);
  state.setPlayerObjectControl(0, 0x42);
  state.ctrl1HeldLogical = CTRL_RIGHT;

  const history = createCameraHistoryState();
  const initialIndex = history.posTableIndex;
  const terrain = createFlatFloorTerrain(700);

  stepPlayerMode(state, 0, terrain, history);

  assert.equal(state.playerGroundVel(0), 0x0732, 'groundVel must remain invariant while controlled by object');
  assert.equal(state.playerXVel(0), 0x0700, 'xVel must not be mutated by mode physics');
  assert.equal(state.playerYVel(0), -0x0100, 'yVel must not be mutated by mode physics');
  assert.equal(state.playerXPos(0), 512 << 16, 'xPos must not advance before object step');
  assert.equal(state.playerYPos(0), 640 << 16, 'yPos must not advance before object step');
  assert.equal(state.playerStatus(0) & STATUS_PUSHING, 0, 'STATUS_PUSHING still resets per frame');
  assert.equal(history.posTableIndex, (initialIndex + 4) & 0xff, 'camera position history still records');
});
