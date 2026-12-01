import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Aiz1BgmPlayer } from './bgm-player.ts';

test('Aiz1BgmPlayer: exposes sfx_Jump, sfx_Skid, sfx_Release and all gameplay SFX safely without AudioContext', () => {
  const dummyBank = new Uint8Array(0x8000);
  const player = new Aiz1BgmPlayer(dummyBank);
  player.start();

  assert.equal(typeof player.sfx_Jump, 'function');
  assert.equal(typeof player.sfx_Skid, 'function');
  assert.equal(typeof player.sfx_Release, 'function');

  // Calling SFX methods when AudioContext is unavailable must be a clean no-op
  player.sfx_Jump();
  player.sfx_Skid();
  player.sfx_Release();
  player.playRingSfx();
  player.playSpinDashSfx(0x0400);
  player.playSpringSfx();
  player.playPopSfx();
  player.playCollapseSfx();
  player.playHurtSfx();
  player.playRingLossSfx();
  player.playDeathSfx();
  player.playSplashSfx();
  player.playAirDingSfx();
  player.playDrownSfx();
  player.playBreatheSfx();
  player.playFireDashSfx();
  player.playLightningJumpSfx();
  player.playBubbleBounceSfx();
  player.playInstaShieldSfx();
  player.playExtraLifeJingle();
  player.stop();
});

import {
  MAX_MUSIC_VOICE_PEAK,
  MUSIC_DUCK_GAIN,
  RING_SFX_PEAK,
  SFX_BUS_GAIN,
  ringSfxPan,
} from './bgm-player.ts';

interface FakeParam {
  value: number;
  setValueAtTime(v: number, t: number): void;
  setTargetAtTime(v: number, t: number, c: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
  cancelScheduledValues(t: number): void;
}

function makeParam(log?: Array<[string, number]>, name = ''): FakeParam {
  const param: FakeParam = {
    value: 0,
    setValueAtTime(v) {
      log?.push([`${name}.set`, v]);
      param.value = v;
    },
    setTargetAtTime(v) {
      log?.push([`${name}.target`, v]);
    },
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  };
  return param;
}

function installFakeAudioContext(
  pans: number[], gainLog: Array<[string, number]>, played?: Float32Array[][],
): () => void {
  const node = (extra: object = {}) => ({ connect() {}, disconnect() {}, ...extra });
  class FakeCtx {
    state = 'running';
    currentTime = 1;
    sampleRate = 44100;
    destination = node();
    resume = async () => {};
    suspend = async () => {};
    close = async () => {};
    createGain() {
      return node({ gain: makeParam(gainLog, 'gain') });
    }
    createOscillator() {
      return node({ type: 'sine', frequency: makeParam(gainLog, 'pitch'), start() {}, stop() {} });
    }
    createStereoPanner() {
      const pan = makeParam();
      const n = node({ pan });
      Object.defineProperty(pan, 'value', {
        get: () => 0,
        set: (v: number) => pans.push(v),
      });
      return n;
    }
    createBuffer(count: number, len: number) {
      const channels = Array.from({ length: count }, () => new Float32Array(len));
      return { channels, getChannelData: (index: number) => channels[index] };
    }
    createBufferSource() {
      return node({
        buffer: null as { channels: Float32Array[] } | null,
        loop: false, playbackRate: makeParam(),
        start(this: { buffer: { channels: Float32Array[] } | null }) { if (this.buffer) played?.push(this.buffer.channels); }, stop() {},
      });
    }
    createBiquadFilter() {
      return node({ type: 'lowpass', frequency: makeParam(), Q: makeParam(), gain: makeParam() });
    }
    createDynamicsCompressor() {
      return node({
        threshold: makeParam(),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam(),
        release: makeParam(),
      });
    }
  }
  const g = globalThis as unknown as { AudioContext?: unknown };
  const prev = g.AudioContext;
  g.AudioContext = FakeCtx;
  return () => {
    g.AudioContext = prev;
  };
}

test('ringSfxPan alternates left and right', () => {
  assert.ok(ringSfxPan(true) < 0);
  assert.ok(ringSfxPan(false) > 0);
  assert.equal(ringSfxPan(true), -ringSfxPan(false));
});

test('ring SFX is louder than the loudest single BGM voice and ducks the music', () => {
  assert.ok(RING_SFX_PEAK * SFX_BUS_GAIN > MAX_MUSIC_VOICE_PEAK * 2);
  assert.ok(MUSIC_DUCK_GAIN < 1 && MUSIC_DUCK_GAIN > 0);
});

test('playRingSfx pans left then right and ducks the music bus', () => {
  const pans: number[] = [];
  const gainLog: Array<[string, number]> = [];
  const restore = installFakeAudioContext(pans, gainLog);
  try {
    const player = new Aiz1BgmPlayer(new Uint8Array(0x8000));
    player.start();
    pans.length = 0;
    gainLog.length = 0;
    player.playRingSfx(true);
    player.playRingSfx(false);
    assert.deepEqual(pans, [ringSfxPan(true), ringSfxPan(false)]);
    assert.ok(
      gainLog.some(([k, v]) => k === 'gain.target' && v === MUSIC_DUCK_GAIN),
      'music bus ducked',
    );
    player.stop();
  } finally {
    restore();
  }
});

// One PSG note followed by a second one. Each test melody is generated locally.
function testSong(note: number, base = 0x8000): Uint8Array {
  return Uint8Array.of(0, 0, 0, 1, 1, 0, (base + 12) & 255, (base + 12) >>> 8,
    0, 0, 0, 0, note, 1, note + 1, 2, 0xf2);
}

test('countdown and invincibility switch audible melodies once and restore stage playback', () => {
  const events: Array<[string, number]> = [];
  const restore = installFakeAudioContext([], events);
  try {
    const bgm = new Aiz1BgmPlayer(testSong(0x81), {
      drowning: { bytes: testSong(0x99, 0x9000), base: 0x9000 },
      invincibility: { bytes: testSong(0x8d, 0xa000), base: 0xa000 },
    });
    bgm.start();
    const frame = (wasInvincible: boolean, invincible: boolean, air: number, digit: number, boss = false) => {
      events.length = 0;
      bgm.updateGameplayMusic(wasInvincible, invincible, air, digit, boss);
      bgm.stepFrame();
      return events.filter(([kind]) => kind === 'pitch.set').map(([, hz]) => Math.round(hz));
    };
    assert.deepEqual(frame(false, false, 30, -1), [65]);
    assert.deepEqual(frame(false, true, 30, -1), [131]);
    assert.deepEqual(frame(true, true, 30, -1), [139]);
    assert.deepEqual(frame(true, false, 30, -1), [65]);
    // The shell sees post-step air: 13 -> 12 has no digit; 12 -> 11 publishes the first 5.
    assert.deepEqual(frame(false, false, 12, -1), [69]);
    assert.deepEqual(frame(false, false, 11, 5), [262]);
    assert.deepEqual(frame(false, true, 11, 5), [277]);
    assert.deepEqual(frame(true, false, 9, 4), []);
    assert.deepEqual(frame(false, false, 30, -1), [65]);
    assert.deepEqual(frame(false, true, 30, -1, true), [69]);
    assert.deepEqual(frame(true, true, 11, 5), [262]);
    assert.deepEqual(frame(true, true, 30, -1), [131]);
    bgm.stop();
  } finally {
    restore();
  }
});

test('boss music takes precedence over stars and returns after the drowning countdown clears', () => {
  const events: Array<[string, number]> = [];
  const restore = installFakeAudioContext([], events);
  try {
    const bgm = new Aiz1BgmPlayer(testSong(0x81), {
      drowning: { bytes: testSong(0x99), base: 0x8000 },
      invincibility: { bytes: testSong(0x8d), base: 0x8000 },
      boss: { bytes: testSong(0x92), base: 0x8000 },
    });
    bgm.start();
    for (const digit of [-1, 5, -1]) {
      bgm.updateGameplayMusic(false, true, digit < 0 ? 30 : 11, digit, true);
      bgm.stepFrame();
    }
    assert.deepEqual(events.filter(([kind]) => kind === 'pitch.set').map(([, hz]) => Math.round(hz)), [175, 262, 175]);
    bgm.stop();
  } finally {
    restore();
  }
});

test('an unsupported event in an overlay song leaves the stage running on later frames', () => {
  const events: Array<[string, number]> = [];
  const restore = installFakeAudioContext([], events);
  try {
    const invalid = testSong(0x81);
    invalid[12] = 0xfe;
    const bgm = new Aiz1BgmPlayer(testSong(0x81), {
      drowning: { bytes: invalid, base: 0x8000 },
      invincibility: { bytes: testSong(0x8d), base: 0x8000 },
    });
    bgm.start();
    for (let i = 0; i < 2; i++) {
      bgm.updateGameplayMusic(false, false, 11, 5);
      bgm.stepFrame();
    }
    assert.deepEqual(events.filter(([kind]) => kind === 'pitch.set').map(([, hz]) => Math.round(hz)), [65, 69]);
    bgm.stop();
  } finally {
    restore();
  }
});

test('a rock break plays the decoded stereo buffer through the effects bus and respects pause', () => {
  const played: Float32Array[][] = [];
  const restore = installFakeAudioContext([], [], played);
  try {
    const bgm = new Aiz1BgmPlayer(testSong(0x81), undefined, [{
      psg: false,
      notes: [{ start: 0, ticks: 2, pan: 1, semitone: 12, volume: 0, noise: 0,
        attack: true, voice: undefined, modulation: undefined }],
    }]);
    bgm.start();
    bgm.playCollapseSfx();
    assert.equal(played.length, 1);
    assert.ok(played[0]?.[0]?.every(v => v === 0));
    assert.ok(played[0]?.[1]?.some(v => Math.abs(v) > 0.01));
    bgm.setPaused(true);
    bgm.playCollapseSfx();
    assert.equal(played.length, 1);
    bgm.stop();
  } finally {
    restore();
  }
});

test('refilling air ends drowning music even if the invincibility pointer was ambiguous', () => {
  const events: Array<[string, number]> = [];
  const restore = installFakeAudioContext([], events);
  try {
    const bgm = new Aiz1BgmPlayer(testSong(0x81), { drowning: { bytes: testSong(0x99), base: 0x8000 } });
    bgm.start();
    bgm.updateGameplayMusic(true, true, 11, 5);
    bgm.stepFrame();
    bgm.updateGameplayMusic(true, true, 30, -1);
    bgm.stepFrame();
    assert.deepEqual(events.filter(([kind]) => kind === 'pitch.set').map(([, hz]) => Math.round(hz)), [262, 65]);
    bgm.stop();
  } finally {
    restore();
  }
});

test('missile release plays its own cartridge effect through Web Audio and respects pause', () => {
  const played: Float32Array[][] = [];
  const restore = installFakeAudioContext([], [], played);
  try {
    const bgm = new Aiz1BgmPlayer(testSong(0x81), undefined, undefined, [{
      psg: false, notes: [{ start: 0, ticks: 2, pan: -1, semitone: 19, volume: 0,
        noise: 0, attack: true, voice: undefined, modulation: undefined }],
    }]);
    bgm.start();
    bgm.playMissileThrowSfx();
    assert.equal(played.length, 1);
    assert.ok(played[0]?.[0]?.some(v => Math.abs(v) > 0.01));
    assert.ok(played[0]?.[1]?.every(v => v === 0));
    bgm.setPaused(true);
    bgm.playMissileThrowSfx();
    assert.equal(played.length, 1);
    bgm.stop();
  } finally {
    restore();
  }
});

test('Tails flight ($BA) and tired ($BB) cartridge effects play through Web Audio and respect pause', () => {
  const played: Float32Array[][] = [];
  const restore = installFakeAudioContext([], [], played);
  try {
    const flyTrack = [{
      psg: false,
      notes: [{
        start: 0, ticks: 6, pan: 0, semitone: 30, volume: 11,
        noise: 0, attack: true, voice: undefined, modulation: undefined,
      }],
    }];
    const tiredTrack = [{
      psg: false,
      notes: [{
        start: 0, ticks: 8, pan: 0, semitone: 14, volume: 11,
        noise: 0, attack: true, voice: undefined, modulation: undefined,
      }],
    }];
    const bgm = new Aiz1BgmPlayer(testSong(0x81), undefined, undefined, undefined, flyTrack, tiredTrack);
    bgm.start();
    bgm.playTailsFlyingSfx();
    bgm.playTailsFlyTiredSfx();
    assert.equal(played.length, 2);
    assert.ok(played[0]?.[0]?.some(v => Math.abs(v) > 0.01));
    assert.ok(played[1]?.[0]?.some(v => Math.abs(v) > 0.01));
    bgm.setPaused(true);
    bgm.playTailsFlyingSfx();
    bgm.playTailsFlyTiredSfx();
    assert.equal(played.length, 2);
    bgm.stop();
  } finally {
    restore();
  }
});

test('SuperTransform ($9F) cartridge effect plays through Web Audio, is silent without it and respects pause', () => {
  const played: Float32Array[][] = [];
  const restore = installFakeAudioContext([], [], played);
  try {
    const track = [{
      psg: false,
      notes: [{
        start: 0, ticks: 19, pan: 0, semitone: 24, volume: 8,
        noise: 0, attack: true, voice: undefined, modulation: undefined,
      }],
    }];
    const bgm = new Aiz1BgmPlayer(testSong(0x81), undefined, undefined, undefined, undefined, undefined, track);
    bgm.start();
    bgm.playSuperTransformSfx();
    assert.equal(played.length, 1);
    assert.ok(played[0]?.[0]?.some(v => Math.abs(v) > 0.01));
    bgm.setPaused(true);
    bgm.playSuperTransformSfx();
    assert.equal(played.length, 1);
    bgm.stop();

    // A ROM whose effect could not be decoded stays silent instead of falling back to invented audio.
    const silent = new Aiz1BgmPlayer(testSong(0x81));
    silent.start();
    silent.playSuperTransformSfx();
    assert.equal(played.length, 1);
    silent.stop();
  } finally {
    restore();
  }
});

test('Super and stars share one song across the last ring, boss fights and air refills', () => {
  const events: Array<[string, number]> = [];
  const restore = installFakeAudioContext([], events);
  try {
    const bgm = new Aiz1BgmPlayer(testSong(0x81), {
      invincibility: { bytes: testSong(0x8d), base: 0x8000 },
      drowning: { bytes: testSong(0x99), base: 0x8000 },
      boss: { bytes: testSong(0x92), base: 0x8000 },
    });
    bgm.start();
    let hadStars = false;
    function frame(superForm: boolean, { air = 30, digit = -1, stars = false, boss = false } = {}) {
      events.length = 0;
      bgm.updateGameplayMusic(hadStars, stars, air, digit, boss, superForm);
      hadStars = stars;
      bgm.stepFrame();
      return events.filter(([kind]) => kind === 'pitch.set').map(([, hz]) => Math.round(hz));
    }
    assert.deepEqual(frame(false), [65]);
    assert.deepEqual(frame(true), [131]);
    assert.deepEqual(frame(true), [139]); // track advances while the flag stays set
    assert.deepEqual(frame(false, { air: 12 }), [65]); // last ring, before the first countdown digit
    assert.deepEqual(frame(false, { stars: true }), [131]);
    assert.deepEqual(frame(true), [139]); // stars expire on the transformation frame
    assert.deepEqual(frame(true, { air: 11, digit: 5 }), [262]);
    assert.deepEqual(frame(true), [131]); // breathed a bubble while Super
    assert.deepEqual(frame(false, { stars: true }), [139]); // stars outlast the last ring
    assert.deepEqual(frame(false), [65]);
    assert.deepEqual(frame(true, { air: 11, digit: 5 }), [262]);
    assert.deepEqual(frame(false, { air: 10, digit: 5 }), [277]); // last ring during countdown
    assert.deepEqual(frame(false), [65]);
    assert.deepEqual(frame(true, { boss: true }), [175]);
    assert.deepEqual(frame(false, { boss: true }), [185]); // last ring during boss music
    assert.deepEqual(frame(false), [65]);
    bgm.stop();
  } finally {
    restore();
  }
});
