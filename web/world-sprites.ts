// Sprite pieces of the free-floating stage elements: rock fragments, rings (resting, collected,
// attracted, bouncing) and enemy projectiles. All pushes stop at the 80-piece sprite limit.
import { positionToPixel } from '../src/core/fixed/index.ts';
import type { SpriteDefinition } from '../src/core/frame/scene.ts';
import {
  MAX_ATTRACTED_RINGS,
  MAX_BOUNCING_RINGS,
  MAX_ROCK_FRAGMENTS,
  MAX_STAGE_PROJECTILES,
  RING_STATUS_UNCOLLECTED,
  type RingManagerState,
  type StageObjectsState,
} from '../src/core/objects/index.ts';
import type { AngelIslandAct1Level } from '../src/original/level.ts';
import {
  AIZ1_OBJECT_ART_TILES,
  appendMappedSprites,
  type Aiz1ObjectAssets,
} from '../src/original/level-objects.ts';
import { appendMonkeyCoconut } from './video/object-visuals.ts';

export function appendRockFragments(
  sprites: SpriteDefinition[],
  stageObjects: StageObjectsState,
  assets: Aiz1ObjectAssets,
  camX: number,
  camY: number,
): void {
  // Emit active rock fragments (Obj_Rock_Fragments, docs/specs/objects/aiz-breakable-rock.md)
  for (let i = 0; i < MAX_ROCK_FRAGMENTS && sprites.length < 80; i++) {
    if ((stageObjects.rockFragmentActive[i] ?? 0) === 0) continue;
    const fx = positionToPixel(stageObjects.rockFragmentXPos[i] ?? 0) - camX;
    const fy = positionToPixel(stageObjects.rockFragmentYPos[i] ?? 0) - camY;
    const frame = stageObjects.rockFragmentFrame[i] ?? 3;
    appendMappedSprites(
      sprites,
      assets.rock[frame],
      fx,
      fy,
      AIZ1_OBJECT_ART_TILES.AIZ_MISC_1,
      1,
      true,
      false,
      false,
      80,
    );
  }
}

export function appendRingSprites(
  sprites: SpriteDefinition[],
  ringManager: RingManagerState,
  level: AngelIslandAct1Level,
  assets: Aiz1ObjectAssets,
  animTick: number,
  camX: number,
  camY: number,
): void {
  const ringSpinFrame = (animTick >> 3) & 3;
  for (
    let r = ringManager.ringStartIndex;
    r < ringManager.ringEndIndex && sprites.length < 80;
    r++
  ) {
    if ((ringManager.ringStatusTable[r] ?? 0) !== RING_STATUS_UNCOLLECTED) continue;
    const ring = level.rings[r];
    if (ring === undefined || (ring.x === 0 && ring.y === 0)) continue;
    appendMappedSprites(
      sprites,
      assets.ring[ringSpinFrame],
      ring.x - camX,
      ring.y - camY,
      AIZ1_OBJECT_ART_TILES.RING,
      1,
      false,
      false,
      false,
      80,
    );
  }

  for (let c = 0; c < ringManager.consumptionCount && sprites.length < 80; c++) {
    const ringIdx = ringManager.consumptionRingIndex[c] ?? -1;
    if (ringIdx < 0) continue;
    const ring = level.rings[ringIdx];
    if (ring === undefined) continue;
    const step = ringManager.consumptionStep[c] ?? 0;
    appendMappedSprites(
      sprites,
      assets.ring[4 + (step & 3)],
      ring.x - camX,
      ring.y - camY,
      AIZ1_OBJECT_ART_TILES.RING,
      1,
      false,
      false,
      false,
      80,
    );
  }

  if (ringManager.attractedCount > 0) {
    for (let a = 0; a < MAX_ATTRACTED_RINGS && sprites.length < 80; a++) {
      if ((ringManager.attractedActive[a] ?? 0) === 0) continue;
      const ax = positionToPixel(ringManager.attractedXPos[a] ?? 0);
      const ay = positionToPixel(ringManager.attractedYPos[a] ?? 0);
      appendMappedSprites(
        sprites,
        assets.ring[ringSpinFrame],
        ax - camX,
        ay - camY,
        AIZ1_OBJECT_ART_TILES.RING,
        1,
        false,
        false,
        false,
        80,
      );
    }
  }

  if (ringManager.bouncingCount > 0) {
    const bounceBlinkHidden =
      ringManager.ringSpillAnimCounter < 64 && ((ringManager.ringSpillAnimCounter >> 2) & 1) === 1;
    if (!bounceBlinkHidden) {
      const bounceFrame = ringManager.ringSpillAnimFrame & 3;
      for (let b = 0; b < MAX_BOUNCING_RINGS && sprites.length < 80; b++) {
        if ((ringManager.bouncingActive[b] ?? 0) === 0) continue;
        const bx = positionToPixel(ringManager.bouncingXPos[b] ?? 0);
        const by = positionToPixel(ringManager.bouncingYPos[b] ?? 0);
        appendMappedSprites(
          sprites,
          assets.ring[bounceFrame],
          bx - camX,
          by - camY,
          AIZ1_OBJECT_ART_TILES.RING,
          1,
          false,
          false,
          false,
          80,
        );
      }
    }
  }
}

export function appendProjectileSprites(
  sprites: SpriteDefinition[],
  stageObjects: StageObjectsState,
  assets: Aiz1ObjectAssets,
  camX: number,
  camY: number,
): void {
  if (stageObjects.projectileCount > 0) {
    for (let p = 0; p < MAX_STAGE_PROJECTILES && sprites.length < 80; p++) {
      if ((stageObjects.projectileActive[p] ?? 0) === 0) continue;
      const px = positionToPixel(stageObjects.projectileXPos[p] ?? 0) - camX;
      const py = positionToPixel(stageObjects.projectileYPos[p] ?? 0) - camY;
      if (px < -16 || px > 336 || py < -16 || py > 240) continue;
      const kind = stageObjects.projectileKind[p] ?? 0;
      if (kind === 1) {
        const sporeFrame = assets.bloominator[4];
        if (sporeFrame !== undefined && sporeFrame.pieces.length > 0) {
          appendMappedSprites(
            sprites,
            sporeFrame,
            px,
            py,
            AIZ1_OBJECT_ART_TILES.BLOOMINATOR,
            1,
            false,
            false,
            false,
            80,
          );
          continue;
        }
      } else if (kind === 2) {
        appendMonkeyCoconut(sprites, assets.monkeyDude, px, py);
        continue;
      }
      sprites.push({
        x: px - 4,
        y: py - 4,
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
