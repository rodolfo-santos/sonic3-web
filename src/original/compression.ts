// Common compression types and errors for Kosinski, Kosinski Moduled, and Nemesis.
// Clean-room specification: docs/specs/compression/README.md, sections 1-7.

export type CompressionFormat = 'kosinski' | 'kosinski-moduled' | 'nemesis';

export type CompressionErrorCode =
  | 'truncated-input'
  | 'invalid-data'
  | 'invalid-back-reference'
  | 'output-limit';

export interface DecompressOptions {
  readonly maxOutputBytes?: number;
  readonly expectedSize?: number;
}

export interface DecompressResult {
  readonly output: Uint8Array;
  readonly bytesConsumed: number;
  readonly dataBitsConsumed?: number;
}

export class CompressionError extends Error {
  readonly format: CompressionFormat;
  readonly code: CompressionErrorCode;
  readonly offset: number;

  constructor(format: CompressionFormat, code: CompressionErrorCode, offset: number, detail?: string) {
    const detailMsg = detail !== undefined ? `: ${detail}` : '';
    super(`${format}: ${code} at offset ${offset}${detailMsg}`);
    this.name = 'CompressionError';
    this.format = format;
    this.code = code;
    this.offset = offset;
  }
}
