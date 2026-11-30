import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import {
  AIZ1_MUSIC_BANK_SIZE,
  AIZ1_MUSIC_ROM_OFFSET,
  SmpsSequencer,
} from '../../src/audio/index.ts';
import { positionToPixel } from '../../src/core/fixed/index.ts';
import { entryPriority, entryTileId, type PlaneDefinition } from '../../src/core/frame/scene.ts';
import { initPlayerState, stepPlayerFrame } from '../../src/core/player/modes.ts';
import { CoreState } from '../../src/core/state/core-state.ts';
import { PAD_RIGHT, STATUS_IN_AIR } from '../../src/core/state/types.ts';
import { loadAngelIslandAct1 } from '../../src/original/level.ts';
import {
  AIZ1_OBJECT_ART_TILES,
  VRAM_TOTAL_TILES,
  extractAiz1ObjectAssets,
} from '../../src/original/level-objects.ts';
import { extractSonicAnimations, extractSonicFrame, SONIC_FRAME_IDS } from '../../src/original/sonic-sprites.ts';

function findRealRom(): Uint8Array | undefined {
  const candidates = [
    process.env.SONIC3_ROM_PATH,
    '/rom/Sonic & Knuckles + Sonic The Hedgehog 3 (USA).md',
  ];
  for (const c of candidates) {
    if (!c) continue;
    try {
      const s = statSync(c);
      if (s.isFile() && s.size === 4 * 1024 * 1024) {
        return new Uint8Array(readFileSync(c));
      }
    } catch {
      // Candidate path not accessible or missing
    }
  }
  return undefined;
}

test('loadAngelIslandAct1 extracts Main Jungle stage data from real ROM', () => {
  const rom = findRealRom();
  if (!rom) return;

  const level = loadAngelIslandAct1(rom);

  // 1. Level Dimensions
  assert.equal(level.fgCols, 97);
  assert.equal(level.bgCols, 66);
  assert.equal(level.fgRows, 13);
  assert.equal(level.bgRows, 11);

  // 2. Chunks and Blocks count (Main Level: 77 primary + 670 secondary = 747 blocks)
  assert.equal(level.blockWords.length, 747 * 4);
  assert.equal(level.chunkWords.length, 256 * 64);

  // 3. Tiles count (Main Level: 190 primary + 585 secondary = 775 tiles)
  assert.equal(level.tiles.length, 775 * 64);

  // 4. Palette: 64 entries
  assert.equal(level.palette.length, 64);
  // Sonic blue highlight at line 0 index 2 (0x0e66)
  assert.equal(level.palette[2], 0x0e66);
  // AIZ Main sky color at line 1 index 1 (0x0eee)
  assert.equal(level.palette[17], 0x0eee);
  // AIZ Line 2 Color 15 (CRAM index 47)
  assert.equal(level.palette[47], 0x020e);

  // 5. Collision tables
  assert.equal(level.collision.angleArray.length, 256);
  assert.equal(level.collision.heightMaps.length, 4096);
  assert.equal(level.collision.heightMapsRot?.length, 4096);
  assert.equal(level.collision.solidIndexPrimary.length, 1536);
  assert.equal(level.collision.solidIndexSecondary.length, 1536);

  // 6. Terrain floor detection at start position (startPosition.y 1050 + y_radius 19 = 1069)
  const colResult = { dist: 0, angle: 0 };
  level.findFloor(5024, 1069, 'primary', colResult);
  assert.equal(colResult.dist, 0); // Exactly on the terrain surface at Y = 1069
  assert.equal(colResult.angle, 255); // Slight -1 step slope on natural terrain

  // 7. Start positions & Camera limits
  assert.equal(level.startPosition.x, 5024);
  assert.equal(level.startPosition.y, 1050);
  assert.equal(level.cameraLimits.minX, 4872);

  // 8. Animated palm tree foliage and waterfall tiles (docs/specs/level/animated-tiles.md)
  assert(level.animatedTiles !== undefined);
  assert.notEqual(level.tiles[742 * 64 + 9], 0x0d);
  assert.notEqual(level.tiles[766 * 64], 0);
  const updated = level.updateAnimatedTiles(2, false);
  assert.equal(typeof updated, 'boolean');
  assert.equal(level.cameraLimits.maxX, 24576);

  // 8. Tile Entry at Start Position
  const tileEntry = level.getTileEntryAt(5024, 1050, 'fg');
  assert.notEqual(tileEntry, 0);

  // Out of bounds queries return 0
  assert.equal(level.getTileEntryAt(-10, 100, 'fg'), 0);
  assert.equal(level.getTileEntryAt(100, -10, 'fg'), 0);
  assert.equal(level.getTileEntryAt(100000, 100, 'fg'), 0);

  // 9. Plane population helper
  const plane: PlaneDefinition = {
    widthTiles: 64,
    heightTiles: 32,
    entries: new Int32Array(64 * 32),
    hscroll: new Int16Array(224),
    vscroll: new Int16Array(20),
  };
  level.populatePlaneWindow(plane, 4872, 912, 'fg');
  let nonZeroCount = 0;
  for (let i = 0; i < plane.entries.length; i++) {
    if (plane.entries[i] !== 0) nonZeroCount++;
  }
  assert(nonZeroCount > 0, 'Expected non-zero plane entries in visible window');

  // Background Plane population with wrap
  level.populatePlaneWindow(plane, 0, 456, 'bg');
  let nonZeroBg = 0;
  for (let i = 0; i < plane.entries.length; i++) {
    if (plane.entries[i] !== 0) nonZeroBg++;
  }
  assert(nonZeroBg > 0, 'Expected non-zero background plane entries');

  // 10. AIZ1 Rings ($1E5A16..$1E5BBB) and Objects ($1E44DA..$1E4875)
  assert.equal(level.rings.length, 105);
  assert.deepEqual(level.rings[0], { x: 0, y: 0 });
  assert.deepEqual(level.rings[1], { x: 5832, y: 1004 });
  assert.deepEqual(level.rings[104], { x: 11344, y: 1060 });

  assert.equal(level.objects.length, 153);
  assert.deepEqual(level.objects[0], {
    x: 5904,
    y: 640,
    id: 2,
    subtype: 2,
    hflip: false,
    vflip: false,
  });
  assert.deepEqual(level.objects[152], {
    x: 12320,
    y: 672,
    id: 144,
    subtype: 0,
    hflip: false,
    vflip: false,
  });
});

test('stepPlayerFrame 120-frame real AIZ1 simulation keeps Sonic grounded and advancing right across terrain slopes', () => {
  const rom = findRealRom();
  if (!rom) return;

  const level = loadAngelIslandAct1(rom);
  const state = new CoreState();
  initPlayerState(state, 0, level.startPosition.x, level.startPosition.y, level.cameraLimits);

  for (let frame = 0; frame < 120; frame += 1) {
    stepPlayerFrame(state, PAD_RIGHT, level, 0);
    assert.equal(
      state.playerStatus(0) & STATUS_IN_AIR,
      0,
      `frame ${frame}: Sonic must remain grounded on AIZ1 terrain`,
    );
    const curY = positionToPixel(state.playerYPos(0));
    assert.ok(
      curY >= 1000 && curY <= 1100,
      `frame ${frame}: Sonic Y (${curY}) must track terrain without falling through floor`,
    );
  }

  const finalX = positionToPixel(state.playerXPos(0));
  assert.ok(
    finalX > level.startPosition.x + 200,
    `Sonic must advance right across AIZ1 slopes (start ${level.startPosition.x}, final ${finalX})`,
  );
});

test('stepPlayerFrame cliff drop and high-speed landing in AIZ1 converts air velocity to ground without clipping', () => {
  const rom = findRealRom();
  if (!rom) return;

  const level = loadAngelIslandAct1(rom);
  const state = new CoreState();
  initPlayerState(state, 0, 6150, 702, level.cameraLimits);

  let sawAirborne = false;
  let wasAirborne = false;
  let landingX = -1;
  let landingGroundVel = 0;

  for (let frame = 0; frame < 150; frame += 1) {
    stepPlayerFrame(state, PAD_RIGHT, level, 0);
    const py = positionToPixel(state.playerYPos(0));
    assert.ok(
      py >= 700 && py <= 1060,
      `frame ${frame}: Sonic Y (${py}) must remain within valid vertical terrain bounds`,
    );
    const inAir = (state.playerStatus(0) & STATUS_IN_AIR) !== 0;
    if (inAir) {
      sawAirborne = true;
    } else if (wasAirborne && landingX < 0) {
      landingX = positionToPixel(state.playerXPos(0));
      landingGroundVel = state.playerGroundVel(0);
      assert.equal(state.playerYVel(0), 0, 'yVel must zero upon landing on lower terrain');
    }
    wasAirborne = inAir;
  }

  assert.ok(sawAirborne, 'Sonic must drop off the upper cliff into air');
  assert.ok(
    landingX >= 6500 && landingX <= 6525,
    `Sonic must land on the lower valley floor around X=6512 (got X=${landingX})`,
  );
  assert.ok(
    landingGroundVel >= 0x0700,
    `Slope landing must convert cliff-drop velocity to high groundVel (got ${landingGroundVel})`,
  );

  // Real AIZ1 lower valley floor (Y_surface = 1068 at X = 6716) terminates at a 26px solid stone
  // ledge at X = 6720 (Y_surface = 1042, solid LRB bit 13). With WALL_PUSH_RADIUS = 10, Sonic
  // runs across the valley and stops cleanly at X = 6720 - 1 - 10 = 6709 without wall-clipping.
  const probe = { dist: 0, angle: 0 };
  level.findFloor(6716, 1068, 12, probe);
  assert.equal(probe.dist, 0, 'lower valley surface before X=6720 is at Y=1068');
  level.findFloor(6720, 1068, 12, probe);
  assert.equal(probe.dist, -26, 'solid 26px stone ledge rises to Y=1042 at X=6720');
  level.findWall(6720, 1057, 13, probe, 'right');
  assert.ok(probe.dist < 0, 'X=6720 ledge is solid on LRB bit 13');

  assert.equal(
    state.playerStatus(0) & STATUS_IN_AIR,
    0,
    'Sonic must be firmly grounded after landing on lower terrain',
  );
  const finalX = positionToPixel(state.playerXPos(0));
  const finalY = positionToPixel(state.playerYPos(0));
  assert.ok(finalX - landingX >= 190, `Sonic must run across lower valley floor (ran ${finalX - landingX}px)`);
  assert.equal(finalX, 6709, `Sonic stops cleanly against the X=6720 stone ledge without clipping (final X=${finalX})`);
  assert.ok(finalY >= 1045 && finalY <= 1055, `Sonic on lower terrain surface (final Y=${finalY})`);
});

test('extractSonicAnimations extracts authentic lookUp frames ($C3, $C4) from ROM', () => {
  const rom = findRealRom();
  if (!rom) return;

  const anims = extractSonicAnimations(rom);
  assert.equal(anims.lookUp.length, 2, 'lookUp animation must contain exactly 2 frames ($C3, $C4)');
  assert.equal(anims.lookUp[0]?.frameId, 0xc3);
  assert.equal(anims.lookUp[1]?.frameId, 0xc4);
  assert.ok((anims.lookUp[0]?.pieces.length ?? 0) > 0, 'lookUp frame $C3 must have sprite pieces');
  assert.ok((anims.lookUp[1]?.pieces.length ?? 0) > 0, 'lookUp frame $C4 must have sprite pieces');
  assert.ok((anims.lookUp[0]?.tileCount ?? 0) > 0, 'lookUp frame $C3 must have non-empty tiles');
  assert.ok((anims.lookUp[1]?.tileCount ?? 0) > 0, 'lookUp frame $C4 must have non-empty tiles');
});

test('SmpsSequencer steps real ROM Snd_AIZ1 for 2000 frames across all 9 tracks', () => {
  const rom = findRealRom();
  if (!rom) return;

  const bank = rom.subarray(AIZ1_MUSIC_ROM_OFFSET, AIZ1_MUSIC_ROM_OFFSET + AIZ1_MUSIC_BANK_SIZE);
  const seq = new SmpsSequencer(bank);

  assert.equal(seq.tracks.length, 9, 'Snd_AIZ1 must expose 6 FM/DAC + 3 PSG tracks');
  assert.equal(seq.initialTempoMod, 0x1f);

  let noteTriggers = 0;
  let dacTriggers = 0;

  for (let frame = 0; frame < 2000; frame++) {
    seq.stepFrame();
    for (const t of seq.tracks) {
      if (t.retriggered) {
        if (t.isDac) {
          dacTriggers += 1;
          assert.ok(t.dacSample >= 0x81 && t.dacSample <= 0xdf, `Valid DAC sample 0x${t.dacSample.toString(16)}`);
        } else {
          noteTriggers += 1;
          assert.ok(t.frequencyHz > 20 && t.frequencyHz < 20000, `Valid pitched frequency ${t.frequencyHz} Hz on ${t.name}`);
        }
      }
    }
  }

  for (const t of seq.tracks) {
    assert.equal(t.stopped, false, `Track ${t.name} must remain looping and active after 2000 frames`);
  }
  assert.ok(noteTriggers > 100, `Expected >100 melodic triggers, got ${noteTriggers}`);
  assert.ok(dacTriggers > 50, `Expected >50 DAC drum triggers, got ${dacTriggers}`);
});

test('extractAiz1ObjectAssets loads Ring and AIZ1 object VRAM art and ROM mappings', () => {
  const rom = findRealRom();
  if (!rom) return;

  const level = loadAngelIslandAct1(rom);
  const assets = extractAiz1ObjectAssets(rom, level.tiles);

  assert.equal(assets.vramTiles.length, VRAM_TOTAL_TILES * 64);
  assert.equal(assets.ring.length, 8);
  assert.equal(assets.monitor.length, 12);
  assert.equal(assets.springRed.length, 11);
  assert.equal(assets.springYellow.length, 11);
  assert.equal(assets.spikes.length, 8);
  assert.equal(assets.rock.length, 7);
  assert.equal(assets.foregroundPlant.length, 2);
  // docs/specs/objects/rhinobot-art.md: 8 frames (0..3 body, 4..7 exhaust smoke) + per-frame DPLC tiles
  assert.equal(assets.rhinobot.length, 8);
  assert.deepEqual(
    assets.rhinobot.map((f) => f.pieces.length),
    [3, 3, 1, 2, 1, 1, 1, 1],
  );
  assert.deepEqual(
    assets.rhinobotTiles.map((t) => t.length / 64),
    [21, 16, 12, 18, 3, 6, 6, 3],
  );
  assert.equal(assets.bloominator.length, 5);

  const hasNonZeroTile = (tileIdx: number): boolean => {
    const start = tileIdx * 64;
    for (let i = 0; i < 64; i++) {
      if ((assets.vramTiles[start + i] ?? 0) !== 0) return true;
    }
    return false;
  };

  assert.ok(hasNonZeroTile(AIZ1_OBJECT_ART_TILES.RING), 'Ring art must be populated at $06BC');
  assert.ok(hasNonZeroTile(AIZ1_OBJECT_ART_TILES.MONITORS), 'Monitor art must be populated at $04C4');
  assert.ok(
    hasNonZeroTile(AIZ1_OBJECT_ART_TILES.SPIKES_SPRINGS + 0x10),
    'Vertical spring art must be populated at $04A4',
  );
  assert.ok(
    hasNonZeroTile(AIZ1_OBJECT_ART_TILES.AIZ_MISC_1 + 0x64),
    'AIZForegroundPlant foliage art must be populated at $0333+$64',
  );
  assert.ok(
    (assets.foregroundPlant[0]?.pieces.length ?? 0) === 8,
    'ForegroundPlant frame 0 must have 8 sprite pieces',
  );
  assert.ok(
    (assets.ring[0]?.pieces.length ?? 0) === 1,
    'Ring frame 0 must have 1 sprite piece',
  );
});

test('Monkey Dude: local reference mapping and palm priority on the normal AIZ1 approach', t => {
  const rom = findRealRom();
  if (!rom) return t.skip('requires the read-only combined reference cartridge');
  assert.equal(createHash('sha1').update(rom).digest('hex'), 'cfbf98c36c776677290a872547ac47c53d2761d6');
  const level = loadAngelIslandAct1(rom);
  const monkeys = level.objects.filter(entry => entry.id === 0x8e);
  assert.ok(monkeys.length > 0, 'at least one Monkey Dude placement is required');
  for (const monkey of monkeys) {
    const trunkX = monkey.x + (monkey.hflip ? -16 : 16);
    const palm = level.getTileEntryAt(trunkX, monkey.y, 'fg');
    assert.ok(entryTileId(palm) > 0, 'trunk sample must contain a foreground tile');
    assert.ok(entryPriority(palm), 'trunk sample must have high VDP priority');
  }
  for (const frame of [SONIC_FRAME_IDS.STAND, ...SONIC_FRAME_IDS.WALK, ...SONIC_FRAME_IDS.RUN, ...SONIC_FRAME_IDS.ROLL]) {
    const { pieces } = extractSonicFrame(rom, frame);
    assert.ok(pieces.length > 0);
    assert.ok(pieces.every(p => !p.priority), 'normal Sonic pose has low mapping priority');
  }

  const { monkeyDude: frames } = extractAiz1ObjectAssets(rom, level.tiles);
  assert.equal(frames.length, 7, 'the hand and projectile require frame 6');
  for (const body of frames.slice(0, 3)) {
    assert.equal(body.pieces.length, 4);
    assert.equal(body.pieces.filter(p => p.priority).length, 1, 'one high-priority piece on the body');
  }
  for (const link of frames.slice(3, 6)) {
    assert.equal(link.pieces.length, 1);
    const p = link.pieces[0]!;
    assert.ok(p.widthTiles === 1 && p.heightTiles === 1 && !p.priority);
  }
  const shoulder = frames[3]!.pieces[0]!;
  const emptyHand = frames[4]!.pieces[0]!;
  assert.notEqual(emptyHand.tileOffset, shoulder.tileOffset, 'empty hand has its own artwork');
  assert.notEqual(emptyHand.vFlip, shoulder.vFlip, 'empty hand toggles the vertical flip');
  const coconut = frames[6]!.pieces;
  assert.equal(coconut.length, 1);
  const p = coconut[0]!;
  assert.ok(p.widthTiles === 2 && p.heightTiles === 2 && p.dx === -8 && p.dy === -8 && !p.priority);
});
