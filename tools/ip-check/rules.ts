// Regras da checagem de propriedade intelectual (V1; política em docs/qa/VERIFICATION.md, seção 3).
// Cada regra olha um arquivo e devolve achados com regra, caminho e linha. Nenhuma regra devolve
// trecho do conteúdo: o que foi achado pode ser derivado da ROM e não vai para log nem transcript.

export type RuleId =
  | 'rom-header'
  | 'media-file'
  | 'archive-file'
  | 'game-data-file'
  | 'large-binary'
  | 'numeric-table'
  | 'hex-dump'
  | 'hex-lines'
  | 'encoded-blob'
  | 'asm-68k';

export interface Finding {
  readonly rule: RuleId;
  readonly path: string;
  readonly line?: number;
  readonly message: string;
}

export interface FileInput {
  // Caminho relativo à raiz da varredura, com "/" como separador.
  readonly path: string;
  readonly bytes: Uint8Array;
}

export interface Limits {
  readonly largeBinaryBytes: number;
  readonly numericRun: number;
  readonly hexDumpLines: number;
  readonly hexLines: number;
  readonly hexLineChars: number;
  readonly encodedBlobChars: number;
  readonly asmLines: number;
}

export const DEFAULT_LIMITS: Limits = {
  largeBinaryBytes: 32 * 1024,
  numericRun: 64,
  hexDumpLines: 8,
  hexLines: 16,
  hexLineChars: 16,
  encodedBlobChars: 256,
  asmLines: 4,
};

// Mesma heurística do git: NUL nos primeiros 8000 bytes (xdiff-interface.c, buffer_is_binary).
const BINARY_PROBE_BYTES = 8000;

export function isBinary(bytes: Uint8Array): boolean {
  return bytes.subarray(0, BINARY_PROBE_BYTES).includes(0);
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

function startsWith(bytes: Uint8Array, offset: number, signature: readonly number[] | string): boolean {
  const expected = typeof signature === 'string' ? Array.from(signature, (char) => char.charCodeAt(0)) : signature;
  if (bytes.length < offset + expected.length) return false;
  return expected.every((value, index) => bytes[offset + index] === value);
}

function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase();
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1) : '';
}

// --- rom-header ---------------------------------------------------------------------------
// O cabeçalho do Mega Drive começa em $100 com o tipo de sistema, e o TMSS exige "SEGA" ali
// (docs/research/hardware.md:375 e :381). Também procura os dois nomes de sistema em qualquer
// posição, para pegar a imagem com prefixo (ex.: cabeçalho de copiadora de 512 bytes).
const SYSTEM_FIELD_START = 0x100;
const SYSTEM_FIELD_END = 0x110;
const SYSTEM_NAMES = ['SEGA MEGA DRIVE', 'SEGA GENESIS'];

function checkRomHeader(file: FileInput, binary: boolean): Finding[] {
  if (!binary) return [];
  const field = file.bytes.length >= SYSTEM_FIELD_END ? ascii(file.bytes, SYSTEM_FIELD_START, SYSTEM_FIELD_END) : '';
  const latin1 = Buffer.from(file.bytes.buffer, file.bytes.byteOffset, file.bytes.byteLength).toString('latin1');
  if (field.includes('SEGA') || SYSTEM_NAMES.some((name) => latin1.includes(name))) {
    return [{ rule: 'rom-header', path: file.path, message: 'binary file carries a Mega Drive ROM header signature' }];
  }
  return [];
}

// --- media-file ---------------------------------------------------------------------------
// Imagem, áudio ou vídeo em qualquer pasta (REG-01 pede ao menos as pastas de teste). Quadros,
// sprites e sons tirados da ROM são o derivado mais provável de vazar.
const MEDIA_EXTENSIONS = new Set([
  'png', 'apng', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'avif', 'tga', 'pcx', 'tif', 'tiff', 'ico', 'svg', 'psd', 'aseprite',
  'wav', 'mp3', 'ogg', 'oga', 'opus', 'flac', 'aac', 'm4a', 'aif', 'aiff', 'mid', 'midi', 'vgm', 'vgz', 'gym',
  'mp4', 'webm', 'mkv', 'avi', 'mov',
]);

function riffType(bytes: Uint8Array): string {
  return startsWith(bytes, 0, 'RIFF') && bytes.length >= 12 ? ascii(bytes, 8, 12) : '';
}

function mediaMagic(bytes: Uint8Array): boolean {
  return (
    startsWith(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || // PNG
    startsWith(bytes, 0, [0xff, 0xd8, 0xff]) || // JPEG
    startsWith(bytes, 0, 'GIF87a') ||
    startsWith(bytes, 0, 'GIF89a') ||
    startsWith(bytes, 0, 'BM') || // BMP (só em arquivo binário)
    ['WAVE', 'WEBP', 'AVI '].includes(riffType(bytes)) ||
    (startsWith(bytes, 0, 'FORM') && bytes.length >= 12 && ['AIFF', 'AIFC'].includes(ascii(bytes, 8, 12))) ||
    startsWith(bytes, 0, 'OggS') ||
    startsWith(bytes, 0, 'fLaC') ||
    startsWith(bytes, 0, 'ID3') ||
    startsWith(bytes, 0, [0xff, 0xfb]) ||
    startsWith(bytes, 0, [0xff, 0xf3]) ||
    startsWith(bytes, 0, [0xff, 0xf2]) ||
    startsWith(bytes, 0, 'MThd') ||
    startsWith(bytes, 0, 'Vgm ') ||
    startsWith(bytes, 4, 'ftyp') // MP4, MOV
  );
}

function checkMedia(file: FileInput, binary: boolean): Finding[] {
  if (MEDIA_EXTENSIONS.has(extensionOf(file.path)) || (binary && mediaMagic(file.bytes))) {
    return [{ rule: 'media-file', path: file.path, message: 'image, audio or video file' }];
  }
  return [];
}

// --- archive-file -------------------------------------------------------------------------
// Arquivo compactado esconde o conteúdo de todas as outras regras (ex.: um BK2 é um zip).
const ARCHIVE_EXTENSIONS = new Set(['zip', '7z', 'rar', 'gz', 'tgz', 'bz2', 'xz', 'zst', 'tar', 'bk2', 'lz4']);

function archiveMagic(bytes: Uint8Array): boolean {
  return (
    startsWith(bytes, 0, [0x50, 0x4b, 0x03, 0x04]) || // zip
    startsWith(bytes, 0, [0x1f, 0x8b]) || // gzip
    startsWith(bytes, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]) || // 7z
    startsWith(bytes, 0, 'Rar!') ||
    startsWith(bytes, 0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]) || // xz
    startsWith(bytes, 0, [0x28, 0xb5, 0x2f, 0xfd]) || // zstd
    startsWith(bytes, 0, 'BZh') ||
    startsWith(bytes, 257, 'ustar') // tar
  );
}

function checkArchive(file: FileInput, binary: boolean): Finding[] {
  if (ARCHIVE_EXTENSIONS.has(extensionOf(file.path)) || (binary && archiveMagic(file.bytes))) {
    return [{ rule: 'archive-file', path: file.path, message: 'compressed archive hides its content from this check' }];
  }
  return [];
}

// --- game-data-file -----------------------------------------------------------------------
// Extensões dos arquivos de dados da skdisasm (ADR-0010: .bin, .kosm, .nem, .unc, .kos, .sep,
// .eni) e extensões usuais de imagem de ROM, save e estado salvo [dedução].
const GAME_DATA_EXTENSIONS = new Set(['bin', 'kos', 'kosm', 'nem', 'eni', 'unc', 'sep', 'smd', 'gen', '32x', 'rom', 'srm', 'state']);

function checkGameData(file: FileInput): Finding[] {
  if (GAME_DATA_EXTENSIONS.has(extensionOf(file.path))) {
    return [{ rule: 'game-data-file', path: file.path, message: 'extension used by ROM images or game data dumps' }];
  }
  return [];
}

// --- large-binary -------------------------------------------------------------------------
function checkLargeBinary(file: FileInput, binary: boolean, limits: Limits): Finding[] {
  if (binary && file.bytes.length > limits.largeBinaryBytes) {
    return [
      {
        rule: 'large-binary',
        path: file.path,
        message: `binary file of ${file.bytes.length} bytes (limit ${limits.largeBinaryBytes})`,
      },
    ];
  }
  return [];
}

// --- numeric-table ------------------------------------------------------------------------
// Sequência longa de literais numéricos separados só por pontuação, espaço, quebra de linha ou
// diretiva de dados (dc.b, .byte...). Palavra comum interrompe a sequência.
const NUMBER = /^[+-]?(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\$[0-9a-fA-F]+|%[01]+|[0-9][0-9_]*(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)n?$/;
const DATA_DIRECTIVE = /^\.?(?:dc\.[bwl]|dcb\.[bwl]|db|dw|dd|byte|word|long|short|defb|defw)$/i;
const TOKEN_SEPARATORS = /[\s,;:[\]{}()|=]+/;

function stripComments(line: string): string {
  return line.replace(/\/\*.*?\*\//g, ' ').replace(/\/\/.*$/, ' ');
}

function checkNumericTable(file: FileInput, lines: readonly string[], limits: Limits): Finding[] {
  let run = 0;
  let runStart = 0;
  for (let index = 0; index < lines.length; index += 1) {
    for (const rawToken of stripComments(lines[index] ?? '').split(TOKEN_SEPARATORS)) {
      const token = rawToken.replace(/^['"`]|['"`]$/g, '');
      if (token === '' || DATA_DIRECTIVE.test(token)) continue;
      if (NUMBER.test(token)) {
        if (run === 0) runStart = index + 1;
        run += 1;
        if (run >= limits.numericRun) {
          return [
            {
              rule: 'numeric-table',
              path: file.path,
              line: runStart,
              message: `run of at least ${limits.numericRun} numeric literals`,
            },
          ];
        }
      } else {
        run = 0;
      }
    }
  }
  return [];
}

// --- hex-dump -----------------------------------------------------------------------------
// Linhas no formato de xxd ou hexdump -C: endereço seguido de grupos hexadecimais.
const HEX_DUMP_LINE = /^\s*[0-9a-fA-F]{4,16}:?\s+(?:[0-9a-fA-F]{2,4}\s+){7,}/;

function checkHexDump(file: FileInput, lines: readonly string[], limits: Limits): Finding[] {
  let count = 0;
  let first = 0;
  lines.forEach((line, index) => {
    if (HEX_DUMP_LINE.test(line)) {
      if (count === 0) first = index + 1;
      count += 1;
    }
  });
  if (count >= limits.hexDumpLines) {
    return [{ rule: 'hex-dump', path: file.path, line: first, message: `${count} lines formatted as a hex dump` }];
  }
  return [];
}

// --- hex-lines ----------------------------------------------------------------------------
// Linhas que são só hexadecimal sem prefixo (com aspas e vírgula opcionais), como tiles ou
// blocos redesenhados em texto (A7 do KICKOFF, item 4). Gabarito com hash por quadro tem número
// de quadro na mesma linha e não dispara.
function checkHexLines(file: FileInput, lines: readonly string[], limits: Limits): Finding[] {
  const hexLine = new RegExp(`^\\s*["'\`]?[0-9a-fA-F]{${limits.hexLineChars},}["'\`]?,?\\s*$`);
  let count = 0;
  let first = 0;
  lines.forEach((line, index) => {
    if (hexLine.test(line)) {
      if (count === 0) first = index + 1;
      count += 1;
    }
  });
  if (count >= limits.hexLines) {
    return [{ rule: 'hex-lines', path: file.path, line: first, message: `${count} lines made only of hex digits` }];
  }
  return [];
}

// --- encoded-blob -------------------------------------------------------------------------
// Cadeia longa em base64 ou hexadecimal, sem espaço: binário embutido em texto.
function checkEncodedBlob(file: FileInput, lines: readonly string[], limits: Limits): Finding[] {
  const blob = new RegExp(`[A-Za-z0-9+/=_-]{${limits.encodedBlobChars},}`, 'g');
  for (let index = 0; index < lines.length; index += 1) {
    for (const match of (lines[index] ?? '').matchAll(blob)) {
      const text = match[0];
      const classes = [/[0-9]/, /[a-z]/, /[A-Z]/].filter((pattern) => pattern.test(text)).length;
      if (classes >= 2) {
        return [
          {
            rule: 'encoded-blob',
            path: file.path,
            line: index + 1,
            message: `encoded run of ${text.length} characters (limit ${limits.encodedBlobChars})`,
          },
        ];
      }
    }
  }
  return [];
}

// --- asm-68k ------------------------------------------------------------------------------
// Linhas com cara de instrução do 68000: mnemônico (com sufixo de tamanho opcional) seguido de
// operandos sem espaço interno que citam registrador, imediato ou endereço; instruções sem
// operando; diretivas dc.x; rótulos automáticos de disassembly (loc_1A2B:). Extensões de fonte
// assembly bloqueiam sempre.
const ASM_EXTENSIONS = new Set(['asm', '68k', 's68', 'x68']);
const MNEMONICS = [
  'move', 'movea', 'movem', 'moveq', 'movep', 'lea', 'pea', 'add', 'adda', 'addi', 'addq', 'addx', 'sub', 'suba',
  'subi', 'subq', 'subx', 'and', 'andi', 'or', 'ori', 'eor', 'eori', 'not', 'neg', 'negx', 'clr', 'cmp', 'cmpa',
  'cmpi', 'cmpm', 'tst', 'btst', 'bset', 'bclr', 'bchg', 'lsl', 'lsr', 'asl', 'asr', 'rol', 'ror', 'roxl', 'roxr',
  'swap', 'ext', 'exg', 'mulu', 'muls', 'divu', 'divs', 'abcd', 'sbcd', 'nbcd', 'jmp', 'jsr', 'bsr', 'bra', 'bhi',
  'bls', 'bcc', 'bcs', 'bne', 'beq', 'bvc', 'bvs', 'bpl', 'bmi', 'bge', 'blt', 'bgt', 'ble', 'bhs', 'blo', 'dbf',
  'dbra', 'dbt', 'dbhi', 'dbls', 'dbcc', 'dbcs', 'dbne', 'dbeq', 'dbvc', 'dbvs', 'dbpl', 'dbmi', 'dbge', 'dblt',
  'dbgt', 'dble', 'st', 'sf', 'shi', 'sls', 'scc', 'scs', 'sne', 'seq', 'svc', 'svs', 'spl', 'smi', 'sge', 'slt',
  'sgt', 'sle', 'tas', 'chk', 'trap', 'link', 'unlk', 'stop',
];
const LABEL = String.raw`(?:[A-Za-z_.@][\w.@]*:\s*)?`;
const INSTRUCTION = new RegExp(
  String.raw`^\s*${LABEL}(?:${MNEMONICS.join('|')})(?:\.[bwls])?\s+([^\s;,]+(?:,\s?[^\s;,]+)*)\s*(?:;.*)?$`,
  'i',
);
const OPERAND_68K = /(?:\b[da][0-7]\b|\bsp\b|\bpc\b|#|\$[0-9a-f]{2,}|\((?:a[0-7]|sp|pc)\))/i;
const NO_OPERAND = new RegExp(String.raw`^\s*${LABEL}(?:rts|rte|rtr|nop|reset|illegal|trapv)\s*(?:;.*)?$`, 'i');
const DATA_LINE = new RegExp(String.raw`^\s*${LABEL}dc\.[bwl]\s+\S`, 'i');
const AUTO_LABEL = /^\s*(?:loc|locret|sub|byte|word|dword|off|unk)_[0-9A-Fa-f]{3,}:/;

function isAsmLine(line: string): boolean {
  const instruction = INSTRUCTION.exec(line);
  if (instruction !== null && OPERAND_68K.test(instruction[1] ?? '')) return true;
  return NO_OPERAND.test(line) || DATA_LINE.test(line) || AUTO_LABEL.test(line);
}

function checkAsm(file: FileInput, lines: readonly string[], limits: Limits): Finding[] {
  if (ASM_EXTENSIONS.has(extensionOf(file.path))) {
    return [{ rule: 'asm-68k', path: file.path, message: 'assembly source file extension' }];
  }
  let count = 0;
  let first = 0;
  lines.forEach((line, index) => {
    if (isAsmLine(line)) {
      if (count === 0) first = index + 1;
      count += 1;
    }
  });
  if (count >= limits.asmLines) {
    return [{ rule: 'asm-68k', path: file.path, line: first, message: `${count} lines that look like 68000 assembly` }];
  }
  return [];
}

// --- entrada ------------------------------------------------------------------------------
export function checkFile(file: FileInput, limits: Limits = DEFAULT_LIMITS): Finding[] {
  const binary = isBinary(file.bytes);
  const findings: Finding[] = [
    ...checkRomHeader(file, binary),
    ...checkMedia(file, binary),
    ...checkArchive(file, binary),
    ...checkGameData(file),
    ...checkLargeBinary(file, binary, limits),
  ];
  if (!binary) {
    const lines = Buffer.from(file.bytes.buffer, file.bytes.byteOffset, file.bytes.byteLength).toString('latin1').split(/\r?\n/);
    findings.push(
      ...checkNumericTable(file, lines, limits),
      ...checkHexDump(file, lines, limits),
      ...checkHexLines(file, lines, limits),
      ...checkEncodedBlob(file, lines, limits),
      ...checkAsm(file, lines, limits),
    );
  }
  return findings;
}
