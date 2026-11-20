import { SUPER_TRANSFORM_FRAMES } from '../../src/core/player/super-sonic.ts';
import type { SonicAnimationSet, SonicSpriteFrame } from '../../src/original/sonic-sprites.ts';

// Ghost's two aura drawings each last eight ticks in the artist's manifest.
export function ghostTransformationFrame(remaining: number): 'super-01' | 'super-02' {
  return ((SUPER_TRANSFORM_FRAMES - remaining) & 8) === 0 ? 'super-01' : 'super-02';
}

export function sonicTransformationFrame(
  remaining: number, powered: Pick<SonicAnimationSet, 'transform'>,
): SonicSpriteFrame | undefined {
  return powered.transform[Math.floor((SUPER_TRANSFORM_FRAMES - remaining) / 3)];
}
