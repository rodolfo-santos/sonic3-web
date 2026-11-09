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
  BLOCK_SOLID_TOP_PRIMARY,
  BLOCK_SOLID_LRB_PRIMARY,
  BLOCK_SOLID_TOP_SECONDARY,
  BLOCK_SOLID_LRB_SECONDARY,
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

// Test vectors CL-1 to CL-5 from docs/specs/level/collision.md:269-273

function createTwoBlockStack(topBlockDesc: number, bottomBlockDesc: number): {
  layout: LevelLayout;
  chunks: ChunkTable;
} {
  const chunkData = new Uint16Array(64);
  chunkData[0] = topBlockDesc; // row 0, col 0 (y = 0..15)
  chunkData[8] = bottomBlockDesc; // row 1, col 0 (y = 16..31)
  return {
    layout: {
      getChunkId: (chunkRow: number, chunkCol: number) =>
        chunkRow === 0 && chunkCol === 0 ? 1 : 0,
    },
    chunks: {
      getBlockDesc: (chunkId: number, blockRow: number, blockCol: number) => {
        if (chunkId === 1 && blockRow >= 0 && blockRow < 8 && blockCol >= 0 && blockCol < 8) {
          return chunkData[(blockRow << 3) | blockCol] ?? 0;
        }
        return 0;
      },
    },
  };
}

test('CL-1: Solid horizontal floor with sensor at base of upper block', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  const { layout, chunks } = createTwoBlockStack(0, 1 | BLOCK_SOLID_PRIMARY);

  // Sensor at X = 4, Y = 15 (bottom pixel of empty row 0 above solid row 1 with h = 16)
  findFloorTwoBlocks(4, 15, 'primary', layout, chunks, collision, out);

  assert.equal(out.dist, 0, 'supported on floor with zero distance');
  assert.equal(out.angle, 0, 'flat horizontal floor angle is 0');
});

test('CL-2: Sensor above the floor (extension to 2nd block)', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  const { layout, chunks } = createTwoBlockStack(0, 1 | BLOCK_SOLID_PRIMARY);

  // 1st block empty at Y = 10 (Y & $0F = 10); 2nd block at Y = 26 has h = 16:
  // dist_2 = 15 - (16 + 10) = -11; dist = -11 + 16 = +5
  findFloorTwoBlocks(4, 10, 'primary', layout, chunks, collision, out);

  assert.equal(out.dist, 5, 'in the air at +5 pixels from floor');
  assert.equal(out.angle, 0);
});

test('CL-3: Penetration into the terrain (regression to 2nd block preserves 1st-block angle)', () => {
  const collision = createMockCollisionData();
  // Give Shape 1 angle $10 as specified in CL-3
  collision.angleArray[1] = 0x10;
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  const { layout, chunks } = createTwoBlockStack(0, 1 | BLOCK_SOLID_PRIMARY);

  // 1st block at Y = 18 (row 1, Y & $0F = 2) has h = 16 and angle $10; block above at Y = 2 is empty:
  // dist_2 = 15 - 2 = 13; dist = 13 - 16 = -3, angle $10 preserved!
  findFloorTwoBlocks(4, 18, 'primary', layout, chunks, collision, out);

  assert.equal(out.dist, -3, 'penetrated 3 pixels below surface');
  assert.equal(out.angle, 0x10, 'preserves 1st-block angle on regression into empty upper block');
});

test('CL-4: 45-degree slope block direct return when 0 < h < 16', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY;

  // At column 8 (X & $0F = 8), height is 9 (0 < h < 16).
  // At Y & $0F = 6: dist = 15 - (9 + 6) = 0.
  findFloorInBlock(blockDesc, 8, 6, 'primary', collision, out);

  assert.equal(out.angle, 0x20, '45-degree angle ($20)');
  assert.equal(out.dist, 0, 'on surface of slope');

  // Sensor at Y & $0F = 1 (5px above surface) -> dist = 15 - (9 + 1) = +5
  findFloorInBlock(blockDesc, 8, 1, 'primary', collision, out);
  assert.equal(out.dist, 5);
});

test('CL-5: 45-degree slope horizontally flipped (H-flip)', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_H_FLIP;

  // Column 8 queries column 15 - 8 = 7 (height 8).
  // At Y & $0F = 7: dist = 15 - (8 + 7) = 0.
  findFloorInBlock(blockDesc, 8, 7, 'primary', collision, out);

  // Angle inverted: -0x20 = 0xE0 (224)
  assert.equal(out.angle, 0xe0, 'inverted angle -$20 ($E0)');
  assert.equal(out.dist, 0);
});

test('Vertical flip (V-flip) mirrors angle and inverts height', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0 };
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY | BLOCK_V_FLIP;

  findFloorInBlock(blockDesc, 8, 0, 'primary', collision, out);
  // V-flip angle: (-((angle + $40) & $FF) - $40) & $FF
  // -(0x20 + 0x40) - 0x40 = -0xA0 = 0x60 (96)
  assert.equal(out.angle, 0x60);
});

test('Solidity bit separates primary and secondary paths', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  // Only primary is solid (Block 2 slope, col 8 has h = 9)
  const blockDesc = 2 | BLOCK_SOLID_PRIMARY;

  findFloorInBlock(blockDesc, 8, 6, 'primary', collision, out);
  assert.equal(out.dist, 0, 'solid on primary path');
  assert.equal(out.angle, 0x20);

  out.angle = 0x03;
  findFloorInBlock(blockDesc, 8, 6, 'secondary', collision, out);
  assert.equal(out.dist, 9, 'passable (15 - yLocal = 9) on secondary path');
  assert.equal(out.angle, 0x03, 'sentinel angle preserved when block is not solid');

  const blockDescSecondary = 2 | BLOCK_SOLID_SECONDARY;
  findFloorInBlock(blockDescSecondary, 8, 6, 'secondary', collision, out);
  assert.equal(out.dist, 0, 'solid on secondary path');
  assert.equal(out.angle, 0x20);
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
  // Sensor at X = 4, Y = 15 (bottom of empty row 0, resting on top of solid row 1 at Y = 16..31)
  findFloor(4, 15, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0);

  // Sensor at X = 4, Y = 10 (5px above floor top at Y = 16)
  findFloorTwoBlocks(4, 10, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 5);
  assert.equal(out.angle, 0);

  // Sensor at X = 4, Y = 16 (penetrated 1px into solid Block 1 at row 1)
  findFloorTwoBlocks(4, 16, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, -1);
  assert.equal(out.angle, 0);

  // Sensor at X = 4, Y = 18 (penetrated 3px into solid Block 1 at row 1)
  findFloorTwoBlocks(4, 18, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, -3);

  // Sensor on slope at col 1 (X = 24 -> colInBlock = 8, height = 9, surface at Y = 16 + (16 - 9) - 1 = 22)
  findFloorTwoBlocks(24, 15, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 7);
  assert.equal(out.angle, 0x20);

  findFloorTwoBlocks(24, 16, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 6);
  assert.equal(out.angle, 0x20);

  findFloorTwoBlocks(24, 22, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x20);

  findFloorTwoBlocks(24, 25, 'primary', layout, chunks, collision, out);
  assert.equal(out.dist, -3);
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

  // Wall width is 16: in single-block evaluation, dist = 15 - (16 + xLocal) = -1 - xLocal
  findWallInBlock(blockDesc, 0, 4, 'primary', collision, out);
  assert.equal(out.dist, -1);
  assert.equal(out.angle, 0x40);

  // Partial wall width (e.g. w = 9 on row 4): surface at xLocal = 6 -> dist = 15 - (9 + 6) = 0
  collision.heightMapsRot![(3 << 4) | 4] = 9;
  findWallInBlock(blockDesc, 6, 4, 'primary', collision, out);
  assert.equal(out.dist, 0);

  // Sensor at xLocal = 1 -> dist = 15 - (9 + 1) = +5
  findWallInBlock(blockDesc, 1, 4, 'primary', collision, out);
  assert.equal(out.dist, 5);
});

test('findWall traverses chunk layout for right and left wall detection', () => {
  const collision = createMockCollisionData();

  const chunkData = new Uint16Array(64);
  chunkData[1] = 3 | BLOCK_SOLID_PRIMARY; // row 0, col 1 (x = 16..31) is vertical wall (width = 16)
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
  // Moving right toward col 1 (x = 16..31):
  // Sensor at X = 15 (rightmost pixel of empty col 0) is touching the wall at X = 16 -> dist = 0
  findWall(15, 4, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 10 in empty col 0 is 5 pixels away from the wall at X = 16 -> dist = +5
  findWallTwoBlocks(10, 4, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, 5);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 16 has penetrated 1 pixel into the wall at col 1 -> dist = -1 (via regression to col 0)
  findWallTwoBlocks(16, 4, 'primary', layout, chunks, collision, out, 'right');
  assert.equal(out.dist, -1);
  assert.equal(out.angle, 0x40);

  // Moving left toward col 1 (x = 16..31) from col 2 (x = 32..47):
  // Sensor at X = 32 (leftmost pixel of empty col 2) is touching the wall at X = 31 -> dist = 0
  findWallTwoBlocks(32, 4, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, 0);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 37 in empty col 2 is 5 pixels away from the wall at X = 31 -> dist = +5
  findWallTwoBlocks(37, 4, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, 5);
  assert.equal(out.angle, 0x40);

  // Sensor at X = 31 has penetrated 1 pixel into the right face of the wall at col 1 -> dist = -1
  findWallTwoBlocks(31, 4, 'primary', layout, chunks, collision, out, 'left');
  assert.equal(out.dist, -1);
  assert.equal(out.angle, 0x40);
});

// Test vectors CL-8, CL-9, CL-10 from docs/specs/level/collision.md:289-291

test('CL-8: Block with only bit 12 (Path 1 Top-Solid)', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  // Palavra do bloco com bit 12 ativo ($1000) e bits 13..15 zerados
  const blockDesc = 1 | BLOCK_SOLID_TOP_PRIMARY;
  const { layout, chunks } = createTwoBlockStack(0, blockDesc);

  // Path 1: top_solid_bit = 12, lrb_solid_bit = 13
  // 1. FindFloor detecta bloco sólido (dist normal = 0 ao nível de apoio)
  findFloorTwoBlocks(4, 15, 12, layout, chunks, collision, out);
  assert.equal(out.dist, 0, 'FindFloor detects solid floor on Path 1');
  assert.equal(out.angle, 0);

  // 2. FindCeiling considera bloco vazio (ar)
  const { layout: ceilLayout, chunks: ceilChunks } = createTwoBlockStack(blockDesc, 0);
  findCeiling(4, 16, 13, ceilLayout, ceilChunks, collision, out);
  assert.equal(out.dist, 16, 'FindCeiling treats bit 12-only block as empty air');

  // 3. FindWall considera bloco vazio (ar)
  const wallChunks: ChunkTable = {
    getBlockDesc: (chunkId, row, col) => (chunkId === 1 && col === 1 ? 3 | BLOCK_SOLID_TOP_PRIMARY : 0),
  };
  const wallLayout: LevelLayout = {
    getChunkId: () => 1,
  };
  findWallTwoBlocks(15, 4, 13, wallLayout, wallChunks, collision, out, 'right');
  assert.equal(out.dist, 16, 'FindWall treats bit 12-only block as empty air');

  // 4. No Caminho 2 (top_solid_bit = 14, lrb_solid_bit = 15), o bloco é 100% ar em todas as rotinas
  findFloorTwoBlocks(4, 15, 14, layout, chunks, collision, out);
  assert.equal(out.dist, 16, 'Path 2 FindFloor treats block as air');

  findCeiling(4, 16, 15, ceilLayout, ceilChunks, collision, out);
  assert.equal(out.dist, 16, 'Path 2 FindCeiling treats block as air');

  findWallTwoBlocks(15, 4, 15, wallLayout, wallChunks, collision, out, 'right');
  assert.equal(out.dist, 16, 'Path 2 FindWall treats block as air');
});

test('CL-9: Block with only bit 13 (Path 1 LRB-Solid)', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  // Palavra do bloco com bit 13 ativo ($2000) e bits 12, 14, 15 zerados
  const blockDesc = 1 | BLOCK_SOLID_LRB_PRIMARY;
  const { layout, chunks } = createTwoBlockStack(0, blockDesc);

  // Path 1: top_solid_bit = 12, lrb_solid_bit = 13
  // 1. FindFloor considera bloco vazio (não apoia os pés)
  findFloorTwoBlocks(4, 15, 12, layout, chunks, collision, out);
  assert.equal(out.dist, 16, 'FindFloor treats LRB-only block as air (no floor support)');

  // 2. FindCeiling detecta colisão sólida de teto
  const { layout: ceilLayout, chunks: ceilChunks } = createTwoBlockStack(blockDesc, 0);
  findCeiling(4, 16, 13, ceilLayout, ceilChunks, collision, out);
  assert.equal(out.dist, 0, 'FindCeiling detects solid ceiling with bit 13');

  // 3. FindWall detecta colisão sólida de parede
  const wallChunks: ChunkTable = {
    getBlockDesc: (chunkId, row, col) => (chunkId === 1 && col === 1 ? 3 | BLOCK_SOLID_LRB_PRIMARY : 0),
  };
  const wallLayout: LevelLayout = {
    getChunkId: () => 1,
  };
  findWallTwoBlocks(15, 4, 13, wallLayout, wallChunks, collision, out, 'right');
  assert.equal(out.dist, 0, 'FindWall detects solid wall with bit 13');
});

test('CL-10: Block with bits 14 and 15 (Path 2 complete)', () => {
  const collision = createMockCollisionData();
  const out: CollisionResult = { dist: 0, angle: 0x03 };
  // Palavra do bloco com bits 14 e 15 ativos ($C000) e bits 12 e 13 zerados
  const blockDesc = 1 | BLOCK_SOLID_TOP_SECONDARY | BLOCK_SOLID_LRB_SECONDARY;
  const { layout, chunks } = createTwoBlockStack(0, blockDesc);
  const { layout: ceilLayout, chunks: ceilChunks } = createTwoBlockStack(blockDesc, 0);
  const wallChunks: ChunkTable = {
    getBlockDesc: (chunkId, row, col) => (chunkId === 1 && col === 1 ? 3 | BLOCK_SOLID_TOP_SECONDARY | BLOCK_SOLID_LRB_SECONDARY : 0),
  };
  const wallLayout: LevelLayout = {
    getChunkId: () => 1,
  };

  // No Caminho 1 (top_solid_bit = 12, lrb_solid_bit = 13): 100% ar em todas as rotinas
  findFloorTwoBlocks(4, 15, 12, layout, chunks, collision, out);
  assert.equal(out.dist, 16, 'Path 1 Floor treats Path 2 block as air');

  findCeiling(4, 16, 13, ceilLayout, ceilChunks, collision, out);
  assert.equal(out.dist, 16, 'Path 1 Ceiling treats Path 2 block as air');

  findWallTwoBlocks(15, 4, 13, wallLayout, wallChunks, collision, out, 'right');
  assert.equal(out.dist, 16, 'Path 1 Wall treats Path 2 block as air');

  // No Caminho 2 (top_solid_bit = 14, lrb_solid_bit = 15): 100% sólido em piso, parede e teto
  findFloorTwoBlocks(4, 15, 14, layout, chunks, collision, out);
  assert.equal(out.dist, 0, 'Path 2 Floor detects solid floor');

  findCeiling(4, 16, 15, ceilLayout, ceilChunks, collision, out);
  assert.equal(out.dist, 0, 'Path 2 Ceiling detects solid ceiling');

  findWallTwoBlocks(15, 4, 15, wallLayout, wallChunks, collision, out, 'right');
  assert.equal(out.dist, 0, 'Path 2 Wall detects solid wall');
});

