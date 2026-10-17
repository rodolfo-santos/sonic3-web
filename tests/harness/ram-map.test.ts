// Validador do RAM_MAP com documentos sintéticos (endereços e nomes inventados, não do jogo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRamMap, workRamOffset } from '../../tools/harness/ram-map.ts';

const HEAD = '| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |\n|---|---|---|---|---|---|---|---|---|';
const row = (cells: string): string => `| ${cells} |`;

function doc(parts: { readonly fields?: readonly string[]; readonly extra?: string } = {}): string {
  const fields = parts.fields ?? [
    "demo_counter | $FF1000 | 16 | não | int | - | contador de teste | sim | `demo.asm:1@73de97c`",
    "demo_flags | $FF1002 | 8 | não | flags | - | flags de teste | não: só para teste | `demo.asm:2@73de97c`",
  ];
  return [
    '# Mapa sintético',
    '',
    '| Campo | Valor |',
    '|---|---|',
    '| Dono | teste |',
    '',
    '### Grupo A',
    '',
    HEAD,
    ...fields.map(row),
    '',
    '#### Bits de demo_flags',
    '',
    '| bit | nome | significado |',
    '|---|---|---|',
    '| 0 | first_bit | primeiro |',
    '| 7 | last_bit | último |',
    '',
    '### Objetos',
    '',
    '- slot_base: $FF2000',
    '- slot_size: $20',
    '- slot_count: 3',
    '',
    'Texto livre entre as linhas do slot e a tabela.',
    '',
    HEAD,
    row("demo_x | +$10 | 32 | não | 16.16 | - | posição | sim | `demo.asm:10-12@73de97c`"),
    row("demo_speed | +$1E | 16 | sim | 8.8 | -4096..4096 | velocidade | sim | `demo.asm:13@73de97c`"),
    '',
    parts.extra ?? '',
    '## Fontes',
    '',
    '| tabela | fora | de grupo |',
  ].join('\n');
}

test('a well-formed map parses, with absolute and per-slot offsets in the 64 KB block', () => {
  const map = parseRamMap(doc());
  assert.deepEqual(map.errors, []);
  assert.deepEqual(map.groups.map((group) => group.fields.length), [2, 2]);
  const [plain, objects] = map.groups;
  assert.ok(plain !== undefined && objects !== undefined);
  assert.deepEqual(objects.slots, { base: 0xff2000, size: 0x20, count: 3 });
  const counter = plain.fields[0];
  const x = objects.fields[0];
  assert.ok(counter !== undefined && x !== undefined);
  assert.equal(workRamOffset(plain, counter), 0x1000);
  assert.equal(workRamOffset(objects, x, 0), 0x2010);
  assert.equal(workRamOffset(objects, x, 2), 0x2050);
  assert.throws(() => workRamOffset(objects, x, 3), /slot 3/);
  assert.deepEqual(plain.fields[1]?.flags.map((flag) => flag.name), ['first_bit', 'last_bit']);
});

test('each malformed row is reported with its line', () => {
  const cases: Array<[string, RegExp]> = [
    ["demo_counter | $1000 | 16 | não | int | - | x | sim | `demo.asm:1@73de97c`", /address must be \$ plus 6 hex digits/],
    ["demo_counter | $FE0000 | 16 | não | int | - | x | sim | `demo.asm:1@73de97c`", /outside \$FF0000-\$FFFFFF/],
    ["DemoCounter | $FF1000 | 16 | não | int | - | x | sim | `demo.asm:1@73de97c`", /snake_case/],
    ["demo_counter | $FF1000 | 12 | não | int | - | x | sim | `demo.asm:1@73de97c`", /bits must be 8, 16 or 32/],
    ["demo_counter | $FF1000 | 16 | talvez | int | - | x | sim | `demo.asm:1@73de97c`", /sinal must be sim or não/],
    ["demo_counter | $FF1000 | 16 | não | float | - | x | sim | `demo.asm:1@73de97c`", /unknown format/],
    ["demo_counter | $FF1000 | 32 | não | 8.8 | - | x | sim | `demo.asm:1@73de97c`", /8\.8 needs 16 bits/],
    ["demo_counter | $FF1000 | 16 | não | int |  | x | sim | `demo.asm:1@73de97c`", /faixa is empty/],
    ["demo_counter | $FF1000 | 16 | não | int | - | x | não | `demo.asm:1@73de97c`", /lockstep must be/],
    ["demo_counter | $FF1000 | 16 | não | int | - | x | sim | `demo.asm:1`", /fonte needs file:line@73de97c/],
    ['demo_counter | $FF1000 | 16 | não | int | - | x | sim', /expected 9 columns/],
  ];
  const flags = "demo_flags | $FF1002 | 8 | não | flags | - | flags | sim | `demo.asm:2@73de97c`";
  for (const [field, message] of cases) {
    const map = parseRamMap(doc({ fields: [field, flags] }));
    assert.ok(map.errors.some((error) => message.test(error)), `${String(message)} in ${JSON.stringify(map.errors)}`);
    assert.ok(map.errors.every((error) => /^line \d+: /.test(error)));
  }
});

test('names are unique and flags fields need their bits table', () => {
  const duplicate = parseRamMap(doc({ fields: ["demo_x | $FF1000 | 16 | não | int | - | x | sim | `demo.asm:1@73de97c`", "demo_flags | $FF1002 | 8 | não | flags | - | f | sim | `demo.asm:2@73de97c`"] }));
  assert.ok(duplicate.errors.some((error) => /"demo_x" already used/.test(error)));
  const noBits = parseRamMap(doc({ fields: ["demo_flags_two | $FF1004 | 8 | não | flags | - | f | sim | `demo.asm:3@73de97c`", "demo_flags | $FF1002 | 8 | não | flags | - | f | sim | `demo.asm:2@73de97c`"] }));
  assert.ok(noBits.errors.some((error) => /demo_flags_two has no "#### Bits de demo_flags_two" table/.test(error)));
});

test('bits tables and object slots are checked', () => {
  const badBit = parseRamMap(doc().replace('| 7 | last_bit | último |', '| 8 | last_bit | último |'));
  assert.ok(badBit.errors.some((error) => /bit 8 outside 0\.\.7/.test(error)));
  const overflow = parseRamMap(doc().replace('demo_speed | +$1E | 16', 'demo_speed | +$1F | 16'));
  assert.ok(overflow.errors.some((error) => /overflows the slot size/.test(error)));
  const absoluteInObject = parseRamMap(doc().replace('demo_x | +$10', 'demo_x | $FF2010'));
  assert.ok(absoluteInObject.errors.some((error) => /needs an offset like \+\$10/.test(error)));
  const missingSlot = parseRamMap(doc().replace('- slot_count: 3\n', ''));
  assert.ok(missingSlot.errors.some((error) => /needs slot_base, slot_size and slot_count/.test(error)));
  const wrongHeader = parseRamMap(doc().replace('### Objetos\n', '### Objetos\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'));
  assert.ok(wrongHeader.errors.some((error) => /without the agreed header/.test(error)));
});
