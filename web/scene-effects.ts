// Per-frame overlay state for the canvas presenter: water tint fallback, shield auras, air bubbles,
// drowning countdown and status banners. Everything is pre-allocated and mutated in place.
import { positionToPixel } from '../src/core/fixed/index.ts';
import { MAX_STAGE_BUBBLES, type StageObjectsState } from '../src/core/objects/index.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import {
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
} from '../src/core/state/types.ts';
import type { AirBubbleSprite, BannerKind, ShieldEffectKind } from './video/effects.ts';
import { canEmitMouthBubble, MouthBubbles } from './video/mouth-bubbles.ts';

interface MutableBubbleSprite {
  x: number;
  y: number;
  radius: number;
  breathable: boolean;
}

export interface MutableEffectsState {
  waterScreenY: number | undefined;
  shield: ShieldEffectKind;
  invincible: boolean;
  shieldActionActive: boolean;
  facingLeft: boolean;
  playerScreenX: number | undefined;
  playerScreenY: number | undefined;
  bubbles: AirBubbleSprite[];
  countdownDigit: number | undefined;
  banner: BannerKind;
  tick: number;
}

/** Which ROM-derived art is loaded; when it is, a sprite or palette split replaces the canvas overlay. */
export interface EffectsArtAvailability {
  readonly hasOverlayArt: boolean;
  readonly hasInvincibilityArt: boolean;
  readonly hasWaterPalette: boolean;
}

export class SceneEffects {
  readonly state: MutableEffectsState;
  /** False in the synthetic fallback scene, which draws no overlays. */
  hasActive = false;
  readonly mouthBubbles = new MouthBubbles();
  private readonly bubblePool: MutableBubbleSprite[] = [];
  private readonly activeBubbles: AirBubbleSprite[] = [];

  constructor() {
    for (let i = 0; i < MAX_STAGE_BUBBLES; i++) {
      this.bubblePool.push({ x: 0, y: 0, radius: 2, breathable: false });
    }
    this.state = {
      waterScreenY: undefined,
      shield: 'none',
      invincible: false,
      shieldActionActive: false,
      facingLeft: false,
      playerScreenX: undefined,
      playerScreenY: undefined,
      bubbles: this.activeBubbles,
      countdownDigit: undefined,
      banner: 'none',
      tick: 0,
    };
  }

  /** Populates the overlay state for water, shields, bubbles, drowning countdown, and banners. */
  update(
    coreState: CoreState,
    stageObjects: StageObjectsState,
    art: EffectsArtAvailability,
    animTick: number,
    camX: number,
    camY: number,
    playerPixelX: number,
    playerPixelY: number,
    facingLeft: boolean,
  ): void {
    const { activeBubbles, bubblePool, state } = this;
    const nextStatus2 = coreState.playerStatusSecondary(0);
    const nextRoutine = coreState.playerRoutine(0);
    const nextDoubleJumpFlag = coreState.playerDoubleJumpFlag(0);

    activeBubbles.length = 0;
    if (stageObjects.bubbleCount > 0) {
      for (let b = 0; b < MAX_STAGE_BUBBLES; b++) {
        if ((stageObjects.bubbleActive[b] ?? 0) === 0) continue;
        const slotBubble = bubblePool[b];
        if (slotBubble === undefined) continue;
        const subtype = stageObjects.bubbleSubtype[b] ?? 0;
        const breathable = (stageObjects.bubbleBreathable[b] ?? 0) !== 0;
        slotBubble.x = positionToPixel(stageObjects.bubbleXPos[b] ?? 0) - camX;
        slotBubble.y = positionToPixel(stageObjects.bubbleYPos[b] ?? 0) - camY;
        slotBubble.breathable = breathable;
        slotBubble.radius = breathable ? 6 : subtype === 1 ? 4 : 2;
        activeBubbles.push(slotBubble);
      }
    }

    this.mouthBubbles.step(
      playerPixelX, playerPixelY, facingLeft, coreState.waterLevel,
      canEmitMouthBubble(nextRoutine, coreState.playerStatus(0), nextStatus2, coreState.superSonicKnuxFlag(0)),
    );
    this.mouthBubbles.appendVisible(activeBubbles, camX, camY);

    let activeShield: ShieldEffectKind = 'none';
    if ((nextStatus2 & STATUS2_FIRE_SHIELD) !== 0) {
      activeShield = 'fire';
    } else if ((nextStatus2 & STATUS2_LIGHTNING_SHIELD) !== 0) {
      activeShield = 'lightning';
    } else if ((nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0) {
      activeShield = art.hasOverlayArt ? 'none' : 'bubble';
    } else if (coreState.instaShieldTimer > 0) {
      activeShield = 'insta';
    }

    const drownDigit = coreState.drownCountdownNumber;
    // With the ROM water palette the split is done per scanline in the renderer;
    // the synthetic tint overlay is only a fallback when that palette is unavailable.
    state.waterScreenY =
      coreState.waterLevel > 0 && !art.hasWaterPalette ? coreState.waterLevel - camY : undefined;
    state.shield = activeShield;
    state.invincible = (nextStatus2 & STATUS2_INVINCIBLE) !== 0 && !art.hasInvincibilityArt;
    state.shieldActionActive =
      activeShield === 'insta'
        ? coreState.instaShieldTimer > 0
        : activeShield !== 'none' && nextDoubleJumpFlag === 1;
    state.facingLeft = facingLeft;
    state.playerScreenX = playerPixelX - camX;
    state.playerScreenY = playerPixelY - camY;
    state.countdownDigit = drownDigit >= 0 && drownDigit <= 5 ? drownDigit : undefined;
    state.banner =
      nextRoutine === 8 && coreState.lifeCount === 0
        ? 'game-over'
        : nextRoutine === 8 && coreState.lifeCount > 0 && coreState.routineTimer <= 60
          ? 'respawn'
          : 'none';
    state.tick = animTick;
    this.hasActive = true;
  }
}
