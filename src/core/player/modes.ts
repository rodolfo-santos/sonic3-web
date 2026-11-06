// Player mode dispatch and per-frame orchestration (Sonic_Modes, Sonic_MdNormal, Sonic_MdAir, Sonic_MdRoll, Sonic_MdJump),
// 2-sensor foot adhesion (Player_AnglePos), wall blocking, and airborne level collision (SonicKnux_DoLevelCollision).
// Matches docs/specs/player/modes.md, docs/specs/player/sonic-move.md, and docs/specs/level/collision.md.
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  getSine,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft32,
  shiftRightArithmetic,
  sub16,
  sub32,
} from '../fixed/index.ts';
import { updateController } from '../frame/input.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  SPINDASH_FORCED_ROLL,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { sonicKnuxRoll, sonicMove, sonicRollSpeed } from './ground-movement.ts';
import { playerJumpAngle, sonicChgJumpDir, sonicJump, sonicJumpHeight } from './jump.ts';
import { moveSpriteTestGravity, moveSpriteTestGravity2 } from './move-sprite.ts';
import { playerRollRepel, playerSlopeRepel, playerSlopeResist } from './slope-resist.ts';

export interface PlayerTerrainCollision {
  findFloor(x: number, y: number, path: SolidPath, out: CollisionResult): void;
  findCeiling(x: number, y: number, path: SolidPath, out: CollisionResult): void;
  findWall(
    x: number,
    y: number,
    path: SolidPath,
    out: CollisionResult,
    direction?: WallDirection,
  ): void;
}

export interface CameraBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

// Pre-allocated collision scratch results for zero heap allocations in the frame loop (ADR-0016).
const _sensorLeft: CollisionResult = { dist: 0, angle: 0 };
const _sensorRight: CollisionResult = { dist: 0, angle: 0 };
const _sensorWall: CollisionResult = { dist: 0, angle: 0 };

const DEFAULT_MAX_SPEED = 0x0600;
const DEFAULT_ACCELERATION = 0x000c;
const DEFAULT_DECELERATION = 0x0080;
const DEFAULT_DISTANCE_FROM_TOP = 0x0060;
const UNDERWATER_GRAVITY_DISCOUNT = 0x0028;
const WALL_PUSH_RADIUS = 10;
const GROUND_SNAP_TOLERANCE = 14;

function activeSolidPath(state: CoreState, slot: number): SolidPath {
  return state.playerTopSolidBit(slot) === 0x0d ? 'secondary' : 'primary';
}

export function initPlayerState(
  state: CoreState,
  slot: number,
  startX: number,
  startY: number,
  cameraBounds?: CameraBounds,
): void {
  const charId = state.playerCharacterId(slot);
  const defaultYRadius = charId === CHARACTER_TAILS ? 15 : 19;
  const defaultXRadius = 9;

  state.setPlayerCharacterId(slot, charId);
  state.setPlayerRoutine(slot, 2);
  state.setPlayerDefaultYRadius(slot, defaultYRadius);
  state.setPlayerDefaultXRadius(slot, defaultXRadius);
  state.setPlayerYRadius(slot, defaultYRadius);
  state.setPlayerXRadius(slot, defaultXRadius);
  state.setPlayerTopSolidBit(slot, 0x0c);
  state.setPlayerLrbSolidBit(slot, 0x0d);
  state.setPlayerXPos(slot, pixelToPosition(startX));
  state.setPlayerYPos(slot, pixelToPosition(startY));

  if (slot === 0) {
    state.maxSpeed = DEFAULT_MAX_SPEED;
    state.acceleration = DEFAULT_ACCELERATION;
    state.deceleration = DEFAULT_DECELERATION;
    state.distanceFromTop = DEFAULT_DISTANCE_FROM_TOP;
  } else {
    state.maxSpeedP2 = DEFAULT_MAX_SPEED;
    state.accelerationP2 = DEFAULT_ACCELERATION;
    state.decelerationP2 = DEFAULT_DECELERATION;
  }

  if (cameraBounds !== undefined) {
    state.cameraMinXPos = cameraBounds.minX;
    state.cameraMaxXPos = cameraBounds.maxX;
    state.cameraMinYPos = cameraBounds.minY;
    state.cameraMaxYPos = cameraBounds.maxY;
    updateCamera(state, slot);
  }
}

export function playerLevelBound(state: CoreState, slot: number): void {
  if (state.cameraMaxXPos === 0 && state.cameraMinXPos === 0) {
    return;
  }

  const minPixelX = add16(state.cameraMinXPos, 16);
  const maxPixelX = add16(state.cameraMaxXPos, 296);
  const curPixelX = positionToPixel(state.playerXPos(slot));

  if (curPixelX < minPixelX) {
    state.setPlayerXPos(slot, pixelToPosition(minPixelX));
    state.setPlayerXVel(slot, 0);
    state.setPlayerGroundVel(slot, 0);
  } else if (curPixelX > maxPixelX) {
    state.setPlayerXPos(slot, pixelToPosition(maxPixelX));
    state.setPlayerXVel(slot, 0);
    state.setPlayerGroundVel(slot, 0);
  }
}

function measureCeilingClearance(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): number {
  if (terrain === undefined) {
    return 16;
  }
  const x = positionToPixel(state.playerXPos(slot));
  const y = positionToPixel(state.playerYPos(slot));
  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);
  const headY = sub16(y, yRadius);
  const path = activeSolidPath(state, slot);

  terrain.findCeiling(sub16(x, xRadius), headY, path, _sensorLeft);
  terrain.findCeiling(add16(x, xRadius), headY, path, _sensorRight);

  return _sensorLeft.dist <= _sensorRight.dist ? _sensorLeft.dist : _sensorRight.dist;
}

function checkGroundWallCollision(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  if (terrain === undefined) {
    return;
  }

  const groundVel = state.playerGroundVel(slot);
  if (groundVel === 0) {
    return;
  }

  const nextXPos = add32(state.playerXPos(slot), shiftLeft32(state.playerXVel(slot), 8));
  const nextYPos = add32(state.playerYPos(slot), shiftLeft32(state.playerYVel(slot), 8));
  const nextX = positionToPixel(nextXPos);
  const nextY = positionToPixel(nextYPos);
  const path = activeSolidPath(state, slot);

  if (groundVel > 0) {
    terrain.findWall(add16(nextX, WALL_PUSH_RADIUS), nextY, path, _sensorWall, 'right');
    if (_sensorWall.dist < 0) {
      state.setPlayerXPos(slot, add32(state.playerXPos(slot), shiftLeft32(_sensorWall.dist, 16)));
      state.setPlayerGroundVel(slot, 0);
      state.setPlayerXVel(slot, 0);
      state.setPlayerYVel(slot, 0);
      if ((state.playerStatus(slot) & STATUS_FACING_LEFT) === 0) {
        state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_PUSHING);
      }
    }
  } else {
    terrain.findWall(sub16(nextX, WALL_PUSH_RADIUS), nextY, path, _sensorWall, 'left');
    if (_sensorWall.dist < 0) {
      state.setPlayerXPos(slot, sub32(state.playerXPos(slot), shiftLeft32(_sensorWall.dist, 16)));
      state.setPlayerGroundVel(slot, 0);
      state.setPlayerXVel(slot, 0);
      state.setPlayerYVel(slot, 0);
      if ((state.playerStatus(slot) & STATUS_FACING_LEFT) !== 0) {
        state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_PUSHING);
      }
    }
  }
}

export function playerAnglePos(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  if (terrain === undefined) {
    return;
  }

  const x = positionToPixel(state.playerXPos(slot));
  const y = positionToPixel(state.playerYPos(slot));
  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);
  const feetY = add16(y, yRadius);
  const path = activeSolidPath(state, slot);

  // Cast left and right foot sensors downward (2-sensor ground adhesion)
  terrain.findFloor(sub16(x, xRadius), feetY, path, _sensorLeft);
  terrain.findFloor(add16(x, xRadius), feetY, path, _sensorRight);

  const useLeft = _sensorLeft.dist <= _sensorRight.dist;
  const dist = useLeft ? _sensorLeft.dist : _sensorRight.dist;
  const angle = useLeft ? _sensorLeft.angle : _sensorRight.angle;

  if (dist >= -GROUND_SNAP_TOLERANCE && dist <= GROUND_SNAP_TOLERANCE) {
    state.setPlayerYPos(slot, add32(state.playerYPos(slot), shiftLeft32(dist, 16)));
    state.setPlayerAngle(slot, angle);
  } else if (dist > GROUND_SNAP_TOLERANCE) {
    state.setPlayerStatus(slot, (state.playerStatus(slot) | STATUS_IN_AIR) & ~STATUS_PUSHING);
    state.setPlayerJumping(slot, 0);
  }
}

export function sonicKnuxDoLevelCollision(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  if (terrain === undefined) {
    return;
  }

  const path = activeSolidPath(state, slot);
  let x = positionToPixel(state.playerXPos(slot));
  const y = positionToPixel(state.playerYPos(slot));
  const xVel = state.playerXVel(slot);
  const yVel = state.playerYVel(slot);

  // 1. Horizontal wall collision in air
  if (xVel > 0) {
    terrain.findWall(add16(x, WALL_PUSH_RADIUS), y, path, _sensorWall, 'right');
    if (_sensorWall.dist < 0) {
      state.setPlayerXPos(slot, add32(state.playerXPos(slot), shiftLeft32(_sensorWall.dist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
  } else if (xVel < 0) {
    terrain.findWall(sub16(x, WALL_PUSH_RADIUS), y, path, _sensorWall, 'left');
    if (_sensorWall.dist < 0) {
      state.setPlayerXPos(slot, sub32(state.playerXPos(slot), shiftLeft32(_sensorWall.dist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
  }

  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);

  // 2. Ceiling collision when moving upward
  if (yVel < 0) {
    const headY = sub16(y, yRadius);
    terrain.findCeiling(sub16(x, xRadius), headY, path, _sensorLeft);
    terrain.findCeiling(add16(x, xRadius), headY, path, _sensorRight);
    const minCeilDist = _sensorLeft.dist <= _sensorRight.dist ? _sensorLeft.dist : _sensorRight.dist;

    if (minCeilDist < 0) {
      state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(minCeilDist, 16)));
      state.setPlayerYVel(slot, 0);
    }
    return;
  }

  // 3. Two-sensor floor landing check when moving downward or level (yVel >= 0)
  const feetY = add16(y, yRadius);
  terrain.findFloor(sub16(x, xRadius), feetY, path, _sensorLeft);
  terrain.findFloor(add16(x, xRadius), feetY, path, _sensorRight);

  const useLeft = _sensorLeft.dist <= _sensorRight.dist;
  const minDist = useLeft ? _sensorLeft.dist : _sensorRight.dist;
  const winAngle = useLeft ? _sensorLeft.angle : _sensorRight.angle;

  const maxPenetration = neg16(add16(shiftRightArithmetic(yVel, 8), 16));
  if (minDist <= 0 && minDist >= maxPenetration) {
    // Snap feet to surface
    let landedYPos = add32(state.playerYPos(slot), shiftLeft32(minDist, 16));

    // Restore standing collision radii if player was rolling in air
    const status = state.playerStatus(slot);
    const defaultYRadius = state.playerDefaultYRadius(slot);
    const defaultXRadius = state.playerDefaultXRadius(slot);
    if ((status & STATUS_ROLLING) !== 0 && defaultYRadius > 0) {
      let dy = sub16(defaultYRadius, yRadius);
      if (state.reverseGravityFlag !== 0) {
        dy = neg16(dy);
      }
      landedYPos = sub32(landedYPos, shiftLeft32(dy, 16));
      state.setPlayerYRadius(slot, defaultYRadius);
      state.setPlayerXRadius(slot, defaultXRadius);
    }

    state.setPlayerYPos(slot, landedYPos);
    state.setPlayerAngle(slot, winAngle);
    state.setPlayerStatus(
      slot,
      status & ~(STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_PUSHING),
    );
    state.setPlayerJumping(slot, 0);
    state.setPlayerAnim(slot, 0);

    // Convert airborne velocity to ground_vel according to landing slope
    const curXVel = state.playerXVel(slot);
    if (((winAngle + 0x10) & 0x20) === 0 && ((winAngle + 0x20) & 0xc0) === 0) {
      // Flat floor ($00..$0F or $F0..$FF)
      state.setPlayerGroundVel(slot, curXVel);
    } else if (((winAngle + 0x20) & 0xc0) === 0) {
      // Moderate slope ($10..$1F or $E0..$EF): half of yVel signed by slope sine
      const halfY = shiftRightArithmetic(yVel, 1);
      const signedSlopeVel = getSine(winAngle) < 0 ? neg16(halfY) : halfY;
      state.setPlayerGroundVel(
        slot,
        abs16(curXVel) > abs16(signedSlopeVel) ? curXVel : signedSlopeVel,
      );
    } else {
      // Steep slope ($20..$3F or $C0..$DF): full yVel signed by slope sine
      const signedSlopeVel = getSine(winAngle) < 0 ? neg16(yVel) : yVel;
      state.setPlayerGroundVel(
        slot,
        abs16(curXVel) > abs16(signedSlopeVel) ? curXVel : signedSlopeVel,
      );
    }

    state.setPlayerYVel(slot, 0);
  }
}

export function sonicMdNormal(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  const ceilingDist = measureCeilingClearance(state, slot, terrain);
  if (sonicJump(state, slot, ceilingDist)) {
    // Early exit: neither Sonic_Move nor MoveSprite runs on the jump frame (docs/specs/player/modes.md:62)
    return;
  }

  playerSlopeResist(state, slot);
  sonicMove(state, slot);
  checkGroundWallCollision(state, slot, terrain);
  sonicKnuxRoll(state, slot);
  playerLevelBound(state, slot);
  moveSpriteTestGravity2(state, slot);
  playerAnglePos(state, slot, terrain);
  playerSlopeRepel(state, slot);
}

export function sonicMdRoll(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  if ((state.playerSpinDashFlag(slot) & SPINDASH_FORCED_ROLL) === 0) {
    const ceilingDist = measureCeilingClearance(state, slot, terrain);
    if (sonicJump(state, slot, ceilingDist)) {
      return;
    }
  }

  playerRollRepel(state, slot);
  sonicRollSpeed(state, slot);
  checkGroundWallCollision(state, slot, terrain);
  playerLevelBound(state, slot);
  moveSpriteTestGravity2(state, slot);
  playerAnglePos(state, slot, terrain);
  playerSlopeRepel(state, slot);
}

export function sonicMdAir(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  sonicJumpHeight(state, slot);
  sonicChgJumpDir(state, slot);
  playerLevelBound(state, slot);
  moveSpriteTestGravity(state, slot);

  if ((state.playerStatus(slot) & STATUS_UNDERWATER) !== 0) {
    state.setPlayerYVel(slot, sub16(state.playerYVel(slot), UNDERWATER_GRAVITY_DISCOUNT));
  }

  playerJumpAngle(state, slot);
  sonicKnuxDoLevelCollision(state, slot, terrain);
}

export function sonicMdJump(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  sonicMdAir(state, slot, terrain);
}

export function stepPlayerMode(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  const modeBits = state.playerStatus(slot) & 0x06;
  switch (modeBits) {
    case 0x00:
      sonicMdNormal(state, slot, terrain);
      break;
    case 0x02:
      sonicMdAir(state, slot, terrain);
      break;
    case 0x04:
      sonicMdRoll(state, slot, terrain);
      break;
    case 0x06:
      sonicMdJump(state, slot, terrain);
      break;
  }
}

export function updateCamera(state: CoreState, slot: number): void {
  const playerX = positionToPixel(state.playerXPos(slot));
  const playerY = positionToPixel(state.playerYPos(slot));
  const distTop = state.distanceFromTop > 0 ? state.distanceFromTop : DEFAULT_DISTANCE_FROM_TOP;

  let camX = sub16(playerX, 160);
  let camY = sub16(playerY, distTop);

  if (state.cameraMaxXPos > 0 || state.cameraMinXPos > 0) {
    if (camX < state.cameraMinXPos) camX = state.cameraMinXPos;
    if (camX > state.cameraMaxXPos) camX = state.cameraMaxXPos;
  }
  if (state.cameraMaxYPos > 0 || state.cameraMinYPos > 0) {
    if (camY < state.cameraMinYPos) camY = state.cameraMinYPos;
    if (camY > state.cameraMaxYPos) camY = state.cameraMaxYPos;
  }

  state.cameraXPos = camX;
  state.cameraYPos = camY;
}

export function stepPlayerFrame(
  state: CoreState,
  padMask: number,
  terrain?: PlayerTerrainCollision,
  slot = 0,
): void {
  updateController(state, padMask);
  stepPlayerMode(state, slot, terrain);
  updateCamera(state, slot);
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
}

export { CHARACTER_SONIC };
