// Music cue for the invincibility power-up (docs/specs/player/shields-powerups.md, monitor 8 and
// the Sonic_ChkInvin timer end): pure decision, no state, so the shell only has to play the track.

export const MUSIC_CUE_NONE = 0;
export const MUSIC_CUE_START_INVINCIBILITY = 1;
export const MUSIC_CUE_RESTORE_STAGE = 2;

/** Id of mus_Invincibility in the original sound driver. */
export const MUSIC_ID_INVINCIBILITY = 0x2c;

const START_MIN_AIR_EXCLUSIVE = 12;
const RESTORE_MIN_AIR_INCLUSIVE = 12;

/**
 * Bubble shield pickup (docs/specs/player/shields-powerups.md, section 2.4): the shield refills the
 * air to 30, and the stage music returns when the air was 12 or less. Only player 1 touches music.
 */
export function bubbleShieldMusicCue(airBefore: number, slot: number, bossFlag = 0): number {
  if (slot !== 0 || bossFlag !== 0) {
    return MUSIC_CUE_NONE;
  }
  return airBefore <= RESTORE_MIN_AIR_INCLUSIVE ? MUSIC_CUE_RESTORE_STAGE : MUSIC_CUE_NONE;
}

/**
 * Compare the invincibility bit across one frame. `airLeft` is the player's remaining air counter
 * in that frame; `bossFlag` is non-zero while a boss owns the music.
 */
export function invincibilityMusicCue(
  wasInvincible: boolean,
  isInvincible: boolean,
  airLeft: number,
  bossFlag = 0,
): number {
  if (bossFlag !== 0) {
    return MUSIC_CUE_NONE;
  }
  if (!wasInvincible && isInvincible && airLeft > START_MIN_AIR_EXCLUSIVE) {
    return MUSIC_CUE_START_INVINCIBILITY;
  }
  if (wasInvincible && !isInvincible && airLeft >= RESTORE_MIN_AIR_INCLUSIVE) {
    return MUSIC_CUE_RESTORE_STAGE;
  }
  return MUSIC_CUE_NONE;
}
