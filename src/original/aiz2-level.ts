// Recursos do ato e destinos dos ponteiros em docs/specs/level/aiz2.md.
import { readAngelIslandTerrain, type AngelIslandLevel } from './level.ts';
import { COMBINED_SIZE } from './rom.ts';

const LOAD_BLOCK = 0x091f24;

export interface AngelIslandAct2Level extends AngelIslandLevel {
  readonly waterPalette: Uint16Array;
  readonly bossPalette: Uint16Array;
  readonly initialWaterLevel: number;
}

export function loadAngelIslandAct2(rom: Uint8Array): AngelIslandAct2Level {
  if (rom.byteLength !== COMBINED_SIZE) throw new RangeError('Invalid combined ROM size');
  const data = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  function pointer(at: number): number {
    const address = data.getUint32(at) & 0xffffff;
    if (address === 0 || address >= rom.length) throw new RangeError('Invalid AIZ2 resource pointer');
    return address;
  }

  function palette(at: number, colors: number): Uint16Array {
    return Uint16Array.from({ length: colors }, (_, i) => data.getUint16(at + i * 2));
  }

  const layout = pointer(0x09d5c4);
  const terrain = readAngelIslandTerrain(rom, {
    tilesPrimary: pointer(LOAD_BLOCK),
    tilesSecondary: pointer(LOAD_BLOCK + 4),
    blocksPrimary: pointer(LOAD_BLOCK + 8),
    blocksSecondary: pointer(LOAD_BLOCK + 12),
    chunks: pointer(LOAD_BLOCK + 16),
    // Tamanho do layout em docs/specs/level/layout.md, entrada 1.
    layout: rom.subarray(layout, layout + 3430),
    solid: pointer(0x098104),
    objects: rom.subarray(pointer(0x1e3d9c)),
    rings: rom.subarray(pointer(0x1e3e5c)),
    palette: 0x0a8bdc,
    startPosition: { x: data.getUint16(0x1e3c1c), y: data.getUint16(0x1e3c1e) },
    cameraLimits: { minX: 0, maxX: 17984, minY: 0, maxY: 1424 },
  });
  return {
    ...terrain,
    waterPalette: palette(0x0a8d1c, 64),
    bossPalette: palette(0x0a8c3c, 48),
    initialWaterLevel: data.getUint16(0x006d2e),
  };
}
