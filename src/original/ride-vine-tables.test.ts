import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  RIDE_VINE_HANG_OFFSET,
  RIDE_VINE_OFFSETS_OFFSET,
  RIDE_VINE_SLIDE_OFFSET,
  parseRideVineTables,
} from './ride-vine-tables.ts';

const HANG = [0x91, 0x91, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x92, 0x92, 0x92, 0x92, 0x92, 0x92, 0x91, 0x91];
const SLIDE = [0x78, 0x7f, 0x7e, 0x7d, 0x7c, 0x7b, 0x7a, 0x79];
const OFFSETS = [0, 24, -18, 19, -24, 0, -18, -19, 0, -24, 18, -19, 24, 0, 18, 19];

function makeRom(): Uint8Array {
  const rom = new Uint8Array(0x30000);
  rom.set(HANG, RIDE_VINE_HANG_OFFSET);
  for (let i = 0; i < 8; i++) {
    rom[RIDE_VINE_SLIDE_OFFSET + i * 2] = SLIDE[i] as number;
    rom[RIDE_VINE_SLIDE_OFFSET + i * 2 + 1] = SLIDE[i] as number;
  }
  OFFSETS.forEach((v, i) => {
    rom[RIDE_VINE_OFFSETS_OFFSET + i] = v & 0xff;
  });
  return rom;
}

test('ride vine table offsets follow aiz-ride-vine.md ($22248, +$8C, +$9C)', () => {
  assert.equal(RIDE_VINE_HANG_OFFSET, 0x22248);
  assert.equal(RIDE_VINE_SLIDE_OFFSET, 0x222d4);
  assert.equal(RIDE_VINE_OFFSETS_OFFSET, 0x222e4);
  assert.equal(RIDE_VINE_SLIDE_OFFSET - RIDE_VINE_HANG_OFFSET, 0x8c);
  assert.equal(RIDE_VINE_OFFSETS_OFFSET - RIDE_VINE_HANG_OFFSET, 0x9c);
});

test('parseRideVineTables reads the 16 hang frames and the 8 octant frames (values repeated in pairs)', () => {
  const t = parseRideVineTables(makeRom());
  assert.deepEqual([...t.hang], HANG);
  assert.deepEqual([...t.slide], SLIDE);
});

test('parseRideVineTables rejects data that does not look like the tables', () => {
  const badHang = makeRom();
  badHang[RIDE_VINE_HANG_OFFSET + 3] = 0x40;
  assert.throws(() => parseRideVineTables(badHang), /ride vine/);

  const badSlide = makeRom();
  badSlide[RIDE_VINE_SLIDE_OFFSET + 1] = 0x7f; // pair no longer repeats the same value
  assert.throws(() => parseRideVineTables(badSlide), /ride vine/);

  const badOffsets = makeRom();
  badOffsets[RIDE_VINE_OFFSETS_OFFSET + 1] = 5;
  assert.throws(() => parseRideVineTables(badOffsets), /ride vine/);

  assert.throws(() => parseRideVineTables(new Uint8Array(0x100)), /ride vine/);
});
