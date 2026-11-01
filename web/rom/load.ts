import { assembleRom, normalizedHashParts, validateRomHashes, validateSelectionSizes } from '../../src/original/rom.ts';

function abortError(): DOMException {
  return new DOMException('Loading cancelled.', 'AbortError');
}

function readFile(file: File, signal: AbortSignal): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const reader = new FileReader();
    function cleanup(): void {
      signal.removeEventListener('abort', abort);
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
    }
    function abort(): void {
      reader.abort();
      cleanup();
      reject(abortError());
    }
    reader.onload = () => {
      const result = reader.result;
      cleanup();
      if (result instanceof ArrayBuffer) resolve(new Uint8Array(result));
      else reject(new Error('Unable to read the selected file.'));
    };
    reader.onerror = () => {
      cleanup();
      reject(new Error('Unable to read the selected file.'));
    };
    reader.onabort = () => {
      cleanup();
      reject(abortError());
    };
    signal.addEventListener('abort', abort, { once: true });
    try {
      reader.readAsArrayBuffer(file);
    } catch {
      cleanup();
      reject(new Error('Unable to read the selected file.'));
    }
  });
}

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyRomBytes(bytes: Uint8Array, signal?: AbortSignal): Promise<Uint8Array> {
  validateSelectionSizes([bytes.byteLength]);
  signal?.throwIfAborted();
  const image = assembleRom([bytes]);
  const parts = normalizedHashParts(image);
  const [knuckles, sonic3] = await Promise.all([
    crypto.subtle.digest('SHA-1', parts.knuckles),
    crypto.subtle.digest('SHA-1', parts.sonic3),
  ]);
  signal?.throwIfAborted();
  validateRomHashes({ knuckles: hex(knuckles), sonic3: hex(sonic3) });
  return image;
}

export async function loadRom(files: readonly File[], signal: AbortSignal): Promise<Uint8Array> {
  // File size is checked before FileReader allocates memory, including huge or empty files.
  validateSelectionSizes(files.map((file) => file.size));
  signal.throwIfAborted();
  const inputs: Uint8Array[] = [];
  for (const file of files) inputs.push(await readFile(file, signal));
  signal.throwIfAborted();
  const image = assembleRom(inputs);
  const parts = normalizedHashParts(image);
  const [knuckles, sonic3] = await Promise.all([
    crypto.subtle.digest('SHA-1', parts.knuckles),
    crypto.subtle.digest('SHA-1', parts.sonic3),
  ]);
  // SubtleCrypto is not abortable; never publish an obsolete result after cancellation.
  signal.throwIfAborted();
  validateRomHashes({ knuckles: hex(knuckles), sonic3: hex(sonic3) });
  return image;
}
