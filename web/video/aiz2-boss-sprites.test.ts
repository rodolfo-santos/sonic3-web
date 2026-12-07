import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { SpriteDefinition } from '../../src/core/frame/scene.ts';
import type { Aiz1MinibossMappingFrame } from '../../src/original/aiz1-miniboss-art.ts';
import { AIZ2_SECONDARY_BLOCK_START, AIZ2_SECONDARY_TILE_START } from '../../src/original/aiz2-boss-art.ts';
import { readAiz2BossSprites, type Aiz2BossSpriteData } from '../../src/original/aiz2-boss-sprites.ts';
import { readAiz2BossTables, type Aiz2BossTables } from '../../src/original/aiz2-boss-tables.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from '../../src/original/rom.ts';
import { emptyAiz2BossView, type Aiz2BossView } from '../aiz2-boss-view.ts';
import { AIZ2_BOSS_PALETTE_LINE, Aiz2BossSprites, aiz2BossTileCount, type Aiz2BossVisuals } from './aiz2-boss-sprites.ts';

// Tudo abaixo é inventado pelo teste: um quadro por tile, peça 1x1 na origem do objeto.
function frames(count: number, palette = 0): Aiz1MinibossMappingFrame[] {
  return Array.from({ length: count }, (_, id) => ({ frameId: id, pieces: [{
    xOffset: 0, yOffset: 0, widthTiles: 1, heightTiles: 1, tileIndex: id,
    hFlip: false, vFlip: false, priority: false, palette,
  }] }));
}

function art(tileCount: number, fill: number) {
  return { tileCount, tiles: new Uint8Array(tileCount * 64).fill(fill), compressedSize: 1 };
}

function visuals(): Aiz2BossVisuals {
  const cram = (value: number, length = 16) => new Uint16Array(length).fill(value);
  const sprites: Aiz2BossSpriteData = {
    art: {
      boss: art(56, 2), bomber: art(12, 1),
      shipBank: { art: art(2, 7), blockWords: new Uint16Array([0x01fc, 0x01fd, 0x01fc, 0x01fd]), blockCount: 1 },
    },
    treeArt: art(1, 3), robotnikArt: art(4, 4), explosionArt: art(6, 5),
    propellerFrames: frames(4, 1), propellerCycle: [0, 0, 1, 1, 2, 2, 3, 3],
    bombExplodeFrames: frames(12), fragmentTimelines: [[1, 2, 3], [6, 7]],
    treeFrames: frames(1, 2), smallShipFrames: frames(1, 1),
    endBossFrames: frames(56), robotnikFrames: frames(4), explosionFrames: frames(6),
    flashNormal: cram(0x0222, 7), flashLight: cram(0x0eee, 7),
    endBossBase: { palette: 1, priority: false, order: 0x280 },
    robotnikBase: { palette: 0, priority: true, order: 0x280 },
    explosionBase: { palette: 0, priority: false, order: 0x080 },
  };
  const record = { x: 0, y: 0, id: 0, subtype: 0, hflip: false, vflip: false };
  const tables: Aiz2BossTables = {
    shipPalette: cram(0x0020), smallShipPalette: cram(0x0040, 14), shipSwing: new Uint8Array(16),
    bombScript: [], fragments: [], treeScript: [], bossPalette: cram(0x0200), knucklesCutscenePalette: cram(0x0002),
    bossSonicTails: record, bossKnuckles: record, button: record,
  };
  return { sprites, tables };
}

const FIRST = 2048;
// Ordem das artes no buffer: bombardeio, chefe, árvore, nave do Eggman, explosão.
const BOMBER = FIRST;
const BOSS = BOMBER + 12;
const TREE = BOSS + 56;
const ROBOTNIK = TREE + 1;
const EXPLOSION = ROBOTNIK + 4;

function fixture() {
  const v = visuals();
  const tiles = new Uint8Array((FIRST + aiz2BossTileCount(v)) * 64);
  const renderer = new Aiz2BossSprites(v, tiles, FIRST);
  const draw = (view: Aiz2BossView, camX = 1000, camY = 200) => {
    const out: SpriteDefinition[] = [];
    renderer.append(out, view, camX, camY);
    return out;
  };
  return { v, tiles, renderer, draw };
}

test('boss art lands after the first free tile in a fixed order', () => {
  const { tiles, v } = fixture();
  assert.equal(aiz2BossTileCount(v), 12 + 56 + 1 + 4 + 6);
  assert.ok(tiles.subarray(0, FIRST * 64).every(px => px === 0));
  assert.deepEqual([BOMBER, BOSS, TREE, ROBOTNIK, EXPLOSION].map(tile => tiles[tile * 64]), [1, 2, 3, 4, 5]);
});

test('no view, or an empty view, draws nothing', () => {
  const { renderer, draw } = fixture();
  const out: SpriteDefinition[] = [];
  renderer.append(out, undefined, 0, 0);
  assert.deepEqual(out, []);
  assert.deepEqual(draw(emptyAiz2BossView()), []);
});

test('bomber pieces follow the second camera, the world camera and the VDP origin', () => {
  const { draw } = fixture();
  const view: Aiz2BossView = {
    ...emptyAiz2BossView(),
    ship: { cameraX: 16000, cameraY: 2600, age: 3 },
    propellers: [{ x: 16100, y: 2673 }],
    bombs: [{ x: 1100, y: 300 }],
    fragments: [
      { x: 1050, y: 260, animation: 0, age: -1 },
      { x: 1060, y: 270, animation: 1, age: 1 },
      { x: 1070, y: 280, animation: 0, age: 3 },
    ],
    trees: [{ x: 300, priority: 0x380 }, { x: 448, priority: 0x280 }],
    smallShip: { x: 148, y: 216 },
  };
  const out = draw(view);
  const at = (tile: number) => out.filter(s => s.baseTileId === tile).map(s => [s.x, s.y, s.palette]);
  // Hélice: quadro 1 do ciclo na idade 3, linha 1 da peça.
  assert.deepEqual(at(BOMBER + 1), [[100, 73, 1]]);
  // Bomba no quadro 0 estático e nave pequena (quadro 0, linha 1) em (148 - 128, 216 - 128).
  assert.deepEqual(at(BOMBER), [[100, 100, 0], [20, 88, 1]]);
  // Fragmento só depois da espera e enquanto houver passo na linha do tempo.
  assert.deepEqual(at(BOMBER + 7), [[60, 70, 0]]);
  assert.equal(out.length, 5);
  // Árvore a 448 ainda não aparece; a de 300 fica em (300 - 128, 233 - 128) na linha 2.
  assert.deepEqual(at(TREE), [[172, 105, 2]]);
  // Hélice (0x80) antes do fragmento (0x100), antes da bomba e da nave pequena (0x200), antes da árvore.
  assert.deepEqual(out.map(s => s.baseTileId), [BOMBER + 1, BOMBER + 7, BOMBER, BOMBER, TREE]);
});

test('the Flame Boss hides on the mask frame, flips when facing right and carries the Eggman ship', () => {
  const { draw } = fixture();
  const boss = { x: 1100, y: 300, frame: 5, facingLeft: true, eggmanFrame: 2 };
  const left = draw({ ...emptyAiz2BossView(), boss });
  assert.deepEqual(left.map(s => [s.baseTileId, s.x, s.y, s.palette, s.hflip, s.priority]), [
    [BOSS + 5, 100, 100, 1, false, false],
    [ROBOTNIK + 2, 100, 80, 0, false, true],
  ]);
  const right = draw({ ...emptyAiz2BossView(), boss: { ...boss, facingLeft: false, highPriority: true } });
  assert.deepEqual(right.map(s => [s.x, s.hflip, s.priority]), [[92, true, true], [92, true, true]]);
  const hidden = draw({ ...emptyAiz2BossView(), boss: { x: 1100, y: 300, frame: 0x2b, facingLeft: true } });
  assert.deepEqual(hidden, []);
});

test('loose parts use their sheet, flips and optional draw order', () => {
  const { draw } = fixture();
  const out = draw({
    ...emptyAiz2BossView(),
    parts: [
      { sheet: 'end-boss', frame: 9, x: 1010, y: 210, order: 0x300 },
      { sheet: 'boss-explosion', frame: 4, x: 1020, y: 220, vflip: true },
      { sheet: 'end-boss', frame: 99, x: 1010, y: 210 },
    ],
  });
  assert.deepEqual(out.map(s => [s.baseTileId, s.x, s.y, s.vflip]), [
    [EXPLOSION + 4, 20, 12, true],
    [BOSS + 9, 10, 10, false],
  ]);
});

test('the sprite list stops at 80 pieces', () => {
  const { draw } = fixture();
  const bombs = Array.from({ length: 100 }, (_, i) => ({ x: 1000 + (i % 30) * 8, y: 250 }));
  assert.equal(draw({ ...emptyAiz2BossView(), bombs }).length, 80);
});

test('line 1 takes the ship, small ship, boss or Knuckles palette and the hit flash', () => {
  const { renderer } = fixture();
  const base = AIZ2_BOSS_PALETTE_LINE * 16;
  const palette = () => new Uint16Array(64).fill(0x0aaa);
  const apply = (view: Partial<Aiz2BossView>) => {
    const p = palette();
    renderer.applyPalette(p, { ...emptyAiz2BossView(), ...view });
    return p;
  };
  const untouched = palette();
  renderer.applyPalette(untouched, undefined);
  assert.ok(untouched.every(c => c === 0x0aaa));
  assert.ok(apply({}).every(c => c === 0x0aaa));
  const ship = apply({ paletteLine1: 'ship' });
  assert.deepEqual([ship[base - 1], ship[base], ship[base + 15], ship[base + 16]], [0x0aaa, 0x0020, 0x0020, 0x0aaa]);
  const small = apply({ paletteLine1: 'small-ship' });
  assert.deepEqual([small[base], small[base + 1], small[base + 14], small[base + 15]], [0x0020, 0x0040, 0x0040, 0x0020]);
  assert.equal(apply({ paletteLine1: 'knuckles' })[base + 3], 0x0002);
  const light = apply({ paletteLine1: 'boss', flash: 'light' });
  assert.deepEqual([4, 7, 9, 10, 11, 13, 14].map(i => light[base + i]), Array(7).fill(0x0eee));
  assert.deepEqual([0, 5, 15].map(i => light[base + i]), [0x0200, 0x0200, 0x0200]);
  assert.equal(apply({ paletteLine1: 'boss', flash: 'normal' })[base + 4], 0x0222);
});

test('the ship bank swaps tiles while loaded and blocks only while the planes are drawn', () => {
  const { renderer } = fixture();
  const sceneTiles = new Uint8Array(2048 * 64).fill(9);
  const blockWords = new Uint16Array(1024 * 4).fill(0x1111);
  const at = AIZ2_SECONDARY_BLOCK_START * 4;
  const seen: number[][] = [];
  const draw = () => { seen.push([...blockWords.subarray(at, at + 4)]); };
  const loaded = { ...emptyAiz2BossView(), shipBankLoaded: true };
  renderer.withShipBank(blockWords, sceneTiles, loaded, draw);
  assert.deepEqual(seen.at(-1), [0x01fc, 0x01fd, 0x01fc, 0x01fd]);
  assert.ok(blockWords.every(word => word === 0x1111));
  assert.equal(sceneTiles[AIZ2_SECONDARY_TILE_START * 64], 7);
  assert.equal(sceneTiles[(AIZ2_SECONDARY_TILE_START + 2) * 64], 9);
  renderer.withShipBank(blockWords, sceneTiles, emptyAiz2BossView(), draw);
  assert.deepEqual(seen.at(-1), [0x1111, 0x1111, 0x1111, 0x1111]);
  assert.ok(sceneTiles.every(px => px === 9));
  renderer.withShipBank(blockWords, sceneTiles, undefined, draw);
  assert.equal(seen.length, 3);
});

function mountedRom(): Uint8Array {
  const files = readdirSync('/rom').filter(name => /\.(bin|gen|md)$/i.test(name)).map(name => join('/rom', name));
  const combined = files.find(path => statSync(path).size === COMBINED_SIZE);
  return combined ? new Uint8Array(readFileSync(combined)) : assembleRom(files
    .filter(path => statSync(path).size === CARTRIDGE_SIZE)
    .map(path => new Uint8Array(readFileSync(path))));
}

// Só contagens e coordenadas de tela: nenhum byte da ROM vai para a saída do teste.
test('mounted ROM: the real boss sheets draw on screen inside the extra tile range', { skip: !existsSync('/rom') }, () => {
  const rom = mountedRom();
  const v: Aiz2BossVisuals = { sprites: readAiz2BossSprites(rom), tables: readAiz2BossTables(rom) };
  const count = aiz2BossTileCount(v);
  const tiles = new Uint8Array((FIRST + count) * 64);
  const renderer = new Aiz2BossSprites(v, tiles, FIRST);
  const draw = (view: Aiz2BossView) => {
    const out: SpriteDefinition[] = [];
    renderer.append(out, view, 18560, 300);
    return out;
  };
  const inRange = (out: SpriteDefinition[]) => out.every(s => s.baseTileId >= FIRST && s.baseTileId < FIRST + count);
  const body = draw({ ...emptyAiz2BossView(), boss: { x: 18744, y: 464, frame: 0, facingLeft: true, eggmanFrame: 0 } });
  assert.ok(body.length > 1 && inRange(body));
  const views: Record<string, Partial<Aiz2BossView>> = {
    propeller: { ship: { cameraX: 16300, cameraY: 2600, age: 0 }, propellers: [{ x: 16316, y: 2673 }] },
    bomb: { bombs: [{ x: 18660, y: 360 }] },
    fragment0: { fragments: [{ x: 18700, y: 380, animation: 0, age: 0 }] },
    fragment1: { fragments: [{ x: 18700, y: 380, animation: 1, age: 0 }] },
    tree: { trees: [{ x: 300, priority: 0x280 }] },
    smallShip: { smallShip: { x: 200, y: 216 } },
  };
  for (const [name, view] of Object.entries(views)) {
    const out = draw({ ...emptyAiz2BossView(), ...view });
    assert.ok(out.length > 0 && inRange(out), name);
  }
  const palette = new Uint16Array(64);
  renderer.applyPalette(palette, { ...emptyAiz2BossView(), paletteLine1: 'boss', flash: 'light' });
  assert.ok(palette.subarray(AIZ2_BOSS_PALETTE_LINE * 16, AIZ2_BOSS_PALETTE_LINE * 16 + 16).some(c => c !== 0));
});
