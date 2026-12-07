// Builds the SceneFrame the canvas presenter draws: plane A/B windows, the VRAM-sized tile buffer,
// sprites, the water palette split and the overlay effects. Buffers are allocated once per game.
import { positionToPixel } from '../src/core/fixed/index.ts';
import type { PlaneDefinition, SceneFrame, SpriteDefinition } from '../src/core/frame/scene.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import { CHARACTER_KNUCKLES, CHARACTER_TAILS, STATUS_FACING_LEFT } from '../src/core/state/types.ts';
import type { AngelIslandLevel } from '../src/original/level.ts';
import { AIZ1_OBJECT_ART_TILES, VRAM_TOTAL_TILES } from '../src/original/level-objects.ts';
import { buildSonicSprites } from '../src/original/sonic-sprites.ts';
import { TAILS_VRAM_TILES } from '../src/original/tails-sprites.ts';
import type { PlayerFrameSelector } from './player-frame.ts';
import type { RomSession } from './rom-session.ts';
import { SceneEffects, type EffectsArtAvailability } from './scene-effects.ts';
import { SpriteAssembler, type StageFrameInput } from './scene-sprites.ts';
import type { StageDefinition, StageRuntime } from './stage-loader.ts';
import type { CanvasPresenter } from './video/canvas.ts';
import type { SuperSonicPaletteCycle } from './video/super-sonic-palette.ts';
import { minibossTileCount } from './video/miniboss-sprites.ts';
import { Aiz2BossSprites, aiz2BossTileCount } from './video/aiz2-boss-sprites.ts';
import type { GhostArt } from './video/ghost.ts';
import {
  WATER_NO_SPLIT,
  WATER_PALETTE_COLORS,
  mergeWaterPalette,
  waterSplit,
} from './video/water-palette.ts';

const SONIC_BASE_TILE = AIZ1_OBJECT_ART_TILES.PLAYER_1;

function createPlane(): PlaneDefinition {
  return {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224),
    vscroll: new Int16Array(20),
  };
}

export interface SceneRendererOptions {
  readonly coreState: CoreState;
  readonly session: RomSession;
  readonly level: AngelIslandLevel | undefined;
  readonly runtime: StageRuntime;
  readonly definition: StageDefinition;
  readonly selector: PlayerFrameSelector;
  /** Ghost art when Ghost is the chosen character. */
  readonly art: GhostArt | undefined;
  readonly sonicPaletteCycle: SuperSonicPaletteCycle | undefined;
}

export class SceneRenderer {
  readonly effects = new SceneEffects();
  readonly sprites: SpriteAssembler | undefined;
  private readonly planeA = createPlane();
  private readonly planeB = createPlane();
  // Full 2048-tile Mega Drive VRAM tile buffer: level + object PLC art + active Sonic tiles at $0680
  private readonly levelTiles: Uint8Array;
  private readonly combinedTiles: Uint8Array;
  private scene: SceneFrame | undefined;

  private readonly customPalette: Uint16Array | undefined;
  private readonly surfacePalette: Uint16Array;
  private readonly waterMerged: Uint16Array;
  private readonly waterSwap: { line: number; palette: Uint16Array };
  private readonly waterSwaps: { line: number; palette: Uint16Array }[];
  private readonly effectsArt: EffectsArtAvailability;

  private readonly options: SceneRendererOptions;

  constructor(options: SceneRendererOptions) {
    this.options = options;
    const { level, session, art } = options;
    this.levelTiles = level !== undefined ? level.tiles : new Uint8Array(64 * 64);
    const minibossTiles = session.minibossVisuals ? minibossTileCount(session.minibossVisuals) : 0;
    // A arte do chefe de AIZ2 só entra no buffer da cena da AIZ2, depois da arte do Fire Breath.
    const bossVisuals = options.definition.id === 'aiz2' && level !== undefined ? session.aiz2BossVisuals : undefined;
    const bossTiles = bossVisuals ? aiz2BossTileCount(bossVisuals) : 0;
    this.combinedTiles = new Uint8Array((VRAM_TOTAL_TILES + minibossTiles + bossTiles) * 64);
    const objectAssets = session.stage.objectAssets;
    if (objectAssets !== undefined) {
      this.combinedTiles.set(objectAssets.vramTiles, 0);
    } else {
      this.combinedTiles.set(
        this.levelTiles.subarray(0, Math.min(this.levelTiles.length, this.combinedTiles.length)),
        0,
      );
    }
    this.customPalette = art ? new Uint16Array(WATER_PALETTE_COLORS + 16) : undefined;
    this.surfacePalette = this.customPalette ?? new Uint16Array(WATER_PALETTE_COLORS);
    this.waterMerged = new Uint16Array(this.surfacePalette.length);
    this.waterSwap = { line: 0, palette: this.waterMerged };
    this.waterSwaps = [this.waterSwap];
    this.effectsArt = {
      hasOverlayArt: session.overlayArt !== undefined,
      hasInvincibilityArt: session.invincibilityArt !== undefined,
      hasWaterPalette: session.stage.waterPaletteRom !== undefined,
    };
    this.sprites = level !== undefined
      ? new SpriteAssembler(
        options.coreState,
        options.runtime.stageObjects,
        options.runtime.ringManager,
        level,
        session,
        this.combinedTiles,
        options.selector,
        bossVisuals && new Aiz2BossSprites(bossVisuals, this.combinedTiles, VRAM_TOTAL_TILES + minibossTiles),
      )
      : undefined;
  }

  /** The tile buffer animated tiles are written into. */
  get tiles(): Uint8Array {
    return this.combinedTiles;
  }

  /** Draws the last rendered scene (and its overlays) onto the canvas. */
  present(presenter: CanvasPresenter): void {
    if (this.scene === undefined) return;
    presenter.present(this.scene, this.effects.hasActive ? this.effects.state : undefined);
  }

  /** Scene of the real AIZ1 level for the frame the engine just stepped. */
  renderStage(frame: StageFrameInput): void {
    const { coreState, level, runtime, definition } = this.options;
    if (level === undefined || this.sprites === undefined) return;
    const { camX, camY, animTick } = frame;

    // Update Foreground (Plane A) and Background (Plane B). Durante o bombardeio da AIZ2 o plano B é a
    // nave: o layout do primeiro plano visto pela segunda câmera, com o banco secundário trocado.
    const boss = frame.aiz2Boss;
    const drawPlanes = () => {
      level.populatePlaneWindow(this.planeA, camX, camY, 'fg');
      if (boss?.ship !== undefined && this.sprites?.aiz2Boss !== undefined) {
        level.populatePlaneWindow(this.planeB, boss.ship.cameraX, boss.ship.cameraY, 'fg');
      } else {
        definition.scrollBackground?.(level, this.planeB, camX, camY, animTick);
      }
    };
    const bossSprites = this.sprites.aiz2Boss;
    if (bossSprites !== undefined) bossSprites.withShipBank(level.blockWords, this.combinedTiles, boss, drawPlanes);
    else drawPlanes();

    // Assemble scene sprites in strict hardware priority order (max 80 pieces).
    const sprites = this.sprites.assemble(frame);

    this.effects.update(
      coreState,
      runtime.stageObjects,
      this.effectsArt,
      animTick,
      camX,
      camY,
      frame.playerPixelX,
      frame.playerPixelY,
      frame.facingLeft,
    );

    this.scene = this.composeStageScene(level, frame, sprites);
  }

  /** Synthetic scene used when the ROM level could not be read (or no ROM-derived art exists). */
  renderFallback(activeInputMask: number): { playerPixelX: number; playerPixelY: number; camX: number; facingLeft: boolean } {
    const { coreState, selector, art } = this.options;
    const { planeA, planeB, combinedTiles, customPalette } = this;
    const character = coreState.playerCharacterId(0);
    const session = this.options.session;
    const bodyPalette = character === CHARACTER_KNUCKLES ? session.knucklesAssets?.normalPalette
      : character === CHARACTER_TAILS ? session.tailsAssets?.normalPalette : undefined;
    const playerPixelX = positionToPixel(coreState.playerXPos(0));
    const playerPixelY = positionToPixel(coreState.playerYPos(0));
    const camX = playerPixelX - 152;
    const facingLeft = (coreState.playerStatus(0) & STATUS_FACING_LEFT) !== 0;

    for (let y = 0; y < 224; y++) {
      planeA.hscroll[y] = -camX;
      planeB.hscroll[y] = (-(camX >> 2) + ((y >> 2) & 0x7f));
    }
    this.effects.hasActive = false;

    let syntheticSprites: SpriteDefinition[];
    let usesCombinedTiles = false;
    if (art && customPalette) {
      const active = selector.select(facingLeft, activeInputMask)!;
      combinedTiles.set(active.frame.tiles, SONIC_BASE_TILE * 64);
      syntheticSprites = buildSonicSprites(active.frame, 152, playerPixelY, active.hFlip,
        SONIC_BASE_TILE, active.vFlip);
      const powered = coreState.superTransformFrames(0) > 0 || coreState.superSonicKnuxFlag(0) !== 0;
      customPalette.set(powered ? art.superPalette : art.normalPalette, WATER_PALETTE_COLORS);
      usesCombinedTiles = true;
    } else if (bodyPalette !== undefined) {
      const active = selector.select(facingLeft, activeInputMask);
      if (active !== undefined) {
        combinedTiles.set(active.frame.tiles, SONIC_BASE_TILE * 64);
        syntheticSprites = buildSonicSprites(
          active.frame,
          152,
          playerPixelY,
          active.hFlip,
          SONIC_BASE_TILE,
          active.vFlip,
        );
        if (active.tail !== undefined && active.tail.frame.pieces.length > 0) {
          combinedTiles.set(active.tail.frame.tiles, TAILS_VRAM_TILES.PLAYER_2_TAIL * 64);
          syntheticSprites.push(
            ...buildSonicSprites(
              active.tail.frame,
              152,
              playerPixelY,
              active.tail.hFlip,
              TAILS_VRAM_TILES.PLAYER_2_TAIL,
              active.tail.vFlip,
            ),
          );
        }
        this.surfacePalette.set(bodyPalette, 0);
        usesCombinedTiles = true;
      } else {
        syntheticSprites = [];
      }
    } else {
      syntheticSprites = [{
        x: 152,
        y: playerPixelY,
        widthTiles: 1,
        heightTiles: 1,
        baseTileId: 4,
        palette: 1,
        hflip: facingLeft,
        vflip: false,
        priority: true,
      }];
    }

    this.scene = {
      tiles: usesCombinedTiles ? combinedTiles : this.levelTiles,
      palette: this.surfacePalette,
      planeA,
      planeB,
      sprites: syntheticSprites,
      backgroundColorIndex: 0,
      spriteLimits: true,
    };
    return { playerPixelX, playerPixelY, camX, facingLeft };
  }

  private composeStageScene(level: AngelIslandLevel, frame: StageFrameInput, sprites: SpriteDefinition[]): SceneFrame {
    const { camY, miniboss } = frame;
    const { coreState, session, art, sonicPaletteCycle, definition } = this.options;
    const { customPalette, surfacePalette, waterMerged, waterSwap, waterSwaps } = this;
    const knuckles = coreState.playerCharacterId(0) === CHARACTER_KNUCKLES ? session.knucklesAssets : undefined;
    // O ajuste de três cores do Knuckles na água da HCZ1 não está lido ainda: ali vale a paleta da fase.
    const knucklesWater = definition.id === 'hcz1' ? undefined : knuckles?.waterPalettes[definition.id];
    const waterPaletteRom = knucklesWater ?? session.stage.waterPaletteRom;

    const powered = coreState.superTransformFrames(0) > 0 || coreState.superSonicKnuxFlag(0) !== 0;
    sonicPaletteCycle?.tick(powered);
    surfacePalette.set(level.palette);
    if (knuckles) surfacePalette.set(knuckles.normalPalette);
    let scenePalette = surfacePalette;
    if (art && customPalette) {
      customPalette.set(powered ? art.superPalette : art.normalPalette, WATER_PALETTE_COLORS);
      waterMerged.set(powered ? art.superPalette : art.alternatePalette, WATER_PALETTE_COLORS);
    }
    let sceneSwaps: typeof waterSwaps | undefined;
    const { waterActive } = coreState as CoreState & { waterActive?: boolean | number };
    if (waterPaletteRom !== undefined && (definition.id === 'aiz1' || (waterActive ?? true)) && coreState.waterLevel > 0) {
      const split = waterSplit(coreState.waterLevel, camY);
      if (split.fullScreen) {
        mergeWaterPalette(surfacePalette, waterPaletteRom, waterMerged, true);
        scenePalette = waterMerged;
      } else if (split.line !== WATER_NO_SPLIT) {
        mergeWaterPalette(surfacePalette, waterPaletteRom, waterMerged, definition.id === 'aiz2');
        waterSwap.line = split.line;
        sceneSwaps = waterSwaps;
      }
    }

    sonicPaletteCycle?.apply(surfacePalette, waterMerged);
    this.sprites?.miniboss?.applyPalette(surfacePalette, miniboss);
    this.sprites?.miniboss?.applyPalette(waterMerged, miniboss);
    this.sprites?.aiz2Boss?.applyPalette(surfacePalette, frame.aiz2Boss);
    this.sprites?.aiz2Boss?.applyPalette(waterMerged, frame.aiz2Boss);

    return {
      tiles: this.combinedTiles,
      palette: scenePalette,
      ...(sceneSwaps !== undefined ? { paletteSwaps: sceneSwaps } : {}),
      planeA: this.planeA,
      planeB: this.planeB,
      sprites,
      backgroundColorIndex: definition.backgroundColorIndex,
      spriteLimits: true,
    };
  }
}
