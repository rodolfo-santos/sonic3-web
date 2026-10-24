// Independent verification tests for compression formats (W3; docs/specs/compression/).
// Tests Kosinski, Kosinski Moduled, and Nemesis against clean-room contracts:
// - docs/specs/compression/README.md (common reader contracts 1-7)
// - docs/specs/compression/kosinski.md
// - docs/specs/compression/kosinski-moduled.md
// - docs/specs/compression/nemesis.md
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CompressionError } from '../../src/original/compression.ts';
import { decompressKosinski } from '../../src/original/kosinski.ts';
import { decompressKosinskiModuled } from '../../src/original/kosinski-moduled.ts';
import { decompressNemesis } from '../../src/original/nemesis.ts';

function hex(str: string): Uint8Array {
  const clean = str.replace(/\s+/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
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

function expectCompressionError(fn: () => unknown, expectedCode: string): void {
  assert.throws(
    fn,
    (error: unknown) => {
      assert.ok(error instanceof CompressionError, `expected CompressionError, got ${String(error)}`);
      assert.equal(error.code, expectedCode);
      return true;
    },
    `expected error code ${expectedCode}`,
  );
}

// Synthetic vectors from docs/specs/compression/
// Kosinski: K1 (literal 'A' followed by terminator)
const VEC_K1 = hex('05 00 41 00 00 00');
// Kosinski-Moduled: M0 (empty module)
const VEC_M0 = hex('00 00');
// Kosinski-Moduled: M1 (2 bytes output from L = 0B 00 42 43 00 00 00)
const VEC_M1 = concat(hex('00 02'), hex('0B 00 42 43 00 00 00'));
// Nemesis: N1 (1-bit code '0' -> 8 nibbles of pixel A)
const VEC_N1 = hex('00 01 8A 71 00 FF 00');
// Nemesis: N4 (XOR mode of 1 tile)
const VEC_N4 = hex('80 01 8A 71 00 FF 00');

test('W3 Compression Contract: rule 1 - bounded output and rejection of negative limits', () => {
  // maxOutputBytes is respected; exceeding triggers output-limit
  expectCompressionError(() => {
    decompressKosinski(VEC_K1, { maxOutputBytes: 0 });
  }, 'output-limit');

  expectCompressionError(() => {
    decompressKosinskiModuled(VEC_M1, { maxOutputBytes: 1 });
  }, 'output-limit');

  expectCompressionError(() => {
    decompressNemesis(VEC_N1, { maxOutputBytes: 31 });
  }, 'output-limit');
});

test('W3 Compression Contract: rule 2 - bytesConsumed accurately reports logical consumption', () => {
  // Extra trailing garbage bytes must be ignored without failing or inflating bytesConsumed
  const trailingGarbage = hex('DE AD BE EF 5A A5');

  const k1WithTrailing = concat(VEC_K1, trailingGarbage);
  const resK = decompressKosinski(k1WithTrailing);
  assert.equal(resK.bytesConsumed, VEC_K1.length);
  assert.equal(resK.output.length, 1);
  assert.equal(resK.output[0], 0x41);

  const m1WithTrailing = concat(VEC_M1, trailingGarbage);
  const resM = decompressKosinskiModuled(m1WithTrailing);
  assert.equal(resM.bytesConsumed, VEC_M1.length);
  assert.equal(resM.output.length, 2);
  assert.deepEqual(resM.output, hex('42 43'));

  const n1WithTrailing = concat(VEC_N1, trailingGarbage);
  const resN = decompressNemesis(n1WithTrailing);
  assert.equal(resN.bytesConsumed, VEC_N1.length);
  assert.equal(resN.output.length, 32);
});

test('W3 Compression Contract: rule 3 - malformed streams throw exact CompressionErrorCode', () => {
  // truncated input
  expectCompressionError(() => {
    decompressKosinski(hex('05 00 41'));
  }, 'truncated-input');

  expectCompressionError(() => {
    decompressKosinskiModuled(hex('00'));
  }, 'truncated-input');

  expectCompressionError(() => {
    decompressNemesis(hex('00'));
  }, 'truncated-input');

  // invalid data (e.g. Nemesis tileCount 0)
  expectCompressionError(() => {
    decompressNemesis(hex('00 00'));
  }, 'invalid-data');

  // invalid back reference (offset before buffer start in Kosinski)
  expectCompressionError(() => {
    // K2a with offset -2 pointing before 1-byte history
    decompressKosinski(hex('41 00 41 FE 00 00 00'));
  }, 'invalid-back-reference');
});

test('W3 Compression Contract: rule 4 - expectedSize checked after natural completion', () => {
  // Matching expectedSize passes
  const res = decompressKosinski(VEC_K1, { expectedSize: 1 });
  assert.equal(res.output.length, 1);

  // Mismatched expectedSize fails after decompression
  expectCompressionError(() => {
    decompressKosinski(VEC_K1, { expectedSize: 2 });
  }, 'invalid-data');

  expectCompressionError(() => {
    decompressKosinskiModuled(VEC_M1, { expectedSize: 10 });
  }, 'invalid-data');
});

test('W3 Compression Contract: rule 5 - isolation & statelessness across repeated and interleaved calls', () => {
  // Alternating between normal Nemesis and XOR mode Nemesis
  const out1 = decompressNemesis(VEC_N1).output;
  const outXor1 = decompressNemesis(VEC_N4).output;
  const out2 = decompressNemesis(VEC_N1).output;
  const outXor2 = decompressNemesis(VEC_N4).output;

  assert.deepEqual(out1, out2, 'Nemesis normal mode output must be identical across calls');
  assert.deepEqual(outXor1, outXor2, 'Nemesis XOR mode output must be identical across calls');
  assert.notDeepEqual(out1, outXor1, 'XOR mode output must differ from plain mode');

  // Interleaved calls: Kosinski -> Nemesis -> Kosinski Moduled -> Kosinski
  const kOut1 = decompressKosinski(VEC_K1).output;
  decompressNemesis(VEC_N1);
  decompressKosinskiModuled(VEC_M1);
  const kOut2 = decompressKosinski(VEC_K1).output;
  assert.deepEqual(kOut1, kOut2, 'Kosinski state must not leak across calls or other formats');
});

test('W3 Compression Contract: rule 7 - Kosinski Moduled module limits and alignment', () => {
  // Empty KosM container (M0) yields 0 bytes consumed = 2
  const resM0 = decompressKosinskiModuled(VEC_M0);
  assert.equal(resM0.output.length, 0);
  assert.equal(resM0.bytesConsumed, 2);

  // M1 decompresses to 2 bytes and consumes 9 bytes
  const resM1 = decompressKosinskiModuled(VEC_M1);
  assert.equal(resM1.output.length, 2);
  assert.equal(resM1.bytesConsumed, 9);
});

test('W3 Compression Contract: subarray slice handling without offset assumptions', () => {
  // Verifies decompressors work when input is a Uint8Array slice with non-zero byteOffset
  const buffer = new Uint8Array(100);
  buffer.fill(0xff);
  buffer.set(VEC_K1, 20);

  const slice = buffer.subarray(20, 20 + VEC_K1.length);
  assert.equal(slice.byteOffset, 20);

  const res = decompressKosinski(slice);
  assert.equal(res.output.length, 1);
  assert.equal(res.output[0], 0x41);
  assert.equal(res.bytesConsumed, VEC_K1.length);
});
