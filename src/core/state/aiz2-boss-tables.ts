// Tabelas do chefe de Angel Island Ato 2 que ficam na ROM do usuário
// (docs/specs/objects/aiz2-boss.md, "Tabelas que ficam na ROM"). Nada aqui copia valores da Sega:
// o carregador entrega os bytes lidos em runtime e as funções abaixo só decodificam o formato
// descrito na especificação (palavras big-endian, terminador $FFFF). Os valores-padrão são neutros
// (zero) ou deduções marcadas, e servem para o núcleo rodar sem ROM nos testes sintéticos.
// As tabelas são dados constantes por ROM: ficam fora do snapshot, como o layout da fase.
import { add16, add32, shiftLeft16 } from '../fixed/index.ts';

export const AIZ2_SWAY_TABLE_SIZE = 16;
export const AIZ2_BOMB_SCRIPT_MAX = 32;
export const AIZ2_FRAGMENT_COUNT = 8;
export const AIZ2_TREE_SCRIPT_MAX = 32;
export const AIZ2_FRAGMENT_ANIMS = 2;
export const AIZ2_FRAGMENT_ANIM_MAX_STEPS = 8;
export const AIZ2_DEBRIS_COUNT = 6;
export const AIZ2_BLINK_STEPS = 13;
export const AIZ2_ENTRY_ANIM_STEPS = 5;
export const AIZ2_SHAKE_TABLE_SIZE = 32;

const SCRIPT_TERMINATOR = 0xffff;
const BOMB_RECORD_SIZE = 4;
const TREE_RECORD_SIZE = 4;
const FRAGMENT_TABLE_BYTES = 64; // 8 registros de 8 bytes
const FRAGMENT_ANIM_TABLE_SIZE = 16; // 2 animações x 8 passos

/** Quadro de mapeamento que liga a marca de oculto na animação de piscar (spec, "Aparecer"). */
export const AIZ2_BLINK_HIDDEN_FRAME = 0x2b;

export interface Aiz2BossTables {
  /** Deslocamento de balanço da nave, 16 bytes sem sinal (ROM). */
  readonly sway: Uint8Array;
  /** Roteiro de bombas: espera e X na segunda câmera por registro (ROM). */
  bombCount: number;
  readonly bombWait: Uint16Array;
  readonly bombX: Int16Array;
  /** Fragmentos de explosão: X e Y relativos, animação e atraso (ROM). */
  readonly fragmentDx: Int16Array;
  readonly fragmentDy: Int16Array;
  readonly fragmentAnim: Uint8Array;
  readonly fragmentDelay: Uint16Array;
  /** Roteiro das árvores de fundo: limiar de rolagem e prioridade de desenho (ROM). */
  treeCount: number;
  readonly treeThreshold: Uint16Array;
  readonly treePriority: Uint16Array;
  /** Scripts de animação dos fragmentos: quadro e atraso por passo (arquivo de animação na ROM). */
  readonly fragmentAnimLength: Uint8Array;
  readonly fragmentAnimFrame: Uint8Array;
  readonly fragmentAnimDelay: Uint8Array;
  /** Detritos da derrota: quadro e velocidade indexados pelo subtipo (dados do código). */
  readonly debrisFrame: Uint8Array;
  readonly debrisXVel: Int16Array;
  readonly debrisYVel: Int16Array;
  /** Animações do corpo: piscar de 13 passos e entrada de 5 passos (dados do código). */
  readonly blinkFrame: Uint8Array;
  readonly entryAnimFrame: Uint8Array;
  readonly entryAnimDelay: Uint8Array;
  /** Deslocamento vertical do tremor, indexado pelo contador (dados do código). */
  readonly shakeOffset: Int8Array;
  /** Meias caixas de toque (tabela de tamanhos do jogo, por índice de colisão). */
  bodyHalfWidth: number;
  bodyHalfHeight: number;
  nozzleHalfWidth: number;
  nozzleHalfHeight: number;
  fireballHalfWidth: number;
  fireballHalfHeight: number;
  fragmentHalfWidth: number;
  fragmentHalfHeight: number;
}

// [dedução] Valores de partida sem ROM. A especificação descreve a forma (5 quadros a partir do
// primeiro na animação 0, 6 na animação 1, atraso irregular), mas não os atrasos nem o padrão do
// piscar; o carregador sobrescreve quando a pendência da especificação for resolvida.
const DEFAULT_FRAGMENT_ANIM_LENGTH = [5, 6] as const;
const DEFAULT_ANIM_DELAY = 3;
// Índice de tamanho $0B = 8 x 8 px (docs/specs/objects/aiz1-badniks-damage.md:153).
const FRAGMENT_TOUCH_HALF = 8;
// [dedução] "$16 (tipo chefe, tamanho 6)" na spec; o índice 6 da tabela de tamanhos vale 16 x 16
// (docs/specs/player/shields-powerups.md:66). Os índices de $97 e $9A não estão especificados.
const BODY_TOUCH_HALF = 16;
const NOZZLE_TOUCH_HALF = 8;
const FIREBALL_TOUCH_HALF = 12;

export function createAiz2BossTables(): Aiz2BossTables {
  const tables: Aiz2BossTables = {
    sway: new Uint8Array(AIZ2_SWAY_TABLE_SIZE),
    bombCount: 0,
    bombWait: new Uint16Array(AIZ2_BOMB_SCRIPT_MAX),
    bombX: new Int16Array(AIZ2_BOMB_SCRIPT_MAX),
    fragmentDx: new Int16Array(AIZ2_FRAGMENT_COUNT),
    fragmentDy: new Int16Array(AIZ2_FRAGMENT_COUNT),
    fragmentAnim: new Uint8Array(AIZ2_FRAGMENT_COUNT),
    fragmentDelay: new Uint16Array(AIZ2_FRAGMENT_COUNT),
    treeCount: 0,
    treeThreshold: new Uint16Array(AIZ2_TREE_SCRIPT_MAX),
    treePriority: new Uint16Array(AIZ2_TREE_SCRIPT_MAX),
    fragmentAnimLength: new Uint8Array(AIZ2_FRAGMENT_ANIMS),
    fragmentAnimFrame: new Uint8Array(FRAGMENT_ANIM_TABLE_SIZE),
    fragmentAnimDelay: new Uint8Array(FRAGMENT_ANIM_TABLE_SIZE),
    debrisFrame: new Uint8Array(AIZ2_DEBRIS_COUNT),
    debrisXVel: new Int16Array(AIZ2_DEBRIS_COUNT),
    debrisYVel: new Int16Array(AIZ2_DEBRIS_COUNT),
    blinkFrame: new Uint8Array(AIZ2_BLINK_STEPS),
    entryAnimFrame: new Uint8Array(AIZ2_ENTRY_ANIM_STEPS),
    entryAnimDelay: new Uint8Array(AIZ2_ENTRY_ANIM_STEPS),
    shakeOffset: new Int8Array(AIZ2_SHAKE_TABLE_SIZE),
    bodyHalfWidth: BODY_TOUCH_HALF,
    bodyHalfHeight: BODY_TOUCH_HALF,
    nozzleHalfWidth: NOZZLE_TOUCH_HALF,
    nozzleHalfHeight: NOZZLE_TOUCH_HALF,
    fireballHalfWidth: FIREBALL_TOUCH_HALF,
    fireballHalfHeight: FIREBALL_TOUCH_HALF,
    fragmentHalfWidth: FRAGMENT_TOUCH_HALF,
    fragmentHalfHeight: FRAGMENT_TOUCH_HALF,
  };
  for (let anim = 0; anim < AIZ2_FRAGMENT_ANIMS; anim = add16(anim, 1)) {
    const length = DEFAULT_FRAGMENT_ANIM_LENGTH[anim] ?? 0;
    tables.fragmentAnimLength[anim] = length;
    for (let step = 0; step < length; step = add16(step, 1)) {
      const at = fragmentAnimIndex(anim, step);
      tables.fragmentAnimFrame[at] = step;
      tables.fragmentAnimDelay[at] = DEFAULT_ANIM_DELAY;
    }
  }
  for (let step = 0; step < AIZ2_BLINK_STEPS; step = add16(step, 1)) {
    // [dedução] Passos pares ocultos, ímpares visíveis.
    tables.blinkFrame[step] = (step & 1) === 0 ? AIZ2_BLINK_HIDDEN_FRAME : 0;
  }
  tables.entryAnimDelay.fill(DEFAULT_ANIM_DELAY);
  for (let i = 0; i < AIZ2_DEBRIS_COUNT; i = add16(i, 1)) tables.debrisFrame[i] = i;
  return tables;
}

/** Posição de um passo dentro do script achatado de animação dos fragmentos. */
export function fragmentAnimIndex(anim: number, step: number): number {
  return add16(shiftLeft16(anim & (AIZ2_FRAGMENT_ANIMS - 1), 3), step);
}

function readWord(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[add32(offset, 1)] ?? 0);
}

function readSignedWord(bytes: Uint8Array, offset: number): number {
  const word = readWord(bytes, offset);
  return (word << 16) >> 16;
}

/** Balanço: 16 bytes sem sinal, um por índice. */
export function loadAiz2SwayTable(tables: Aiz2BossTables, bytes: Uint8Array): void {
  if (bytes.length < AIZ2_SWAY_TABLE_SIZE) throw new RangeError('AIZ2 sway table needs 16 bytes');
  for (let i = 0; i < AIZ2_SWAY_TABLE_SIZE; i = add16(i, 1)) tables.sway[i] = bytes[i] ?? 0;
}

/** Roteiro de bombas: registros (espera, X) big-endian até a palavra $FFFF. Devolve a contagem. */
export function loadAiz2BombScript(tables: Aiz2BossTables, bytes: Uint8Array): number {
  let count = 0;
  for (let offset = 0; ; offset = add32(offset, BOMB_RECORD_SIZE)) {
    if (add32(offset, 2) > bytes.length) throw new RangeError('AIZ2 bomb script without terminator');
    const wait = readWord(bytes, offset);
    if (wait === SCRIPT_TERMINATOR) break;
    if (count >= AIZ2_BOMB_SCRIPT_MAX) throw new RangeError('AIZ2 bomb script too long');
    if (add32(offset, BOMB_RECORD_SIZE) > bytes.length) throw new RangeError('AIZ2 bomb record truncated');
    tables.bombWait[count] = wait;
    tables.bombX[count] = readSignedWord(bytes, add32(offset, 2));
    count = add16(count, 1);
  }
  tables.bombCount = count;
  return count;
}

/** Fragmentos: 8 registros de 4 palavras (X, Y, animação, atraso). */
export function loadAiz2ExplosionFragments(tables: Aiz2BossTables, bytes: Uint8Array): void {
  if (bytes.length < FRAGMENT_TABLE_BYTES) {
    throw new RangeError('AIZ2 explosion fragment table needs 64 bytes');
  }
  for (let i = 0; i < AIZ2_FRAGMENT_COUNT; i = add16(i, 1)) {
    const base = shiftLeft16(i, 3);
    tables.fragmentDx[i] = readSignedWord(bytes, base);
    tables.fragmentDy[i] = readSignedWord(bytes, add16(base, 2));
    const anim = readWord(bytes, add16(base, 4));
    if (anim >= AIZ2_FRAGMENT_ANIMS) throw new RangeError('AIZ2 fragment animation out of range');
    tables.fragmentAnim[i] = anim;
    tables.fragmentDelay[i] = readWord(bytes, add16(base, 6));
  }
}

/** Árvores: pares (limiar, prioridade) big-endian até a palavra $FFFF. Devolve a contagem. */
export function loadAiz2TreeScript(tables: Aiz2BossTables, bytes: Uint8Array): number {
  let count = 0;
  for (let offset = 0; ; offset = add32(offset, TREE_RECORD_SIZE)) {
    if (add32(offset, 2) > bytes.length) throw new RangeError('AIZ2 tree script without terminator');
    const threshold = readWord(bytes, offset);
    if (threshold === SCRIPT_TERMINATOR) break;
    if (count >= AIZ2_TREE_SCRIPT_MAX) throw new RangeError('AIZ2 tree script too long');
    if (add32(offset, TREE_RECORD_SIZE) > bytes.length) throw new RangeError('AIZ2 tree record truncated');
    tables.treeThreshold[count] = threshold;
    tables.treePriority[count] = readWord(bytes, add32(offset, 2));
    count = add16(count, 1);
  }
  tables.treeCount = count;
  return count;
}

/**
 * Script de animação de um fragmento no formato quadro e atraso por passo, já separado do
 * arquivo de animação pelo carregador.
 */
export function setAiz2FragmentAnimation(
  tables: Aiz2BossTables,
  anim: number,
  frames: ArrayLike<number>,
  delays: ArrayLike<number>,
): void {
  if (anim < 0 || anim >= AIZ2_FRAGMENT_ANIMS) throw new RangeError('AIZ2 fragment animation out of range');
  const length = frames.length;
  if (length === 0 || length > AIZ2_FRAGMENT_ANIM_MAX_STEPS || delays.length !== length) {
    throw new RangeError('AIZ2 fragment animation has an invalid length');
  }
  tables.fragmentAnimLength[anim] = length;
  for (let step = 0; step < length; step = add16(step, 1)) {
    const at = fragmentAnimIndex(anim, step);
    tables.fragmentAnimFrame[at] = frames[step] ?? 0;
    tables.fragmentAnimDelay[at] = delays[step] ?? 0;
  }
}
