// Chooses which player sprite frame to draw each logic frame: Super Sonic transformation, Ghost
// actions, or the Sonic animation set read from the ROM (docs/specs/player/sprites.md).
import { positionToPixel } from '../src/core/fixed/index.ts';
import type { StageObjectsState } from '../src/core/objects/index.ts';
import { VINE_MODE_SLIDE } from '../src/core/objects/ride-vine.ts';
import type { CoreState } from '../src/core/state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_TAILS,
  PAD_DOWN,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_UP,
  STATUS2_SLIDE_OR_CONTROL_LOCK,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../src/core/state/types.ts';
import {
  computeSlopeRenderOrientation,
  type SonicAnimationSet,
  type SonicSpriteFrame,
} from '../src/original/sonic-sprites.ts';
import {
  TAILS_ANIM_IDS,
  TAILS_KEY_FRAMES,
  createTailsBodyAnimState,
  createTailsTailAnimState,
  resetTailsBodyAnimState,
  resetTailsTailAnimState,
  stepTailsBodyAnimation,
  stepTailsTailAnimation,
  type TailsSpriteAssets,
} from '../src/original/tails-sprites.ts';
import type { KnucklesSpriteAssets } from '../src/original/knuckles-sprites.ts';
import { KnucklesAnimation } from './knuckles-frame.ts';
import { stepSonicAnimAccumulator, type SonicAnimAccumulator } from './controls.ts';
import { GhostAnimation, placeGhostFrame, type GhostArt } from './video/ghost.ts';
import { ghostAction } from './video/ghost-action.ts';
import { isSpringPose, sonicVinePose } from './video/object-visuals.ts';
import { sonicTransformationFrame } from './video/super-transformation.ts';

export interface PlayerTailFrameChoice {
  readonly frame: SonicSpriteFrame;
  readonly hFlip: boolean;
  readonly vFlip: boolean;
}

export interface PlayerFrameChoice {
  readonly frame: SonicSpriteFrame;
  readonly origin?: { x: number; y: number } | undefined;
  readonly hFlip: boolean;
  readonly vFlip: boolean;
  /** Separate Obj_Tails_Tail sprite drawn behind Tails' body (tails-sprites.md §Obj_Tails_Tail). */
  readonly tail?: PlayerTailFrameChoice | undefined;
}

/** Sonic and Tails animation sets extracted from the ROM; read on every call because they are cached per ROM. */
export interface PlayerAnimationSource {
  readonly normalSonicAnims: SonicAnimationSet | undefined;
  readonly superSonicAnims: SonicAnimationSet | undefined;
  readonly knucklesAssets?: KnucklesSpriteAssets | undefined;
  readonly tailsAssets?: TailsSpriteAssets | undefined;
}

export class PlayerFrameSelector {
  private readonly knuckles = new KnucklesAnimation();
  private idleFrames = 0;
  private crouchLookFrames = 0;
  private readonly sonicAnimAcc: SonicAnimAccumulator = { mode: '', cursor: 0, timer: 0 };
  private readonly tailsBodyAnim = createTailsBodyAnimState();
  private readonly tailsTailAnim = createTailsTailAnimState();
  private readonly coreState: CoreState;
  private readonly stageObjects: StageObjectsState;
  private readonly source: PlayerAnimationSource;
  private readonly art: GhostArt | undefined;
  private readonly ghostPlayer: GhostAnimation | undefined;

  constructor(
    coreState: CoreState,
    stageObjects: StageObjectsState,
    source: PlayerAnimationSource,
    art: GhostArt | undefined,
  ) {
    this.coreState = coreState;
    this.stageObjects = stageObjects;
    this.source = source;
    this.art = art;
    this.ghostPlayer = art ? new GhostAnimation(art) : undefined;
  }

  /** Respawn at a checkpoint: idle counter, Ghost animation, and Tails animation state restart. */
  resetForRespawn(): void {
    this.knuckles.reset();
    this.ghostPlayer?.reset();
    this.idleFrames = 0;
    resetTailsBodyAnimState(this.tailsBodyAnim);
    resetTailsTailAnimState(this.tailsTailAnim);
  }

  /** Full level restart: every animation counter returns to its start. */
  resetForRestart(): void {
    this.knuckles.reset();
    this.idleFrames = 0;
    this.crouchLookFrames = 0;
    this.ghostPlayer?.reset();
    this.sonicAnimAcc.mode = '';
    this.sonicAnimAcc.cursor = 0;
    this.sonicAnimAcc.timer = 0;
    resetTailsBodyAnimState(this.tailsBodyAnim);
    resetTailsTailAnimState(this.tailsTailAnim);
  }

  select(facingLeft: boolean, activeInputMask: number): PlayerFrameChoice | undefined {
    const { coreState, art, ghostPlayer, stageObjects, sonicAnimAcc } = this;
    if (coreState.playerCharacterId(0) === CHARACTER_KNUCKLES) {
      const assets = this.source.knucklesAssets;
      return assets && this.knuckles.select(coreState, assets, facingLeft);
    }
    if (!art && coreState.playerCharacterId(0) === CHARACTER_TAILS) {
      return this.selectTails(facingLeft, activeInputMask);
    }
    const { normalSonicAnims, superSonicAnims } = this.source;
    const transformFrames = coreState.superTransformFrames(0);
    if (!art && transformFrames > 0 && superSonicAnims) {
      const frame = sonicTransformationFrame(transformFrames, superSonicAnims);
      if (frame) return { frame, hFlip: facingLeft, vFlip: false };
    }
    if (ghostPlayer && art) {
      const vine = stageObjects.rideVine;
      const vineFrame = vine.poseFrame[0] ?? 0;
      let heldVine = -1;
      if (vineFrame) {
        for (let i = 0; i < vine.count; i++) {
          if (vine.grabbed[i * 2]) { heldVine = i; break; }
        }
      }
      const action = ghostAction(coreState, vineFrame, this.idleFrames, heldVine >= 0 && vine.mode[heldVine] === VINE_MODE_SLIDE);
      let contact: { kind: 'push' | 'grip'; x: number; y: number } | undefined;
      if (heldVine >= 0) {
        contact = { kind: 'grip', x: vine.handleX[heldVine]!, y: vine.handleY[heldVine]! };
      } else if (action === 'push' || action === 'super-push') {
        const reach = coreState.playerXRadius(0) * (facingLeft ? -1 : 1);
        contact = { kind: 'push', x: positionToPixel(coreState.playerXPos(0)) + reach,
          y: positionToPixel(coreState.playerYPos(0)) + coreState.playerYRadius(0) };
      }
      this.idleFrames = action === 'idle' || action === 'wait' ? this.idleFrames + 1 : 0;
      // The artist's crouched contact is the first dash frame. Charging advances the full sequence.
      const crouching = (action === 'dash' || action === 'super-dash') && !coreState.playerSpinDashFlag(0);
      const frame = crouching ? art.frame(`${action}-01`) : ghostPlayer.step(action);
      if (action === 'run' || action === 'walk' || action === 'super-run' || action === 'super-walk') {
        const slope = computeSlopeRenderOrientation(coreState.playerAngle(0), facingLeft);
        return { frame, hFlip: slope.hFlip, vFlip: slope.vFlip };
      }
      const origin = contact && placeGhostFrame(frame, facingLeft, contact);
      return { frame, origin, hFlip: facingLeft, vFlip: false };
    }
    const sonicAnims = coreState.superSonicKnuxFlag(0) !== 0 ? superSonicAnims : normalSonicAnims;
    if (sonicAnims === undefined) return undefined;

    const stand = sonicAnims.stand;
    const statusFlags = coreState.playerStatus(0);
    const inAir = (statusFlags & STATUS_IN_AIR) !== 0;
    const rolling = (statusFlags & STATUS_ROLLING) !== 0;
    const pushing = (statusFlags & STATUS_PUSHING) !== 0;
    const spinDash = coreState.playerSpinDashFlag(0) !== 0;
    const gVel = coreState.playerGroundVel(0);
    const absGVel = Math.abs(gVel);

    // Ride vine: the engine gives the pose frame ($90..$92 hanging, $78..$7F spinning); never the rolling ball.
    const vinePose = sonicVinePose(stageObjects.rideVine.poseFrame[0] ?? 0);
    if (vinePose !== undefined) {
      const vineFrame =
        vinePose.set === 'hang' ? sonicAnims.hang[vinePose.index] : sonicAnims.vineSpin[vinePose.index];
      if (vineFrame !== undefined) {
        this.idleFrames = 0;
        this.crouchLookFrames = 0;
        return { frame: vineFrame, hFlip: facingLeft, vFlip: false };
      }
    }

    const treeSteps = stageObjects.hollowTree;
    if ((treeSteps.mounted[0] ?? 0) !== 0 && (treeSteps.treeFrame[0] ?? 0) >= 0x69) {
      const treeFrame = sonicAnims.hollowTree[(treeSteps.treeFrame[0] ?? 0x69) - 0x69];
      if (treeFrame !== undefined) {
        this.idleFrames = 0;
        this.crouchLookFrames = 0;
        return { frame: treeFrame, hFlip: facingLeft, vFlip: false };
      }
    }

    const routine = coreState.playerRoutine(0);
    const anim = coreState.playerAnim(0);
    if (routine === 8 || anim === 0x17) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      sonicAnimAcc.mode = 'drown';
      return { frame: sonicAnims.drown, hFlip: facingLeft, vFlip: false };
    }
    if (routine === 6 || anim === 0x0b) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      sonicAnimAcc.mode = 'death';
      return { frame: sonicAnims.death, hFlip: facingLeft, vFlip: false };
    }
    if ((routine === 4 || anim === 0x1a || anim === 0x1b) && sonicAnims.hurt.length > 0) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'hurt', sonicAnims.hurt.length, 9);
      return { frame: sonicAnims.hurt[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }
    if (anim === 0x15) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      sonicAnimAcc.mode = 'breathe';
      return { frame: sonicAnims.breathe, hFlip: facingLeft, vFlip: false };
    }
    if (isSpringPose(anim, inAir, rolling, coreState.playerYVel(0)) && sonicAnims.spring.length > 0) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'spring', sonicAnims.spring.length, 4);
      return { frame: sonicAnims.spring[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // Spin dash charging ($86..$8B)
    if (spinDash && sonicAnims.spindash.length > 0) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'spindash', sonicAnims.spindash.length, 0);
      return { frame: sonicAnims.spindash[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // Airborne or rolling ($96..$9A) with incremental speed-based timer
    if (rolling || (inAir && (statusFlags & STATUS_ROLL_JUMP) !== 0)) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      if (sonicAnims.roll.length > 0) {
        const rollTimer = Math.max(0, Math.floor((0x0400 - absGVel) / 0x0100));
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'roll', sonicAnims.roll.length, rollTimer);
        return { frame: sonicAnims.roll[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }
    if (inAir) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      if (sonicAnims.walk.length > 0) {
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'air', sonicAnims.walk.length, 3);
        return { frame: sonicAnims.walk[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }

    // Pushing wall ($B6..$B9)
    if (pushing && sonicAnims.push.length > 0) {
      this.idleFrames = 0;
      this.crouchLookFrames = 0;
      const pushTimer = Math.max(0, Math.floor((0x0800 - absGVel) / 0x0040));
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'push', sonicAnims.push.length, pushTimer);
      return { frame: sonicAnims.push[idx] ?? stand, hFlip: facingLeft, vFlip: false };
    }

    // On ground stationary
    if (absGVel === 0) {
      if ((activeInputMask & PAD_DOWN) !== 0 && sonicAnims.duck.length > 0) {
        this.idleFrames = 0;
        sonicAnimAcc.mode = 'duck';
        const frameIdx = this.crouchLookFrames < 6 ? 0 : Math.min(1, sonicAnims.duck.length - 1);
        this.crouchLookFrames += 1;
        return { frame: sonicAnims.duck[frameIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      if ((activeInputMask & PAD_UP) !== 0 && sonicAnims.lookUp.length > 0) {
        this.idleFrames = 0;
        sonicAnimAcc.mode = 'lookup';
        const frameIdx = this.crouchLookFrames < 6 ? 0 : Math.min(1, sonicAnims.lookUp.length - 1);
        this.crouchLookFrames += 1;
        return { frame: sonicAnims.lookUp[frameIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      this.crouchLookFrames = 0;
      this.idleFrames++;
      // After 300 frames (~5s) idle, play WAIT animation ($BB..$BE) matching AniSonic05
      if (this.idleFrames >= 300 && sonicAnims.wait.length > 0) {
        sonicAnimAcc.mode = 'wait';
        const step = Math.floor((this.idleFrames - 300) / 6);
        const waitIdx =
          step < 3 ? step : 3 + ((step - 3) % Math.max(1, sonicAnims.wait.length - 3));
        return { frame: sonicAnims.wait[waitIdx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
      sonicAnimAcc.mode = 'stand';
      return { frame: stand, hFlip: facingLeft, vFlip: false };
    }

    this.idleFrames = 0;
    this.crouchLookFrames = 0;

    // Skidding: fast opposite direction held ($9D..$A0) matching SKID_THRESHOLD = $0400
    if (
      coreState.playerAnim(0) === 4 ||
      (gVel >= 0x0400 && (activeInputMask & PAD_LEFT) !== 0) ||
      (gVel <= -0x0400 && (activeInputMask & PAD_RIGHT) !== 0)
    ) {
      if (sonicAnims.skid.length > 0) {
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'skid', sonicAnims.skid.length, 3);
        return { frame: sonicAnims.skid[idx] ?? stand, hFlip: facingLeft, vFlip: false };
      }
    }

    // Slope orientation (Sonic_Ani_Slope, docs/specs/player/sprites.md:219-231)
    const slope = computeSlopeRenderOrientation(coreState.playerAngle(0), facingLeft);
    const speedTimer = Math.max(0, Math.floor((0x0800 - absGVel) / 0x0100));

    // Running (ground velocity >= 6.0 px/frame, RUN_BANKS[slopeBank])
    if (absGVel >= 0x0600) {
      const runBank = sonicAnims.runBanks[slope.slopeBank] ?? sonicAnims.run;
      if (runBank.length > 0) {
        const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'run', runBank.length, speedTimer);
        return { frame: runBank[idx] ?? stand, hFlip: slope.hFlip, vFlip: slope.vFlip };
      }
    }

    // Walking (WALK_BANKS[slopeBank])
    const walkBank = sonicAnims.walkBanks[slope.slopeBank] ?? sonicAnims.walk;
    if (walkBank.length > 0) {
      const idx = stepSonicAnimAccumulator(sonicAnimAcc, 'walk', walkBank.length, speedTimer);
      return { frame: walkBank[idx] ?? stand, hFlip: slope.hFlip, vFlip: slope.vFlip };
    }

    return { frame: stand, hFlip: facingLeft, vFlip: false };
  }

  private selectTails(facingLeft: boolean, activeInputMask: number): PlayerFrameChoice | undefined {
    const assets = this.source.tailsAssets;
    if (assets === undefined) return undefined;

    const { coreState, stageObjects, tailsBodyAnim, tailsTailAnim } = this;
    const statusFlags = coreState.playerStatus(0);
    const inAir = (statusFlags & STATUS_IN_AIR) !== 0;
    const rolling = (statusFlags & STATUS_ROLLING) !== 0;
    const pushing = (statusFlags & STATUS_PUSHING) !== 0;
    const underwater = (statusFlags & STATUS_UNDERWATER) !== 0;
    const spinDash = coreState.playerSpinDashFlag(0) !== 0;
    const doubleJumpFlag = coreState.playerDoubleJumpFlag(0);
    const doubleJumpProp = coreState.playerDoubleJumpProperty(0);
    const gVel = coreState.playerGroundVel(0);
    const absGVel = Math.abs(gVel);
    const xVel = coreState.playerXVel(0);
    const yVel = coreState.playerYVel(0);
    const routine = coreState.playerRoutine(0);
    const coreAnim = coreState.playerAnim(0);
    const reverseGravity = coreState.reverseGravityFlag !== 0;

    let animId: number;
    const vinePoseFrame = stageObjects.rideVine.poseFrame[0] ?? 0;
    if (vinePoseFrame >= 0x90 && vinePoseFrame <= 0x92) {
      animId = TAILS_ANIM_IDS.HANG2;
    } else if (vinePoseFrame >= 0x78 && vinePoseFrame <= 0x7f) {
      animId = TAILS_ANIM_IDS.ROLL;
    } else if (routine === 8 || coreAnim === TAILS_ANIM_IDS.DROWN) {
      animId = TAILS_ANIM_IDS.DROWN;
    } else if (routine === 6 || coreAnim === 0x0b || coreAnim === TAILS_ANIM_IDS.DEATH) {
      animId = TAILS_ANIM_IDS.DEATH;
    } else if (routine === 4 || coreAnim === TAILS_ANIM_IDS.HURT_A || coreAnim === TAILS_ANIM_IDS.HURT_B) {
      animId = coreAnim === TAILS_ANIM_IDS.HURT_A ? TAILS_ANIM_IDS.HURT_A : TAILS_ANIM_IDS.HURT_B;
    } else if (coreAnim === TAILS_ANIM_IDS.BUBBLE) {
      animId = TAILS_ANIM_IDS.BUBBLE;
    } else if (doubleJumpFlag > 0) {
      if (underwater) {
        if (doubleJumpProp === 0) {
          animId = TAILS_ANIM_IDS.SWIM_TIRED;
        } else if (coreAnim === TAILS_ANIM_IDS.SWIM_CARRY) {
          animId = TAILS_ANIM_IDS.SWIM_CARRY;
        } else {
          animId = yVel < 0 ? TAILS_ANIM_IDS.SWIM2 : TAILS_ANIM_IDS.SWIM;
        }
      } else if (doubleJumpProp === 0) {
        animId = TAILS_ANIM_IDS.FLY_TIRED;
      } else if (coreAnim === TAILS_ANIM_IDS.CARRY || coreAnim === TAILS_ANIM_IDS.ASCEND) {
        animId = yVel < 0 ? TAILS_ANIM_IDS.ASCEND : TAILS_ANIM_IDS.CARRY;
      } else {
        animId = yVel < 0 ? TAILS_ANIM_IDS.FLY2 : TAILS_ANIM_IDS.FLY;
      }
    } else if (isSpringPose(coreAnim, inAir, rolling, yVel)) {
      animId = TAILS_ANIM_IDS.SPRING;
    } else if (spinDash) {
      animId = TAILS_ANIM_IDS.SPINDASH;
    } else if (rolling || (inAir && (statusFlags & STATUS_ROLL_JUMP) !== 0)) {
      animId = absGVel >= 0x0600 ? TAILS_ANIM_IDS.ROLL2 : TAILS_ANIM_IDS.ROLL;
    } else if (inAir) {
      animId = TAILS_ANIM_IDS.WALK;
    } else if (pushing) {
      // Status_Push is dispatched inside the $FF locomotion branch of Animate_Tails.
      animId = TAILS_ANIM_IDS.WALK;
    } else if (absGVel === 0) {
      if ((activeInputMask & PAD_DOWN) !== 0 || coreAnim === TAILS_ANIM_IDS.DUCK) {
        animId = TAILS_ANIM_IDS.DUCK;
      } else if ((activeInputMask & PAD_UP) !== 0 || coreAnim === TAILS_ANIM_IDS.LOOK_UP) {
        animId = TAILS_ANIM_IDS.LOOK_UP;
      } else {
        animId = TAILS_ANIM_IDS.WAIT;
      }
    } else if (
      coreAnim === 4 ||
      coreAnim === TAILS_ANIM_IDS.SKID ||
      (gVel >= 0x0400 && (activeInputMask & PAD_LEFT) !== 0) ||
      (gVel <= -0x0400 && (activeInputMask & PAD_RIGHT) !== 0)
    ) {
      animId = TAILS_ANIM_IDS.SKID;
    } else {
      animId = TAILS_ANIM_IDS.WALK;
    }

    const groundPushing = !inAir && pushing;
    stepTailsBodyAnimation(tailsBodyAnim, assets.bodyScripts, {
      anim: animId,
      groundVel: gVel,
      angle: coreState.playerAngle(0),
      facingLeft,
      pushing: groundPushing,
      doubleSpeedAnim: (coreState.playerStatusSecondary(0) & STATUS2_SLIDE_OR_CONTROL_LOCK) !== 0,
      reverseGravity,
    });

    stepTailsTailAnimation(tailsTailAnim, assets.tailScripts, assets.tailAniSelection, {
      parentAnim: tailsBodyAnim.anim,
      parentMappingFrame: tailsBodyAnim.mappingFrame,
      parentXVel: xVel,
      parentYVel: yVel,
      facingLeft,
      pushing: groundPushing,
      reverseGravity,
    });

    const bodyFrame =
      assets.bodyFrames[tailsBodyAnim.mappingFrame] ?? assets.bodyFrames[TAILS_KEY_FRAMES.STAND];
    if (bodyFrame === undefined) return undefined;

    const tailFrame = assets.tailFrames[tailsTailAnim.mappingFrame];
    const tail: PlayerTailFrameChoice | undefined =
      tailFrame !== undefined && tailFrame.pieces.length > 0
        ? { frame: tailFrame, hFlip: tailsTailAnim.hFlip, vFlip: tailsTailAnim.vFlip }
        : undefined;

    return {
      frame: bodyFrame,
      hFlip: tailsBodyAnim.hFlip,
      vFlip: tailsBodyAnim.vFlip,
      ...(tail !== undefined ? { tail } : {}),
    };
  }
}
