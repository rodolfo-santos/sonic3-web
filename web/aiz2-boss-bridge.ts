// Ponte entre a rotina do chefe de AIZ2 em src/core/ (9A) e a extração/renderização/áudio
// da camada web (9B): carga das tabelas da ROM, projeção por quadro e fila de efeitos/músicas.
import { positionToPixel } from '../src/core/fixed/index.ts';
import {
  BOMB_OFF,
  PROPELLER_BACK_X,
  PROPELLER_FRAME_DELAY,
  PROPELLER_FRONT_X,
  PROPELLER_Y,
  SHIP_BOMBING,
  SHIP_SMALL_ACCEL,
  SHIP_SMALL_DECEL,
  SMALL_SHIP_Y,
  aiz2ShipCameraX,
  aiz2SmallShipX,
  isAiz2TreeVisible,
} from '../src/core/objects/aiz2-bomber-ship.ts';
import {
  R_BOSS_APPEAR,
  R_BOSS_VANISH,
  aiz2BossPixelX,
  aiz2BossPixelY,
  isAiz2BossFlashLight,
  releaseAiz2BossResults,
} from '../src/core/objects/aiz2-end-boss.ts';
import {
  AIZ2_BOSS_CUE_RING_SIZE,
  AIZ2_BOSS_DEBRIS_COUNT,
  AIZ2_MAX_BOMBS,
  AIZ2_MAX_FRAGMENTS,
  AIZ2_MAX_TREES,
  drainAiz2BossCues,
  isAiz2BossActive,
  type Aiz2BossState,
} from '../src/core/state/aiz2-boss-state.ts';
import {
  AIZ2_FRAGMENT_ANIMS,
  AIZ2_FRAGMENT_COUNT,
  fragmentAnimIndex,
  loadAiz2BombScript,
  loadAiz2ExplosionFragments,
  loadAiz2SwayTable,
  loadAiz2TreeScript,
  setAiz2FragmentAnimation,
  type Aiz2BossTables,
} from '../src/core/state/aiz2-boss-tables.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import { AIZ2_BOSS_HIDDEN_FRAME } from '../src/original/aiz2-boss-sprites.ts';
import { AIZ2_BOSS_CUE_RESTORE_MUSIC } from './aiz2-boss-audio.ts';
import type { Aiz2BossHooks, Aiz2BossPaletteLine, Aiz2BossPart, Aiz2BossView } from './aiz2-boss-view.ts';
import type { Aiz2BossVisuals } from './video/aiz2-boss-sprites.ts';

const SCRIPT_TERMINATOR = 0xffff;
const BOSS_EXPLOSION_FRAME_COUNT = 6;
const TREE_DEFAULT_PRIORITY = 0x280;

function encodeWordPairs(
  entries: readonly { readonly a: number; readonly b: number; readonly signedB?: boolean }[],
): Uint8Array {
  const bytes = new Uint8Array(entries.length * 4 + 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!;
    view.setUint16(i * 4, entry.a);
    if (entry.signedB) view.setInt16(i * 4 + 2, entry.b);
    else view.setUint16(i * 4 + 2, entry.b);
  }
  view.setUint16(entries.length * 4, SCRIPT_TERMINATOR);
  return bytes;
}

function encodeTimelineSteps(timeline: readonly number[]): { frames: number[]; delays: number[] } {
  const frames: number[] = [];
  const delays: number[] = [];
  for (const frame of timeline) {
    if (frames.length > 0 && frames[frames.length - 1] === frame) {
      delays[delays.length - 1] = (delays[delays.length - 1] ?? 0) + 1;
    } else {
      frames.push(frame);
      delays.push(0);
    }
  }
  return { frames, delays };
}

/** Copia as tabelas e timelines lidas da ROM em `visuals` para `tables` no núcleo. */
export function loadAiz2BossTablesFromVisuals(tables: Aiz2BossTables, visuals: Aiz2BossVisuals): void {
  loadAiz2SwayTable(tables, visuals.tables.shipSwing);

  const bombBytes = encodeWordPairs(
    visuals.tables.bombScript.map((entry) => ({ a: entry.delay, b: entry.x, signedB: true })),
  );
  loadAiz2BombScript(tables, bombBytes);

  const fragBytes = new Uint8Array(AIZ2_FRAGMENT_COUNT * 8);
  const fragView = new DataView(fragBytes.buffer);
  for (let i = 0; i < AIZ2_FRAGMENT_COUNT; i++) {
    const entry = visuals.tables.fragments[i];
    if (entry === undefined) continue;
    const base = i * 8;
    fragView.setInt16(base, entry.dx);
    fragView.setInt16(base + 2, entry.dy);
    fragView.setUint16(base + 4, entry.animation);
    fragView.setUint16(base + 6, entry.delay);
  }
  loadAiz2ExplosionFragments(tables, fragBytes);

  const treeBytes = encodeWordPairs(
    visuals.tables.treeScript.map((entry) => ({ a: entry.threshold, b: entry.priority })),
  );
  loadAiz2TreeScript(tables, treeBytes);

  for (let anim = 0; anim < AIZ2_FRAGMENT_ANIMS; anim++) {
    const timeline = visuals.sprites.fragmentTimelines[anim];
    if (timeline === undefined || timeline.length === 0) continue;
    const { frames, delays } = encodeTimelineSteps(timeline);
    setAiz2FragmentAnimation(tables, anim, frames, delays);
  }
}

function resolvePaletteLine1(state: Aiz2BossState): Aiz2BossPaletteLine | undefined {
  if (state.cutscenePaletteLoaded !== 0) return 'knuckles';
  if (state.bossPaletteLoaded !== 0) return 'boss';
  if (state.shipPalette === 2) return 'small-ship';
  if (state.shipPalette === 1) return 'ship';
  return undefined;
}

function computeFragmentAge(state: Aiz2BossState, tables: Aiz2BossTables, index: number): number {
  if ((state.fragDelay[index] ?? 0) >= 0) return -1;
  const anim = state.fragAnim[index] ?? 0;
  const step = state.fragStep[index] ?? 0;
  let age = 0;
  for (let s = 0; s < step; s++) {
    age += (tables.fragmentAnimDelay[fragmentAnimIndex(anim, s)] ?? 0) + 1;
  }
  const stepDelay = tables.fragmentAnimDelay[fragmentAnimIndex(anim, step)] ?? 0;
  return age + Math.max(0, stepDelay - (state.fragTimer[index] ?? 0));
}

/** Constrói a visão de renderização do chefe de AIZ2 para o quadro atual do núcleo. */
export function buildAiz2BossView(core: CoreState): Aiz2BossView | undefined {
  if (core.currentZone !== 0 || core.currentAct !== 1) return undefined;
  const state = core.aiz2Boss;
  if (!isAiz2BossActive(state)) return undefined;
  const tables = core.aiz2BossTables;

  const isBombing = state.shipPhase === SHIP_BOMBING;
  const paletteLine1 = resolvePaletteLine1(state);
  const flash = state.flashing !== 0 ? (isAiz2BossFlashLight(state) ? 'light' : 'normal') : undefined;

  const ship = isBombing
    ? {
      cameraX: aiz2ShipCameraX(state),
      cameraY: state.shipCamY,
      age: state.propellerFrame * (PROPELLER_FRAME_DELAY + 1) + Math.max(0, PROPELLER_FRAME_DELAY - state.propellerTimer),
    }
    : undefined;

  const propellers = isBombing && state.propellersActive !== 0
    ? [{ x: PROPELLER_FRONT_X, y: PROPELLER_Y }, { x: PROPELLER_BACK_X, y: PROPELLER_Y }]
    : [];

  const bombs: { readonly x: number; readonly y: number }[] = [];
  for (let i = 0; i < AIZ2_MAX_BOMBS; i++) {
    if ((state.bombPhase[i] ?? BOMB_OFF) === BOMB_OFF) continue;
    bombs.push({ x: state.bombWorldX[i] ?? 0, y: positionToPixel(state.bombYPos[i] ?? 0) });
  }

  const fragments: { readonly x: number; readonly y: number; readonly animation: number; readonly age: number }[] = [];
  for (let i = 0; i < AIZ2_MAX_FRAGMENTS; i++) {
    if ((state.fragActive[i] ?? 0) === 0) continue;
    fragments.push({
      x: state.fragX[i] ?? 0,
      y: state.fragY[i] ?? 0,
      animation: state.fragAnim[i] ?? 0,
      age: computeFragmentAge(state, tables, i),
    });
  }

  const trees: { readonly x: number; readonly priority: number }[] = [];
  for (let i = 0; i < AIZ2_MAX_TREES; i++) {
    if (!isAiz2TreeVisible(state, i)) continue;
    trees.push({ x: state.treeX[i] ?? 0, priority: state.treePriority[i] ?? TREE_DEFAULT_PRIORITY });
  }

  const smallShip = state.shipPhase === SHIP_SMALL_DECEL || state.shipPhase === SHIP_SMALL_ACCEL
    ? { x: aiz2SmallShipX(state), y: SMALL_SHIP_Y }
    : undefined;

  const boss = state.bossRoutine >= R_BOSS_APPEAR && state.bossRoutine <= R_BOSS_VANISH
    ? {
      x: aiz2BossPixelX(state),
      y: aiz2BossPixelY(state),
      frame: state.hidden !== 0 ? AIZ2_BOSS_HIDDEN_FRAME : state.mappingFrame,
      facingLeft: state.facingLeft !== 0,
      ...(state.topChildActive !== 0 && state.hidden === 0 ? { eggmanFrame: 0 } : {}),
      highPriority: state.highPriority !== 0,
    }
    : undefined;

  const parts: Aiz2BossPart[] = [];
  for (let i = 0; i < AIZ2_BOSS_DEBRIS_COUNT; i++) {
    if ((state.debrisActive[i] ?? 0) === 0) continue;
    parts.push({
      sheet: 'boss-explosion',
      frame: (state.debrisFrame[i] ?? 0) % BOSS_EXPLOSION_FRAME_COUNT,
      x: positionToPixel(state.debrisXPos[i] ?? 0),
      y: positionToPixel(state.debrisYPos[i] ?? 0),
    });
  }

  return {
    shipBankLoaded: isBombing,
    ...(paletteLine1 !== undefined ? { paletteLine1 } : {}),
    ...(flash !== undefined ? { flash } : {}),
    ...(ship !== undefined ? { ship } : {}),
    propellers,
    bombs,
    fragments,
    trees,
    ...(smallShip !== undefined ? { smallShip } : {}),
    ...(boss !== undefined ? { boss } : {}),
    parts,
  };
}

/** Cria os ganchos `Aiz2BossHooks` que ligam `game-session.ts` e `AudioBridge` a `core.aiz2Boss`. */
export function createAiz2BossHooks(): Aiz2BossHooks {
  const cueScratch = new Uint8Array(AIZ2_BOSS_CUE_RING_SIZE);
  let seenMusicRestores = 0;

  return {
    view(core: CoreState): Aiz2BossView | undefined {
      return buildAiz2BossView(core);
    },
    drainCues(core: CoreState, out: number[]): void {
      const count = drainAiz2BossCues(core.aiz2Boss, cueScratch);
      for (let i = 0; i < count; i++) out.push(cueScratch[i] ?? 0);
      if (core.aiz2Boss.musicRestoreRequests < seenMusicRestores) {
        seenMusicRestores = 0;
      }
      while (seenMusicRestores < core.aiz2Boss.musicRestoreRequests) {
        out.push(AIZ2_BOSS_CUE_RESTORE_MUSIC);
        seenMusicRestores++;
      }
    },
    resultsRequested(core: CoreState): boolean {
      return core.aiz2Boss.awaitingResults !== 0;
    },
    finishResults(core: CoreState): void {
      releaseAiz2BossResults(core.aiz2Boss);
    },
  };
}
