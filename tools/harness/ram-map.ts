// Leitor e validador de docs/specs/RAM_MAP.md (V4; formato combinado com o Analista de
// Disassembly, docs/qa/VERIFICATION.md, seção 9). A tabela do Markdown é a fonte única: o harness lê
// direto dela, sem cópia em JSON. Uso no container: node tools/harness/ram-map.ts [arquivo]
import { readFileSync } from 'node:fs';
import { argv, exit } from 'node:process';

export const RAM_MAP_FILE = 'docs/specs/RAM_MAP.md';
// A RAM de trabalho do 68000 fica em $FF0000-$FFFFFF (docs/research/hardware.md:179).
export const WORK_RAM_BASE = 0xff0000;
const WORK_RAM_SIZE = 0x10000;
const FIELD_HEADER = '| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |';
const BITS_HEADER = '| bit | nome | significado |';
const SOURCE = /[\w./-]+:\d+(-\d+)?@73de97c/;
const NAME = /^[a-z][a-z0-9_]*$/;

export type Format = 'int' | '8.8' | '16.16' | 'flags';

export interface FlagBit {
  readonly bit: number;
  readonly name: string;
}

export interface RamField {
  readonly group: string;
  readonly name: string;
  // Endereço absoluto ($FFxxxx) ou, em grupo de objeto, deslocamento dentro do slot (+$xx).
  readonly address: number;
  readonly relative: boolean;
  readonly bits: 8 | 16 | 32;
  readonly signed: boolean;
  readonly format: Format;
  readonly lockstep: boolean;
  readonly line: number;
  flags: FlagBit[];
}

export interface ObjectSlots {
  readonly base: number;
  readonly size: number;
  readonly count: number;
}

export interface RamGroup {
  readonly title: string;
  slots: ObjectSlots | undefined;
  readonly fields: RamField[];
}

export interface RamMap {
  readonly groups: readonly RamGroup[];
  readonly errors: readonly string[];
}

function cells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

function normalize(line: string): string {
  return `| ${cells(line).join(' | ')} |`;
}

export function parseRamMap(text: string): RamMap {
  const lines = text.split('\n');
  const groups: RamGroup[] = [];
  const errors: string[] = [];
  const names = new Map<string, number>();
  const bitsTables = new Map<string, number>();
  let group: RamGroup | undefined;
  let flagsOf: RamField | undefined;
  let table: 'fields' | 'bits' | undefined;
  let slotLines: Partial<Record<'slot_base' | 'slot_size' | 'slot_count', number>> = {};
  const error = (line: number, message: string): void => {
    errors.push(`line ${line}: ${message}`);
  };

  const closeSlots = (line: number): void => {
    if (group === undefined || group.slots !== undefined) return;
    const keys = Object.keys(slotLines);
    if (keys.length === 0) return;
    const { slot_base: base, slot_size: size, slot_count: count } = slotLines;
    if (base === undefined || size === undefined || count === undefined) {
      error(line, `object group "${group.title}" needs slot_base, slot_size and slot_count`);
      return;
    }
    if (base < WORK_RAM_BASE || base + size * count > WORK_RAM_BASE + WORK_RAM_SIZE) {
      error(line, `object slots of "${group.title}" fall outside $FF0000-$FFFFFF`);
    }
    group.slots = { base, size, count };
  };

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index] ?? '';
    const lineNumber = index + 1;
    const line = raw.trim();
    if (/^## /.test(line)) {
      group = undefined;
      table = undefined;
      continue;
    }
    if (/^### /.test(line)) {
      group = { title: line.slice(4).trim(), slots: undefined, fields: [] };
      groups.push(group);
      slotLines = {};
      table = undefined;
      flagsOf = undefined;
      continue;
    }
    const bitsTitle = /^#### Bits de (\S+)$/.exec(line);
    if (bitsTitle !== null) {
      const name = bitsTitle[1] ?? '';
      const field = group?.fields.find((candidate) => candidate.name === name);
      if (field === undefined) error(lineNumber, `"Bits de ${name}" does not follow the group that defines ${name}`);
      else if (field.format !== 'flags') error(lineNumber, `${name} has a bits table but its format is ${field.format}`);
      if (bitsTables.has(name)) error(lineNumber, `second bits table for ${name}`);
      bitsTables.set(name, lineNumber);
      flagsOf = field;
      table = undefined;
      continue;
    }
    const slot = /^- (slot_base|slot_size|slot_count): (\$[0-9A-Fa-f]+|\d+)$/.exec(line);
    if (slot !== null && group !== undefined && group.fields.length === 0) {
      const value = slot[2] ?? '';
      slotLines[slot[1] as 'slot_base'] = value.startsWith('$') ? Number.parseInt(value.slice(1), 16) : Number(value);
      continue;
    }
    if (!line.startsWith('|')) {
      table = undefined; // qualquer outra linha encerra a tabela
      continue;
    }
    // Tabela fora de um grupo ### (ex.: metadados do modelo de especificação) não é do mapa.
    if (group === undefined) continue;
    if (/^\|[\s|:-]+\|$/.test(line)) continue; // linha separadora
    if (table === undefined) {
      if (normalize(line) === FIELD_HEADER && group !== undefined && flagsOf === undefined) {
        closeSlots(lineNumber);
        table = 'fields';
      } else if (normalize(line) === BITS_HEADER && flagsOf !== undefined) {
        table = 'bits';
      } else {
        error(lineNumber, 'table inside a group without the agreed header');
        table = 'bits';
        flagsOf = undefined;
      }
      continue;
    }
    if (table === 'bits') {
      if (flagsOf === undefined) continue; // linhas de uma tabela já recusada

      const [bitText = '', name = '', meaning = ''] = cells(line);
      const bit = Number(bitText);
      if (!/^\d+$/.test(bitText) || bit >= flagsOf.bits) error(lineNumber, `bit ${bitText} outside 0..${flagsOf.bits - 1}`);
      if (!NAME.test(name)) error(lineNumber, `bit name "${name}" must be snake_case`);
      if (flagsOf.flags.some((flag) => flag.bit === bit)) error(lineNumber, `bit ${bit} listed twice`);
      if (meaning === '') error(lineNumber, 'bit without meaning');
      flagsOf.flags.push({ bit, name });
      continue;
    }
    const row = cells(line);
    if (row.length !== 9) {
      error(lineNumber, `expected 9 columns, found ${row.length}`);
      continue;
    }
    const [name = '', addressText = '', bitsText = '', signText = '', formatText = '', range = '', meaning = '', lockstepText = '', source = ''] = row;
    if (!NAME.test(name)) error(lineNumber, `name "${name}" must be snake_case`);
    if (names.has(name)) error(lineNumber, `name "${name}" already used on line ${names.get(name) ?? 0}`);
    names.set(name, lineNumber);
    const bits = Number(bitsText);
    if (bits !== 8 && bits !== 16 && bits !== 32) error(lineNumber, `bits must be 8, 16 or 32, not "${bitsText}"`);
    const absolute = /^\$([0-9A-Fa-f]{6})$/.exec(addressText);
    const relative = /^\+\$([0-9A-Fa-f]{2})$/.exec(addressText);
    let address = -1;
    if (group.slots !== undefined) {
      if (relative === null) error(lineNumber, `field of an object group needs an offset like +$10, not "${addressText}"`);
      else {
        address = Number.parseInt(relative[1] ?? '', 16);
        if (address + bits / 8 > group.slots.size) error(lineNumber, `offset ${addressText} overflows the slot size`);
      }
    } else if (absolute === null) {
      error(lineNumber, `address must be $ plus 6 hex digits, not "${addressText}"`);
    } else {
      address = Number.parseInt(absolute[1] ?? '', 16);
      if (address < WORK_RAM_BASE || address + bits / 8 > WORK_RAM_BASE + WORK_RAM_SIZE) error(lineNumber, `${addressText} is outside $FF0000-$FFFFFF`);
    }
    if (signText !== 'sim' && signText !== 'não') error(lineNumber, `sinal must be sim or não, not "${signText}"`);
    const format = formatText as Format;
    if (!['int', '8.8', '16.16', 'flags'].includes(formatText)) error(lineNumber, `unknown format "${formatText}"`);
    if (format === '8.8' && bits !== 16) error(lineNumber, '8.8 needs 16 bits');
    if (format === '16.16' && bits !== 32) error(lineNumber, '16.16 needs 32 bits');
    if (range === '') error(lineNumber, 'faixa is empty (use - when the source does not say)');
    if (meaning === '') error(lineNumber, 'significado is empty');
    const lockstep = lockstepText === 'sim';
    if (!lockstep && !/^não: \S/.test(lockstepText)) error(lineNumber, 'lockstep must be "sim" or "não: <reason>"');
    if (!SOURCE.test(source)) error(lineNumber, 'fonte needs file:line@73de97c');
    group.fields.push({
      group: group.title,
      name,
      address,
      relative: group.slots !== undefined,
      bits: bits as 8 | 16 | 32,
      signed: signText === 'sim',
      format,
      lockstep,
      line: lineNumber,
      flags: [],
    });
  }

  for (const current of groups) {
    if (current.fields.length === 0) error(0, `group "${current.title}" has no field table`);
    for (const field of current.fields) {
      if (field.format === 'flags' && !bitsTables.has(field.name)) error(field.line, `flags field ${field.name} has no "#### Bits de ${field.name}" table`);
    }
  }
  return { groups, errors };
}

// Deslocamento do campo no bloco de 64 KB de RAM de trabalho (o que o emulador expõe).
export function workRamOffset(group: RamGroup, field: RamField, slot = 0): number {
  if (group.slots === undefined) return field.address - WORK_RAM_BASE;
  if (slot < 0 || slot >= group.slots.count) throw new RangeError(`slot ${slot} outside 0..${group.slots.count - 1}`);
  return group.slots.base + group.slots.size * slot + field.address - WORK_RAM_BASE;
}

function main(): number {
  const file = argv[2] ?? RAM_MAP_FILE;
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    console.error(`ram-map: cannot read ${file}`);
    return 2;
  }
  const map = parseRamMap(text);
  for (const message of map.errors) console.log(`BLOCK ram-map ${file} ${message}`);
  const fields = map.groups.flatMap((group) => group.fields);
  console.log(
    `ram-map: ${map.groups.length} group(s), ${fields.length} field(s), ${fields.filter((field) => field.lockstep).length} compared in lockstep, ${map.errors.length} error(s)`,
  );
  return map.errors.length === 0 ? 0 : 1;
}

if (import.meta.main) {
  exit(main());
}
