// Terrain floor collision detection (FindFloor).
// Matches docs/specs/level/collision.md (sonic3k.asm:19223-19326@73de97c).
import {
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

export function findFloorInBlock(
  blockDesc: number,
  xInBlock: number,
  yInBlock: number,
  path: SolidPath,
  collision: LevelCollisionData,
  out: CollisionResult,
): void {
  const blockId = blockDesc & BLOCK_ID_MASK;
  if (blockId === 0) {
    out.dist = 16;
    out.angle = 0;
    return;
  }

  const solidMask = path === 'primary' ? BLOCK_SOLID_PRIMARY : BLOCK_SOLID_SECONDARY;
  if ((blockDesc & solidMask) === 0) {
    out.dist = 16;
    out.angle = 0;
    return;
  }

  const solidTable = path === 'primary' ? collision.solidIndexPrimary : collision.solidIndexSecondary;
  const shapeId = solidTable[blockId] ?? 0;
  if (shapeId === 0) {
    out.dist = 16;
    out.angle = 0;
    return;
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
    out.dist = 16;
    return;
  }

  if (vFlip) {
    height = wrap8(sub16(0, height));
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
  const chunkCol = shiftRightArithmetic(x, 7);
  const chunkRow = shiftRightArithmetic(y, 7);
  const chunkId = layout.getChunkId(chunkRow, chunkCol);

  const blockCol = shiftRightArithmetic(x & 0x70, 4);
  const blockRow = shiftRightArithmetic(y & 0x70, 4);
  const blockDesc = chunks.getBlockDesc(chunkId, blockRow, blockCol);

  const xInBlock = x & 0x0f;
  const yInBlock = y & 0x0f;

  findFloorInBlock(blockDesc, xInBlock, yInBlock, path, collision, out);
}
