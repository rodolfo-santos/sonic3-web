import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  findCeiling,
  findFloorInBlock,
  findFloor,
  findFloorTwoBlocks,
  findWallInBlock,
  findWall,
  findWallTwoBlocks,
  type CollisionResult,
  type LevelCollisionData,
  type ChunkTable,
  type LevelLayout,
} from './index.ts';
import {
  BLOCK_H_FLIP,
  BLOCK_V_FLIP,
  BLOCK_SOLID_PRIMARY,
  BLOCK_SOLID_SECONDARY,
} from './types.ts';

function createMockCollisionData(): LevelCollisionData {
  const angleArray = new Uint8Array(256);
  const heightMaps = new Uint8Array(4096);
  const heightMapsRot = new Uint8Array(4096);
  const solidIndexPrimary = new Uint8Array(1536);
  const solidIndexSecondary = new Uint8Array(1536);

  // Shape 1: Flat floor of 16 pixels height across all columns
  angleArray[1] = 0x00;
  for (let col = 0; col < 16; col += 1) {
    heightMaps[(1 << 4) | col] = 16;
  }

  // Shape 2: 45-degree slope (column 0 = 1, column 15 = 16)
  angleArray[2] = 0x20; // 45 degrees
  for (let col = 0; col < 16; col += 1) {
    heightMaps[(2 << 4) | col] = col + 1;
  }

  // Shape 3: Vertical wall of 16 pixels width on all rows
  angleArray[3] = 0x40; // 90 degrees
  for (let row = 0; row < 16; row += 1) {
    heightMapsRot[(3 << 4) | row] = 16;
  }

  // Block 1 maps to Shape 1 (flat floor)
  solidIndexPrimary[1] = 1;
  solidIndexSecondary[1] = 1;

  // Block 2 maps to Shape 2 (45-degree slope)
  solidIndexPrimary[2] = 2;
  solidIndexSecondary[2] = 2;

  // Block 3 maps to Shape 3 (vertical wall)
  solidIndexPrimary[3] = 3;
  solidIndexSecondary[3] = 3;

  return {
    angleArray,
    heightMaps,
    heightMapsRot,
    solidIndexPrimary,
    solidIndexSecondary,
  };
}

// Test vectors CL-1 to CL-5 from docs/specs/level/collision.md:144-153

test('CL-1: Solid horizontal floor with sensor at base of block', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 1 | BLOCK_SOLID_PRIMARY; // Block 1, solid on primary path

  findFloorInBlock(blockDesc, 4, 15, 'primary', collision, out);

  assert.equal(out.dist, 0, 'supported on floor with zero distance');
  assert.equal(out.angle, 0, 'flat horizontal floor angle is 0');
});

test('CL-2: Sensor above the floor', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 1 | BLOCK_SOLID_PRIMARY;

  findFloorInBlock(blockDesc, 4, 10, 'primary', collision, out);

  assert.equal(out.dist, 5, 'in the air at +5 pixels from floor');
  assert.equal(out.angle, 0);
});

test('CL-3: Penetration into the terrain', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 1 | BLOCK_SOLID_PRIMARY;

  findFloorInBlock(blockDesc, 4, 18, 'primary', collision, out);

  assert.equal(out.dist, -3, 'penetrated 3 pixels below surface');
  assert.equal(out.angle, 0);
});

test('CL-4: 45-degree slope block', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY;

  // At column 8, height is 9. Surface is at Y = 22. Sensor at Y = 22 -> dist = 0.
  findFloorInBlock(blockDesc, 8, 22, 'primary', collision, out);

  assert.equal(out.angle, 0x20, '45-degree angle ($20)');
  assert.equal(out.dist, 0, 'on surface of slope');

  // Sensor at Y = 17 -> dist = +5
  findFloorInBlock(blockDesc, 8, 17, 'primary', collision, out);
  assert.equal(out.dist, 5);
});

test('CL-5: 45-degree slope horizontally flipped (H-flip)', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP;

  // Column 8 queries column 15 - 8 = 7 (height 8).
  // Surface is at Y = 31 - 8 = 23. Sensor at Y = 23 -> dist = 0.
  findFloorInBlock(blockDesc, 8, 23, 'primary', collision, out);

  // Angle inverted: -0x20 = 0xE0 (224)
  assert.equal(out.angle, 0xe0, 'inverted angle -$20 ($E0)');
  assert.equal(out.dist, 0);
});

test('Vertical flip (V-flip) mirrors angle and inverts height', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_V_FLIP;

  findFloorInBlock(blockDesc, 8, 0, 'primary', collision, out);
  // V-flip angle: -angle - 0x40 in 8-bit unsigned
  // -0x20 - 0x40 = -0x60 = 0xA0 (160)
  assert.equal(out.angle, 0xa0);
});

test('Solidity bit separates primary and secondary paths', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  // Only primary is solid
  const blockDesc = 1 | BLOCK_SOLID_PRIMARY;

  findFloorInBlock(blockDesc, 4, 15, 'primary', collision, out);
  assert.equal(out.dist, 0, 'solid on primary path');

  findFloorInBlock(blockDesc, 4, 15, 'secondary', collision, out);
  assert.equal(out.dist, 16, 'passable (no collision) on secondary path');

  const blockDescSecondary = 1 | BLOCK_SOLID_SECONDARY;
  findFloorInBlock(blockDescSecondary, 4, 15, 'secondary', collision, out);
  assert.equal(out.dist, 0, 'solid on secondary path');
});

test('findFloor traverses layout grid and 2-block window continuously across block boundaries', () => {
  const collision = createMockCollisionData();

  // Chunk 1 has empty air at row 0 (y = 0..15), Block 1 (flat 16px) at row 1 col 0, and Block 2 (45-deg slope) at row 1 col 1
  const chunkData = new Uint16Array(64);
  chunkData[8] = 1 | BLOCK_SOLID_PRIMARY; // row 1, col 0 -> Block 1 (flat floor y = 16..31)
  chunkData[9] = 2 | BLOCK_SOLID_PRIMARY; // row 1, col 1 -> Block 2 (slope x = 16..31, y = 16..31)
  const chunks: ChunkTable = {
    getBlockDesc: (chunkId: number, blockRow: number, blockCol: number) => {
      if (chunkId === 1 && blockRow >= 0 && blockRow < 8 && blockCol >= 0 && blockCol < 8) {
        return chunkData[(blockRow << 3) | blockCol] ?? 0;
      }
      return 0;
    },
  };

  const layout: LevelLayout = {
    getChunkId: (chunkRow: number, chunkCol: number) => {
      return chunkRow === 0 && chunkCol === 0 ? 1 : 0;
    },
  };

  const out: CollisionResult = { dist: 0, angle: 0 };
  // Single-block findFloor at row 1, col 0 (X = 4, Y = 31)
  findFloor(4, 31, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);

  // 2-block findFloorTwoBlocks: sensor at X = 4, Y = 15 in empty row 0 (16px above floor surface at Y = 31)
  findFloorTwoBlocks(4, 15, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0);

  // Sensor at X = 4, Y = 31 is directly on the surface of flat Block 1
  findFloorTwoBlocks(4, 31, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0);

  // Sensor at X = 4, Y = 26 is 5px above surface in row 1
  findFloorTwoBlocks(4, 26, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 5);

  // Sensor on slope at col 1 (X = 24 -> colInBlock = 8, height = 9)
  findFloorTwoBlocks(24, 15, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 23);
  assert.equal(out.angle, 0x20);

  findFloorTwoBlocks(24, 16, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 22);
  assert.equal(out.angle, 0x20);

  findFloorTwoBlocks(24, 22, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0x20);

  findFloorTwoBlocks(24, 31, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 7);
  assert.equal(out.angle, 0x20);
});

test('findCeiling detects overhead solid block across 2-block window', () => {
  const collision = createMockCollisionData();
  const chunkData = new Uint16Array(64);
  chunkData[0] = 1 | BLOCK_SOLID_PRIMARY; // row 0, col 0 -> solid ceiling at y = 0..15
  const chunks: ChunkTable = {
    getBlockDesc: (chunkId: number, blockRow: number, blockCol: number) => {
      if (chunkId === 1 && blockRow >= 0 && blockRow < 8 && blockCol >= 0 && blockCol < 8) {
        return chunkData[(blockRow << 3) | blockCol] ?? 0;
      }
      return 0;
    },
  };
  const layout: LevelLayout = {
    getChunkId: (chunkRow: number, chunkCol: number) => (chunkRow === 0 && chunkCol === 0 ? 1 : 0),
  };

  const out: CollisionResult = { dist: 0, angle: 0 };
  findCeiling(4, 17, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 1);

  findCeiling(4, 16, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);

  findCeiling(4, 15, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, -1);
});

test('findWallInBlock detects vertical wall on row', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 3 | BLOCK_SOLID_PRIMARY;

  // Wall width is 16. Surface is at X = 15. Sensor at X = 15 -> dist = 0.
  findWallInBlock(blockDesc, 15, 4, 'primary', collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 10 -> dist = +5 (5 pixels away from wall)
  findWallInBlock(blockDesc, 10, 4, 'primary', collision, out);
  assert.equal(out.dist, 5);
});

test('findWall traverses chunk layout for right and left wall detection', () => {
  const collision = createMockCollisionData();

  const chunkData = new Uint16Array(64);
  chunkData[1] = 3 | BLOCK_SOLID_PRIMARY; // row 0, col 1 (x = 16..31) is vertical wall
  const chunks: ChunkTable = {
    getBlockDesc: (chunkId: number, blockRow: number, blockCol: number) => {
      if (chunkId === 1 && blockRow >= 0 && blockRow < 8 && blockCol >= 0 && blockCol < 8) {
        return chunkData[(blockRow << 3) | blockCol] ?? 0;
      }
      return 0;
    },
  };

  const layout: LevelLayout = {
    getChunkId: (chunkRow: number, chunkCol: number) => {
      return chunkRow === 0 && chunkCol === 0 ? 1 : 0;
    },
  };

  const out: CollisionResult = { dist: 0, angle: 0 };
  // Single-block findWall at col 1 (X = 31, Y = 4)
  findWall(31, 4, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);

  // 2-block findWallTwoBlocks moving right toward col 1 (x = 16..31, wall surface at X = 31):
  // Sensor at X = 15 in empty col 0 is 16 pixels away from wall surface at X = 31
  findWallTwoBlocks(15, 4, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 31 is on the wall surface
  findWallTwoBlocks(31, 4, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 26 is 5 pixels away from wall surface in col 1
  findWallTwoBlocks(26, 4, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 5);

  // Moving left toward col 1 from col 2 (x = 32..47):
  // Sensor at X = 47 in empty col 2 is 16 pixels away from wall surface at X = 31
  findWallTwoBlocks(47, 4, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, 16);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 31 is on the wall surface
  findWallTwoBlocks(31, 4, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x40);
});

