import { MUS_FINAL_BOSS_ID, MUS_KNUCKLES_ID, type GameplaySongs, type SongData } from './gameplay-songs.ts';
import { renderCollapse } from './collapse-render.ts';
import type { EffectTrack } from './collapse.ts';
import { invincibilityMusicCue, MUSIC_CUE_RESTORE_STAGE, MUSIC_CUE_START_INVINCIBILITY } from '../../src/core/player/invincibility-music.ts';
import { CUE_FADE_OUT, CUE_MUS_GOT_THROUGH_ACT, CUE_MUS_MINIBOSS, CUE_SFX_MISSILE_THROW } from '../../src/core/state/types.ts';
import { SmpsSequencer, type SmpsTrackState } from '../../src/audio/index.ts';

interface PitchedVoiceNodes {
  readonly osc: OscillatorNode;
  readonly filter: BiquadFilterNode | undefined;
  readonly panner: StereoPannerNode | undefined;
  readonly gain: GainNode;
  lastFreq: number;
}

const DEFAULT_MASTER_VOLUME = 0.32;

/** Gain of the SFX bus; above 1 so effects stay clearly audible over the summed BGM voices. */
export const SFX_BUS_GAIN = 1.5;
/** Largest gain a single BGM voice can reach (FM1 attack peak, volume 0). */
export const MAX_MUSIC_VOICE_PEAK = 0.28 * 1.45;
/** Ring SFX peak (fundamental layer). */
export const RING_SFX_PEAK = 0.55;
/** BGM bus level while a ring SFX plays (short duck), and how long it lasts in seconds. */
export const MUSIC_DUCK_GAIN = 0.6;
export const MUSIC_DUCK_SECONDS = 0.18;
export const RING_SFX_PAN = 0.6;

/** Alternating stereo side of the ring SFX: left channel first, then right (ring channel bit). */
export function ringSfxPan(stereoLeft: boolean): number {
  return stereoLeft ? -RING_SFX_PAN : RING_SFX_PAN;
}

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

function createSong(song: SongData | undefined): SmpsSequencer | undefined {
  return song && new SmpsSequencer(new Uint8Array(song.bytes), song.base);
}

/**
 * Real-time Web Audio synthesizer driven by the clean-room SMPS sequencer (Snd_AIZ1).
 * Lives strictly in web/ per ADR-0019 (rule 3).
 */
export class Aiz1BgmPlayer {
  private stage: SmpsSequencer;
  /** Banco do tema do Ato 1 de Angel Island; é zerado ao trocar de fase. */
  private readonly base: SmpsSequencer;
  private readonly aiz2: SmpsSequencer | undefined;
  private readonly hcz1: SmpsSequencer | undefined;
  private readonly drowning: SmpsSequencer | undefined;
  private readonly results: SmpsSequencer | undefined;
  private encounterMusic = 0;
  private fadeFrames = 0;
  private restorePending = false;
  private selectRestoredTheme = false;
  private encounterGain: GainNode | undefined;
  private readonly boss: SmpsSequencer | undefined;
  private readonly finalBoss: SmpsSequencer | undefined;
  private readonly knuckles: SmpsSequencer | undefined;
  private readonly invincibility: SmpsSequencer | undefined;
  private sequencer: SmpsSequencer;
  private readonly unsupportedSongs = new Set<SmpsSequencer>();

  private ctx: AudioContext | undefined;
  private masterGain: GainNode | undefined;
  private musicBus: GainNode | undefined;
  private sfxBus: GainNode | undefined;
  private noiseBuffer: AudioBuffer | undefined;
  private readonly effects: Record<'collapse' | 'tailsFlying' | 'tailsFlyTired' | 'superTransform' | number, {
    tracks?: readonly EffectTrack[] | undefined;
    buffer?: AudioBuffer | undefined;
    source?: AudioBufferSourceNode | undefined;
  }>;
  private readonly voices = new Map<string, PitchedVoiceNodes>();

  private running = false;
  private paused = false;
  private muted = false;

  constructor(
    songBank: Uint8Array,
    songs?: GameplaySongs,
    collapse?: readonly EffectTrack[],
    missileThrow?: readonly EffectTrack[],
    tailsFlying?: readonly EffectTrack[],
    tailsFlyTired?: readonly EffectTrack[],
    superTransform?: readonly EffectTrack[],
    encounterEffects?: ReadonlyMap<number, readonly EffectTrack[]>,
  ) {
    this.effects = {
      collapse: { tracks: collapse },
      [CUE_SFX_MISSILE_THROW]: { tracks: missileThrow },
      tailsFlying: { tracks: tailsFlying },
      tailsFlyTired: { tracks: tailsFlyTired },
      superTransform: { tracks: superTransform },
    };
    for (const [id, tracks] of encounterEffects ?? []) this.effects[id] = { tracks };
    this.aiz2 = createSong(songs?.aiz2);
    this.hcz1 = createSong(songs?.hcz1);
    this.results = createSong(songs?.results);
    this.base = new SmpsSequencer(new Uint8Array(songBank));
    this.stage = this.base;
    this.sequencer = this.stage;
    this.drowning = createSong(songs?.drowning);
    this.boss = createSong(songs?.boss);
    this.finalBoss = createSong(songs?.finalBoss);
    this.knuckles = createSong(songs?.knuckles);
    this.invincibility = createSong(songs?.invincibility);
  }

  selectAiz2(): boolean {
    return this.selectStageSong(this.aiz2);
  }

  /** Tema da Hydrocity; sem a música na ROM devolve false e o chamador deixa a fase muda. */
  selectHcz1(): boolean {
    return this.selectStageSong(this.hcz1);
  }

  private selectStageSong(song: SmpsSequencer | undefined): boolean {
    if (!song) return false;
    this.base.bank.fill(0);
    this.stage = song;
    this.restart();
    return true;
  }

  updateGameplayMusic(
    hadStars: boolean, hasStars: boolean, air: number, digit: number, boss = false, superForm = false,
  ): void {
    if (this.encounterMusic === CUE_FADE_OUT) {
      if (this.fadeFrames > 0) this.fadeFrames--;
      if (this.fadeFrames > 0 || !this.restorePending) return;
      this.restoreEncounterMusic();
    }
    // Resultados, chefe final e tema do Knuckles seguram a vez até a música da fase voltar.
    if (this.encounterMusic === CUE_MUS_GOT_THROUGH_ACT || this.encounterMusic === MUS_FINAL_BOSS_ID
      || this.encounterMusic === MUS_KNUCKLES_ID) return;
    const restored = this.selectRestoredTheme;
    this.selectRestoredTheme = false;
    let next: SmpsSequencer | undefined;
    // The core checks air == 12 before decrementing and publishes digit 5 in that same step.
    if (digit >= 0 && digit <= 5) {
      next = this.drowning;
    } else if (boss || this.encounterMusic === CUE_MUS_MINIBOSS) {
      next = this.boss ?? (this.sequencer === this.drowning ? this.stage : undefined);
    } else {
      // Super and the monitor share $2C. Either can keep it playing after the other expires.
      const playingPowerTheme = this.sequencer === this.invincibility;
      const cue = invincibilityMusicCue(!restored && (hadStars || playingPowerTheme), hasStars || superForm, air);
      const leavingOverlay = this.sequencer === this.drowning || this.sequencer === this.boss;
      if (superForm || cue === MUSIC_CUE_START_INVINCIBILITY || (leavingOverlay && hasStars)) {
        next = this.invincibility && !this.unsupportedSongs.has(this.invincibility)
          ? this.invincibility : this.stage;
      } else if (leavingOverlay || cue === MUSIC_CUE_RESTORE_STAGE) {
        next = this.stage;
      }
    }
    if (next !== undefined && this.sequencer !== next && !this.unsupportedSongs.has(next)) {
      this.sequencer = next;
      this.resetSong();
    }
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
        if (typeof this.ctx.createDynamicsCompressor === 'function') {
          const compressor = this.ctx.createDynamicsCompressor();
          compressor.threshold.value = -10;
          compressor.knee.value = 12;
          compressor.ratio.value = 4;
          compressor.attack.value = 0.003;
          compressor.release.value = 0.12;
          this.masterGain.connect(compressor);
          compressor.connect(this.ctx.destination);
        } else {
          this.masterGain.connect(this.ctx.destination);
        }

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 1;
        this.encounterGain = this.ctx.createGain();
        this.encounterGain.gain.value = this.encounterMusic === CUE_FADE_OUT ? 0 : 1;
        this.musicBus.connect(this.encounterGain);
        this.encounterGain.connect(this.masterGain);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = SFX_BUS_GAIN;
        this.sfxBus.connect(this.masterGain);

        this.noiseBuffer = this.createWhiteNoiseBuffer(this.ctx);
        for (const effect of Object.values(this.effects)) {
          if (!effect.tracks) continue;
          const [left, right] = renderCollapse(effect.tracks, this.ctx.sampleRate);
          if (left.length > 0) {
            effect.buffer = this.ctx.createBuffer(2, left.length, this.ctx.sampleRate);
            effect.buffer.getChannelData(0).set(left);
            effect.buffer.getChannelData(1).set(right);
          }
        }
        for (const song of [this.stage, this.drowning, this.invincibility, this.boss, this.results]) {
          if (song) this.initVoiceNodes(this.ctx, this.musicBus, song);
        }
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

    try {
      this.sequencer.stepFrame();
    } catch (error) {
      if (this.sequencer === this.stage) throw error;
      this.unsupportedSongs.add(this.sequencer);
      this.restartMusic();
      this.stage.stepFrame();
    }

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

      const voice = this.voices.get(track.name);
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

  playMinibossCue(id: number): void {
    if (id === CUE_FADE_OUT) {
      this.encounterMusic = id;
      this.restorePending = false;
      // Rampa da casca web em meio segundo de simulação.
      this.fadeFrames = 30;
      this.setEncounterGain(0);
      return;
    }
    const song = this.encounterSong(id);
    if (song === null) {
      this.playCartridgeEffect(id);
      return;
    }
    this.encounterMusic = id;
    this.restorePending = false;
    this.setEncounterGain(song ? 1 : 0);
    if (song) {
      this.sequencer = song;
      this.resetSong();
    }
  }

  /** Música de encontro de `id`; `null` quando o id é efeito sonoro, `undefined` quando a ROM não a trouxe. */
  private encounterSong(id: number): SmpsSequencer | undefined | null {
    switch (id) {
      case CUE_MUS_MINIBOSS: return this.boss;
      case CUE_MUS_GOT_THROUGH_ACT: return this.results;
      case MUS_FINAL_BOSS_ID: return this.finalBoss;
      case MUS_KNUCKLES_ID: return this.knuckles;
      default: return null;
    }
  }

  restoreEncounterMusic(): void {
    if (this.encounterMusic === CUE_FADE_OUT && this.fadeFrames > 0) {
      this.restorePending = true;
      return;
    }
    this.encounterMusic = 0;
    this.selectRestoredTheme = true;
    this.restorePending = false;
    this.setEncounterGain(1);
    this.restartMusic();
  }

  private setEncounterGain(level: number): void {
    const now = this.ctx?.currentTime ?? 0;
    const gain = this.encounterGain?.gain;
    gain?.cancelScheduledValues(now);
    gain?.setTargetAtTime(level, now, level === 0 ? 0.1 : 0.01);
  }

  restart(): void {
    this.fadeFrames = 0;
    this.restoreEncounterMusic();
    for (const effect of Object.values(this.effects)) {
      effect.source?.stop();
      effect.source = undefined;
    }
  }

  private restartMusic(): void {
    this.sequencer = this.stage;
    this.resetSong();
  }

  private resetSong(): void {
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
      this.encounterGain = undefined;
      this.sfxBus = undefined;
      this.noiseBuffer = undefined;
      void ctxToClose.close().catch(() => {});
    }

    for (const effect of Object.values(this.effects)) {
      effect.buffer = undefined;
      effect.source = undefined;
    }
    this.stage.bank.fill(0);
    this.aiz2?.bank.fill(0);
    this.hcz1?.bank.fill(0);
    this.drowning?.bank.fill(0);
    this.invincibility?.bank.fill(0);
    this.boss?.bank.fill(0);
    this.results?.bank.fill(0);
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

  private initVoiceNodes(ctx: AudioContext, bus: GainNode, song: SmpsSequencer): void {
    for (const track of song.tracks) {
      if (track.isDac || this.voices.has(track.name)) continue;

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
      this.voices.set(track.name, {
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
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.duckMusic(now);
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : undefined;
    let out: AudioNode = master;
    if (panner !== undefined) {
      panner.pan.value = ringSfxPan(stereoLeft);
      panner.connect(master);
      out = panner;
    }
    // Fundamental (B5 then E6) plus an octave-up square layer for a bright, clear attack.
    const layers: ReadonlyArray<readonly [OscillatorType, number, number, number]> = [
      ['sine', 987.77, 1318.51, RING_SFX_PEAK],
      ['square', 1975.53, 2637.02, RING_SFX_PEAK * 0.3],
    ];
    for (const [type, hz1, hz2, peak] of layers) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz1, now);
      osc.frequency.setValueAtTime(hz2, now + 0.045);
      env.gain.setValueAtTime(peak, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(env);
      env.connect(out);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  private duckMusic(now: number): void {
    const bus = this.musicBus;
    if (bus === undefined || this.paused || !this.running) return;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(MUSIC_DUCK_GAIN, now, 0.005);
    bus.gain.setTargetAtTime(1, now + MUSIC_DUCK_SECONDS, 0.06);
  }

  playSpinDashSfx(chargeCounter = 0): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    const step = (chargeCounter >> 9) & 0x07;
    const startHz = 220 + step * 55;
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.08, startHz, startHz * 1.6, 0.16);
  }

  playSpringSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.17, 280, 1120, 0.22);
  }

  playPopSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'lowpass', now, 0.12, 1400, 900, 0.8, 0.22);
  }

  private playCartridgeEffect(
    name: keyof typeof this.effects,
  ): boolean {
    const target = this.getSfxTarget();
    const effect = this.effects[name];
    if (!target || !effect?.buffer) return false;
    effect.source?.stop();
    const source = target.ctx.createBufferSource();
    source.buffer = effect.buffer;
    source.connect(target.master);
    effect.source = source;
    source.onended = () => {
      source.disconnect();
      if (effect.source === source) effect.source = undefined;
    };
    source.start(target.now);
    return true;
  }

  playMissileThrowSfx(): void {
    this.playCartridgeEffect(CUE_SFX_MISSILE_THROW);
  }

  playTailsFlyingSfx(): void {
    // Both $BA and $BB share FM4; starting either preempts the other cleanly.
    this.effects.tailsFlyTired.source?.stop();
    this.effects.tailsFlyTired.source = undefined;
    this.playCartridgeEffect('tailsFlying');
  }

  playTailsFlyTiredSfx(): void {
    this.effects.tailsFlying.source?.stop();
    this.effects.tailsFlying.source = undefined;
    this.playCartridgeEffect('tailsFlyTired');
  }

  /** sfx_SuperTransform ($9F), decoded from the user's ROM; silent when the effect could not be read. */
  playSuperTransformSfx(): void {
    this.playCartridgeEffect('superTransform');
  }

  playCollapseSfx(): void {
    if (this.playCartridgeEffect('collapse')) return;
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, master, now } = target;
    // Generic fallback when the ROM effect table could not be resolved.
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.32, 110, 35, 0.25);
    this.scheduleNoiseSweep(ctx, master, 'lowpass', now, 0.35, 1200, 300, 1.2, 0.28);
  }

  sfx_Jump(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    // Classic Genesis PSG square upward pitch sweep
    this.scheduleSweepTone(ctx, master, 'square', now, 0.13, 250, 640, 0.15);
  }

  sfx_Skid(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    // Two-tone PSG tire screech
    this.scheduleSweepTone(ctx, master, 'square', now, 0.08, 960, 720, 0.12);
    this.scheduleSweepTone(ctx, master, 'square', now + 0.075, 0.09, 780, 560, 0.11);
  }

  sfx_Release(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    // Punchy Spin Dash launch zip + filtered air burst
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.18, 320, 1280, 0.18);
    this.scheduleNoiseSweep(ctx, master, 'bandpass', now, 0.16, 1100, 3200, 1.2, 0.15);
  }

  playHurtSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.18, 440, 125, 0.2);
    this.scheduleNoiseSweep(ctx, master, 'lowpass', now, 0.14, 1800, 320, 1.2, 0.18);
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
      this.scheduleSweepTone(ctx, dest, 'sine', start, 0.14, hz, hz * 0.99, 0.13);
    }
  }

  playDeathSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.44, 523.25, 110, 0.2);
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.44, 261.63, 55, 0.18);
  }

  playSplashSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'bandpass', now, 0.24, 620, 2200, 1.4, 0.22);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.02, 0.09, 580, 980, 0.14);
  }

  playAirDingSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sine', now, 0.06, 1046.5, 1046.5, 0.2);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.065, 0.14, 1318.51, 1318.51, 0.2);
  }

  playDrownSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'lowpass', now, 0.45, 520, 140, 1.5, 0.2);
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.14, 240, 120, 0.18);
    this.scheduleSweepTone(ctx, master, 'triangle', now + 0.14, 0.15, 190, 95, 0.17);
    this.scheduleSweepTone(ctx, master, 'triangle', now + 0.29, 0.18, 150, 65, 0.16);
  }

  playBreatheSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sine', now, 0.09, 320, 1180, 0.2);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.075, 0.14, 1396.91, 1396.91, 0.18);
  }

  playFireDashSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'bandpass', now, 0.26, 360, 1850, 1.3, 0.22);
    this.scheduleSweepTone(ctx, master, 'sawtooth', now, 0.2, 180, 72, 0.18);
  }

  playLightningJumpSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'square', now, 0.14, 520, 1680, 0.16);
    this.scheduleNoiseSweep(ctx, master, 'highpass', now, 0.09, 4500, 2600, 0.8, 0.18);
  }

  playBubbleBounceSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleSweepTone(ctx, master, 'sine', now, 0.08, 210, 520, 0.2);
    this.scheduleSweepTone(ctx, master, 'sine', now + 0.065, 0.11, 380, 760, 0.18);
  }

  playInstaShieldSfx(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    this.scheduleNoiseSweep(ctx, master, 'highpass', now, 0.09, 2800, 6200, 1.0, 0.18);
    this.scheduleSweepTone(ctx, master, 'triangle', now, 0.08, 980, 340, 0.16);
  }

  playExtraLifeJingle(): void {
    const target = this.getSfxTarget();
    if (target === undefined) return;
    const { ctx, master, now } = target;
    // Duck music bus gently while the 1-UP fanfare plays
    if (this.musicBus !== undefined && !this.paused && this.running) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(0.18, now, 0.02);
      this.musicBus.gain.setTargetAtTime(1, now + 0.72, 0.08);
    }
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
      this.scheduleSweepTone(ctx, master, 'square', now + offset, dur, hz, hz, 0.14);
      this.scheduleSweepTone(ctx, master, 'triangle', now + offset, dur, hz * 0.5, hz * 0.5, 0.16);
    }
  }

  private getSfxTarget(): { ctx: AudioContext; master: GainNode; now: number } | undefined {
    const ctx = this.ctx;
    const dest = this.sfxBus ?? this.masterGain;
    if (!this.running || this.paused || ctx === undefined || dest === undefined || ctx.state !== 'running') {
      return undefined;
    }
    return { ctx, master: dest, now: ctx.currentTime };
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
