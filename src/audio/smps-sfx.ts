// Clean-room SMPS sound-effect support: header parsing and the two driver-side behaviours that
// shape the ring and spin dash effects. Specification: docs/specs/audio/sfx-ring-spindash.md
// (ADR-0010, ADR-0014, ADR-0019). No Sega data lives here: the bytes are read from the user's ROM.

export const SFX_RING_RIGHT_ID = 0x33;
export const SFX_RING_LEFT_ID = 0x34;
export const SFX_SPINDASH_ID = 0xab;
export const SFX_DASH_ID = 0xb6;

export const SFX_PAN_RIGHT = 0x40;
export const SFX_PAN_LEFT = 0x80;
export const SFX_PAN_CENTER = 0xc0;

/** Highest transposition the spin dash charge reaches (semitones). */
export const SPINDASH_REV_CEILING = 0x10;
/** Approximate length of the charge effect in driver ticks; a new request later than this starts over. */
export const SPINDASH_EFFECT_TICKS = 74;

export type SfxChannelKind = 'fm' | 'psg' | 'dac';

export interface SfxTrackDescriptor {
  readonly channelId: number;
  readonly channel: SfxChannelKind;
  /** FM channel number 1..6, or PSG channel 1..3 (noise = 3), 0 for DAC. */
  readonly channelNumber: number;
  readonly pc: number;
  readonly transpose: number;
  readonly volume: number;
}

export interface SfxHeader {
  readonly voiceTablePtr: number;
  readonly tempoDivider: number;
  readonly tracks: readonly SfxTrackDescriptor[];
}

function u16le(bytes: Uint8Array, at: number): number {
  return (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8);
}

function s8(byte: number): number {
  return byte >= 0x80 ? byte - 0x100 : byte;
}

/** Maps the channel identifier byte of a SFX track to a channel kind and number. */
export function describeSfxChannel(channelId: number): { kind: SfxChannelKind; number: number } {
  if (channelId >= 0x80) {
    // PSG identifiers are $80, $A0, $C0 (PSG1..PSG3, the last one carrying noise).
    return { kind: 'psg', number: ((channelId - 0x80) >> 5) + 1 };
  }
  if (channelId === 0x06 || channelId === 0x16) return { kind: 'fm', number: 6 };
  return { kind: 'fm', number: channelId & 0x07 };
}

/**
 * Parses a SFX header: voice pointer (2), tempo divider (1), track count (1), then six bytes per
 * track (playback control, channel id, pointer (2), transpose (1), volume (1)).
 * Pointers are returned relative to the start of `bytes` (z80Base removed).
 */
export function parseSfxHeader(bytes: Uint8Array, z80Base: number): SfxHeader {
  if (bytes.byteLength < 4) {
    throw new Error(`Invalid SFX header: expected at least 4 bytes, got ${bytes.byteLength}`);
  }
  const trackCount = bytes[3] ?? 0;
  const needed = 4 + trackCount * 6;
  if (bytes.byteLength < needed) {
    throw new Error(`Truncated SFX track table: expected at least ${needed} bytes, got ${bytes.byteLength}`);
  }
  const tracks: SfxTrackDescriptor[] = [];
  for (let i = 0; i < trackCount; i++) {
    const at = 4 + i * 6;
    const channelId = bytes[at + 1] ?? 0;
    const described = describeSfxChannel(channelId);
    tracks.push({
      channelId,
      channel: described.kind,
      channelNumber: described.number,
      pc: u16le(bytes, at + 2) - z80Base,
      transpose: s8(bytes[at + 4] ?? 0),
      volume: s8(bytes[at + 5] ?? 0),
    });
  }
  return { voiceTablePtr: u16le(bytes, 0), tempoDivider: Math.max(1, bytes[2] ?? 1), tracks };
}

/** Driver-side pan bits of the ring effects by requested id (spec: "IDs e canais"). */
export function ringSideFor(id: number): { channelNumber: number; pan: number } {
  return id === SFX_RING_LEFT_ID
    ? { channelNumber: 5, pan: SFX_PAN_LEFT }
    : { channelNumber: 4, pan: SFX_PAN_RIGHT };
}

/**
 * Driver state that flips the ring side. The game always asks for the right-hand ring id; the driver
 * toggles one bit on each request and plays the effect whose index equals the bit, so the first ring
 * after the driver starts comes out on the left.
 */
export class RingSideToggle {
  private bit = 0;

  /** Returns the effect id actually played for this ring request. */
  request(): number {
    this.bit ^= 1;
    return this.bit === 1 ? SFX_RING_LEFT_ID : SFX_RING_RIGHT_ID;
  }

  reset(): void {
    this.bit = 0;
  }
}

/**
 * Driver state behind the rising spin dash charge pitch. `request(id)` returns the transposition to
 * add to the effect's track when `id` starts, or 0 for any other id, and updates the counter.
 */
export class SpindashRev {
  private counter = 0;
  private ticksSinceCharge = Number.POSITIVE_INFINITY;

  /** Transposition (semitones) to add to the effect that is about to start. */
  request(id: number): number {
    if (id !== SFX_SPINDASH_ID) {
      // Any other normal effect clears the counter (spec: "O contador volta a 0 quando (a)").
      this.counter = 0;
      return 0;
    }
    if (this.ticksSinceCharge >= SPINDASH_EFFECT_TICKS) this.counter = 0;
    const transpose = this.counter;
    if (this.counter < SPINDASH_REV_CEILING) this.counter++;
    this.ticksSinceCharge = 0;
    return transpose;
  }

  /** Advances the driver clock by driver ticks (one per frame, tempo divider 1). */
  tick(ticks = 1): void {
    this.ticksSinceCharge += ticks;
    if (this.ticksSinceCharge >= SPINDASH_EFFECT_TICKS) this.counter = 0;
  }

  reset(): void {
    this.counter = 0;
    this.ticksSinceCharge = Number.POSITIVE_INFINITY;
  }
}
