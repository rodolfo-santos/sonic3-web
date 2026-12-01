import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFmVoice } from '../../src/audio/index.ts';
import {
  SFX_SUPER_TRANSFORM_ID,
  SFX_TAILS_FLYING_ID,
  SFX_TAILS_FLY_TIRED_ID,
  findSoundDriverData,
  readCollapseSound,
  readMissileThrowSound,
  readSuperTransformSound,
  readTailsFlyTiredSound,
  readTailsFlyingSound,
  type EffectNote,
} from './collapse.ts';
import { modulationOffset, renderCollapse } from './collapse-render.ts';

function literalBlock(data: Uint8Array): number[] {
  // 14 literal bytes, then a new descriptor before the end token of a full group.
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 16) {
    const n = Math.min(16, data.length - i);
    assert.notEqual(n, 15);
    const bits = n === 16 ? 0xffff : (1 << (n + 1)) | ((1 << n) - 1);
    out.push(bits & 255, bits >>> 8, ...data.subarray(i, i + Math.min(15, n)));
    // Kosinski reloads the descriptor on consuming its sixteenth bit, before the literal.
    if (i > 0) out.splice(out.length - Math.min(15, n), 0, data[i - 1] ?? 0);
  }
  out.push(0, 0, 0);
  return out;
}

test('collapse follows driver entry $59 and decodes FM pans, track pitches, modulation and noise attenuation', () => {
  const image = new Uint8Array(0x100000);
  const block = new Uint8Array(166);
  const d = new DataView(block.buffer);
  for (const [offset, word] of [[0, 0x1310], [2, 0x17d8], [4, 0x1310], [6, 0x1320],
    [32, 0xde30], [32 + (0x59 - 0x33) * 2, 0xe000]] as const) d.setUint16(offset, word, true);
  image.set(literalBlock(block), 0x200);
  const at = 0xfe000;
  image.set([0x80, 0xe0, 1, 4], at);
  function track(slot: number, channel: number, offset: number, transpose: number, stream: number[]) {
    image.set([0x80, channel, offset, 0xe0, transpose, 0], at + 4 + slot * 6);
    image.set(stream, at + offset);
  }
  track(0, 2, 40, 16, [0xe0, 0x40, 0x8d, 2, 0xf2]);
  track(1, 4, 48, 0, [0xf0, 1, 1, 2, 3, 0x8d, 16, 0xf2]);
  track(2, 5, 60, 16, [0xe0, 0x80, 0x8d, 2, 0xf2]);
  track(3, 0xc0, 72, 12, [0xf3, 0xe7, 0x8d, 2, 0xec, 3, 0xf7, 0, 6, 74, 0xe0, 0xf2]);
  const driver = findSoundDriverData(image);
  assert.ok(driver);
  const sound = readCollapseSound(image, driver);
  assert.ok(sound);
  assert.deepEqual(sound.map((t) => t.notes[0]?.pan), [1, 0, -1, 0]);
  assert.deepEqual(sound.map((t) => t.notes[0]?.semitone), [28, 12, 28, 24]);
  assert.equal(sound[1]?.notes[0]?.ticks, 16);
  assert.deepEqual(sound[1]?.notes[0]?.modulation, { wait: 1, speed: 1, delta: 2, steps: 3 });
  assert.deepEqual(sound[3]?.notes.map((n) => n.volume), [0, 3, 6, 9, 12, 15]);
  assert.deepEqual(sound[3]?.notes.map((n) => n.start), [0, 2, 4, 6, 8, 10]);
  const fm = sound[0];
  const noise = sound[3];
  assert.ok(fm && noise);
  const [left, right] = renderCollapse([fm], 24000);
  assert.ok(right.some(sample => Math.abs(sample) > 0.01));
  assert.ok(left.every(sample => sample === 0));
  const [mono] = renderCollapse([noise], 24000);
  const energy = (from: number, to: number) =>
    mono.subarray(from, to).reduce((sum, sample) => sum + sample * sample, 0);
  assert.ok(energy(0, 800) > 2 * energy(802, 1600));
  assert.ok(energy(1602, 2400) > 0);
  assert.ok(energy(4010, mono.length) === 0);
  image[at + 3] = 1;
  assert.equal(readCollapseSound(image, driver), undefined);
});

test('FM detune and second decay from the local instrument and modulation of PSG noise reach the samples', () => {
  const patch = new Uint8Array(25);
  patch[0] = 7;
  patch.fill(1, 1, 5);
  patch.fill(31, 5, 9);
  patch.fill(31, 9, 13);
  patch.fill(0x8f, 17, 21);
  patch.fill(0x80, 21);
  const note: EffectNote = {
    start: 0, ticks: 16, semitone: 24, volume: 0, pan: 0, noise: 0xe7,
    modulation: undefined, voice: parseFmVoice(patch, 0), attack: true,
  };
  const samples = (psg: boolean) => renderCollapse([{ psg, notes: [note] }], 24000)[0];
  const original = samples(false);
  patch[1] = 0x31;
  note.voice = parseFmVoice(patch, 0);
  assert.ok(samples(false).some((v, i) => v !== original[i]), 'operator detune changes pitch');
  const detuned = samples(false);
  patch.fill(30, 13, 17);
  note.voice = parseFmVoice(patch, 0);
  assert.ok(samples(false).some((v, i) => v !== detuned[i]), 'second decay changes the envelope');
  const flatNoise = samples(true);
  note.modulation = { wait: 1, speed: 1, delta: 9, steps: 3 };
  assert.ok(samples(true).some((v, i) => v !== flatNoise[i]), 'PSG modulation changes the noise clock');
});

test('modulation waits, steps at its programmed speed and reverses after each group', () => {
  const mod = { wait: 1, speed: 1, delta: 2, steps: 3 };
  assert.deepEqual(Array.from({ length: 10 }, (_, tick) => modulationOffset(mod, tick)),
    [0, 2, 4, 6, 4, 2, 0, 2, 4, 6]);
});

test('identifies the unique four-track collapse program in its bank when the driver address is unavailable', () => {
  const image = new Uint8Array(0x100000);
  const offset = 0xfef00;
  const view = new DataView(image.buffer);
  function pointer(at: number, target: number) {
    view.setUint16(offset + at, 0xef00 + target, true);
  }
  pointer(0, 200);
  image.set([1, 4], offset + 2);
  function descriptor(slot: number, channel: number, pc: number, transpose: number) {
    const at = 4 + 6 * slot;
    image.set([0x80, channel], offset + at);
    pointer(at + 2, pc);
    image[offset + at + 4] = transpose;
  }
  descriptor(0, 2, 40, 16);
  descriptor(1, 4, 60, 0);
  descriptor(2, 5, 80, 16);
  descriptor(3, 0xc0, 110, 12);
  // Deliberately different notes, modulation and instrument parameters from the game.
  const side = (at: number, pan: number, delay: number) => {
    image.set([0xe0, pan, 0x80, delay, 0xf6], offset + at);
    pointer(at + 5, 60);
  };
  side(40, 0x40, 2);
  side(80, 0x80, 1);
  image.set([0xef, 0, 0xf0, 1, 2, 3, 4, 0x89, 16, 0xf2], offset + 60);
  image.set([0xf3, 0xe7, 0xf0, 2, 2, 3, 4, 0x93, 24, 0xe7, 0xec, 3, 0xf7, 0, 6], offset + 110);
  pointer(125, 117);
  image[offset + 127] = 0xf2;
  image[offset + 200] = (7 << 3) | 1;
  const tracks = readCollapseSound(image);
  assert.ok(tracks);
  assert.deepEqual(tracks.map(t => t.notes[0]?.start), [2, 0, 1, 0]);
  assert.deepEqual(tracks[3]?.notes.map(n => n.attack), [true, false, false, false, false, false]);
  image[offset + 200] = 7;
  assert.equal(readCollapseSound(image), undefined);
});

test('missile throw follows its own SFX directory slot and plays the track from the cartridge', () => {
  const driver = new Uint8Array(144);
  const d = new DataView(driver.buffer);
  d.setUint16(6, 0x1320, true);
  d.setUint16(32 + (0x51 - 0x33) * 2, 0xe120, true);
  const image = new Uint8Array(0x100000);
  image.set([0x60, 0xe1, 1, 1, 0x80, 4, 0x2a, 0xe1, 2, 1], 0xfe120);
  image.set([0xef, 0, 0x90, 8, 0xfb, 0xfd, 0x90, 4, 0xfb, 1, 0x90, 3, 0xf2], 0xfe12a);
  const voice = new Uint8Array(25);
  voice[0] = 7;
  voice.fill(1, 1, 5);
  voice.fill(31, 5, 9);
  voice.fill(0x80, 21);
  image.set(voice, 0xfe160);
  const tracks = readMissileThrowSound(image, driver);
  assert.ok(tracks);
  assert.equal(tracks.length, 1);
  assert.deepEqual(tracks[0]?.notes.map(n => n.semitone), [17, 14, 15]);
  assert.deepEqual(tracks[0]?.notes.map(n => n.ticks), [8, 4, 3]);
  assert.equal(tracks[0]?.notes[0]?.voice?.algorithm, 7);
  assert.ok(renderCollapse(tracks, 8000)[0].some(s => Math.abs(s) > 0.05));
  assert.equal(readMissileThrowSound(image), undefined);
});

test('Tails flight ($BA) and tired ($BB) SFX decode from the Z80 SFX directory at runtime', () => {
  const driver = new Uint8Array(400);
  const d = new DataView(driver.buffer);
  d.setUint16(6, 0x1320, true);
  d.setUint16(32 + (SFX_TAILS_FLYING_ID - 0x33) * 2, 0xe200, true);
  d.setUint16(32 + (SFX_TAILS_FLY_TIRED_ID - 0x33) * 2, 0xe240, true);

  const image = new Uint8Array(0x100000);
  // Synthetic FM4 track for $BA (3 notes x 6 ticks)
  image.set([0x80, 0xe2, 1, 1, 0x80, 4, 0x0a, 0xe2, 0x0a, 0x0b], 0xfe200);
  image.set([0xef, 0, 0x95, 6, 0x95, 6, 0x95, 6, 0xf2], 0xfe20a);
  // Synthetic FM4 track for $BB (2 notes x 8 ticks, lower transpose -6)
  image.set([0x80, 0xe2, 1, 1, 0x80, 4, 0x4a, 0xe2, 0xfa, 0x0b], 0xfe240);
  image.set([0xef, 0, 0x95, 8, 0x95, 8, 0xf2], 0xfe24a);
  // Shared synthetic FM voice (algorithm 4, feedback 7)
  const voice = new Uint8Array(25);
  voice[0] = (7 << 3) | 4;
  voice.fill(1, 1, 5);
  voice.fill(31, 5, 9);
  voice.fill(0x80, 21);
  image.set(voice, 0xfe280);

  const flying = readTailsFlyingSound(image, driver);
  assert.ok(flying && flying.length === 1);
  assert.deepEqual(flying[0]?.notes.map(n => n.ticks), [6, 6, 6]);
  assert.equal(flying[0]?.notes[0]?.voice?.algorithm, 4);
  assert.ok(renderCollapse(flying, 8000)[0].some(s => Math.abs(s) > 0.02));

  const tired = readTailsFlyTiredSound(image, driver);
  assert.ok(tired && tired.length === 1);
  assert.deepEqual(tired[0]?.notes.map(n => n.ticks), [8, 8]);
  assert.ok((tired[0]?.notes[0]?.semitone ?? 0) < (flying[0]?.notes[0]?.semitone ?? 0));
  assert.ok(renderCollapse(tired, 8000)[0].some(s => Math.abs(s) > 0.02));
  assert.equal(readTailsFlyingSound(image), undefined);
  assert.equal(readTailsFlyTiredSound(image), undefined);
});

test('SuperTransform ($9F) decodes both FM tracks from the Z80 SFX directory at runtime', () => {
  assert.equal(SFX_SUPER_TRANSFORM_ID, 0x9f);
  const driver = new Uint8Array(400);
  const d = new DataView(driver.buffer);
  d.setUint16(6, 0x1320, true);
  d.setUint16(32 + (SFX_SUPER_TRANSFORM_ID - 0x33) * 2, 0xe300, true);

  const image = new Uint8Array(0x100000);
  // Synthetic header: voice table $E380, tempo 1, two FM tracks (FM4 and FM5).
  image.set([
    0x80, 0xe3, 1, 2,
    0x80, 4, 0x20, 0xe3, 0x00, 0x08,
    0x80, 5, 0x40, 0xe3, 0xfc, 0x0a,
  ], 0xfe300);
  // Track A: voice 0, four rising notes of 11 ticks (44 ticks in total).
  image.set([0xef, 0, 0x95, 11, 0x97, 11, 0x99, 11, 0x9b, 11, 0xf2], 0xfe320);
  // Track B: pan left, voice 0, four notes of 11 ticks, transposed by -4.
  image.set([0xe0, 0x80, 0xef, 0, 0x90, 11, 0x92, 11, 0x94, 11, 0x96, 11, 0xf2], 0xfe340);
  const voice = new Uint8Array(25);
  voice[0] = (7 << 3) | 4;
  voice.fill(1, 1, 5);
  voice.fill(31, 5, 9);
  voice.fill(0x80, 21);
  image.set(voice, 0xfe380);

  const tracks = readSuperTransformSound(image, driver);
  assert.ok(tracks && tracks.length === 2);
  assert.deepEqual(tracks[0]?.notes.map(n => n.ticks), [11, 11, 11, 11]);
  assert.deepEqual(tracks[1]?.notes.map(n => n.ticks), [11, 11, 11, 11]);
  assert.equal(tracks[0]?.notes.reduce((sum, n) => sum + n.ticks, 0), 44);
  assert.deepEqual(tracks[0]?.notes.map(n => n.semitone), [20, 22, 24, 26]);
  assert.equal(tracks[1]?.notes[0]?.semitone, 0x90 - 0x81 - 4);
  assert.equal(tracks[0]?.notes[0]?.pan, 0);
  assert.equal(tracks[1]?.notes[0]?.pan, -1);
  assert.equal(tracks[0]?.notes[0]?.voice?.algorithm, 4);
  assert.ok(renderCollapse(tracks, 8000)[0].some(s => Math.abs(s) > 0.02));

  // Without the driver directory, or with a pointer outside the effects bank, nothing is invented.
  assert.equal(readSuperTransformSound(image), undefined);
  d.setUint16(32 + (SFX_SUPER_TRANSFORM_ID - 0x33) * 2, 0x1000, true);
  assert.equal(readSuperTransformSound(image, driver), undefined);
  assert.equal(readSuperTransformSound(new Uint8Array(0x1000), driver), undefined);
});
