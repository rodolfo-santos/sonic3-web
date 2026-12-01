import { PsgEnvelope, SMPS_FM_BASE_C0_HZ, type FmVoice } from '../../src/audio/index.ts';
import type { EffectTrack, Modulation } from './collapse.ts';

const TICK_HZ = 59.92;
const TAU = 2 * Math.PI;

// YM2612 phase-modulation connections. Bits select upstream operators 1, 2 and 3.
const ROUTING = [
  [0, 1, 2, 4], [0, 0, 3, 4], [0, 0, 2, 5], [0, 1, 0, 6],
  [0, 1, 0, 4], [0, 1, 1, 1], [0, 1, 0, 0], [0, 0, 0, 0],
] as const;

export function modulationOffset(mod: Modulation | undefined, tick: number): number {
  if (!mod || tick < mod.wait || !mod.steps) return 0;
  const step = 1 + Math.floor((tick - mod.wait) / Math.max(1, mod.speed));
  const turn = mod.steps;
  const phase = step % (2 * turn);
  return (turn - Math.abs(phase - turn)) * mod.delta;
}

// Analytic operator envelopes approximate the hardware rates. The carrier levels,
// operator multiples, algorithm and feedback come from the effect's own voice table.
function fmInstrument(voice: FmVoice | undefined, semitone: number) {
  const routing = voice && ROUTING[voice.algorithm];
  const operators = voice?.operators.map((op) => {
    const detune = (op.detune & 3) * (op.detune < 4 ? 1 : -1);
    const keyRate = Math.max(0, Math.floor(semitone / 12)) * op.rateScale / 4;
    const speed = (rate: number): number => rate ? 2 ** ((rate + keyRate) / 4) - 1 : 0;
    const sustain = 10 ** (-3 * op.sustainLevel / 20);
    const decay = speed(op.decay1Rate);
    return {
      ratio: (op.multiple || 0.5) * 2 ** (detune / 1200),
      level: 10 ** (-0.75 * op.totalLevel / 20), carrier: op.carrier,
      attack: op.attackRate ? 2 ** ((op.attackRate + keyRate) / 2) : 0,
      decay, secondDecay: speed(op.decay2Rate),
      sustainAt: decay ? -Math.log(sustain) / decay : Number.POSITIVE_INFINITY,
      sustain, release: speed(op.releaseRate * 2 + 1),
    };
  });
  const feedbackGain = voice?.feedback ? 2 ** (voice.feedback - 5) : 0;
  return (phase: number, age: number, releaseAge: number, values: Float64Array): number => {
    if (!operators) return Math.sin(phase) * Math.exp(-releaseAge * 100);
    let sum = 0;
    for (let i = 0; i < operators.length; i++) {
      const op = operators[i];
      if (!op) continue;
      let modulation = i === 0 ? (values[0] ?? 0) * feedbackGain : 0;
      const inputs = routing?.[i] ?? 0;
      for (let j = 0; j < i; j++) {
        if (inputs & (1 << j)) modulation += 5 * (values[j] ?? 0);
      }
      const level = age < op.sustainAt ? Math.exp(-age * op.decay) :
        op.sustain * Math.exp(-(age - op.sustainAt) * op.secondDecay);
      const env = Math.min(1, age * op.attack) * level * Math.exp(-releaseAge * op.release);
      const sample = Math.sin(phase * op.ratio + modulation) * op.level * env;
      values[i] = sample;
      if (op.carrier) sum += sample;
    }
    return sum;
  };
}

export function renderCollapse(tracks: readonly EffectTrack[], rate: number): [Float32Array, Float32Array] {
  let endTick = 0;
  for (const track of tracks) {
    const last = track.notes.at(-1);
    if (last) endTick = Math.max(endTick, last.start + last.ticks + (track.psg ? 0 : 2));
  }
  const frame = (t: number): number => Math.round(t * rate / TICK_HZ);
  const left = new Float32Array(frame(endTick));
  const right = new Float32Array(left.length);
  for (const track of tracks) {
    const ops = new Float64Array(4);
    let phase = 0;
    let age = 0;
    let noisePhase = 0;
    let lfsr = 0x8000;
    let modulationTicks = 0;
    let envelope: PsgEnvelope | undefined;
    for (const [index, n] of track.notes.entries()) {
      if (n.attack) {
        phase = 0;
        age = 0;
        modulationTicks = 0;
        ops.fill(0);
        envelope = n.envelope && new PsgEnvelope(n.envelope);
      }
      const hz = SMPS_FM_BASE_C0_HZ * 2 ** ((n.semitone + (track.psg ? 24 : 0)) / 12);
      const fmGain = 0.16 * 10 ** (-n.volume * 0.75 / 20);
      const synth = fmInstrument(n.voice, n.semitone);
      const next = track.notes[index + 1];
      const tail = track.psg ? 0 : Math.min(2, next ? next.start - n.start - n.ticks : 2);
      const keyOff = frame(n.start + n.ticks);
      for (let tick = 0; tick < n.ticks + tail; tick++) {
        // FM modulation increments the f-number within the octave.
        const offset = modulationOffset(n.modulation, tick + modulationTicks);
        const detuneHz = offset * 53267 * 2 ** (Math.floor(n.semitone / 12) - 20);
        const increment = TAU * (hz + detuneHz) / rate;
        const tonePeriod = Math.max(1, 3579545 / (32 * hz) + offset);
        const noiseRate = (n.noise & 3) === 3 ? 3579545 / (32 * tonePeriod) :
          3579545 / (512 << (n.noise & 3));
        const attenuation = envelope?.step(n.volume) ?? n.volume;
        const gain = track.psg
          ? (attenuation < 0 || attenuation >= 15 ? 0 : 0.16 * 10 ** (-attenuation / 10))
          : fmGain;
        const end = frame(n.start + tick + 1);
        for (let i = frame(n.start + tick); i < end; i++) {
          let sample: number;
          if (track.psg && n.noise === 0) {
            sample = Math.sin(phase) >= 0 ? gain : -gain;
            phase += increment;
          } else if (track.psg) {
            noisePhase += noiseRate / rate;
            while (noisePhase >= 1) {
              noisePhase--;
              const tap = (n.noise & 4 ? lfsr ^ (lfsr >>> 3) : lfsr) & 1;
              lfsr = (lfsr >>> 1) | (tap << 15);
            }
            sample = lfsr & 1 ? gain : -gain;
          } else {
            sample = gain * synth(phase, age / rate, Math.max(0, i - keyOff) / rate, ops);
            phase += increment;
            age++;
          }
          if (n.pan <= 0) left[i] = (left[i] ?? 0) + sample;
          if (n.pan >= 0) right[i] = (right[i] ?? 0) + sample;
        }
      }
      modulationTicks += n.ticks;
    }
  }
  return [left, right];
}
