import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CompressionError } from './compression.ts';
import { decompressKosinski } from './kosinski.ts';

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

function rejectsCode(code: string) {
  return (error: unknown) => error instanceof CompressionError && error.code === code;
}

// Synthetic vectors K0 - K8 from docs/specs/compression/kosinski.md
const K0 = hex('02 00 00 00 00');
const K1 = hex('05 00 41 00 00 00');
const K2a = hex('41 00 41 FF 00 00 00');
const K2b = hex('51 00 41 FF 00 00 00');
const K2c = hex('49 00 41 FF 00 00 00');
const K2d = hex('59 00 41 FF 00 00 00');
const K3a = hex('15 00 41 FF F9 00 00 00');
const K3b = hex('15 00 41 FF FF 00 00 00');
const K4a = hex('15 00 41 FF F8 02 00 00 00');
const K4b = hex('15 00 41 FF F8 FF 00 00 00');
const K5 = hex('16 00 00 00 01 42 00 00 00');
const K6a = concat(hex('FF 7F'), repeat(0x41, 15), hex('01 00 00 00 00'));
const K6b = concat(hex('FF BF'), repeat(0x41, 14), hex('00 00 00 00 00'));
const K6c = concat(hex('FF FF'), repeat(0x41, 15), hex('02 00 41 00 00 00'));

const block16 = concat(hex('FF FF'), repeat(0xA5, 16));
const k7Blocks: Uint8Array[] = [];
for (let i = 0; i < 15; i++) k7Blocks.push(block16);
const K7 = concat(hex('FF FF'), repeat(0xA5, 15), concat(...k7Blocks), hex('20 00 A5 00 00 00 00'));

const k8Blocks: Uint8Array[] = [];
for (let i = 0; i < 511; i++) k8Blocks.push(block16);
const K8 = concat(hex('FF FF'), repeat(0xA5, 15), concat(...k8Blocks), hex('0A 00 A5 00 01 00 00 00'));

test('decompressKosinski passes all positive vectors K0 - K8', () => {
  const vectors = [
    { name: 'K0', input: K0, expected: new Uint8Array(0), consumed: 5 },
    { name: 'K1', input: K1, expected: repeat(0x41, 1), consumed: 6 },
    { name: 'K2a', input: K2a, expected: repeat(0x41, 3), consumed: 7 },
    { name: 'K2b', input: K2b, expected: repeat(0x41, 4), consumed: 7 },
    { name: 'K2c', input: K2c, expected: repeat(0x41, 5), consumed: 7 },
    { name: 'K2d', input: K2d, expected: repeat(0x41, 6), consumed: 7 },
    { name: 'K3a', input: K3a, expected: repeat(0x41, 4), consumed: 8 },
    { name: 'K3b', input: K3b, expected: repeat(0x41, 10), consumed: 8 },
    { name: 'K4a', input: K4a, expected: repeat(0x41, 4), consumed: 9 },
    { name: 'K4b', input: K4b, expected: repeat(0x41, 257), consumed: 9 },
    { name: 'K5', input: K5, expected: repeat(0x42, 1), consumed: 9 },
    { name: 'K6a', input: K6a, expected: repeat(0x41, 15), consumed: 22 },
    { name: 'K6b', input: K6b, expected: repeat(0x41, 14), consumed: 21 },
    { name: 'K6c', input: K6c, expected: repeat(0x41, 16), consumed: 23 },
    { name: 'K7', input: K7, expected: repeat(0xA5, 258), consumed: 294 },
    { name: 'K8', input: K8, expected: repeat(0xA5, 8195), consumed: 9223 },
  ];

  for (const { name, input, expected, consumed } of vectors) {
    // Test exact input
    const res = decompressKosinski(input);
    assert.deepEqual(res.output, expected, `${name} output mismatch`);
    assert.equal(res.bytesConsumed, consumed, `${name} consumed mismatch`);

    // Test with trailing bytes ignored
    const padded = concat(input, hex('DE AD BE EF'));
    const resPadded = decompressKosinski(padded);
    assert.deepEqual(resPadded.output, expected, `${name} padded output mismatch`);
    assert.equal(resPadded.bytesConsumed, consumed, `${name} padded consumed mismatch`);
  }
});

test('decompressKosinski covers negative vectors KE0 - KE8', () => {
  // KE0: empty input or only 1 byte
  assert.throws(() => decompressKosinski(new Uint8Array(0)), rejectsCode('truncated-input'));
  assert.throws(() => decompressKosinski(hex('02')), rejectsCode('truncated-input'));

  // KE1: each proper prefix of K0 - K8 throws truncated-input
  const positive = [K0, K1, K2a, K2b, K2c, K2d, K3a, K3b, K4a, K4b, K5, K6a, K6b, K6c, K7, K8];
  for (const vec of positive) {
    for (let i = 0; i < vec.length; i++) {
      assert.throws(
        () => decompressKosinski(vec.subarray(0, i)),
        rejectsCode('truncated-input'),
        `prefix length ${i} of vector length ${vec.length} must throw truncated-input`,
      );
    }
  }

  // KE2: invalid short copy back-reference
  assert.throws(() => decompressKosinski(hex('20 00 FF 00 00 00')), rejectsCode('invalid-back-reference'));

  // KE3: invalid full copy back-reference to -8192 with no history
  assert.throws(() => decompressKosinski(hex('0A 00 00 01 00 00 00')), rejectsCode('invalid-back-reference'));

  // KE4: output limit enforcement
  assert.throws(() => decompressKosinski(K4b, { maxOutputBytes: 256 }), rejectsCode('output-limit'));
  const ke4Pass = decompressKosinski(K4b, { maxOutputBytes: 257 });
  assert.equal(ke4Pass.output.length, 257);

  // KE5: limit zero
  const ke5Empty = decompressKosinski(K0, { maxOutputBytes: 0 });
  assert.equal(ke5Empty.output.length, 0);
  assert.throws(() => decompressKosinski(K1, { maxOutputBytes: 0 }), rejectsCode('output-limit'));

  // KE6: expectedSize matched
  const ke6 = decompressKosinski(concat(K1, hex('DE AD')), { expectedSize: 1 });
  assert.equal(ke6.output.length, 1);
  assert.equal(ke6.bytesConsumed, 6);

  // KE7: expectedSize mismatched
  assert.throws(() => decompressKosinski(K1, { expectedSize: 2 }), rejectsCode('invalid-data'));

  // KE8: stateless execution
  const run1 = decompressKosinski(K5);
  const runInterleaved = decompressKosinski(K4b);
  const run2 = decompressKosinski(K5);
  assert.deepEqual(run1.output, hex('42'));
  assert.deepEqual(run2.output, hex('42'));
  assert.equal(runInterleaved.output.length, 257);
});
