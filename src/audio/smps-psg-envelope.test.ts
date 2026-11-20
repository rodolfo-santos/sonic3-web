import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PSG_SILENT, PsgEnvelope } from './smps-psg-envelope.ts';

// Synthetic envelopes written from docs/specs/audio/smps-fm-psg-sfx-format.md (section 3).

function run(env: PsgEnvelope, volume: number, ticks: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ticks; i++) out.push(env.step(volume));
  return out;
}

test('envelope $0D shape (0, $81): constant track volume', () => {
  assert.deepEqual(run(new PsgEnvelope(Uint8Array.from([0, 0x81])), 3, 6), [3, 3, 3, 3, 3, 3]);
});

test('envelope $0E shape (2, $83): one audible tick, then silence', () => {
  const env = new PsgEnvelope(Uint8Array.from([2, 0x83]));
  assert.deepEqual(run(env, 0, 3), [2, PSG_SILENT, PSG_SILENT]);
});

test('envelope: $80 restarts, values past 15 silence', () => {
  assert.deepEqual(run(new PsgEnvelope(Uint8Array.from([0, 1, 0x80])), 2, 5), [2, 3, 2, 3, 2]);
  assert.equal(new PsgEnvelope(Uint8Array.from([10, 0x81])).step(8), PSG_SILENT);
});

test('envelope: slow-rising shape then $81 holds the last attenuation', () => {
  const env = new PsgEnvelope(Uint8Array.from([0, 0, 1, 1, 0x81]));
  assert.deepEqual(run(env, 0, 6), [0, 0, 1, 1, 1, 1]);
});
