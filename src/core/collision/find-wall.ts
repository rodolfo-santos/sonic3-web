// Terrain wall collision detection (FindWall).
// Matches docs/specs/level/collision.md (sonic3k.asm:19509-19634@73de97c).
import {
  add16,
  shiftLeft16,
  shiftRightArithmetic,
  sub16,
  wrap8,
  wrapU8,
} from '../fixed/index.ts';
import {
  BLOCK_H_FLIP,
  BLOCK_ID_MASK,
  BLOCK_SOLID_PRIMARY,
  BLOCK_SOLID_SECONDARY,
  BLOCK_V_FLIP,
  type ChunkTable,
  type CollisionResult,
  type LevelCollisionData,
  type LevelLayout,
  type SolidPath,
  type WallDirection,
} from './types.ts';

const _wallScratch: CollisionResult = { dist: 0, angle: 0 };

function evaluateBlockRow(
  blockDesc: number,
  yInBlock: number,
  path: SolidPath,
  collision: LevelCollisionData,
  out: CollisionResult,
): number {
  const blockId = blockDesc & BLOCK_ID_MASK;
  if (blockId === 0 || !collision.heightMapsRot) {
    out.angle = 0;
    return 0;
  }

  const solidMask = path === 'primary' ? BLOCK_SOLID_PRIMARY : BLOCK_SOLID_SECONDARY;
  if ((blockDesc & solidMask) === 0) {
    out.angle = 0;
    return 0;
  }

  const solidTable = path === 'primary' ? collision.solidIndexPrimary : collision.solidIndexSecondary;
  const shapeId = solidTable[blockId] ?? 0;
  if (shapeId === 0) {
    out.angle = 0;
    return 0;
  }

  let angle = collision.angleArray[shapeId] ?? 0;
  const hFlip = (blockDesc & BLOCK_H_FLIP) !== 0;
  const vFlip = (blockDesc & BLOCK_V_FLIP) !== 0;

  if (hFlip) {
    angle = wrapU8(sub16(0, angle));
  }
  if (vFlip) {
    angle = wrapU8(sub16(sub16(0, angle), 0x40));
  }
  out.angle = angle;

  let row = yInBlock & 0x0f;
  if (vFlip) {
    row = sub16(15, row);
  }

  const rotIndex = shiftLeft16(shapeId, 4) | row;
  let wallWidth = collision.heightMapsRot[rotIndex] ?? 0;
  if (wallWidth === 0) {
    return 0;
  }

  if (hFlip) {
    wallWidth = wrap8(sub16(0, wallWidth));
  }

  return wallWidth;
}

function readBlockDescAt(
  x: number,
  y: number,
  layout: LevelLayout,
  chunks: ChunkTable,
): number {
  const chunkCol = shiftRightArithmetic(x, 7);
  const chunkRow = shiftRightArithmetic(y, 7);
  const chunkId = layout.getChunkId(chunkRow, chunkCol);

  const blockCol = shiftRightArithmetic(x & 0x70, 4);
  const blockRow = shiftRightArithmetic(y & 0x70, 4);
  return chunks.getBlockDesc(chunkId, blockRow, blockCol);
}

export function findWallInBlock(
  blockDesc: number,
  xInBlock: number,
  yInBlock: number,
  path: SolidPath,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const wallWidth = evaluateBlockRow(blockDesc, yInBlock, path, collision, out);
  if (wallWidth === 0) {
    out.dist = 16;
    return;
  }

  const surfaceX = sub16(31, wallWidth);
  out.dist = sub16(surfaceX, xInBlock);
}

export function findWall(
  x: number,
  y: number,
  path: SolidPath,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const blockDesc = readBlockDescAt(x, y, layout, chunks);
  const xInBlock = x & 0x0f;
  const yInBlock = y & 0x0f;

  findWallInBlock(blockDesc, xInBlock, yInBlock, path, collision, out);
}

// Two-block horizontal wall probe (supports 'right' and 'left' movement directions). Zero heap allocation (ADR-0016).
export function findWallTwoBlocks(
  x: number,
  y: number,
  path: SolidPath,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
  direction: WallDirection = 'right',
): void {
  findWall(x, y, path, layout, chunks, collision, out);

  if (direction === 'right') {
    if (out.dist === 16) {
      findWall(add16(x, 16), y, path, layout, chunks, collision, _wallScratch);
      if (_wallScratch.dist < 16) {
        out.dist = add16(_wallScratch.dist, 16);
        out.angle = _wallScratch.angle;
      }
      return;
    }

    if (out.dist <= 0 && x >= 16) {
      findWall(sub16(x, 16), y, path, layout, chunks, collision, _wallScratch);
      if (_wallScratch.dist < 16) {
        out.dist = sub16(_wallScratch.dist, 16);
        out.angle = _wallScratch.angle;
      }
    }
    return;
  }

  // direction === 'left'
  if (out.dist === 16) {
    if (x >= 16) {
      findWall(sub16(x, 16), y, path, layout, chunks, collision, _wallScratch);
      if (_wallScratch.dist < 16) {
        out.dist = add16(_wallScratch.dist, 16);
        out.angle = _wallScratch.angle;
      }
    }
    return;
  }

  if (out.dist <= 0) {
    findWall(add16(x, 16), y, path, layout, chunks, collision, _wallScratch);
    if (_wallScratch.dist < 16) {
      out.dist = sub16(_wallScratch.dist, 16);
      out.angle = _wallScratch.angle;
    }
  }
}
