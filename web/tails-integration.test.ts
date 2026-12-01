import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createRingManagerState, createStageObjectsState } from '../src/core/objects/index.ts';
import { CoreState } from '../src/core/state/core-state.ts';
import {
  CHARACTER_TAILS,
  STATUS2_FIRE_SHIELD,
  STATUS_IN_AIR,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_UNDERWATER,
} from '../src/core/state/types.ts';
import { assembleRom, CARTRIDGE_SIZE, COMBINED_SIZE } from '../src/original/rom.ts';
import { buildSonicSprites, type SonicSpriteFrame } from '../src/original/sonic-sprites.ts';
import {
  TAILS_ANIM_IDS,
  TAILS_FRAME_COUNTS,
  TAILS_KEY_FRAMES,
  TAILS_VRAM_TILES,
  type TailsAnimScript,
  type TailsSpriteAssets,
} from '../src/original/tails-sprites.ts';
import { SoftwareRenderer } from '../src/render/renderer.ts';
import { AudioBridge, tailsFlightSfxCue } from './audio-bridge.ts';
import type { Aiz1BgmPlayer } from './audio/bgm-player.ts';
import {
  findSoundDriverData,
  readSfxSoundById,
  type EffectTrack,
  readSuperTransformSound,
  readTailsFlyTiredSound,
  readTailsFlyingSound,
} from './audio/collapse.ts';
import { SmpsSequencer } from '../src/audio/index.ts';
import { readGameplaySongs } from './audio/gameplay-songs.ts';
import { renderCollapse } from './audio/collapse-render.ts';
import { PlayerFrameSelector } from './player-frame.ts';

function makeSolidFrame(frameId: number, colorIdx: number, xOffset = -4, yOffset = -4): SonicSpriteFrame {
  const tiles = new Uint8Array(64).fill(colorIdx);
  return {
    frameId,
    tiles,
    tileCount: 1,
    pieces: colorIdx === 0
      ? []
      : [{
        xOffset,
        yOffset,
        widthTiles: 1,
        heightTiles: 1,
        tileIndex: 0,
        palette: 0,
        hflip: false,
        vflip: false,
        priority: false,
      }],
  };
}

function createSyntheticTailsAssets(): TailsSpriteAssets {
  const bodyFrames: SonicSpriteFrame[] = Array.from({ length: TAILS_FRAME_COUNTS.BODY }, (_, f) =>
    makeSolidFrame(f, f === 0 ? 0 : 8),
  );
  const tailFrames: SonicSpriteFrame[] = Array.from({ length: TAILS_FRAME_COUNTS.TAIL }, (_, f) =>
    makeSolidFrame(f, f === 0 ? 0 : 11),
  );

  const emptyScript: TailsAnimScript = { header: 0x07, frames: [TAILS_KEY_FRAMES.STAND], end: 'loop', param: 0 };
  const bodyScripts: TailsAnimScript[] = Array.from({ length: TAILS_FRAME_COUNTS.BODY_ANIMS }, () => emptyScript);
  bodyScripts[TAILS_ANIM_IDS.WALK] = {
    header: 0xff,
    frames: [0x07, 0x08, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06],
    end: 'loop',
    param: 0,
  };
  bodyScripts[TAILS_ANIM_IDS.RUN] = { header: 0xff, frames: [0x21, 0x22, 0x23, 0x24], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.ROLL] = { header: 0x01, frames: [0x96, 0x97, 0x98], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.ROLL2] = { header: 0x00, frames: [0x96, 0x97, 0x98], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.PUSH] = { header: 0xfd, frames: [0xa9, 0xaa, 0xab, 0xac], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.WAIT] = { header: 0x07, frames: [0xad, 0xaf, 0xae], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.DASH] = { header: 0xff, frames: [0xc3, 0xc4], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.FLY] = { header: 0x1f, frames: [0xa0], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.FLY2] = { header: 0x1f, frames: [0xa0], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.FLY_TIRED] = { header: 0x0b, frames: [0xa3, 0xa4], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.SWIM] = { header: 0x07, frames: [0xbd, 0xbe, 0xbf, 0xc0, 0xc1], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.SWIM2] = { header: 0x03, frames: [0xbd, 0xbe, 0xbf, 0xc0, 0xc1], end: 'loop', param: 0 };
  bodyScripts[TAILS_ANIM_IDS.SWIM_TIRED] = { header: 0x0b, frames: [0xc2, 0xcd, 0xce], end: 'loop', param: 0 };

  const tailScripts: TailsAnimScript[] = Array.from({ length: TAILS_FRAME_COUNTS.TAIL_ANIMS }, () => ({
    header: 0x20,
    frames: [0x00],
    end: 'loop',
    param: 0,
  }));
  tailScripts[0x01] = { header: 0x07, frames: [0x22, 0x23, 0x24, 0x25, 0x26], end: 'loop', param: 0 };
  tailScripts[0x03] = { header: 0xfc, frames: [0x05, 0x06, 0x07, 0x08], end: 'loop', param: 0 };
  tailScripts[0x09] = { header: 0x09, frames: [0x1e, 0x1f, 0x20, 0x21], end: 'loop', param: 0 };
  tailScripts[0x0b] = { header: 0x01, frames: [0x27, 0x28], end: 'loop', param: 0 };
  tailScripts[0x0c] = { header: 0x00, frames: [0x27, 0x28], end: 'loop', param: 0 };

  const tailAniSelection = new Uint8Array(TAILS_FRAME_COUNTS.TAIL_ANI_SELECTION);
  tailAniSelection[TAILS_ANIM_IDS.WAIT] = 0x01;
  tailAniSelection[TAILS_ANIM_IDS.ROLL] = 0x03;
  tailAniSelection[TAILS_ANIM_IDS.ROLL2] = 0x03;
  tailAniSelection[TAILS_ANIM_IDS.PUSH] = 0x09;
  tailAniSelection[TAILS_ANIM_IDS.FLY] = 0x0b;
  tailAniSelection[TAILS_ANIM_IDS.FLY2] = 0x0c;
  tailAniSelection[TAILS_ANIM_IDS.FLY_TIRED] = 0x0b;
  tailAniSelection[TAILS_ANIM_IDS.SWIM] = 0x00;
  tailAniSelection[TAILS_ANIM_IDS.SWIM2] = 0x00;
  tailAniSelection[TAILS_ANIM_IDS.SWIM_TIRED] = 0x00;

  const normalPalette = new Uint16Array(16);
  normalPalette[8] = 0x008e; // orange body color
  normalPalette[11] = 0x0eee; // white tail color
  const waterPaletteLine0 = new Uint16Array(16);
  waterPaletteLine0[8] = 0x0642;
  const superPaletteCycle = new Uint16Array(18);

  return {
    bodyFrames,
    tailFrames,
    bodyScripts,
    tailScripts,
    tailAniSelection,
    normalPalette,
    waterPaletteLine0,
    superPaletteCycle,
  };
}

function tryLoadMountedRom(): Uint8Array | undefined {
  let entries: string[];
  try {
    entries = readdirSync('/rom').sort();
  } catch {
    return undefined;
  }
  const cartridges: Uint8Array[] = [];
  for (const entry of entries) {
    if (!/\.(md|bin|gen)$/i.test(entry)) continue;
    const full = join('/rom', entry);
    try {
      const s = statSync(full);
      if (!s.isFile()) continue;
      if (s.size === COMBINED_SIZE) return new Uint8Array(readFileSync(full));
      if (s.size === CARTRIDGE_SIZE) cartridges.push(new Uint8Array(readFileSync(full)));
    } catch {
      // Ignore unreadable entries
    }
  }
  if (cartridges.length >= 2) {
    try {
      return assembleRom(cartridges.slice(0, 2));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

test('PlayerFrameSelector animates Tails flight, fatigue, swim, Status_Push and 8-way rolling tail', () => {
  const core = new CoreState();
  core.setPlayerCharacterId(0, CHARACTER_TAILS);
  core.setPlayerRoutine(0, 2);

  const stageObjects = createStageObjectsState([]);
  const tailsAssets = createSyntheticTailsAssets();
  const selector = new PlayerFrameSelector(
    core,
    stageObjects,
    { normalSonicAnims: undefined, superSonicAnims: undefined, tailsAssets },
    undefined,
  );

  // Idle -> body $AD, tail $22
  const idle = selector.select(false, 0);
  assert.equal(idle?.frame.frameId, 0xad);
  assert.equal(idle?.tail?.frame.frameId, 0x22);

  // Flying ascending (doubleJumpFlag > 0, prop > 0, yVel < 0) -> body $A0, fast propeller $27/$28
  core.setPlayerStatus(0, STATUS_IN_AIR);
  core.setPlayerDoubleJumpFlag(0, 2);
  core.setPlayerDoubleJumpProperty(0, 0xf0);
  core.setPlayerYVel(0, -0x0080);
  const flyUp1 = selector.select(false, 0);
  assert.equal(flyUp1?.frame.frameId, 0xa0);
  assert.equal(flyUp1?.tail?.frame.frameId, 0x27);
  const flyUp2 = selector.select(false, 0);
  assert.equal(flyUp2?.tail?.frame.frameId, 0x28);

  // Tired flying (prop === 0) -> body $A3, slow propeller $27
  core.setPlayerDoubleJumpProperty(0, 0);
  const flyTired = selector.select(false, 0);
  assert.equal(flyTired?.frame.frameId, 0xa3);
  assert.equal(flyTired?.tail?.frame.frameId, 0x27);

  // Underwater swimming (STATUS_UNDERWATER) -> body $BD, tail invisible (undefined)
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  core.setPlayerDoubleJumpProperty(0, 0x80);
  const swim = selector.select(false, 0);
  assert.equal(swim?.frame.frameId, 0xbd);
  assert.equal(swim?.tail, undefined);

  // Underwater tired swimming -> body $C2, tail invisible
  core.setPlayerDoubleJumpProperty(0, 0);
  const swimTired = selector.select(false, 0);
  assert.equal(swimTired?.frame.frameId, 0xc2);
  assert.equal(swimTired?.tail, undefined);

  // Rolling with upward-right velocity -> directional tail frame $09 (45 deg diagonal)
  core.setPlayerDoubleJumpFlag(0, 0);
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_ROLLING);
  core.setPlayerXVel(0, 0x0200);
  core.setPlayerYVel(0, -0x0200);
  const rolling = selector.select(false, 0);
  assert.equal(rolling?.frame.frameId, 0x96);
  assert.equal(rolling?.tail?.frame.frameId, 0x09);

  // Pushing via Status_Push in $FF branch -> body $A9, tail $1E
  core.setPlayerStatus(0, STATUS_PUSHING);
  core.setPlayerGroundVel(0, 0);
  const pushing = selector.select(false, 0);
  assert.equal(pushing?.frame.frameId, 0xa9);
  assert.equal(pushing?.tail?.frame.frameId, 0x1e);
});

test('SoftwareRenderer draws Tails body in front of Obj_Tails_Tail when body precedes tail in SAT order', () => {
  const assets = createSyntheticTailsAssets();
  const body = assets.bodyFrames[0xad]!; // color index 8 (0x008E)
  const tail = assets.tailFrames[0x22]!; // color index 11 (0x0EEE)

  const tiles = new Uint8Array(2048 * 64);
  tiles.set(body.tiles, TAILS_VRAM_TILES.PLAYER_2 * 64);
  tiles.set(tail.tiles, TAILS_VRAM_TILES.PLAYER_2_TAIL * 64);

  const palette = new Uint16Array(64);
  palette.set(assets.normalPalette, 0);

  // Same order as SpriteAssembler: body first, tail second
  const sprites = [
    ...buildSonicSprites(body, 160, 100, false, TAILS_VRAM_TILES.PLAYER_2, false, true),
    ...buildSonicSprites(tail, 160, 100, false, TAILS_VRAM_TILES.PLAYER_2_TAIL, false, true),
  ];

  const renderer = new SoftwareRenderer();
  const fb = renderer.render({
    tiles,
    palette,
    sprites,
    backgroundColorIndex: 0,
    spriteLimits: true,
  });

  // Also render body-only to get exact expected RGBA of body pixel at (160, 100)
  const bodyOnlyFb = renderer.render(
    {
      tiles,
      palette,
      sprites: buildSonicSprites(body, 160, 100, false, TAILS_VRAM_TILES.PLAYER_2, false, true),
      backgroundColorIndex: 0,
      spriteLimits: true,
    },
    new Uint32Array(320 * 224),
  );
  const tailOnlyFb = renderer.render(
    {
      tiles,
      palette,
      sprites: buildSonicSprites(tail, 160, 100, false, TAILS_VRAM_TILES.PLAYER_2_TAIL, false, true),
      backgroundColorIndex: 0,
      spriteLimits: true,
    },
    new Uint32Array(320 * 224),
  );

  const pixelIdx = 100 * 320 + 160;
  assert.notEqual(bodyOnlyFb[pixelIdx], tailOnlyFb[pixelIdx]);
  assert.equal(fb[pixelIdx], bodyOnlyFb[pixelIdx], 'Body pixel must occlude overlapping Obj_Tails_Tail pixel');
});

test('tailsFlightSfxCue and AudioBridge fire $BA/$BB every 16 frames above water and stay silent underwater', () => {
  const core = new CoreState();
  core.setPlayerCharacterId(0, CHARACTER_TAILS);
  core.setPlayerRoutine(0, 2);
  core.setPlayerStatus(0, STATUS_IN_AIR);
  core.setPlayerStatusSecondary(0, STATUS2_FIRE_SHIELD);
  core.setPlayerDoubleJumpFlag(0, 1);
  core.setPlayerDoubleJumpProperty(0, 0xf0);

  const flyingFrames: number[] = [];
  const tiredFrames: number[] = [];
  let fireDashTriggered = 0;

  const fakeBgm = {
    updateGameplayMusic() {},
    stepFrame() {},
    playFireDashSfx() { fireDashTriggered++; },
    playTailsFlyingSfx() { flyingFrames.push(core.levelFrameCounter); },
    playTailsFlyTiredSfx() { tiredFrames.push(core.levelFrameCounter); },
  } as unknown as Aiz1BgmPlayer;

  const rings = createRingManagerState();
  const objects = createStageObjectsState([]);
  const bridge = new AudioBridge(() => fakeBgm, undefined);

  // Trigger flight transition while holding Fire Shield: Tails must NOT play Sonic's Fire Dash SFX
  core.setPlayerDoubleJumpFlag(0, 0);
  bridge.capture(core, rings, objects);
  core.setPlayerDoubleJumpFlag(0, 1);
  core.levelFrameCounter = 0;
  bridge.afterFrame(core, rings, objects, 0);
  assert.equal(fireDashTriggered, 0);

  // Run 48 frames with energy > 0 -> should trigger at frames 8, 24, 40 (every 16 frames)
  for (let f = 0; f < 48; f++) {
    core.levelFrameCounter = f;
    bridge.capture(core, rings, objects);
    bridge.afterFrame(core, rings, objects, f);
  }
  assert.deepEqual(flyingFrames, [8, 24, 40]);
  assert.deepEqual(tiredFrames, []);

  // Switch to tired (energy === 0) for 32 frames -> should trigger $BB at 56, 72
  core.setPlayerDoubleJumpProperty(0, 0);
  for (let f = 48; f < 80; f++) {
    core.levelFrameCounter = f;
    bridge.capture(core, rings, objects);
    bridge.afterFrame(core, rings, objects, f);
  }
  assert.deepEqual(tiredFrames, [56, 72]);

  // Underwater -> silent
  core.setPlayerStatus(0, STATUS_IN_AIR | STATUS_UNDERWATER);
  core.levelFrameCounter = 88;
  assert.equal(tailsFlightSfxCue(core), undefined);
});

test('real /rom decodes Tails SMPS SFX $BA (Flying) and $BB (FlyTired) at runtime when mounted', () => {
  const rom = tryLoadMountedRom();
  if (rom === undefined) return;

  const driver = findSoundDriverData(rom);
  assert.ok(driver, 'Sound driver data block must be located in mounted ROM');

  assertAudibleFm(readTailsFlyingSound(rom, driver));
  assertAudibleFm(readTailsFlyTiredSound(rom, driver));
});

test('AudioBridge plays sfx_SuperTransform ($9F) once on the edge where the transformation starts', () => {
  const core = new CoreState();
  let transformCues = 0;
  const fakeBgm = {
    updateGameplayMusic() {},
    stepFrame() {},
    playSuperTransformSfx() { transformCues++; },
  } as unknown as Aiz1BgmPlayer;
  const rings = createRingManagerState();
  const objects = createStageObjectsState([]);
  const bridge = new AudioBridge(() => fakeBgm, undefined);

  function frame(timer: number): void {
    bridge.capture(core, rings, objects);
    core.setSuperTransformFrames(0, timer);
    bridge.afterFrame(core, rings, objects, 0);
  }

  frame(0);
  assert.equal(transformCues, 0);
  frame(60); // gesture completes: timer leaves zero
  assert.equal(transformCues, 1);
  for (let t = 59; t >= 0; t--) frame(t); // countdown and the final zero are not edges
  assert.equal(transformCues, 1);
  frame(0);
  assert.equal(transformCues, 1);
  frame(60); // a second transformation plays the cue again
  assert.equal(transformCues, 2);
});

test('real /rom decodes sfx_SuperTransform ($9F) at runtime when mounted', () => {
  const rom = tryLoadMountedRom();
  if (rom === undefined) return;

  const driver = findSoundDriverData(rom);
  assert.ok(driver, 'Sound driver data block must be located in mounted ROM');
  assertAudibleFm(readSuperTransformSound(rom, driver));
});

function assertAudibleFm(tracks: EffectTrack[] | undefined): void {
  assert.ok(tracks?.some(track => !track.psg && track.notes.length > 0));
  assert.ok(renderCollapse(tracks!, 24000).some(channel => channel.some(sample => Math.abs(sample) > 0.01)));
}

test('mounted ROM supplies audible Fire Breath effects, encounter songs and the second act theme', t => {
  const rom = tryLoadMountedRom();
  if (!rom) return t.skip('ROM local ausente');
  const driver = findSoundDriverData(rom);
  assert.ok(driver);
  for (const id of [0x4d, 0x4e, 0x4f, 0x51, 0x6e, 0xb4, 0xb8]) {
    const tracks = readSfxSoundById(rom, driver, id);
    assert.ok(tracks && tracks.some(track => track.notes.length > 0), `efeito ${id} tem notas`);
    const pcm = renderCollapse(tracks, 24000);
    assert.ok(pcm.every(channel => channel.every(Number.isFinite)));
    assert.ok(pcm.some(channel => channel.some(sample => Math.abs(sample) > 0.001)), `efeito ${id} audível`);
  }
  const songs = readGameplaySongs(rom, driver);
  for (const data of [songs?.boss, songs?.results, songs?.aiz2]) {
    assert.ok(data);
    const song = new SmpsSequencer(data.bytes, data.base);
    let pitched = false;
    for (let i = 0; i < 600; i++) {
      song.stepFrame();
      pitched ||= song.tracks.some(track => !track.isDac && !track.resting && track.frequencyHz > 0);
    }
    assert.ok(pitched);
  }
});
