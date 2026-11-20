// AIZ ride vine data read from the user's ROM (docs/specs/objects/aiz-ride-vine.md, "Correcoes e dados exatos"):
// the hanging pose table, the spin pose table and the octant offsets. Validated against the shape the spec gives.

export const RIDE_VINE_HANG_OFFSET = 0x22248;
export const RIDE_VINE_SLIDE_OFFSET = RIDE_VINE_HANG_OFFSET + 0x8c; // $222D4
export const RIDE_VINE_OFFSETS_OFFSET = RIDE_VINE_HANG_OFFSET + 0x9c; // $222E4

export interface RideVineRomTables {
  /** 16 frames ($90..$92), indexed by (angle + 8) >> 4. */
  readonly hang: Uint8Array;
  /** 8 frames ($78..$7F), indexed by octant. */
  readonly slide: Uint8Array;
}

function fail(reason: string): never {
  throw new Error(`ride vine tables: ${reason}`);
}

export function parseRideVineTables(rom: Uint8Array): RideVineRomTables {
  if (rom.byteLength < RIDE_VINE_OFFSETS_OFFSET + 16) fail('ROM too short');

  const hang = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    const v = rom[RIDE_VINE_HANG_OFFSET + i] ?? 0;
    if (v < 0x90 || v > 0x92) fail(`hang entry ${i} is outside $90..$92`);
    hang[i] = v;
  }

  const slide = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const a = rom[RIDE_VINE_SLIDE_OFFSET + i * 2] ?? 0;
    const b = rom[RIDE_VINE_SLIDE_OFFSET + i * 2 + 1] ?? 0;
    if (a !== b || a < 0x78 || a > 0x7f) fail(`spin entry ${i} is not a repeated $78..$7F value`);
    slide[i] = a;
  }

  // The octant offsets are applied by the engine; here only the shape is checked (first pair is X = 0, Y = +24).
  if ((rom[RIDE_VINE_OFFSETS_OFFSET] ?? 1) !== 0 || (rom[RIDE_VINE_OFFSETS_OFFSET + 1] ?? 0) !== 24) {
    fail('octant offsets do not start with (0, 24)');
  }
  return { hang, slide };
}
