import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CompressionError } from './compression.ts';
import { decompressNemesis } from './nemesis.ts';

function hex(str: string): Uint8Array {
  const clean = str.replace(/\s+/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

function repeat(val: number, count: number): Uint8Array {
  const res = new Uint8Array(count);
  res.fill(val);
  return res;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const res = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    res.set(a, off);
    off += a.length;
  }
  return res;
}

function bits(str: string): Uint8Array {
  const clean = str.replace(/[^01]/g, '');
  const byteCount = Math.ceil(clean.length / 8);
  const res = new Uint8Array(byteCount);
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === '1') {
      const byteIdx = i >> 3;
      const bitIdx = 7 - (i & 7);
      res[byteIdx] = (res[byteIdx] ?? 0) | (1 << bitIdx);
    }
  }
  return res;
}

function fromNibbles(nibbles: number[]): Uint8Array {
  const res = new Uint8Array(nibbles.length / 2);
  for (let i = 0; i < res.length; i++) {
    res[i] = ((nibbles[i * 2] ?? 0) << 4) | (nibbles[i * 2 + 1] ?? 0);
  }
  return res;
}

function rejectsCode(code: string) {
  return (error: unknown) => error instanceof CompressionError && error.code === code;
}

// Synthetic vectors N0 - N8 from docs/specs/compression/nemesis.md
const N0 = concat(hex('00 01 FF'), bits('1111111111010'.repeat(8)));
const N1 = hex('00 01 8A 71 00 FF 00');
const N2 = concat(hex('00 01 8B 08 12 FF'), repeat(0x12, 64));
const N3 = hex('00 01 8A 21 00 8B 42 02 8C 73 06 FF 2D B6 DA');
const N4 = hex('80 01 8A 71 00 FF 00');
const N5 = hex('80 02 8A 71 00 80 72 02 FF 55 55 55 54');
const N6 = concat(
  hex('00 01 FF'),
  bits('1111110000001' + '1111111100010' + '1111111110011'.repeat(7)),
);
const N7 = concat(hex('00 01 8A 21 00 FF'), bits('0'.repeat(22)));
const N8 = hex('00 01 9A 71 00 FF 00');

const expectedN4 = concat(
  repeat(0xaa, 4), repeat(0x00, 4),
  repeat(0xaa, 4), repeat(0x00, 4),
  repeat(0xaa, 4), repeat(0x00, 4),
  repeat(0xaa, 4), repeat(0x00, 4),
);

const n3Nibbles: number[] = [];
for (let i = 0; i < 6; i++) n3Nibbles.push(0xa);
for (let i = 0; i < 5; i++) n3Nibbles.push(0xb);
for (let i = 0; i < 48; i++) n3Nibbles.push(0xc);
for (let i = 0; i < 5; i++) n3Nibbles.push(0xb);
const expectedN3 = fromNibbles(n3Nibbles);

test('Nemesis positive vectors N0 - N8', () => {
  const r0 = decompressNemesis(N0);
  assert.equal(r0.bytesConsumed, 16);
  assert.equal(r0.dataBitsConsumed, 104);
  assert.deepEqual(r0.output, repeat(0xaa, 32));

  const r1 = decompressNemesis(N1);
  assert.equal(r1.bytesConsumed, 7);
  assert.equal(r1.dataBitsConsumed, 8);
  assert.deepEqual(r1.output, repeat(0xaa, 32));

  const r2 = decompressNemesis(N2);
  assert.equal(r2.bytesConsumed, 70);
  assert.equal(r2.dataBitsConsumed, 512);
  assert.deepEqual(r2.output, repeat(0xbb, 32));

  const r3 = decompressNemesis(N3);
  assert.equal(r3.bytesConsumed, 15);
  assert.equal(r3.dataBitsConsumed, 24);
  assert.deepEqual(r3.output, expectedN3);

  const r4 = decompressNemesis(N4);
  assert.equal(r4.bytesConsumed, 7);
  assert.equal(r4.dataBitsConsumed, 8);
  assert.deepEqual(r4.output, expectedN4);

  const r5 = decompressNemesis(N5);
  assert.equal(r5.bytesConsumed, 13);
  assert.equal(r5.dataBitsConsumed, 31);
  assert.deepEqual(r5.output, repeat(0xaa, 64));

  const r6 = decompressNemesis(N6);
  assert.equal(r6.bytesConsumed, 18);
  assert.equal(r6.dataBitsConsumed, 117);
  assert.deepEqual(r6.output, concat(hex('12 22 22 22'), repeat(0x33, 28)));

  const r7 = decompressNemesis(N7);
  assert.equal(r7.bytesConsumed, 9);
  assert.equal(r7.dataBitsConsumed, 22);
  assert.deepEqual(r7.output, repeat(0xaa, 32));

  const r8 = decompressNemesis(N8);
  assert.equal(r8.bytesConsumed, 7);
  assert.equal(r8.dataBitsConsumed, 8);
  assert.deepEqual(r8.output, repeat(0xaa, 32));
});

test('Nemesis negative vectors NE0 - NE15', () => {
  // NE0: empty or header only
  assert.throws(() => decompressNemesis(new Uint8Array(0)), rejectsCode('truncated-input'));
  assert.throws(() => decompressNemesis(hex('00')), rejectsCode('truncated-input'));

  // NE1: tile count zero
  assert.throws(() => decompressNemesis(hex('00 00')), rejectsCode('invalid-data'));
  assert.throws(() => decompressNemesis(hex('80 00')), rejectsCode('invalid-data'));

  // NE2: proper prefixes of N0-N8
  const positiveVectors = [N0, N1, N2, N3, N4, N5, N6, N7, N8];
  for (const vec of positiveVectors) {
    for (let len = 0; len < vec.length; len++) {
      assert.throws(
        () => decompressNemesis(vec.subarray(0, len)),
        rejectsCode('truncated-input'),
      );
    }
  }

  // NE3: table descriptor truncated code
  assert.throws(() => decompressNemesis(hex('00 01 8A 01')), rejectsCode('truncated-input'));

  // NE4: missing table terminator
  assert.throws(() => decompressNemesis(hex('00 01 8A 71 00')), rejectsCode('truncated-input'));

  // NE5: descriptor before pixel marker
  assert.throws(() => decompressNemesis(hex('00 01 71 00 FF 00')), rejectsCode('invalid-data'));

  // NE6a: code length 0
  assert.throws(() => decompressNemesis(hex('00 01 8A 70 00 FF')), rejectsCode('invalid-data'));

  // NE6b: code length 9
  assert.throws(() => decompressNemesis(hex('00 01 8A 79 00 FF')), rejectsCode('invalid-data'));

  // NE6c: code value does not fit in length
  assert.throws(() => decompressNemesis(hex('00 01 8A 71 02 FF')), rejectsCode('invalid-data'));

  // NE7a: code has existing prefix
  assert.throws(() => decompressNemesis(hex('00 01 8A 71 00 72 00 FF')), rejectsCode('invalid-data'));

  // NE7b: duplicate code
  assert.throws(() => decompressNemesis(hex('00 01 8A 71 00 71 00 FF')), rejectsCode('invalid-data'));

  // NE8a: 11111 conflicts with escape
  assert.throws(() => decompressNemesis(hex('00 01 8A 75 1F FF')), rejectsCode('invalid-data'));

  // NE8b: 11111100 conflicts with escape
  assert.throws(() => decompressNemesis(hex('00 01 8A 78 FC FF')), rejectsCode('invalid-data'));

  // NE9: invalid bit prefix
  assert.throws(() => decompressNemesis(hex('00 01 8A 71 00 FF 80')), rejectsCode('invalid-data'));

  // NE10: truncated inline escape
  assert.throws(() => decompressNemesis(hex('00 01 FF FC')), rejectsCode('truncated-input'));

  // NE11: maxOutputBytes
  assert.throws(() => decompressNemesis(N1, { maxOutputBytes: 31 }), rejectsCode('output-limit'));
  const r11 = decompressNemesis(N1, { maxOutputBytes: 32 });
  assert.equal(r11.output.length, 32);

  // NE12: tile count limit before allocation
  assert.throws(() => decompressNemesis(hex('7F FF'), { maxOutputBytes: 1048543 }), rejectsCode('output-limit'));

  // NE13: trailing suffix ignored
  const r13 = decompressNemesis(concat(N1, hex('DE AD')));
  assert.equal(r13.bytesConsumed, 7);
  assert.deepEqual(r13.output, repeat(0xaa, 32));

  // NE14: trailing unused bit ignored
  const n5Trailing = hex('80 02 8A 71 00 80 72 02 FF 55 55 55 55');
  const r5 = decompressNemesis(N5);
  const r14 = decompressNemesis(n5Trailing);
  assert.equal(r14.bytesConsumed, r5.bytesConsumed);
  assert.equal(r14.dataBitsConsumed, r5.dataBitsConsumed);
  assert.deepEqual(r14.output, r5.output);

  // NE15: stateless successive calls
  const r15_1 = decompressNemesis(N4);
  decompressNemesis(N1);
  const r15_2 = decompressNemesis(N4);
  assert.deepEqual(r15_1.output, r15_2.output);
  assert.deepEqual(r15_1.output, expectedN4);
});
