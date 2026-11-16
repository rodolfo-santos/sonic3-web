export { sonicKnuxRoll, sonicMove, sonicRollSpeed } from './ground-movement.ts';
export { playerJumpAngle, sonicChgJumpDir, sonicJump, sonicJumpHeight } from './jump.ts';
export {
  CHARACTER_SONIC,
  checkGroundWallCollision,
  classifyCardinalQuadrant,
  computeSonicSlopeAnimation,
  initPlayerState,
  playerAngle,
  playerAnglePos,
  playerLevelBound,
  sonicKnuxDoLevelCollision,
  sonicMdAir,
  sonicMdJump,
  sonicMdNormal,
  sonicMdRoll,
  stepPlayerFrame,
  stepPlayerMode,
  moveCameraX,
  moveCameraY,
  updateAIZ1CameraBounds,
  updateCamera,
  type CameraBounds,
  type CameraHistoryState,
  type PlayerTerrainCollision,
  type SonicSlopeAnimationResult,
} from './modes.ts';
export {
  moveSprite,
  moveSprite2,
  moveSpriteTestGravity,
  moveSpriteTestGravity2,
} from './move-sprite.ts';
export { playerRollRepel, playerSlopeRepel, playerSlopeResist } from './slope-resist.ts';
export { sonicKnuxSpindash } from './spindash.ts';
