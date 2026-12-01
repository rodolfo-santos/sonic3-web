// Static capability profiles per playable character ID (ADR-0016, ADR-0025).
import {
  CHARACTER_GHOST,
  CHARACTER_KNUCKLES,
  CHARACTER_SONIC,
  CHARACTER_TAILS,
} from '../state/types.ts';

export interface CharacterProfile {
  readonly id: number;
  readonly defaultYRadius: number;
  readonly defaultXRadius: number;
  readonly soloSpawnYOffset: number;
  readonly usesSonicMoves: boolean;
  readonly supportsSuperForm: boolean;
  readonly canFlyOrSwim: boolean;
  readonly canGlideOrClimb: boolean;
}

const SONIC_PROFILE: CharacterProfile = Object.freeze({
  id: CHARACTER_SONIC,
  defaultYRadius: 19,
  defaultXRadius: 9,
  soloSpawnYOffset: 0,
  usesSonicMoves: true,
  supportsSuperForm: true,
  canFlyOrSwim: false,
  canGlideOrClimb: false,
});

const TAILS_PROFILE: CharacterProfile = Object.freeze({
  id: CHARACTER_TAILS,
  defaultYRadius: 15,
  defaultXRadius: 9,
  soloSpawnYOffset: 4,
  usesSonicMoves: false,
  supportsSuperForm: false,
  canFlyOrSwim: true,
  canGlideOrClimb: false,
});

const KNUCKLES_PROFILE: CharacterProfile = Object.freeze({
  id: CHARACTER_KNUCKLES,
  defaultYRadius: 19,
  defaultXRadius: 9,
  soloSpawnYOffset: 0,
  usesSonicMoves: false,
  supportsSuperForm: false,
  canFlyOrSwim: false,
  canGlideOrClimb: true,
});

const GHOST_PROFILE: CharacterProfile = Object.freeze({
  id: CHARACTER_GHOST,
  defaultYRadius: 19,
  defaultXRadius: 9,
  soloSpawnYOffset: 0,
  usesSonicMoves: true,
  supportsSuperForm: true,
  canFlyOrSwim: false,
  canGlideOrClimb: false,
});

/** Returns the frozen static capability profile for a character ID (defaults to Sonic). */
export function getCharacterProfile(characterId: number): CharacterProfile {
  switch (characterId) {
    case CHARACTER_TAILS:
      return TAILS_PROFILE;
    case CHARACTER_KNUCKLES:
      return KNUCKLES_PROFILE;
    case CHARACTER_GHOST:
      return GHOST_PROFILE;
    case CHARACTER_SONIC:
    default:
      return SONIC_PROFILE;
  }
}
