// Single 32-bit fixed-point and integer arithmetic module (ADR-0016, ADR-0019).
// Only place in src/core/ allowed to use *, / and numeric conversions.
// All values are stored in JS number as integers; every helper returns a result reduced
// to the target bit width with two's complement (or unsigned) wrap matching 68000 semantics.

export const SPEED_FRACTION_BITS = 8;
export const POSITION_FRACTION_BITS = 16;

export function wrap32(value: number): number {
  return value | 0;
}

export function wrap16(value: number): number {
  return (value << 16) >> 16;
}

export function wrap8(value: number): number {
  return (value << 24) >> 24;
}

export function wrapU32(value: number): number {
  return value >>> 0;
}

export function wrapU16(value: number): number {
  return value & 0xffff;
}

export function wrapU8(value: number): number {
  return value & 0xff;
}

export function add32(a: number, b: number): number {
  return (a + b) | 0;
}

export function sub32(a: number, b: number): number {
  return (a - b) | 0;
}

export function add16(a: number, b: number): number {
  return wrap16(a + b);
}

export function sub16(a: number, b: number): number {
  return wrap16(a - b);
}

export function addU16(a: number, b: number): number {
  return (a + b) & 0xffff;
}

export function subU16(a: number, b: number): number {
  return (a - b) & 0xffff;
}

export function add8(a: number, b: number): number {
  return wrap8(a + b);
}

export function sub8(a: number, b: number): number {
  return wrap8(a - b);
}

export function addU8(a: number, b: number): number {
  return (a + b) & 0xff;
}

export function subU8(a: number, b: number): number {
  return (a - b) & 0xff;
}

export function neg16(value: number): number {
  return wrap16(-wrap16(value));
}

export function neg32(value: number): number {
  return -value | 0;
}

export function abs16(value: number): number {
  const w = wrap16(value);
  return w < 0 ? wrap16(-w) : w;
}

export function abs32(value: number): number {
  const l = value | 0;
  return l < 0 ? -l | 0 : l;
}

// 32-bit multiplication returning the low 32 bits of the exact product.
export function mul32(a: number, b: number): number {
  return Math.imul(a, b);
}

// MULS.W: signed 16-bit low words multiplied to an exact 32-bit signed product.
export function mulSigned16(a: number, b: number): number {
  return Math.imul(wrap16(a), wrap16(b));
}

// MULU.W: unsigned 16-bit low words multiplied to a 32-bit bit pattern.
export function mulUnsigned16(a: number, b: number): number {
  return Math.imul(a & 0xffff, b & 0xffff);
}

// ASR.L: arithmetic right shift rounding toward minus infinity, with 68000 modulo-64 shift count.
export function shiftRightArithmetic(value: number, count: number): number {
  const effective = count & 63;
  if (effective >= 32) {
    return (value | 0) < 0 ? -1 : 0;
  }
  return value >> effective;
}

// ASR.W: arithmetic right shift of a signed 16-bit word, with 68000 modulo-64 shift count.
export function shiftRightArithmetic16(value: number, count: number): number {
  return shiftRightArithmetic(wrap16(value), count);
}

// LSR.L: logical right shift of a 32-bit value, with 68000 modulo-64 shift count.
export function shiftRightLogical32(value: number, count: number): number {
  const effective = count & 63;
  return effective >= 32 ? 0 : (value >>> effective) | 0;
}

// LSR.W: logical right shift of an unsigned 16-bit word, with 68000 modulo-64 shift count.
export function shiftRightLogical16(value: number, count: number): number {
  const effective = count & 63;
  return effective >= 16 ? 0 : (value & 0xffff) >>> effective;
}

// ASL.L / LSL.L: 32-bit left shift, with 68000 modulo-64 shift count.
export function shiftLeft32(value: number, count: number): number {
  const effective = count & 63;
  return effective >= 32 ? 0 : value << effective;
}

// ASL.W / LSL.W: 16-bit left shift returning signed 16-bit word, with 68000 modulo-64 shift count.
export function shiftLeft16(value: number, count: number): number {
  const effective = count & 63;
  return effective >= 16 ? 0 : wrap16((value & 0xffff) << effective);
}

// Truncated division toward zero for 32-bit integers.
export function divTrunc32(dividend: number, divisor: number): number {
  const d = divisor | 0;
  if (d === 0) {
    throw new RangeError('division by zero');
  }
  return Math.trunc((dividend | 0) / d) | 0;
}

// DIVS.W: 32-bit signed dividend by 16-bit signed divisor.
// Returns the 32-bit destination register: remainder in high word, quotient in low word;
// if the quotient overflows 16-bit signed range, destination is returned unchanged.
export function divSigned16(dividend: number, divisor: number): number {
  const d = wrap16(divisor);
  if (d === 0) {
    throw new RangeError('division by zero (68000 trap)');
  }
  const quotient = Math.trunc((dividend | 0) / d);
  if (quotient < -0x8000 || quotient > 0x7fff) {
    return dividend | 0;
  }
  const remainder = (dividend | 0) - Math.imul(quotient, d);
  return ((remainder << 16) | (quotient & 0xffff)) | 0;
}

export function divSigned16Overflows(dividend: number, divisor: number): boolean {
  const d = wrap16(divisor);
  const quotient = Math.trunc((dividend | 0) / d);
  return quotient < -0x8000 || quotient > 0x7fff;
}

// DIVU.W: 32-bit unsigned dividend by 16-bit unsigned divisor.
// Returns the 32-bit destination register: remainder in high word, quotient in low word;
// if the quotient overflows 16-bit unsigned range, destination is returned unchanged.
export function divUnsigned16(dividend: number, divisor: number): number {
  const d = divisor & 0xffff;
  if (d === 0) {
    throw new RangeError('division by zero (68000 trap)');
  }
  const n = dividend >>> 0;
  const quotient = Math.trunc(n / d);
  if (quotient > 0xffff) {
    return dividend | 0;
  }
  const remainder = n - quotient * d;
  return ((remainder << 16) | quotient) | 0;
}

export function divUnsigned16Overflows(dividend: number, divisor: number): boolean {
  return Math.trunc((dividend >>> 0) / (divisor & 0xffff)) > 0xffff;
}

// Aligns 8.8 signed speed word to add into a 16.16 position longword.
export function speedToPositionDelta(speed: number): number {
  return shiftLeft32(wrap16(speed), POSITION_FRACTION_BITS - SPEED_FRACTION_BITS);
}

// Extracts signed pixel coordinate (high word) from a 16.16 position longword.
export function positionToPixel(position: number): number {
  return shiftRightArithmetic(position, POSITION_FRACTION_BITS);
}

// Converts a 16-bit pixel coordinate to a 16.16 position longword with zero subpixels.
export function pixelToPosition(pixel: number): number {
  return shiftLeft32(wrap16(pixel), POSITION_FRACTION_BITS);
}

// Trigonometric table in 8.8 fixed-point (256 steps per full circle, range [-256, +256]).
// Generated analytically: round(256 * sin(i * 2π / 256)), matching MD 8.8 fixed-point sin/cos.
const SINE_TABLE = new Int16Array(
  Array.from({ length: 256 }, (_, i) => Math.round(256 * Math.sin((i / 256) * 2 * Math.PI))),
);

export function getSine(angle: number): number {
  return SINE_TABLE[angle & 0xff] ?? 0;
}

export function getCosine(angle: number): number {
  return SINE_TABLE[(angle + 0x40) & 0xff] ?? 0;
}

export interface SineCosine {
  readonly sin: number;
  readonly cos: number;
}

export function getSineCosine(angle: number): SineCosine {
  const norm = angle & 0xff;
  return {
    sin: SINE_TABLE[norm] ?? 0,
    cos: SINE_TABLE[(norm + 0x40) & 0xff] ?? 0,
  };
}

// Returns 8-bit circle angle (0..255) corresponding to atan2(dy, dx), matching CalcAngle/GetArcTan.
export function getArcTan(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) {
    return 0;
  }
  const rad = Math.atan2(dy, dx);
  return Math.round((rad * 256) / (2 * Math.PI)) & 0xff;
}
