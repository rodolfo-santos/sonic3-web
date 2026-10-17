// Formato de replay do projeto (V4; docs/qa/VERIFICATION.md, seção 7): só botões por quadro, em
// texto, sem nada da Sega. Cabeçalho "chave: valor", linha "---" e corpo em linhas
// "<quadros> <botões>", com letras na ordem dos bits e "." para nenhum botão.
//
//   format: sonic3-web-replay/1
//   pad: 3button
//   start: synthetic:walk
//   frames: 180
//   ---
//   60 .
//   30 R
//   10 RA
//
// Estado dos botões: 12 bits, do bit 0 ao 11, Up, Down, Left, Right, A, B, C, Start, X, Y, Z, Mode,
// com 1 = apertado (combinado com o Engenheiro de Plataforma Web em 2026-10-12).

export const FORMAT = 'sonic3-web-replay/1';
export const BUTTON_LETTERS = ['U', 'D', 'L', 'R', 'A', 'B', 'C', 'S', 'X', 'Y', 'Z', 'M'] as const;
const THREE_BUTTON_MASK = 0x0ff;
const HEADER_KEYS = ['format', 'pad', 'start', 'frames'] as const;

export type Pad = '3button' | '6button';

export interface Replay {
  readonly pad: Pad;
  readonly start: string;
  // Um estado de botões por quadro (bit 0 = Up ... bit 11 = Mode).
  readonly inputs: Uint16Array;
}

export class ReplayError extends Error {
  readonly line: number;
  constructor(line: number, message: string) {
    super(`line ${line}: ${message}`);
    this.line = line;
  }
}

export function lettersToMask(letters: string, pad: Pad, line: number): number {
  if (letters === '.') return 0;
  let mask = 0;
  let last = -1;
  for (const letter of letters) {
    const bit = BUTTON_LETTERS.indexOf(letter as (typeof BUTTON_LETTERS)[number]);
    if (bit < 0) throw new ReplayError(line, `unknown button '${letter}'`);
    if (bit <= last) throw new ReplayError(line, `buttons must appear once, in the order ${BUTTON_LETTERS.join('')}`);
    last = bit;
    mask |= 1 << bit;
  }
  if (pad === '3button' && (mask & ~THREE_BUTTON_MASK) !== 0) {
    throw new ReplayError(line, 'X, Y, Z and Mode exist only on the 6-button pad');
  }
  return mask;
}

export function maskToLetters(mask: number): string {
  const letters = BUTTON_LETTERS.filter((_, bit) => (mask & (1 << bit)) !== 0).join('');
  return letters === '' ? '.' : letters;
}

export function parseReplay(text: string): Replay {
  const lines = text.split('\n');
  const header = new Map<string, string>();
  let index = 0;
  for (; index < lines.length; index += 1) {
    const line = (lines[index] ?? '').trim();
    if (line === '' || line.startsWith('#')) continue;
    if (line === '---') break;
    const match = /^([a-z]+):\s*(\S.*)$/.exec(line);
    if (match === null) throw new ReplayError(index + 1, 'expected "key: value" or "---"');
    const [, key = '', value = ''] = match;
    if (!(HEADER_KEYS as readonly string[]).includes(key)) throw new ReplayError(index + 1, `unknown header key '${key}'`);
    if (header.has(key)) throw new ReplayError(index + 1, `duplicate header key '${key}'`);
    header.set(key, value.trim());
  }
  if (index >= lines.length) throw new ReplayError(lines.length, 'missing "---" after the header');
  for (const key of HEADER_KEYS) {
    if (!header.has(key)) throw new ReplayError(index + 1, `missing header key '${key}'`);
  }
  if (header.get('format') !== FORMAT) throw new ReplayError(1, `format must be ${FORMAT}`);
  const pad = header.get('pad');
  if (pad !== '3button' && pad !== '6button') throw new ReplayError(1, 'pad must be 3button or 6button');
  const frames = Number(header.get('frames'));
  if (!Number.isSafeInteger(frames) || frames <= 0) throw new ReplayError(1, 'frames must be a positive integer');

  const inputs = new Uint16Array(frames);
  let frame = 0;
  for (index += 1; index < lines.length; index += 1) {
    const line = (lines[index] ?? '').trim();
    if (line === '' || line.startsWith('#')) continue;
    const match = /^([1-9][0-9]*) (\S+)$/.exec(line);
    if (match === null) throw new ReplayError(index + 1, 'expected "<frames> <buttons>"');
    const count = Number(match[1]);
    const mask = lettersToMask(match[2] ?? '', pad, index + 1);
    if (frame + count > frames) throw new ReplayError(index + 1, `body has more than ${frames} frames`);
    inputs.fill(mask, frame, frame + count);
    frame += count;
  }
  if (frame !== frames) throw new ReplayError(lines.length, `body has ${frame} frames, header says ${frames}`);
  return { pad, start: header.get('start') ?? '', inputs };
}

export function formatReplay(replay: Replay): string {
  const lines = [`format: ${FORMAT}`, `pad: ${replay.pad}`, `start: ${replay.start}`, `frames: ${replay.inputs.length}`, '---'];
  let index = 0;
  while (index < replay.inputs.length) {
    const mask = replay.inputs[index] ?? 0;
    let end = index + 1;
    while (end < replay.inputs.length && replay.inputs[end] === mask) end += 1;
    lines.push(`${end - index} ${maskToLetters(mask)}`);
    index = end;
  }
  return `${lines.join('\n')}\n`;
}
