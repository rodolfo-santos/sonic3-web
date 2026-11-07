// Independent verification suite for terrain collision, slopes, mirroring, and 2-block queries.
// Clean-room specification: docs/specs/level/collision.md (D3c; sonic3k.asm:9575-9601, 19151-19709@73de97c).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BLOCK_H_FLIP,
  BLOCK_ID_MASK,
  BLOCK_SOLID_PRIMARY,
  BLOCK_SOLID_SECONDARY,
  BLOCK_V_FLIP,
  findCeiling,
  findFloor,
  findFloorInBlock,
  findFloorTwoBlocks,
  findWall,
  findWallInBlock,
  findWallTwoBlocks,
  type ChunkTable,
  type CollisionResult,
  type LevelCollisionData,
  type LevelLayout,
} from '../../src/core/collision/index.ts';

function createCollisionFixture(): LevelCollisionData {
  const angleArray = new Uint8Array(256);
  const heightMaps = new Uint8Array(4096);
  const heightMapsRot = new Uint8Array(4096);
  const solidIndexPrimary = new Uint8Array(1536);
  const solidIndexSecondary = new Uint8Array(1536);

  // Shape 1: Flat solid block (height = 16 across all 16 columns, angle = 0x00)
  angleArray[1] = 0x00;
  for (let col = 0; col < 16; col += 1) {
    heightMaps[(1 << 4) | col] = 16;
  }

  // Shape 2: 45-degree slope rising left-to-right (col 0 = 1 .. col 15 = 16, angle = 0x20)
  angleArray[2] = 0x20;
  for (let col = 0; col < 16; col += 1) {
    heightMaps[(2 << 4) | col] = col + 1;
  }

  // Shape 3: Vertical solid wall (width = 16 across all 16 rows, angle = 0x40)
  angleArray[3] = 0x40;
  for (let row = 0; row < 16; row += 1) {
    heightMapsRot[(3 << 4) | row] = 16;
  }

  // Shape 4: 22.5-degree shallow slope — lower half (heights 1..8 across cols 0..15, angle = 0x10)
  angleArray[4] = 0x10;
  for (let col = 0; col < 16; col += 1) {
    heightMaps[(4 << 4) | col] = (col >> 1) + 1;
  }

  // Shape 5: 22.5-degree shallow slope — upper half (heights 9..16 across cols 0..15, angle = 0x10)
  angleArray[5] = 0x10;
  for (let col = 0; col < 16; col += 1) {
    heightMaps[(5 << 4) | col] = (col >> 1) + 9;
  }

  // Shape 6: Half-ledge block (cols 0..7 height = 16, cols 8..15 height = 0, angle = 0x00)
  angleArray[6] = 0x00;
  for (let col = 0; col < 8; col += 1) {
    heightMaps[(6 << 4) | col] = 16;
  }

  // Shape 7: Angled wall (row 0 = 1 .. row 15 = 16 in heightMapsRot, angle = 0x30)
  angleArray[7] = 0x30;
  for (let row = 0; row < 16; row += 1) {
    heightMapsRot[(7 << 4) | row] = row + 1;
  }

  // Map block IDs 1..7 on primary and secondary paths
  for (let id = 1; id <= 7; id += 1) {
    solidIndexPrimary[id] = id;
    solidIndexSecondary[id] = id;
  }

  // Block 10: Asymmetric path shape (Primary -> Shape 4 shallow slope, Secondary -> Shape 2 45-deg slope)
  solidIndexPrimary[10] = 4;
  solidIndexSecondary[10] = 2;

  return {
    angleArray,
    heightMaps,
    heightMapsRot,
    solidIndexPrimary,
    solidIndexSecondary,
  };
}

test('D3c Vectors CL-1, CL-2, CL-3: flat floor support, airborne extension, and penetration regression across all columns', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0x03 };

  // Two-block stack in Chunk 1:
  // - blockRow 0 (y = 0..15): empty air (blockId = 0)
  // - blockRow 1 (y = 16..31): flat solid floor (Block 1, h = 16)
  const layout: LevelLayout = {
    getChunkId: (chunkRow, chunkCol) => (chunkRow === 0 && chunkCol === 0 ? 1 : 0),
  };
  const chunks: ChunkTable = {
    getBlockDesc: (chunkId, blockRow, blockCol) =>
      chunkId === 1 && blockRow === 1 && blockCol === 0 ? 1 | BLOCK_SOLID_PRIMARY : 0,
  };

  for (let col = 0; col < 16; col += 1) {
    // CL-1: exact alignment at base of upper empty block (Y = 15 -> dist2 = -16, dist = -16 + 16 = 0)
    findFloorTwoBlocks(col, 15, 'primary', layout, chunks, collision, out);
    assert.equal(out.dist, 0, `col ${col}: dist must be 0 on surface`);
    assert.equal(out.angle, 0x00, `col ${col}: flat angle must be 0x00`);

    // CL-2: airborne 5px above floor top (Y = 10 -> dist2 = 15 - (16 + 10) = -11, dist = -11 + 16 = +5)
    findFloorTwoBlocks(col, 10, 'primary', layout, chunks, collision, out);
    assert.equal(out.dist, 5, `col ${col}: dist must be +5 when 5px above surface`);
    assert.equal(out.angle, 0x00);

    // CL-3: penetrating 3px into solid block at row 1 (Y = 18, yLocal = 2 -> regresses to empty row 0: dist2 = 13, dist = 13 - 16 = -3)
    collision.angleArray[1] = 0x10;
    out.angle = 0x03;
    findFloorTwoBlocks(col, 18, 'primary', layout, chunks, collision, out);
    assert.equal(out.dist, -3, `col ${col}: dist must be -3 when penetrating 3px`);
    assert.equal(out.angle, 0x10, `col ${col}: regression into empty upper block preserves 1st-block angle`);
    collision.angleArray[1] = 0x00;
  }
});

test('D3c Vector CL-4 & Slopes: authentic dist = 15 - (h + (Y & 0x0F)) across 45-degree ramp and partial ledges', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const slope45Desc = 2 | BLOCK_SOLID_PRIMARY;

  // Sweep columns 0..14 where 0 < expectedHeight < 16 (direct return in 1st block: surfaceY = 15 - expectedHeight)
  for (let col = 0; col < 15; col += 1) {
    const expectedHeight = col + 1;
    const surfaceY = 15 - expectedHeight;

    findFloorInBlock(slope45Desc, col, surfaceY, 'primary', collision, out);
    assert.equal(out.dist, 0, `45-deg col ${col}: dist = 0 at surfaceY ${surfaceY}`);
    assert.equal(out.angle, 0x20, `45-deg col ${col}: angle = 0x20`);

    if (surfaceY >= 2) {
      findFloorInBlock(slope45Desc, col, surfaceY - 2, 'primary', collision, out);
      assert.equal(out.dist, 2, `45-deg col ${col}: dist = +2 above surface`);
    }

    if (surfaceY <= 13) {
      findFloorInBlock(slope45Desc, col, surfaceY + 2, 'primary', collision, out);
      assert.equal(out.dist, -2, `45-deg col ${col}: dist = -2 below surface`);
    }
  }

  // Column 15 has expectedHeight = 16: in single-block evaluation, dist = 15 - (16 + yLocal) = -1 - yLocal
  findFloorInBlock(slope45Desc, 15, 0, 'primary', collision, out);
  assert.equal(out.dist, -1, '45-deg col 15 (h = 16): dist = -1 at yLocal = 0');
  assert.equal(out.angle, 0x20);

  // Partial ledge (Shape 6): cols 0..7 have h = 16 (dist = -1 - yLocal), cols 8..15 have h = 0 (dist = 15 - yLocal)
  const ledgeDesc = 6 | BLOCK_SOLID_PRIMARY;
  for (let col = 0; col < 16; col += 1) {
    findFloorInBlock(ledgeDesc, col, 10, 'primary', collision, out);
    if (col < 8) {
      assert.equal(out.dist, -11, `ledge col ${col} (h = 16) at yLocal = 10 must return -11`);
    } else {
      assert.equal(out.dist, 5, `ledge col ${col} (h = 0) at yLocal = 10 must return 15 - 10 = 5`);
    }
  }
});

test('D3c Vector CL-5 & Mirroring: H-flip, authentic V-flip ((-((angle + 0x40) & 0xFF)) - 0x40) & 0xFF, and H+V flip', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // 1. H-flip on 45-degree slope: col -> 15 - col, angle -> (-0x20) & 0xff = 0xe0
  const hFlipDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP;
  for (let col = 1; col < 16; col += 1) {
    const mirroredCol = 15 - col;
    const expectedHeight = mirroredCol + 1; // 1..15
    const surfaceY = 15 - expectedHeight;

    findFloorInBlock(hFlipDesc, col, surfaceY, 'primary', collision, out);
    assert.equal(out.dist, 0, `H-flip col ${col}: surface matches mirrored col ${mirroredCol}`);
    assert.equal(out.angle, 0xe0, 'H-flip angle is 0xE0 (-0x20)');
  }

  // 2. V-flip on 45-degree slope (sonic3k.asm:19283-19286@73de97c):
  // angle -> ((-((0x20 + 0x40) & 0xff)) - 0x40) & 0xff = (-0x60 - 0x40) & 0xff = 0x60
  // At col 8, unflipped h = 9 -> V-flip negates h to -9 (upper solid band covering yLocal = 0..8)
  const vFlipDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_V_FLIP;
  findFloorInBlock(vFlipDesc, 8, 4, 'primary', collision, out);
  assert.equal(out.angle, 0x60, 'V-flip angle is ((-((0x20 + 0x40) & 0xFF)) - 0x40) & 0xFF = 0x60');
  // At yLocal = 4: sum = 4 + (-9) = -5 < 0 -> dist = -1 - yLocal = -5
  assert.equal(out.dist, -5, 'V-flip with yLocal + h < 0 returns -1 - yLocal');

  findFloorInBlock(vFlipDesc, 8, 10, 'primary', collision, out);
  // At yLocal = 10: sum = 10 + (-9) = +1 >= 0 -> dist = 15 - yLocal = 5
  assert.equal(out.dist, 5, 'V-flip with yLocal + h >= 0 returns 15 - yLocal');

  // 3. Combined H-flip + V-flip on floor:
  // H-flip first: angle1 = (-0x20) & 0xff = 0xe0.
  // V-flip second: angle2 = ((-((0xe0 + 0x40) & 0xff)) - 0x40) & 0xff = (-0x20 - 0x40) & 0xff = 0xa0.
  // Column is mirrored (col 8 -> 7, h = 8) and height is negated (h = -8).
  const hvFlipDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP | BLOCK_V_FLIP;
  findFloorInBlock(hvFlipDesc, 8, 3, 'primary', collision, out);
  assert.equal(out.angle, 0xa0, 'H+V flip angle is 0xA0');
  assert.equal(out.dist, -4, 'H+V flip at yLocal = 3 (sum = 3 - 8 = -5 < 0) returns -1 - 3 = -4');

  findFloorInBlock(hvFlipDesc, 8, 10, 'primary', collision, out);
  assert.equal(out.dist, 5, 'H+V flip at yLocal = 10 (sum = 10 - 8 = +2 >= 0) returns 15 - 10 = 5');
});

test('D3c Solidity Paths: primary vs secondary path isolation, empty block 0, and angle preservation', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0x03 };

  // Block ID 0 is passable (dist = 15 - yLocal) and preserves out.angle
  findFloorInBlock(BLOCK_SOLID_PRIMARY | BLOCK_SOLID_SECONDARY, 4, 10, 'primary', collision, out);
  assert.equal(out.dist, 5);
  assert.equal(out.angle, 0x03);

  // Block ID with shapeId = 0 is passable and preserves out.angle
  const unmappedDesc = (999 & BLOCK_ID_MASK) | BLOCK_SOLID_PRIMARY;
  findFloorInBlock(unmappedDesc, 4, 10, 'primary', collision, out);
  assert.equal(out.dist, 5);
  assert.equal(out.angle, 0x03);

  // Block 10 maps to Shape 4 (shallow slope, h = 5 at col 8, angle = 0x10) on primary
  // and Shape 2 (45-deg slope, h = 9 at col 8, angle = 0x20) on secondary
  const dualPathDesc = 10 | BLOCK_SOLID_PRIMARY | BLOCK_SOLID_SECONDARY;
  findFloorInBlock(dualPathDesc, 8, 15 - 5, 'primary', collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x10);

  findFloorInBlock(dualPathDesc, 8, 15 - 9, 'secondary', collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x20);
});

test('D3c Wall Collision: surfaceX = 15 - expectedWidth, V/H flips, and missing rotated map', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Shape 7: angled wall where row r has expectedWidth = r + 1
  const wallDesc = 7 | BLOCK_SOLID_PRIMARY;
  for (let row = 0; row < 15; row += 1) {
    const expectedWidth = row + 1;
    const surfaceX = 15 - expectedWidth;
    findWallInBlock(wallDesc, surfaceX, row, 'primary', collision, out);
    assert.equal(out.dist, 0, `wall row ${row}: dist = 0 at surfaceX ${surfaceX}`);
    assert.equal(out.angle, 0x30);
  }

  // V-flip on wall inverts row lookup (row -> 15 - row) and reflects angle:
  // ((-((0x30 + 0x40) & 0xff)) - 0x40) & 0xff = (-0x70 - 0x40) & 0xff = 0x50
  const vFlipWallDesc = 7 | BLOCK_SOLID_PRIMARY | BLOCK_V_FLIP;
  const mirroredRowWidth = (15 - 2) + 1; // row 13 -> width 14 -> surfaceX = 15 - 14 = 1
  findWallInBlock(vFlipWallDesc, 15 - mirroredRowWidth, 2, 'primary', collision, out);
  assert.equal(out.dist, 0, 'V-flip wall queries row 15 - 2 = 13 (width 14, surfaceX = 1)');
  assert.equal(out.angle, 0x50, 'V-flip wall angle is 0x50');

  // H-flip on wall negates wallWidth (row 4 -> width 5 -> -5) and negates angle (-0x30 & 0xFF = 0xD0)
  const hFlipWallDesc = 7 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP;
  findWallInBlock(hFlipWallDesc, 2, 4, 'primary', collision, out);
  assert.equal(out.angle, 0xd0, 'H-flip wall angle is (-0x30) & 0xFF = 0xD0');
  assert.equal(out.dist, -3, 'H-flip wall at xLocal = 2 (sum = 2 - 5 = -3 < 0) returns -1 - 2 = -3');

  findWallInBlock(hFlipWallDesc, 10, 4, 'primary', collision, out);
  assert.equal(out.dist, 5, 'H-flip wall at xLocal = 10 (sum = 10 - 5 = +5 >= 0) returns 15 - 10 = 5');

  // Missing heightMapsRot returns passable (dist = 15 - xLocal) and preserves out.angle
  const noRotCollision: LevelCollisionData = {
    angleArray: collision.angleArray,
    heightMaps: collision.heightMaps,
    solidIndexPrimary: collision.solidIndexPrimary,
    solidIndexSecondary: collision.solidIndexSecondary,
  };
  out.angle = 0x03;
  findWallInBlock(3 | BLOCK_SOLID_PRIMARY, 10, 4, 'primary', noRotCollision, out);
  assert.equal(out.dist, 5);
  assert.equal(out.angle, 0x03);
});

test('D3c 2-Block & Multi-Chunk Traversal: continuous 32px ramp across 2 horizontal blocks and chunk boundary', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Build a 2-chunk layout where:
  // - blockRow 2 (y = 32..47) is empty air above the ramp
  // - Chunk 1 at (chunkRow = 0, chunkCol = 0) has Block 4 (shallow slope lower half, heights 1..8) at (blockRow = 3, blockCol = 7) [x = 112..127]
  // - Chunk 2 at (chunkRow = 0, chunkCol = 1) has Block 5 (shallow slope upper half, heights 9..16) at (blockRow = 3, blockCol = 0) [x = 128..143]
  const layout: LevelLayout = {
    getChunkId: (chunkRow, chunkCol) => {
      if (chunkRow !== 0) return 0;
      if (chunkCol === 0) return 1;
      if (chunkCol === 1) return 2;
      return 0;
    },
  };

  const chunks: ChunkTable = {
    getBlockDesc: (chunkId, blockRow, blockCol) => {
      if (blockRow !== 3) return 0;
      if (chunkId === 1 && blockCol === 7) return 4 | BLOCK_SOLID_PRIMARY;
      if (chunkId === 2 && blockCol === 0) return 5 | BLOCK_SOLID_PRIMARY;
      return 0;
    },
  };

  // Sweep x = 112..143 (32 pixels spanning 2 adjacent 16x16 blocks across the x = 128 chunk boundary)
  // At blockRow = 3 (y = 48..63), the surface pixel is at worldSurfaceY = 48 + (15 - expectedHeight) = 63 - expectedHeight:
  for (let step = 0; step < 32; step += 1) {
    const worldX = 112 + step;
    const expectedHeight = (step >> 1) + 1; // monotonically rises from 1 to 16 across the 2 blocks
    const worldSurfaceY = 63 - expectedHeight; // 62 down to 47 (for h = 16, surface is at y = 47 in blockRow 2)

    findFloorTwoBlocks(worldX, worldSurfaceY, 'primary', layout, chunks, collision, out);
    assert.equal(out.dist, 0, `worldX ${worldX}: dist = 0 on continuous 2-block ramp surface at Y = ${worldSurfaceY}`);
    assert.equal(out.angle, 0x10, `worldX ${worldX}: continuous 2-block ramp angle`);

    // Probe from y = 45 in upper empty blockRow 2 (extensions across 2 blocks for all 32 columns)
    findFloorTwoBlocks(worldX, 45, 'primary', layout, chunks, collision, out);
    assert.equal(out.dist, worldSurfaceY - 45, `worldX ${worldX}: airborne 2-block extension distance from Y = 45`);
    assert.equal(out.angle, 0x10);
  }
});

test('D3c 2-Block Probes: findFloorTwoBlocks, findWallTwoBlocks (right/left), and findCeiling', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Layout in Chunk 1:
  // - (blockRow = 0, blockCol = 1) [x = 16..31, y = 0..15]: Solid ceiling/floor Block 1 (h = 16, angle = 0x00)
  // - (blockRow = 1, blockCol = 3) [x = 48..63, y = 16..31]: 45-degree slope Block 2 (angle = 0x20, h = 9 at col 8)
  // - (blockRow = 2, blockCol = 3) [x = 48..63, y = 32..47]: Full solid foundation Block 1 (h = 16, angle = 0x00) below slope
  // - (blockRow = 4, blockCol = 1) [x = 16..31, y = 64..79]: Solid vertical wall Block 3 (w = 16, angle = 0x40)
  const layout: LevelLayout = {
    getChunkId: (chunkRow, chunkCol) => (chunkRow === 0 && chunkCol === 0 ? 1 : 0),
  };

  const chunks: ChunkTable = {
    getBlockDesc: (chunkId, blockRow, blockCol) => {
      if (chunkId !== 1) return 0;
      if (blockRow === 0 && blockCol === 1) return 1 | BLOCK_SOLID_PRIMARY;
      if (blockRow === 1 && blockCol === 3) return 2 | BLOCK_SOLID_PRIMARY;
      if (blockRow === 2 && blockCol === 3) return 1 | BLOCK_SOLID_PRIMARY;
      if (blockRow === 4 && blockCol === 1) return 3 | BLOCK_SOLID_PRIMARY;
      return 0;
    },
  };

  // 1. Vertical floor regression across 2 stacked blocks (slope at blockRow 1 above full foundation at blockRow 2):
  // Sensor at x = 56 (blockCol = 3, xLocal = 8), y = 35 (blockRow = 2, yLocal = 3, inside lower full block).
  // Lower block has h = 16 -> regresses to upper block at y = 19 (blockRow = 1, yLocal = 3, where h = 9):
  // dist2 = 15 - (9 + 3) = +3; dist = 3 - 16 = -13 (since surface is at y = 16 + (15 - 9) = 22, and 22 - 35 = -13).
  findFloor(56, 35, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, -13, '2-block regression computes exact penetration to upper slope surface (22 - 35 = -13)');
  assert.equal(out.angle, 0x20, '2-block regression resolves upper slope angle (0x20)');

  // 2. Ceiling 2-block probe (upward probe toward solid ceiling at blockRow = 0, y = 0..15):
  // Bottom of ceiling is at Y = 15; sensor at Y = 16 is touching ceiling (dist = 0), Y = 20 is 4px below (dist = +4), Y = 14 penetrated 2px (dist = -2).
  findCeiling(20, 16, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0, 'findCeiling at Y = 16 touches bottom of row 0 ceiling (dist = 0)');

  findCeiling(20, 20, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 4, 'findCeiling at Y = 20 is 4px below ceiling (dist = +4)');

  findCeiling(20, 14, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, -2, 'findCeiling at Y = 14 penetrates 2px into ceiling (dist = -2)');

  // 3. Horizontal 2-block wall probes ('right' from col 0 into col 1, and 'left' from col 2 into col 1):
  // Wall occupies x = 16..31 at blockRow = 4 (y = 68).
  findWall(12, 68, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 3, 'right wall probe at X = 12 is 3px from wall face at X = 16 (15 - 12 = 3)');
  assert.equal(out.angle, 0x40);

  findWallTwoBlocks(15, 68, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 0, 'right wall probe at X = 15 is touching wall face at X = 16');

  findWallTwoBlocks(18, 68, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, -3, 'right wall probe at X = 18 regresses to col 0 and reports -3px penetration');

  findWallTwoBlocks(32, 68, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, 0, 'left wall probe at X = 32 is touching right face of wall at X = 31');

  findWallTwoBlocks(35, 68, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, 3, 'left wall probe at X = 35 is 3px away from right face of wall at X = 31');

  findWallTwoBlocks(30, 68, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, -2, 'left wall probe at X = 30 regresses to col 2 and reports -2px penetration');
});
