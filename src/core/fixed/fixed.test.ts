import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  POSITION_FRACTION_BITS,
  SPEED_FRACTION_BITS,
  abs16,
  abs32,
  add16,
  add32,
  add8,
  addU16,
  addU8,
  divSigned16,
  divSigned16Overflows,
  divTrunc32,
  divUnsigned16,
  divUnsigned16Overflows,
  mul32,
  mulSigned16,
  mulUnsigned16,
  neg16,
  neg32,
  pixelToPosition,
  positionToPixel,
  shiftLeft16,
  shiftLeft32,
  shiftRightArithmetic,
  shiftRightArithmetic16,
  shiftRightLogical16,
  shiftRightLogical32,
  speedToPositionDelta,
  sub16,
  sub32,
  sub8,
  subU16,
  subU8,
  wrap16,
  wrap32,
  wrap8,
  wrapU16,
  wrapU32,
  wrapU8,
  getSine,
  getCosine,
  getSineCosine,
  getArcTan,
} from './fixed.ts';

// Reference with BigInt: reduces exact value to requested bit width in two's complement.
function referenceWrap(value: bigint, bits: number): number {
  return Number(BigInt.asIntN(bits, value));
}

function referenceWrapUnsigned(value: bigint, bits: number): number {
  return Number(BigInt.asUintN(bits, value));
}

// Deterministic generator (xorshift32) for random cases; never Math.random in tests.
function makeRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state | 0;
  };
}

test('fraction constants match 8.8 speed and 16.16 position', () => {
  assert.equal(SPEED_FRACTION_BITS, 8);
  assert.equal(POSITION_FRACTION_BITS, 16);
});

test('wrap32, wrap16, wrap8 and unsigned variants behave like fixed-width registers', () => {
  assert.equal(wrap32(0x7fffffff + 1), -0x80000000);
  assert.equal(wrap32(-0x80000000 - 1), 0x7fffffff);
  assert.equal(wrap16(0x7fff + 1), -0x8000);
  assert.equal(wrap16(-0x8000 - 1), 0x7fff);
  assert.equal(wrap8(0x80), -0x80);
  assert.equal(wrap8(-0x81), 0x7f);

  assert.equal(wrapU32(-1), 0xffffffff);
  assert.equal(wrapU16(-1), 0xffff);
  assert.equal(wrapU16(0x10005), 5);
  assert.equal(wrapU8(-1), 0xff);
  assert.equal(wrapU8(0x105), 5);

  assert.equal(add16(0x7f00, 0x0200), referenceWrap(0x7f00n + 0x0200n, 16));
  assert.equal(sub16(-0x7f00, 0x0200), referenceWrap(-0x7f00n - 0x0200n, 16));
  assert.equal(addU16(0xff00, 0x0200), referenceWrapUnsigned(0xff00n + 0x0200n, 16));
  assert.equal(subU16(0x0100, 0x0200), referenceWrapUnsigned(0x0100n - 0x0200n, 16));
  assert.equal(add8(0x70, 0x20), referenceWrap(0x70n + 0x20n, 8));
  assert.equal(sub8(-0x70, 0x20), referenceWrap(-0x70n - 0x20n, 8));
  assert.equal(addU8(0xf0, 0x20), referenceWrapUnsigned(0xf0n + 0x20n, 8));
  assert.equal(subU8(0x10, 0x20), referenceWrapUnsigned(0x10n - 0x20n, 8));
});

test('neg16, neg32, abs16 and abs32 handle two-complement boundaries', () => {
  assert.equal(neg16(0x1234), -0x1234);
  assert.equal(neg16(-0x1234), 0x1234);
  assert.equal(neg16(-0x8000), -0x8000);
  assert.equal(neg32(0x12345678), -0x12345678);
  assert.equal(neg32(-0x80000000), -0x80000000);

  assert.equal(abs16(-0x0680), 0x0680);
  assert.equal(abs16(0x0680), 0x0680);
  assert.equal(abs16(-0x8000), -0x8000);
  assert.equal(abs32(-0x00100000), 0x00100000);
  assert.equal(abs32(0x00100000), 0x00100000);
  assert.equal(abs32(-0x80000000), -0x80000000);
});

test('32-bit arithmetic matches a BigInt reference', () => {
  const next = makeRandom(0x1234567);
  for (let i = 0; i < 100_000; i += 1) {
    const a = next();
    const b = next();
    assert.equal(add32(a, b), referenceWrap(BigInt(a) + BigInt(b), 32));
    assert.equal(sub32(a, b), referenceWrap(BigInt(a) - BigInt(b), 32));
    assert.equal(mul32(a, b), referenceWrap(BigInt(a) * BigInt(b), 32));
    assert.equal(mulSigned16(a, b), referenceWrap(BigInt(wrap16(a)) * BigInt(wrap16(b)), 32));
    assert.equal(mulUnsigned16(a, b), referenceWrap(BigInt(a & 0xffff) * BigInt(b & 0xffff), 32));
    if (b !== 0) {
      assert.equal(divTrunc32(a, b), referenceWrap(BigInt(a) / BigInt(b), 32));
    }
  }
});

test('plain * loses low bits where Math.imul does not', () => {
  const a = 0x7fffffff;
  assert.notEqual((a * a) | 0, referenceWrap(BigInt(a) * BigInt(a), 32));
  assert.equal(mul32(a, a), referenceWrap(BigInt(a) * BigInt(a), 32));
});

test('arithmetic and logical shifts obey 68000 modulo-64 count and rounding', () => {
  assert.equal(shiftRightArithmetic(-1, 8), -1);
  assert.equal(divTrunc32(-1, 256), 0);
  assert.equal(shiftRightArithmetic(-0x180, 8), -2);
  assert.equal(divTrunc32(-0x180, 256), -1);
  assert.equal(shiftRightArithmetic(-5, 40), -1);
  assert.equal(shiftRightArithmetic(5, 40), 0);
  assert.equal(-5 >> 40, -5 >> 8);
  assert.equal(shiftRightArithmetic(-5, 64), -5);
  assert.equal(shiftRightArithmetic(-5, 63), -1);
  assert.equal(shiftLeft32(3, 66), 12);
  assert.equal(shiftLeft32(3, 40), 0);

  assert.equal(shiftRightArithmetic16(-0x0180, 1), -0x00c0);
  assert.equal(shiftRightArithmetic16(0xff80, 1), -0x0040);
  assert.equal(shiftRightArithmetic16(-5, 20), -1);
  assert.equal(shiftRightLogical32(-1, 16), 0x0000ffff);
  assert.equal(shiftRightLogical32(-1, 32), 0);
  assert.equal(shiftRightLogical16(0xffff, 4), 0x0fff);
  assert.equal(shiftRightLogical16(0xffff, 16), 0);
  assert.equal(shiftLeft16(0x0100, 8), -0x8000 + 0x8000);
  assert.equal(shiftLeft16(0x0080, 8), -0x8000);
  assert.equal(shiftLeft16(0x0001, 16), 0);
});

// Exact reference for DIVS.W and DIVU.W with BigInt: destination register after instruction.
function referenceDivs(dividend: number, divisor: number): { result: number; overflow: boolean } {
  const n = BigInt(dividend | 0);
  const d = BigInt(wrap16(divisor));
  const q = n / d;
  const r = n % d;
  const overflow = q < -0x8000n || q > 0x7fffn;
  const result = overflow ? dividend | 0 : referenceWrap((r << 16n) | (q & 0xffffn), 32);
  return { result, overflow };
}

function referenceDivu(dividend: number, divisor: number): { result: number; overflow: boolean } {
  const n = BigInt(dividend >>> 0);
  const d = BigInt(divisor & 0xffff);
  const q = n / d;
  const r = n % d;
  const overflow = q > 0xffffn;
  const result = overflow ? dividend | 0 : referenceWrap((r << 16n) | q, 32);
  return { result, overflow };
}

test('DIVS.W and DIVU.W match the reference, including overflow and negative remainders', () => {
  const next = makeRandom(0x5eed);
  let overflows = 0;
  let negativeRemainders = 0;
  for (let i = 0; i < 100_000; i += 1) {
    const dividend = i % 2 === 0 ? next() : next() >> 12;
    const divisor = next() | 1;
    const signed = referenceDivs(dividend, divisor);
    assert.equal(divSigned16(dividend, divisor), signed.result);
    assert.equal(divSigned16Overflows(dividend, divisor), signed.overflow);
    const unsigned = referenceDivu(dividend, divisor);
    assert.equal(divUnsigned16(dividend, divisor), unsigned.result);
    assert.equal(divUnsigned16Overflows(dividend, divisor), unsigned.overflow);
    if (signed.overflow) overflows += 1;
    if (!signed.overflow && signed.result >> 16 < 0) negativeRemainders += 1;
  }
  assert.ok(overflows > 1000, 'random cases must include overflows');
  assert.ok(negativeRemainders > 1000, 'random cases must include negative remainders');
  assert.equal(wrap16(divSigned16(-7, 2)), -3);
  assert.equal(divSigned16(-7, 2) >> 16, -1);
  assert.equal(divSigned16(0x10000, 1), 0x10000);
  assert.equal(divSigned16Overflows(0x10000, 1), true);
  assert.equal(divUnsigned16(0x20000, 1), 0x20000);
  assert.equal(divUnsigned16Overflows(0x20000, 1), true);
  assert.throws(() => divSigned16(5, 0x10000), RangeError);
  assert.throws(() => divUnsigned16(5, 0x10000), RangeError);
  assert.throws(() => divTrunc32(5, 0), RangeError);
});

test('8.8 speed aligns with a 16.16 position', () => {
  assert.equal(speedToPositionDelta(0x100), 0x10000);
  assert.equal(speedToPositionDelta(-0x80), -0x8000);
  assert.equal(speedToPositionDelta(0x18000), -0x800000);
  assert.equal(positionToPixel(0x00128000), 0x12);
  assert.equal(positionToPixel(-0x8000), -1);
  assert.equal(pixelToPosition(0x00a0), 0x00a00000);
  assert.equal(pixelToPosition(-1), -0x00010000);
});

test('typed arrays wrap on store', () => {
  const words = new Int16Array(1);
  words[0] = 0x7fff + 1;
  assert.equal(words[0], -0x8000);
  const longs = new Int32Array(1);
  longs[0] = 0x7fffffff + 1;
  assert.equal(longs[0], -0x80000000);
});

test('getSine and getCosine match Mega Drive 8.8 fixed-point lookup table and spec vectors', () => {
  // Test vectors from docs/specs/player/slope-resist.md, sonic-move.md, and jump.md:
  // SR-1: angle $10 -> sin = 98 ($0062)
  assert.equal(getSine(0x10), 98);
  // SR-2: angle $11 -> sin = 104 ($0068)
  assert.equal(getSine(0x11), 104);
  // SR-3 & MV-8: angle $20 (45 degrees) -> sin = 181 ($00B5), cos = 181 ($00B5)
  assert.equal(getSine(0x20), 181);
  assert.equal(getCosine(0x20), 181);
  // JP-3: angle $00 -> cos = 256, sin = 0
  assert.equal(getSine(0x00), 0);
  assert.equal(getCosine(0x00), 256);
  // 90 degrees ($40): sin = 256, cos = 0
  assert.equal(getSine(0x40), 256);
  assert.equal(getCosine(0x40), 0);
  // SR-4: ceiling angle $80 (180 degrees) -> sin = 0, cos = -256
  assert.equal(getSine(0x80), 0);
  assert.equal(getCosine(0x80), -256);
  // JP-1: angle $C0 (270 degrees / -90 degrees) -> cos = 0, sin = -256
  assert.equal(getSine(0xc0), -256);
  assert.equal(getCosine(0xc0), 0);
  // SR-5: angle $E0 (-45 degrees) -> sin = -181 (-$00B5), cos = 181 ($00B5)
  assert.equal(getSine(0xe0), -181);
  assert.equal(getCosine(0xe0), 181);

  // getSineCosine returns { sin, cos }
  const sc20 = getSineCosine(0x20);
  assert.equal(sc20.sin, 181);
  assert.equal(sc20.cos, 181);

  // Modulo-256 wrapping
  assert.equal(getSine(256 + 0x10), 98);
  assert.equal(getSine(-0x20), getSine(0xe0));

  // getArcTan matches cardinal and diagonal 8-bit angles
  assert.equal(getArcTan(10, 0), 0x00);
  assert.equal(getArcTan(0, 10), 0x40);
  assert.equal(getArcTan(-10, 0), 0x80);
  assert.equal(getArcTan(0, -10), 0xc0);
  assert.equal(getArcTan(10, 10), 0x20);
  assert.equal(getArcTan(0, 0), 0x00);
});
