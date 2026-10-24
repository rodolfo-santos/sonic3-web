// Kosinski decompression implementation.
// Clean-room specification: docs/specs/compression/kosinski.md and docs/specs/compression/README.md.

import { CompressionError, type DecompressOptions, type DecompressResult } from './compression.ts';

export function decompressKosinski(bytes: Uint8Array, options?: DecompressOptions): DecompressResult {
  const maxOutputBytes = options?.maxOutputBytes ?? Number.MAX_SAFE_INTEGER;
  const expectedSize = options?.expectedSize;

  let pos = 0;
  if (bytes.length < 2) {
    throw new CompressionError('kosinski', 'truncated-input', pos);
  }

  let descriptor = (bytes[pos] ?? 0) | ((bytes[pos + 1] ?? 0) << 8);
  pos += 2;
  let bitCount = 16;

  function readBit(): number {
    const bit = descriptor & 1;
    descriptor >>= 1;
    bitCount--;
    if (bitCount === 0) {
      if (pos + 1 >= bytes.length) {
        throw new CompressionError('kosinski', 'truncated-input', pos);
      }
      descriptor = (bytes[pos] ?? 0) | ((bytes[pos + 1] ?? 0) << 8);
      pos += 2;
      bitCount = 16;
    }
    return bit;
  }

  let output = new Uint8Array(Math.min(maxOutputBytes, 256));
  let outLen = 0;

  function ensureCapacity(needed: number): void {
    if (needed > output.length) {
      let newCap = Math.max(output.length * 2, needed);
      if (newCap > maxOutputBytes && needed <= maxOutputBytes) {
        newCap = maxOutputBytes;
      }
      const next = new Uint8Array(newCap);
      next.set(output.subarray(0, outLen));
      output = next;
    }
  }

  while (true) {
    const b0 = readBit();
    if (b0 === 1) {
      // Literal byte
      if (pos >= bytes.length) {
        throw new CompressionError('kosinski', 'truncated-input', pos);
      }
      if (outLen >= maxOutputBytes) {
        throw new CompressionError('kosinski', 'output-limit', pos);
      }
      const byte = bytes[pos++] ?? 0;
      ensureCapacity(outLen + 1);
      output[outLen++] = byte;
    } else {
      const b1 = readBit();
      if (b1 === 0) {
        // Short copy: 0 0 a b
        const a = readBit();
        const b = readBit();
        if (pos >= bytes.length) {
          throw new CompressionError('kosinski', 'truncated-input', pos);
        }
        const u = bytes[pos++] ?? 0;
        const length = 2 + (a << 1) + b;
        const dist = 256 - u;
        if (outLen < dist) {
          throw new CompressionError('kosinski', 'invalid-back-reference', pos - 1);
        }
        if (outLen + length > maxOutputBytes) {
          throw new CompressionError('kosinski', 'output-limit', pos - 1);
        }
        ensureCapacity(outLen + length);
        let src = outLen - dist;
        for (let i = 0; i < length; i++) {
          output[outLen++] = output[src++] ?? 0;
        }
      } else {
        // Full / compact / extended copy or end / no-op: 0 1
        if (pos + 1 >= bytes.length) {
          throw new CompressionError('kosinski', 'truncated-input', pos);
        }
        const u = bytes[pos++] ?? 0;
        const v = bytes[pos++] ?? 0;
        const q = v & 7;
        const offset = (((v & 248) << 5) + u) - 8192;
        const dist = -offset;
        if (q !== 0) {
          // Compact copy: q + 2 bytes
          const length = q + 2;
          if (outLen < dist) {
            throw new CompressionError('kosinski', 'invalid-back-reference', pos - 2);
          }
          if (outLen + length > maxOutputBytes) {
            throw new CompressionError('kosinski', 'output-limit', pos - 2);
          }
          ensureCapacity(outLen + length);
          let src = outLen - dist;
          for (let i = 0; i < length; i++) {
            output[outLen++] = output[src++] ?? 0;
          }
        } else {
          if (pos >= bytes.length) {
            throw new CompressionError('kosinski', 'truncated-input', pos);
          }
          const e = bytes[pos++] ?? 0;
          if (e === 0) {
            // End of stream marker
            break;
          } else if (e === 1) {
            // No emission marker
            continue;
          } else {
            // Extended copy: e + 1 bytes
            const length = e + 1;
            if (outLen < dist) {
              throw new CompressionError('kosinski', 'invalid-back-reference', pos - 3);
            }
            if (outLen + length > maxOutputBytes) {
              throw new CompressionError('kosinski', 'output-limit', pos - 3);
            }
            ensureCapacity(outLen + length);
            let src = outLen - dist;
            for (let i = 0; i < length; i++) {
              output[outLen++] = output[src++] ?? 0;
            }
          }
        }
      }
    }
  }

  if (expectedSize !== undefined && outLen !== expectedSize) {
    throw new CompressionError('kosinski', 'invalid-data', pos, `expected size ${expectedSize}, got ${outLen}`);
  }

  return {
    output: output.subarray(0, outLen),
    bytesConsumed: pos,
  };
}
