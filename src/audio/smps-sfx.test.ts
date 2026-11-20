import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  RingSideToggle,
  SFX_DASH_ID,
  SFX_PAN_LEFT,
  SFX_PAN_RIGHT,
  SFX_RING_LEFT_ID,
  SFX_RING_RIGHT_ID,
  SFX_SPINDASH_ID,
  SpindashRev,
  parseSfxHeader,
  ringSideFor,
} from './smps-sfx.ts';

// Synthetic vectors written from docs/specs/audio/sfx-ring-spindash.md; no Sega data.

test('SFX header: two tracks (FM5 and PSG3) with signed transpose and volume', () => {
  const bytes = Uint8Array.from([
    0x10, 0x82, 0x01, 0x02,
    0x80, 0x05, 0x20, 0x80, 0xfe, 0x06,
    0x80, 0xc0, 0x40, 0x80, 0x00, 0x00,
  ]);
  const header = parseSfxHeader(bytes, 0x8000);
  assert.equal(header.voiceTablePtr, 0x8210);
  assert.equal(header.tempoDivider, 1);
  assert.equal(header.tracks.length, 2);
  assert.deepEqual(
    [header.tracks[0]?.channel, header.tracks[0]?.channelNumber, header.tracks[0]?.pc, header.tracks[0]?.transpose, header.tracks[0]?.volume],
    ['fm', 5, 0x20, -2, 6],
  );
  assert.deepEqual([header.tracks[1]?.channel, header.tracks[1]?.channelNumber, header.tracks[1]?.pc], ['psg', 3, 0x40]);
});

test('SFX header: truncated track table is rejected', () => {
  assert.throws(() => parseSfxHeader(Uint8Array.from([0, 0x80, 1, 2, 0x80, 4]), 0x8000), /Truncated/);
  assert.throws(() => parseSfxHeader(Uint8Array.from([0, 0]), 0x8000), /Invalid/);
});

test('ring: first request after driver start plays left, then right, then left', () => {
  const toggle = new RingSideToggle();
  assert.deepEqual([toggle.request(), toggle.request(), toggle.request()], [SFX_RING_LEFT_ID, SFX_RING_RIGHT_ID, SFX_RING_LEFT_ID]);
  toggle.reset();
  assert.equal(toggle.request(), SFX_RING_LEFT_ID);
});

test('ring: channel and pan per side (right FM4/$40, left FM5/$80)', () => {
  assert.deepEqual(ringSideFor(SFX_RING_RIGHT_ID), { channelNumber: 4, pan: SFX_PAN_RIGHT });
  assert.deepEqual(ringSideFor(SFX_RING_LEFT_ID), { channelNumber: 5, pan: SFX_PAN_LEFT });
});

test('spin dash: five quick charges rise +0..+4', () => {
  const rev = new SpindashRev();
  const seen: number[] = [];
  for (let i = 0; i < 5; i++) {
    seen.push(rev.request(SFX_SPINDASH_ID));
    rev.tick(10);
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
});

test('spin dash: 20 charges cap at +16', () => {
  const rev = new SpindashRev();
  const seen: number[] = [];
  for (let i = 0; i < 20; i++) {
    seen.push(rev.request(SFX_SPINDASH_ID));
    rev.tick(5);
  }
  assert.equal(seen[0], 0);
  assert.equal(seen[16], 16);
  assert.deepEqual(seen.slice(16), [16, 16, 16, 16]);
});

test('spin dash: another normal effect in between resets the pitch', () => {
  const rev = new SpindashRev();
  rev.request(SFX_SPINDASH_ID);
  rev.request(SFX_SPINDASH_ID);
  assert.equal(rev.request(SFX_DASH_ID), 0);
  assert.equal(rev.request(SFX_SPINDASH_ID), 0);
});

test('spin dash: waiting 80 ticks returns to the base pitch', () => {
  const rev = new SpindashRev();
  rev.request(SFX_SPINDASH_ID);
  rev.request(SFX_SPINDASH_ID);
  rev.tick(80);
  assert.equal(rev.request(SFX_SPINDASH_ID), 0);
});
