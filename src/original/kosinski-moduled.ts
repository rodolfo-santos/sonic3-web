// Kosinski Moduled decompression implementation.
// Clean-room specification: docs/specs/compression/kosinski-moduled.md and docs/specs/compression/README.md.

import { CompressionError, type DecompressOptions, type DecompressResult } from './compression.ts';
import { decompressKosinski } from './kosinski.ts';

const MODULE_CAPACITY = 4096;

export function decompressKosinskiModuled(bytes: Uint8Array, options?: DecompressOptions): DecompressResult {
  const maxOutputBytes = options?.maxOutputBytes ?? Number.MAX_SAFE_INTEGER;
  const expectedSize = options?.expectedSize;

  if (bytes.length < 2) {
    throw new CompressionError('kosinski-moduled', 'truncated-input', 0);
  }

  let rawSize = ((bytes[0] ?? 0) << 8) | (bytes[1] ?? 0);
  if (rawSize === 0xa000) {
    rawSize = 0x8000;
  }

  const effectiveSize = rawSize & ~1;

  if (effectiveSize > maxOutputBytes) {
    throw new CompressionError('kosinski-moduled', 'output-limit', 0);
  }

  if (effectiveSize === 0) {
    if (expectedSize !== undefined && expectedSize !== 0) {
      throw new CompressionError('kosinski-moduled', 'invalid-data', 2, `expected size ${expectedSize}, got 0`);
    }
    return { output: new Uint8Array(0), bytesConsumed: 2 };
  }

  const moduleCount = Math.ceil(effectiveSize / MODULE_CAPACITY);
  const output = new Uint8Array(effectiveSize);
  let bytesConsumed = 2;
  let outOffset = 0;

  for (let m = 0; m < moduleCount; m++) {
    const moduleStart = bytesConsumed;
    const retainedBytes = m === moduleCount - 1 ? effectiveSize - outOffset : MODULE_CAPACITY;

    if (moduleStart >= bytes.length) {
      throw new CompressionError('kosinski-moduled', 'truncated-input', moduleStart);
    }

    let modResult: DecompressResult;
    try {
      modResult = decompressKosinski(bytes.subarray(moduleStart), { maxOutputBytes: MODULE_CAPACITY });
    } catch (err) {
      if (err instanceof CompressionError) {
        throw new CompressionError('kosinski-moduled', err.code, moduleStart + err.offset);
      }
      throw err;
    }

    if (modResult.output.length < retainedBytes) {
      throw new CompressionError(
        'kosinski-moduled',
        'invalid-data',
        moduleStart,
        `module produced ${modResult.output.length} bytes, needed ${retainedBytes}`,
      );
    }

    output.set(modResult.output.subarray(0, retainedBytes), outOffset);
    outOffset += retainedBytes;
    bytesConsumed += modResult.bytesConsumed;

    if (m < moduleCount - 1) {
      const modCompLen = bytesConsumed - moduleStart;
      const pad = (16 - (modCompLen % 16)) % 16;
      if (bytesConsumed + pad > bytes.length) {
        throw new CompressionError('kosinski-moduled', 'truncated-input', bytesConsumed);
      }
      bytesConsumed += pad;
    }
  }

  if (expectedSize !== undefined && output.length !== expectedSize) {
    throw new CompressionError('kosinski-moduled', 'invalid-data', bytesConsumed, `expected size ${expectedSize}, got ${output.length}`);
  }

  return { output, bytesConsumed };
}
