import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  findFloorInBlock,
  findFloor,
  findWallInBlock,
  findWall,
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

test('findFloor traverses layout grid and chunk to evaluate global coordinates', () => {
  const collision = createMockCollisionData();

  // Simple mock chunk table: chunk 1 has block 1 at row 0, col 0
  const chunkData = new Uint16Array(64);
  chunkData[0] = 1 | BLOCK_SOLID_PRIMARY; // row 0, col 0 is Block 1
  const chunks: ChunkTable = {
    getBlockDesc: (chunkId: number, blockRow: number, blockCol: number) => {
      if (chunkId === 1 && blockRow === 0 && blockCol === 0) {
        return chunkData[0] ?? 0;
      }
      return 0;
    },
  };

  // Layout has chunk 1 at (0, 0)
  const layout: LevelLayout = {
    getChunkId: (chunkRow: number, chunkCol: number) => {
      return chunkRow === 0 && chunkCol === 0 ? 1 : 0;
    },
  };

  const out: CollisionResult = { dist: 0, angle: 0 };
  // World coordinate X = 4, Y = 15 (inside block 0 of chunk 1)
  findFloor(4, 15, 'primary', layout, chunks, collision, out);

  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0);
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

test('findWall traverses chunk layout for wall detection', () => {
  const collision = createMockCollisionData();

  const chunkData = new Uint16Array(64);
  chunkData[0] = 3 | BLOCK_SOLID_PRIMARY;
  const chunks: ChunkTable = {
    getBlockDesc: (chunkId: number, blockRow: number, blockCol: number) => {
      return chunkId === 1 && blockRow === 0 && blockCol === 0 ? (chunkData[0] ?? 0) : 0;
    },
  };

  const layout: LevelLayout = {
    getChunkId: (chunkRow: number, chunkCol: number) => {
      return chunkRow === 0 && chunkCol === 0 ? 1 : 0;
    },
  };

  const out: CollisionResult = { dist: 0, angle: 0 };
  findWall(15, 4, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x40);
});

