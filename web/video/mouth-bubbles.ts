import { STATUS_UNDERWATER, STATUS2_BUBBLE_SHIELD } from '../../src/core/state/types.ts';
import type { AirBubbleSprite } from './effects.ts';

export function canEmitMouthBubble(routine: number, status: number, status2: number, superForm: number): boolean {
  return routine < 6 && (status & STATUS_UNDERWATER) !== 0 &&
    (status2 & STATUS2_BUBBLE_SHIELD) === 0 && (superForm & 0x80) === 0;
}

export class MouthBubbles {
  private untilNext = 0;
  private seed = 1;
  private readonly random: () => number;
  private readonly slots = Array.from({ length: 110 }, () => ({
    active: false, worldX: 0, worldY: 0, age: 0,
    sprite: { x: 0, y: 0, radius: 2, breathable: false, mappingFrame: 0 },
  }));

  constructor(random?: () => number) {
    // Private visual randomness keeps bubbles reproducible without advancing gameplay RNG.
    this.random = random ?? (() => {
      this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
      return this.seed >>> 16;
    });
  }

  reset(): void {
    this.untilNext = 0;
    this.seed = 1;
    for (const slot of this.slots) slot.active = false;
  }

  step(x: number, y: number, facingLeft: boolean, surface: number, canBreatheOut: boolean): void {
    for (const slot of this.slots) {
      if (!slot.active) continue;
      if (slot.sprite.mappingFrame === 0x0d || surface <= 0) {
        slot.active = false;
        continue;
      }
      slot.age++;
      if (--slot.worldY <= surface) {
        slot.worldY = surface;
        slot.sprite.mappingFrame = 0x0d;
      }
    }
    if (!canBreatheOut || surface <= 0 || y <= surface) {
      this.untilNext = 0;
      return;
    }
    if (this.untilNext > 0 && --this.untilNext > 0) return;
    this.untilNext = (this.random() & 15) + 8;
    for (const slot of this.slots) {
      if (slot.active) continue;
      slot.active = true;
      slot.worldX = x + (facingLeft ? -6 : 6);
      slot.worldY = y;
      slot.age = 0;
      slot.sprite.mappingFrame = 0;
      break;
    }
  }

  appendVisible(out: AirBubbleSprite[], cameraX: number, cameraY: number): void {
    for (const slot of this.slots) {
      if (!slot.active) continue;
      // Same ±4 px, 128-frame approximation used by the stage bubble renderer.
      const phase = ((slot.age >>> 3) + 4) & 15;
      slot.sprite.x = slot.worldX + 4 - Math.abs(phase - 8) - cameraX;
      slot.sprite.y = slot.worldY - cameraY;
      out.push(slot.sprite);
    }
  }
}
