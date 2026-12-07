// Arte do chefe de AIZ2 lida da ROM do usuário em runtime: tiles do Flame Boss e do bombardeio
// (Kosinski modular) e o banco da nave bombardeira, cujos tiles e blocos substituem os bancos
// secundários da fase (docs/specs/objects/aiz2-boss.md, "Recursos na ROM combinada";
// docs/specs/level/aiz2.md, "Recursos na ROM combinada"). Nenhum byte de arte fica no repositório.
import { decompressKosinski } from './kosinski.ts';
import { decompressKosinskiModuled } from './kosinski-moduled.ts';
import { unpackTiles } from './level.ts';
import { COMBINED_SIZE } from './rom.ts';

export const AIZ2_BOSS_ART_OFFSETS = {
  /** Arte do chefe final, Kosinski modular, de 0x365260 a 0x3671A2 (8002 bytes). */
  BOSS_ART_KOSM: 0x365260,
  /** Módulos adicionais do bombardeio (rota de Sonic e Tails), Kosinski modular. */
  BOMBER_ART_KOSM: 0x399cc4,
  /** Tiles da nave, Kosinski modular: substituem os tiles secundários. */
  SHIP_TILES_KOSM: 0x3b48c6,
  /** Blocos 16x16 da nave, Kosinski: substituem os blocos secundários. */
  SHIP_BLOCKS_KOS: 0x3b1372,
} as const;

/** Tamanho comprimido da arte do chefe na imagem (0x3671A2 - 0x365260). */
export const AIZ2_BOSS_ART_COMPRESSED_BYTES = 0x3671a2 - 0x365260;

/**
 * Início dos bancos secundários da AIZ2 (docs/specs/level/aiz2.md, "Do incêndio ao cartão do Ato 2"):
 * tiles a partir do índice 508 e blocos 2.744 bytes depois dos primários (8 bytes por bloco).
 */
export const AIZ2_SECONDARY_TILE_START = 508;
export const AIZ2_SECONDARY_BLOCK_START = 2744 / 8;

const TILE_BYTES = 32;
const TILE_PIXELS = 64;
const BLOCK_WORDS = 4;
// Teto de saída: 2048 tiles cabem na VRAM inteira; nenhum recurso real chega perto disso.
const MAX_OUTPUT_BYTES = 2048 * TILE_BYTES;

export interface Aiz2PixelArt {
  readonly tileCount: number;
  /** Um byte (0..15) por pixel, 64 bytes por tile. */
  readonly tiles: Uint8Array;
  /** Bytes comprimidos lidos da ROM. */
  readonly compressedSize: number;
}

export interface Aiz2ShipBank {
  readonly art: Aiz2PixelArt;
  /** Palavras de tile dos blocos da nave, 4 por bloco, já com o índice de tile da VRAM. */
  readonly blockWords: Uint16Array;
  readonly blockCount: number;
}

export interface Aiz2BossArt {
  readonly boss: Aiz2PixelArt;
  readonly bomber: Aiz2PixelArt;
  readonly shipBank: Aiz2ShipBank;
}

function assertCombined(rom: Uint8Array): void {
  if (rom.byteLength !== COMBINED_SIZE) throw new RangeError('AIZ2 boss art: invalid combined ROM size');
}

/** Descomprime um recurso Kosinski modular e expande os tiles 4bpp para um byte por pixel. */
export function readAiz2KosmArt(rom: Uint8Array, offset: number, maxCompressed?: number): Aiz2PixelArt {
  assertCombined(rom);
  const end = maxCompressed === undefined ? rom.byteLength : Math.min(rom.byteLength, offset + maxCompressed);
  const result = decompressKosinskiModuled(rom.subarray(offset, end), { maxOutputBytes: MAX_OUTPUT_BYTES });
  const bytes = result.output;
  if (bytes.byteLength === 0 || bytes.byteLength % TILE_BYTES !== 0) {
    throw new Error(`AIZ2 boss art at 0x${offset.toString(16)}: not a whole number of tiles`);
  }
  const tiles = unpackTiles(bytes, new Uint8Array(0));
  return { tileCount: tiles.byteLength / TILE_PIXELS, tiles, compressedSize: result.bytesConsumed };
}

export function readAiz2BossKosmArt(rom: Uint8Array): Aiz2PixelArt {
  return readAiz2KosmArt(rom, AIZ2_BOSS_ART_OFFSETS.BOSS_ART_KOSM, AIZ2_BOSS_ART_COMPRESSED_BYTES);
}

export function readAiz2BomberArt(rom: Uint8Array): Aiz2PixelArt {
  return readAiz2KosmArt(rom, AIZ2_BOSS_ART_OFFSETS.BOMBER_ART_KOSM);
}

/** Tiles e blocos da nave. Os blocos ficam em palavras de 16 bits big-endian, 4 por bloco 16x16. */
export function readAiz2ShipBank(rom: Uint8Array): Aiz2ShipBank {
  const art = readAiz2KosmArt(rom, AIZ2_BOSS_ART_OFFSETS.SHIP_TILES_KOSM);
  const packed = decompressKosinski(rom.subarray(AIZ2_BOSS_ART_OFFSETS.SHIP_BLOCKS_KOS),
    { maxOutputBytes: MAX_OUTPUT_BYTES }).output;
  if (packed.byteLength === 0 || packed.byteLength % (BLOCK_WORDS * 2) !== 0) {
    throw new Error('AIZ2 ship blocks: not a whole number of blocks');
  }
  const blockWords = new Uint16Array(packed.byteLength / 2);
  for (let i = 0; i < blockWords.length; i++) {
    blockWords[i] = ((packed[i * 2] ?? 0) << 8) | (packed[i * 2 + 1] ?? 0);
  }
  return { art, blockWords, blockCount: blockWords.length / BLOCK_WORDS };
}

export function extractAiz2BossArt(rom: Uint8Array): Aiz2BossArt {
  return { boss: readAiz2BossKosmArt(rom), bomber: readAiz2BomberArt(rom), shipBank: readAiz2ShipBank(rom) };
}

/**
 * Troca reversível do banco secundário pela nave. Os tiles da nave ficam a partir do tile 508 do
 * buffer de tiles da cena (um byte por pixel) até `restoreTiles`. Os blocos só são trocados durante
 * `withShipBlocks`, que preenche os planos e devolve os blocos da fase em seguida: as palavras de
 * bloco são só visuais (a colisão lê chunks e índices de sólido), e a fase carregada nunca fica com a
 * nave entre partidas.
 */
export class Aiz2ShipBankSwap {
  private readonly bank: Aiz2ShipBank;
  private savedTiles: Uint8Array | undefined;
  private tilesTarget: Uint8Array | undefined;

  constructor(bank: Aiz2ShipBank) {
    this.bank = bank;
  }

  get tilesApplied(): boolean {
    return this.savedTiles !== undefined;
  }

  applyTiles(vramTiles: Uint8Array): void {
    if (this.tilesApplied) return;
    const tileStart = AIZ2_SECONDARY_TILE_START * TILE_PIXELS;
    const { tiles } = this.bank.art;
    if (tileStart + tiles.byteLength > vramTiles.byteLength) {
      throw new RangeError('AIZ2 ship tiles do not fit the secondary bank');
    }
    this.savedTiles = vramTiles.slice(tileStart, tileStart + tiles.byteLength);
    this.tilesTarget = vramTiles;
    vramTiles.set(tiles, tileStart);
  }

  restoreTiles(): void {
    if (this.savedTiles === undefined) return;
    this.tilesTarget?.set(this.savedTiles, AIZ2_SECONDARY_TILE_START * TILE_PIXELS);
    this.savedTiles = undefined;
    this.tilesTarget = undefined;
  }

  /** Roda `draw` com os blocos da nave no banco secundário de `blockWords` e restaura os da fase. */
  withShipBlocks(blockWords: Uint16Array, draw: () => void): void {
    const blockStart = AIZ2_SECONDARY_BLOCK_START * BLOCK_WORDS;
    const ship = this.bank.blockWords;
    if (blockStart + ship.length > blockWords.length) {
      throw new RangeError('AIZ2 ship blocks do not fit the secondary bank');
    }
    const saved = blockWords.slice(blockStart, blockStart + ship.length);
    blockWords.set(ship, blockStart);
    try {
      draw();
    } finally {
      blockWords.set(saved, blockStart);
    }
  }
}
