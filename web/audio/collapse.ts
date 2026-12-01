// SFX $59. Sources: aiz-breakable-rock.md §Som and smps-fm-psg-sfx-format.md §§1–5.
import {
  DRIVER_DATA_Z80_BASE, FM_VOICE_SIZE, SFX_BANK_IMAGE_BASE, SFX_BANK_Z80_BASE,
  SFX_FIRST_ID, parseFmVoice, parseSfxHeader, readSfxTablePointer, type FmVoice,
} from '../../src/audio/index.ts';
import { decompressKosinski } from '../../src/original/kosinski.ts';

export interface Modulation {
  wait: number;
  speed: number;
  delta: number;
  steps: number;
}

export interface EffectNote {
  start: number;
  ticks: number;
  semitone: number;
  volume: number;
  pan: number;
  modulation: Modulation | undefined;
  voice: FmVoice | undefined;
  noise: number;
  attack: boolean;
  envelope?: Uint8Array;
}

export interface EffectTrack {
  notes: EffectNote[];
  psg: boolean;
}

// Locate the compressed data header by its documented pointers and verify the ring table
// anchor. Only the data block is decompressed. Nothing from the driver is executed.
export function findSoundDriverData(image: Uint8Array): Uint8Array | undefined {
  const end = Math.min(0x200000, image.length) - 4;
  const opts = { maxOutputBytes: 0x2000 - DRIVER_DATA_Z80_BASE };
  for (let at = 0; at < end; at += 2) {
    const high = image[at + 3] ?? 0;
    // First word is a Z80 data pointer. Its two distinct bytes must start with literals.
    if (((image[at] ?? 0) & 3) !== 3 || high < 0x13 || high >= 0x20) continue;
    try {
      const block = decompressKosinski(image.subarray(at, at + 0x2000), opts).output;
      if (block.length < 14 || block[0] !== block[4] || block[1] !== block[5]) continue;
      if (readSfxTablePointer(block, SFX_FIRST_ID) === 0xde30) return block;
    } catch {
      // A candidate without a valid terminator and table is not the driver data block.
    }
  }
  return undefined;
}

function signed(b: number): number { return (b << 24) >> 24; }

function decodeEffect(bank: Uint8Array, pointer: number, driver?: Uint8Array): EffectTrack[] | undefined {
  try {
    if (pointer < SFX_BANK_Z80_BASE) return undefined;
    const offset = pointer - SFX_BANK_Z80_BASE;
    const header = parseSfxHeader(bank.subarray(offset), pointer);
    if (header.tracks.length === 0 || header.tracks.length > 8) return undefined;
    const voices = new Map<number, FmVoice>();
    return header.tracks.map((track) => {
      let pc = offset + track.pc;
      const read = (): number => {
        const b = bank[pc++];
        if (b === undefined) throw new Error('Invalid effect track pointer');
        return b;
      };
      const address = (): number => (read() | (read() << 8)) - SFX_BANK_Z80_BASE;
      const loops = new Uint8Array(4);
      const notes: EffectNote[] = [];
      const psg = track.channel === 'psg';
      let transpose = track.transpose;
      let volume = track.volume;
      let envelope: Uint8Array | undefined;
      let pan = 0;
      let noise = 0;
      let voice: FmVoice | undefined;
      let modulation: Modulation | undefined;
      let clock = 0;
      let pitch = 0x80;
      let ticks = 1;
      let tied = false;
      for (let commands = 0; commands < 2048 && clock < 180; commands++) {
        const op = read();
        switch (op) {
          case 0xe0: {
            const side = read() & 0xc0;
            pan = side === 0x40 ? 1 : side === 0x80 ? -1 : 0;
            break;
          }
          case 0xe7: tied = true; break;
          case 0xe6:
          case 0xec: volume += signed(read()); break;
          case 0xef: {
            const id = read();
            if (!voices.has(id)) {
              voices.set(id, parseFmVoice(bank, header.voiceTablePtr - SFX_BANK_Z80_BASE + id * FM_VOICE_SIZE));
            }
            voice = voices.get(id);
            break;
          }
          case 0xf0: modulation = { wait: read(), speed: read(), delta: signed(read()), steps: read() }; break;
          case 0xfb: transpose += signed(read()); break;
          case 0xf2: return { notes, psg };
          case 0xf3: noise = read(); break;
          case 0xf5: {
            const id = read();
            envelope = undefined;
            if (id === 0) break;
            if (!driver) throw new Error('Missing PSG envelope directory');
            const view = new DataView(driver.buffer, driver.byteOffset, driver.byteLength);
            const table = view.getUint16(10, true) - DRIVER_DATA_Z80_BASE;
            const start = view.getUint16(table + (id - 1) * 2, true) - DRIVER_DATA_Z80_BASE;
            if (start < 0 || start >= driver.length) throw new Error('Invalid PSG envelope');
            envelope = driver.subarray(start);
            break;
          }
          case 0xf6: pc = address(); break;
          case 0xf7: {
            const slot = read() & 3;
            const count = read();
            const destination = address();
            const left = ((loops[slot] || count) - 1) & 255;
            loops[slot] = left;
            if (left !== 0) pc = destination;
            break;
          }
          default: {
            if (op >= 0xe0) throw new Error('Unknown effect track command');
            const durationOnly = op < 0x80;
            if (durationOnly) ticks = op || 256;
            else {
              pitch = op;
              if ((bank[pc] ?? 255) < 0x80) ticks = read() || 256;
            }
            const duration = ticks * header.tempoDivider;
            if (clock + duration > 180) throw new Error('Invalid effect duration');
            if (pitch > 0x80) notes.push({
              start: clock, ticks: duration, semitone: pitch - 0x81 + transpose,
              volume, pan, voice, modulation, noise, ...(envelope && { envelope }), attack: !tied && !durationOnly,
            });
            clock += duration;
            tied = false;
          }
        }
      }
      throw new Error('Invalid effect track length');
    });
  } catch {
    return undefined;
  }
}

// The orchestration note of 2026-11-20 describes the staggered shared FM phrase
// and the six tied noise pulses. Validate decoded behavior before accepting a
// candidate, independently of its position among other effects in the bank.
function isCollapseProgram(tracks: EffectTrack[]): boolean {
  let sides = 0;
  let center = false;
  let noise = false;
  for (const { notes, psg } of tracks) {
    const n = notes[0];
    if (!n) return false;
    if (psg) {
      noise = notes.length === 6 && notes.every((note, i) => note.noise === 0xe7 &&
        note.ticks === 24 && note.start === i * 24 && note.volume === i * 3 && (i === 0 || !note.attack));
    } else if (notes.length === 1 && n.ticks === 16 && n.modulation && n.voice?.algorithm === 1 &&
               n.voice.feedback === 7) {
      if (n.pan === 1 && n.start === 2) sides |= 1;
      if (n.pan === -1 && n.start === 1) sides |= 2;
      if (n.pan === 0 && n.start === 0) center = true;
    }
  }
  return sides === 3 && center && noise;
}

export function readCollapseSound(image: Uint8Array, driver?: Uint8Array): EffectTrack[] | undefined {
  if (image.length < SFX_BANK_IMAGE_BASE + 0x8000) return undefined;
  const bank = image.subarray(SFX_BANK_IMAGE_BASE, SFX_BANK_IMAGE_BASE + 0x8000);
  if (driver) {
    try {
      const decoded = decodeEffect(bank, readSfxTablePointer(driver, 0x59));
      if (decoded?.length === 4) return decoded;
    } catch {
      // A truncated directory can still have a complete effects bank.
    }
  }
  let result: EffectTrack[] | undefined;
  for (let offset = 0xde30 - SFX_BANK_Z80_BASE; offset + 28 <= bank.length; offset += 2) {
    if (bank[offset + 2] !== 1 || bank[offset + 3] !== 4 || bank[offset + 4] !== 0x80) continue;
    const decoded = decodeEffect(bank, SFX_BANK_Z80_BASE + offset);
    if (!decoded || !isCollapseProgram(decoded)) continue;
    if (result) return undefined;
    result = decoded;
  }
  return result;
}

export const SFX_TAILS_FLYING_ID = 0xba;
export const SFX_TAILS_FLY_TIRED_ID = 0xbb;
/** sfx_SuperTransform (sonic3k.constants.asm:1629@73de97c). */
export const SFX_SUPER_TRANSFORM_ID = 0x9f;

/** Decodes any SMPS SFX id from the verified ROM's Z80 effect directory at runtime. */
export function readSfxSoundById(
  image: Uint8Array,
  driver: Uint8Array | undefined,
  sfxId: number,
): EffectTrack[] | undefined {
  if (!driver || image.length < SFX_BANK_IMAGE_BASE + 0x8000) return undefined;
  try {
    return decodeEffect(
      image.subarray(SFX_BANK_IMAGE_BASE, SFX_BANK_IMAGE_BASE + 0x8000),
      readSfxTablePointer(driver, sfxId), driver,
    );
  } catch {
    return undefined;
  }
}

// MissileThrow ($51), from the same Z80 effect directory as Collapse.
export function readMissileThrowSound(image: Uint8Array, driver?: Uint8Array): EffectTrack[] | undefined {
  return readSfxSoundById(image, driver, 0x51);
}

// Tails flight SFX ($BA) and tired flight SFX ($BB) per docs/specs/player/tails.md §5.
export function readTailsFlyingSound(image: Uint8Array, driver?: Uint8Array): EffectTrack[] | undefined {
  return readSfxSoundById(image, driver, SFX_TAILS_FLYING_ID);
}

export function readTailsFlyTiredSound(image: Uint8Array, driver?: Uint8Array): EffectTrack[] | undefined {
  return readSfxSoundById(image, driver, SFX_TAILS_FLY_TIRED_ID);
}

// sfx_SuperTransform ($9F): played once when the Super transformation starts (sonic3k.asm:28725@73de97c).
export function readSuperTransformSound(image: Uint8Array, driver?: Uint8Array): EffectTrack[] | undefined {
  return readSfxSoundById(image, driver, SFX_SUPER_TRANSFORM_ID);
}
