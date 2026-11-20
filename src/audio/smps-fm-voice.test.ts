import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FM_VOICE_SIZE, effectiveTotalLevels, parseFmVoice } from './smps-fm-voice.ts';

// Synthetic voice written from docs/specs/audio/smps-fm-psg-sfx-format.md (section 1); no Sega data.
function voiceBytes(tl: readonly number[], algorithm = 4, feedback = 6): Uint8Array {
  const b = new Uint8Array(FM_VOICE_SIZE);
  b[0] = (feedback << 3) | algorithm;
  for (let i = 0; i < 4; i++) {
    b[1 + i] = 0x10 * (i + 1) + (i + 1); // detune, multiple
    b[5 + i] = 0x40 + 10 + i; // rate scale 1, attack
    b[9 + i] = 0x80 + 5 + i; // AM on, D1R
    b[13 + i] = 2 + i; // D2R
    b[17 + i] = ((i + 1) << 4) | (3 + i); // SL, RR
    b[21 + i] = tl[i] ?? 0;
  }
  return b;
}

test('voice: algorithm, feedback and per-operator fields in operator order 1..4', () => {
  const v = parseFmVoice(voiceBytes([0x23, 0x80, 0x23, 0x80]), 0);
  assert.equal(v.algorithm, 4);
  assert.equal(v.feedback, 6);
  assert.equal(v.operators.length, 4);
  const op3 = v.operators[2];
  assert.deepEqual(
    [op3?.detune, op3?.multiple, op3?.rateScale, op3?.attackRate, op3?.amplitudeModulation, op3?.decay1Rate, op3?.decay2Rate, op3?.sustainLevel, op3?.releaseRate],
    [3, 3, 1, 12, true, 7, 4, 3, 5],
  );
});

test('voice: bit 7 of TL marks carriers; example algorithm 4 ring voice has operators 2 and 4 as carriers', () => {
  const v = parseFmVoice(voiceBytes([0x23, 0x80, 0x23, 0x80]), 0);
  assert.deepEqual(v.operators.map((o) => o.carrier), [false, true, false, true]);
  assert.deepEqual(v.operators.map((o) => o.totalLevel), [0x23, 0, 0x23, 0]);
});

test('voice: attenuation is added only to carriers (spec vector: TL $80,$10,$80,$20 + 5 -> 5,16,5,32)', () => {
  const v = parseFmVoice(voiceBytes([0x80, 0x10, 0x80, 0x20]), 0);
  assert.deepEqual(effectiveTotalLevels(v, 5), [5, 16, 5, 32]);
});

test('voice: carrier sum wraps in 7 bits like the original', () => {
  const v = parseFmVoice(voiceBytes([0x80 | 120, 0, 0, 0]), 0);
  assert.equal(effectiveTotalLevels(v, 10)[0], (120 + 10) & 0x7f);
});

test('voice: number N starts N*25 bytes into the table; short tables are rejected', () => {
  const table = new Uint8Array(FM_VOICE_SIZE * 2);
  table.set(voiceBytes([0, 0, 0, 0x80], 5, 7), FM_VOICE_SIZE);
  const v = parseFmVoice(table, FM_VOICE_SIZE);
  assert.deepEqual([v.algorithm, v.feedback], [5, 7]);
  assert.throws(() => parseFmVoice(table, FM_VOICE_SIZE + 1), /Truncated/);
});
