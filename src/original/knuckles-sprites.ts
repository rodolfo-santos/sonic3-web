// Endereços, formatos e limites em docs/specs/player/knuckles-sprites.md.
import { extractDplcFrame } from './dplc-sprites.ts';
import { COMBINED_SIZE } from './rom.ts';
import { parseTailsAnimScripts as parsePlayerScripts } from './tails-sprites.ts';

export const KNUCKLES_TABLES = {
  artOffset: 0x1200e0,
  mapOffset: 0x14a8d6,
  dplcOffset: 0x14bd0a,
  animations: 0x017ef4,
  animationsEnd: 0x01810e,
  glideTurn: 0x016fee,
  climbLedge: 0x016f3e,
  normalPalette: 0x0a8afc,
  waterAiz1: 0x0a8c9c,
  waterAiz2: 0x0a8d1c,
  waterColors: 0x007a4a,
} as const;

export interface KnucklesLedgeFrame {
  readonly frame: number;
  readonly dx: number;
  readonly dy: number;
  readonly timer: number;
}

function readColors(view: DataView, start: number, count: number): Uint16Array {
  return Uint16Array.from({ length: count }, (_, i) => view.getUint16(start + i * 2));
}

export function readKnucklesWaterPalette(view: DataView, act: 'aiz1' | 'aiz2', zone = 0): Uint16Array {
  if (!Number.isInteger(zone) || zone < 0 || zone >= 7) throw new RangeError('Invalid water palette group');
  const palette = readColors(view, KNUCKLES_TABLES[act === 'aiz1' ? 'waterAiz1' : 'waterAiz2'], 64);
  palette.set(readColors(view, KNUCKLES_TABLES.waterColors + zone * 6, 3), 2);
  return palette;
}

export function extractKnucklesSpriteAssets(rom: Uint8Array) {
  if (rom.byteLength !== COMBINED_SIZE) throw new RangeError('Invalid combined ROM size');
  const view = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  const t = KNUCKLES_TABLES;
  const climbLedge: KnucklesLedgeFrame[] = Array.from({ length: 4 }, (_, i) => {
    const at = t.climbLedge + i * 4;
    return { frame: view.getUint8(at), dx: view.getInt8(at + 1), dy: view.getInt8(at + 2), timer: view.getUint8(at + 3) };
  });
  return {
    frames: Array.from({ length: 251 }, (_, id) => extractDplcFrame(rom, t, id)),
    scripts: parsePlayerScripts(rom.subarray(t.animations, t.animationsEnd), 0, 37),
    glideTurn: rom.slice(t.glideTurn, t.glideTurn + 8),
    climbLedge,
    normalPalette: readColors(view, t.normalPalette, 16),
    waterPalettes: { aiz1: readKnucklesWaterPalette(view, 'aiz1'), aiz2: readKnucklesWaterPalette(view, 'aiz2') },
  };
}

export type KnucklesSpriteAssets = ReturnType<typeof extractKnucklesSpriteAssets>;
