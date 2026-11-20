// Underwater palette split (docs/specs/level/aiz1-water-palette-split.md): the original swaps CRAM
// colours by scanline (H-INT) below the water line, for every plane and sprite alike.

export const WATER_PALETTE_ROM_OFFSET = 0x0a8c9c;
export const WATER_PALETTE_COLORS = 64;
/** Counter value meaning "no split this frame". */
export const WATER_NO_SPLIT = 0xff;
const WATER_COUNTER_LIMIT = 0xdf;

/** Colour index ranges (inclusive) that come from the water palette below the line (AIZ1 transition table). */
const SWAPPED_RANGES: ReadonlyArray<readonly [number, number]> = [
  [1, 15],
  [17, 31],
  [33, 44],
  [49, 54],
];

export function isWaterSwappedColor(index: number): boolean {
  for (const [lo, hi] of SWAPPED_RANGES) {
    if (index >= lo && index <= hi) return true;
  }
  return false;
}

export function parseWaterPalette(rom: Uint8Array, offset: number = WATER_PALETTE_ROM_OFFSET): Uint16Array {
  const pal = new Uint16Array(WATER_PALETTE_COLORS);
  for (let i = 0; i < WATER_PALETTE_COLORS; i++) {
    pal[i] = ((rom[offset + i * 2] ?? 0) << 8) | (rom[offset + i * 2 + 1] ?? 0);
  }
  return pal;
}

export interface WaterSplit {
  /** First submerged scanline, or WATER_NO_SPLIT. */
  readonly line: number;
  /** The surface is at or above the top of the screen: the whole screen uses the water palette. */
  readonly fullScreen: boolean;
}

const NO_SPLIT: WaterSplit = { line: WATER_NO_SPLIT, fullScreen: false };
const FULL_SCREEN: WaterSplit = { line: WATER_NO_SPLIT, fullScreen: true };

/** Handle_Onscreen_Water_Height: counter = water level - camera Y; the swap starts at counter + 1. */
export function waterSplit(waterLevel: number, cameraY: number): WaterSplit {
  const counter = waterLevel - cameraY;
  if (counter <= 0) return FULL_SCREEN;
  if (counter >= WATER_COUNTER_LIMIT) return NO_SPLIT;
  return { line: counter + 1, fullScreen: false };
}

/** Fills `out` with the palette seen below the water line (or everywhere when `fullScreen`). */
export function mergeWaterPalette(
  normal: Uint16Array,
  water: Uint16Array,
  out: Uint16Array,
  fullScreen: boolean,
): void {
  for (let i = 0; i < WATER_PALETTE_COLORS; i++) {
    out[i] = fullScreen || isWaterSwappedColor(i) ? (water[i] ?? 0) : (normal[i] ?? 0);
  }
}
