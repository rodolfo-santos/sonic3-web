// Terrain floor and ceiling collision detection (FindFloor / FindCeiling).
// Matches docs/specs/level/collision.md (sonic3k.asm:19223-19401@73de97c).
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
} from './types.ts';

const _probeScratch: CollisionResult = { dist: 0, angle: 0 };

function evaluateBlockColumn(
  blockDesc: number,
  xInBlock: number,
  path: SolidPath,
  collision: LevelCollisionData,
  out: CollisionResult,
): number {
  const blockId = blockDesc & BLOCK_ID_MASK;
  if (blockId === 0) {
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

  let col = xInBlock & 0x0f;
  if (hFlip) {
    col = sub16(15, col);
  }

  const heightIndex = shiftLeft16(shapeId, 4) | col;
  let height = collision.heightMaps[heightIndex] ?? 0;
  if (height === 0) {
    return 0;
  }

  if (vFlip) {
    height = wrap8(sub16(0, height));
  }

  return height;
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

export function findFloorInBlock(
  blockDesc: number,
  xInBlock: number,
  yInBlock: number,
  path: SolidPath,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const height = evaluateBlockColumn(blockDesc, xInBlock, path, collision, out);
  if (height === 0) {
    out.dist = 16;
    return;
  }

  const surfaceY = sub16(31, height);
  out.dist = sub16(surfaceY, yInBlock);
}

export function findFloor(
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

  findFloorInBlock(blockDesc, xInBlock, yInBlock, path, collision, out);
}

// Two-block vertical floor probe (extension to block below when upper is empty,
// regression to block above when lower is full solid). Zero heap allocation (ADR-0016).
export function findFloorTwoBlocks(
  x: number,
  y: number,
  path: SolidPath,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  findFloor(x, y, path, layout, chunks, collision, out);

  if (out.dist === 16) {
    findFloor(x, add16(y, 16), path, layout, chunks, collision, _probeScratch);
    if (_probeScratch.dist < 16) {
      out.dist = add16(_probeScratch.dist, 16);
      out.angle = _probeScratch.angle;
    }
    return;
  }

  if (out.dist <= 0 && y >= 16) {
    findFloor(x, sub16(y, 16), path, layout, chunks, collision, _probeScratch);
    if (_probeScratch.dist < 16) {
      out.dist = sub16(_probeScratch.dist, 16);
      out.angle = _probeScratch.angle;
    }
  }
}

export function findCeiling(
  x: number,
  y: number,
  path: SolidPath,
  layout: LevelLayout,
  chunks: ChunkTable,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const xInBlock = x & 0x0f;
  const rowPx = y & 0x0f;

  const blockDesc0 = readBlockDescAt(x, y, layout, chunks);
  const h0 = evaluateBlockColumn(blockDesc0, xInBlock, path, collision, out);
  const angle0 = out.angle;

  if (h0 === 0) {
    const blockDescAbove = readBlockDescAt(x, sub16(y, 16), layout, chunks);
    const h1 = evaluateBlockColumn(blockDescAbove, xInBlock, path, collision, out);
    if (h1 === 0) {
      out.dist = add16(16, rowPx);
      out.angle = 0x80;
      return;
    }
    const absH1 = h1 < 0 ? sub16(0, h1) : h1;
    out.dist = sub16(add16(16, rowPx), absH1);
    return;
  }

  const absH0 = h0 < 0 ? sub16(0, h0) : h0;
  if (absH0 === 16) {
    const blockDescBelow = readBlockDescAt(x, add16(y, 16), layout, chunks);
    const hBelow = evaluateBlockColumn(blockDescBelow, xInBlock, path, collision, out);
    if (hBelow !== 0) {
      const absBelow = hBelow < 0 ? sub16(0, hBelow) : hBelow;
      out.dist = sub16(sub16(rowPx, absBelow), 16);
      return;
    }
    out.angle = angle0;
    out.dist = sub16(rowPx, 16);
    return;
  }

  out.dist = sub16(rowPx, absH0);
}
