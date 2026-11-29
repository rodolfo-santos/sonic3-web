export { getCharacterProfile, type CharacterProfile } from './character-profile.ts';
export { sonicKnuxRoll, sonicMove, sonicRollSpeed } from './ground-movement.ts';
export {
  MUSIC_CUE_NONE,
  MUSIC_CUE_RESTORE_STAGE,
  MUSIC_CUE_START_INVINCIBILITY,
  MUSIC_ID_INVINCIBILITY,
  bubbleShieldMusicCue,
  invincibilityMusicCue,
} from './invincibility-music.ts';
export {
  bubbleShieldBounce,
  playerJumpAngle,
  sonicChgJumpDir,
  sonicJump,
  sonicJumpHeight,
  sonicShieldMoves,
} from './jump.ts';
export {
  CHARACTER_SONIC,
  checkGroundWallCollision,
  classifyCardinalQuadrant,
  computeSonicSlopeAnimation,
  createCameraHistoryState,
  hurtCharacter,
  initPlayerState,
  killCharacter,
  playerAngle,
  playerAnglePos,
  playerLevelBound,
  recordCameraPosition,
  respawnPlayerAtCheckpoint,
  sonicDrowned,
  sonicKnuxDoLevelCollision,
  sonicMdAir,
  sonicMdDeadWait,
  sonicMdDeath,
  sonicMdHurt,
  sonicMdJump,
  sonicMdNormal,
  sonicMdRoll,
  sonicWater,
  stepAirCountdown,
  stepPlayerFrame,
  stepPlayerMode,
  stepPlayerTimers,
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
