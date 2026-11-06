// Types and constants for level terrain collision.
// Conforms to docs/specs/level/collision.md (sonic3k.asm:9575-9601, 19151-19401@73de97c).

export interface CollisionResult {
  dist: number;
  angle: number;
}

export type SolidPath = 'primary' | 'secondary';
export type WallDirection = 'left' | 'right';

// Block descriptor bitmasks in 128x128 chunk word (docs/specs/level/layout.md:69-75)
export const BLOCK_ID_MASK = 0x03ff; // bits 0..9: block index (0..1023)
export const BLOCK_H_FLIP = 1 << 10; // bit 10: horizontal flip ($0400)
export const BLOCK_V_FLIP = 1 << 11; // bit 11: vertical flip ($0800)
export const BLOCK_SOLID_PRIMARY = 1 << 12; // bit 12: solid on primary path ($1000)
export const BLOCK_SOLID_SECONDARY = 1 << 13; // bit 13: solid on secondary path ($2000)

export interface LevelCollisionData {
  readonly angleArray: Uint8Array; // 256 bytes
  readonly heightMaps: Uint8Array; // 4096 bytes (256 * 16)
  readonly heightMapsRot?: Uint8Array; // 4096 bytes
  readonly solidIndexPrimary: Uint8Array; // 1536 entries: block_id -> shape_id
  readonly solidIndexSecondary: Uint8Array; // 1536 entries: block_id -> shape_id
}

export interface ChunkTable {
  getBlockDesc(chunkId: number, blockRow: number, blockCol: number): number;
}

export interface LevelLayout {
  getChunkId(chunkRow: number, chunkCol: number): number;
}
