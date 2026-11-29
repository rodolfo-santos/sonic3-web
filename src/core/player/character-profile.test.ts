import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharacterProfile } from './character-profile.ts';
import {
  CHARACTER_GHOST,
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
  CHARACTER_TAILS,
  usesSonicMoves,
} from '../state/types.ts';

test('getCharacterProfile returns accurate capability profiles for all 4 IDs', () => {
  const sonic = getCharacterProfile(CHARACTER_SONIC);
  assert.equal(sonic.id, CHARACTER_SONIC);
  assert.equal(sonic.defaultYRadius, 19);
  assert.equal(sonic.defaultXRadius, 9);
  assert.equal(sonic.usesSonicMoves, usesSonicMoves(CHARACTER_SONIC));
  assert.equal(sonic.supportsSuperForm, true);
  assert.equal(sonic.canFlyOrSwim, false);
  assert.equal(sonic.canGlideOrClimb, false);

  const tails = getCharacterProfile(CHARACTER_TAILS);
  assert.equal(tails.id, CHARACTER_TAILS);
  assert.equal(tails.defaultYRadius, 15);
  assert.equal(tails.defaultXRadius, 9);
  assert.equal(tails.usesSonicMoves, usesSonicMoves(CHARACTER_TAILS));
  assert.equal(tails.supportsSuperForm, false);
  assert.equal(tails.canFlyOrSwim, true);
  assert.equal(tails.canGlideOrClimb, false);

  const knuckles = getCharacterProfile(CHARACTER_KNUCKLES);
  assert.equal(knuckles.id, CHARACTER_KNUCKLES);
  assert.equal(knuckles.defaultYRadius, 19);
  assert.equal(knuckles.defaultXRadius, 9);
  assert.equal(knuckles.usesSonicMoves, usesSonicMoves(CHARACTER_KNUCKLES));
  assert.equal(knuckles.supportsSuperForm, false);
  assert.equal(knuckles.canFlyOrSwim, false);
  assert.equal(knuckles.canGlideOrClimb, true);

  const ghost = getCharacterProfile(CHARACTER_GHOST);
  assert.equal(ghost.id, CHARACTER_GHOST);
  assert.equal(ghost.defaultYRadius, 19);
  assert.equal(ghost.defaultXRadius, 9);
  assert.equal(ghost.usesSonicMoves, usesSonicMoves(CHARACTER_GHOST));
  assert.equal(ghost.supportsSuperForm, true);
  assert.equal(ghost.canFlyOrSwim, false);
  assert.equal(ghost.canGlideOrClimb, false);

  // Unknown character IDs fall back to Sonic safely without allocating.
  assert.strictEqual(getCharacterProfile(99), sonic);
});
