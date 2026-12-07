import assert from 'node:assert/strict';
import test from 'node:test';
import { pixelToPosition } from '../src/core/fixed/index.ts';
import {
  BOMB_ARMED,
  PROPELLER_BACK_X,
  PROPELLER_FRONT_X,
  PROPELLER_Y,
  SHIP_BOMBING,
  SHIP_SMALL_ACCEL,
  SMALL_SHIP_Y,
  TREES_SPAWNING,
} from '../src/core/objects/aiz2-bomber-ship.ts';
import {
  R_BOSS_APPEAR,
  R_BOSS_ENTRY,
  armAiz2FlameBoss,
} from '../src/core/objects/aiz2-end-boss.ts';
import { pushAiz2BossCue } from '../src/core/state/aiz2-boss-state.ts';
import { fragmentAnimIndex } from '../src/core/state/aiz2-boss-tables.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import { CUE_SFX_BOSS_HIT } from '../src/core/state/types.ts';
import { AIZ2_BOSS_HIDDEN_FRAME } from '../src/original/aiz2-boss-sprites.ts';
import { AIZ2_BOSS_CUE_RESTORE_MUSIC } from './aiz2-boss-audio.ts';
import { buildAiz2BossView, createAiz2BossHooks, loadAiz2BossTablesFromVisuals } from './aiz2-boss-bridge.ts';
import type { Aiz2BossVisuals } from './video/aiz2-boss-sprites.ts';

function fakeVisuals(): Aiz2BossVisuals {
  const art = (tileCount: number) => ({ tileCount, tiles: new Uint8Array(tileCount * 64), compressedSize: 1 });
  const frames = (count: number) => Array.from({ length: count }, (_, frameId) => ({ frameId, pieces: [] }));
  return {
    sprites: {
      art: { boss: art(4), bomber: art(4), shipBank: { art: art(1), blockWords: new Uint16Array(4), blockCount: 1 } },
      treeArt: art(1),
      robotnikArt: art(1),
      explosionArt: art(1),
      propellerFrames: frames(4),
      propellerCycle: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3],
      bombExplodeFrames: frames(12),
      fragmentTimelines: [
        [0, 0, 1, 2, 2, 2, 3, 4],
        [6, 7, 7, 8, 9, 10, 11],
      ],
      treeFrames: frames(1),
      smallShipFrames: frames(1),
      endBossFrames: frames(56),
      robotnikFrames: frames(4),
      explosionFrames: frames(6),
      flashNormal: new Uint16Array(7),
      flashLight: new Uint16Array(7).fill(0x0eee),
      endBossBase: { palette: 1, priority: false, order: 0x280 },
      robotnikBase: { palette: 0, priority: true, order: 0x280 },
      explosionBase: { palette: 0, priority: false, order: 0x080 },
    },
    tables: {
      shipPalette: new Uint16Array(16).fill(0x0200),
      smallShipPalette: new Uint16Array(14).fill(0x0400),
      shipSwing: Uint8Array.from({ length: 16 }, (_, i) => i + 1),
      bombScript: [
        { delay: 40, x: 16200 },
        { delay: 20, x: 16100 },
      ],
      fragments: Array.from({ length: 8 }, (_, i) => ({
        dx: -8 + i,
        dy: -4 + i,
        animation: i % 2,
        animationWord: (i % 2) << 8,
        delay: 14 - i * 2,
      })),
      treeScript: [
        { threshold: 64, priority: 0x280 },
        { threshold: 192, priority: 0x380 },
      ],
      bossPalette: new Uint16Array(16),
      knucklesCutscenePalette: new Uint16Array(16),
      bossSonicTails: { x: 0x48a0, y: 0x180, id: 0x92, subtype: 0, hflip: false, vflip: false },
      bossKnuckles: { x: 0x4120, y: 0x600, id: 0x92, subtype: 1, hflip: false, vflip: false },
      button: { x: 0x4b18, y: 0x189, id: 0x83, subtype: 0, hflip: false, vflip: false },
    },
  };
}

test('loadAiz2BossTablesFromVisuals populates scripts, fragments and run-length animations', () => {
  const core = new CoreState();
  const visuals = fakeVisuals();
  loadAiz2BossTablesFromVisuals(core.aiz2BossTables, visuals);

  assert.deepEqual([...core.aiz2BossTables.sway], Array.from({ length: 16 }, (_, i) => i + 1));
  assert.equal(core.aiz2BossTables.bombCount, 2);
  assert.equal(core.aiz2BossTables.bombWait[0], 40);
  assert.equal(core.aiz2BossTables.bombX[1], 16100);
  assert.equal(core.aiz2BossTables.fragmentDx[0], -8);
  assert.equal(core.aiz2BossTables.fragmentDelay[7], 0);
  assert.equal(core.aiz2BossTables.treeCount, 2);
  assert.equal(core.aiz2BossTables.treeThreshold[1], 192);
  assert.equal(core.aiz2BossTables.treePriority[1], 0x380);

  // Timeline 0: [0, 0, 1, 2, 2, 2, 3, 4] -> frames [0,1,2,3,4], delays [1,0,2,0,0]
  assert.equal(core.aiz2BossTables.fragmentAnimLength[0], 5);
  assert.equal(core.aiz2BossTables.fragmentAnimFrame[fragmentAnimIndex(0, 2)], 2);
  assert.equal(core.aiz2BossTables.fragmentAnimDelay[fragmentAnimIndex(0, 0)], 1);
  assert.equal(core.aiz2BossTables.fragmentAnimDelay[fragmentAnimIndex(0, 2)], 2);
  // Timeline 1: [6, 7, 7, 8, 9, 10, 11] -> frames [6,7,8,9,10,11], delays [0,1,0,0,0,0]
  assert.equal(core.aiz2BossTables.fragmentAnimLength[1], 6);
  assert.equal(core.aiz2BossTables.fragmentAnimDelay[fragmentAnimIndex(1, 1)], 1);
});

test('buildAiz2BossView stays idle outside AIZ2 and maps bomber, small ship, Flame Boss and debris', () => {
  const core = new CoreState();
  loadAiz2BossTablesFromVisuals(core.aiz2BossTables, fakeVisuals());

  // Idle outside AIZ2 or before activation returns undefined.
  core.currentZone = 0;
  core.currentAct = 0;
  assert.equal(buildAiz2BossView(core), undefined);
  core.currentAct = 1;
  assert.equal(buildAiz2BossView(core), undefined);

  // Bomber section active.
  const b = core.aiz2Boss;
  b.shipPhase = SHIP_BOMBING;
  b.shipPalette = 1;
  b.shipCamX = pixelToPosition(16120);
  b.shipCamY = 2600;
  b.propellersActive = 1;
  b.propellerFrame = 2;
  b.propellerTimer = 1; // age = 2*3 + (2-1) = 7
  b.bombPhase[0] = BOMB_ARMED;
  b.bombWorldX[0] = 17100;
  b.bombYPos[0] = pixelToPosition(510);
  b.fragActive[0] = 1;
  b.fragDelay[0] = 3;
  b.fragX[0] = 17110;
  b.fragY[0] = 515;
  b.fragActive[1] = 1;
  b.fragDelay[1] = -1;
  b.fragAnim[1] = 0;
  b.fragStep[1] = 2; // prior steps: [0,0] (2 ticks) + [1] (1 tick) = 3
  b.fragTimer[1] = 1; // stepDelay 2 -> elapsed 1 -> age = 4 (matches timeline[4] === 2)
  b.fragX[1] = 17120;
  b.fragY[1] = 520;
  b.treePhase = TREES_SPAWNING;
  b.treeActive[0] = 1;
  b.treeX[0] = 300;
  b.treePriority[0] = 0x380;

  const bomberView = buildAiz2BossView(core);
  assert.ok(bomberView !== undefined);
  assert.equal(bomberView.shipBankLoaded, true);
  assert.equal(bomberView.paletteLine1, 'ship');
  assert.deepEqual(bomberView.ship, { cameraX: 16120, cameraY: 2600, age: 7 });
  assert.deepEqual(bomberView.propellers, [
    { x: PROPELLER_FRONT_X, y: PROPELLER_Y },
    { x: PROPELLER_BACK_X, y: PROPELLER_Y },
  ]);
  assert.deepEqual(bomberView.bombs, [{ x: 17100, y: 510 }]);
  assert.deepEqual(bomberView.fragments, [
    { x: 17110, y: 515, animation: 0, age: -1 },
    { x: 17120, y: 520, animation: 0, age: 4 },
  ]);
  assert.deepEqual(bomberView.trees, [{ x: 300, priority: 0x380 }]);

  // Small escape ship drops bomber bank and advances palette.
  b.shipPhase = SHIP_SMALL_ACCEL;
  b.shipPalette = 2;
  b.smallShipX = pixelToPosition(180);
  const smallView = buildAiz2BossView(core);
  assert.equal(smallView?.shipBankLoaded, false);
  assert.equal(smallView?.paletteLine1, 'small-ship');
  assert.deepEqual(smallView?.smallShip, { x: 180, y: SMALL_SHIP_Y });
  assert.deepEqual(smallView?.propellers, []);

  // Flame Boss + flash + debris + cutscene palette precedence.
  armAiz2FlameBoss(b, core, 0x48a0, 0x180);
  b.bossRoutine = R_BOSS_APPEAR;
  b.bossPaletteLoaded = 1;
  b.hidden = 1;
  b.flashing = 1;
  b.flashTimer = 3;
  const appearView = buildAiz2BossView(core);
  assert.equal(appearView?.paletteLine1, 'boss');
  assert.equal(appearView?.flash, 'light');
  assert.equal(appearView?.boss?.frame, AIZ2_BOSS_HIDDEN_FRAME);
  assert.equal(appearView?.boss?.eggmanFrame, undefined);

  b.bossRoutine = R_BOSS_ENTRY;
  b.hidden = 0;
  b.mappingFrame = 2;
  b.topChildActive = 1;
  b.facingLeft = 0;
  b.highPriority = 1;
  b.flashTimer = 2;
  b.cutscenePaletteLoaded = 1;
  b.debrisActive[0] = 1;
  b.debrisFrame[0] = 3;
  b.debrisXPos[0] = pixelToPosition(0x4900);
  b.debrisYPos[0] = pixelToPosition(0x1b0);
  const meleeView = buildAiz2BossView(core);
  assert.equal(meleeView?.paletteLine1, 'knuckles');
  assert.equal(meleeView?.flash, 'normal');
  assert.deepEqual(meleeView?.boss, {
    x: 0x48a0,
    y: 0x180,
    frame: 2,
    facingLeft: false,
    eggmanFrame: 0,
    highPriority: true,
  });
  assert.deepEqual(meleeView?.parts, [
    { sheet: 'boss-explosion', frame: 3, x: 0x4900, y: 0x1b0 },
  ]);
});

test('createAiz2BossHooks drains cues, converts musicRestoreRequests and clears awaitingResults', () => {
  const core = new CoreState();
  const hooks = createAiz2BossHooks();

  core.aiz2Boss.awaitingResults = 1;
  assert.equal(hooks.resultsRequested?.(core), true);
  hooks.finishResults?.(core);
  assert.equal(hooks.resultsRequested?.(core), false);

  pushAiz2BossCue(core.aiz2Boss, CUE_SFX_BOSS_HIT);
  core.aiz2Boss.musicRestoreRequests = 1;
  const first: number[] = [];
  hooks.drainCues(core, first);
  assert.deepEqual(first, [CUE_SFX_BOSS_HIT, AIZ2_BOSS_CUE_RESTORE_MUSIC]);

  // Does not repeat restore without a new increment, and resets after core.reset().
  const second: number[] = [];
  hooks.drainCues(core, second);
  assert.deepEqual(second, []);

  core.reset();
  const afterReset: number[] = [];
  hooks.drainCues(core, afterReset);
  assert.deepEqual(afterReset, []);
  core.aiz2Boss.musicRestoreRequests = 1;
  const third: number[] = [];
  hooks.drainCues(core, third);
  assert.deepEqual(third, [AIZ2_BOSS_CUE_RESTORE_MUSIC]);
});
