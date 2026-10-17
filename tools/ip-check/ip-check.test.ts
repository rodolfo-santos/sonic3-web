// Testes da checagem de propriedade intelectual com arquivos sintéticos gerados aqui, em pasta
// temporária. Nada vem da ROM nem da disassembly: o "cabeçalho" é só a assinatura do formato
// (docs/research/hardware.md:375) sobre bytes zerados; o assembly são instruções genéricas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFile, DEFAULT_LIMITS } from './rules.ts';
import type { RuleId } from './rules.ts';
import { scan } from './scan.ts';
import type { AllowlistEntry } from './scan.ts';

const CLI = join(dirname(fileURLToPath(import.meta.url)), 'cli.ts');
const encoder = new TextEncoder();

type Content = string | Uint8Array;

function bytesOf(content: Content): Uint8Array {
  return typeof content === 'string' ? encoder.encode(content) : content;
}

function rulesFor(path: string, content: Content): RuleId[] {
  return checkFile({ path, bytes: bytesOf(content) }).map((finding) => finding.rule);
}

function withTree(files: Record<string, Content>, check: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'ip-check-'));
  try {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), bytesOf(content));
    }
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// --- geradores sintéticos ------------------------------------------------------------------

function syntheticRom(systemName: string, prefix = 0, size = 0x400): Uint8Array {
  const bytes = new Uint8Array(prefix + size);
  bytes.set(encoder.encode(systemName), prefix + 0x100);
  return bytes;
}

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const WAV = Uint8Array.from([...encoder.encode('RIFF'), 0x24, 0x00, 0x00, 0x00, ...encoder.encode('WAVEfmt '), 0x10, 0x00]);
const ZIP = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00]);

function hexList(count: number): string {
  return Array.from({ length: count }, (_, index) => `0x${(index & 0xff).toString(16).padStart(2, '0')}`).join(', ');
}

function numericTableSource(count: number): string {
  return `export const table = Uint8Array.from([${hexList(count)}]);\n`;
}

function dataDirectiveSource(lines: number, perLine: number): string {
  return Array.from({ length: lines }, () => `\tdc.b ${hexList(perLine).replaceAll('0x', '$')}`).join('\n');
}

function hexDump(lines: number): string {
  return Array.from({ length: lines }, (_, line) => {
    const groups = Array.from({ length: 8 }, (_, group) => ((line * 8 + group) * 0x0101).toString(16).padStart(4, '0'));
    return `${(line * 16).toString(16).padStart(8, '0')}: ${groups.join(' ')}  ................`;
  }).join('\n');
}

function base64Of(length: number, step: number): string {
  return Buffer.from(Uint8Array.from({ length }, (_, index) => (index * step) & 0xff)).toString('base64');
}

const ASM_LINES = [
  'start:',
  '\tmove.w\td0,d1',
  '\tlea\t(a0),a1',
  '\taddq.w\t#1,d2',
  '\tmove.l\t#MarkerXyz,d3',
  '\trts',
];

const CLEAN_TS = [
  'export function step(position: number, speed: number): number {',
  '  const limits = [1, 2, 3];',
  '  return Math.imul(position, 3) + speed + (limits[0] ?? 0);',
  '}',
  '',
].join('\n');

const CLEAN_MD = [
  '# Notas',
  '',
  'O cabeçalho começa em $100 com SEGA MEGA DRIVE ou SEGA GENESIS (texto, não binário).',
  'move to the next frame (later)',
  'add more tests (see below)',
  'Or use d0 in prose, not code.',
  '',
].join('\n');

// --- código comum passa ---------------------------------------------------------------------

test('ordinary code and prose pass', () => {
  assert.deepEqual(rulesFor('src/core/step.ts', CLEAN_TS), []);
  assert.deepEqual(rulesFor('docs/notes.md', CLEAN_MD), []);
  assert.deepEqual(rulesFor('package.json', '{ "name": "x", "version": "1.2.3" }\n'), []);
});

// --- cabeçalho de ROM -------------------------------------------------------------------------

test('blocks a binary with the Mega Drive system field at $100, whatever the extension', () => {
  assert.deepEqual(rulesFor('data/blob.dat', syntheticRom('SEGA MEGA DRIVE ')), ['rom-header']);
  assert.deepEqual(rulesFor('data/blob.txt', syntheticRom('SEGA GENESIS    ')), ['rom-header']);
  assert.deepEqual(rulesFor('data/blob.dat', syntheticRom(' SEGA SSF       ')), ['rom-header']);
});

test('blocks a ROM image behind a 512-byte prefix', () => {
  assert.deepEqual(rulesFor('data/blob.dat', syntheticRom('SEGA MEGA DRIVE ', 512)), ['rom-header']);
});

test('a binary without the signature is not a ROM header', () => {
  assert.deepEqual(rulesFor('data/blob.dat', new Uint8Array(0x400)), []);
});

// --- imagem, áudio e compactados ---------------------------------------------------------------

test('blocks images and audio in test folders by magic bytes or extension', () => {
  assert.deepEqual(rulesFor('tests/golden/frame.png', PNG), ['media-file']);
  assert.deepEqual(rulesFor('tests/golden/frame.dat', PNG), ['media-file']);
  assert.deepEqual(rulesFor('tests/replays/sound.dat', WAV), ['media-file']);
  assert.deepEqual(rulesFor('tests/golden/sprite.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>\n'), ['media-file']);
});

test('blocks compressed archives, which would hide their content', () => {
  assert.deepEqual(rulesFor('tests/replays/movie.dat', ZIP), ['archive-file']);
  assert.deepEqual(rulesFor('tests/replays/movie.bk2', 'text'), ['archive-file']);
});

test('blocks game data extensions even with text content', () => {
  assert.deepEqual(rulesFor('content/art.nem', 'x'), ['game-data-file']);
  assert.deepEqual(rulesFor('tests/vectors/level.bin', 'x'), ['game-data-file']);
});

// --- binário grande ---------------------------------------------------------------------------

test('blocks binaries above the size limit and lets small ones through', () => {
  assert.deepEqual(rulesFor('web/blob.dat', new Uint8Array(DEFAULT_LIMITS.largeBinaryBytes + 1)), ['large-binary']);
  assert.deepEqual(rulesFor('web/blob.dat', new Uint8Array(1024)), []);
});

// --- tabela numérica, dump e blob ----------------------------------------------------------------

test('blocks a long run of numeric literals and passes one just below the limit', () => {
  assert.deepEqual(rulesFor('src/core/table.ts', numericTableSource(DEFAULT_LIMITS.numericRun)), ['numeric-table']);
  assert.deepEqual(rulesFor('src/core/table.ts', numericTableSource(DEFAULT_LIMITS.numericRun - 1)), []);
});

test('data directives do not break a numeric run', () => {
  assert.deepEqual(rulesFor('docs/specs/table.md', dataDirectiveSource(8, 8)), ['numeric-table', 'asm-68k']);
});

test('quoted numbers in JSON count as numeric literals', () => {
  const values = Array.from({ length: DEFAULT_LIMITS.numericRun }, (_, index) => `"${index}"`).join(',');
  assert.deepEqual(rulesFor('content/data.json', `[${values}]`), ['numeric-table']);
});

test('blocks hex dumps', () => {
  assert.deepEqual(rulesFor('docs/dump.txt', hexDump(DEFAULT_LIMITS.hexDumpLines)), ['hex-dump']);
  assert.deepEqual(rulesFor('docs/dump.txt', hexDump(DEFAULT_LIMITS.hexDumpLines - 1)), []);
});

function hexLines(count: number, wrap: (hex: string, index: number) => string = (hex) => hex): string {
  return Array.from({ length: count }, (_, index) => wrap(createHash('sha256').update(String(index)).digest('hex').slice(0, 32), index)).join('\n');
}

test('blocks many lines made only of unprefixed hex digits', () => {
  assert.deepEqual(rulesFor('content/tiles.txt', hexLines(DEFAULT_LIMITS.hexLines)), ['hex-lines']);
  assert.deepEqual(rulesFor('content/tiles.txt', hexLines(DEFAULT_LIMITS.hexLines - 1)), []);
  assert.deepEqual(rulesFor('content/tiles.ts', hexLines(DEFAULT_LIMITS.hexLines, (hex) => `  '${hex}',`)), ['hex-lines']);
});

test('hash lists with a frame number on each line do not count as hex lines', () => {
  assert.deepEqual(rulesFor('tests/golden/run.txt', hexLines(64, (hex, index) => `frame=${index} ${hex}`)), []);
});

test('blocks long encoded blobs but not lockfile-sized hashes', () => {
  assert.deepEqual(rulesFor('content/data.json', `{"data": "${base64Of(240, 7)}"}`), ['encoded-blob']);
  assert.deepEqual(rulesFor('pnpm-lock.yaml', `integrity: sha512-${base64Of(64, 3)}\n`), []);
});

// --- assembly 68000 ---------------------------------------------------------------------------

test('blocks text that looks like 68000 assembly', () => {
  assert.deepEqual(rulesFor('docs/specs/routine.md', ASM_LINES.join('\n')), ['asm-68k']);
});

test('three instruction lines stay below the limit', () => {
  assert.deepEqual(rulesFor('docs/specs/routine.md', ASM_LINES.slice(0, 4).join('\n')), []);
});

test('assembly source extensions are always blocked', () => {
  assert.deepEqual(rulesFor('notes/anything.asm', 'hello\n'), ['asm-68k']);
});

// --- varredura e allowlist -------------------------------------------------------------------

test('tree scan skips .git, node_modules, .scratch, .maestri and dist', () => {
  const rom = syntheticRom('SEGA MEGA DRIVE ');
  withTree(
    {
      'node_modules/pkg/rom.dat': rom,
      '.scratch/untrusted/rom.dat': rom,
      '.git/objects/rom.dat': rom,
      '.maestri/rom.dat': rom,
      'dist/rom.dat': rom,
      'src/core/step.ts': CLEAN_TS,
    },
    (root) => {
      const result = scan({ root });
      assert.equal(result.scanned, 1);
      assert.deepEqual(result.findings, []);
    },
  );
});

test('tree scan reports rule, path and line for each finding', () => {
  withTree({ 'docs/specs/routine.md': ['# Rotina', '', ...ASM_LINES].join('\n'), 'src/core/step.ts': CLEAN_TS }, (root) => {
    const result = scan({ root });
    assert.deepEqual(
      result.findings.map((finding) => [finding.rule, finding.path, finding.line]),
      [['asm-68k', 'docs/specs/routine.md', 4]],
    );
  });
});

test('allowlist suppresses a finding only while path, sha256 and rule match', () => {
  const table = numericTableSource(DEFAULT_LIMITS.numericRun);
  const entry: AllowlistEntry = {
    path: 'tests/vectors/table.ts',
    sha256: createHash('sha256').update(table).digest('hex'),
    rules: ['numeric-table'],
    reason: 'synthetic vector written by the team',
    approvedBy: 'test',
    date: '2026-10-12',
  };
  withTree({ 'tests/vectors/table.ts': table }, (root) => {
    const result = scan({ root, allowlist: [entry] });
    assert.deepEqual(result.findings, []);
    assert.equal(result.allowed.length, 1);
    assert.deepEqual(result.unusedAllowlist, []);
  });
  withTree({ 'tests/vectors/table.ts': `${table}// edited\n` }, (root) => {
    const result = scan({ root, allowlist: [entry] });
    assert.deepEqual(result.findings.map((finding) => finding.rule), ['numeric-table']);
    assert.deepEqual(result.unusedAllowlist, ['tests/vectors/table.ts']);
  });
  withTree({ 'tests/vectors/table.ts': table }, (root) => {
    const result = scan({ root, allowlist: [{ ...entry, rules: ['hex-dump'] }] });
    assert.deepEqual(result.findings.map((finding) => finding.rule), ['numeric-table']);
  });
});

test('explicit file list scans only those files and rejects missing ones', () => {
  withTree({ 'a.ts': CLEAN_TS, 'b.dat': syntheticRom('SEGA MEGA DRIVE ') }, (root) => {
    assert.deepEqual(scan({ root, files: ['a.ts'] }).findings, []);
    assert.throws(() => scan({ root, files: ['missing.ts'] }), /not a regular file/);
  });
});

// --- linha de comando --------------------------------------------------------------------------

function runCli(args: readonly string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test('CLI exits 0 on a clean tree', () => {
  withTree({ 'src/core/step.ts': CLEAN_TS, 'docs/notes.md': CLEAN_MD }, (root) => {
    const result = runCli(['--root', root]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /2 file\(s\) scanned, 0 blocked/);
  });
});

test('CLI exits 1 on findings and never prints file content', () => {
  withTree({ 'tests/golden/rom.dat': syntheticRom('SEGA MEGA DRIVE '), 'docs/specs/routine.md': ASM_LINES.join('\n') }, (root) => {
    const result = runCli(['--root', root]);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /^BLOCK rom-header tests\/golden\/rom\.dat /m);
    assert.match(result.stdout, /^BLOCK asm-68k docs\/specs\/routine\.md:2 /m);
    assert.doesNotMatch(result.stdout, /MarkerXyz|SEGA MEGA DRIVE|move\.w/);
  });
});

test('CLI exits 2 on usage errors', () => {
  withTree({ 'a.ts': CLEAN_TS }, (root) => {
    assert.equal(runCli(['--root', root, 'missing.ts']).status, 2);
    assert.equal(runCli(['--bogus']).status, 2);
  });
});
