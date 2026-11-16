import { SmpsSequencer, type SmpsTrackState } from '../../src/audio/index.ts';

interface PitchedVoiceNodes {
  readonly osc: OscillatorNode;
  readonly filter: BiquadFilterNode | undefined;
  readonly panner: StereoPannerNode | undefined;
  readonly gain: GainNode;
  lastFreq: number;
}

const DEFAULT_MASTER_VOLUME = 0.32;

function smpsVolumeToGain(track: SmpsTrackState): number {
  if (track.isPsg) {
    const atten = Math.max(0, track.volume);
    if (atten >= 15) return 0;
    return 0.14 * Math.pow(10, -(atten * 1.8) / 20);
  }
  const atten = Math.max(0, track.volume);
  if (atten >= 96) return 0;
  const base = track.name === 'FM1' ? 0.28 : 0.18;
  return base * Math.pow(10, -(atten * 0.72) / 20);
}

function panByteToBalance(panByte: number): number {
  const bits = panByte & 0xc0;
  if (bits === 0x40) return 0.45; // Right only -> slightly right for pleasant stereo
  if (bits === 0x80) return -0.45; // Left only -> slightly left
  return 0;
}

/**
 * Real-time Web Audio synthesizer driven by the clean-room SMPS sequencer (Snd_AIZ1).
 * Lives strictly in web/ per ADR-0019 (rule 3).
 */
export class Aiz1BgmPlayer {
  private readonly bankCopy: Uint8Array;
  private readonly sequencer: SmpsSequencer;

  private ctx: AudioContext | undefined;
  private masterGain: GainNode | undefined;
  private musicBus: GainNode | undefined;
  private noiseBuffer: AudioBuffer | undefined;
  private readonly voices = new Map<number, PitchedVoiceNodes>();

  private running = false;
  private paused = false;
  private muted = false;

  constructor(songBank: Uint8Array) {
    this.bankCopy = new Uint8Array(songBank);
    this.sequencer = new SmpsSequencer(this.bankCopy);
  }

  start(): void {
    this.running = true;
    this.paused = false;

    if (typeof AudioContext === 'undefined') {
      return;
    }

    if (this.ctx === undefined) {
      try {
        this.ctx = new AudioContext();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : DEFAULT_MASTER_VOLUME;
        this.masterGain.connect(this.ctx.destination);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 1;
        this.musicBus.connect(this.masterGain);

        this.noiseBuffer = this.createWhiteNoiseBuffer(this.ctx);
        this.initVoiceNodes(this.ctx, this.musicBus);
      } catch {
        this.ctx = undefined;
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.updateBusGains();
  }

  stepFrame(): void {
    if (!this.running || this.paused) {
      return;
    }

    this.sequencer.stepFrame();

    const ctx = this.ctx;
    const bus = this.musicBus;
    if (ctx === undefined || bus === undefined || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;
    const tracks = this.sequencer.tracks;

    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      if (track === undefined) continue;

      if (track.isDac) {
        if (track.retriggered && track.dacSample !== 0) {
          this.triggerDacSample(ctx, bus, now, track.dacSample);
        }
        continue;
      }

      const voice = this.voices.get(track.index);
      if (voice === undefined) continue;

      // PSG3 in noise mode ($F3) plays crisp hi-hat bursts instead of a pure high tone
      if (track.isPsg && track.psgNoiseForm !== 0) {
        voice.gain.gain.setTargetAtTime(0, now, 0.005);
        if (track.retriggered && !track.resting) {
          this.triggerPsgNoiseHat(ctx, bus, now, track);
        }
        continue;
      }

      if (track.stopped || track.resting || track.frequencyHz <= 20) {
        voice.gain.gain.setTargetAtTime(0, now, 0.012);
        continue;
      }

      const clampedFreq = Math.min(14000, Math.max(25, track.frequencyHz));
      if (Math.abs(clampedFreq - voice.lastFreq) > 0.01) {
        voice.osc.frequency.setValueAtTime(clampedFreq, now);
        voice.lastFreq = clampedFreq;
      }

      if (voice.panner !== undefined) {
        voice.panner.pan.setValueAtTime(panByteToBalance(track.pan), now);
      }

      const baseGain = smpsVolumeToGain(track);
      if (track.retriggered) {
        const attackPeak = track.name === 'FM1' ? baseGain * 1.45 : baseGain * 1.25;
        const sustainGain = track.name === 'FM1' ? baseGain * 0.72 : baseGain * 0.85;
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(0.0001, now);
        voice.gain.gain.linearRampToValueAtTime(attackPeak, now + 0.006);
        voice.gain.gain.setTargetAtTime(sustainGain, now + 0.01, track.name === 'FM1' ? 0.09 : 0.14);
      } else {
        voice.gain.gain.setTargetAtTime(baseGain * 0.82, now, 0.02);
      }
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.updateBusGains();
    if (this.ctx !== undefined) {
      if (paused && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!paused && this.running && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.updateBusGains();
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  restart(): void {
    this.sequencer.reset();
    const ctx = this.ctx;
    if (ctx !== undefined) {
      const now = ctx.currentTime;
      for (const voice of this.voices.values()) {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(0, now);
        voice.lastFreq = 0;
      }
      if (!this.paused && this.running && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    }
  }

  stop(): void {
    this.running = false;
    this.paused = false;

    for (const voice of this.voices.values()) {
      try {
        voice.osc.stop();
        voice.osc.disconnect();
      } catch {
        // Ignore already-stopped oscillators
      }
    }
    this.voices.clear();

    if (this.ctx !== undefined) {
      const ctxToClose = this.ctx;
      this.ctx = undefined;
      this.masterGain = undefined;
      this.musicBus = undefined;
      this.noiseBuffer = undefined;
      void ctxToClose.close().catch(() => {});
    }

    this.bankCopy.fill(0);
  }

  private updateBusGains(): void {
    const now = this.ctx?.currentTime ?? 0;
    if (this.masterGain !== undefined) {
      const targetMaster = this.muted ? 0 : DEFAULT_MASTER_VOLUME;
      this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.01);
    }
    if (this.musicBus !== undefined) {
      const targetBus = this.paused || !this.running ? 0 : 1;
      this.musicBus.gain.setTargetAtTime(targetBus, now, 0.01);
    }
  }

  private initVoiceNodes(ctx: AudioContext, bus: GainNode): void {
    for (const track of this.sequencer.tracks) {
      if (track.isDac) continue;

      const osc = ctx.createOscillator();
      if (track.isPsg) {
        osc.type = 'square';
      } else if (track.name === 'FM1' || track.name === 'FM2' || track.name === 'FM4') {
        osc.type = 'sawtooth';
      } else {
        osc.type = 'triangle';
      }
      osc.frequency.value = 110;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      let filter: BiquadFilterNode | undefined;
      let tail: AudioNode = osc;

      if (!track.isPsg) {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = track.name === 'FM1' ? 920 : 2400;
        filter.Q.value = track.name === 'FM1' ? 1.8 : 0.9;
        tail.connect(filter);
        tail = filter;
      }

      tail.connect(gain);

      let panner: StereoPannerNode | undefined;
      if (typeof ctx.createStereoPanner === 'function') {
        panner = ctx.createStereoPanner();
        gain.connect(panner);
        panner.connect(bus);
      } else {
        gain.connect(bus);
      }

      osc.start();
      this.voices.set(track.index, {
        osc,
        filter,
        panner,
        gain,
        lastFreq: 110,
      });
    }
  }

  private createWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic LFSR noise so audio setup avoids PRNG/overhead differences
    let seed = 0x13572468;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0x80000000) - 1;
    }
    return buffer;
  }

  private triggerPsgNoiseHat(
    ctx: AudioContext,
    bus: GainNode,
    now: number,
    track: SmpsTrackState,
  ): void {
    if (this.noiseBuffer === undefined) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5200;

    const env = ctx.createGain();
    const peak = Math.max(0.02, smpsVolumeToGain(track) * 0.45);
    env.gain.setValueAtTime(peak, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(filter);
    filter.connect(env);
    env.connect(bus);

    src.start(now);
    src.stop(now + 0.05);
  }

  private triggerDacSample(
    ctx: AudioContext,
    bus: GainNode,
    now: number,
    dacSample: number,
  ): void {
    if (dacSample === 0x81) {
      // Kick drum
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      env.gain.setValueAtTime(0.55, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(env);
      env.connect(bus);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    if (dacSample >= 0x82 && dacSample <= 0x85) {
      // Snare / clap
      if (this.noiseBuffer !== undefined) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2100;
        bp.Q.value = 1.1;
        const nEnv = ctx.createGain();
        nEnv.gain.setValueAtTime(0.35, now);
        nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        noise.connect(bp);
        bp.connect(nEnv);
        nEnv.connect(bus);
        noise.start(now);
        noise.stop(now + 0.12);
      }
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      env.gain.setValueAtTime(0.28, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(env);
      env.connect(bus);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    if (dacSample >= 0x86 && dacSample <= 0x8b) {
      // Toms (high / mid / low)
      const baseHz = dacSample <= 0x87 ? 260 : dacSample <= 0x89 ? 190 : 140;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.45, now + 0.11);
      env.gain.setValueAtTime(0.32, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(env);
      env.connect(bus);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // Metallic hits / percussion (>= $8C)
    if (this.noiseBuffer !== undefined) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.2, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      noise.connect(hp);
      hp.connect(env);
      env.connect(bus);
      noise.start(now);
      noise.stop(now + 0.08);
    }
  }

  playRingSfx(stereoLeft = false): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (ctx === undefined || master === undefined || ctx.state !== 'running') {
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now); // B5
    osc.frequency.setValueAtTime(1318.51, now + 0.045); // E6
    env.gain.setValueAtTime(0.28, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(env);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = stereoLeft ? -0.45 : 0.45;
      env.connect(panner);
      panner.connect(master);
    } else {
      env.connect(master);
    }
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playSpinDashSfx(chargeCounter = 0): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (ctx === undefined || master === undefined || ctx.state !== 'running') {
      return;
    }
    const now = ctx.currentTime;
    const step = (chargeCounter >> 9) & 0x07;
    const startHz = 220 + step * 55;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(startHz * 1.6, now + 0.07);
    env.gain.setValueAtTime(0.18, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(env);
    env.connect(master);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playSpringSfx(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (ctx === undefined || master === undefined || ctx.state !== 'running') {
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.14);
    env.gain.setValueAtTime(0.3, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(env);
    env.connect(master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playPopSfx(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (ctx === undefined || master === undefined || ctx.state !== 'running') {
      return;
    }
    const now = ctx.currentTime;
    if (this.noiseBuffer !== undefined) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.32, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      noise.connect(lp);
      lp.connect(env);
      env.connect(master);
      noise.start(now);
      noise.stop(now + 0.13);
    }
  }

  playHurtSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.18, 440, 125, 0.28);
    this.scheduleNoiseSweep(ctx, master, 'lowpass', now, 0.14, 1800, 320, 1.2, 0.26);
  }

  playRingLossSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    const pitches = [1567.98, 2093.0, 1760.0, 2349.32, 1975.53];
    for (let i = 0; i < pitches.length; i++) {
      const hz = pitches[i];
      if (hz === undefined) continue;
      const start = now + i * 0.032;
      let dest: AudioNode = master;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = (i & 1) === 0 ? -0.55 : 0.55;
        panner.connect(master);
        dest = panner;
      }
      this.scheduleSweepTone(ctx, dest, 'sine', start, 0.14, hz, hz * 0.99, 0.22);
    }
  }

  playDeathSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.44, 523.25, 110, 0.26);
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.44, 261.63, 55, 0.24);
  }

  playSplashSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'bandpass', now, 0.24, 620, 2200, 1.4, 0.34);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.02, 0.09, 580, 980, 0.16);
  }

  playAirDingSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sine', now, 0.06, 1046.5, 1046.5, 0.26);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.065, 0.14, 1318.51, 1318.51, 0.26);
  }

  playDrownSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'lowpass', now, 0.45, 520, 140, 1.5, 0.32);
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.14, 240, 120, 0.26);
    this.scheduleSweepTone(ctx, master, 'triangle', now + 0.14, 0.15, 190, 95, 0.24);
    this.scheduleSweepTone(ctx, master, 'triangle', now + 0.29, 0.18, 150, 65, 0.22);
  }

  playBreatheSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sine', now, 0.09, 320, 1180, 0.28);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.075, 0.14, 1396.91, 1396.91, 0.22);
  }

  playFireDashSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'bandpass', now, 0.26, 360, 1850, 1.3, 0.36);
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.2, 180, 72, 0.24);
  }

  playLightningJumpSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'square', now, 0.14, 520, 1680, 0.2);
    this.scheduleNoiseSweep(ctx, master, 'highpass', now, 0.09, 4500, 2600, 0.8, 0.24);
  }

  playBubbleBounceSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sine', now, 0.08, 210, 520, 0.28);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.065, 0.11, 380, 760, 0.24);
  }

  playInstaShieldSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'highpass', now, 0.09, 2800, 6200, 1.0, 0.26);
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.08, 980, 340, 0.22);
  }

  playExtraLifeJingle(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    const notes: readonly [number, number, number][] = [
      [0.0, 0.09, 659.25], // E5
      [0.09, 0.09, 783.99], // G5
      [0.18, 0.09, 1318.51], // E6
      [0.27, 0.09, 1046.5], // C6
      [0.36, 0.09, 1174.66], // D6
      [0.45, 0.22, 1567.98], // G6
    ];
    for (let i = 0; i < notes.length; i++) {
      const note = notes[i];
      if (note === undefined) continue;
      const [offset, dur, hz] = note;
      this.scheduleSweepTone(ctx, master, 'square', now + offset, dur, hz, hz, 0.16);
      this.scheduleSweepTone(ctx, master, 'triangle', now + offset, dur, hz * 0.5, hz * 0.5, 0.18);
    }
  }

  private getSfxTarget(): { ctx: AudioContext; master: GainNode; now: number } | undefined {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (ctx === undefined || master === undefined || ctx.state !== 'running') {
      return undefined;
    }
    return { ctx, master, now: ctx.currentTime };
  }

  private scheduleSweepTone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startTime: number,
    duration: number,
    startHz: number,
    endHz: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startHz), startTime);
    if (Math.abs(endHz - startHz) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), startTime + duration);
    }
    env.gain.setValueAtTime(peakGain, startTime);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private scheduleNoiseSweep(
    ctx: AudioContext,
    dest: AudioNode,
    filterType: BiquadFilterType,
    startTime: number,
    duration: number,
    startFreq: number,
    endFreq: number,
    q: number,
    peakGain: number,
  ): void {
    if (this.noiseBuffer === undefined) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    if (Math.abs(endFreq - startFreq) > 1) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(peakGain, startTime);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }
}
