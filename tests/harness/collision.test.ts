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
  findFloor,
  findFloorInBlock,
  findWall,
  findWallInBlock,
  type ChunkTable,
  type CollisionResult,
  type LevelCollisionData,
  type LevelLayout,
  type SolidPath,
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

  // Block 10: Asymmetric path shape (Primary -> Shape 1 flat, Secondary -> Shape 2 45-deg slope)
  solidIndexPrimary[10] = 1;
  solidIndexSecondary[10] = 2;

  return {
    angleArray,
    heightMaps,
    heightMapsRot,
    solidIndexPrimary,
    solidIndexSecondary,
  };
}

// Helper for 2-block vertical floor probe (extension to block below when upper is empty,
// regression to block above when lower is full solid).
function probeFloorTwoBlocks(
  x: number,
  y: number,
  path: SolidPath,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  findFloor(x, y, path, layout, chunks, collision, out);

  // Extension: current block has no solid surface at this column -> check block below (y + 16)
  if (out.dist === 16) {
    const below: CollisionResult = { dist: 0, angle: 0 };
    findFloor(x, y + 16, path, layout, chunks, collision, below);
    if (below.dist < 16) {
      out.dist = below.dist + 16;
      out.angle = below.angle;
    }
    return;
  }

  // Regression: sensor is inside or at base of a full 16px block -> check if block above (y - 16) is also solid
  if (out.dist <= 0 && y >= 16) {
    const above: CollisionResult = { dist: 0, angle: 0 };
    findFloor(x, y - 16, path, layout, chunks, collision, above);
    if (above.dist < 16) {
      out.dist = above.dist - 16;
      out.angle = above.angle;
    }
  }
}

// Helper for 2-block horizontal wall probe (extension to next block right when current is empty).
function probeWallTwoBlocks(
  x: number,
  y: number,
  path: SolidPath,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  findWall(x, y, path, layout, chunks, collision, out);

  if (out.dist === 16) {
    const next: CollisionResult = { dist: 0, angle: 0 };
    findWall(x + 16, y, path, layout, chunks, collision, next);
    if (next.dist < 16) {
      out.dist = next.dist + 16;
      out.angle = next.angle;
    }
  }
}

test('D3c Vectors CL-1, CL-2, CL-3: flat floor support, airborne distance, and penetration across all columns', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 1 | BLOCK_SOLID_PRIMARY;

  for (let col = 0; col < 16; col += 1) {
    // CL-1: exact alignment at base (yInBlock = 15 -> dist = 0)
    findFloorInBlock(blockDesc, col, 15, 'primary', collision, out);
    assert.equal(out.dist, 0, `col ${col}: dist must be 0 on surface`);
    assert.equal(out.angle, 0x00, `col ${col}: flat angle must be 0x00`);

    // CL-2: airborne 5px above base (yInBlock = 10 -> dist = +5)
    findFloorInBlock(blockDesc, col, 10, 'primary', collision, out);
    assert.equal(out.dist, 5, `col ${col}: dist must be +5 when 5px above surface`);

    // CL-3: penetrating 3px below base (yInBlock = 18 -> dist = -3)
    findFloorInBlock(blockDesc, col, 18, 'primary', collision, out);
    assert.equal(out.dist, -3, `col ${col}: dist must be -3 when penetrating 3px`);
  }
});

test('D3c Vector CL-4 & Slopes: full 16-column sweep on 45-degree and 22.5-degree ramps and partial ledges', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const slope45Desc = 2 | BLOCK_SOLID_PRIMARY;

  // Sweep all 16 columns of the 45-degree slope (height = col + 1, surfaceY = 31 - height = 30 - col)
  for (let col = 0; col < 16; col += 1) {
    const expectedHeight = col + 1;
    const surfaceY = 31 - expectedHeight;

    findFloorInBlock(slope45Desc, col, surfaceY, 'primary', collision, out);
    assert.equal(out.dist, 0, `45-deg col ${col}: dist = 0 at surfaceY ${surfaceY}`);
    assert.equal(out.angle, 0x20, `45-deg col ${col}: angle = 0x20`);

    findFloorInBlock(slope45Desc, col, surfaceY - 4, 'primary', collision, out);
    assert.equal(out.dist, 4, `45-deg col ${col}: dist = +4 above surface`);

    findFloorInBlock(slope45Desc, col, surfaceY + 2, 'primary', collision, out);
    assert.equal(out.dist, -2, `45-deg col ${col}: dist = -2 below surface`);
  }

  // Partial ledge (Shape 6): solid on cols 0..7, empty (height = 0 -> dist = 16) on cols 8..15
  const ledgeDesc = 6 | BLOCK_SOLID_PRIMARY;
  for (let col = 0; col < 16; col += 1) {
    findFloorInBlock(ledgeDesc, col, 15, 'primary', collision, out);
    if (col < 8) {
      assert.equal(out.dist, 0, `ledge col ${col} must be solid`);
    } else {
      assert.equal(out.dist, 16, `ledge col ${col} must be empty (dist = 16)`);
    }
  }
});

test('D3c Vector CL-5 & Mirroring: H-flip, V-flip, and combined H+V flip transformations', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // 1. H-flip on 45-degree slope: col -> 15 - col, angle -> -0x20 & 0xff = 0xe0
  const hFlipDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP;
  for (let col = 0; col < 16; col += 1) {
    const mirroredCol = 15 - col;
    const expectedHeight = mirroredCol + 1;
    const surfaceY = 31 - expectedHeight;

    findFloorInBlock(hFlipDesc, col, surfaceY, 'primary', collision, out);
    assert.equal(out.dist, 0, `H-flip col ${col}: surface matches mirrored col ${mirroredCol}`);
    assert.equal(out.angle, 0xe0, 'H-flip angle is 0xE0 (-0x20)');
  }

  // 2. V-flip on 45-degree slope: height -> -height, angle -> (-0x20 - 0x40) & 0xff = 0xa0
  const vFlipDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_V_FLIP;
  findFloorInBlock(vFlipDesc, 8, 15, 'primary', collision, out);
  // At col 8, unflipped height = 9; V-flip negates height to -9; surfaceY = 31 - (-9) = 40; dist = 40 - 15 = 25
  assert.equal(out.angle, 0xa0, 'V-flip angle is 0xA0 (-0x20 - 0x40)');
  assert.equal(out.dist, 25, 'V-flip negates height in surface computation');

  // 3. Combined H-flip + V-flip:
  // H-flip first: angle1 = (-0x20) & 0xff = 0xe0.
  // V-flip second: angle2 = (-0xe0 - 0x40) & 0xff = (0x20 - 0x40) & 0xff = 0xe0.
  // Column is mirrored (col 8 -> 7, height = 8) and height is negated (-8 -> surfaceY = 39).
  const hvFlipDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP | BLOCK_V_FLIP;
  findFloorInBlock(hvFlipDesc, 8, 15, 'primary', collision, out);
  assert.equal(out.angle, 0xe0, 'H+V flip angle is (angle - 0x40) & 0xFF = 0xE0');
  assert.equal(out.dist, 24, 'H+V flip mirrors column to 7 (height 8) and negates height (-8)');
});

test('D3c Solidity Paths: primary vs secondary path isolation, empty block 0, and unmapped shapes', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Block ID 0 is always passable even if solidity bits are set
  findFloorInBlock(BLOCK_SOLID_PRIMARY | BLOCK_SOLID_SECONDARY, 4, 15, 'primary', collision, out);
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0);

  // Block ID with shapeId = 0 (e.g. block 999 & BLOCK_ID_MASK) is passable
  const unmappedDesc = (999 & BLOCK_ID_MASK) | BLOCK_SOLID_PRIMARY;
  findFloorInBlock(unmappedDesc, 4, 15, 'primary', collision, out);
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0);

  // Block 10 maps to Shape 1 (flat, angle 0x00) on primary and Shape 2 (45-deg slope, angle 0x20) on secondary
  const dualPathDesc = 10 | BLOCK_SOLID_PRIMARY | BLOCK_SOLID_SECONDARY;
  findFloorInBlock(dualPathDesc, 8, 15, 'primary', collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x00);

  findFloorInBlock(dualPathDesc, 8, 22, 'secondary', collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x20);
});

test('D3c Wall Collision: vertical walls, angled walls, H/V flips, and missing rotated map', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Shape 7: angled wall where row r has wallWidth = r + 1
  const wallDesc = 7 | BLOCK_SOLID_PRIMARY;
  for (let row = 0; row < 16; row += 1) {
    const surfaceX = 31 - (row + 1);
    findWallInBlock(wallDesc, surfaceX, row, 'primary', collision, out);
    assert.equal(out.dist, 0, `wall row ${row}: dist = 0 at surfaceX ${surfaceX}`);
    assert.equal(out.angle, 0x30);
  }

  // V-flip on wall inverts row lookup (row -> 15 - row) and reflects angle
  const vFlipWallDesc = 7 | BLOCK_SOLID_PRIMARY | BLOCK_V_FLIP;
  findWallInBlock(vFlipWallDesc, 31 - (15 - 2 + 1), 2, 'primary', collision, out);
  assert.equal(out.dist, 0, 'V-flip wall queries row 15 - 2 = 13 (width 14)');
  assert.equal(out.angle, 0x90, 'V-flip wall angle is (-0x30 - 0x40) & 0xFF = 0x90');

  // H-flip on wall negates wallWidth and negates angle
  const hFlipWallDesc = 7 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP;
  findWallInBlock(hFlipWallDesc, 10, 4, 'primary', collision, out);
  assert.equal(out.angle, 0xd0, 'H-flip wall angle is (-0x30) & 0xFF = 0xD0');
  assert.equal(out.dist, 31 - (-5) - 10, 'H-flip wall negates width 5 to -5');

  // Missing heightMapsRot returns passable (dist = 16, angle = 0)
  const noRotCollision: LevelCollisionData = {
    angleArray: collision.angleArray,
    heightMaps: collision.heightMaps,
    solidIndexPrimary: collision.solidIndexPrimary,
    solidIndexSecondary: collision.solidIndexSecondary,
  };
  findWallInBlock(3 | BLOCK_SOLID_PRIMARY, 15, 4, 'primary', noRotCollision, out);
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0);
});

test('D3c 2-Block & Multi-Chunk Traversal: continuous 32px ramp across 2 horizontal blocks and chunk boundary', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Build a 2-chunk layout where:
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
  // At blockRow = 3 (y = 48..63), yInBlock = 15 (y = 63):
  for (let step = 0; step < 32; step += 1) {
    const worldX = 112 + step;
    const expectedHeight = (step >> 1) + 1; // monotonically rises from 1 to 16 across the 2 blocks
    const expectedDist = (31 - expectedHeight) - 15;

    findFloor(worldX, 63, 'primary', layout, chunks, collision, out);
    assert.equal(out.dist, expectedDist, `worldX ${worldX}: continuous 2-block ramp dist`);
    assert.equal(out.angle, 0x10, `worldX ${worldX}: continuous 2-block ramp angle`);
  }
});

test('D3c 2-Block Vertical Extension & Regression: floor and wall probes across 2 stacked/adjacent blocks', () => {
  const collision = createCollisionFixture();
  const out: CollisionResult = { dist: 0, angle: 0 };

  // Vertical stack in Chunk 1:
  // - (blockRow = 1, blockCol = 2) [y = 16..31]: Empty block (blockId = 0) at col 2, or Slope 2 (45-deg) at col 3
  // - (blockRow = 2, blockCol = 2) [y = 32..47]: Flat solid floor (Block 1, height = 16)
  // - (blockRow = 2, blockCol = 3) [y = 32..47]: Full solid foundation (Block 1, height = 16) below the slope at blockRow = 1, blockCol = 3
  // Horizontal pair for walls:
  // - (blockRow = 4, blockCol = 0) [x = 0..15]: Empty block
  // - (blockRow = 4, blockCol = 1) [x = 16..31]: Solid wall (Block 3, width = 16, angle = 0x40)
  const layout: LevelLayout = {
    getChunkId: (chunkRow, chunkCol) => (chunkRow === 0 && chunkCol === 0 ? 1 : 0),
  };

  const chunks: ChunkTable = {
    getBlockDesc: (chunkId, blockRow, blockCol) => {
      if (chunkId !== 1) return 0;
      if (blockRow === 2 && blockCol === 2) return 1 | BLOCK_SOLID_PRIMARY;
      if (blockRow === 1 && blockCol === 3) return 2 | BLOCK_SOLID_PRIMARY;
      if (blockRow === 2 && blockCol === 3) return 1 | BLOCK_SOLID_PRIMARY;
      if (blockRow === 4 && blockCol === 1) return 3 | BLOCK_SOLID_PRIMARY;
      return 0;
    },
  };

  // 1. Vertical extension across 2 blocks:
  // Sensor at x = 36 (blockCol = 2, xInBlock = 4), y = 28 (blockRow = 1, yInBlock = 12, empty upper block).
  // Block below (blockRow = 2) has flat floor at y = 47 (yInBlock = 15 -> below.dist = 15 - 12 = 3).
  // 2-block probe extends into blockRow = 2: distance = below.dist + 16 = 3 + 16 = 19 pixels (47 - 28 = 19).
  probeFloorTwoBlocks(36, 28, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 19, '2-block extension finds solid floor in lower block (+19px)');
  assert.equal(out.angle, 0x00);

  // 2. Vertical regression across 2 blocks:
  // Sensor at x = 56 (blockCol = 3, xInBlock = 8), y = 47 (blockRow = 2, yInBlock = 15, inside lower full block).
  // Upper block (blockRow = 1, blockCol = 3) has 45-degree slope (Block 2, angle = 0x20, height = 9 at col 8 -> above.dist = 7).
  // 2-block probe regresses to upper block (7 - 16 = -9) and adopts its slope angle (0x20).
  probeFloorTwoBlocks(56, 47, 'primary', layout, chunks, collision, out);
  assert.equal(out.angle, 0x20, '2-block regression resolves upper slope angle (0x20)');
  assert.equal(out.dist, -9, '2-block regression returns negative penetration distance relative to upper slope');

  // 3. Horizontal wall extension across 2 blocks:
  // Sensor at x = 12 (blockCol = 0, xInBlock = 12, empty block), y = 68 (blockRow = 4, yInBlock = 4).
  // Next block right (blockCol = 1) has vertical wall at x = 31 (next.dist = 15 - 12 = 3; 3 + 16 = 19).
  probeWallTwoBlocks(12, 68, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 19, '2-block wall extension finds wall in adjacent block (+19px)');
  assert.equal(out.angle, 0x40);
});
