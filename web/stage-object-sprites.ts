// Sprite pieces of the AIZ1 stage objects (monitors, springs, badniks, vines, platforms). The engine
// owns every object's state; this module only maps that state to Mega Drive sprite pieces.
import { positionToPixel } from '../src/core/fixed/index.ts';
import type { SpriteDefinition } from '../src/core/frame/scene.ts';
import {
  MAX_VINE_LINKS,
  OBJECT_ID_BLOOMINATOR,
  OBJECT_ID_CATERKILLER_JR,
  OBJECT_ID_COLLAPSING_PLATFORM,
  OBJECT_ID_CORK_FLOOR,
  OBJECT_ID_FALLING_LOG,
  OBJECT_ID_FLOATING_PLATFORM,
  OBJECT_ID_GIANT_RIDE_VINE,
  OBJECT_ID_MONITOR,
  OBJECT_ID_MONKEY_DUDE,
  OBJECT_ID_RHINOBOT,
  OBJECT_ID_RIDE_VINE,
  OBJECT_ID_ROCK,
  OBJECT_ID_SPIKES,
  OBJECT_ID_SPRING,
  OBJECT_ID_STARPOST,
  OBJECT_ID_ZIPLINE_PEG,
  type StageObjectEntry,
  type StageObjectsState,
} from '../src/core/objects/index.ts';
import {
  AIZ1_OBJECT_ART_TILES,
  appendMappedSprites,
  type Aiz1ObjectAssets,
} from '../src/original/level-objects.ts';
import {
  MONITOR_BREAK_ANIM_FRAMES,
  VINE_ANCHOR_FRAME,
  appendMonkeyArm,
  isStageObjectHighPriority,
  monitorIconFrame,
  monitorIconRise,
  rhinobotSlotTile,
  springVisual,
  vineLinkMappingFrame,
} from './video/object-visuals.ts';

/** Per-frame state the object sprites read and the Rhinobot DPLC writes. */
export interface StageSpriteContext {
  animTick: number;
  readonly stageObjects: StageObjectsState;
  readonly combinedTiles: Uint8Array;
  /** Rhinobot VRAM slots handed out so far this frame. */
  rhinobotSlotsUsed: number;
}

export function emitStageObjectSprites(
  out: SpriteDefinition[],
  entry: StageObjectEntry,
  camX: number,
  camY: number,
  assets: Aiz1ObjectAssets,
  ctx: StageSpriteContext,
): void {
  const sx = entry.x - camX;
  const sy = entry.y - camY;
  if (sx < -96 || sx > 416 || (sy < -96 && !(entry.broken && entry.collapse)) || sy > 320) {
    return;
  }

  if (entry.explosionTimer > 0) {
    const expIdx = Math.min(4, Math.floor((20 - entry.explosionTimer) / 4));
    appendMappedSprites(
      out,
      assets.explosion[expIdx],
      sx,
      sy,
      AIZ1_OBJECT_ART_TILES.EXPLOSION,
      0,
      true,
      false,
      false,
      80,
    );
    if (
      (entry.id === OBJECT_ID_BLOOMINATOR ||
        entry.id === OBJECT_ID_RHINOBOT ||
        entry.id === OBJECT_ID_MONKEY_DUDE ||
        entry.id === OBJECT_ID_CATERKILLER_JR) &&
      out.length < 80
    ) {
      out.push({
        x: sx - 4,
        y: sy - (20 - entry.explosionTimer) * 2 - 8,
        widthTiles: 2,
        heightTiles: 2,
        baseTileId: AIZ1_OBJECT_ART_TILES.ANIMALS_1,
        palette: 0,
        hflip: false,
        vflip: false,
        priority: true,
      });
    }
  }

  switch (entry.id) {
    case OBJECT_ID_MONITOR: {
      let frameIdx = 11;
      if (!entry.broken) {
        const iconIdx = monitorIconFrame(entry.subtype);
        const step = Math.floor(ctx.animTick / 2) % 6;
        frameIdx = step === 0 ? 0 : step === 3 ? 1 : iconIdx;
      }
      appendMappedSprites(
        out,
        assets.monitor[frameIdx],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.MONITORS,
        0,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      if (entry.broken && entry.animTimer > 0) {
        // Icon child: only the first piece of the frame, rising after the break (monitor-icon.md).
        const iconFrame = assets.monitor[monitorIconFrame(entry.subtype)];
        const iconPiece = iconFrame?.pieces[0];
        if (iconFrame !== undefined && iconPiece !== undefined) {
          const rise = monitorIconRise(MONITOR_BREAK_ANIM_FRAMES - entry.animTimer);
          appendMappedSprites(
            out,
            { ...iconFrame, pieces: [iconPiece] },
            sx,
            entry.vflip ? sy + rise : sy - rise,
            AIZ1_OBJECT_ART_TILES.MONITORS,
            0,
            true,
            entry.hflip,
            entry.vflip,
            80,
          );
        }
      }
      break;
    }
    case OBJECT_ID_SPRING: {
      const isYellow = (entry.subtype & 0x02) !== 0;
      const frames = isYellow ? assets.springYellow : assets.springRed;
      const visual = springVisual(entry.subtype, entry.animTimer, entry.vflip);
      const baseTile =
        visual.kind === 'horizontal'
          ? AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 0x20
          : visual.kind === 'diagonal'
            ? AIZ1_OBJECT_ART_TILES.DIAGONAL_SPRING
            : AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 0x10;
      appendMappedSprites(
        out,
        frames[visual.frameIdx],
        sx,
        sy,
        baseTile,
        0,
        false,
        entry.hflip,
        visual.vFlip,
        80,
      );
      break;
    }
    case OBJECT_ID_SPIKES: {
      const frameIdx = (entry.subtype >> 4) & 0x07;
      const baseTile =
        frameIdx < 4
          ? AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 8
          : AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS;
      appendMappedSprites(
        out,
        assets.spikes[frameIdx],
        sx,
        sy,
        baseTile,
        0,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_ROCK: {
      if (entry.broken) break;
      const frameIdx = (entry.subtype >> 4) & 0x07;
      appendMappedSprites(
        out,
        assets.rock[frameIdx],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
        1,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_COLLAPSING_PLATFORM: {
      const frame = (entry.subtype & 1) + (entry.broken ? 2 : 0);
      appendMappedSprites(
        out,
        assets.collapsingPlatform[frame],
        sx + (entry.activated && !entry.broken ? ((entry.animTimer & 2) === 0 ? -1 : 1) : 0),
        sy,
        0x0001,
        2,
        false,
        entry.hflip,
        entry.vflip,
        80,
        entry.broken ? entry.collapse : undefined,
      );
      break;
    }
    case OBJECT_ID_FLOATING_PLATFORM: {
      appendMappedSprites(
        out,
        assets.floatingPlatform[0],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.AIZ_FLOATING_PLATFORM,
        2,
        isStageObjectHighPriority(entry.id),
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_CORK_FLOOR: {
      if (entry.broken) break;
      appendMappedSprites(
        out,
        assets.corkFloor[0],
        sx,
        sy,
        0x0001,
        2,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_FALLING_LOG: {
      appendMappedSprites(
        out,
        assets.fallingLog[0],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.AIZ_FALLING_LOG,
        2,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_STARPOST: {
      const frameIdx = entry.activated ? (((ctx.animTick >> 2) & 1) === 0 ? 1 : 4) : 0;
      appendMappedSprites(
        out,
        assets.starPost[frameIdx],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.STARPOST + 8,
        0,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_ZIPLINE_PEG: {
      appendMappedSprites(
        out,
        assets.ziplinePeg[0],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.AIZ_SLIDE_ROPE,
        2,
        true,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_RIDE_VINE:
    case OBJECT_ID_GIANT_RIDE_VINE: {
      // The engine computes the chain (anchor, segments, handle); the shell only draws it (aiz-ride-vine.md).
      const vines = ctx.stageObjects.rideVine;
      const vi = entry.phase;
      const n = vi >= 0 && vi < vines.count ? (vines.linkCount[vi] ?? 0) : 0;
      if (n === 0) {
        appendMappedSprites(
          out,
          assets.rideVine[VINE_ANCHOR_FRAME],
          sx,
          sy,
          AIZ1_OBJECT_ART_TILES.AIZ_SWING_VINE,
          0,
          false,
          false,
          false,
          80,
        );
        break;
      }
      for (let k = 0; k < n; k++) {
        const idx = vi * MAX_VINE_LINKS + k;
        const frame = vineLinkMappingFrame(k, n, vines.linkFrame[idx] ?? 0);
        appendMappedSprites(
          out,
          assets.rideVine[frame],
          (vines.linkX[idx] ?? 0) - camX,
          (vines.linkY[idx] ?? 0) - camY,
          AIZ1_OBJECT_ART_TILES.AIZ_SWING_VINE,
          0,
          false,
          false,
          false,
          80,
        );
      }
      break;
    }
    case OBJECT_ID_BLOOMINATOR: {
      if (!entry.active) break;
      const frameIdx = entry.mappingFrame < assets.bloominator.length ? entry.mappingFrame : 0;
      appendMappedSprites(
        out,
        assets.bloominator[frameIdx],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
        1,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_RHINOBOT: {
      if (!entry.active) break;
      let frameIdx = Math.min(entry.mappingFrame, 2);
      if (frameIdx === 0 && (entry.routine === 2 || Math.abs(entry.xVel) > 0x0040)) {
        const stepDiv = entry.routine === 2 ? 2 : 4;
        frameIdx = Math.floor(ctx.animTick / stepDiv) & 1;
      }
      // DPLC: the frame's own tiles are copied to this Rhinobot's VRAM slot every time it is drawn.
      const slotTile = rhinobotSlotTile(ctx.rhinobotSlotsUsed);
      if (slotTile === undefined) break;
      ctx.rhinobotSlotsUsed++;
      const rhinoTiles = assets.rhinobotTiles[frameIdx];
      if (rhinoTiles !== undefined) ctx.combinedTiles.set(rhinoTiles, slotTile * 64);
      appendMappedSprites(
        out,
        assets.rhinobot[frameIdx],
        sx,
        sy,
        slotTile,
        1,
        false,
        entry.dir > 0,
        entry.vflip,
        80,
      );
      break;
    }
    case OBJECT_ID_MONKEY_DUDE: {
      if (!entry.active) break;
      const frameIdx = entry.mappingFrame < assets.monkeyDude.length ? entry.mappingFrame : 0;
      appendMappedSprites(
        out,
        assets.monkeyDude[frameIdx],
        sx,
        sy,
        AIZ1_OBJECT_ART_TILES.MONKEY_DUDE,
        1,
        false,
        entry.hflip,
        entry.vflip,
        80,
      );
      if (entry.monkeyArm) {
        appendMonkeyArm(out, assets.monkeyDude, entry.monkeyArm, camX, camY, entry.hflip, entry.vflip);
      }
      break;
    }
    case OBJECT_ID_CATERKILLER_JR: {
      if (entry.active) {
        const headFrame = assets.bloominator[4];
        if (headFrame !== undefined && headFrame.pieces.length > 0) {
          appendMappedSprites(
            out,
            headFrame,
            sx,
            sy,
            AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
            1,
            false,
            entry.dir > 0,
            entry.vflip,
            80,
          );
        } else {
          out.push({
            x: sx - 8,
            y: sy - 8,
            widthTiles: 2,
            heightTiles: 2,
            baseTileId: AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
            palette: 1,
            hflip: entry.dir > 0,
            vflip: entry.vflip,
            priority: false,
          });
        }
      }
      if (entry.childStart >= 0) {
        const segFrame = assets.bloominator[4];
        for (let s = 0; s < entry.childCount && out.length < 80; s++) {
          const segIdx = entry.childStart + s;
          if ((ctx.stageObjects.caterSegmentActive[segIdx] ?? 0) === 0) continue;
          if ((ctx.stageObjects.caterSegmentScattered[segIdx] ?? 0) !== 0 && (ctx.animTick & 1) === 1) {
            continue;
          }
          const segX = positionToPixel(ctx.stageObjects.caterSegmentXPos[segIdx] ?? 0) - camX;
          const segY = positionToPixel(ctx.stageObjects.caterSegmentYPos[segIdx] ?? 0) - camY;
          if (segX < -32 || segX > 352 || segY < -32 || segY > 256) continue;
          if (segFrame !== undefined && segFrame.pieces.length > 0) {
            appendMappedSprites(
              out,
              segFrame,
              segX,
              segY,
              AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
              1,
              false,
              false,
              false,
              80,
            );
          } else {
            out.push({
              x: segX - 4,
              y: segY - 4,
              widthTiles: 1,
              heightTiles: 1,
              baseTileId: AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
              palette: 1,
              hflip: false,
              vflip: false,
              priority: false,
            });
          }
        }
      }
      break;
    }
    default:
      break;
  }
}
