import { SUPER_TRANSFORM_FRAMES } from '../../src/core/player/super-sonic.ts';
import type { SonicAnimationSet, SonicSpriteFrame } from '../../src/original/sonic-sprites.ts';

export function sonicTransformationFrame(
  remaining: number, powered: Pick<SonicAnimationSet, 'transform'>,
): SonicSpriteFrame | undefined {
  return powered.transform[Math.floor((SUPER_TRANSFORM_FRAMES - remaining) / 3)];
}
