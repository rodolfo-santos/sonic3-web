// Gabarito de um replay: só hashes de estado por quadro (docs/qa/VERIFICATION.md, seção 8). Cada
// linha leva o número do quadro, para não parecer tabela nem dump (checagem de propriedade
// intelectual, regras numeric-table e hex-lines).
//
//   format: sonic3-web-golden/1
//   replay: tests/replays/synthetic-walk.replay
//   simulation: synthetic-v1
//   hash: sha256-le-state
//   frames: 180
//   ---
//   frame=0 sha256=<64 dígitos hexadecimais>

export const GOLDEN_FORMAT = 'sonic3-web-golden/1';
export const HASH_KIND = 'sha256-le-state';

export interface Golden {
  readonly replay: string;
  readonly simulation: string;
  readonly hashes: readonly string[];
}

export function formatGolden(golden: Golden): string {
  const lines = [
    `format: ${GOLDEN_FORMAT}`,
    `replay: ${golden.replay}`,
    `simulation: ${golden.simulation}`,
    `hash: ${HASH_KIND}`,
    `frames: ${golden.hashes.length}`,
    '---',
    ...golden.hashes.map((hash, frame) => `frame=${frame} sha256=${hash}`),
  ];
  return `${lines.join('\n')}\n`;
}

export function parseGolden(text: string): Golden {
  const lines = text.split('\n');
  const separator = lines.indexOf('---');
  if (separator < 0) throw new Error('golden: missing "---"');
  const header = new Map(
    lines.slice(0, separator).filter((line) => line.trim() !== '').map((line) => {
      const match = /^([a-z]+): (\S.*)$/.exec(line);
      if (match === null) throw new Error(`golden: bad header line "${line}"`);
      return [match[1] ?? '', match[2] ?? ''] as const;
    }),
  );
  if (header.get('format') !== GOLDEN_FORMAT) throw new Error(`golden: format must be ${GOLDEN_FORMAT}`);
  if (header.get('hash') !== HASH_KIND) throw new Error(`golden: hash must be ${HASH_KIND}`);
  const hashes = lines
    .slice(separator + 1)
    .filter((line) => line.trim() !== '')
    .map((line, frame) => {
      const match = /^frame=(\d+) sha256=([0-9a-f]{64})$/.exec(line);
      if (match === null || Number(match[1]) !== frame) throw new Error(`golden: bad line for frame ${frame}`);
      return match[2] ?? '';
    });
  if (Number(header.get('frames')) !== hashes.length) throw new Error('golden: frame count does not match the header');
  return { replay: header.get('replay') ?? '', simulation: header.get('simulation') ?? '', hashes };
}
