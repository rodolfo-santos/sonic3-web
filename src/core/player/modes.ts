// Player mode dispatch and per-frame orchestration (Sonic_Modes, Sonic_MdNormal, Sonic_MdAir, Sonic_MdRoll, Sonic_MdJump),
// 2-sensor foot adhesion (Player_AnglePos), wall blocking, and airborne level collision (SonicKnux_DoLevelCollision).
// Matches docs/specs/player/modes.md, docs/specs/player/sonic-move.md, docs/specs/player/collision.md, and docs/specs/level/collision.md.
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftLeft32,
  shiftRightArithmetic,
  shiftRightArithmetic16,
  speedToPositionDelta,
  sub16,
  sub32,
  wrap8,
  wrapU8,
} from '../fixed/index.ts';
import { updateController } from '../frame/input.ts';
import { spillRings, type RingManagerState } from '../objects/rings.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  CTRL_ACTION_BUTTONS,
  CTRL_DOWN,
  SPINDASH_FORCED_ROLL,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { sonicKnuxRoll, sonicMove, sonicRollSpeed } from './ground-movement.ts';
import {
  bubbleShieldBounce,
  playerJumpAngle,
  sonicChgJumpDir,
  sonicJump,
  sonicJumpHeight,
} from './jump.ts';
import { moveSpriteTestGravity, moveSpriteTestGravity2 } from './move-sprite.ts';
import { playerRollRepel, playerSlopeRepel, playerSlopeResist } from './slope-resist.ts';
import { sonicKnuxSpindash } from './spindash.ts';

export interface PlayerTerrainCollision {
  findFloor(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void;
  findCeiling(x: number, y: number, solid: SolidPath | number, out: CollisionResult): void;
  findWall(
    x: number,
    y: number,
    solid: SolidPath | number,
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
const _sensorPrimary: CollisionResult = { dist: 0, angle: 0 };
const _sensorSecondary: CollisionResult = { dist: 0, angle: 0 };
const _sensorWall: CollisionResult = { dist: 0, angle: 0 };

const DEFAULT_MAX_SPEED = 0x0600;
const DEFAULT_ACCELERATION = 0x000c;
const DEFAULT_DECELERATION = 0x0080;
const DEFAULT_DISTANCE_FROM_TOP = 0x0060;
const UNDERWATER_GRAVITY_DISCOUNT = 0x0028;
const WALL_PUSH_RADIUS = 10;
const MAX_SNAP_DISTANCE = 14;
const SENTINEL_ANGLE = 0x03;

export function activeSolidPath(state: CoreState, slot: number): SolidPath {
  return state.playerTopSolidBit(slot) >= 14 ? 'secondary' : 'primary';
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
  state.setPlayerArtTile(slot, 0x0000);
  state.setPlayerXPos(slot, pixelToPosition(startX));
  state.setPlayerYPos(slot, pixelToPosition(startY));
  state.setPlayerAirLeft(slot, 30);

  if (slot === 0) {
    if (state.lifeCount === 0) {
      state.lifeCount = 3;
    }
    state.nextExtraLifeScore = 5000;
    if (state.waterLevel === 0) {
      state.waterLevel = 1120;
    }
    state.savedXPos = startX & 0xffff;
    state.savedYPos = startY & 0xffff;
    state.drownCountdownNumber = -1;
    state.waterAirSubTimer = 59;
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

    let initialCamX = sub16(startX, 160);
    if (initialCamX < state.cameraMinXPos) initialCamX = state.cameraMinXPos;
    if (initialCamX > state.cameraMaxXPos) initialCamX = state.cameraMaxXPos;
    state.cameraXPos = initialCamX;

    if (state.cameraMaxXPos > 0) {
      updateAIZ1CameraBounds(state);
    }

    const distTop = state.distanceFromTop > 0 ? state.distanceFromTop : DEFAULT_DISTANCE_FROM_TOP;
    let initialCamY = sub16(startY, distTop);
    if (initialCamY < state.cameraMinYPos) initialCamY = state.cameraMinYPos;
    if (initialCamY > state.cameraMaxYPos) initialCamY = state.cameraMaxYPos;
    state.cameraYPos = initialCamY;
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

  if (state.cameraMaxYPos > 0) {
    const curPixelY = positionToPixel(state.playerYPos(slot));
    const bottomBoundary = add16(add16(state.cameraMaxYPos, 224), 32);
    if (curPixelY > bottomBoundary) {
      const resetX = add16(state.cameraMinXPos, 152);
      const resetY = add16(state.cameraMinYPos, 152);
      state.setPlayerXPos(slot, pixelToPosition(resetX));
      state.setPlayerYPos(slot, pixelToPosition(resetY));
      state.setPlayerXVel(slot, 0);
      state.setPlayerYVel(slot, 0);
      state.setPlayerGroundVel(slot, 0);
      state.setPlayerAngle(slot, 0);
      state.setPlayerStatus(slot, STATUS_IN_AIR);
    }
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
  const lrbSolidBit = state.playerLrbSolidBit(slot);

  terrain.findCeiling(sub16(x, xRadius), headY, lrbSolidBit, _sensorSecondary);
  terrain.findCeiling(add16(x, xRadius), headY, lrbSolidBit, _sensorPrimary);

  return _sensorSecondary.dist <= _sensorPrimary.dist ? _sensorSecondary.dist : _sensorPrimary.dist;
}

// Predictive ground wall sensor (CalcRoomInFront / Sonic_Move, docs/specs/player/collision.md section 5).
export function checkGroundWallCollision(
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

  const nextXPos = add32(state.playerXPos(slot), speedToPositionDelta(state.playerXVel(slot)));
  const nextYPos = add32(state.playerYPos(slot), speedToPositionDelta(state.playerYVel(slot)));
  const nextX = positionToPixel(nextXPos);
  const nextY = positionToPixel(nextYPos);
  const angle = state.playerAngle(slot);
  const isFlat = (angle & 0x38) === 0;
  const lrbSolidBit = state.playerLrbSolidBit(slot);

  if (groundVel > 0) {
    terrain.findWall(add16(nextX, WALL_PUSH_RADIUS), nextY, lrbSolidBit, _sensorWall, 'right');
    let dist = _sensorWall.dist;
    if (isFlat) {
      terrain.findWall(add16(nextX, WALL_PUSH_RADIUS), add16(nextY, 8), lrbSolidBit, _sensorWall, 'right');
      if (_sensorWall.dist < dist) dist = _sensorWall.dist;
    }
    if (dist <= 0) {
      const pen = shiftLeft16(dist, 8);
      state.setPlayerGroundVel(slot, 0);
      state.setPlayerXVel(slot, add16(state.playerXVel(slot), pen));
      state.setPlayerXPos(slot, add32(nextXPos, shiftLeft32(dist, 16)));
      state.setPlayerXVel(slot, 0);
      state.setPlayerYVel(slot, 0);
      if ((state.playerStatus(slot) & STATUS_FACING_LEFT) === 0) {
        state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_PUSHING);
      }
    }
  } else {
    terrain.findWall(sub16(nextX, WALL_PUSH_RADIUS), nextY, lrbSolidBit, _sensorWall, 'left');
    let dist = _sensorWall.dist;
    if (isFlat) {
      terrain.findWall(sub16(nextX, WALL_PUSH_RADIUS), add16(nextY, 8), lrbSolidBit, _sensorWall, 'left');
      if (_sensorWall.dist < dist) dist = _sensorWall.dist;
    }
    if (dist <= 0) {
      const pen = shiftLeft16(dist, 8);
      state.setPlayerGroundVel(slot, 0);
      state.setPlayerXVel(slot, sub16(state.playerXVel(slot), pen));
      state.setPlayerXPos(slot, sub32(nextXPos, shiftLeft32(dist, 16)));
      state.setPlayerXVel(slot, 0);
      state.setPlayerYVel(slot, 0);
      if ((state.playerStatus(slot) & STATUS_FACING_LEFT) !== 0) {
        state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_PUSHING);
      }
    }
  }
}

// Cardinal 90-degree quadrant classification Q in {$00, $40, $80, $C0} with 1-unit negative asymmetry
// (docs/specs/player/collision.md section 1.2, sonic3k.asm:18784-18805@73de97c).
export function classifyCardinalQuadrant(angle: number): number {
  const a = angle & 0xff;
  const s = add16(a, 0x20) & 0xff;
  let t = a;
  if ((s & 0x80) !== 0) {
    if ((t & 0x80) !== 0) {
      t = sub16(t, 1) & 0xff;
    }
    t = add16(t, 0x20) & 0xff;
  } else {
    if ((t & 0x80) !== 0) {
      t = add16(t, 1) & 0xff;
    }
    t = add16(t, 0x1f) & 0xff;
  }
  return t & 0xc0;
}

// Dual-sensor selection and odd-angle / 45-degree discontinuity filter (Player_Angle,
// docs/specs/player/collision.md section 3, sonic3k.asm:18886-18919@73de97c).
export function playerAngle(
  state: CoreState,
  slot: number,
  d1: number,
  d2: number,
  primaryAngle: number,
  secondaryAngle: number,
): number {
  const useSecondary = d2 <= d1;
  const minDist = useSecondary ? d2 : d1;
  const chosenAngle = wrapU8(useSecondary ? secondaryAngle : primaryAngle);
  const curAngle = state.playerAngle(slot);
  const diff = abs16(wrap8(sub16(chosenAngle, curAngle)));

  if ((chosenAngle & 1) !== 0 || diff >= 0x20) {
    state.setPlayerAngle(slot, add16(curAngle, 0x20) & 0xc0);
  } else {
    state.setPlayerAngle(slot, chosenAngle);
  }

  return minDist;
}

function applyPerpendicularSnap(
  state: CoreState,
  slot: number,
  minDist: number,
  tangentialVel: number,
  axis: 'y' | 'x',
  sign: 1 | -1,
): void {
  if (minDist === 0) {
    return;
  }

  const delta32 = shiftLeft32(minDist, 16);

  if (minDist < 0) {
    if (minDist >= -MAX_SNAP_DISTANCE) {
      if (axis === 'y') {
        state.setPlayerYPos(
          slot,
          sign === 1
            ? add32(state.playerYPos(slot), delta32)
            : sub32(state.playerYPos(slot), delta32),
        );
      } else {
        state.setPlayerXPos(
          slot,
          sign === 1
            ? add32(state.playerXPos(slot), delta32)
            : sub32(state.playerXPos(slot), delta32),
        );
      }
    }
    return;
  }

  // minDist > 0: check stick_to_convex or tangential dynamic snap tolerance
  const velPx = abs16(wrap8(shiftRightArithmetic(tangentialVel, 8)));
  const rawSnap = add16(velPx, 4);
  const maxSnap = rawSnap > MAX_SNAP_DISTANCE ? MAX_SNAP_DISTANCE : rawSnap;

  if (state.playerStickToConvex(slot) !== 0 || minDist <= maxSnap) {
    if (axis === 'y') {
      state.setPlayerYPos(
        slot,
        sign === 1
          ? add32(state.playerYPos(slot), delta32)
          : sub32(state.playerYPos(slot), delta32),
      );
    } else {
      state.setPlayerXPos(
        slot,
        sign === 1
          ? add32(state.playerXPos(slot), delta32)
          : sub32(state.playerXPos(slot), delta32),
      );
    }
  } else {
    state.setPlayerStatus(slot, (state.playerStatus(slot) | STATUS_IN_AIR) & ~STATUS_PUSHING);
    state.setPlayerPrevAnim(slot, 1);
    state.setPlayerJumping(slot, 0);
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

  if ((state.playerStatus(slot) & STATUS_ON_OBJECT) !== 0) {
    state.setPlayerNextTilt(slot, 0);
    state.setPlayerTilt(slot, 0);
    return;
  }

  const x = positionToPixel(state.playerXPos(slot));
  const y = positionToPixel(state.playerYPos(slot));
  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);
  const topSolidBit = state.playerTopSolidBit(slot);

  _sensorPrimary.angle = SENTINEL_ANGLE;
  _sensorSecondary.angle = SENTINEL_ANGLE;

  const quadrant = classifyCardinalQuadrant(state.playerAngle(slot));

  if (quadrant === 0x00) {
    // Mode Floor ($00): Primary = right foot, Secondary = left foot
    const feetY = add16(y, yRadius);
    terrain.findFloor(add16(x, xRadius), feetY, topSolidBit, _sensorPrimary);
    terrain.findFloor(sub16(x, xRadius), feetY, topSolidBit, _sensorSecondary);
    state.setPlayerNextTilt(slot, _sensorPrimary.angle);
    state.setPlayerTilt(slot, _sensorSecondary.angle);
    const minDist = playerAngle(
      state,
      slot,
      _sensorPrimary.dist,
      _sensorSecondary.dist,
      _sensorPrimary.angle,
      _sensorSecondary.angle,
    );
    applyPerpendicularSnap(state, slot, minDist, state.playerXVel(slot), 'y', 1);
    return;
  }

  if (quadrant === 0xc0) {
    // Mode Right Wall ($C0, Player_WalkVertR): Primary = upper, Secondary = lower
    const rightX = add16(x, yRadius);
    terrain.findWall(rightX, sub16(y, xRadius), topSolidBit, _sensorPrimary, 'right');
    terrain.findWall(rightX, add16(y, xRadius), topSolidBit, _sensorSecondary, 'right');
    state.setPlayerNextTilt(slot, _sensorPrimary.angle);
    state.setPlayerTilt(slot, _sensorSecondary.angle);
    const minDist = playerAngle(
      state,
      slot,
      _sensorPrimary.dist,
      _sensorSecondary.dist,
      _sensorPrimary.angle,
      _sensorSecondary.angle,
    );
    applyPerpendicularSnap(state, slot, minDist, state.playerYVel(slot), 'x', 1);
    return;
  }

  if (quadrant === 0x80) {
    // Mode Ceiling ($80, Player_WalkCeiling): Primary = right, Secondary = left
    const headY = sub16(y, yRadius);
    terrain.findCeiling(add16(x, xRadius), headY, topSolidBit, _sensorPrimary);
    terrain.findCeiling(sub16(x, xRadius), headY, topSolidBit, _sensorSecondary);
    state.setPlayerNextTilt(slot, _sensorPrimary.angle);
    state.setPlayerTilt(slot, _sensorSecondary.angle);
    const minDist = playerAngle(
      state,
      slot,
      _sensorPrimary.dist,
      _sensorSecondary.dist,
      _sensorPrimary.angle,
      _sensorSecondary.angle,
    );
    applyPerpendicularSnap(state, slot, minDist, state.playerXVel(slot), 'y', -1);
    return;
  }

  // Mode Left Wall ($40, Player_WalkVertL): Primary = upper, Secondary = lower
  const leftX = sub16(x, yRadius);
  terrain.findWall(leftX, sub16(y, xRadius), topSolidBit, _sensorPrimary, 'left');
  terrain.findWall(leftX, add16(y, xRadius), topSolidBit, _sensorSecondary, 'left');
  state.setPlayerNextTilt(slot, _sensorPrimary.angle);
  state.setPlayerTilt(slot, _sensorSecondary.angle);
  const minDist = playerAngle(
    state,
    slot,
    _sensorPrimary.dist,
    _sensorSecondary.dist,
    _sensorPrimary.angle,
    _sensorSecondary.angle,
  );
  applyPerpendicularSnap(state, slot, minDist, state.playerYVel(slot), 'x', -1);
}

export function sonicKnuxDoLevelCollision(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  if (terrain === undefined) {
    return;
  }

  const lrbSolidBit = state.playerLrbSolidBit(slot);
  const topSolidBit = state.playerTopSolidBit(slot);
  let x = positionToPixel(state.playerXPos(slot));
  const y = positionToPixel(state.playerYPos(slot));
  const xVel = state.playerXVel(slot);
  const yVel = state.playerYVel(slot);

  // 1. Horizontal wall collision in air with dual-height sensors (center Y and upper Y - 8)
  const probeAirWall = (direction: 'right' | 'left', xCoord: number): number => {
    terrain.findWall(xCoord, y, lrbSolidBit, _sensorWall, direction);
    let bestDist = _sensorWall.dist;
    terrain.findWall(xCoord, sub16(y, 8), lrbSolidBit, _sensorWall, direction);
    if (_sensorWall.dist < bestDist) {
      bestDist = _sensorWall.dist;
    }
    return bestDist;
  };

  if (xVel > 0 || (yVel >= 0 && xVel === 0)) {
    const wallDist = probeAirWall('right', add16(x, WALL_PUSH_RADIUS));
    if (wallDist < 0) {
      state.setPlayerXPos(slot, add32(state.playerXPos(slot), shiftLeft32(wallDist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
  }
  if (xVel < 0 || (yVel >= 0 && xVel === 0)) {
    const wallDist = probeAirWall('left', sub16(x, WALL_PUSH_RADIUS));
    if (wallDist < 0) {
      state.setPlayerXPos(slot, sub32(state.playerXPos(slot), shiftLeft32(wallDist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
  }

  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);

  // 2. Ceiling collision when moving upward (Player_HitCeiling, docs/specs/player/collision.md section 4.3)
  if (yVel < 0) {
    const headY = sub16(y, yRadius);
    terrain.findCeiling(add16(x, xRadius), headY, lrbSolidBit, _sensorPrimary);
    terrain.findCeiling(sub16(x, xRadius), headY, lrbSolidBit, _sensorSecondary);
    const minCeilDist =
      _sensorSecondary.dist <= _sensorPrimary.dist ? _sensorSecondary.dist : _sensorPrimary.dist;

    if (minCeilDist < 0 && minCeilDist > -20) {
      state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(minCeilDist, 16)));
      state.setPlayerYVel(slot, 0);
    }
    return;
  }

  // 3. Two-sensor floor landing check when moving downward or level (Sonic_CheckFloor, docs/specs/player/collision.md section 4.2)
  const feetY = add16(y, yRadius);
  _sensorPrimary.angle = SENTINEL_ANGLE;
  _sensorSecondary.angle = SENTINEL_ANGLE;
  terrain.findFloor(add16(x, xRadius), feetY, topSolidBit, _sensorPrimary);
  terrain.findFloor(sub16(x, xRadius), feetY, topSolidBit, _sensorSecondary);

  // Reject ceiling angles ($60..$A0) from pretending to be floor when falling
  const isCeilingRange = (ang: number): boolean => {
    const a = ang & 0xff;
    return a >= 0x60 && a <= 0xa0;
  };
  if (_sensorPrimary.dist < 0 && isCeilingRange(_sensorPrimary.angle)) {
    _sensorPrimary.dist = 31;
  }
  if (_sensorSecondary.dist < 0 && isCeilingRange(_sensorSecondary.angle)) {
    _sensorSecondary.dist = 31;
  }

  const d1 = _sensorPrimary.dist;
  const d2 = _sensorSecondary.dist;
  const useSecondary = d2 <= d1;
  const minDist = useSecondary ? d2 : d1;
  const maxDist = useSecondary ? d1 : d2;
  let winAngle = wrapU8(useSecondary ? _sensorSecondary.angle : _sensorPrimary.angle);
  if ((winAngle & 1) !== 0) {
    winAngle = 0x00;
  }

  const tolerance = neg16(add16(wrap8(shiftRightArithmetic(yVel, 8)), 8));
  const canLand =
    minDist < 0 &&
    (minDist >= tolerance || (maxDist >= tolerance && minDist >= sub16(tolerance, 8)));

  if (canLand) {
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

    // Convert airborne velocity to ground_vel according to landing slope (sonic3k.asm:24125-24158@73de97c)
    if (((winAngle + 0x20) & 0x40) !== 0) {
      // Steep slope ($20..$5F or $A0..$DF): zero x_vel, clamp y_vel to $0FC0, set ground_vel = ±y_vel
      state.setPlayerXVel(slot, 0);
      const clampedYVel = yVel > 0x0fc0 ? 0x0fc0 : yVel;
      state.setPlayerYVel(slot, clampedYVel);
      state.setPlayerGroundVel(slot, winAngle >= 0x80 ? neg16(clampedYVel) : clampedYVel);
    } else if (((winAngle + 0x10) & 0x20) !== 0) {
      // Moderate slope ($10..$1F or $E0..$EF): halve y_vel, set ground_vel = ±(y_vel >> 1)
      const halfYVel = shiftRightArithmetic(yVel, 1);
      state.setPlayerYVel(slot, halfYVel);
      state.setPlayerGroundVel(slot, winAngle >= 0x80 ? neg16(halfYVel) : halfYVel);
    } else {
      // Flat floor or gentle slope ($00..$0F or $F0..$FF): zero y_vel, ground_vel = x_vel
      state.setPlayerYVel(slot, 0);
      state.setPlayerGroundVel(slot, state.playerXVel(slot));
    }

    state.chainBonusCounter = 0;
    state.instaShieldTimer = 0;
    if (
      state.playerDoubleJumpFlag(slot) !== 0 &&
      (state.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) !== 0
    ) {
      bubbleShieldBounce(state, slot);
    } else {
      state.setPlayerDoubleJumpFlag(slot, 0);
    }
  }
}

export function sonicMdNormal(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  if (
    state.playerGroundVel(slot) === 0 &&
    ((add16(state.playerAngle(slot), 0x20) & 0xc0) === 0) &&
    (state.ctrl1HeldLogical & CTRL_DOWN) !== 0 &&
    (state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0 &&
    (state.playerAnim(slot) === 0 || state.playerAnim(slot) === 5)
  ) {
    state.setPlayerAnim(slot, 8);
  }

  if (sonicKnuxSpindash(state, slot)) {
    playerLevelBound(state, slot);
    playerAnglePos(state, slot, terrain);
    playerSlopeRepel(state, slot);
    return;
  }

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

// Kills the character immediately (Kill_Character, docs/specs/objects/aiz1-badniks-damage.md:335-349).
export function killCharacter(
  state: CoreState,
  slot = 0,
  isSpikes = false,
): void {
  state.setPlayerStatusSecondary(slot, 0);
  state.setPlayerRoutine(slot, 6);
  state.drownSubPhase = 0;
  state.chainBonusCounter = 0;
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.instaShieldTimer = 0;
  state.setPlayerJumping(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);

  const status = state.playerStatus(slot);
  state.setPlayerStatus(
    slot,
    (status & ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT | STATUS_PUSHING)) |
      STATUS_IN_AIR,
  );
  state.setPlayerYVel(slot, -0x0700);
  state.setPlayerXVel(slot, 0);
  state.setPlayerGroundVel(slot, 0);
  state.setPlayerAnim(slot, 0x18);
  state.setPlayerArtTile(slot, state.playerArtTile(slot) | 0x8000);
  state.deathSfxKind = isSpikes ? 2 : 1;
}

// Applies damage to player: absorbs shield, spills rings, or kills character (HurtCharacter,
// docs/specs/objects/aiz1-badniks-damage.md:290-308).
export function hurtCharacter(
  state: CoreState,
  slot: number,
  hazardX: number,
  ringManager?: RingManagerState,
  isSpikes = false,
): boolean {
  if (state.playerRoutine(slot) >= 4) {
    return false;
  }

  const status2 = state.playerStatusSecondary(slot);
  if ((status2 & STATUS2_SHIELD) !== 0) {
    state.setPlayerStatusSecondary(slot, status2 & 0x8e);
    state.deathSfxKind = isSpikes ? 2 : 4;
  } else if (state.ringCount > 0) {
    if (ringManager !== undefined) {
      spillRings(ringManager, state, slot);
    } else {
      state.ringCount = 0;
      state.extraLifeFlags = 0;
    }
    state.deathSfxKind = 1;
  } else {
    killCharacter(state, slot, isSpikes);
    return true;
  }

  state.setPlayerRoutine(slot, 4);
  state.chainBonusCounter = 0;
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.instaShieldTimer = 0;
  state.setPlayerJumping(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);

  const status = state.playerStatus(slot);
  const underwater = (status & STATUS_UNDERWATER) !== 0;
  state.setPlayerStatus(
    slot,
    (status & ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT | STATUS_PUSHING)) |
      STATUS_IN_AIR,
  );
  if (state.playerDefaultYRadius(slot) > 0) {
    state.setPlayerYRadius(slot, state.playerDefaultYRadius(slot));
    state.setPlayerXRadius(slot, state.playerDefaultXRadius(slot));
  }

  let xVel = underwater ? -0x0100 : -0x0200;
  const yVel = underwater ? -0x0200 : -0x0400;
  if (positionToPixel(state.playerXPos(slot)) >= hazardX) {
    xVel = neg16(xVel);
  }

  state.setPlayerXVel(slot, xVel);
  state.setPlayerYVel(slot, yVel);
  state.setPlayerGroundVel(slot, 0);
  state.setPlayerAnim(slot, 0x1a);
  state.setPlayerInvulnerabilityTimer(slot, 120);
  return true;
}

// Handles water surface entry/exit transitions and underwater speed parameters
// (Sonic_Water, docs/specs/player/water-drowning.md:111-156).
export function sonicWater(state: CoreState, slot = 0): void {
  if (state.waterLevel <= 0) {
    return;
  }

  const py = positionToPixel(state.playerYPos(slot));
  const status = state.playerStatus(slot);
  const isSuper = state.superSonicKnuxFlag(slot) !== 0;

  if (py > state.waterLevel) {
    if ((status & STATUS_UNDERWATER) !== 0) {
      return;
    }
    state.setPlayerStatus(slot, status | STATUS_UNDERWATER);
    state.waterEnteredCounter = add16(state.waterEnteredCounter, 1) & 0xff;
    state.setPlayerAirLeft(slot, 30);
    state.waterAirSubTimer = 59;
    state.drownCountdownNumber = -1;

    const status2 = state.playerStatusSecondary(slot);
    if ((status2 & (STATUS2_FIRE_SHIELD | STATUS2_LIGHTNING_SHIELD)) !== 0) {
      state.setPlayerStatusSecondary(slot, status2 & 0x8e);
    }

    const maxSpd = isSuper ? 0x0500 : 0x0300;
    const accel = isSuper ? 0x0018 : 0x0006;
    const decel = isSuper ? 0x0080 : 0x0040;
    if (slot === 0) {
      state.maxSpeed = maxSpd;
      state.acceleration = accel;
      state.deceleration = decel;
    } else {
      state.maxSpeedP2 = maxSpd;
      state.accelerationP2 = accel;
      state.decelerationP2 = decel;
    }

    if (state.playerObjectControl(slot) === 0) {
      state.setPlayerXVel(slot, shiftRightArithmetic16(state.playerXVel(slot), 1));
      state.setPlayerYVel(slot, shiftRightArithmetic16(state.playerYVel(slot), 2));
    }
    return;
  }

  if ((status & STATUS_UNDERWATER) === 0) {
    return;
  }

  state.setPlayerStatus(slot, status & ~STATUS_UNDERWATER);
  state.waterEnteredCounter = add16(state.waterEnteredCounter, 1) & 0xff;
  state.setPlayerAirLeft(slot, 30);
  state.waterAirSubTimer = 59;
  state.drownCountdownNumber = -1;

  const maxSpd = isSuper ? 0x0a00 : DEFAULT_MAX_SPEED;
  const accel = isSuper ? 0x0030 : DEFAULT_ACCELERATION;
  const decel = isSuper ? 0x0100 : DEFAULT_DECELERATION;
  if (slot === 0) {
    state.maxSpeed = maxSpd;
    state.acceleration = accel;
    state.deceleration = decel;
  } else {
    state.maxSpeedP2 = maxSpd;
    state.accelerationP2 = accel;
    state.decelerationP2 = decel;
  }

  if (state.playerRoutine(slot) !== 4 && state.playerObjectControl(slot) === 0) {
    const curYVel = state.playerYVel(slot);
    if (curYVel < 0 && curYVel >= -0x0400) {
      let doubled = shiftLeft16(curYVel, 1);
      if (doubled < -0x0400) {
        doubled = -0x0400;
      }
      state.setPlayerYVel(slot, doubled);
    }
  }
}

// Triggers drowning death state (Sonic_Drowned, docs/specs/player/water-drowning.md:183-199).
export function sonicDrowned(state: CoreState, slot = 0): void {
  state.setPlayerRoutine(slot, 8);
  state.drownSubPhase = 1;
  state.routineTimer = 120;
  state.setPlayerObjectControl(slot, 0x81);
  state.setPlayerAirLeft(slot, 30);
  state.waterAirSubTimer = 59;
  state.drownCountdownNumber = -1;
  state.setPlayerStatusSecondary(slot, 0);
  state.chainBonusCounter = 0;
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.instaShieldTimer = 0;
  state.setPlayerJumping(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);
  state.setPlayerAnim(slot, 0x17);
  state.setPlayerStatus(
    slot,
    (state.playerStatus(slot) &
      ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT | STATUS_PUSHING)) |
      STATUS_IN_AIR,
  );
  state.setPlayerArtTile(slot, state.playerArtTile(slot) | 0x8000);
  state.setPlayerXVel(slot, 0);
  state.setPlayerYVel(slot, 0);
  state.setPlayerGroundVel(slot, 0);
  state.deathSfxKind = 3;
}

// Steps underwater oxygen countdown every 60 frames and updates drownCountdownNumber 5..0
// (AirCountdown_Countdown, docs/specs/player/water-drowning.md:168-182).
export function stepAirCountdown(state: CoreState, slot = 0): void {
  if (state.playerRoutine(slot) >= 6) {
    return;
  }
  if ((state.playerStatus(slot) & STATUS_UNDERWATER) === 0) {
    return;
  }
  if ((state.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) !== 0) {
    return;
  }

  const subTimer = state.waterAirSubTimer;
  if (subTimer > 0) {
    state.waterAirSubTimer = sub16(subTimer, 1);
    return;
  }

  state.waterAirSubTimer = 59;
  const air = state.playerAirLeft(slot);
  if (air === 0) {
    sonicDrowned(state, slot);
    return;
  }

  const nextAir = sub16(air, 1);
  state.setPlayerAirLeft(slot, nextAir);
  if (nextAir <= 11 && (nextAir & 1) === 1) {
    state.drownCountdownNumber = shiftRightArithmetic16(nextAir, 1);
  }
}

// Decrements invulnerability, Insta-Shield, Invincibility, and Speed Shoes timers
// (Sonic_Display, docs/specs/player/shields-powerups.md:222-238).
export function stepPlayerTimers(state: CoreState, slot = 0): void {
  const invuln = state.playerInvulnerabilityTimer(slot);
  if (invuln > 0) {
    state.setPlayerInvulnerabilityTimer(slot, sub16(invuln, 1));
  }

  const insta = state.instaShieldTimer;
  if (insta > 0) {
    const nextInsta = sub16(insta, 1);
    state.instaShieldTimer = nextInsta;
    if (nextInsta === 0 && state.playerDoubleJumpFlag(slot) === 1) {
      state.setPlayerDoubleJumpFlag(slot, 2);
    }
  }

  if ((state.levelFrameCounter & 7) !== 0) {
    return;
  }

  const status2 = state.playerStatusSecondary(slot);
  if ((status2 & STATUS2_INVINCIBLE) !== 0) {
    const invTimer = state.playerInvincibilityTimer(slot);
    if (invTimer > 0) {
      const nextInv = sub16(invTimer, 1);
      state.setPlayerInvincibilityTimer(slot, nextInv);
      if (nextInv === 0) {
        state.setPlayerStatusSecondary(slot, state.playerStatusSecondary(slot) & ~STATUS2_INVINCIBLE);
      }
    }
  }

  if ((state.playerStatusSecondary(slot) & STATUS2_SPEED_SHOES) !== 0) {
    const shoeTimer = state.playerSpeedShoesTimer(slot);
    if (shoeTimer > 0) {
      const nextShoe = sub16(shoeTimer, 1);
      state.setPlayerSpeedShoesTimer(slot, nextShoe);
      if (nextShoe === 0) {
        state.setPlayerStatusSecondary(
          slot,
          state.playerStatusSecondary(slot) & ~STATUS2_SPEED_SHOES,
        );
        const isSuper = state.superSonicKnuxFlag(slot) !== 0;
        const maxSpd = isSuper ? 0x0a00 : DEFAULT_MAX_SPEED;
        const accel = isSuper ? 0x0030 : DEFAULT_ACCELERATION;
        const decel = isSuper ? 0x0100 : DEFAULT_DECELERATION;
        if (slot === 0) {
          state.maxSpeed = maxSpd;
          state.acceleration = accel;
          state.deceleration = decel;
        } else {
          state.maxSpeedP2 = maxSpd;
          state.accelerationP2 = accel;
          state.decelerationP2 = decel;
        }
      }
    }
  }
}

function stepLevelClock(state: CoreState, slot: number): void {
  if (state.playerRoutine(slot) >= 6 || state.gamePaused !== 0 || state.timeOverFlag !== 0) {
    return;
  }
  const nextFrame = add16(state.timerFrame, 1);
  if (nextFrame < 60) {
    state.timerFrame = nextFrame;
    return;
  }
  state.timerFrame = 0;
  const nextSecond = add16(state.timerSecond, 1);
  if (nextSecond < 60) {
    state.timerSecond = nextSecond;
    return;
  }
  state.timerSecond = 0;
  const nextMinute = add16(state.timerMinute, 1);
  if (nextMinute >= 10) {
    state.timerMinute = 9;
    state.timerSecond = 59;
    state.timerFrame = 59;
    state.timeOverFlag = 1;
    killCharacter(state, slot, false);
    return;
  }
  state.timerMinute = nextMinute;
}

// Respawns player at saved checkpoint coordinates after death/drowning.
export function respawnPlayerAtCheckpoint(
  state: CoreState,
  slot = 0,
  cameraBounds?: CameraBounds,
): void {
  const respawnX = state.savedXPos;
  const respawnY = state.savedYPos;
  state.setPlayerRoutine(slot, 2);
  state.setPlayerObjectControl(slot, 0);
  state.setPlayerStatus(slot, 0);
  state.setPlayerStatusSecondary(slot, 0);
  state.setPlayerXVel(slot, 0);
  state.setPlayerYVel(slot, 0);
  state.setPlayerGroundVel(slot, 0);
  state.setPlayerAngle(slot, 0);
  state.setPlayerAnim(slot, 0);
  state.setPlayerJumping(slot, 0);
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);
  state.setPlayerInvulnerabilityTimer(slot, 0);
  state.setPlayerInvincibilityTimer(slot, 0);
  state.setPlayerSpeedShoesTimer(slot, 0);
  state.setPlayerArtTile(slot, state.playerArtTile(slot) & 0x7fff);
  state.instaShieldTimer = 0;
  state.drownSubPhase = 0;
  state.routineTimer = 0;
  state.restartLevelFlag = 0;
  state.timeOverFlag = 0;
  state.ringCount = 0;
  state.extraLifeFlags = 0;
  state.chainBonusCounter = 0;
  state.timerMinute = 0;
  state.timerSecond = 0;
  state.timerFrame = 0;
  initPlayerState(state, slot, respawnX, respawnY, cameraBounds);
}

export function sonicMdHurt(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  moveSpriteTestGravity2(state, slot);
  const hurtGravity = (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0 ? 0x0010 : 0x0030;
  state.setPlayerYVel(slot, add16(state.playerYVel(slot), hurtGravity));

  if (
    state.cameraMaxYPos > 0 &&
    positionToPixel(state.playerYPos(slot)) > add16(state.cameraMaxYPos, 0x00e0)
  ) {
    killCharacter(state, slot, false);
    return;
  }

  sonicKnuxDoLevelCollision(state, slot, terrain);
  if ((state.playerStatus(slot) & STATUS_IN_AIR) === 0) {
    state.setPlayerXVel(slot, 0);
    state.setPlayerYVel(slot, 0);
    state.setPlayerGroundVel(slot, 0);
    state.setPlayerObjectControl(slot, 0);
    state.setPlayerSpinDashFlag(slot, 0);
    state.setPlayerAnim(slot, 0);
    state.setPlayerRoutine(slot, 2);
    state.setPlayerInvulnerabilityTimer(slot, 120);
  }
}

export function sonicMdDeath(state: CoreState, slot: number): void {
  moveSpriteTestGravity(state, slot);
  if (positionToPixel(state.playerYPos(slot)) > add16(state.cameraYPos, 256)) {
    state.setPlayerRoutine(slot, 8);
    state.drownSubPhase = 0;
    if (state.lifeCount > 0) {
      state.lifeCount = sub16(state.lifeCount, 1) & 0xff;
    }
    state.routineTimer = 60;
  }
}

export function sonicMdDeadWait(state: CoreState, slot: number): void {
  if (state.drownSubPhase === 1) {
    moveSpriteTestGravity2(state, slot);
    state.setPlayerYVel(slot, add16(state.playerYVel(slot), 0x0010));
    if (state.routineTimer > 0) {
      state.routineTimer = sub16(state.routineTimer, 1);
    }
    if (state.routineTimer === 0) {
      state.drownSubPhase = 0;
      if (state.lifeCount > 0) {
        state.lifeCount = sub16(state.lifeCount, 1) & 0xff;
      }
      if (state.lifeCount > 0 && state.timeOverFlag === 0) {
        state.restartLevelFlag = 1;
      }
    }
    return;
  }

  if (state.lifeCount > 0 && state.timeOverFlag === 0 && state.routineTimer > 0) {
    state.routineTimer = sub16(state.routineTimer, 1);
    if (state.routineTimer === 0) {
      state.restartLevelFlag = 1;
    }
  }
}

export function stepPlayerMode(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
): void {
  const routine = state.playerRoutine(slot);
  if (routine === 4) {
    sonicMdHurt(state, slot, terrain);
    return;
  }
  if (routine === 6) {
    sonicMdDeath(state, slot);
    return;
  }
  if (routine === 8) {
    sonicMdDeadWait(state, slot);
    return;
  }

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

export interface CameraHistoryState {
  hScrollFrameOffset: number;
  posTableIndex: number;
  posTable: Uint16Array;
}

// Horizontal camera motion with 16px deadzone (144 <= player_screen_x < 160)
// and max 24 px/frame step (MoveCameraX, docs/specs/level/camera.md:53-114).
export function moveCameraX(
  state: CoreState,
  slot = 0,
  history?: CameraHistoryState,
): number {
  let playerX = positionToPixel(state.playerXPos(slot));

  if (history !== undefined && history.hScrollFrameOffset !== 0) {
    const rawOffset = history.hScrollFrameOffset;
    history.hScrollFrameOffset = sub16(rawOffset, 0x0100);
    const offsetFrames = (rawOffset >> 8) & 0xff;
    const bytesBack = add16(shiftLeft16(offsetFrames, 2), 4);
    const histIndex = (history.posTableIndex - bytesBack) & 0xff;
    playerX = (history.posTable[histIndex] ?? 0) & 0x7fff;
  } else if (history === undefined && state.hScrollFrameOffset !== 0) {
    state.hScrollFrameOffset = sub16(state.hScrollFrameOffset, 0x0100);
    return 0;
  }

  const playerScreenX = sub16(playerX, state.cameraXPos);
  let stepX = 0;

  if (playerScreenX < 144) {
    stepX = Math.max(-24, sub16(playerScreenX, 144));
  } else if (playerScreenX >= 160) {
    stepX = Math.min(24, sub16(playerScreenX, 160));
  }

  let newCamX = add16(state.cameraXPos, stepX);

  if (state.cameraMaxXPos > 0 || state.cameraMinXPos > 0) {
    if (newCamX < state.cameraMinXPos) newCamX = state.cameraMinXPos;
    if (newCamX > state.cameraMaxXPos) newCamX = state.cameraMaxXPos;
  }

  state.cameraXPos = newCamX;
  return stepX;
}

// Vertical camera motion with 64px air deadzone, 6 px/frame smooth ground damping,
// and 24 px/frame high-speed damping (MoveCameraY, docs/specs/level/camera.md:118-189).
export function moveCameraY(state: CoreState, slot = 0): number {
  const playerY = positionToPixel(state.playerYPos(slot));
  const distTop = state.distanceFromTop > 0 ? state.distanceFromTop : DEFAULT_DISTANCE_FROM_TOP;

  const isRolling = (state.playerStatus(slot) & STATUS_ROLLING) !== 0;
  const effectivePlayerY = isRolling ? sub16(playerY, 5) : playerY;
  const targetCamY = sub16(effectivePlayerY, distTop);
  const diffY = sub16(targetCamY, state.cameraYPos);

  let stepY: number;
  const inAir = (state.playerStatus(slot) & STATUS_IN_AIR) !== 0;

  if (inAir) {
    const diffAir = add16(diffY, 32);
    if (diffAir >= 0 && diffAir < 64) {
      stepY = 0;
    } else if (diffAir < 0) {
      stepY = Math.max(-24, diffAir);
    } else {
      stepY = Math.min(24, sub16(diffAir, 64));
    }
  } else {
    let maxStep = 6;
    if (Math.abs(state.playerGroundVel(slot)) >= 0x0800) {
      maxStep = 24;
    } else if (distTop !== DEFAULT_DISTANCE_FROM_TOP) {
      maxStep = 2;
    }
    stepY = Math.max(-maxStep, Math.min(maxStep, diffY));
  }

  let newCamY = add16(state.cameraYPos, stepY);

  if (state.cameraMaxYPos > 0 || state.cameraMinYPos > 0) {
    if (newCamY < state.cameraMinYPos) newCamY = state.cameraMinYPos;
    if (newCamY > state.cameraMaxYPos) newCamY = state.cameraMaxYPos;
  }

  state.cameraYPos = newCamY;
  return stepY;
}

// Angel Island Act 1 dynamic vertical boundary table (AIZ1_Resize / Resize_MaxYFromX,
// docs/specs/level/camera.md:192-221, sonic3k.asm:39043-39050@73de97c).
export function updateAIZ1CameraBounds(state: CoreState): void {
  const camX = state.cameraXPos;
  let targetMaxY: number;
  if (camX <= 5712) {
    targetMaxY = 912;
  } else if (camX <= 6912) {
    targetMaxY = 944;
  } else if (camX <= 8192) {
    targetMaxY = 1072;
  } else if (camX <= 11008) {
    targetMaxY = 1216;
  } else if (camX <= 11648) {
    targetMaxY = 944;
  } else {
    targetMaxY = 736;
  }
  state.cameraMaxYPos = targetMaxY;
}

export function updateCamera(
  state: CoreState,
  slot = 0,
  history?: CameraHistoryState,
): void {
  moveCameraX(state, slot, history);
  if (state.cameraMaxXPos > 0) {
    updateAIZ1CameraBounds(state);
  }
  moveCameraY(state, slot);
}

export function stepPlayerFrame(
  state: CoreState,
  padMask: number,
  terrain?: PlayerTerrainCollision,
  slot = 0,
): void {
  updateController(state, padMask);
  stepPlayerTimers(state, slot);
  stepLevelClock(state, slot);
  if (state.playerRoutine(slot) < 6) {
    sonicWater(state, slot);
    stepAirCountdown(state, slot);
  }
  stepPlayerMode(state, slot, terrain);
  if (state.playerRoutine(slot) < 6) {
    updateCamera(state, slot);
  }
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
}

export interface SonicSlopeAnimationResult {
  slopeBank: number;
  objHFlip: boolean;
  objVFlip: boolean;
}

const _slopeAnimScratch: SonicSlopeAnimationResult = {
  slopeBank: 0,
  objHFlip: false,
  objVFlip: false,
};

// Pure slope animation bank (0..3 for 0°, 45°, 90°, 135°) and sprite flip calculation
// (Sonic_Ani_Slope, docs/specs/player/sprites.md:219-232, sonic3k.asm:24943-24982@73de97c).
export function computeSonicSlopeAnimation(
  playerAngle: number,
  playerStatus: number,
  out: SonicSlopeAnimationResult = _slopeAnimScratch,
): SonicSlopeAnimationResult {
  let angle = playerAngle & 0xff;
  if (wrap8(angle) <= 0) {
    angle = sub16(angle, 1) & 0xff;
  }

  const facingLeft = (playerStatus & STATUS_FACING_LEFT) !== 0;
  if (!facingLeft) {
    angle = ~angle & 0xff;
  }

  angle = add16(angle, 0x10) & 0xff;

  let renderFlags = facingLeft ? 1 : 0;
  if ((angle & 0x80) !== 0) {
    renderFlags = renderFlags ^ 0x03;
  }

  out.slopeBank = shiftRightArithmetic(angle, 5) & 0x03;
  out.objHFlip = (renderFlags & 0x01) !== 0;
  out.objVFlip = (renderFlags & 0x02) !== 0;
  return out;
}

export { CHARACTER_SONIC };
