// Leitores da ROM, recursos visuais e objetos por zona e ato.
import { loadAngelIslandAct2 } from '../src/original/aiz2-level.ts';
import { HCZ1_MUSIC_ID, loadHydrocityAct1 } from '../src/original/hcz1-level.ts';
import { AIZ2_MUSIC_ID } from './audio/gameplay-songs.ts';
import { AIZ1_MUSIC_BANK_SIZE, AIZ1_MUSIC_ROM_OFFSET } from '../src/audio/index.ts';
import type { PlaneDefinition } from '../src/core/frame/scene.ts';
import {
  PATH_SWAP_OBJECT_ID,
  createPathSwap,
  createRingManagerState,
  createStageObjectsState,
  loadRings,
  resetRingManagerState,
  resetStageObjectsState,
  setHollowTreeFrameTable,
  setRideVineTables,
  stepAttractedRings,
  stepBouncingRings,
  stepPathSwap,
  stepStageObjects,
  testRingCollisions,
  type PathSwapState,
  type RingManagerState,
  type StageObjectsState,
} from '../src/core/objects/index.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import {
  AIZ1_ANIMATED_TILES_LEFT_TILE,
  AIZ1_ANIMATED_TILES_TOTAL_COUNT,
} from '../src/original/animated-tiles.ts';
import { parseHollowTreeFrames } from '../src/original/hollow-tree.ts';
import { loadAngelIslandAct1, type AngelIslandLevel } from '../src/original/level.ts';
import { extractAiz1ObjectAssets, type Aiz1ObjectAssets } from '../src/original/level-objects.ts';
import { parseRideVineTables, type RideVineRomTables } from '../src/original/ride-vine-tables.ts';
import {
  applyTreeChunkSwap,
  applyTreeReveal,
  restoreTreeChunks,
  snapshotTreeChunks,
} from '../src/original/tree-reveal.ts';
import {
  Aiz1WaterfallPalette,
  parseWaterfallPaletteRom,
  type WaterfallPaletteCycleRom,
} from '../src/original/waterfall-palette.ts';
import {
  WATER_PALETTE_COLORS,
  WATER_PALETTE_ROM_OFFSET,
  parseWaterPalette,
} from './video/water-palette.ts';

export type StageId = 'aiz1' | 'aiz2' | 'hcz1';

export const STAGE_IDS: readonly StageId[] = ['aiz1', 'aiz2', 'hcz1'];

export interface StagePoint {
  readonly x: number;
  readonly y: number;
}

/** Where a stage's music bank sits inside the verified ROM image. */
export interface StageMusic {
  readonly id?: number;
  readonly romOffset: number;
  readonly bankSize: number;
}

/** ROM-derived data of the loaded stage. Fields stay undefined when a reader fails (synthetic fallback). */
export interface StageAssets {
  level: AngelIslandLevel | undefined;
  objectAssets: Aiz1ObjectAssets | undefined;
  /** 54 Sonic frames of the hollow tree spiral. */
  hollowTreeFrames: Uint8Array | undefined;
  /** Ride vine pose tables, parsed apart so a mismatch never blocks the level. */
  rideVineTables: RideVineRomTables | undefined;
  /** Underwater palette (docs/specs/level/aiz1-water-palette-split.md). */
  waterPaletteRom: Uint16Array | undefined;
  /** Waterfall CRAM palette cycle tables (AnPal_AIZ1). */
  waterfallRomTables: WaterfallPaletteCycleRom | undefined;
}

export function createStageAssets(): StageAssets {
  return {
    level: undefined,
    objectAssets: undefined,
    hollowTreeFrames: undefined,
    rideVineTables: undefined,
    waterPaletteRom: undefined,
    waterfallRomTables: undefined,
  };
}

export function clearStageAssets(assets: StageAssets): void {
  assets.level = undefined;
  assets.objectAssets = undefined;
  assets.hollowTreeFrames = undefined;
  assets.rideVineTables = undefined;
  assets.waterPaletteRom = undefined;
  assets.waterfallRomTables = undefined;
}

export interface StageDefinition {
  readonly id: StageId;
  readonly zone: number;
  readonly act: number;
  /** False while the stage is only prepared (its ROM readers are not written yet). */
  readonly loadable: boolean;
  /** Stage that follows the end-of-act sign, when there is one. */
  readonly next: StageId | undefined;
  readonly statusMessage: string;
  readonly fallbackStart: StagePoint;
  readonly music: StageMusic | undefined;
  readonly backgroundColorIndex: number;
  /** Level layout and object art; must run first because everything else depends on the level. */
  readonly loadLevel: ((image: Uint8Array, assets: StageAssets) => void) | undefined;
  /** Remaining ROM tables (hollow tree, vines, water, waterfall). */
  readonly loadExtras: ((image: Uint8Array, assets: StageAssets) => void) | undefined;
  /** Fills plane B and its per-line scroll for the stage background. */
  readonly scrollBackground:
    | ((level: AngelIslandLevel, planeB: PlaneDefinition, camX: number, camY: number, animTick: number) => void)
    | undefined;
}

function loadAiz1Level(image: Uint8Array, assets: StageAssets): void {
  const level = loadAngelIslandAct1(image);
  assets.level = level;
  assets.objectAssets = extractAiz1ObjectAssets(image, level.tiles);
}

function loadAiz1Extras(image: Uint8Array, assets: StageAssets): void {
  assets.hollowTreeFrames = parseHollowTreeFrames(image);
  try {
    assets.rideVineTables = parseRideVineTables(image);
  } catch {
    assets.rideVineTables = undefined;
  }
  assets.waterPaletteRom =
    image.byteLength >= WATER_PALETTE_ROM_OFFSET + WATER_PALETTE_COLORS * 2
      ? parseWaterPalette(image)
      : undefined;
  assets.waterfallRomTables = parseWaterfallPaletteRom(image);
}

// AIZ1 jungle background positioning (docs/specs/level/layout.md:157-185):
// camY_BG = camY >> 1, and camX_BG relative to jungle start (0x1300) with wrap.
function scrollAiz1Background(
  level: AngelIslandLevel,
  planeB: PlaneDefinition,
  camX: number,
  camY: number,
  animTick: number,
): void {
  const camY_BG = camY >> 1;
  const camX_BG = camX >= 0x1300 ? (((camX - 0x1300) * 7) >> 4) : 0;
  level.populatePlaneWindow(planeB, camX_BG, camY_BG, 'bg');
  for (let y = 0; y < planeB.hscroll.length; y++) {
    const worldY_BG = camY_BG + y;
    if (worldY_BG < 0x0100) {
      planeB.hscroll[y] = (planeB.hscroll[y] ?? 0) - (((animTick >> 2) + (y >> 3)) & 0x1ff);
    } else if (worldY_BG < 0x0180) {
      planeB.hscroll[y] = (planeB.hscroll[y] ?? 0) + ((camX_BG >> 2) & 0x1ff);
    }
  }
}

export const AIZ1_STAGE: StageDefinition = {
  id: 'aiz1',
  zone: 0,
  act: 0,
  loadable: true,
  next: 'aiz2',
  statusMessage: 'Angel Island Zone Ato 1 em execução! Use as setas para mover e espaço/Z/X/C para pular.',
  fallbackStart: { x: 152, y: 152 },
  music: { romOffset: AIZ1_MUSIC_ROM_OFFSET, bankSize: AIZ1_MUSIC_BANK_SIZE },
  // VDP Reg $8720: Line 2 Color 0 backdrop.
  backgroundColorIndex: 32,
  loadLevel: loadAiz1Level,
  loadExtras: loadAiz1Extras,
  scrollBackground: scrollAiz1Background,
};

export const AIZ2_STAGE: StageDefinition = {
  id: 'aiz2',
  zone: 0,
  act: 1,
  loadable: true,
  next: undefined,
  statusMessage: 'Angel Island Zone Ato 2',
  fallbackStart: { x: 6304, y: 1242 },
  music: { id: AIZ2_MUSIC_ID, romOffset: AIZ1_MUSIC_ROM_OFFSET, bankSize: AIZ1_MUSIC_BANK_SIZE },
  backgroundColorIndex: 32,
  loadLevel(image, assets) {
    const level = loadAngelIslandAct2(image);
    assets.level = level;
    assets.waterPaletteRom = level.waterPalette;
    assets.objectAssets = extractAiz1ObjectAssets(image, level.tiles);
  },
  loadExtras(image, assets) {
    assets.rideVineTables = parseRideVineTables(image);
  },
  scrollBackground(level, plane, camX, camY) {
    level.populatePlaneWindow(plane, camX, camY, 'bg');
  },
};

// Posição do fundo provisória: Y = 400 + floor((camY - 1552) / 4) (docs/specs/level/hcz1.md, eventos de
// tela, item 1) e X linear. A paralaxe por faixa e a deformação junto à linha d'água ficam para outro lote.
function scrollHcz1Background(level: AngelIslandLevel, plane: PlaneDefinition, camX: number, camY: number): void {
  level.populatePlaneWindow(plane, camX, 400 + Math.floor((camY - 1552) / 4), 'bg');
}

export const HCZ1_STAGE: StageDefinition = {
  id: 'hcz1',
  zone: 1,
  act: 0,
  loadable: true,
  next: undefined,
  statusMessage: 'Hydrocity Zone Ato 1',
  fallbackStart: { x: 640, y: 32 },
  music: { id: HCZ1_MUSIC_ID, romOffset: AIZ1_MUSIC_ROM_OFFSET, bankSize: AIZ1_MUSIC_BANK_SIZE },
  backgroundColorIndex: 0,
  loadLevel(image, assets) {
    const level = loadHydrocityAct1(image);
    assets.level = level;
    assets.waterPaletteRom = level.waterPalette;
    assets.objectAssets = extractAiz1ObjectAssets(image, level.tiles);
  },
  loadExtras: undefined,
  scrollBackground: scrollHcz1Background,
};

export const STAGE_DEFINITIONS: Readonly<Record<StageId, StageDefinition>> = {
  aiz1: AIZ1_STAGE,
  aiz2: AIZ2_STAGE,
  hcz1: HCZ1_STAGE,
};

/** Rótulo curto do seletor de fase. */
export const STAGE_LABELS: Readonly<Record<StageId, string>> = {
  aiz1: 'Angel Island Ato 1',
  aiz2: 'Angel Island Ato 2',
  hcz1: 'Hydrocity Ato 1',
};

export const DEFAULT_STAGE_ID: StageId = 'aiz1';

/**
 * Reads the level and every stage table from the verified ROM into `assets`. `between` runs after the
 * level loads and before the remaining tables, so the shell can read its own ROM data in the original order.
 */
export function loadStageAssets(
  definition: StageDefinition,
  image: Uint8Array,
  assets: StageAssets,
  between: () => void,
): void {
  if (!definition.loadable || definition.loadLevel === undefined) return;
  definition.loadLevel(image, assets);
  between();
  definition.loadExtras?.(image, assets);
}

/** Mutable stage actors: rings, objects, path swaps and the hollow tree layout bookkeeping. */
export interface StageRuntime {
  readonly ringManager: RingManagerState;
  readonly stageObjects: StageObjectsState;
  readonly treeClosedChunks: ReturnType<typeof snapshotTreeChunks> | undefined;
  pathSwaps: PathSwapState[];
  treeLayoutVersion: number;
  waterfallCycler: Aiz1WaterfallPalette | undefined;
}

export function createStageRuntime(assets: StageAssets): StageRuntime {
  const { level, objectAssets, hollowTreeFrames, rideVineTables } = assets;
  const stageObjects = createStageObjectsState(level !== undefined ? level.objects : [], objectAssets?.collapseData);
  if (hollowTreeFrames !== undefined) {
    setHollowTreeFrameTable(stageObjects.hollowTree, hollowTreeFrames);
  }
  if (rideVineTables !== undefined) {
    setRideVineTables(stageObjects.rideVine, rideVineTables);
  }
  return {
    ringManager: createRingManagerState(),
    stageObjects,
    // Closed trunk chunks, restored on restart (the reveal swaps them in the shared layout).
    treeClosedChunks: level !== undefined && hollowTreeFrames !== undefined ? snapshotTreeChunks(level) : undefined,
    pathSwaps: [],
    treeLayoutVersion: 0,
    waterfallCycler: undefined,
  };
}

/** Puts rings, objects, path swaps and the waterfall palette back to the stage start. */
export function resetStageRuntime(runtime: StageRuntime, assets: StageAssets, startX: number, startY: number): void {
  const level = assets.level;
  if (level !== undefined && runtime.treeClosedChunks !== undefined) {
    restoreTreeChunks(level, runtime.treeClosedChunks);
    runtime.treeLayoutVersion = 0;
  }
  resetRingManagerState(runtime.ringManager);
  // Ring index 0 in AIZ1_Rings ROM table is a (0,0) sentinel header entry
  if (level !== undefined && level.rings[0]?.x === 0 && level.rings[0]?.y === 0) {
    runtime.ringManager.ringStatusTable[0] = 255;
  }
  resetStageObjectsState(runtime.stageObjects);
  runtime.waterfallCycler = assets.waterfallRomTables && new Aiz1WaterfallPalette(assets.waterfallRomTables);
  if (level === undefined) {
    runtime.pathSwaps = [];
    return;
  }
  runtime.pathSwaps = level.objects
    .filter((obj) => obj.id === PATH_SWAP_OBJECT_ID)
    .map((obj) => {
      const renderFlags = (obj.hflip ? 1 : 0) | (obj.vflip ? 2 : 0) | 4;
      return createPathSwap(obj.x, obj.y, obj.subtype, renderFlags, startX, startY);
    });
}

/** Steps the path swap triggers for one frame, after the player moved. */
export function stepPathSwaps(runtime: StageRuntime, coreState: CoreState): void {
  const { pathSwaps } = runtime;
  // Step authentic path swap triggers (docs/specs/objects/path-swap.md)
  for (let i = 0; i < pathSwaps.length; i++) {
    const ps = pathSwaps[i];
    if (ps !== undefined) {
      stepPathSwap(ps, coreState, 0, coreState.cameraXPos);
    }
  }
}

/** Steps rings and stage/scenery objects for one frame; camX and camY are the camera the frame started from. */
export function stepRingsAndObjects(
  runtime: StageRuntime,
  coreState: CoreState,
  level: AngelIslandLevel,
  animTick: number,
  camX: number,
  camY: number,
): void {
  const { ringManager, stageObjects } = runtime;
  loadRings(ringManager, level.rings, camX);
  testRingCollisions(ringManager, level.rings, coreState, 0);
  stepAttractedRings(ringManager, coreState, 0);
  stepBouncingRings(ringManager, coreState, level, 0);
  stepStageObjects(stageObjects, coreState, camX, camY, animTick, 0, ringManager, level);
}

/**
 * Hollow tree reveal (aiz-hollow-tree.md): the engine counts bands and stages; the shell applies the
 * chunk swaps to the shared layout (collision reads the same array) and rewrites the plane A tiles.
 */
export function applyHollowTreeReveal(runtime: StageRuntime, level: AngelIslandLevel, camX: number, camY: number): void {
  const tree = runtime.stageObjects.hollowTree;
  if (tree.layoutVersion !== runtime.treeLayoutVersion) {
    applyTreeChunkSwap(level, tree.revealStage);
    if (tree.revealStage >= 4) level.clearFgTileOverrides();
    runtime.treeLayoutVersion = tree.layoutVersion;
  }
  if (tree.revealCounter !== 0 && tree.revealStage < 4) {
    applyTreeReveal(level, tree.revealCounter, camY & ~0x0f, camX);
  }
}

/** Animated tiles (palm foliage and waterfall, docs/specs/level/animated-tiles.md) and the waterfall palette cycle. */
export function stepStageAnimation(
  runtime: StageRuntime,
  level: AngelIslandLevel,
  combinedTiles: Uint8Array,
  camX: number,
): void {
  const animatedUpdated = level.updateAnimatedTiles(2, false);
  if (animatedUpdated) {
    const startByte = AIZ1_ANIMATED_TILES_LEFT_TILE * 64;
    const endByte = (AIZ1_ANIMATED_TILES_LEFT_TILE + AIZ1_ANIMATED_TILES_TOTAL_COUNT) * 64;
    combinedTiles.set(level.tiles.subarray(startByte, endByte), startByte);
  }
  runtime.waterfallCycler?.step(level.palette, camX);
}
