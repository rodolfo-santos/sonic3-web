// Turns frame-to-frame changes in the engine state into BGM and SFX events for the Web Audio player.
// The engine only counts and flags; the shell decides which cue plays (docs/specs/audio/*).
import { drainAiz1MinibossCues, type Aiz1MinibossState } from '../src/core/objects/aiz1-miniboss.ts';
import type { AnimScriptPlayer } from '../src/original/dplc-sprites.ts';
import type { RingManagerState, StageObjectsState } from '../src/core/objects/index.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import {
  CHARACTER_TAILS,
  CUE_SFX_BOSS_HIT, CUE_SFX_EXPLODE, CUE_SFX_FLAMETHROWER, CUE_SFX_MISSILE_EXPLODE,
  CUE_SFX_MISSILE_THROW, CUE_SFX_PROJECTILE, CUE_SFX_SIGNPOST,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_UNDERWATER,
} from '../src/core/state/types.ts';
import { HCZ1_MUSIC_ID } from '../src/original/hcz1-level.ts';
import { AIZ2_MUSIC_ID, readGameplaySongs } from './audio/gameplay-songs.ts';
import { AIZ2_BOSS_EFFECT_IDS, routeAiz2BossCues } from './aiz2-boss-audio.ts';
import type { Aiz2BossHooks } from './aiz2-boss-view.ts';
import {
  findSoundDriverData,
  readCollapseSound,
  readSfxSoundById,
  type EffectTrack,
  readSuperTransformSound,
  readTailsFlyTiredSound,
  readTailsFlyingSound,
} from './audio/collapse.ts';
import { Aiz1BgmPlayer } from './audio/bgm-player.ts';
import type { StageMusic } from './stage-loader.ts';

/**
 * Tails flight SFX cadence (docs/specs/player/tails.md §5):
 * fires every 16 frames at phase 8 (((levelFrameCounter + 8) & 0x0f) === 0) while Tails
 * is actively flying outside water (playerDoubleJumpFlag > 0, routine < 4).
 */
export function tailsFlightSfxCue(coreState: CoreState): 'flying' | 'tired' | undefined {
  if (coreState.playerCharacterId(0) !== CHARACTER_TAILS) return undefined;
  if (coreState.playerRoutine(0) >= 4) return undefined;
  if (coreState.playerDoubleJumpFlag(0) <= 0) return undefined;
  if ((coreState.playerStatus(0) & STATUS_UNDERWATER) !== 0) return undefined;
  if (((coreState.levelFrameCounter + 8) & 0x0f) !== 0) return undefined;
  return coreState.playerDoubleJumpProperty(0) > 0 ? 'flying' : 'tired';
}

/** Builds the BGM/SFX player from the music bank of the verified ROM (undefined when the image is too small). */
export function createBgmPlayer(image: Uint8Array, music: StageMusic | undefined): Aiz1BgmPlayer | undefined {
  if (music === undefined || image.byteLength < music.romOffset + music.bankSize) return undefined;
  const driver = findSoundDriverData(image);
  const effects = new Map<number, readonly EffectTrack[]>();
  const ids = new Set([CUE_SFX_PROJECTILE, CUE_SFX_MISSILE_EXPLODE, CUE_SFX_FLAMETHROWER,
    CUE_SFX_MISSILE_THROW, CUE_SFX_BOSS_HIT, CUE_SFX_EXPLODE, CUE_SFX_SIGNPOST, ...AIZ2_BOSS_EFFECT_IDS]);
  for (const id of ids) {
    const tracks = readSfxSoundById(image, driver, id);
    if (tracks) effects.set(id, tracks);
  }
  const player = new Aiz1BgmPlayer(
    image.subarray(music.romOffset, music.romOffset + music.bankSize),
    readGameplaySongs(image, driver),
    readCollapseSound(image, driver),
    effects.get(CUE_SFX_MISSILE_THROW),
    readTailsFlyingSound(image, driver),
    readTailsFlyTiredSound(image, driver),
    readSuperTransformSound(image, driver),
    effects,
  );
  if (music.id === AIZ2_MUSIC_ID && !player.selectAiz2()) return undefined;
  // Sem o tema da Hydrocity a fase fica muda, nunca cai na música de Angel Island.
  if (music.id === HCZ1_MUSIC_ID && !player.selectHcz1()) return undefined;
  return player;
}

export class AudioBridge {
  private readonly getBgm: () => Aiz1BgmPlayer | undefined;
  private readonly shieldPlayer: AnimScriptPlayer | undefined;
  private readonly bossCues: number[] = [];

  // Values captured before the frame steps, compared with the state after it.
  private wasInvincible = false;
  private prevSpinDashFlag = 0;
  private prevSpinDashCounter = 0;
  private prevJumping = 0;
  private prevAnim = 0;
  private prevDoubleJumpFlag = 0;
  private prevInstaTimer = 0;
  private prevRoutine = 0;
  private prevRingCount = 0;
  private prevLifeCount = 0;
  private prevWaterEntered = 0;
  private prevAirLeft = 0;
  private prevYVel = 0;
  private prevRingSfx = 0;
  private prevObjRingSfx = 0;
  private prevSpringSfx = 0;
  private prevPopSfx = 0;
  private prevMissileThrow = 0;
  private prevCollapseSfx = 0;
  private prevBubbleSfx = 0;
  private prevSuperTransformFrames = 0;
  private rockBroke = false;
  private cueBatch = new Uint8Array(0);
  private lastRestoreRequest = 0;

  private afterMiniboss(state: Aiz1MinibossState, bgm: Aiz1BgmPlayer | undefined): void {
    if (this.cueBatch.length !== state.cueBuffer.length) this.cueBatch = new Uint8Array(state.cueBuffer.length);
    const count = drainAiz1MinibossCues(state, this.cueBatch);
    for (let i = 0; i < count; i++) bgm?.playMinibossCue(this.cueBatch[i]!);
    if (state.musicRestoreRequests !== this.lastRestoreRequest && state.musicRestoreRequests !== 0) {
      bgm?.restoreEncounterMusic();
    }
    this.lastRestoreRequest = state.musicRestoreRequests;
  }

  /** `shieldPlayer` is animated by the Bubble Shield bounce cues, so the cue sets its animation too. */
  constructor(getBgm: () => Aiz1BgmPlayer | undefined, shieldPlayer: AnimScriptPlayer | undefined) {
    this.getBgm = getBgm;
    this.shieldPlayer = shieldPlayer;
  }

  /** Snapshot of everything the cues compare; call right before `stepPlayerFrame`. */
  capture(coreState: CoreState, ringManager: RingManagerState, stageObjects: StageObjectsState): void {
    this.wasInvincible = (coreState.playerStatusSecondary(0) & STATUS2_INVINCIBLE) !== 0;
    this.prevSpinDashFlag = coreState.playerSpinDashFlag(0);
    this.prevSpinDashCounter = coreState.playerSpinDashCounter(0);
    this.prevJumping = coreState.playerJumping(0);
    this.prevAnim = coreState.playerAnim(0);
    this.prevDoubleJumpFlag = coreState.playerDoubleJumpFlag(0);
    this.prevInstaTimer = coreState.instaShieldTimer;
    this.prevRoutine = coreState.playerRoutine(0);
    this.prevRingCount = coreState.ringCount;
    this.prevLifeCount = coreState.lifeCount;
    this.prevWaterEntered = coreState.waterEnteredCounter;
    this.prevAirLeft = coreState.playerAirLeft(0);
    this.prevYVel = coreState.playerYVel(0);
    this.prevRingSfx = ringManager.sfxRingCount;
    this.prevObjRingSfx = stageObjects.ringSfxCount;
    this.prevSpringSfx = stageObjects.springSfxCount;
    this.prevPopSfx = stageObjects.popSfxCount;
    this.prevMissileThrow = stageObjects.missileThrowSfxCount;
    this.prevCollapseSfx = stageObjects.collapseSfxCount;
    this.prevBubbleSfx = stageObjects.bubbleSfxCount;
    this.prevSuperTransformFrames = coreState.superTransformFrames(0);
  }

  /** Cues owned by the stage objects; call right after `stepStageObjects`, before any respawn. */
  afterObjects(stageObjects: StageObjectsState): void {
    if (stageObjects.missileThrowSfxCount !== this.prevMissileThrow) this.getBgm()?.playMissileThrowSfx();
    this.rockBroke = stageObjects.collapseSfxCount !== this.prevCollapseSfx;
  }

  /** Music cues, sequencer steps and every player/object SFX of the frame. */
  afterFrame(
    coreState: CoreState,
    ringManager: RingManagerState,
    stageObjects: StageObjectsState,
    animTick: number,
    miniboss?: Aiz1MinibossState,
    aiz2Boss?: Pick<Aiz2BossHooks, 'drainCues'>,
  ): void {
    const bgm = this.getBgm();
    if (miniboss) this.afterMiniboss(miniboss, bgm);
    if (aiz2Boss) routeAiz2BossCues(aiz2Boss, coreState, bgm, this.bossCues);
    // Apply music cues after player and monitor updates, before the first note of this frame.
    bgm?.updateGameplayMusic(
      this.wasInvincible,
      (coreState.playerStatusSecondary(0) & STATUS2_INVINCIBLE) !== 0,
      coreState.playerAirLeft(0),
      coreState.drownCountdownNumber,
      false,
      coreState.superTransformFrames(0) > 0 || coreState.superSonicKnuxFlag(0) !== 0,
    );
    bgm?.stepFrame();
    if ((coreState.playerStatusSecondary(0) & STATUS2_SPEED_SHOES) !== 0 && (animTick & 3) === 0) {
      bgm?.stepFrame();
    }
    if (ringManager.sfxRingCount > this.prevRingSfx || stageObjects.ringSfxCount > this.prevObjRingSfx) {
      bgm?.playRingSfx((ringManager.sfxRingChannel & 1) === 1);
    }
    const nextSpinDashFlag = coreState.playerSpinDashFlag(0);
    const nextSpinDashCounter = coreState.playerSpinDashCounter(0);
    if (
      nextSpinDashFlag !== 0 &&
      (this.prevSpinDashFlag === 0 || nextSpinDashCounter > this.prevSpinDashCounter)
    ) {
      bgm?.playSpinDashSfx(nextSpinDashCounter);
    } else if (this.prevSpinDashFlag !== 0 && nextSpinDashFlag === 0 && coreState.playerRoutine(0) < 4) {
      bgm?.sfx_Release();
    }
    if (this.prevJumping === 0 && coreState.playerJumping(0) === 1) {
      bgm?.sfx_Jump();
    }
    if (this.prevAnim !== 4 && coreState.playerAnim(0) === 4) {
      bgm?.sfx_Skid();
    }
    if (stageObjects.springSfxCount > this.prevSpringSfx) {
      bgm?.playSpringSfx();
    }
    if (stageObjects.popSfxCount > this.prevPopSfx) {
      bgm?.playPopSfx();
    }
    if (this.rockBroke) {
      bgm?.playCollapseSfx();
    }
    if (stageObjects.bubbleSfxCount > this.prevBubbleSfx) {
      bgm?.playBreatheSfx();
    }

    // sfx_SuperTransform plays once on the edge where the transformation animation starts
    // (sonic3k.asm:23547@73de97c), i.e. when the transform timer leaves zero.
    if (this.prevSuperTransformFrames === 0 && coreState.superTransformFrames(0) > 0) {
      bgm?.playSuperTransformSfx();
    }

    const characterId = coreState.playerCharacterId(0);
    const nextStatus2 = coreState.playerStatusSecondary(0);
    const nextDoubleJumpFlag = coreState.playerDoubleJumpFlag(0);
    if (characterId !== CHARACTER_TAILS && this.prevDoubleJumpFlag === 0 && nextDoubleJumpFlag === 1) {
      if ((nextStatus2 & STATUS2_FIRE_SHIELD) !== 0) {
        bgm?.playFireDashSfx();
      } else if ((nextStatus2 & STATUS2_LIGHTNING_SHIELD) !== 0) {
        bgm?.playLightningJumpSfx();
      } else if ((nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0) {
        bgm?.playBubbleBounceSfx();
        if (this.shieldPlayer !== undefined) this.shieldPlayer.anim = 1;
      }
    }
    if (this.prevInstaTimer === 0 && coreState.instaShieldTimer > 0) {
      bgm?.playInstaShieldSfx();
    }
    if (
      characterId !== CHARACTER_TAILS &&
      (nextStatus2 & STATUS2_BUBBLE_SHIELD) !== 0 &&
      this.prevDoubleJumpFlag === 1 &&
      nextDoubleJumpFlag === 0 &&
      coreState.playerJumping(0) === 1 &&
      this.prevYVel > 0 &&
      coreState.playerYVel(0) < 0
    ) {
      bgm?.playBubbleBounceSfx();
      if (this.shieldPlayer !== undefined) this.shieldPlayer.anim = 2;
    }

    const flightCue = tailsFlightSfxCue(coreState);
    if (flightCue === 'flying') {
      bgm?.playTailsFlyingSfx();
    } else if (flightCue === 'tired') {
      bgm?.playTailsFlyTiredSfx();
    }

    const nextRoutine = coreState.playerRoutine(0);
    if (this.prevRoutine < 4 && nextRoutine === 4) {
      if (this.prevRingCount > 0 && coreState.ringCount === 0) {
        bgm?.playRingLossSfx();
      } else {
        bgm?.playHurtSfx();
      }
    } else if (this.prevRoutine < 6 && nextRoutine === 6) {
      bgm?.playDeathSfx();
    } else if (this.prevRoutine < 8 && nextRoutine === 8 && (coreState.deathSfxKind === 3 || coreState.drownSubPhase === 1)) {
      bgm?.playDrownSfx();
    }

    if (coreState.waterEnteredCounter !== this.prevWaterEntered) {
      bgm?.playSplashSfx();
    }
    const nextAirLeft = coreState.playerAirLeft(0);
    if (nextAirLeft < this.prevAirLeft && (nextAirLeft === 25 || nextAirLeft === 20 || nextAirLeft === 15)) {
      bgm?.playAirDingSfx();
    }
    if (coreState.lifeCount > this.prevLifeCount) {
      bgm?.playExtraLifeJingle();
    }
  }
}
