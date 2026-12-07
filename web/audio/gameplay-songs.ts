import {
  AIZ1_MUSIC_BANK_SIZE as BANK, AIZ1_MUSIC_ROM_OFFSET, DRIVER_DATA_Z80_BASE,
} from '../../src/audio/index.ts';
import { CUE_MUS_GOT_THROUGH_ACT, CUE_MUS_MINIBOSS } from '../../src/core/state/types.ts';
import { HCZ1_MUSIC_ID } from '../../src/original/hcz1-level.ts';
import { MUSIC_ID_INVINCIBILITY } from '../../src/core/player/invincibility-music.ts';

export interface SongData {
  readonly bytes: Uint8Array;
  readonly base: number;
}

// ID do tema do segundo ato na tabela de músicas da ROM.
export const AIZ2_MUSIC_ID = 0x02;
/** Música do chefe final de AIZ2 (docs/specs/objects/aiz2-boss.md, "Armamento da luta"). */
export const MUS_FINAL_BOSS_ID = 0x19;
/** Música do Knuckles na cutscene (docs/specs/objects/aiz2-boss.md, "Knuckles da cutscene"). */
export const MUS_KNUCKLES_ID = 0x1f;

export interface GameplaySongs {
  readonly aiz2?: SongData;
  readonly hcz1?: SongData;
  readonly boss?: SongData;
  readonly finalBoss?: SongData;
  readonly knuckles?: SongData;
  readonly results?: SongData;
  readonly drowning?: SongData;
  readonly invincibility?: SongData;
}

const DROWNING_ID = 0x31;
const word = (bytes: Uint8Array, at: number): number =>
  (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8);

function headerSize(image: Uint8Array, at: number): number {
  const fm = image[at + 2] ?? 0;
  const psg = image[at + 3] ?? 0;
  const size = 6 + 4 * fm + 6 * psg;
  const end = at - (at % BANK) + BANK;
  if (at < 0 || end > image.length || at + size > end || fm < 1 || fm > 6 || psg > 3 ||
      !image[at + 4]) return 0;
  let descriptor = at + 6;
  for (let i = 0; i < fm + psg; i++) {
    if (word(image, descriptor) < BANK) return 0;
    descriptor += i < fm ? 4 : 6;
  }
  return size;
}

function song(image: Uint8Array, at: number): SongData {
  // SMPS pointers can refer backwards in the bank. Give the sequencer the whole bank,
  // with a private header prefix so the unmodified pointer values remain valid.
  const size = headerSize(image, at);
  const start = at - (at % BANK);
  const bytes = new Uint8Array(size + BANK);
  bytes.set(image.subarray(at, at + size));
  bytes.set(image.subarray(start, start + BANK), size);
  return { bytes, base: BANK - size };
}

// z80_MusicPointers is a table of LE words in the Z80 window. A word gives
// the offset within a bank, never the bank number. Resolve each ID independently
// and reject ambiguous banks instead of playing another valid song by accident.
function uniqueSongAddress(image: Uint8Array, pointer: number, invincible: boolean): number | undefined {
  if (pointer < BANK) return undefined;
  let match: number | undefined;
  for (let at = pointer - BANK; at < image.length; at += BANK) {
    if (at === AIZ1_MUSIC_ROM_OFFSET || !headerSize(image, at)) continue;
    const voices = word(image, at);
    if (voices !== 0x17d8 && voices < BANK) continue;
    if (invincible && (image[at + 2] !== 6 || image[at + 3] !== 3 ||
        image[at + 4] !== 1 || image[at + 5] !== 0x70)) continue;
    if (match !== undefined) return undefined;
    match = at;
  }
  return match;
}

export function readGameplaySongs(image: Uint8Array, driver: Uint8Array | undefined): GameplaySongs | undefined {
  if (!driver || driver.length < 14) return undefined;
  const table = word(driver, 4) - DRIVER_DATA_Z80_BASE;
  if (table < 14 || !headerSize(image, AIZ1_MUSIC_ROM_OFFSET) ||
      image[AIZ1_MUSIC_ROM_OFFSET + 5] !== 0x1f) return undefined;
  // ID 1 is AIZ1. Its header lives at the first byte of its bank.
  const first = word(driver, table) === BANK ? table : table + 2;
  if (word(driver, first) !== BANK || first + DROWNING_ID * 2 > driver.length) return undefined;
  const aiz2 = uniqueSongAddress(image, word(driver, first + 2 * (AIZ2_MUSIC_ID - 1)), false);
  const hcz1 = uniqueSongAddress(image, word(driver, first + 2 * (HCZ1_MUSIC_ID - 1)), false);
  const inv = uniqueSongAddress(image, word(driver, first + 2 * (MUSIC_ID_INVINCIBILITY - 1)), true);
  const drown = uniqueSongAddress(image, word(driver, first + 2 * (DROWNING_ID - 1)), false);
  const boss = uniqueSongAddress(image, word(driver, first + 2 * (CUE_MUS_MINIBOSS - 1)), false);
  const results = uniqueSongAddress(image, word(driver, first + 2 * (CUE_MUS_GOT_THROUGH_ACT - 1)), false);
  const finalBoss = uniqueSongAddress(image, word(driver, first + 2 * (MUS_FINAL_BOSS_ID - 1)), false);
  const knuckles = uniqueSongAddress(image, word(driver, first + 2 * (MUS_KNUCKLES_ID - 1)), false);
  if ([aiz2, hcz1, inv, drown, boss, results, finalBoss, knuckles].every(address => address === undefined)) return undefined;
  return {
    ...(aiz2 === undefined ? {} : { aiz2: song(image, aiz2) }),
    ...(hcz1 === undefined ? {} : { hcz1: song(image, hcz1) }),
    ...(boss === undefined ? {} : { boss: song(image, boss) }),
    ...(finalBoss === undefined ? {} : { finalBoss: song(image, finalBoss) }),
    ...(knuckles === undefined ? {} : { knuckles: song(image, knuckles) }),
    ...(results === undefined ? {} : { results: song(image, results) }),
    ...(inv === undefined ? {} : { invincibility: song(image, inv) }),
    ...(drown === undefined || drown === inv ? {} : { drowning: song(image, drown) }),
  };
}
