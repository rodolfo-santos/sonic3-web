import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MUSIC_CUE_NONE,
  MUSIC_CUE_RESTORE_STAGE,
  MUSIC_CUE_START_INVINCIBILITY,
  bubbleShieldMusicCue,
  invincibilityMusicCue,
} from './invincibility-music.ts';

// docs/specs/player/shields-powerups.md: monitor 8 plays mus_Invincibility when Boss_flag == 0 and
// air_left > 12; when the timer ends the stage music returns when Boss_flag == 0 and air_left >= 12.

test('picking up the star monitor starts the invincibility music', () => {
  assert.equal(invincibilityMusicCue(false, true, 30), MUSIC_CUE_START_INVINCIBILITY);
});

test('the stage music returns when invincibility ends', () => {
  assert.equal(invincibilityMusicCue(true, false, 30), MUSIC_CUE_RESTORE_STAGE);
});

test('no cue while the state does not change', () => {
  assert.equal(invincibilityMusicCue(false, false, 30), MUSIC_CUE_NONE);
  assert.equal(invincibilityMusicCue(true, true, 30), MUSIC_CUE_NONE);
});

test('low air gates start (<= 12) and restore (< 12)', () => {
  assert.equal(invincibilityMusicCue(false, true, 12), MUSIC_CUE_NONE);
  assert.equal(invincibilityMusicCue(false, true, 13), MUSIC_CUE_START_INVINCIBILITY);
  assert.equal(invincibilityMusicCue(true, false, 11), MUSIC_CUE_NONE);
  assert.equal(invincibilityMusicCue(true, false, 12), MUSIC_CUE_RESTORE_STAGE);
});

test('a boss fight keeps its own music', () => {
  assert.equal(invincibilityMusicCue(false, true, 30, 1), MUSIC_CUE_NONE);
  assert.equal(invincibilityMusicCue(true, false, 30, 1), MUSIC_CUE_NONE);
});

test('bubble shield pickup restores the stage music only for player 1 with air <= 12', () => {
  assert.equal(bubbleShieldMusicCue(12, 0, 0), MUSIC_CUE_RESTORE_STAGE);
  assert.equal(bubbleShieldMusicCue(5, 0, 0), MUSIC_CUE_RESTORE_STAGE);
  assert.equal(bubbleShieldMusicCue(13, 0, 0), MUSIC_CUE_NONE);
  assert.equal(bubbleShieldMusicCue(5, 1, 0), MUSIC_CUE_NONE);
  assert.equal(bubbleShieldMusicCue(5, 0, 1), MUSIC_CUE_NONE);
});
