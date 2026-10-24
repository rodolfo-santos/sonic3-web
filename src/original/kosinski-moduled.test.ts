import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CompressionError } from './compression.ts';
import { decompressKosinskiModuled } from './kosinski-moduled.ts';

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

// Auxiliary synthetic sequences from docs/specs/compression/kosinski-moduled.md
const copy256 = hex('FF F8 FF');
const repeat7Copies: Uint8Array[] = [];
for (let i = 0; i < 7; i++) repeat7Copies.push(copy256);
const repeat8Copies: Uint8Array[] = [];
for (let i = 0; i < 8; i++) repeat8Copies.push(copy256);

const F = concat(
  hex('55 55 A5'),
  concat(...repeat7Copies),
  hex('55 55'),
  concat(...repeat8Copies),
  hex('05 00 FF F8 FE 00 00 00'),
); // 58 bytes

const P = repeat(0x7e, 6); // 6 bytes padding, F + P = 64 bytes
const L = hex('0B 00 42 43 00 00 00'); // 7 bytes, emits 42 43
const E = hex('83 00 41 42 FF 00 00 00'); // 8 bytes, emits 41 42 42 42

const M0a = hex('00 00');
const M0b = hex('00 01');
const M1 = concat(hex('00 02'), L);
const M2 = concat(hex('10 00'), F);
const M3 = concat(hex('10 02'), F, P, L);
const M4 = concat(hex('00 02'), E);
const M5 = concat(hex('00 03'), E);

const fpBlocks: Uint8Array[] = [];
for (let i = 0; i < 7; i++) fpBlocks.push(concat(F, P));
const M6 = concat(hex('A0 00'), concat(...fpBlocks), F);
const M7 = concat(hex('80 00'), concat(...fpBlocks), F);
const M8 = concat(M1, hex('DE AD'));

test('decompressKosinskiModuled passes all positive vectors M0 - M8', () => {
  const expectedA5_4096 = repeat(0xa5, 4096);
  const expectedA5_32768 = repeat(0xa5, 32768);
  const expected42_43 = hex('42 43');
  const expected41_42 = hex('41 42');

  const vectors = [
    { name: 'M0a', input: M0a, expected: new Uint8Array(0), consumed: 2 },
    { name: 'M0b', input: M0b, expected: new Uint8Array(0), consumed: 2 },
    { name: 'M1', input: M1, expected: expected42_43, consumed: 9 },
    { name: 'M2', input: M2, expected: expectedA5_4096, consumed: 60 },
    { name: 'M3', input: M3, expected: concat(expectedA5_4096, expected42_43), consumed: 73 },
    { name: 'M4', input: M4, expected: expected41_42, consumed: 10 },
    { name: 'M5', input: M5, expected: expected41_42, consumed: 10 },
    { name: 'M6', input: M6, expected: expectedA5_32768, consumed: 508 },
    { name: 'M7', input: M7, expected: expectedA5_32768, consumed: 508 },
    { name: 'M8', input: M8, expected: expected42_43, consumed: 9 },
  ];

  for (const { name, input, expected, consumed } of vectors) {
    const res = decompressKosinskiModuled(input);
    assert.deepEqual(res.output, expected, `${name} output mismatch`);
    assert.equal(res.bytesConsumed, consumed, `${name} consumed mismatch`);
  }
});

test('decompressKosinskiModuled covers negative vectors ME0 - ME8', () => {
  // ME0: empty or 1 byte
  assert.throws(() => decompressKosinskiModuled(new Uint8Array(0)), rejectsCode('truncated-input'));
  assert.throws(() => decompressKosinskiModuled(hex('00')), rejectsCode('truncated-input'));

  // ME1: each proper prefix of M1 - M7 throws truncated-input
  const positiveToSlice = [M1, M2, M3, M4, M5, M6, M7];
  for (const vec of positiveToSlice) {
    for (let i = 0; i < vec.length; i++) {
      assert.throws(
        () => decompressKosinskiModuled(vec.subarray(0, i)),
        rejectsCode('truncated-input'),
        `prefix length ${i} of vector length ${vec.length} must throw truncated-input`,
      );
    }
  }

  // ME2: module produces only 2 of 4 required bytes
  assert.throws(() => decompressKosinskiModuled(concat(hex('00 04'), L)), rejectsCode('invalid-data'));

  // ME3: first module produces only 2 of 4096 required bytes
  assert.throws(() => decompressKosinskiModuled(concat(hex('10 02'), L, repeat(0x00, 9), L)), rejectsCode('invalid-data'));

  // ME5: second module cannot reference first module history
  assert.throws(
    () => decompressKosinskiModuled(concat(hex('10 02'), F, P, hex('20 00 FF 00 00 00'))),
    rejectsCode('invalid-back-reference'),
  );

  // ME6: module exceeds internal 4096 capacity
  const me6Input = concat(
    hex('00 02 55 55 A5'),
    concat(...repeat7Copies),
    hex('55 55'),
    concat(...repeat8Copies),
    hex('15 00 FF F8 FE FF F9 00 00 00'),
  );
  assert.throws(() => decompressKosinskiModuled(me6Input), rejectsCode('output-limit'));

  // ME7: public output limit
  assert.throws(() => decompressKosinskiModuled(M1, { maxOutputBytes: 1 }), rejectsCode('output-limit'));
  const me7Pass = decompressKosinskiModuled(M1, { maxOutputBytes: 2 });
  assert.equal(me7Pass.output.length, 2);

  // ME8: stateless execution
  const me8Run1 = decompressKosinskiModuled(M0a, { maxOutputBytes: 0 });
  const me8Interleaved = decompressKosinskiModuled(M4);
  const me8Run2 = decompressKosinskiModuled(M0a, { maxOutputBytes: 0 });
  assert.equal(me8Run1.output.length, 0);
  assert.equal(me8Run2.output.length, 0);
  assert.equal(me8Interleaved.output.length, 2);
});
