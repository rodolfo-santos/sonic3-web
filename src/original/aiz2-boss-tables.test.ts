import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  AIZ2_BOSS_OBJECT_ID, AIZ2_BOSS_TABLE_OFFSETS as O, AIZ2_BUTTON_OBJECT_ID, AIZ2_FIRST_BOMB_WAIT,
  aiz2BombSpawnUpdates, readAiz2BombScript, readAiz2BossTables, readAiz2ExplosionFragments,
  readAiz2ObjectRecord, readAiz2ShipPalette, readAiz2TreeScript,
} from './aiz2-boss-tables.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from './rom.ts';

// Todos os valores abaixo são inventados pelo teste; só os endereços vêm da spec.
function syntheticRom(): { rom: Uint8Array; view: DataView } {
  const rom = new Uint8Array(COMBINED_SIZE);
  const view = new DataView(rom.buffer);
  for (let i = 0; i < 16; i++) view.setUint16(O.SHIP_PALETTE + i * 2, (i * 2) & 0x0eee);
  for (let i = 0; i < 16; i++) view.setUint16(O.BOSS_PALETTE + i * 2, 0x0200 | (i & 0x0e));
  for (let i = 0; i < 16; i++) view.setUint16(O.KNUCKLES_CUTSCENE_PALETTE + i * 2, 0x0020);
  for (let i = 0; i < 16; i++) rom[O.SHIP_SWING + i] = i * 3;
  // Três bombas e o terminador.
  [[10, 500], [20, 548], [7, 420]].forEach(([delay, x], i) => {
    view.setUint16(O.BOMB_SCRIPT + i * 4, delay!);
    view.setUint16(O.BOMB_SCRIPT + i * 4 + 2, x!);
  });
  view.setUint16(O.BOMB_SCRIPT + 12, 0xffff);
  for (let i = 0; i < 8; i++) {
    const at = O.EXPLOSION_FRAGMENTS + i * 8;
    view.setInt16(at, i - 4);
    view.setInt16(at + 2, -i);
    view.setUint16(at + 4, (i & 1) * 0x0101);
    view.setUint16(at + 6, (7 - i) * 3);
  }
  [[16, 0x280], [40, 0x380], [90, 0x280]].forEach(([threshold, priority], i) => {
    view.setUint16(O.TREE_SCRIPT + i * 4, threshold!);
    view.setUint16(O.TREE_SCRIPT + i * 4 + 2, priority!);
  });
  view.setUint16(O.TREE_SCRIPT + 12, 0xffff);
  const record = (at: number, x: number, yWord: number, id: number, subtype: number) => {
    view.setUint16(at, x);
    view.setUint16(at + 2, yWord);
    rom[at + 4] = id;
    rom[at + 5] = subtype;
  };
  record(O.BOSS_RECORD_SONIC_TAILS, 1000, 0x2000 | 300, AIZ2_BOSS_OBJECT_ID, 0);
  record(O.BOSS_RECORD_KNUCKLES, 900, 0x4000 | 200, AIZ2_BOSS_OBJECT_ID, 1);
  record(O.BUTTON_RECORD, 1100, 310, AIZ2_BUTTON_OBJECT_ID, 0);
  return { rom, view };
}

test('AIZ2 boss tables follow the documented record layouts', () => {
  const { rom } = syntheticRom();
  const tables = readAiz2BossTables(rom);
  assert.equal(tables.shipPalette.length, 16);
  assert.equal(tables.shipPalette[3], 6);
  assert.equal(tables.smallShipPalette.length, 14);
  assert.deepEqual([...tables.shipSwing.subarray(0, 3)], [0, 3, 6]);
  assert.deepEqual(tables.bombScript, [{ delay: 10, x: 500 }, { delay: 20, x: 548 }, { delay: 7, x: 420 }]);
  assert.equal(tables.fragments.length, 8);
  assert.deepEqual(tables.fragments[1], { dx: -3, dy: -1, animation: 1, animationWord: 0x0101, delay: 18 });
  assert.deepEqual(tables.fragments.map(f => f.animation), [0, 1, 0, 1, 0, 1, 0, 1]);
  assert.deepEqual(tables.treeScript, [
    { threshold: 16, priority: 0x280 }, { threshold: 40, priority: 0x380 }, { threshold: 90, priority: 0x280 },
  ]);
  assert.equal(tables.bossPalette[2], 0x0202);
  assert.equal(tables.knucklesCutscenePalette[15], 0x0020);
  assert.deepEqual(tables.bossSonicTails, { x: 1000, y: 300, id: 0x92, subtype: 0, hflip: true, vflip: false });
  assert.deepEqual(tables.bossKnuckles, { x: 900, y: 200, id: 0x92, subtype: 1, hflip: false, vflip: true });
  assert.equal(tables.button.id, 0x83);
});

test('bomb spawn schedule adds each wait plus one after the 420-update opening wait', () => {
  assert.equal(AIZ2_FIRST_BOMB_WAIT, 420);
  assert.deepEqual(aiz2BombSpawnUpdates([{ delay: 32, x: 0 }, { delay: 5, x: 0 }, { delay: 0, x: 0 }]), [421, 454, 460]);
  assert.deepEqual(aiz2BombSpawnUpdates([{ delay: 3, x: 0 }], 0), [1]);
});

test('AIZ2 boss readers reject corrupted tables and wrong images', () => {
  assert.throws(() => readAiz2BossTables(new Uint8Array(1024)), RangeError);

  const palette = syntheticRom();
  palette.view.setUint16(O.SHIP_PALETTE, 0x1000);
  assert.throws(() => readAiz2ShipPalette(palette.rom), /CRAM/);

  const noTerminator = syntheticRom();
  for (let i = 0; i < 80; i++) noTerminator.view.setUint16(O.BOMB_SCRIPT + i * 4, 1);
  assert.throws(() => readAiz2BombScript(noTerminator.rom), /terminator/);

  const empty = syntheticRom();
  empty.view.setUint16(O.BOMB_SCRIPT, 0xffff);
  assert.throws(() => readAiz2BombScript(empty.rom), /empty/);

  const badAnimation = syntheticRom();
  badAnimation.view.setUint16(O.EXPLOSION_FRAGMENTS + 4, 0x0200);
  assert.throws(() => readAiz2ExplosionFragments(badAnimation.rom), /animation/);

  const badDelays = syntheticRom();
  badDelays.view.setUint16(O.EXPLOSION_FRAGMENTS + 7 * 8 + 6, 1);
  assert.throws(() => readAiz2ExplosionFragments(badDelays.rom), /delay/);

  const flatDelays = syntheticRom();
  flatDelays.view.setUint16(O.EXPLOSION_FRAGMENTS + 6, 18);
  assert.throws(() => readAiz2ExplosionFragments(flatDelays.rom), /decrease/);

  const badPriority = syntheticRom();
  badPriority.view.setUint16(O.TREE_SCRIPT + 2, 0x300);
  assert.throws(() => readAiz2TreeScript(badPriority.rom), /priority/);

  const unordered = syntheticRom();
  unordered.view.setUint16(O.TREE_SCRIPT + 4, 10);
  assert.throws(() => readAiz2TreeScript(unordered.rom), /increase/);

  const wrongId = syntheticRom();
  assert.throws(() => readAiz2ObjectRecord(wrongId.rom, O.BUTTON_RECORD, AIZ2_BOSS_OBJECT_ID), /unexpected id/);
});

function mountedRom(): Uint8Array {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  return combined ? new Uint8Array(readFileSync(combined)) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => new Uint8Array(readFileSync(path))));
}

// Só confere os números publicados na spec; nenhum byte da ROM vai para a saída do teste.
test('mounted ROM matches the AIZ2 boss spec vectors', { skip: !existsSync('/rom') }, () => {
  const tables = readAiz2BossTables(mountedRom());
  assert.equal(tables.bombScript.length, 21);
  const spawns = aiz2BombSpawnUpdates(tables.bombScript);
  assert.deepEqual([spawns[0], spawns[1], spawns[17], spawns[20]], [421, 454, 1030, 1217]);
  assert.ok(spawns.every(update => update < 1574), 'every bomb spawns before the ship leaves');
  // Três grupos de seis bombas em duas colunas a 48 px e três bombas numa coluna 64 px à esquerda.
  const xs = tables.bombScript.map(entry => entry.x);
  for (let group = 0; group < 3; group++) {
    const columns = new Set(xs.slice(group * 6, group * 6 + 6));
    assert.equal(columns.size, 2);
    const [a, b] = [...columns].sort((p, q) => p - q);
    assert.equal(b! - a!, 48);
  }
  assert.equal(new Set(xs.slice(18)).size, 1);
  assert.equal(tables.fragments.length, 8);
  assert.equal(tables.fragments[7]!.delay, 0);
  assert.equal(tables.treeScript.length, 17);
  assert.deepEqual(new Set(tables.treeScript.map(entry => entry.priority)), new Set([0x280, 0x380]));
  assert.deepEqual({ x: tables.bossSonicTails.x, y: tables.bossSonicTails.y }, { x: 18592, y: 448 });
  assert.deepEqual({ x: tables.bossKnuckles.x, y: tables.bossKnuckles.y }, { x: 16672, y: 1600 });
  assert.deepEqual({ x: tables.button.x, y: tables.button.y, subtype: tables.button.subtype },
    { x: 19224, y: 393, subtype: 0 });
});
