// Sprites do chefe de AIZ2 lidos da ROM do usuário em runtime: mapeamentos, roteiros de animação,
// arte Nemesis, tabela de piscada e linha de paleta/prioridade dos descritores de objeto.
// Endereços: docs/specs/objects/aiz2-boss.md e os offsets que o Maestro conferiu na imagem combinada
// em 2026-12-06 (frente 9B). Nenhuma tabela, quadro ou cor é copiada para o repositório (ADR-0001).
import {
  extractAiz2BossArt, type Aiz2BossArt, type Aiz2PixelArt,
} from './aiz2-boss-art.ts';
import { parseAiz1MinibossMappings, type Aiz1MinibossMappingFrame } from './aiz1-miniboss-art.ts';
import { decompressNemesis } from './nemesis.ts';
import { COMBINED_SIZE } from './rom.ts';

export const AIZ2_BOSS_SPRITE_OFFSETS = {
  MAP_PROPELLER: 0x23c182,
  ANI_PROPELLER: 0x23c1aa,
  MAP_BOMB_EXPLODE: 0x23c1b2,
  ANI_BOMB_EXPLODE: 0x23c22a,
  MAP_BG_TREE: 0x23c248,
  MAP_SMALL_SHIP: 0x23c264,
  ART_NEM_BG_TREE: 0x38db46,
  MAP_END_BOSS: 0x361fd6,
  ART_NEM_ROBOTNIK_SHIP: 0x0d771e,
  MAP_ROBOTNIK_SHIP: 0x06820c,
  ART_NEM_BOSS_EXPLOSION: 0x0d73ce,
  MAP_BOSS_EXPLOSION: 0x083ffc,
  /** 14 palavras CRAM: 7 do conjunto normal seguidas de 7 do conjunto claro. */
  FLASH_COLORS: 0x069c78,
} as const;

/** Base de cada arte na VRAM do original; os descritores de objeto usam estes índices. */
export const AIZ2_BOSS_VRAM_BASES = {
  BOMBER: 0x0500,
  BG_TREE: 0x0438,
  END_BOSS: 0x0180,
  ROBOTNIK_SHIP: 0x052e,
  BOSS_EXPLOSION: 0x04d2,
} as const;

/**
 * Cores da linha trocadas pela piscada: deslocamentos 8, 14, 18, 20, 22, 26 e 28 bytes
 * (docs/specs/objects/aiz2-boss.md, "Vida, dano e piscada").
 */
export const AIZ2_BOSS_FLASH_COLOR_INDICES: readonly number[] = [8, 14, 18, 20, 22, 26, 28].map(bytes => bytes / 2);

/** Quadro do Flame Boss que liga a marca de oculto (o quadro 0 a limpa). */
export const AIZ2_BOSS_HIDDEN_FRAME = 0x2b;

/** Deslocamento da nave do Eggman em relação ao corpo do Flame Boss. */
export const AIZ2_BOSS_EGGMAN_OFFSET = { x: 0, y: -20 } as const;

// Formas conferidas: a spec fixa 5 e 6 quadros para as duas explosões e 4 quadros para a hélice.
const PROPELLER_FRAMES = 4;
const BOMB_EXPLODE_FRAMES = 12;
const FRAGMENT_SCRIPT_STEPS: readonly number[] = [5, 6];
const FLASH_COLORS = 7;
const MAX_NEMESIS_INPUT = 0x4000;
const MAX_NEMESIS_OUTPUT = 0x10000;
const MAX_SCRIPT_BYTES = 64;

export interface Aiz2SpriteBase {
  /** Linha de paleta somada à de cada peça. */
  readonly palette: number;
  /** Bit de prioridade alta da palavra de tile do descritor. */
  readonly priority: boolean;
  /** Prioridade de desenho (0x000..0x380); camada = prioridade / 128. */
  readonly order: number;
}

export interface Aiz2BossSpriteData {
  readonly art: Aiz2BossArt;
  readonly treeArt: Aiz2PixelArt;
  readonly robotnikArt: Aiz2PixelArt;
  readonly explosionArt: Aiz2PixelArt;
  readonly propellerFrames: readonly Aiz1MinibossMappingFrame[];
  /** Quadro de mapeamento por atualização, já expandido pela espera uniforme. */
  readonly propellerCycle: readonly number[];
  readonly bombExplodeFrames: readonly Aiz1MinibossMappingFrame[];
  /** Linha do tempo de cada animação de fragmento (0 e 1), um quadro por atualização. */
  readonly fragmentTimelines: readonly (readonly number[])[];
  readonly treeFrames: readonly Aiz1MinibossMappingFrame[];
  readonly smallShipFrames: readonly Aiz1MinibossMappingFrame[];
  readonly endBossFrames: readonly Aiz1MinibossMappingFrame[];
  readonly robotnikFrames: readonly Aiz1MinibossMappingFrame[];
  readonly explosionFrames: readonly Aiz1MinibossMappingFrame[];
  readonly flashNormal: Uint16Array;
  readonly flashLight: Uint16Array;
  readonly endBossBase: Aiz2SpriteBase;
  readonly robotnikBase: Aiz2SpriteBase;
  readonly explosionBase: Aiz2SpriteBase;
}

function viewOf(rom: Uint8Array): DataView {
  if (rom.byteLength !== COMBINED_SIZE) throw new RangeError('AIZ2 boss sprites: invalid combined ROM size');
  return new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
}

/** Descomprime uma arte Nemesis e expande os tiles 4bpp para um byte por pixel. */
export function readAiz2NemesisArt(rom: Uint8Array, offset: number): Aiz2PixelArt {
  viewOf(rom);
  const window = rom.subarray(offset, Math.min(rom.byteLength, offset + MAX_NEMESIS_INPUT));
  const result = decompressNemesis(window, { maxOutputBytes: MAX_NEMESIS_OUTPUT });
  const bytes = result.output;
  if (bytes.byteLength === 0 || bytes.byteLength % 32 !== 0) {
    throw new Error(`AIZ2 boss Nemesis art at 0x${offset.toString(16)}: not a whole number of tiles`);
  }
  const tiles = new Uint8Array(bytes.byteLength * 2);
  for (let i = 0; i < bytes.byteLength; i++) {
    const byte = bytes[i] ?? 0;
    tiles[i * 2] = (byte >> 4) & 15;
    tiles[i * 2 + 1] = byte & 15;
  }
  return { tileCount: tiles.byteLength / 64, tiles, compressedSize: result.bytesConsumed };
}

/** Tabela de animação: palavras de deslocamento (a primeira dá a contagem) e um roteiro por entrada. */
function scriptStart(view: DataView, table: number, index: number): number {
  const first = view.getUint16(table);
  if (first === 0 || first % 2 !== 0 || index >= first / 2) throw new Error('AIZ2 boss animation: invalid table');
  return table + view.getUint16(table + index * 2);
}

/**
 * Roteiro de espera uniforme: byte de espera, quadros e um comando (byte >= 0x80). Cada quadro fica
 * `espera + 1` atualizações, como nos roteiros do Fire Breath.
 */
export function readAiz2UniformAnimation(rom: Uint8Array, table: number, index = 0): number[] {
  const view = viewOf(rom);
  let at = scriptStart(view, table, index);
  const delay = view.getUint8(at++);
  if (delay >= 0x80) throw new Error('AIZ2 boss animation: invalid delay');
  const timeline: number[] = [];
  for (let n = 0; n < MAX_SCRIPT_BYTES; n++) {
    const frame = view.getUint8(at++);
    if (frame >= 0x80) {
      if (timeline.length === 0) break;
      return timeline;
    }
    for (let tick = 0; tick <= delay; tick++) timeline.push(frame);
  }
  throw new Error('AIZ2 boss animation: unterminated uniform script');
}

/** Roteiro de espera por passo: pares (quadro, espera) até um comando (byte >= 0x80). */
export function readAiz2MultiDelayAnimation(rom: Uint8Array, table: number, index: number): { steps: number; timeline: number[] } {
  const view = viewOf(rom);
  let at = scriptStart(view, table, index);
  const timeline: number[] = [];
  let steps = 0;
  for (let n = 0; n < MAX_SCRIPT_BYTES; n++) {
    const frame = view.getUint8(at);
    if (frame >= 0x80) {
      if (steps === 0) break;
      return { steps, timeline };
    }
    const delay = view.getUint8(at + 1);
    if (delay >= 0x80) break;
    for (let tick = 0; tick <= delay; tick++) timeline.push(frame);
    steps++;
    at += 2;
  }
  throw new Error('AIZ2 boss animation: unterminated multi-delay script');
}

/**
 * Região dos descritores do chefe de AIZ2 na metade S&K. A nave do Eggman e a explosão de chefe
 * são compartilhadas por vários chefes, então a busca fica nesta janela. [dedução: a varredura da
 * imagem local em 2026-12-06 achou ali os descritores do corpo, da nave e da explosão.]
 */
export const AIZ2_BOSS_DESCRIPTOR_WINDOW = { from: 0x068000, to: 0x06a000 } as const;

/**
 * Procura o descritor de objeto que liga um mapeamento à sua base de VRAM: o ponteiro de 32 bits do
 * mapeamento seguido da palavra de tile e da palavra de prioridade (mesmo formato lido no Fire
 * Breath, docs/specs/objects/aiz1-miniboss.md). Usa o primeiro achado na janela; sem achado, linha 0.
 */
export function findAiz2SpriteBase(
  rom: Uint8Array, mapping: number, vramBase: number, fallbackOrder: number,
  window: { readonly from: number; readonly to: number } = AIZ2_BOSS_DESCRIPTOR_WINDOW,
): Aiz2SpriteBase {
  const view = viewOf(rom);
  const end = Math.min(rom.byteLength, window.to);
  for (let at = window.from & ~1; at + 8 <= end; at += 2) {
    if (view.getUint32(at) !== mapping) continue;
    const tile = view.getUint16(at + 4);
    if ((tile & 0x07ff) !== vramBase) continue;
    const order = view.getUint16(at + 6);
    return { palette: (tile >> 13) & 3, priority: (tile & 0x8000) !== 0, order: order <= 0x380 ? order : fallbackOrder };
  }
  return { palette: 0, priority: false, order: fallbackOrder };
}

function mappings(rom: Uint8Array, at: number, frames: number | undefined, art: Aiz2PixelArt, what: string) {
  const parsed = parseAiz1MinibossMappings(rom, at);
  if (frames !== undefined && parsed.length !== frames) throw new Error(`AIZ2 ${what} mappings: expected ${frames} frames`);
  for (const frame of parsed) {
    for (const piece of frame.pieces) {
      if (piece.tileIndex + piece.widthTiles * piece.heightTiles > art.tileCount) {
        throw new Error(`AIZ2 ${what} mappings: piece outside its art`);
      }
    }
  }
  return parsed;
}

function assertFrames(timeline: readonly number[], frames: number, what: string): void {
  if (timeline.length === 0 || timeline.some(frame => frame >= frames)) throw new Error(`AIZ2 ${what} animation: frame out of range`);
}

export function readAiz2FlashColors(rom: Uint8Array): { normal: Uint16Array; light: Uint16Array } {
  const view = viewOf(rom);
  const read = (start: number) => Uint16Array.from({ length: FLASH_COLORS }, (_, i) => {
    const color = view.getUint16(AIZ2_BOSS_SPRITE_OFFSETS.FLASH_COLORS + (start + i) * 2);
    if ((color & ~0x0eee) !== 0) throw new Error('AIZ2 boss flash: invalid CRAM word');
    return color;
  });
  return { normal: read(0), light: read(FLASH_COLORS) };
}

/** Lê toda a arte, mapeamentos, roteiros, piscada e descritores do chefe de AIZ2. */
export function readAiz2BossSprites(rom: Uint8Array): Aiz2BossSpriteData {
  const o = AIZ2_BOSS_SPRITE_OFFSETS;
  const art = extractAiz2BossArt(rom);
  const treeArt = readAiz2NemesisArt(rom, o.ART_NEM_BG_TREE);
  const robotnikArt = readAiz2NemesisArt(rom, o.ART_NEM_ROBOTNIK_SHIP);
  const explosionArt = readAiz2NemesisArt(rom, o.ART_NEM_BOSS_EXPLOSION);

  const propellerFrames = mappings(rom, o.MAP_PROPELLER, PROPELLER_FRAMES, art.bomber, 'propeller');
  const propellerCycle = readAiz2UniformAnimation(rom, o.ANI_PROPELLER);
  assertFrames(propellerCycle, propellerFrames.length, 'propeller');
  const bombExplodeFrames = mappings(rom, o.MAP_BOMB_EXPLODE, BOMB_EXPLODE_FRAMES, art.bomber, 'bomb');
  const fragmentTimelines = FRAGMENT_SCRIPT_STEPS.map((steps, index) => {
    const script = readAiz2MultiDelayAnimation(rom, o.ANI_BOMB_EXPLODE, index);
    if (script.steps !== steps) throw new Error('AIZ2 bomb explosion animation: unexpected length');
    assertFrames(script.timeline, bombExplodeFrames.length, 'bomb explosion');
    return script.timeline;
  });
  const flash = readAiz2FlashColors(rom);
  return {
    art,
    treeArt,
    robotnikArt,
    explosionArt,
    propellerFrames,
    propellerCycle,
    bombExplodeFrames,
    fragmentTimelines,
    treeFrames: mappings(rom, o.MAP_BG_TREE, undefined, treeArt, 'tree'),
    smallShipFrames: mappings(rom, o.MAP_SMALL_SHIP, undefined, art.bomber, 'small ship'),
    endBossFrames: mappings(rom, o.MAP_END_BOSS, undefined, art.boss, 'end boss'),
    robotnikFrames: mappings(rom, o.MAP_ROBOTNIK_SHIP, undefined, robotnikArt, 'Robotnik ship'),
    explosionFrames: mappings(rom, o.MAP_BOSS_EXPLOSION, undefined, explosionArt, 'boss explosion'),
    flashNormal: flash.normal,
    flashLight: flash.light,
    // Prioridade 640 do corpo: docs/specs/objects/aiz2-boss.md, "Vida, dano e piscada".
    endBossBase: findAiz2SpriteBase(rom, o.MAP_END_BOSS, AIZ2_BOSS_VRAM_BASES.END_BOSS, 0x280),
    robotnikBase: findAiz2SpriteBase(rom, o.MAP_ROBOTNIK_SHIP, AIZ2_BOSS_VRAM_BASES.ROBOTNIK_SHIP, 0x280),
    explosionBase: findAiz2SpriteBase(rom, o.MAP_BOSS_EXPLOSION, AIZ2_BOSS_VRAM_BASES.BOSS_EXPLOSION, 0x080),
  };
}
