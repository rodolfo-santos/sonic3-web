// Nemesis decompression implementation.
// Clean-room specification: docs/specs/compression/nemesis.md and docs/specs/compression/README.md.

import { CompressionError, type DecompressOptions, type DecompressResult } from './compression.ts';

interface TableEntry {
  readonly code: number;
  readonly codeLen: number;
  readonly repeat: number;
  readonly pixel: number;
}

const TILE_BYTES = 32;
const TILE_PIXELS = 64;
const TILE_LINES = 8;
const PIXELS_PER_LINE = 8;

export function decompressNemesis(bytes: Uint8Array, options?: DecompressOptions): DecompressResult {
  const maxOutputBytes = options?.maxOutputBytes ?? Number.MAX_SAFE_INTEGER;
  const expectedSize = options?.expectedSize;

  let pos = 0;
  if (bytes.length < 2) {
    throw new CompressionError('nemesis', 'truncated-input', pos);
  }

  const header = ((bytes[pos] ?? 0) << 8) | (bytes[pos + 1] ?? 0);
  pos += 2;

  const xorMode = (header & 0x8000) !== 0;
  const tileCount = header & 0x7fff;

  if (tileCount === 0) {
    throw new CompressionError('nemesis', 'invalid-data', 0, 'tile count is zero');
  }

  const totalBytes = tileCount * TILE_BYTES;
  if (totalBytes > maxOutputBytes) {
    throw new CompressionError('nemesis', 'output-limit', 0, `tile count requires ${totalBytes} bytes, limit ${maxOutputBytes}`);
  }

  // Parse code table
  const entries: TableEntry[] = [];
  let currentPixel: number | undefined = undefined;

  while (true) {
    const b = bytes[pos];
    if (b === undefined) {
      throw new CompressionError('nemesis', 'truncated-input', pos);
    }
    pos++;
    if (b === 0xff) {
      // Table terminator
      break;
    }
    if (b >= 0x80) {
      currentPixel = b & 0x0f;
    } else {
      if (currentPixel === undefined) {
        throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'descriptor before pixel marker');
      }
      const repeat = ((b >> 4) & 0x07) + 1;
      const codeLen = b & 0x0f;
      if (codeLen < 1 || codeLen > 8) {
        throw new CompressionError('nemesis', 'invalid-data', pos - 1, `invalid code length ${codeLen}`);
      }
      const code = bytes[pos];
      if (code === undefined) {
        throw new CompressionError('nemesis', 'truncated-input', pos);
      }
      pos++;
      if (code >= (1 << codeLen)) {
        throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'code value does not fit in length');
      }

      // Check collision with reserved escape 111111 (0x3F)
      if (codeLen <= 6) {
        const escapePrefix = 0x3f >> (6 - codeLen);
        if (code === escapePrefix) {
          throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'code is prefix of escape');
        }
      } else {
        const prefix6 = code >> (codeLen - 6);
        if (prefix6 === 0x3f) {
          throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'code starts with escape sequence');
        }
      }

      // Check prefix-free property against existing table entries
      for (const entry of entries) {
        if (entry.codeLen === codeLen && entry.code === code) {
          throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'duplicate code');
        }
        if (entry.codeLen < codeLen) {
          if ((code >> (codeLen - entry.codeLen)) === entry.code) {
            throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'code has existing prefix');
          }
        } else {
          if ((entry.code >> (entry.codeLen - codeLen)) === code) {
            throw new CompressionError('nemesis', 'invalid-data', pos - 1, 'code is prefix of existing');
          }
        }
      }

      entries.push({ code, codeLen, repeat, pixel: currentPixel });
    }
  }

  // Decode bitstream
  const dataStartPos = pos;
  let dataBitsConsumed = 0;
  const totalBitsAvailable = (bytes.length - dataStartPos) * 8;

  const totalLines = tileCount * TILE_LINES;
  const totalPixels = tileCount * TILE_PIXELS;
  const output = new Uint8Array(totalBytes);

  let pixelsDone = 0;
  let linesDone = 0;
  const linePixels = new Uint8Array(PIXELS_PER_LINE);
  let linePixelCount = 0;
  const prevLine = new Uint8Array(4);

  while (pixelsDone < totalPixels) {
    let symbolBits = 0;
    let symbolLen = 0;
    let emitRepeat: number;
    let emitPixel: number;

    while (true) {
      const matchesEntry = entries.find((e) => e.codeLen === symbolLen && e.code === symbolBits);
      if (matchesEntry !== undefined) {
        emitRepeat = matchesEntry.repeat;
        emitPixel = matchesEntry.pixel;
        break;
      }

      if (symbolLen === 6 && symbolBits === 0x3f) {
        // Inline escape matched: read 3 bits repeat + 4 bits pixel = 7 bits
        if (dataBitsConsumed + 7 > totalBitsAvailable) {
          throw new CompressionError('nemesis', 'truncated-input', dataStartPos + (dataBitsConsumed >> 3));
        }

        let repBits = 0;
        for (let i = 0; i < 3; i++) {
          const byteIdx = dataStartPos + (dataBitsConsumed >> 3);
          const bitVal = ((bytes[byteIdx] ?? 0) >> (7 - (dataBitsConsumed & 7))) & 1;
          dataBitsConsumed++;
          repBits = (repBits << 1) | bitVal;
        }

        let pixBits = 0;
        for (let i = 0; i < 4; i++) {
          const byteIdx = dataStartPos + (dataBitsConsumed >> 3);
          const bitVal = ((bytes[byteIdx] ?? 0) >> (7 - (dataBitsConsumed & 7))) & 1;
          dataBitsConsumed++;
          pixBits = (pixBits << 1) | bitVal;
        }

        emitRepeat = repBits + 1;
        emitPixel = pixBits;
        break;
      }

      const canPrefixEntry = entries.some(
        (e) => e.codeLen > symbolLen && (e.code >> (e.codeLen - symbolLen)) === symbolBits,
      );
      const canPrefixEscape = symbolLen < 6 && (0x3f >> (6 - symbolLen)) === symbolBits;

      if (!canPrefixEntry && !canPrefixEscape) {
        throw new CompressionError('nemesis', 'invalid-data', dataStartPos + (dataBitsConsumed >> 3));
      }

      if (dataBitsConsumed >= totalBitsAvailable) {
        throw new CompressionError('nemesis', 'truncated-input', dataStartPos + (dataBitsConsumed >> 3));
      }

      const byteIdx = dataStartPos + (dataBitsConsumed >> 3);
      const nextBit = ((bytes[byteIdx] ?? 0) >> (7 - (dataBitsConsumed & 7))) & 1;
      dataBitsConsumed++;
      symbolBits = (symbolBits << 1) | nextBit;
      symbolLen++;
    }

    // Emit up to totalPixels
    const remainingPixels = totalPixels - pixelsDone;
    const countToUse = Math.min(emitRepeat, remainingPixels);

    for (let i = 0; i < countToUse; i++) {
      linePixels[linePixelCount++] = emitPixel;
      if (linePixelCount === PIXELS_PER_LINE) {
        const lineOffset = linesDone * 4;
        const lineBytes = new Uint8Array(4);
        for (let b = 0; b < 4; b++) {
          const p0 = linePixels[b * 2] ?? 0;
          const p1 = linePixels[b * 2 + 1] ?? 0;
          lineBytes[b] = (p0 << 4) | p1;
          if (xorMode) {
            lineBytes[b] = (lineBytes[b] ?? 0) ^ (prevLine[b] ?? 0);
            prevLine[b] = lineBytes[b] ?? 0;
          }
        }
        output.set(lineBytes, lineOffset);
        linesDone++;
        linePixelCount = 0;
      }
    }

    pixelsDone += countToUse;
  }

  if (linesDone < totalLines) {
    throw new CompressionError('nemesis', 'truncated-input', dataStartPos + (dataBitsConsumed >> 3));
  }

  if (expectedSize !== undefined && totalBytes !== expectedSize) {
    throw new CompressionError('nemesis', 'invalid-data', pos, `expected size ${expectedSize}, got ${totalBytes}`);
  }

  const bytesConsumed = dataStartPos + Math.ceil(dataBitsConsumed / 8);

  return {
    output,
    bytesConsumed,
    dataBitsConsumed,
  };
}
