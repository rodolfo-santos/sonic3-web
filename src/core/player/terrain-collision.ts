// Player terrain sensors: 2-sensor foot adhesion (Player_AnglePos), wall blocking (CalcRoomInFront),
// level boundaries (Player_LevelBound), and airborne level collision (SonicKnux_DoLevelCollision).
// Matches docs/specs/player/collision.md, docs/specs/player/level-bound.md, and docs/specs/level/collision.md.
import type { CollisionResult, SolidPath, WallDirection } from '../collision/index.ts';
import {
  abs16,
  add16,
  add32,
  getArcTan,
  mul32,
  neg16,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftLeft32,
  shiftRightArithmetic,
  speedToPositionDelta,
  sub16,
  sub32,
  wrap8,
  wrap16,
  wrapU8,
} from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CTRL_LEFT,
  CTRL_RIGHT,
  STATUS2_BUBBLE_SHIELD,
  STATUS_FACING_LEFT,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  usesSonicMoves,
} from '../state/types.ts';
import { bubbleShieldBounce } from './jump.ts';
import { killCharacter } from './water-and-damage.ts';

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

// Pre-allocated collision scratch results for zero heap allocations in the frame loop (ADR-0016).
const _sensorPrimary: CollisionResult = { dist: 0, angle: 0 };
const _sensorSecondary: CollisionResult = { dist: 0, angle: 0 };
const _sensorWall: CollisionResult = { dist: 0, angle: 0 };
const _sensorCeiling: CollisionResult = { dist: 0, angle: 0 };

const WALL_PUSH_RADIUS = 10;
const MAX_SNAP_DISTANCE = 14;
const SENTINEL_ANGLE = 0x03;

export function activeSolidPath(state: CoreState, slot: number): SolidPath {
  return state.playerTopSolidBit(slot) >= 14 ? 'secondary' : 'primary';
}

export function playerLevelBound(state: CoreState, slot: number): void {
  const knuckles = state.playerCharacterId(slot) === CHARACTER_KNUCKLES;
  const minX = state.effectiveCameraMinXPos;
  const maxX = state.effectiveCameraMaxXPos;
  if (maxX !== 0 || minX !== 0) {
    const minPixelX = add16(minX, 16);
    const maxPixelX = add16(maxX, 296);
    const curPixelX = positionToPixel(knuckles
      ? add32(state.playerXPos(slot), speedToPositionDelta(state.playerXVel(slot)))
      : state.playerXPos(slot));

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

  if (state.cameraMaxYPos > 0) {
    const curPixelY = positionToPixel(state.playerYPos(slot));
    const bottomBoundary = add16(state.cameraMaxYPos, knuckles ? 224 : 256);
    if (knuckles && state.disableDeathPlane !== 0) return;
    if (knuckles && state.reverseGravityFlag !== 0
      ? curPixelY <= wrap16(state.cameraMinYPos)
      : curPixelY > bottomBoundary) {
      killCharacter(state, slot, false);
    }
  }
}

function invertedKnuckles(state: CoreState, slot: number): boolean {
  return state.reverseGravityFlag !== 0 && state.playerCharacterId(slot) === CHARACTER_KNUCKLES;
}

// As sondas trabalham no mundo. O ângulo devolvido acompanha a gravidade do jogador.
function probeVerticalPair(terrain: PlayerTerrainCollision, x: number, y: number, radius: number,
  solid: number, towardFloor: boolean, inverted: boolean): void {
  if (towardFloor !== inverted) {
    terrain.findFloor(add16(x, radius), y, solid, _sensorPrimary);
    terrain.findFloor(sub16(x, radius), y, solid, _sensorSecondary);
  } else {
    terrain.findCeiling(add16(x, radius), y, solid, _sensorPrimary);
    terrain.findCeiling(sub16(x, radius), y, solid, _sensorSecondary);
  }
  if (inverted) {
    _sensorPrimary.angle = wrapU8(128 - _sensorPrimary.angle);
    _sensorSecondary.angle = wrapU8(128 - _sensorSecondary.angle);
  }
}

export function measureCeilingClearance(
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

  if (state.playerCharacterId(slot) === CHARACTER_KNUCKLES) {
    const quadrant = classifyCardinalQuadrant(state.playerAngle(slot));
    const inverted = invertedKnuckles(state, slot);
    if ((quadrant & 0x40) !== 0) {
      const left = quadrant === 0xc0;
      const sideX = add16(x, left ? -yRadius : yRadius);
      terrain.findWall(sideX, sub16(y, xRadius), lrbSolidBit, _sensorPrimary, left ? 'left' : 'right');
      terrain.findWall(sideX, add16(y, xRadius), lrbSolidBit, _sensorSecondary, left ? 'left' : 'right');
    } else {
      const above = quadrant === 0;
      const normalY = above !== inverted ? headY : add16(y, yRadius);
      probeVerticalPair(terrain, x, normalY, xRadius, lrbSolidBit, !above, inverted);
    }
    return _sensorPrimary.dist < _sensorSecondary.dist ? _sensorPrimary.dist : _sensorSecondary.dist;
  }
  terrain.findCeiling(sub16(x, xRadius), headY, lrbSolidBit, _sensorSecondary);
  terrain.findCeiling(add16(x, xRadius), headY, lrbSolidBit, _sensorPrimary);

  return _sensorSecondary.dist <= _sensorPrimary.dist ? _sensorSecondary.dist : _sensorPrimary.dist;
}

// Asymmetric quadrant rounding used by CalcRoomInFront (sonic3k.asm:19725-19765@73de97c):
// $00: [$E0..$20], $40: [$21..$5F], $80: [$60..$A0], $C0: [$A1..$DF].
function classifyCalcRoomQuadrant(angle: number): number {
  const a = angle & 0xff;
  if (a <= 0x20 || a >= 0xe0) {
    return 0x00;
  }
  if (a <= 0x5f) {
    return 0x40;
  }
  if (a <= 0xa0) {
    return 0x80;
  }
  return 0xc0;
}

/** A push pose requires a grounded player facing and pressing into the contacted side. */
export function isPressingIntoFace(state: CoreState, slot: number, faceOnLeft: boolean): boolean {
  const status = state.playerStatus(slot);
  const direction = state.ctrl1HeldLogical & (CTRL_LEFT | CTRL_RIGHT);
  return (status & (STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP)) === 0 &&
    ((status & STATUS_FACING_LEFT) !== 0) === faceOnLeft &&
    direction === (faceOnLeft ? CTRL_LEFT : CTRL_RIGHT);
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
  if ((state.playerObjectControl(slot) & 0x40) !== 0) {
    return;
  }

  const groundVel = state.playerGroundVel(slot);
  if (groundVel === 0) {
    return;
  }

  const angle = state.playerAngle(slot);
  // Ignore non-cardinal steep slopes/ceilings ($41..$7F and $81..$BF) where movement
  // does not project frontal collision (sonic3k.asm:22755-22765@73de97c).
  if ((angle & 0x3f) !== 0 && ((angle + 0x40) & 0x80) !== 0) {
    return;
  }

  const d = wrapU8(groundVel > 0 ? sub16(angle, 0x40) : add16(angle, 0x40));
  const qD = classifyCalcRoomQuadrant(d);

  const xPredPos = add32(state.playerXPos(slot), speedToPositionDelta(state.playerXVel(slot)));
  const effYVel =
    state.reverseGravityFlag !== 0 ? neg16(state.playerYVel(slot)) : state.playerYVel(slot);
  const yPredPos = add32(state.playerYPos(slot), speedToPositionDelta(effYVel));
  const xPred = positionToPixel(xPredPos);
  const yPred = positionToPixel(yPredPos);
  const lrbSolidBit = state.playerLrbSolidBit(slot);

  if (qD === 0x00) {
    terrain.findFloor(xPred, add16(yPred, WALL_PUSH_RADIUS), lrbSolidBit, _sensorWall);
  } else if (qD === 0x80) {
    terrain.findCeiling(xPred, sub16(yPred, WALL_PUSH_RADIUS), lrbSolidBit, _sensorWall);
  } else if (qD === 0x40) {
    const dy = (angle & 0x38) === 0 ? 8 : 0;
    terrain.findWall(sub16(xPred, WALL_PUSH_RADIUS), add16(yPred, dy), lrbSolidBit, _sensorWall, 'left');
  } else {
    const dy = (angle & 0x38) === 0 ? 8 : 0;
    terrain.findWall(add16(xPred, WALL_PUSH_RADIUS), add16(yPred, dy), lrbSolidBit, _sensorWall, 'right');
  }

  const dist = _sensorWall.dist;
  const qPush = add16(d, 0x20) & 0xc0;

  if (qPush === 0x00 || qPush === 0x80) {
    if (dist >= 0) {
      return;
    }
    const pen = shiftLeft16(dist, 8);
    if (qPush === 0x00) {
      state.setPlayerYVel(slot, add16(state.playerYVel(slot), pen));
    } else {
      state.setPlayerYVel(slot, sub16(state.playerYVel(slot), pen));
    }
    return;
  }

  if (dist >= 0) {
    return;
  }

  if (qPush === 0x40) {
    state.setPlayerGroundVel(slot, 0);
    state.setPlayerXPos(slot, sub32(xPredPos, shiftLeft32(dist, 16)));
    state.setPlayerXVel(slot, 0);
    if (isPressingIntoFace(state, slot, true)) {
      state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_PUSHING);
    }
  } else {
    state.setPlayerGroundVel(slot, 0);
    state.setPlayerXPos(slot, add32(xPredPos, shiftLeft32(dist, 16)));
    state.setPlayerXVel(slot, 0);
    if (isPressingIntoFace(state, slot, false)) {
      state.setPlayerStatus(slot, state.playerStatus(slot) | STATUS_PUSHING);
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
  minNegativeSnap: number = -MAX_SNAP_DISTANCE,
): void {
  if (minDist === 0) {
    return;
  }

  const delta32 = shiftLeft32(minDist, 16);

  if (minDist < 0) {
    if (minDist >= minNegativeSnap) {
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
    const inverted = invertedKnuckles(state, slot);
    const feetY = add16(y, inverted ? -yRadius : yRadius);
    probeVerticalPair(terrain, x, feetY, xRadius, topSolidBit, true, inverted);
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
    applyPerpendicularSnap(state, slot, minDist, state.playerXVel(slot), 'y', inverted ? -1 : 1);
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
    const extraStick = abs16(shiftRightArithmetic(state.playerXVel(slot), 8));
    const minNegSnap = neg16(add16(MAX_SNAP_DISTANCE, extraStick));
    applyPerpendicularSnap(state, slot, minDist, state.playerYVel(slot), 'x', 1, minNegSnap);
    return;
  }

  if (quadrant === 0x80) {
    // Mode Ceiling ($80, Player_WalkCeiling): Primary = right, Secondary = left
    const inverted = invertedKnuckles(state, slot);
    const headY = add16(y, inverted ? yRadius : -yRadius);
    probeVerticalPair(terrain, x, headY, xRadius, topSolidBit, false, inverted);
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
    applyPerpendicularSnap(state, slot, minDist, state.playerXVel(slot), 'y', inverted ? 1 : -1);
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

function probeAirWall(
  terrain: PlayerTerrainCollision,
  lrbSolidBit: number,
  direction: WallDirection,
  xCoord: number,
  y: number,
): number {
  terrain.findWall(xCoord, y, lrbSolidBit, _sensorWall, direction);
  let bestDist = _sensorWall.dist;
  terrain.findWall(xCoord, sub16(y, 8), lrbSolidBit, _sensorWall, direction);
  if (_sensorWall.dist < bestDist) {
    bestDist = _sensorWall.dist;
  }
  return bestDist;
}

function probeAirCeiling(
  terrain: PlayerTerrainCollision,
  lrbSolidBit: number,
  x: number,
  y: number,
  xRadius: number,
  yRadius: number,
  inverted: boolean,
): number {
  const headY = add16(y, inverted ? yRadius : -yRadius);
  _sensorPrimary.angle = SENTINEL_ANGLE;
  _sensorSecondary.angle = SENTINEL_ANGLE;
  probeVerticalPair(terrain, x, headY, xRadius, lrbSolidBit, false, inverted);
  const useSecondary = _sensorSecondary.dist <= _sensorPrimary.dist;
  const minDist = useSecondary ? _sensorSecondary.dist : _sensorPrimary.dist;
  let ceilAngle = wrapU8(useSecondary ? _sensorSecondary.angle : _sensorPrimary.angle);
  if ((ceilAngle & 1) !== 0) {
    ceilAngle = 0x80;
  }
  _sensorCeiling.dist = minDist;
  _sensorCeiling.angle = ceilAngle;
  return minDist;
}

function isCeilingAngleRange(ang: number): boolean {
  const a = ang & 0xff;
  return a >= 0x60 && a <= 0x9f;
}

function checkAirFloorLanding(
  state: CoreState,
  slot: number,
  terrain: PlayerTerrainCollision,
  x: number,
  y: number,
): void {
  const topSolidBit = state.playerTopSolidBit(slot);
  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);
  const yVel = state.playerYVel(slot);

  const inverted = invertedKnuckles(state, slot);
  const feetY = add16(y, inverted ? -yRadius : yRadius);
  _sensorPrimary.angle = SENTINEL_ANGLE;
  _sensorSecondary.angle = SENTINEL_ANGLE;
  probeVerticalPair(terrain, x, feetY, xRadius, topSolidBit, true, inverted);

  // Reject ceiling angles ($60..$9F) from pretending to be floor when falling
  if (_sensorPrimary.dist < 0 && isCeilingAngleRange(_sensorPrimary.angle)) {
    _sensorPrimary.dist = 31;
  }
  if (_sensorSecondary.dist < 0 && isCeilingAngleRange(_sensorSecondary.angle)) {
    _sensorSecondary.dist = 31;
  }

  const d1 = _sensorPrimary.dist;
  const d2 = _sensorSecondary.dist;
  const useSecondary = d2 <= d1;
  const minDist = useSecondary ? d2 : d1;
  const maxDist = useSecondary ? d1 : d2;
  let contact = useSecondary ? _sensorSecondary : _sensorPrimary;
  const tolerance = neg16(add16(wrap8(shiftRightArithmetic(yVel, 8)), 8));
  const canLand =
    minDist < 0 &&
    (minDist >= tolerance || (maxDist >= tolerance && minDist >= sub16(tolerance, 8)));

  // At an arch lip one foot can enter the side wall while the other hits the walkable top.
  const other = useSecondary ? _sensorPrimary : _sensorSecondary;
  if (minDist < tolerance && (classifyCardinalQuadrant(contact.angle) & 0x40) !== 0 &&
      other.dist < 0 && other.dist >= tolerance && classifyCardinalQuadrant(other.angle) === 0) {
    contact = other;
  } else if (!canLand) {
    return;
  }
  const winAngle = (contact.angle & 1) !== 0 ? 0 : wrapU8(contact.angle);
  let landedYPos = add32(state.playerYPos(slot), shiftLeft32(inverted ? -contact.dist : contact.dist, 16));

  // Restore standing collision radii if player was rolling in air
  const status = state.playerStatus(slot);
  const defaultYRadius = state.playerDefaultYRadius(slot);
  const defaultXRadius = state.playerDefaultXRadius(slot);
  const glideEntry = state.playerCharacterId(slot) === CHARACTER_KNUCKLES && state.playerDoubleJumpFlag(slot) === 1;
  if (((status & STATUS_ROLLING) !== 0 || glideEntry) && defaultYRadius > 0) {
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
    status & ~(STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_PUSHING | STATUS_ON_OBJECT),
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
  // Tails flight/swim uses double_jump_flag too, but it never bounces: only Sonic-style
  // characters (Sonic, Ghost) can have used the Bubble Shield dive.
  if (
    state.playerDoubleJumpFlag(slot) !== 0 &&
    usesSonicMoves(state.playerCharacterId(slot)) &&
    (state.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) !== 0
  ) {
    bubbleShieldBounce(state, slot);
  } else {
    state.setPlayerDoubleJumpFlag(slot, 0);
  }
}

// O despacho usa somente o quadrante após arredondar o rumo a um byte.
// A primeira fronteira está em 31,5 unidades angulares. A razão 34809/35674
// fica entre os vizinhos de Farey 5996/6145 e 28813/29529 de sua tangente.
// Nenhum par de velocidades i16 distingue estas retas. As outras são ortogonais.
function integerAirQuadrant(x: number, y: number): number {
  if ((x | y) === 0) return 0xc0;
  const aboveFirst = mul32(y, 35674) >= mul32(x, 34809);
  const aboveSecond = mul32(y, 34809) >= -mul32(x, 35674);
  if (aboveFirst) return aboveSecond ? 0 : 0x40;
  return aboveSecond ? 0xc0 : 0x80;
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
  let x = positionToPixel(state.playerXPos(slot));
  const y = positionToPixel(state.playerYPos(slot));
  const xVel = state.playerXVel(slot);
  const yVel = state.playerYVel(slot);
  const xRadius = state.playerXRadius(slot);
  const yRadius = state.playerYRadius(slot);

  const inverted = invertedKnuckles(state, slot);

  // Dispatch airborne sensors by velocity vector quadrant Q_air = (GetArcTan(xVel, yVel) - $20) & $C0
  const qAir = state.playerCharacterId(slot) === CHARACTER_KNUCKLES
    ? integerAirQuadrant(xVel, yVel)
    : sub16(getArcTan(xVel, yVel), 0x20) & 0xc0;

  if (qAir === 0x00) {
    // Moving downward: left wall, right wall, then floor
    const leftDist = probeAirWall(terrain, lrbSolidBit, 'left', sub16(x, WALL_PUSH_RADIUS), y);
    if (leftDist < 0) {
      state.setPlayerXPos(slot, sub32(state.playerXPos(slot), shiftLeft32(leftDist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
    const rightDist = probeAirWall(terrain, lrbSolidBit, 'right', add16(x, WALL_PUSH_RADIUS), y);
    if (rightDist < 0) {
      state.setPlayerXPos(slot, add32(state.playerXPos(slot), shiftLeft32(rightDist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
    checkAirFloorLanding(state, slot, terrain, x, y);
    return;
  }

  if (qAir === 0x40) {
    // Moving left: left wall (transferring yVel to groundVel), then ceiling if yVel < 0 or floor if yVel >= 0
    const leftDist = probeAirWall(terrain, lrbSolidBit, 'left', sub16(x, WALL_PUSH_RADIUS), y);
    if (leftDist < 0) {
      state.setPlayerXPos(slot, sub32(state.playerXPos(slot), shiftLeft32(leftDist, 16)));
      state.setPlayerXVel(slot, 0);
      state.setPlayerGroundVel(slot, state.playerYVel(slot));
      x = positionToPixel(state.playerXPos(slot));
    }

    if (state.playerYVel(slot) < 0) {
      const minCeilDist = probeAirCeiling(terrain, lrbSolidBit, x, y, xRadius, yRadius, inverted);
      if (minCeilDist < 0 && minCeilDist > -20) {
        state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(inverted ? -minCeilDist : minCeilDist, 16)));
        state.setPlayerYVel(slot, 0);
      }
      return;
    }

    checkAirFloorLanding(state, slot, terrain, x, y);
    return;
  }

  if (qAir === 0x80) {
    // Moving upward: left wall, right wall, then ceiling
    const leftDist = probeAirWall(terrain, lrbSolidBit, 'left', sub16(x, WALL_PUSH_RADIUS), y);
    if (leftDist < 0) {
      state.setPlayerXPos(slot, sub32(state.playerXPos(slot), shiftLeft32(leftDist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
    const rightDist = probeAirWall(terrain, lrbSolidBit, 'right', add16(x, WALL_PUSH_RADIUS), y);
    if (rightDist < 0) {
      state.setPlayerXPos(slot, add32(state.playerXPos(slot), shiftLeft32(rightDist, 16)));
      state.setPlayerXVel(slot, 0);
      x = positionToPixel(state.playerXPos(slot));
    }
    const minCeilDist = probeAirCeiling(terrain, lrbSolidBit, x, y, xRadius, yRadius, inverted);
    if (minCeilDist < 0 && minCeilDist > -20) {
      const ceilAngle = _sensorCeiling.angle;
      if (((ceilAngle + 0x20) & 0x40) !== 0) {
        // Curved loop ceiling (0x20..0x5F or 0xA0..0xDF): attach to loop surface
        state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(inverted ? -minCeilDist : minCeilDist, 16)));
        state.setPlayerAngle(slot, ceilAngle);
        let gVel = state.playerYVel(slot);
        if ((ceilAngle & 0x80) !== 0) {
          gVel = neg16(gVel);
        }
        state.setPlayerGroundVel(slot, gVel);
        const status = state.playerStatus(slot);
        const spinDashFlag = state.playerSpinDashFlag(slot);
        state.setPlayerStatus(
          slot,
          spinDashFlag === 0
            ? status & ~(STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_PUSHING | STATUS_ON_OBJECT)
            : status & ~(STATUS_IN_AIR | STATUS_ROLL_JUMP | STATUS_PUSHING | STATUS_ON_OBJECT),
        );
        state.setPlayerJumping(slot, 0);
        state.setPlayerDoubleJumpFlag(slot, 0);
        state.chainBonusCounter = 0;
        state.instaShieldTimer = 0;
        if (spinDashFlag === 0) {
          state.setPlayerAnim(slot, 0);
        }
        const defaultYRadius = state.playerDefaultYRadius(slot);
        const defaultXRadius = state.playerDefaultXRadius(slot);
        if (defaultYRadius > 0) {
          state.setPlayerYRadius(slot, defaultYRadius);
          state.setPlayerXRadius(slot, defaultXRadius);
        }
      } else {
        state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(inverted ? -minCeilDist : minCeilDist, 16)));
        if (state.playerYVel(slot) < 0) {
          state.setPlayerYVel(slot, 0);
        }
      }
    }
    return;
  }

  // Q_air === 0xC0: Moving right: right wall (transferring yVel to groundVel), then ceiling if yVel < 0 or floor if yVel >= 0
  const rightDist = probeAirWall(terrain, lrbSolidBit, 'right', add16(x, WALL_PUSH_RADIUS), y);
  if (rightDist < 0) {
    state.setPlayerXPos(slot, add32(state.playerXPos(slot), shiftLeft32(rightDist, 16)));
    state.setPlayerXVel(slot, 0);
    state.setPlayerGroundVel(slot, state.playerYVel(slot));
    x = positionToPixel(state.playerXPos(slot));
  }

  if (state.playerYVel(slot) < 0) {
    const minCeilDist = probeAirCeiling(terrain, lrbSolidBit, x, y, xRadius, yRadius, inverted);
    if (minCeilDist < 0 && minCeilDist > -20) {
      state.setPlayerYPos(slot, sub32(state.playerYPos(slot), shiftLeft32(inverted ? -minCeilDist : minCeilDist, 16)));
      state.setPlayerYVel(slot, 0);
    }
    return;
  }

  checkAirFloorLanding(state, slot, terrain, x, y);
}
