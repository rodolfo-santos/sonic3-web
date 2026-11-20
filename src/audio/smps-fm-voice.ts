// Clean-room SMPS FM voice reader. Specification: docs/specs/audio/smps-fm-psg-sfx-format.md
// (sections 1 and 2). Bytes come from the user's ROM at run time; nothing from the game lives here.

export const FM_VOICE_SIZE = 25;

export interface FmOperator {
  readonly detune: number;
  readonly multiple: number;
  readonly rateScale: number;
  readonly attackRate: number;
  readonly amplitudeModulation: boolean;
  readonly decay1Rate: number;
  readonly decay2Rate: number;
  readonly sustainLevel: number;
  readonly releaseRate: number;
  /** Total level without the carrier marker (0..127). */
  readonly totalLevel: number;
  /** Bit 7 of the stored TL byte: the operator reaches the output and receives the volume. */
  readonly carrier: boolean;
}

export interface FmVoice {
  readonly algorithm: number;
  readonly feedback: number;
  /** Operators 1, 2, 3, 4 in the order the data stores them. */
  readonly operators: readonly FmOperator[];
}

export function parseFmVoice(bytes: Uint8Array, offset: number): FmVoice {
  if (offset < 0 || offset + FM_VOICE_SIZE > bytes.byteLength) {
    throw new Error(`Truncated FM voice: need ${FM_VOICE_SIZE} bytes at ${offset}, have ${bytes.byteLength}`);
  }
  const at = (i: number): number => bytes[offset + i] ?? 0;
  const operators: FmOperator[] = [];
  for (let i = 0; i < 4; i++) {
    const tl = at(21 + i);
    operators.push({
      detune: (at(1 + i) >> 4) & 7,
      multiple: at(1 + i) & 0x0f,
      rateScale: at(5 + i) >> 6,
      attackRate: at(5 + i) & 0x1f,
      amplitudeModulation: (at(9 + i) & 0x80) !== 0,
      decay1Rate: at(9 + i) & 0x1f,
      decay2Rate: at(13 + i) & 0x1f,
      sustainLevel: at(17 + i) >> 4,
      releaseRate: at(17 + i) & 0x0f,
      totalLevel: tl & 0x7f,
      carrier: (tl & 0x80) !== 0,
    });
  }
  return { algorithm: at(0) & 7, feedback: (at(0) >> 3) & 7, operators };
}

/** Track attenuation (0 loudest .. 127) is added to carriers only, truncated to 7 bits. */
export function effectiveTotalLevels(voice: FmVoice, attenuation: number): number[] {
  return voice.operators.map((op) => (op.carrier ? (op.totalLevel + attenuation) & 0x7f : op.totalLevel));
}
