// Tabelas, paletas e registros do chefe de AIZ2 lidos da ROM do usuário em runtime
// (docs/specs/objects/aiz2-boss.md, "Tabelas que ficam na ROM" e "Recursos na ROM combinada").
// Nada é copiado para o repositório: o código guarda só endereços e formatos (ADR-0001, ADR-0010).
import { COMBINED_SIZE } from './rom.ts';

export const AIZ2_BOSS_TABLE_OFFSETS = {
  /** Linha 2 inteira (32 bytes) da nave bombardeira. */
  SHIP_PALETTE: 0x23c05a,
  /** 28 bytes aplicados da segunda cor em diante da linha 2 (nave pequena de fuga). */
  SMALL_SHIP_PALETTE: 0x23c07a,
  /** 16 bytes sem sinal, um por índice de balanço. */
  SHIP_SWING: 0x23c096,
  /** Registros de 4 bytes (espera, X) até a palavra 0xFFFF. */
  BOMB_SCRIPT: 0x23c0a6,
  /** 8 registros de 8 bytes (X, Y, animação, atraso). */
  EXPLOSION_FRAGMENTS: 0x23c0fc,
  /** Pares (limiar de rolagem, prioridade) até a palavra 0xFFFF. */
  TREE_SCRIPT: 0x23c13c,
  /** Paleta do chefe final (linha 1). */
  BOSS_PALETTE: 0x069e80,
  /** Paleta do Knuckles da cutscene (linha 1). */
  KNUCKLES_CUTSCENE_PALETTE: 0x066912,
  /** Registros de 6 bytes na lista de objetos da AIZ2. */
  BOSS_RECORD_SONIC_TAILS: 0x1e59f2,
  BOSS_RECORD_KNUCKLES: 0x1e59b6,
  BUTTON_RECORD: 0x1e5a04,
} as const;

/** Identificadores de objeto da lista da fase (Flame Boss e botão do chão). */
export const AIZ2_BOSS_OBJECT_ID = 0x92;
export const AIZ2_BUTTON_OBJECT_ID = 0x83;

/** Espera inicial da nave até a primeira bomba (contador 420, vence na atualização 421). */
export const AIZ2_FIRST_BOMB_WAIT = 0x1a4;

const PALETTE_COLORS = 16;
const SMALL_SHIP_COLORS = 14;
const SWING_ENTRIES = 16;
const FRAGMENT_COUNT = 8;
const FRAGMENT_BYTES = 8;
// Limites de segurança contra uma imagem corrompida; o original tem 21 bombas e 17 árvores.
const MAX_SCRIPT_RECORDS = 64;
const TREE_PRIORITIES = new Set([0x280, 0x380]);

export interface Aiz2BombScriptEntry {
  /** Espera depois desta bomba até a próxima (contador). */
  readonly delay: number;
  /** X da bomba em coordenadas da segunda câmera. */
  readonly x: number;
}

export interface Aiz2ExplosionFragment {
  readonly dx: number;
  readonly dy: number;
  /** Animação 0 (5 quadros) ou 1 (6 quadros): byte alto da palavra de animação. */
  readonly animation: number;
  /** Palavra inteira de animação, como está na ROM (o byte baixo vai para o campo vizinho). */
  readonly animationWord: number;
  readonly delay: number;
}

export interface Aiz2TreeScriptEntry {
  /** Quanto o primeiro plano rolou desde a criação do gerador. */
  readonly threshold: number;
  /** Prioridade de desenho da árvore (640 ou 896). */
  readonly priority: number;
}

export interface Aiz2ObjectRecord {
  readonly x: number;
  readonly y: number;
  readonly id: number;
  readonly subtype: number;
  readonly hflip: boolean;
  readonly vflip: boolean;
}

export interface Aiz2BossTables {
  /** 16 palavras CRAM da "linha 2" da spec (contagem a partir de 1; linha 1 da CRAM, base 0). */
  readonly shipPalette: Uint16Array;
  /** 14 palavras CRAM, da cor 1 em diante da mesma linha da paleta da nave. */
  readonly smallShipPalette: Uint16Array;
  readonly shipSwing: Uint8Array;
  readonly bombScript: readonly Aiz2BombScriptEntry[];
  readonly fragments: readonly Aiz2ExplosionFragment[];
  readonly treeScript: readonly Aiz2TreeScriptEntry[];
  readonly bossPalette: Uint16Array;
  readonly knucklesCutscenePalette: Uint16Array;
  readonly bossSonicTails: Aiz2ObjectRecord;
  readonly bossKnuckles: Aiz2ObjectRecord;
  readonly button: Aiz2ObjectRecord;
}

function dataView(rom: Uint8Array): DataView {
  if (rom.byteLength !== COMBINED_SIZE) throw new RangeError('AIZ2 boss tables: invalid combined ROM size');
  return new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
}

/** Lê `colors` palavras CRAM e confere que só usam os bits de cor do Mega Drive (0x0EEE). */
function readCram(view: DataView, at: number, colors: number, what: string): Uint16Array {
  const out = new Uint16Array(colors);
  for (let i = 0; i < colors; i++) {
    const color = view.getUint16(at + i * 2);
    if ((color & ~0x0eee) !== 0) throw new Error(`AIZ2 boss ${what}: invalid CRAM word`);
    out[i] = color;
  }
  return out;
}

export function readAiz2ShipPalette(rom: Uint8Array): Uint16Array {
  return readCram(dataView(rom), AIZ2_BOSS_TABLE_OFFSETS.SHIP_PALETTE, PALETTE_COLORS, 'ship palette');
}

export function readAiz2SmallShipPalette(rom: Uint8Array): Uint16Array {
  return readCram(dataView(rom), AIZ2_BOSS_TABLE_OFFSETS.SMALL_SHIP_PALETTE, SMALL_SHIP_COLORS, 'small ship palette');
}

export function readAiz2ShipSwing(rom: Uint8Array): Uint8Array {
  dataView(rom);
  const at = AIZ2_BOSS_TABLE_OFFSETS.SHIP_SWING;
  return rom.slice(at, at + SWING_ENTRIES);
}

export function readAiz2BombScript(rom: Uint8Array): Aiz2BombScriptEntry[] {
  const view = dataView(rom);
  const out: Aiz2BombScriptEntry[] = [];
  for (let at = AIZ2_BOSS_TABLE_OFFSETS.BOMB_SCRIPT; ; at += 4) {
    const delay = view.getUint16(at);
    if (delay === 0xffff) break;
    if (out.length >= MAX_SCRIPT_RECORDS) throw new Error('AIZ2 bomb script: missing terminator');
    out.push({ delay, x: view.getUint16(at + 2) });
  }
  if (out.length === 0) throw new Error('AIZ2 bomb script: empty');
  return out;
}

export function readAiz2ExplosionFragments(rom: Uint8Array): Aiz2ExplosionFragment[] {
  const view = dataView(rom);
  const out: Aiz2ExplosionFragment[] = [];
  for (let i = 0; i < FRAGMENT_COUNT; i++) {
    const at = AIZ2_BOSS_TABLE_OFFSETS.EXPLOSION_FRAGMENTS + i * FRAGMENT_BYTES;
    const animationWord = view.getUint16(at + 4);
    const animation = animationWord >> 8;
    if (animation > 1) throw new Error('AIZ2 explosion fragments: invalid animation');
    out.push({ dx: view.getInt16(at), dy: view.getInt16(at + 2), animation, animationWord, delay: view.getUint16(at + 6) });
  }
  // A spec fixa a forma: atrasos estritamente decrescentes e o último zero.
  for (let i = 1; i < out.length; i++) {
    if (out[i]!.delay >= out[i - 1]!.delay) throw new Error('AIZ2 explosion fragments: delays must decrease');
  }
  if (out[FRAGMENT_COUNT - 1]!.delay !== 0) throw new Error('AIZ2 explosion fragments: last delay must be zero');
  return out;
}

export function readAiz2TreeScript(rom: Uint8Array): Aiz2TreeScriptEntry[] {
  const view = dataView(rom);
  const out: Aiz2TreeScriptEntry[] = [];
  for (let at = AIZ2_BOSS_TABLE_OFFSETS.TREE_SCRIPT; ; at += 4) {
    const threshold = view.getUint16(at);
    if (threshold === 0xffff) break;
    if (out.length >= MAX_SCRIPT_RECORDS) throw new Error('AIZ2 tree script: missing terminator');
    const priority = view.getUint16(at + 2);
    if (!TREE_PRIORITIES.has(priority)) throw new Error('AIZ2 tree script: invalid priority');
    const previous = out[out.length - 1];
    if (previous !== undefined && threshold <= previous.threshold) {
      throw new Error('AIZ2 tree script: thresholds must increase');
    }
    out.push({ threshold, priority });
  }
  if (out.length === 0) throw new Error('AIZ2 tree script: empty');
  return out;
}

/** Registro de 6 bytes da lista de objetos (docs/specs/level/objects.md): X, Y com bits de espelho, id, subtipo. */
export function readAiz2ObjectRecord(rom: Uint8Array, at: number, expectedId: number): Aiz2ObjectRecord {
  const view = dataView(rom);
  const yWord = view.getUint16(at + 2);
  const record: Aiz2ObjectRecord = {
    x: view.getUint16(at),
    y: yWord & 0x0fff,
    id: view.getUint8(at + 4),
    subtype: view.getUint8(at + 5),
    hflip: (yWord & 0x2000) !== 0,
    vflip: (yWord & 0x4000) !== 0,
  };
  if (record.id !== expectedId) throw new Error(`AIZ2 object record at 0x${at.toString(16)}: unexpected id`);
  return record;
}

export function readAiz2BossTables(rom: Uint8Array): Aiz2BossTables {
  const view = dataView(rom);
  const o = AIZ2_BOSS_TABLE_OFFSETS;
  return {
    shipPalette: readAiz2ShipPalette(rom),
    smallShipPalette: readAiz2SmallShipPalette(rom),
    shipSwing: readAiz2ShipSwing(rom),
    bombScript: readAiz2BombScript(rom),
    fragments: readAiz2ExplosionFragments(rom),
    treeScript: readAiz2TreeScript(rom),
    bossPalette: readCram(view, o.BOSS_PALETTE, PALETTE_COLORS, 'palette'),
    knucklesCutscenePalette: readCram(view, o.KNUCKLES_CUTSCENE_PALETTE, PALETTE_COLORS, 'Knuckles palette'),
    bossSonicTails: readAiz2ObjectRecord(rom, o.BOSS_RECORD_SONIC_TAILS, AIZ2_BOSS_OBJECT_ID),
    bossKnuckles: readAiz2ObjectRecord(rom, o.BOSS_RECORD_KNUCKLES, AIZ2_BOSS_OBJECT_ID),
    button: readAiz2ObjectRecord(rom, o.BUTTON_RECORD, AIZ2_BUTTON_OBJECT_ID),
  };
}

/**
 * Atualização da nave em que cada bomba nasce: a espera inicial vence na atualização
 * `initialWait + 1`, e cada registro soma a própria espera mais 1 até a bomba seguinte.
 */
export function aiz2BombSpawnUpdates(
  script: readonly Aiz2BombScriptEntry[], initialWait = AIZ2_FIRST_BOMB_WAIT,
): number[] {
  const out: number[] = [];
  let update = initialWait + 1;
  for (const entry of script) {
    out.push(update);
    update += entry.delay + 1;
  }
  return out;
}
