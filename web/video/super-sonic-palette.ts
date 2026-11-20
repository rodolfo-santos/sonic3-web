import type { SuperSonicPalettes } from '../../src/original/super-sonic-palette.ts';

/** Advances once per simulation tick, independently of the transformation pose. */
export class SuperSonicPaletteCycle {
  private readonly colors: SuperSonicPalettes;
  private powered = false;
  private step = -1;
  private next = 0;
  private wait = 0;

  constructor(colors: SuperSonicPalettes) {
    this.colors = colors;
  }

  reset(): void {
    this.powered = false;
    this.step = -1;
    this.next = 0;
    this.wait = 0;
  }

  tick(powered: boolean): void {
    if (powered !== this.powered) {
      this.powered = powered;
      if (powered) {
        this.step = -1;
        this.next = 0;
        this.wait = 15;
      } else {
        // Reversion keeps the current color until its timer expires.
        this.next = 5;
      }
    }
    if (!powered && this.step < 0) return;
    if (this.wait > 0) {
      this.wait--;
      return;
    }
    this.step = this.next;
    if (powered) {
      this.wait = this.step < 6 ? 1 : 6;
      this.next = this.step === 8 ? 6 : this.step + 1;
    } else {
      this.wait = 3;
      this.next = this.step - 1;
    }
  }

  /** Both buffers already contain this frame's stage colors, including the water split. */
  apply(surface: Uint16Array, water: Uint16Array): void {
    if (this.step < 0) return;
    const firstWord = this.step * 3;
    for (let i = 0; i < 3; i++) {
      surface[2 + i] = this.colors.surface[firstWord + i]!;
      water[2 + i] = this.colors.water[firstWord + i]!;
    }
  }
}
