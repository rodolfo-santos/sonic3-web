// Shared game RNG: one xorshift32 stream stored in CoreState.rngSeed, consumed in call order.
import type { CoreState } from '../state/core-state.ts';

/** Advances the core RNG one step and returns the new 32-bit value (signed view). */
export function nextCoreRandom(core: CoreState): number {
  let seed = core.rngSeed || 1;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  core.rngSeed = seed >>> 0;
  return seed;
}
