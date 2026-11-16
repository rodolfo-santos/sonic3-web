// Clean-room SMPS Z80 music sequencer for Angel Island Act 1 (Snd_AIZ1).
// Specification: docs/specs/audio/smps-aiz1.md (ADR-0010, ADR-0014, ADR-0019).

export const AIZ1_MUSIC_ROM_OFFSET = 0x2c8000;
export const AIZ1_MUSIC_Z80_BASE = 0x8000;
export const AIZ1_MUSIC_BANK_SIZE = 0x8000;

export const SMPS_FM_BASE_C0_HZ = 16.351597831287414;
export const SMPS_PSG_OCTAVE_OFFSET_SEMITONES = 24;

export type SmpsTrackKind = 'dac' | 'fm' | 'psg';

export interface SmpsTrackState {
  readonly index: number;
  readonly name: string;
  readonly kind: SmpsTrackKind;
  readonly isDac: boolean;
  readonly isPsg: boolean;
  pc: number;
  transpose: number;
  volume: number;
  voice: number;
  pan: number;
  detune: number;
  psgNoiseForm: number;
  modulationEnabled: boolean;
  durationTimeout: number;
  savedDuration: number;
  tempoDivider: number;
  note: number;
  semitone: number;
  frequencyHz: number;
  dacSample: number;
  retriggered: boolean;
  resting: boolean;
  tie: boolean;
  stopped: boolean;
}

interface InternalTrack {
  readonly state: SmpsTrackState;
  readonly initialPc: number;
  readonly initialTranspose: number;
  readonly initialVolume: number;
  readonly initialVoice: number;
  readonly callStack: Uint16Array;
  callDepth: number;
  readonly loops: Uint8Array;
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function toSigned8(byte: number): number {
  return byte >= 0x80 ? byte - 0x100 : byte;
}

function noteToFrequencyHz(semitone: number, isPsg: boolean): number {
  const effective = isPsg ? semitone + SMPS_PSG_OCTAVE_OFFSET_SEMITONES : semitone;
  return SMPS_FM_BASE_C0_HZ * Math.pow(2, effective / 12);
}

/**
 * Decodes and steps a Sonic 3 & Knuckles SMPS music bank frame-by-frame (~59.92 Hz).
 * Keeps zero heap allocations inside stepFrame() (ADR-0016).
 */
export class SmpsSequencer {
  readonly bank: Uint8Array;
  readonly z80Base: number;
  readonly voiceTablePtr: number;
  readonly fmCount: number;
  readonly psgCount: number;
  readonly initialTempoDiv: number;
  readonly initialTempoMod: number;

  tempoAccumulator: number;
  currentTempo: number;
  frameCount: number;
  lastTickDelayed: boolean;

  private readonly internalTracks: readonly InternalTrack[];
  readonly tracks: readonly SmpsTrackState[];

  constructor(bank: Uint8Array, z80Base = AIZ1_MUSIC_Z80_BASE) {
    if (bank.byteLength < 6) {
      throw new Error(`Invalid SMPS header: expected at least 6 bytes, got ${bank.byteLength}`);
    }

    this.bank = bank;
    this.z80Base = z80Base;
    this.voiceTablePtr = readU16LE(bank, 0);
    this.fmCount = bank[2] ?? 0;
    this.psgCount = bank[3] ?? 0;
    this.initialTempoDiv = Math.max(1, bank[4] ?? 1);
    this.initialTempoMod = bank[5] ?? 0;

    const minHeaderBytes = 6 + this.fmCount * 4 + this.psgCount * 6;
    if (bank.byteLength < minHeaderBytes) {
      throw new Error(
        `Truncated SMPS track table: expected at least ${minHeaderBytes} bytes, got ${bank.byteLength}`,
      );
    }

    const internal: InternalTrack[] = [];
    const publicTracks: SmpsTrackState[] = [];
    let pos = 6;
    let trackIndex = 0;

    for (let i = 0; i < this.fmCount; i++) {
      const ptr = readU16LE(bank, pos);
      const transpose = toSigned8(bank[pos + 2] ?? 0);
      const volume = toSigned8(bank[pos + 3] ?? 0);
      pos += 4;

      const isDac = i === 0;
      const initialPc = ptr - z80Base;
      const state: SmpsTrackState = {
        index: trackIndex,
        name: isDac ? 'DAC' : `FM${i}`,
        kind: isDac ? 'dac' : 'fm',
        isDac,
        isPsg: false,
        pc: initialPc,
        transpose,
        volume,
        voice: 0,
        pan: 0xc0,
        detune: 0,
        psgNoiseForm: 0,
        modulationEnabled: false,
        durationTimeout: 1,
        savedDuration: 1,
        tempoDivider: this.initialTempoDiv,
        note: 0x80,
        semitone: 0,
        frequencyHz: 0,
        dacSample: 0,
        retriggered: false,
        resting: true,
        tie: false,
        stopped: initialPc < 0 || initialPc >= bank.byteLength,
      };
      internal.push({
        state,
        initialPc,
        initialTranspose: transpose,
        initialVolume: volume,
        initialVoice: 0,
        callStack: new Uint16Array(16),
        callDepth: 0,
        loops: new Uint8Array(4),
      });
      publicTracks.push(state);
      trackIndex++;
    }

    for (let i = 0; i < this.psgCount; i++) {
      const ptr = readU16LE(bank, pos);
      const transpose = toSigned8(bank[pos + 2] ?? 0);
      const volume = toSigned8(bank[pos + 3] ?? 0);
      const tone = bank[pos + 5] ?? 0;
      pos += 6;

      const initialPc = ptr - z80Base;
      const state: SmpsTrackState = {
        index: trackIndex,
        name: `PSG${i + 1}`,
        kind: 'psg',
        isDac: false,
        isPsg: true,
        pc: initialPc,
        transpose,
        volume,
        voice: tone,
        pan: 0xc0,
        detune: 0,
        psgNoiseForm: 0,
        modulationEnabled: false,
        durationTimeout: 1,
        savedDuration: 1,
        tempoDivider: this.initialTempoDiv,
        note: 0x80,
        semitone: 0,
        frequencyHz: 0,
        dacSample: 0,
        retriggered: false,
        resting: true,
        tie: false,
        stopped: initialPc < 0 || initialPc >= bank.byteLength,
      };
      internal.push({
        state,
        initialPc,
        initialTranspose: transpose,
        initialVolume: volume,
        initialVoice: tone,
        callStack: new Uint16Array(16),
        callDepth: 0,
        loops: new Uint8Array(4),
      });
      publicTracks.push(state);
      trackIndex++;
    }

    this.internalTracks = internal;
    this.tracks = publicTracks;
    this.tempoAccumulator = this.initialTempoMod;
    this.currentTempo = this.initialTempoMod;
    this.frameCount = 0;
    this.lastTickDelayed = false;
  }

  reset(): void {
    this.tempoAccumulator = this.initialTempoMod;
    this.currentTempo = this.initialTempoMod;
    this.frameCount = 0;
    this.lastTickDelayed = false;

    for (let i = 0; i < this.internalTracks.length; i++) {
      const entry = this.internalTracks[i];
      if (entry === undefined) continue;
      const t = entry.state;
      t.pc = entry.initialPc;
      t.transpose = entry.initialTranspose;
      t.volume = entry.initialVolume;
      t.voice = entry.initialVoice;
      t.pan = 0xc0;
      t.detune = 0;
      t.psgNoiseForm = 0;
      t.modulationEnabled = false;
      t.durationTimeout = 1;
      t.savedDuration = 1;
      t.tempoDivider = this.initialTempoDiv;
      t.note = 0x80;
      t.semitone = 0;
      t.frequencyHz = 0;
      t.dacSample = 0;
      t.retriggered = false;
      t.resting = true;
      t.tie = false;
      t.stopped = entry.initialPc < 0 || entry.initialPc >= this.bank.byteLength;
      entry.callDepth = 0;
      entry.loops.fill(0);
    }
  }

  stepFrame(): void {
    this.frameCount += 1;

    for (let i = 0; i < this.internalTracks.length; i++) {
      const entry = this.internalTracks[i];
      if (entry === undefined) continue;
      entry.state.retriggered = false;
      entry.state.dacSample = 0;
    }

    // Sonic 3 TempoWait accumulator (docs/specs/audio/smps-aiz1.md)
    const sum = this.tempoAccumulator + this.currentTempo;
    this.tempoAccumulator = sum & 0xff;
    if (sum >= 0x100) {
      this.lastTickDelayed = true;
      return;
    }

    this.lastTickDelayed = false;
    for (let i = 0; i < this.internalTracks.length; i++) {
      const entry = this.internalTracks[i];
      if (entry !== undefined) {
        this.stepTrack(entry);
      }
    }
  }

  private computeScaledDuration(rawDuration: number, tempoDivider: number): number {
    if (tempoDivider <= 1) {
      return Math.max(1, rawDuration);
    }
    const scaled = (rawDuration * tempoDivider) & 0xff;
    return scaled === 0 ? 0x100 : scaled;
  }

  private readTrackByte(entry: InternalTrack): number {
    const pc = entry.state.pc;
    if (pc < 0 || pc >= this.bank.byteLength) {
      throw new Error(`SMPS track ${entry.state.name} read out of bounds at offset 0x${pc.toString(16)}`);
    }
    const value = this.bank[pc] ?? 0;
    entry.state.pc = pc + 1;
    return value;
  }

  private stepTrack(entry: InternalTrack): void {
    const t = entry.state;
    if (t.stopped) {
      return;
    }

    t.durationTimeout -= 1;
    if (t.durationTimeout > 0) {
      return;
    }

    let safetyCounter = 0;
    while (!t.stopped) {
      safetyCounter += 1;
      if (safetyCounter > 512) {
        throw new Error(`SMPS track ${t.name} exceeded maximum coordination flags per tick at 0x${t.pc.toString(16)}`);
      }

      const b = this.readTrackByte(entry);
      if (b >= 0xe0) {
        this.handleCoordFlag(entry, b);
        continue;
      }

      if (b >= 0x80) {
        t.note = b;
        const nextByte = t.pc < this.bank.byteLength ? (this.bank[t.pc] ?? 0xff) : 0xff;
        if (nextByte < 0x80) {
          t.pc += 1;
          t.savedDuration = this.computeScaledDuration(nextByte, t.tempoDivider);
        }

        if (b === 0x80) {
          t.resting = true;
          t.frequencyHz = 0;
          t.retriggered = false;
        } else if (t.isDac) {
          t.resting = false;
          t.dacSample = b;
          t.retriggered = true;
        } else {
          t.resting = false;
          t.semitone = (b - 0x81) + t.transpose;
          t.frequencyHz = noteToFrequencyHz(t.semitone, t.isPsg);
          t.retriggered = !t.tie;
        }
        t.tie = false;
        t.durationTimeout = t.savedDuration;
        return;
      }

      // Raw duration byte (< $80): sustain current note with new duration
      t.savedDuration = this.computeScaledDuration(b, t.tempoDivider);
      t.durationTimeout = t.savedDuration;
      t.retriggered = false;
      t.tie = false;
      return;
    }
  }

  private handleCoordFlag(entry: InternalTrack, opcode: number): void {
    const t = entry.state;
    switch (opcode) {
      case 0xe0: // Pan / AMS / FMS
        t.pan = this.readTrackByte(entry) & 0xc0;
        return;
      case 0xe1: // Detune
        t.detune = toSigned8(this.readTrackByte(entry));
        return;
      case 0xe2: // Communication / Fade
        this.readTrackByte(entry);
        return;
      case 0xe3: // Silence FM and stop
        t.resting = true;
        t.stopped = true;
        return;
      case 0xe4: // Set absolute volume
        t.volume = toSigned8(this.readTrackByte(entry));
        return;
      case 0xe5: { // Alter FM volume (ignores PSG in S3K)
        this.readTrackByte(entry);
        const fmDelta = toSigned8(this.readTrackByte(entry));
        if (!t.isPsg) {
          t.volume += fmDelta;
        }
        return;
      }
      case 0xe6: // Alter volume
        t.volume += toSigned8(this.readTrackByte(entry));
        return;
      case 0xe7: // No attack (tie)
        t.tie = true;
        return;
      case 0xe8: // Note fill
        this.readTrackByte(entry);
        return;
      case 0xec: // PSG alter volume
        t.volume += toSigned8(this.readTrackByte(entry));
        return;
      case 0xef: { // Set FM voice
        const voiceByte = this.readTrackByte(entry);
        t.voice = voiceByte & 0x7f;
        if ((voiceByte & 0x80) !== 0) {
          this.readTrackByte(entry);
        }
        return;
      }
      case 0xf0: // Software modulation parameters (wait, speed, change, steps)
        this.readTrackByte(entry);
        this.readTrackByte(entry);
        this.readTrackByte(entry);
        this.readTrackByte(entry);
        t.modulationEnabled = true;
        return;
      case 0xf2: // End of track
        t.resting = true;
        t.frequencyHz = 0;
        t.stopped = true;
        return;
      case 0xf3: // PSG noise waveform
        t.psgNoiseForm = this.readTrackByte(entry);
        return;
      case 0xf4: // Turn modulation on
        this.readTrackByte(entry);
        t.modulationEnabled = true;
        return;
      case 0xf5: // PSG volume envelope
        t.voice = this.readTrackByte(entry);
        return;
      case 0xf6: { // Jump unconditionally
        const lo = this.readTrackByte(entry);
        const hi = this.readTrackByte(entry);
        t.pc = ((hi << 8) | lo) - this.z80Base;
        return;
      }
      case 0xf7: { // Loop at position
        const slot = this.readTrackByte(entry) & 0x03;
        const count = this.readTrackByte(entry);
        const lo = this.readTrackByte(entry);
        const hi = this.readTrackByte(entry);
        const targetPc = ((hi << 8) | lo) - this.z80Base;
        if ((entry.loops[slot] ?? 0) === 0) {
          entry.loops[slot] = count;
        }
        const remaining = (entry.loops[slot] ?? 1) - 1;
        entry.loops[slot] = remaining;
        if (remaining > 0) {
          t.pc = targetPc;
        }
        return;
      }
      case 0xf8: { // Call subroutine
        const lo = this.readTrackByte(entry);
        const hi = this.readTrackByte(entry);
        const targetPc = ((hi << 8) | lo) - this.z80Base;
        if (entry.callDepth >= entry.callStack.length) {
          throw new Error(`SMPS track ${t.name} call stack overflow at offset 0x${t.pc.toString(16)}`);
        }
        entry.callStack[entry.callDepth] = t.pc;
        entry.callDepth += 1;
        t.pc = targetPc;
        return;
      }
      case 0xf9: { // Return from subroutine
        if (entry.callDepth <= 0) {
          t.resting = true;
          t.stopped = true;
          return;
        }
        entry.callDepth -= 1;
        t.pc = entry.callStack[entry.callDepth] ?? 0;
        return;
      }
      case 0xfa: // Turn modulation off
        t.modulationEnabled = false;
        return;
      case 0xfb: // Change transposition
        t.transpose += toSigned8(this.readTrackByte(entry));
        return;
      case 0xff: { // Meta coordination flags ($FF $00 tempoMod, $FF $04 tempoDiv)
        const subOpcode = this.readTrackByte(entry);
        if (subOpcode === 0x00) {
          this.currentTempo = this.readTrackByte(entry);
        } else if (subOpcode === 0x04) {
          const newDiv = Math.max(1, this.readTrackByte(entry));
          for (let i = 0; i < this.internalTracks.length; i++) {
            const trackEntry = this.internalTracks[i];
            if (trackEntry !== undefined) {
              trackEntry.state.tempoDivider = newDiv;
            }
          }
        }
        return;
      }
      default:
        throw new Error(`Unsupported SMPS coordination flag 0x${opcode.toString(16)} on ${t.name} at 0x${(t.pc - 1).toString(16)}`);
    }
  }
}
