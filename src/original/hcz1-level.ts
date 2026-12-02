// Recursos do Ato 1 de Hydrocity lidos em runtime da ROM do usuário (docs/specs/level/hcz1.md).
// Cada posição abaixo é o campo de um ponteiro; o dado vem de seguir o ponteiro.
import { readAngelIslandTerrain, type AngelIslandLevel } from './level.ts';
import { COMBINED_SIZE } from './rom.ts';

/** Entrada da HCZ1 em LevelLoadBlock (terceira entrada, 24 bytes). */
const LOAD_BLOCK = 0x091f3c;
const LAYOUT_POINTER = 0x09d5c8;
const SOLID_POINTER = 0x098108;
const OBJECTS_POINTER = 0x1e3da0;
const RINGS_POINTER = 0x1e3e60;
const NORMAL_PALETTE_POINTER = 0x0a878c;
const WATER_PALETTE_POINTER = 0x0a88b4;
const START_PAIR = 0x1e3c20;
const WATER_LEVEL_WORD = 0x006d30;

/** ID da música da fase na tabela de músicas da ROM. */
export const HCZ1_MUSIC_ID = 0x03;

/** Paleta normal 0x0C (48 cores, a partir da cor 16) e paleta de água 0x31 (64 cores). */
export const HCZ1_NORMAL_PALETTE_COLORS = 48;
export const HCZ1_WATER_PALETTE_COLORS = 64;

export interface HydrocityAct1Level extends AngelIslandLevel {
  readonly waterPalette: Uint16Array;
  readonly initialWaterLevel: number;
}

/**
 * Tamanho do layout: cabeçalho de 8 bytes, uma palavra de ponteiro por linha e plano, e as linhas
 * de índices que esses ponteiros alcançam (ponteiros relativos ao início do layout, com bit 15 ligado).
 */
export function hcz1LayoutSize(rom: Uint8Array, at: number): number {
  const data = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  if (at < 0 || at + 8 > rom.length) throw new RangeError('Invalid HCZ1 layout header');
  const fgCols = data.getUint16(at);
  const bgCols = data.getUint16(at + 2);
  const fgRows = data.getUint16(at + 4);
  const bgRows = data.getUint16(at + 6);
  let size = 8 + 4 * Math.max(fgRows, bgRows);
  for (let row = 0; row < fgRows; row++) {
    size = Math.max(size, data.getUint16(at + 8 + row * 4) - 0x8000 + fgCols);
  }
  for (let row = 0; row < bgRows; row++) {
    size = Math.max(size, data.getUint16(at + 10 + row * 4) - 0x8000 + bgCols);
  }
  if (at + size > rom.length) throw new RangeError('HCZ1 layout runs past the ROM');
  return size;
}

export function loadHydrocityAct1(rom: Uint8Array): HydrocityAct1Level {
  if (rom.byteLength !== COMBINED_SIZE) throw new RangeError('Invalid combined ROM size');
  const data = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  function pointer(at: number): number {
    const address = data.getUint32(at) & 0xffffff;
    if (address === 0 || address >= rom.length) throw new RangeError('Invalid HCZ1 resource pointer');
    return address;
  }
  function palette(at: number, colors: number): Uint16Array {
    if (at + colors * 2 > rom.length) throw new RangeError('Invalid HCZ1 palette');
    return Uint16Array.from({ length: colors }, (_, i) => data.getUint16(at + i * 2));
  }

  const layout = pointer(LAYOUT_POINTER);
  const terrain = readAngelIslandTerrain(rom, {
    tilesPrimary: pointer(LOAD_BLOCK),
    tilesSecondary: pointer(LOAD_BLOCK + 4),
    blocksPrimary: pointer(LOAD_BLOCK + 8),
    blocksSecondary: pointer(LOAD_BLOCK + 12),
    chunks: pointer(LOAD_BLOCK + 16),
    chunksSecondary: pointer(LOAD_BLOCK + 20),
    layout: rom.subarray(layout, layout + hcz1LayoutSize(rom, layout)),
    solid: pointer(SOLID_POINTER),
    objects: rom.subarray(pointer(OBJECTS_POINTER)),
    rings: rom.subarray(pointer(RINGS_POINTER)),
    palette: pointer(NORMAL_PALETTE_POINTER),
    startPosition: { x: data.getUint16(START_PAIR), y: data.getUint16(START_PAIR + 2) },
    cameraLimits: { minX: 0, maxX: 24576, minY: 0, maxY: 4096 },
  });
  return {
    ...terrain,
    waterPalette: palette(pointer(WATER_PALETTE_POINTER), HCZ1_WATER_PALETTE_COLORS),
    initialWaterLevel: data.getUint16(WATER_LEVEL_WORD),
  };
}
