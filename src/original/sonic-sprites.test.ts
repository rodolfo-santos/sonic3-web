import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SONIC_FRAME_IDS,
  SONIC_SPRITE_ROM_OFFSETS,
  buildSonicSprites,
  computeSlopeRenderOrientation,
  extractSonicAnimations,
  extractSonicFrame,
} from './sonic-sprites.ts';

function createSyntheticSpriteRom(): Uint8Array {
  const rom = new Uint8Array(0x160000);

  // Set up frame 1
  const frame = 1;
  const plcTable = SONIC_SPRITE_ROM_OFFSETS.PLC_SONIC;
  const mapTable = SONIC_SPRITE_ROM_OFFSETS.MAP_SONIC;

  // PLC: offset 0x0100 from table base
  const plcOffset = 0x0100;
  rom[plcTable + frame * 2] = (plcOffset >> 8) & 0xff;
  rom[plcTable + frame * 2 + 1] = plcOffset & 0xff;

  const plcAddr = plcTable + plcOffset;
  // 1 DPLC request: startTile = 10, numTiles = 2 (header word = 0x100A)
  rom[plcAddr] = 0;
  rom[plcAddr + 1] = 1; // 1 request
  rom[plcAddr + 2] = 0x10; // (2 - 1) << 12 = 0x1000
  rom[plcAddr + 3] = 0x0a; // startTile = 10

  // Fill synthetic art at startTile 10 (0x100000 + 10 * 32 = 0x100140)
  const artBase = SONIC_SPRITE_ROM_OFFSETS.ART_UNC_SONIC + 10 * 32;
  rom[artBase] = 0x12; // pixels 1, 2
  rom[artBase + 1] = 0x34; // pixels 3, 4

  // Map: offset 0x0200 from table base
  const mapOffset = 0x0200;
  rom[mapTable + frame * 2] = (mapOffset >> 8) & 0xff;
  rom[mapTable + frame * 2 + 1] = mapOffset & 0xff;

  const mapAddr = mapTable + mapOffset;
  // 1 piece: 2x1 tiles (width=2, height=1 -> size = (1 << 2) | 0 = 0x04)
  // xOffset = -12 (0xfff4), yOffset = -20 (0xec), tileIndex = 0, hflip = false
  rom[mapAddr] = 0;
  rom[mapAddr + 1] = 1; // 1 piece
  rom[mapAddr + 2] = 0xec; // yOffset = -20
  rom[mapAddr + 3] = 0x04; // size: widthTiles=2, heightTiles=1
  rom[mapAddr + 4] = 0x00; // tileWord: palette=0, hflip=0, vflip=0, tileIndex=0
  rom[mapAddr + 5] = 0x00;
  rom[mapAddr + 6] = 0xff; // xOffset = -12 (0xfff4)
  rom[mapAddr + 7] = 0xf4;

  return rom;
}

test('extractSonicFrame decodes DPLC tiles and pieces from synthetic ROM', () => {
  const rom = createSyntheticSpriteRom();
  const spriteFrame = extractSonicFrame(rom, 1);

  assert.equal(spriteFrame.frameId, 1);
  assert.equal(spriteFrame.tileCount, 2);
  assert.equal(spriteFrame.tiles.length, 2 * 64);
  assert.equal(spriteFrame.tiles[0], 1);
  assert.equal(spriteFrame.tiles[1], 2);
  assert.equal(spriteFrame.tiles[2], 3);
  assert.equal(spriteFrame.tiles[3], 4);

  assert.equal(spriteFrame.pieces.length, 1);
  const p = spriteFrame.pieces[0]!;
  assert.equal(p.xOffset, -12);
  assert.equal(p.yOffset, -20);
  assert.equal(p.widthTiles, 2);
  assert.equal(p.heightTiles, 1);
  assert.equal(p.tileIndex, 0);
  assert.equal(p.hflip, false);
});

test('buildSonicSprites computes screen coordinates and handles horizontal flip (SP-3)', () => {
  const rom = createSyntheticSpriteRom();
  const spriteFrame = extractSonicFrame(rom, 1);
  const screenX = 160;
  const screenY = 100;
  const baseTileId = 1000;

  // Facing right: pieceX = screenX + xOffset = 160 + (-12) = 148
  const rightSprites = buildSonicSprites(spriteFrame, screenX, screenY, false, baseTileId);
  assert.equal(rightSprites.length, 1);
  const sRight = rightSprites[0]!;
  assert.equal(sRight.x, 148);
  assert.equal(sRight.y, 80); // 100 + (-20)
  assert.equal(sRight.widthTiles, 2);
  assert.equal(sRight.heightTiles, 1);
  assert.equal(sRight.hflip, false);
  assert.equal(sRight.baseTileId, 1000);

  // Facing left: pieceX = screenX - xOffset - widthPx = 160 - (-12) - 16 = 156
  // effectiveHFlip = !p.hflip = true
  const leftSprites = buildSonicSprites(spriteFrame, screenX, screenY, true, baseTileId);
  assert.equal(leftSprites.length, 1);
  const sLeft = leftSprites[0]!;
  assert.equal(sLeft.x, 156);
  assert.equal(sLeft.y, 80);
  assert.equal(sLeft.hflip, true);
  assert.equal(sLeft.vflip, false);

  // Vertical flip (objVFlip = true, docs/specs/player/sprites.md:138-143):
  // pieceY = screenY - yOffset - heightPx = 100 - (-20) - 8 = 112
  // effectiveVFlip = !p.vflip = true
  const vFlipSprites = buildSonicSprites(spriteFrame, screenX, screenY, false, baseTileId, true);
  assert.equal(vFlipSprites.length, 1);
  const sVFlip = vFlipSprites[0]!;
  assert.equal(sVFlip.x, 148);
  assert.equal(sVFlip.y, 112);
  assert.equal(sVFlip.hflip, false);
  assert.equal(sVFlip.vflip, true);
  assert.equal(sVFlip.priority, true);

  const lowPrioritySprites = buildSonicSprites(
    spriteFrame,
    screenX,
    screenY,
    false,
    baseTileId,
    false,
    false,
  );
  assert.equal(lowPrioritySprites[0]!.priority, false);
});

test('SONIC_FRAME_IDS defines WALK_BANKS, RUN_BANKS, PUSH, LOOK_UP, WAIT, and SPINDASH', () => {
  assert.equal(SONIC_FRAME_IDS.WALK_BANKS.length, 4);
  assert.deepEqual(SONIC_FRAME_IDS.WALK_BANKS[0], [0x07, 0x08, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06]);
  assert.deepEqual(SONIC_FRAME_IDS.WALK_BANKS[1], [0x0f, 0x10, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e]);
  assert.deepEqual(SONIC_FRAME_IDS.WALK_BANKS[2], [0x17, 0x18, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16]);
  assert.deepEqual(SONIC_FRAME_IDS.WALK_BANKS[3], [0x1f, 0x20, 0x19, 0x1a, 0x1b, 0x1c, 0x1d, 0x1e]);

  assert.equal(SONIC_FRAME_IDS.RUN_BANKS.length, 4);
  assert.deepEqual(SONIC_FRAME_IDS.RUN_BANKS[0], [0x21, 0x22, 0x23, 0x24]);
  assert.deepEqual(SONIC_FRAME_IDS.RUN_BANKS[1], [0x25, 0x26, 0x27, 0x28]);
  assert.deepEqual(SONIC_FRAME_IDS.RUN_BANKS[2], [0x29, 0x2a, 0x2b, 0x2c]);
  assert.deepEqual(SONIC_FRAME_IDS.RUN_BANKS[3], [0x2d, 0x2e, 0x2f, 0x30]);

  assert.deepEqual(SONIC_FRAME_IDS.PUSH, [0xb6, 0xb7, 0xb8, 0xb9]);
  assert.deepEqual(SONIC_FRAME_IDS.ROLL, [0x96, 0x97, 0x96, 0x98, 0x96, 0x99, 0x96, 0x9a]);
  assert.deepEqual(SONIC_FRAME_IDS.LOOK_UP, [0xc3, 0xc4]);
  assert.deepEqual(SONIC_FRAME_IDS.WAIT, [0xbb, 0xbc, 0xbc, 0xbd, 0xbd, 0xbe, 0xbe]);
  assert.deepEqual(SONIC_FRAME_IDS.SPINDASH, [
    0x86, 0x87, 0x86, 0x88, 0x86, 0x89, 0x86, 0x8a, 0x86, 0x8b,
  ]);
  assert.deepEqual(SONIC_FRAME_IDS.HURT, [0x8c, 0x8d]);
  assert.equal(SONIC_FRAME_IDS.DEATH, 0x8f);
  assert.equal(SONIC_FRAME_IDS.DROWN, 0xa9);
  assert.deepEqual(SONIC_FRAME_IDS.SPRING, [0x8e]);
  assert.equal(SONIC_FRAME_IDS.BREATHE, 0xac);
  assert.deepEqual(SONIC_FRAME_IDS.BALANCE, [0xa4, 0xa5, 0xa6]);
  assert.deepEqual(SONIC_FRAME_IDS.HANG, [0x90, 0x91, 0x92, 0x91]);
  assert.deepEqual(SONIC_FRAME_IDS.FLIP, [
    0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x3b, 0x3c,
  ]);
});

test('computeSlopeRenderOrientation implements Sonic_Ani_Slope (SP-5)', () => {
  // Flat ground (angle = 0x00), facing right
  const flatRight = computeSlopeRenderOrientation(0x00, false);
  assert.equal(flatRight.slopeBank, 0);
  assert.equal(flatRight.hFlip, false);
  assert.equal(flatRight.vFlip, false);

  // SP-5 (docs/specs/player/sprites.md:253): angle = 0xC0 (90 deg right wall), facing right (false)
  // Step 0 of WALK_BANKS[slopeBank] = $07 + $10 = $17 (bank 2), render_flags = $00 (hFlip=false, vFlip=false)
  const sp5 = computeSlopeRenderOrientation(0xc0, false);
  assert.equal(sp5.slopeBank, 2);
  assert.equal(SONIC_FRAME_IDS.WALK_BANKS[sp5.slopeBank][0], 0x17);
  assert.equal(sp5.hFlip, false);
  assert.equal(sp5.vFlip, false);

  // Ceiling (angle = 0x80), facing right: d0 = (0x80 - 1) = 0x7f -> ~0x7f = 0x80 -> +0x10 = 0x90
  // invertFlips = true, slopeBank = (0x90 >> 5) & 3 = 0, hFlip = true, vFlip = true
  const ceilingRight = computeSlopeRenderOrientation(0x80, false);
  assert.equal(ceilingRight.slopeBank, 0);
  assert.equal(ceilingRight.hFlip, true);
  assert.equal(ceilingRight.vFlip, true);
});

test('extractSonicAnimations extracts all animation banks from synthetic ROM', () => {
  const rom = createSyntheticSpriteRom();
  const anims = extractSonicAnimations(rom);

  assert.equal(anims.stand.frameId, 0xba);
  assert.equal(anims.wait.length, 7);
  assert.equal(anims.walkBanks.length, 4);
  assert.equal(anims.walkBanks[0]?.length, 8);
  assert.equal(anims.walkBanks[2]?.[0]?.frameId, 0x17);
  assert.equal(anims.runBanks.length, 4);
  assert.equal(anims.runBanks[0]?.length, 4);
  assert.equal(anims.runBanks[3]?.[3]?.frameId, 0x30);
  assert.equal(anims.push.length, 4);
  assert.equal(anims.lookUp.length, 2);
  assert.equal(anims.spindash.length, 10);
  assert.equal(anims.hurt.length, 2);
  assert.equal(anims.death.frameId, 0x8f);
  assert.equal(anims.drown.frameId, 0xa9);
  assert.equal(anims.spring.length, 1);
  assert.equal(anims.spring[0]?.frameId, 0x8e);
  assert.equal(anims.breathe.frameId, 0xac);
  assert.equal(anims.balance.length, 3);
  assert.equal(anims.hang.length, 4);
  assert.equal(anims.flip.length, 12);
  assert.equal(anims.vineSpin.length, 8);
  assert.equal(anims.vineSpin[0]?.frameId, 0x78);
  assert.equal(anims.vineSpin[7]?.frameId, 0x7f);
  assert.equal(anims.hollowTree.length, 15);
  assert.equal(anims.hollowTree[0]?.frameId, 0x69);
  assert.equal(anims.hollowTree[14]?.frameId, 0x77);
});

test('Super Sonic reads both mapping and tile requests relative to the Super tables', () => {
  const rom = createSyntheticSpriteRom();
  const view = new DataView(rom.buffer);
  const map = SONIC_SPRITE_ROM_OFFSETS.MAP_SUPER_SONIC;
  const plc = SONIC_SPRITE_ROM_OFFSETS.PLC_SUPER_SONIC;
  view.setUint16(map + 2, 0x500);
  view.setUint16(map + 0x500, 1);
  view.setInt16(map + 0x506, -7);
  view.setUint16(plc + 2, 0x500);
  view.setUint16(plc + 0x500, 1);
  view.setUint16(plc + 0x502, 5);
  rom[SONIC_SPRITE_ROM_OFFSETS.ART_UNC_SONIC + 5 * 32] = 0xa4;
  const powered = extractSonicFrame(rom, 1, true);
  assert.deepEqual([powered.tileCount, powered.tiles[0], powered.pieces[0]?.xOffset], [1, 10, -7]);
  const normal = extractSonicFrame(rom, 1);
  assert.deepEqual([normal.tileCount, normal.tiles[0], normal.pieces[0]?.xOffset], [2, 1, -12]);
});
