import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  AIZ1_STAGE,
  AIZ2_STAGE,
  DEFAULT_STAGE_ID,
  HCZ1_STAGE,
  STAGE_IDS,
  STAGE_LABELS,
  STAGE_DEFINITIONS,
  clearStageAssets,
  createStageAssets,
  loadStageAssets,
  type StageDefinition,
} from './stage-loader.ts';

test('both acts are loadable and an unavailable definition skips the ROM readers', () => {
  assert.equal(DEFAULT_STAGE_ID, 'aiz1');
  assert.strictEqual(STAGE_DEFINITIONS.aiz1, AIZ1_STAGE);
  assert.strictEqual(STAGE_DEFINITIONS.aiz2, AIZ2_STAGE);
  assert.equal(AIZ1_STAGE.loadable, true);
  assert.equal(AIZ1_STAGE.next, 'aiz2');
  assert.equal(AIZ2_STAGE.loadable, true);
  assert.equal(AIZ2_STAGE.music?.id, 0x02);
  assert.equal(typeof AIZ2_STAGE.scrollBackground, 'function');

  const assets = createStageAssets();
  let betweenCalled = false;
  loadStageAssets({ ...AIZ2_STAGE, loadable: false }, new Uint8Array(16), assets, () => {
    betweenCalled = true;
  });
  assert.equal(betweenCalled, false);
});

test('loadStageAssets runs loadLevel, between hook and loadExtras in order, and clearStageAssets zeroes refs', () => {
  const order: string[] = [];
  const assets = createStageAssets();
  const fakePalette = new Uint16Array([0x0e00]);
  const definition: StageDefinition = {
    ...AIZ1_STAGE,
    loadLevel(_image, target) {
      order.push('level');
      target.waterPaletteRom = fakePalette;
    },
    loadExtras() {
      order.push('extras');
    },
  };

  loadStageAssets(definition, new Uint8Array(8), assets, () => {
    order.push('between');
    assert.strictEqual(assets.waterPaletteRom, fakePalette);
  });

  assert.deepEqual(order, ['level', 'between', 'extras']);
  clearStageAssets(assets);
  assert.equal(assets.waterPaletteRom, undefined);
});

test('HCZ1 is registered, loadable and keeps its own backdrop, music and spawn', () => {
  assert.strictEqual(STAGE_DEFINITIONS.hcz1, HCZ1_STAGE);
  assert.equal(HCZ1_STAGE.loadable, true);
  assert.equal(HCZ1_STAGE.music?.id, 0x03);
  assert.equal(HCZ1_STAGE.backgroundColorIndex, 0);
  assert.deepEqual(HCZ1_STAGE.fallbackStart, { x: 640, y: 32 });
  assert.equal(HCZ1_STAGE.next, undefined);
  for (const id of STAGE_IDS) assert.equal(STAGE_DEFINITIONS[id].id, id);
});

test('HCZ1 background uses the provisional Y of the spec and a linear X', () => {
  const calls: Array<readonly [number, number, string]> = [];
  const level = {
    populatePlaneWindow(_plane: unknown, x: number, y: number, layer: string) { calls.push([x, y, layer]); },
  };
  const scroll = HCZ1_STAGE.scrollBackground;
  assert.ok(scroll);
  for (const camY of [1552, 1556, 1555, 1548, 2000]) {
    scroll(level as never, {} as never, 300, camY, 0);
  }
  assert.deepEqual(calls.map(([x, y]) => [x, y]), [
    [300, 400], [300, 401], [300, 400], [300, 399], [300, 512],
  ]);
  assert.ok(calls.every(call => call[2] === 'bg'));
});

test('the stage picker in the page lists exactly the registered stages', () => {
  const html = readFileSync(new URL('./public/index.html', import.meta.url), 'utf8');
  const select = /<select id="stage-select"[^>]*>([\s\S]*?)<\/select>/.exec(html)?.[1] ?? '';
  const options = [...select.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)];
  assert.deepEqual(options.map(match => match[1]), [...STAGE_IDS]);
  assert.deepEqual(options.map(match => match[2]), STAGE_IDS.map(id => STAGE_LABELS[id]));
});
