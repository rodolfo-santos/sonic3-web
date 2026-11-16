import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIZ1_MUSIC_Z80_BASE,
  SMPS_FM_BASE_C0_HZ,
  SmpsSequencer,
} from './smps-aiz1.ts';

function writeU16LE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = val & 0xff;
  buf[offset + 1] = (val >> 8) & 0xff;
}

function writeS8(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = val < 0 ? (0x100 + val) & 0xff : val & 0xff;
}

function buildSyntheticSong(options: {
  tempoDiv?: number;
  tempoMod?: number;
  fmTracks: readonly { transpose: number; volume: number; bytes: readonly number[] }[];
  psgTracks?: readonly { transpose: number; volume: number; tone?: number; bytes: readonly number[] }[];
}): { bank: Uint8Array; trackOffsets: number[] } {
  const fmCount = options.fmTracks.length;
  const psgTracks = options.psgTracks ?? [];
  const psgCount = psgTracks.length;
  const headerBytes = 6 + fmCount * 4 + psgCount * 6;
  let totalBytes = headerBytes;
  for (const t of options.fmTracks) totalBytes += t.bytes.length;
  for (const t of psgTracks) totalBytes += t.bytes.length;

  const bank = new Uint8Array(Math.max(256, totalBytes));
  writeU16LE(bank, 0, 0x17d8);
  bank[2] = fmCount;
  bank[3] = psgCount;
  bank[4] = options.tempoDiv ?? 1;
  bank[5] = options.tempoMod ?? 0;

  const trackOffsets: number[] = [];
  let hdrPos = 6;
  let dataPos = headerBytes;

  for (const t of options.fmTracks) {
    trackOffsets.push(dataPos);
    writeU16LE(bank, hdrPos, AIZ1_MUSIC_Z80_BASE + dataPos);
    writeS8(bank, hdrPos + 2, t.transpose);
    writeS8(bank, hdrPos + 3, t.volume);
    hdrPos += 4;
    for (const b of t.bytes) {
      bank[dataPos++] = b & 0xff;
    }
  }

  for (const t of psgTracks) {
    trackOffsets.push(dataPos);
    writeU16LE(bank, hdrPos, AIZ1_MUSIC_Z80_BASE + dataPos);
    writeS8(bank, hdrPos + 2, t.transpose);
    writeS8(bank, hdrPos + 3, t.volume);
    bank[hdrPos + 4] = 0;
    bank[hdrPos + 5] = t.tone ?? 1;
    hdrPos += 6;
    for (const b of t.bytes) {
      bank[dataPos++] = b & 0xff;
    }
  }

  return { bank, trackOffsets };
}

test('SMPS-1: Sonic 3 TempoWait accumulator delays ticks on overflow', () => {
  const { bank } = buildSyntheticSong({
    tempoDiv: 1,
    tempoMod: 0x80,
    fmTracks: [
      { transpose: 0, volume: 0, bytes: [0x81, 0x01, 0x82, 0x01, 0xf2] },
      { transpose: 0, volume: 0, bytes: [0x8d, 0x01, 0x8f, 0x01, 0xf2] },
    ],
  });

  const seq = new SmpsSequencer(bank);
  assert.equal(seq.tempoAccumulator, 0x80);
  assert.equal(seq.tracks.length, 2);

  // Frame 1: 128 + 128 = 256 -> overflow, delayed
  seq.stepFrame();
  assert.equal(seq.lastTickDelayed, true);
  assert.equal(seq.tempoAccumulator, 0);
  assert.equal(seq.tracks[0]?.retriggered, false);

  // Frame 2: 0 + 128 = 128 < 256 -> executes first note ($81 DAC, $8D FM1)
  seq.stepFrame();
  assert.equal(seq.lastTickDelayed, false);
  assert.equal(seq.tempoAccumulator, 0x80);
  assert.equal(seq.tracks[0]?.dacSample, 0x81);
  assert.equal(seq.tracks[0]?.retriggered, true);
  assert.equal(seq.tracks[1]?.note, 0x8d);
  assert.equal(seq.tracks[1]?.retriggered, true);

  // Frame 3: 128 + 128 = 256 -> delayed again
  seq.stepFrame();
  assert.equal(seq.lastTickDelayed, true);
  assert.equal(seq.tracks[0]?.retriggered, false);

  // Frame 4: advances to second note ($82 DAC, $8F FM1)
  seq.stepFrame();
  assert.equal(seq.lastTickDelayed, false);
  assert.equal(seq.tracks[0]?.dacSample, 0x82);
  assert.equal(seq.tracks[1]?.note, 0x8f);
});

test('SMPS-2 & SMPS-3: FM and PSG frequencies align octaves and respect $E7 tie and $80 rest', () => {
  const { bank } = buildSyntheticSong({
    tempoDiv: 1,
    tempoMod: 0x00, // Never delays
    fmTracks: [
      { transpose: 0, volume: 0, bytes: [0xf2] }, // Unused DAC
      // nG3 ($AC) for 2 frames, tie ($E7) nA3 ($AE) for 2 frames, rest ($80) for 2 frames
      { transpose: 12, volume: 10, bytes: [0xac, 0x02, 0xe7, 0xae, 0x02, 0x80, 0x02, 0xf2] },
    ],
    psgTracks: [
      { transpose: -12, volume: 4, tone: 12, bytes: [0xac, 0x02, 0xf2] },
    ],
  });

  const seq = new SmpsSequencer(bank);

  // Tick 1: FM1 G4 (~392 Hz), PSG1 G4 (~392 Hz)
  seq.stepFrame();
  const fm1 = seq.tracks[1]!;
  const psg1 = seq.tracks[2]!;
  const expectedG4 = SMPS_FM_BASE_C0_HZ * Math.pow(2, 55 / 12);
  assert.equal(fm1.semitone, 55);
  assert.equal(psg1.semitone, 31);
  assert.ok(Math.abs(fm1.frequencyHz - expectedG4) < 0.01);
  assert.ok(Math.abs(psg1.frequencyHz - expectedG4) < 0.01);
  assert.equal(fm1.retriggered, true);
  assert.equal(psg1.retriggered, true);

  // Tick 2: sustained frame (duration = 2 -> no retrigger)
  seq.stepFrame();
  assert.equal(fm1.retriggered, false);

  // Tick 3: $E7 tie moves pitch to A4 ($AE + 12 = 57 semitones) without retrigger
  seq.stepFrame();
  assert.equal(fm1.semitone, 57);
  assert.equal(fm1.retriggered, false);
  assert.equal(fm1.resting, false);
  assert.equal(psg1.stopped, true);

  // Tick 4: second frame of $AE
  seq.stepFrame();
  assert.equal(fm1.resting, false);

  // Tick 5: $80 rest
  seq.stepFrame();
  assert.equal(fm1.resting, true);
  assert.equal(fm1.frequencyHz, 0);
  assert.equal(fm1.retriggered, false);
});

test('SMPS-4: $F8 call / $F9 return, $F7 counted loop, $F6 jump, and reset()', () => {
  // Layout at track offset base:
  // Track 0 (DAC): stopped immediately
  // Track 1 (FM1): calls subroutine, then jumps back to start via $F6
  // Sub starts at main + 4: $F7 slot 0, count 2 -> plays $8D (2t), loops back to subStart+4, then $F9
  const track1Bytes = new Array<number>(16).fill(0);
  const { bank, trackOffsets } = buildSyntheticSong({
    tempoDiv: 1,
    tempoMod: 0,
    fmTracks: [
      { transpose: 0, volume: 0, bytes: [0xf2] },
      { transpose: 0, volume: 0, bytes: track1Bytes },
    ],
  });

  const mainStart = trackOffsets[1]!;
  const subAddr = AIZ1_MUSIC_Z80_BASE + mainStart + 6;
  const loopTargetAddr = AIZ1_MUSIC_Z80_BASE + mainStart + 6;
  const mainAddr = AIZ1_MUSIC_Z80_BASE + mainStart;

  // Main: $F8 subAddr, $F6 mainAddr
  bank[mainStart + 0] = 0xf8;
  writeU16LE(bank, mainStart + 1, subAddr);
  bank[mainStart + 3] = 0xf6;
  writeU16LE(bank, mainStart + 4, mainAddr);

  // Sub: $8D $01, $F7 slot=0 count=2 target=subStart, $F9
  bank[mainStart + 6] = 0x8d;
  bank[mainStart + 7] = 0x01;
  bank[mainStart + 8] = 0xf7;
  bank[mainStart + 9] = 0x00;
  bank[mainStart + 10] = 0x02;
  writeU16LE(bank, mainStart + 11, loopTargetAddr);
  bank[mainStart + 13] = 0xf9;

  const seq = new SmpsSequencer(bank);

  // Tick 1: enters sub, plays $8D (iter 1)
  seq.stepFrame();
  assert.equal(seq.tracks[1]?.note, 0x8d);
  assert.equal(seq.tracks[1]?.retriggered, true);

  // Tick 2: $F7 loops once back to $8D (iter 2)
  seq.stepFrame();
  assert.equal(seq.tracks[1]?.note, 0x8d);
  assert.equal(seq.tracks[1]?.retriggered, true);

  // Tick 3: $F7 falls through to $F9 return -> $F6 jump to main -> $F8 call sub -> $8D (iter 1 of 2nd pass)
  seq.stepFrame();
  assert.equal(seq.tracks[1]?.note, 0x8d);
  assert.equal(seq.tracks[1]?.retriggered, true);
  assert.equal(seq.tracks[1]?.stopped, false);

  seq.reset();
  assert.equal(seq.frameCount, 0);
  assert.equal(seq.tracks[1]?.pc, mainStart);
  assert.equal(seq.tracks[1]?.resting, true);
});

test('SmpsSequencer rejects invalid or truncated SMPS banks', () => {
  assert.throws(() => new SmpsSequencer(new Uint8Array(4)), /Invalid SMPS header/);
  assert.throws(() => new SmpsSequencer(new Uint8Array([0, 0, 6, 3, 1, 0x1f])), /Truncated SMPS track table/);
});
