import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIZ1_STAGE,
  AIZ2_STAGE,
  DEFAULT_STAGE_ID,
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
