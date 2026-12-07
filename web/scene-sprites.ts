// Sprite assembly for the AIZ1 scene, in strict hardware priority order (max 80 pieces):
// foreground plants and tree bark, dash dust, the player, invincibility stars, the Bubble Shield,
// stage objects, rock fragments, rings and projectiles. Tiles that change per frame (player frame,
// dust, shield, stars, Rhinobot DPLC) are copied into the shared VRAM-sized tile buffer.
import type { Aiz1MinibossState } from '../src/core/objects/aiz1-miniboss.ts';
import { MinibossSprites } from './video/miniboss-sprites.ts';
import type { Aiz2BossSprites } from './video/aiz2-boss-sprites.ts';
import type { Aiz2BossView } from './aiz2-boss-view.ts';
import type { SpriteDefinition } from '../src/core/frame/scene.ts';
import {
  OBJECT_ID_AIZ1_TREE,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_FOREGROUND_PLANT,
  type StageObjectsState,
  type RingManagerState,
} from '../src/core/objects/index.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import {
  STATUS2_BUBBLE_SHIELD,
  STATUS2_INVINCIBLE,
} from '../src/core/state/types.ts';
import {
  AnimScriptPlayer,
  BUBBLE_SHIELD_VRAM_TILE,
  DASH_DUST_VRAM_TILE,
} from '../src/original/dplc-sprites.ts';
import { INVINCIBILITY_VRAM_TILE } from '../src/original/invincibility-art.ts';
import type { AngelIslandLevel } from '../src/original/level.ts';
import { AIZ1_OBJECT_ART_TILES, VRAM_TOTAL_TILES } from '../src/original/level-objects.ts';
import { buildSonicSprites } from '../src/original/sonic-sprites.ts';
import { TAILS_VRAM_TILES } from '../src/original/tails-sprites.ts';
import type { PlayerFrameSelector } from './player-frame.ts';
import type { RomSession } from './rom-session.ts';
import { emitStageObjectSprites, type StageSpriteContext } from './stage-object-sprites.ts';
import { appendAiz1Foreground, dashDustAnim } from './video/object-visuals.ts';
import { InvincibilityStars, STAR_PIECES, type StarSprite } from './video/invincibility-stars.ts';
import { appendProjectileSprites, appendRingSprites, appendRockFragments } from './world-sprites.ts';

/** Per-frame values shared by the sprite assembly and the overlay effects. */
export interface StageFrameInput {
  miniboss?: Readonly<Aiz1MinibossState>;
  /** Visão do chefe de AIZ2 neste quadro, quando os ganchos da rotina core estão ligados. */
  aiz2Boss?: Aiz2BossView | undefined;
  animTick: number;
  activeInputMask: number;
  camX: number;
  camY: number;
  playerPixelX: number;
  playerPixelY: number;
  facingLeft: boolean;
}

export class SpriteAssembler {
  readonly miniboss: MinibossSprites | undefined;
  readonly aiz2Boss: Aiz2BossSprites | undefined;
  readonly dustPlayer: AnimScriptPlayer | undefined;
  readonly shieldPlayer: AnimScriptPlayer | undefined;
  private readonly coreState: CoreState;
  private readonly stageObjects: StageObjectsState;
  private readonly ringManager: RingManagerState;
  private readonly level: AngelIslandLevel;
  private readonly assets: RomSession;
  private readonly combinedTiles: Uint8Array;
  private readonly selector: PlayerFrameSelector;
  private loadedBodyTiles: Uint8Array | undefined;
  private readonly objectContext: StageSpriteContext;

  // Invincibility stars: own position history (3, 6 and 9 frames back for objects 1..3).
  private readonly stars = new InvincibilityStars();
  private readonly starHistoryX = new Int32Array(16);
  private readonly starHistoryY = new Int32Array(16);
  private starHistoryHead = 0;
  private starsWereOn = false;
  private readonly starSprites: StarSprite[] = [];

  constructor(
    coreState: CoreState,
    stageObjects: StageObjectsState,
    ringManager: RingManagerState,
    level: AngelIslandLevel,
    assets: RomSession,
    combinedTiles: Uint8Array,
    selector: PlayerFrameSelector,
    aiz2Boss?: Aiz2BossSprites,
  ) {
    this.aiz2Boss = aiz2Boss;
    this.coreState = coreState;
    this.stageObjects = stageObjects;
    this.ringManager = ringManager;
    this.level = level;
    this.assets = assets;
    this.combinedTiles = combinedTiles;
    this.miniboss = assets.minibossVisuals && new MinibossSprites(assets.minibossVisuals, combinedTiles, VRAM_TOTAL_TILES);
    this.selector = selector;
    this.objectContext = { animTick: 0, stageObjects, combinedTiles, rhinobotSlotsUsed: 0 };
    const overlayArt = assets.overlayArt;
    this.dustPlayer = overlayArt !== undefined ? new AnimScriptPlayer(overlayArt.dustScripts) : undefined;
    this.shieldPlayer = overlayArt !== undefined ? new AnimScriptPlayer(overlayArt.shieldScripts) : undefined;
  }

  assemble(frame: StageFrameInput): SpriteDefinition[] {
    const { coreState, combinedTiles, stars, starHistoryX, starHistoryY, starSprites, dustPlayer, shieldPlayer } = this;
    const { stageObjects, ringManager, level } = this;
    const { overlayArt, invincibilityArt } = this.assets;
    const objectAssets = this.assets.stage.objectAssets;
    const { animTick, activeInputMask, camX, camY, playerPixelX, playerPixelY, facingLeft } = frame;
    // Player 1 body uses the 32-tile $0680..$069F bank so Tails' 22-tile walk frames never overlap
    // Obj_Tails_Tail ($06B0..$06BB) or RING ($06BC).
    const playerBaseTile = AIZ1_OBJECT_ART_TILES.PLAYER_1;
    const nextStatus2 = coreState.playerStatusSecondary(0);

    // Assemble scene sprites in strict hardware priority order (max 80 pieces):
    // 1. Foreground plants and tree bark -> 2. Sonic -> 3. Stage objects -> 4. Rings
    const sprites: SpriteDefinition[] = [];

    const sonicHighPriority = (coreState.playerArtTile(0) & 0x8000) !== 0;
    if (objectAssets !== undefined) {
      appendAiz1Foreground(sprites, stageObjects.entries, objectAssets, camX, camY, sonicHighPriority);
    }

    const invulnBlinkHidden =
      coreState.playerInvulnerabilityTimer(0) > 0 &&
      ((coreState.playerInvulnerabilityTimer(0) >> 2) & 1) === 1;
    if (overlayArt !== undefined && dustPlayer !== undefined) {
      dustPlayer.anim = dashDustAnim(
        coreState.playerSpinDashFlag(0),
        coreState.playerAirLeft(0),
        coreState.playerRoutine(0),
      );
      const dustFrame = overlayArt.dust[dustPlayer.step()];
      if (dustFrame !== undefined && dustFrame.pieces.length > 0) {
        combinedTiles.set(dustFrame.tiles, DASH_DUST_VRAM_TILE * 64);
        const dustSprites = buildSonicSprites(
          dustFrame,
          playerPixelX - camX,
          playerPixelY - camY,
          facingLeft,
          DASH_DUST_VRAM_TILE,
          false,
          sonicHighPriority,
        );
        for (let i = 0; i < dustSprites.length && sprites.length < 80; i++) {
          const sp = dustSprites[i];
          if (sp !== undefined) sprites.push(sp);
        }
      }
    }
    const active = this.selector.select(facingLeft, activeInputMask);
    if (active !== undefined) {
      const playerScreenX = (active.origin?.x ?? playerPixelX) - camX;
      const playerScreenY = (active.origin?.y ?? playerPixelY) - camY;
      // In Mega Drive SAT order (SoftwareRenderer picks the first opaque sprite pixel),
      // emit the player body BEFORE Obj_Tails_Tail so the tails render behind the body.
      if (!invulnBlinkHidden) {
        // O banco do corpo é exclusivo. Reutiliza a DPLC quando só o lado ou a posição muda.
        if (this.loadedBodyTiles !== active.frame.tiles) {
          combinedTiles.set(active.frame.tiles, playerBaseTile * 64);
          this.loadedBodyTiles = active.frame.tiles;
        }
        const bodySprites = buildSonicSprites(
          active.frame,
          playerScreenX,
          playerScreenY,
          active.hFlip,
          playerBaseTile,
          active.vFlip,
          sonicHighPriority,
        );
        for (let i = 0; i < bodySprites.length && sprites.length < 80; i++) {
          const sp = bodySprites[i];
          if (sp !== undefined) sprites.push(sp);
        }
      }
      if (active.tail !== undefined && active.tail.frame.pieces.length > 0) {
        combinedTiles.set(active.tail.frame.tiles, TAILS_VRAM_TILES.PLAYER_2_TAIL * 64);
        const tailSprites = buildSonicSprites(
          active.tail.frame,
          playerPixelX - camX,
          playerPixelY - camY,
          active.tail.hFlip,
          TAILS_VRAM_TILES.PLAYER_2_TAIL,
          active.tail.vFlip,
          sonicHighPriority,
        );
        for (let i = 0; i < tailSprites.length && sprites.length < 80; i++) {
          const sp = tailSprites[i];
          if (sp !== undefined) sprites.push(sp);
        }
      }
    }

    this.starHistoryHead = (this.starHistoryHead + 1) & 15;
    starHistoryX[this.starHistoryHead] = playerPixelX;
    starHistoryY[this.starHistoryHead] = playerPixelY;
    const starsOn = (nextStatus2 & STATUS2_INVINCIBLE) !== 0 && invincibilityArt !== undefined;
    if (starsOn && invincibilityArt !== undefined) {
      if (!this.starsWereOn) {
        stars.reset();
        starHistoryX.fill(playerPixelX);
        starHistoryY.fill(playerPixelY);
      } else {
        stars.step(facingLeft);
      }
      starSprites.length = 0;
      stars.collect(starSprites, (framesAgo) => ({
        x: starHistoryX[(this.starHistoryHead - framesAgo) & 15] ?? playerPixelX,
        y: starHistoryY[(this.starHistoryHead - framesAgo) & 15] ?? playerPixelY,
      }));
      combinedTiles.set(invincibilityArt, INVINCIBILITY_VRAM_TILE * 64);
      for (let i = 0; i < starSprites.length && sprites.length < 80; i++) {
        const st = starSprites[i];
        const piece = st !== undefined ? STAR_PIECES[st.frame] : undefined;
        if (st === undefined || piece === undefined || piece.w === 0) continue;
        sprites.push({
          x: st.cx - camX - piece.w * 4,
          y: st.cy - camY - piece.h * 4,
          widthTiles: piece.w,
          heightTiles: piece.h,
          baseTileId: INVINCIBILITY_VRAM_TILE + piece.tile,
          palette: 0,
          hflip: false,
          vflip: false,
          priority: false,
        });
      }
    }
    this.starsWereOn = starsOn;

    if (
      overlayArt !== undefined &&
      shieldPlayer !== undefined &&
      (nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0 &&
      (nextStatus2 & STATUS2_INVINCIBLE) === 0 &&
      !invulnBlinkHidden
    ) {
      const shieldFrame = overlayArt.shield[shieldPlayer.step()];
      if (shieldFrame !== undefined && shieldFrame.pieces.length > 0) {
        combinedTiles.set(shieldFrame.tiles, BUBBLE_SHIELD_VRAM_TILE * 64);
        const shieldSprites = buildSonicSprites(
          shieldFrame,
          playerPixelX - camX,
          playerPixelY - camY,
          facingLeft,
          BUBBLE_SHIELD_VRAM_TILE,
          false,
          sonicHighPriority,
        );
        for (let i = 0; i < shieldSprites.length && sprites.length < 80; i++) {
          const sp = shieldSprites[i];
          if (sp !== undefined) sprites.push(sp);
        }
      }
    }

    this.miniboss?.append(sprites, frame, frame.miniboss);
    this.aiz2Boss?.append(sprites, frame.aiz2Boss, camX, camY);
    if (objectAssets !== undefined) {
      const ctx = this.objectContext;
      ctx.animTick = animTick;
      ctx.rhinobotSlotsUsed = 0;
      for (let i = 0; i < stageObjects.entries.length && sprites.length < 80; i++) {
        const entry = stageObjects.entries[i];
        if (entry === undefined || entry.id === OBJECT_ID_FOREGROUND_PLANT || entry.id === OBJECT_ID_AIZ1_TREE ||
            (entry.id === OBJECT_ID_FLOATING_PLATFORM && !sonicHighPriority)) continue;
        emitStageObjectSprites(sprites, entry, camX, camY, objectAssets, ctx);
      }
      appendRockFragments(sprites, stageObjects, objectAssets, camX, camY);
      appendRingSprites(sprites, ringManager, level, objectAssets, animTick, camX, camY);
      appendProjectileSprites(sprites, stageObjects, objectAssets, camX, camY);
    }
    return sprites;
  }
}
