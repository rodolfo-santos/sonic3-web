// Estados de habilidade e sensores em docs/specs/player/knuckles.md.
import type { CollisionResult } from '../collision/index.ts';
import { add16, add32, getCosine, mulSigned16, pixelToPosition, positionToPixel, sub16,
  wrap8, wrap16 } from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';
import { CTRL_ACTION_BUTTONS, CTRL_DOWN, CTRL_LEFT, CTRL_RIGHT, CTRL_UP, STATUS_FACING_LEFT,
  STATUS_IN_AIR, STATUS_ON_OBJECT, STATUS_PUSHING, STATUS_ROLLING, STATUS_ROLL_JUMP,
  STATUS_UNDERWATER } from '../state/types.ts';
import { sonicChgJumpDir } from './jump.ts';
import { moveSpriteTestGravity2 } from './move-sprite.ts';
import { playerLevelBound, sonicKnuxDoLevelCollision, type PlayerTerrainCollision } from './terrain-collision.ts';

const GLIDE = 1;
const FALL = 2;
const SLIDE = 3;
const WALL = 4;
const LEDGE = 5;
const sensor: CollisionResult = { dist: 0, angle: 0 };
const otherFoot: CollisionResult = { dist: 0, angle: 0 };
const ledgeTables = new WeakMap<CoreState, Uint8Array>();

/** Quatro registros [pose, delta X i8, delta Y i8, atraso], copiados ao carregar a fase. */
export function setKnucklesClimbLedgeFrames(state: CoreState, bytes?: Uint8Array): void {
  if (bytes === undefined) {
    ledgeTables.delete(state);
    return;
  }
  if (bytes.length !== 16) throw new RangeError('Expected four Knuckles ledge records');
  ledgeTables.set(state, new Uint8Array(bytes));
}

function leftWall(state: CoreState, slot: number): boolean {
  return (state.playerStatus(slot) & STATUS_FACING_LEFT) !== 0;
}

function face(state: CoreState, slot: number, left: boolean): void {
  const status = state.playerStatus(slot);
  state.setPlayerStatus(slot, left ? status | STATUS_FACING_LEFT : status & ~STATUS_FACING_LEFT);
}

function shiftY(state: CoreState, slot: number, pixels: number): void {
  const dy = state.reverseGravityFlag === 0 ? pixels : -pixels;
  state.setPlayerYPos(slot, add32(state.playerYPos(slot), pixelToPosition(dy)));
}

function standingBox(state: CoreState, slot: number): void {
  state.setPlayerXRadius(slot, state.playerDefaultXRadius(slot));
  state.setPlayerYRadius(slot, state.playerDefaultYRadius(slot));
}

function stop(state: CoreState, slot: number): void {
  state.setPlayerXVel(slot, 0);
  state.setPlayerYVel(slot, 0);
  state.setPlayerGroundVel(slot, 0);
}

function stand(state: CoreState, slot: number): void {
  state.setPlayerStatus(slot, state.playerStatus(slot) &
    ~(STATUS_IN_AIR | STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_PUSHING));
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.setPlayerJumping(slot, 0);
  standingBox(state, slot);
}

function startFall(state: CoreState, slot: number, release: boolean): void {
  if (release) {
    face(state, slot, state.playerXVel(slot) < 0);
    state.setPlayerXVel(slot, state.playerXVel(slot) >> 2);
  }
  state.setPlayerDoubleJumpFlag(slot, FALL);
  state.setPlayerAnim(slot, 0x21);
  state.setPlayerMappingFrame(slot, release ? 0xca : 0xcb);
  state.setPlayerStatus(slot, (state.playerStatus(slot) | STATUS_IN_AIR) & ~STATUS_ON_OBJECT);
  state.setPlayerJumping(slot, 0);
  standingBox(state, slot);
}

// As duas sondas dos péstate consideram a camada ativa e o sentido da gravidade.
function probeFeet(state: CoreState, slot: number, terrain: PlayerTerrainCollision): CollisionResult {
  const x = positionToPixel(state.playerXPos(slot));
  const radius = state.playerXRadius(slot);
  const reverse = state.reverseGravityFlag !== 0;
  const y = add16(positionToPixel(state.playerYPos(slot)), reverse ? -state.playerYRadius(slot) : state.playerYRadius(slot));
  const solid = state.playerTopSolidBit(slot);
  if (reverse) {
    terrain.findCeiling(sub16(x, radius), y, solid, sensor);
    terrain.findCeiling(add16(x, radius), y, solid, otherFoot);
  } else {
    terrain.findFloor(sub16(x, radius), y, solid, sensor);
    terrain.findFloor(add16(x, radius), y, solid, otherFoot);
  }
  return sensor.dist <= otherFoot.dist ? sensor : otherFoot;
}

function sideProbe(state: CoreState, slot: number, terrain: PlayerTerrainCollision,
  offsetY: number, attached: boolean): number {
  const left = leftWall(state, slot);
  const offsetX = left ? (attached ? -11 : -10) : 10;
  const x = add16(positionToPixel(state.playerXPos(slot)), offsetX);
  const y = add16(positionToPixel(state.playerYPos(slot)), state.reverseGravityFlag === 0 ? offsetY : -offsetY);
  terrain.findWall(x, y, state.playerLrbSolidBit(slot), sensor, left ? 'left' : 'right');
  return sensor.dist;
}

function catchWall(state: CoreState, slot: number, terrain: PlayerTerrainCollision, penetration: number): void {
  const left = leftWall(state, slot);
  const x = add16(positionToPixel(state.playerXPos(slot)), left ? -penetration : penetration);
  state.setPlayerXPos(slot, pixelToPosition(x));
  if ((state.knucklesGripFlags & 0x80) !== 0) {
    startFall(state, slot, false);
    return;
  }
  if (sideProbe(state, slot, terrain, -10, false) !== 0 || sideProbe(state, slot, terrain, 10, false) !== 0) {
    const probeX = add16(x, left ? -11 : 11);
    const y = positionToPixel(state.playerYPos(slot));
    if (state.reverseGravityFlag === 0) terrain.findFloor(probeX, sub16(y, 11), state.playerTopSolidBit(slot), sensor);
    else terrain.findCeiling(probeX, add16(y, 11), state.playerTopSolidBit(slot), sensor);
    if (sensor.dist < 0 || sensor.dist > 11) {
      startFall(state, slot, false);
      return;
    }
    shiftY(state, slot, sensor.dist);
  }
  stop(state, slot);
  const gripX = left ? add16(x, 1) : x;
  // A fração de X memoriza a pegada e acompanha snapshot/restore sem estado paralelo.
  state.setPlayerXPos(slot, pixelToPosition(gripX) | (gripX & 0xffff));
  state.setPlayerDoubleJumpFlag(slot, WALL);
  state.setPlayerDoubleJumpProperty(slot, 0);
  state.setPlayerMappingFrame(slot, 0xb7);
}

function nextHeading(heading: number, held: number): number {
  if ((held & CTRL_LEFT) !== 0) {
    if (heading === 128) return heading;
    if (heading > 128) heading = 256 - heading;
  } else if ((held & CTRL_RIGHT) !== 0) {
    if (heading === 0) return heading;
    if (heading < 128) heading = 256 - heading;
  } else if ((heading & 127) === 0) return heading;
  return (heading + 2) & 255;
}

function startSlide(state: CoreState, slot: number): void {
  state.setPlayerDoubleJumpFlag(slot, SLIDE);
  state.setPlayerMappingFrame(slot, 0xcc);
  state.setPlayerGroundVel(slot, state.playerXVel(slot));
  state.setPlayerStatus(slot, state.playerStatus(slot) & ~(STATUS_IN_AIR | STATUS_PUSHING));
  state.setPlayerJumping(slot, 0);
}

function glide(state: CoreState, slot: number, terrain?: PlayerTerrainCollision): void {
  let speed = state.playerGroundVel(slot);
  const previous = state.playerDoubleJumpProperty(slot);
  if (speed < 0x400) speed = add16(speed, 8);
  else if ((previous & 127) === 0 && speed < 0x1800) speed = add16(speed, 4);
  const heading = nextHeading(previous, state.ctrl1HeldLogical);
  state.setPlayerDoubleJumpProperty(slot, heading);
  let vx = mulSigned16(speed, getCosine(heading)) >> 8;
  const vy = state.playerYVel(slot);
  state.setPlayerYVel(slot, add16(vy, vy < 128 ? 32 : -32));
  const minY = wrap16(state.cameraMinYPos);
  if (minY !== -256 && positionToPixel(state.playerYPos(slot)) < add16(minY, 16)) {
    vx >>= 1;
    speed >>= 1;
  }
  face(state, slot, ((heading + 64) & 255) >= 128);
  state.setPlayerGroundVel(slot, speed);
  state.setPlayerXVel(slot, vx);
  playerLevelBound(state, slot);
  if (state.playerRoutine(slot) >= 6) return;
  moveSpriteTestGravity2(state, slot);
  if (terrain !== undefined) {
    const foot = probeFeet(state, slot, terrain);
    if (foot.dist <= 0 && foot.dist >= -((state.playerYVel(slot) >> 8) + 14)) {
      const angle = wrap8(state.reverseGravityFlag !== 0 ? 128 - foot.angle : foot.angle);
      shiftY(state, slot, foot.dist);
      state.setPlayerAngle(slot, angle & 255);
      state.setPlayerYVel(slot, 0);
      if (angle >= -32 && angle < 32) {
        startSlide(state, slot);
      } else {
        const signedSpeed = leftWall(state, slot) ? -state.playerGroundVel(slot) : state.playerGroundVel(slot);
        shiftY(state, slot, state.playerYRadius(slot) - state.playerDefaultYRadius(slot));
        stand(state, slot);
        state.setPlayerXVel(slot, signedSpeed);
        state.setPlayerGroundVel(slot, signedSpeed);
        state.setPlayerAnim(slot, 0);
      }
      return;
    }
    const penetration = sideProbe(state, slot, terrain, 0, false);
    if (penetration <= 0) {
      catchWall(state, slot, terrain, penetration);
      return;
    }
  }
  if ((state.ctrl1HeldLogical & CTRL_ACTION_BUTTONS) === 0) startFall(state, slot, true);
}

function fall(state: CoreState, slot: number, terrain?: PlayerTerrainCollision): void {
  playerLevelBound(state, slot);
  if (state.playerRoutine(slot) >= 6) return;
  moveSpriteTestGravity2(state, slot);
  sonicChgJumpDir(state, slot);
  state.setPlayerYVel(slot, add16(state.playerYVel(slot), (state.playerStatus(slot) & STATUS_UNDERWATER) !== 0 ? 16 : 56));
  sonicKnuxDoLevelCollision(state, slot, terrain);
  if ((state.playerStatus(slot) & STATUS_IN_AIR) !== 0) return;
  finishFall(state, slot);
}

function finishFall(state: CoreState, slot: number): void {
  stop(state, slot);
  if (((state.playerAngle(slot) + 32) & 0xc0) === 0) {
    state.setPlayerMoveLock(slot, 15);
    state.setPlayerMappingFrame(slot, 0x9c);
  }
}

/** O objeto já alinhou os péstate e marcou o apoio antes deste contato. */
export function landKnucklesOnObject(state: CoreState, slot: number): void {
  switch (state.playerDoubleJumpFlag(slot)) {
    case GLIDE:
      startSlide(state, slot);
      break;
    case FALL:
      stand(state, slot);
      finishFall(state, slot);
      break;
    case WALL:
      startFall(state, slot, false);
      break;
  }
}

function slide(state: CoreState, slot: number, terrain?: PlayerTerrainCollision): void {
  const vx = state.playerXVel(slot);
  const next = add16(vx, vx < 0 ? 32 : -32);
  if ((state.ctrl1HeldLogical & CTRL_ACTION_BUTTONS) === 0 || (vx < 0 ? next >= 0 : next < 0)) {
    shiftY(state, slot, state.playerYRadius(slot) - state.playerDefaultYRadius(slot));
    stand(state, slot);
    stop(state, slot);
    state.setPlayerAnim(slot, 5);
    state.setPlayerMoveLock(slot, 15);
    state.setPlayerMappingFrame(slot, 0xcd);
    return;
  }
  state.setPlayerXVel(slot, next);
  state.setPlayerGroundVel(slot, next);
  playerLevelBound(state, slot);
  if (state.playerRoutine(slot) >= 6) return;
  moveSpriteTestGravity2(state, slot);
  if (terrain === undefined || (state.playerStatus(slot) & STATUS_ON_OBJECT) !== 0) return;
  const feet = probeFeet(state, slot, terrain);
  if (feet.dist >= 14) startFall(state, slot, false);
  else shiftY(state, slot, feet.dist);
}

function ledgeRecord(state: CoreState, slot: number, index: number): void {
  const bytes = ledgeTables.get(state);
  const offset = index << 2;
  state.setPlayerDoubleJumpProperty(slot, index);
  if (bytes !== undefined) {
    const dx = wrap8(bytes[offset + 1] ?? 0);
    const x = leftWall(state, slot) ? -dx : dx;
    state.setPlayerXPos(slot, add32(state.playerXPos(slot), pixelToPosition(x)));
    shiftY(state, slot, wrap8(bytes[offset + 2] ?? 0));
    state.setPlayerMappingFrame(slot, bytes[offset] ?? 0);
  }
  state.setPlayerAnimTimer(slot, bytes?.[offset + 3] ?? 0);
  if (index !== 3) return;
  const x = positionToPixel(state.playerXPos(slot));
  state.setPlayerXPos(slot, pixelToPosition(leftWall(state, slot) ? sub16(x, 1) : x));
  stand(state, slot);
  stop(state, slot);
  state.setPlayerAnim(slot, 5);
  state.setPlayerMappingFrame(slot, 0x56);
}

function wallJump(state: CoreState, slot: number): void {
  const left = leftWall(state, slot);
  face(state, slot, !left);
  state.setPlayerXPos(slot, state.playerXPos(slot) & -65536);
  state.setPlayerXVel(slot, left ? 0x400 : -0x400);
  state.setPlayerYVel(slot, -0x380);
  state.setPlayerXRadius(slot, 7);
  state.setPlayerYRadius(slot, 14);
  state.setPlayerStatus(slot, (state.playerStatus(slot) | STATUS_ROLLING | STATUS_IN_AIR) & ~STATUS_ROLL_JUMP);
  state.setPlayerJumping(slot, 1);
  state.setPlayerAnim(slot, 2);
  state.setPlayerDoubleJumpFlag(slot, 0);
}

function climb(state: CoreState, slot: number, terrain?: PlayerTerrainCollision): void {
  const pos = state.playerXPos(slot);
  if ((positionToPixel(pos) & 0xffff) !== (pos & 0xffff) || (state.knucklesGripFlags & 0x80) !== 0 ||
      (state.playerStatus(slot) & STATUS_ON_OBJECT) !== 0 || terrain === undefined) {
    startFall(state, slot, false);
    return;
  }
  if ((state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0) {
    wallJump(state, slot);
    return;
  }
  const up = (state.ctrl1HeldLogical & CTRL_UP) !== 0;
  const down = !up && (state.ctrl1HeldLogical & CTRL_DOWN) !== 0;
  if (up) {
    const reverse = state.reverseGravityFlag !== 0;
    const y = positionToPixel(state.playerYPos(slot));
    const minY = wrap16(state.cameraMinYPos);
    if (minY !== -256 && (reverse ? y >= add16(state.cameraMaxYPos, 208) : y <= add16(minY, 16))) return;
    const room = sideProbe(state, slot, terrain, -11, true);
    if (room >= 4) {
      state.setPlayerDoubleJumpFlag(slot, LEDGE);
      ledgeRecord(state, slot, 0);
      return;
    }
    if (room !== 0) return;
    shiftY(state, slot, -1);
    const x = positionToPixel(pos);
    if (reverse) terrain.findFloor(x, add16(y, 11), state.playerLrbSolidBit(slot), sensor);
    else terrain.findCeiling(x, sub16(y, 11), state.playerLrbSolidBit(slot), sensor);
    if (sensor.dist < 0) shiftY(state, slot, -sensor.dist);
  } else {
    if (down) {
      if (sideProbe(state, slot, terrain, 11, true) !== 0) {
        startFall(state, slot, false);
        return;
      }
      shiftY(state, slot, 1);
    }
    const feet = probeFeet(state, slot, terrain);
    if (feet.dist <= 0) {
      shiftY(state, slot, feet.dist + state.playerYRadius(slot) - state.playerDefaultYRadius(slot));
      stand(state, slot);
      state.setPlayerAnim(slot, 5);
      return;
    }
    if (!down) {
      // A pausa original volta à pose de pegada quando a sonda encontra chão distante.
      state.setPlayerMappingFrame(slot, 0xb7);
      return;
    }
  }
  const count = (state.playerDoubleJumpProperty(slot) + 1) & 3;
  state.setPlayerDoubleJumpProperty(slot, count);
  if (count === 0) {
    const frame = state.playerMappingFrame(slot) + (up ? 1 : -1);
    state.setPlayerMappingFrame(slot, frame > 0xbc ? 0xb7 : frame < 0xb7 ? 0xbc : frame);
  }
}

export function stepKnucklesAbility(state: CoreState, slot: number, terrain?: PlayerTerrainCollision): void {
  switch (state.playerDoubleJumpFlag(slot)) {
    case GLIDE: glide(state, slot, terrain); break;
    case FALL: fall(state, slot, terrain); break;
    case SLIDE: slide(state, slot, terrain); break;
    case WALL: climb(state, slot, terrain); break;
    case LEDGE: {
      const timer = state.playerAnimTimer(slot);
      if (timer > 0) state.setPlayerAnimTimer(slot, timer - 1);
      else ledgeRecord(state, slot, state.playerDoubleJumpProperty(slot) + 1);
      break;
    }
  }
}
