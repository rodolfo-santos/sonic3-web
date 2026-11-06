import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SONIC_SPRITE_ROM_OFFSETS,
  buildSonicSprites,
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
});
