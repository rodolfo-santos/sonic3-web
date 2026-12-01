import type { CoreState } from '../src/core/state/core-state.ts';
import { STATUS_IN_AIR, STATUS_PUSHING, STATUS_ROLLING } from '../src/core/state/types.ts';
import type { KnucklesSpriteAssets } from '../src/original/knuckles-sprites.ts';
import { computeSlopeRenderOrientation } from '../src/original/sonic-sprites.ts';

// IDs, poses e cadência em docs/specs/player/knuckles-sprites.md, seção Ordem das poses.
const WALK = 0, RUN = 1, ROLL = 2, FAST_ROLL = 3, PUSH = 4, WAIT = 5;
const RELEASE = 0x21;
const LAND = 0x9c, GRIP = 0xb7, RELEASE_END = 0xcb, SLIDE = 0xcc, RISE = 0xcd;

export class KnucklesAnimation {
  private requested = -1;
  private scriptId = -1;
  private step = 0;
  private remaining = 0;
  private pose = 0;

  reset(): void {
    this.requested = -1;
  }

  private run(assets: KnucklesSpriteAssets, id: number, speed: number): number {
    if (this.requested !== id) {
      this.requested = this.scriptId = id;
      this.step = this.remaining = 0;
    }
    if (this.remaining > 0) {
      this.remaining--;
      return this.pose;
    }
    let script = assets.scripts[this.scriptId];
    if (!script) return 0;
    if (this.step >= script.frames.length) {
      switch (script.end) {
        case 'goto':
          this.scriptId = script.param;
          script = assets.scripts[this.scriptId];
          if (!script) return 0;
          this.step = 0;
          break;
        case 'loop-back':
          this.step = Math.max(0, script.frames.length - script.param);
          break;
        case 'stop':
          return this.pose;
        case 'loop':
          this.step = 0;
      }
    }
    const delay = script.header >= 0x80
      ? ((script.header === 0xfe ? 0x400 : 0x800) - speed) >> 8
      : script.header;
    this.remaining = Math.max(0, delay);
    this.pose = script.frames[this.step++] ?? 0;
    return this.pose;
  }

  select(core: CoreState, assets: KnucklesSpriteAssets, facingLeft: boolean) {
    const ability = core.playerDoubleJumpFlag(0);
    const property = core.playerDoubleJumpProperty(0);
    const mapped = core.playerMappingFrame(0);
    const anim = core.playerAnim(0);
    const status = core.playerStatus(0);
    const speed = Math.abs(core.playerGroundVel(0));
    let hFlip = facingLeft;
    let vFlip = core.reverseGravityFlag !== 0;
    let pose: number;
    switch (ability) {
      case 1: {
        const sector = ((property + 0x10) & 0xff) >> 5;
        // No extremo esquerdo o jogo espelha a pose horizontal direita.
        hFlip = sector === 4;
        pose = assets.glideTurn[hFlip ? 0 : sector] ?? 0;
        break;
      }
      case 2:
        pose = mapped === RELEASE_END ? mapped : this.run(assets, RELEASE, speed);
        break;
      case 3:
        pose = mapped === RISE ? RISE : SLIDE;
        break;
      case 4:
        pose = mapped >= GRIP && mapped <= 0xbc ? mapped : GRIP;
        break;
      case 5:
        pose = assets.climbLedge[property]?.frame ?? mapped;
        break;
      default: {
        let id = anim;
        if (core.playerMoveLock(0) && (mapped === LAND || mapped === RISE)) {
          pose = mapped;
          break;
        }
        if ((status & STATUS_ROLLING) && !core.playerSpinDashFlag(0)) {
          id = speed >= 0x600 ? FAST_ROLL : ROLL;
        } else if (anim === WALK || anim === RUN || anim === PUSH) {
          if (status & STATUS_PUSHING) id = PUSH;
          else if (anim === PUSH) id = 0x0d; // O core usa 4 também na frenagem (player/sprites.md).
          else if (!speed && !(status & STATUS_IN_AIR)) id = WAIT;
          else id = speed >= 0x600 ? RUN : WALK;
        }
        pose = this.run(assets, id, speed);
        if (id === WALK || id === RUN) {
          const slope = computeSlopeRenderOrientation(core.playerAngle(0), facingLeft);
          hFlip = slope.hFlip;
          vFlip = slope.vFlip !== vFlip;
          pose += slope.slopeBank * (assets.scripts[id]?.frames.length ?? 0);
        }
      }
    }
    if (ability !== 0 && (ability !== 2 || mapped === RELEASE_END)) this.reset();
    const frame = assets.frames[pose];
    return frame && { frame, hFlip, vFlip };
  }
}
