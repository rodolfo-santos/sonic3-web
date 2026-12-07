// Player mode dispatch and per-frame orchestration (Sonic_Modes, Sonic_MdNormal, Sonic_MdAir, Sonic_MdRoll, Sonic_MdJump).
// Matches docs/specs/player/modes.md and coordinates terrain-collision, water-and-damage, camera, and character profiles.
import {
  add16,
  pixelToPosition,
  positionToPixel,
  sub16,
} from '../fixed/index.ts';
import { AIZ2_CAMERA_BOUNDS, resetAiz2CameraBounds, restoreAiz2CheckpointWater, stepAiz2Water } from '../state/aiz2-events.ts';
import { restoreHcz1Checkpoint, stepHcz1Tunnels, stepHcz1Water } from '../state/hcz1-events.ts';
import { updateController } from '../frame/input.ts';
import { resetAiz1MinibossState } from '../state/aiz1-miniboss-state.ts';
import { resetAiz2BossState } from '../state/aiz2-boss-state.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_SONIC,
  CHARACTER_KNUCKLES,
  CHARACTER_TAILS,
  CTRL_ACTION_BUTTONS,
  CTRL_DOWN,
  SPINDASH_FORCED_ROLL,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import {
  DEFAULT_DISTANCE_FROM_TOP,
  recordCameraPosition,
  updateAIZ1CameraBounds,
  updateCamera,
  type CameraBounds,
  type CameraHistoryState,
} from './camera.ts';
import { getCharacterProfile } from './character-profile.ts';
import { sonicKnuxRoll, sonicMove, sonicRollSpeed } from './ground-movement.ts';
import {
  playerJumpAngle,
  sonicChgJumpDir,
  sonicJump,
  sonicJumpHeight,
} from './jump.ts';
import { moveSpriteTestGravity, moveSpriteTestGravity2 } from './move-sprite.ts';
import { playerRollRepel, playerSlopeRepel, playerSlopeResist } from './slope-resist.ts';
import { sonicKnuxSpindash } from './spindash.ts';
import {
  interruptSuperPoseOnAction,
  isSuperFormActive,
  stepSuperTransformation,
  SUPER_GRAVITY,
} from './super-sonic.ts';
import { stepKnucklesAbility } from './knuckles-glide.ts';
import { tailsFlyingSwimming, tailsJumpHeight } from './tails-flight.ts';
import {
  checkGroundWallCollision,
  measureCeilingClearance,
  playerAnglePos,
  playerLevelBound,
  sonicKnuxDoLevelCollision,
  type PlayerTerrainCollision,
} from './terrain-collision.ts';
import {
  killCharacter,
  sonicWater,
  stepAirCountdown,
  stepLevelClock,
  stepPlayerTimers,
} from './water-and-damage.ts';

const DEFAULT_MAX_SPEED = 0x0600;
const DEFAULT_ACCELERATION = 0x000c;
const DEFAULT_DECELERATION = 0x0080;
const UNDERWATER_GRAVITY_DISCOUNT = 0x0028;

export function initPlayerState(
  state: CoreState,
  slot: number,
  startX: number,
  startY: number,
  cameraBounds?: CameraBounds,
  charId = state.playerCharacterId(slot),
): void {
  const profile = getCharacterProfile(charId);

  state.setSuperSonicKnuxFlag(slot, 0);
  state.setSuperRingTimer(slot, 0);
  state.setJumpHoldFrames(slot, 0);
  state.setSuperTransformFrames(slot, 0);
  state.setPlayerCharacterId(slot, charId);
  state.setPlayerRoutine(slot, 2);
  state.setPlayerDefaultYRadius(slot, profile.defaultYRadius);
  state.setPlayerDefaultXRadius(slot, profile.defaultXRadius);
  state.setPlayerYRadius(slot, profile.defaultYRadius);
  state.setPlayerXRadius(slot, profile.defaultXRadius);
  state.setPlayerTopSolidBit(slot, 0x0c);
  state.setPlayerLrbSolidBit(slot, 0x0d);
  state.setPlayerArtTile(slot, 0x0000);
  // Solo spawn (slot 0) aligns the feet with Sonic's: Tails is 4 px shorter, so Y gains +4 px
  // (docs/specs/player/tails.md section 1, sonic3k.asm:8420@73de97c). The saved checkpoint keeps the
  // unadjusted Y so respawning never accumulates the offset.
  const spawnY = slot === 0 ? add16(startY, profile.soloSpawnYOffset) : startY;
  state.setPlayerXPos(slot, pixelToPosition(startX));
  state.setPlayerYPos(slot, pixelToPosition(spawnY));
  state.setPlayerAirLeft(slot, 30);

  if (slot === 0) {
    if (state.lifeCount === 0) {
      state.lifeCount = 3;
    }
    state.nextExtraLifeScore = 5000;
    if (state.waterLevel === 0) {
      state.waterLevel = 1284;
    }
    state.savedXPos = startX & 0xffff;
    state.savedYPos = startY & 0xffff;
    state.drownCountdownNumber = -1;
    state.waterAirSubTimer = 59;
    state.maxSpeed = DEFAULT_MAX_SPEED;
    state.acceleration = DEFAULT_ACCELERATION;
    state.deceleration = DEFAULT_DECELERATION;
    state.distanceFromTop = DEFAULT_DISTANCE_FROM_TOP;
  }
  // Tails always runs on the *_p2 speed parameters, even as Player_1 (sonic3k.asm:26153-26155@73de97c).
  if (slot !== 0 || charId === CHARACTER_TAILS) {
    state.maxSpeedP2 = DEFAULT_MAX_SPEED;
    state.accelerationP2 = DEFAULT_ACCELERATION;
    state.decelerationP2 = DEFAULT_DECELERATION;
  }

  if (state.aiz2.waterTarget !== 0) cameraBounds = AIZ2_CAMERA_BOUNDS;
  if (cameraBounds !== undefined) {
    state.cameraMinXPos = cameraBounds.minX;
    state.cameraMaxXPos = cameraBounds.maxX;
    state.cameraMinYPos = cameraBounds.minY;
    state.cameraMaxYPos = cameraBounds.maxY;

    let initialCamX = sub16(startX, 160);
    if (initialCamX < state.cameraMinXPos) initialCamX = state.cameraMinXPos;
    if (initialCamX > state.cameraMaxXPos) initialCamX = state.cameraMaxXPos;
    state.cameraXPos = initialCamX;

    if (state.currentZone === 0 && state.currentAct === 1) {
      resetAiz2CameraBounds(state);
    } else if (state.cameraMaxXPos > 0) {
      updateAIZ1CameraBounds(state);
    }

    const distTop = state.distanceFromTop > 0 ? state.distanceFromTop : DEFAULT_DISTANCE_FROM_TOP;
    let initialCamY = sub16(spawnY, distTop);
    if (initialCamY < state.cameraMinYPos) initialCamY = state.cameraMinYPos;
    if (initialCamY > state.cameraMaxYPos) initialCamY = state.cameraMaxYPos;
    state.cameraYPos = initialCamY;
  }
}

// Respawns player at saved checkpoint coordinates after death/drowning.
export function respawnPlayerAtCheckpoint(
  state: CoreState,
  slot = 0,
  cameraBounds?: CameraBounds,
): void {
  if (slot === 0) {
    resetAiz1MinibossState(state.miniboss);
    // A queda para Hydrocity também liga o reinício de fase; o pedido fica até a casca consumi-lo.
    if (state.aiz2Boss.transitionRequested === 0) resetAiz2BossState(state.aiz2Boss);
  }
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
  if (slot === 0 && state.aiz2.waterTarget !== 0) {
    restoreAiz2CheckpointWater(state);
  } else if (slot === 0 && state.hcz1.version !== 0) {
    restoreHcz1Checkpoint(state);
  }
  initPlayerState(state, slot, respawnX, respawnY, cameraBounds);
}

export function sonicMdNormal(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
  history?: CameraHistoryState,
): void {
  const frame = state.playerMappingFrame(slot);
  if (state.playerCharacterId(slot) === CHARACTER_KNUCKLES && (frame === 0xcd || frame === 0x9c) &&
      state.playerMoveLock(slot) > 0) {
    playerLevelBound(state, slot);
    playerAnglePos(state, slot, terrain);
    const remaining = sub16(state.playerMoveLock(slot), 1);
    state.setPlayerMoveLock(slot, remaining);
    if (remaining === 0) state.setPlayerMappingFrame(slot, 0);
    return;
  }
  if (
    state.playerGroundVel(slot) === 0 &&
    ((add16(state.playerAngle(slot), 0x20) & 0xc0) === 0) &&
    (state.ctrl1HeldLogical & CTRL_DOWN) !== 0 &&
    (state.ctrl1PressedLogical & CTRL_ACTION_BUTTONS) !== 0 &&
    (state.playerAnim(slot) === 0 || state.playerAnim(slot) === 5)
  ) {
    state.setPlayerAnim(slot, 8);
  }

  if (sonicKnuxSpindash(state, slot, history)) {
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
  if (state.playerCharacterId(slot) === CHARACTER_TAILS) {
    // Tails_JumpHeight: same release cap, but the second press starts flight/swimming instead of a shield move.
    tailsJumpHeight(state, slot);
  } else {
    sonicJumpHeight(state, slot);
  }
  sonicChgJumpDir(state, slot);
  const moveLock = state.playerMoveLock(slot);
  if (moveLock > 0) {
    state.setPlayerMoveLock(slot, sub16(moveLock, 1));
  }
  playerLevelBound(state, slot);
  moveSpriteTestGravity(state, slot, isSuperFormActive(state, slot) ? SUPER_GRAVITY : undefined);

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

function stepMovement(state: CoreState, slot: number, terrain?: PlayerTerrainCollision, history?: CameraHistoryState): void {
  if (state.playerCharacterId(slot) === CHARACTER_KNUCKLES && state.playerDoubleJumpFlag(slot) !== 0) {
    stepKnucklesAbility(state, slot, terrain);
    return;
  }
  switch (state.playerStatus(slot) & 0x06) {
    case 0x00:
      sonicMdNormal(state, slot, terrain, history);
      break;
    case 0x02:
      // Tails_Stand_Freespace: an active flight/swim state (double_jump_flag != 0) takes over the airborne step.
      if (
        state.playerCharacterId(slot) === CHARACTER_TAILS &&
        state.playerDoubleJumpFlag(slot) !== 0
      ) {
        tailsFlyingSwimming(state, slot, terrain);
      } else {
        sonicMdAir(state, slot, terrain);
      }
      break;
    case 0x04:
      sonicMdRoll(state, slot, terrain);
      break;
    case 0x06:
      sonicMdJump(state, slot, terrain);
      break;
  }
}

export function stepPlayerMode(
  state: CoreState,
  slot: number,
  terrain?: PlayerTerrainCollision,
  history?: CameraHistoryState,
): void {
  // Terrain and objects renew contact after movement on each simulation frame.
  state.setPlayerStatus(slot, state.playerStatus(slot) & ~STATUS_PUSHING);
  const routine = state.playerRoutine(slot);
  if (routine === 4) {
    sonicMdHurt(state, slot, terrain);
    if (history !== undefined) {
      recordCameraPosition(
        history,
        positionToPixel(state.playerXPos(slot)),
        positionToPixel(state.playerYPos(slot)),
      );
    }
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

  // Tails_Control: an external object grabbing the player (object_control bit 0, such as a ride vine)
  // cancels flight/swimming immediately (docs/specs/player/tails.md edge case 5, sonic3k.asm:26251-26253@73de97c).
  if (
    (state.playerCharacterId(slot) === CHARACTER_TAILS || state.playerCharacterId(slot) === CHARACTER_KNUCKLES) &&
    (state.playerObjectControl(slot) & 0x01) !== 0
  ) {
    if (state.playerCharacterId(slot) === CHARACTER_KNUCKLES && state.playerDoubleJumpFlag(slot) !== 0) {
      state.setPlayerXRadius(slot, state.playerDefaultXRadius(slot));
      state.setPlayerYRadius(slot, state.playerDefaultYRadius(slot));
      state.setPlayerJumping(slot, 0);
    }
    state.setPlayerDoubleJumpFlag(slot, 0);
  }

  // Bit 6 (0x40) of playerObjectControl suspends normal mode physics while a stage object
  // (such as AIZ hollow tree with 0x42, docs/specs/objects/aiz-hollow-tree.md:35-36) drives the player.
  if ((state.playerObjectControl(slot) & 0x40) === 0) {
    stepMovement(state, slot, terrain, history);
  }

  if (history !== undefined && state.playerRoutine(slot) < 6) {
    recordCameraPosition(
      history,
      positionToPixel(state.playerXPos(slot)),
      positionToPixel(state.playerYPos(slot)),
    );
  }
}

export function stepPlayerFrame(
  state: CoreState,
  padMask: number,
  terrain?: PlayerTerrainCollision,
  slot = 0,
  history?: CameraHistoryState,
): void {
  if (slot === 0 && state.aiz2.waterTarget !== 0) stepAiz2Water(state);
  if (slot === 0 && state.hcz1.version !== 0) stepHcz1Water(state);
  updateController(state, padMask);
  stepPlayerTimers(state, slot);
  stepLevelClock(state, slot);
  const waterAfterMovement = state.playerCharacterId(slot) === CHARACTER_KNUCKLES;
  if (!waterAfterMovement && state.playerRoutine(slot) < 6) {
    sonicWater(state, slot);
    stepAirCountdown(state, slot);
  }
  if (!stepSuperTransformation(state, slot)) {
    stepPlayerMode(state, slot, terrain, history);
    interruptSuperPoseOnAction(state, slot);
  } else if (history !== undefined) {
    recordCameraPosition(history, positionToPixel(state.playerXPos(slot)), positionToPixel(state.playerYPos(slot)));
  }
  if (state.playerRoutine(slot) < 6) {
    if (waterAfterMovement) {
      sonicWater(state, slot);
      stepAirCountdown(state, slot);
    }
    if (slot === 0 && state.hcz1.version !== 0) stepHcz1Tunnels(state);
    updateCamera(state, slot, history);
  }
  state.levelFrameCounter = add16(state.levelFrameCounter, 1);
}

// Re-export extracted modules for 100% backward-compatible imports from './modes.ts'.
export {
  CHARACTER_SONIC,
};
export {
  getCharacterProfile,
  type CharacterProfile,
} from './character-profile.ts';
export {
  activeSolidPath,
  checkGroundWallCollision,
  classifyCardinalQuadrant,
  isPressingIntoFace,
  playerAngle,
  playerAnglePos,
  playerLevelBound,
  sonicKnuxDoLevelCollision,
  type PlayerTerrainCollision,
} from './terrain-collision.ts';
export {
  hurtCharacter,
  killCharacter,
  sonicDrowned,
  sonicWater,
  stepAirCountdown,
  stepPlayerTimers,
} from './water-and-damage.ts';
export {
  computeSonicSlopeAnimation,
  createCameraHistoryState,
  moveCameraX,
  moveCameraY,
  recordCameraPosition,
  updateAIZ1CameraBounds,
  updateCamera,
  type CameraBounds,
  type CameraHistoryState,
  type SonicSlopeAnimationResult,
} from './camera.ts';
