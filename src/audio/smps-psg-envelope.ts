// Clean-room PSG volume envelope stepper. Specification: docs/specs/audio/smps-fm-psg-sfx-format.md
// (section 3). The envelope bytes are read from the user's ROM at run time.

/** Returned when the channel is muted (attenuation above 15 or control byte $83). */
export const PSG_SILENT = -1;

export class PsgEnvelope {
  private readonly data: Uint8Array;
  private index = 0;
  private held = 0;
  private silenced = false;

  constructor(data: Uint8Array) {
    this.data = data;
  }

  /** Advances one tick and returns the PSG attenuation (0..15, 0 loudest) or PSG_SILENT. */
  step(trackVolume: number): number {
    if (this.silenced) return PSG_SILENT;
    for (let guard = 0; guard < 4; guard++) {
      const b = this.data[this.index] ?? 0x81;
      if (b < 0x80) {
        this.index++;
        this.held = b;
        return this.apply(trackVolume, b);
      }
      if (b === 0x80) {
        this.index = 0;
      } else if (b === 0x81) {
        return this.apply(trackVolume, this.held);
      } else if (b === 0x83) {
        this.silenced = true;
        return PSG_SILENT;
      } else {
        // Any other control byte reads the next byte as a new index (only envelope 11 does this).
        this.index = this.data[this.index + 1] ?? 0;
      }
    }
    return this.apply(trackVolume, this.held);
  }

  private apply(trackVolume: number, envelope: number): number {
    const sum = trackVolume + envelope;
    return sum > 15 ? PSG_SILENT : sum;
  }
}
