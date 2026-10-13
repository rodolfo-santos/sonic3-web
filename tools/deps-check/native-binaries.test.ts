import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DEFAULT_ALLOWLIST, findNativeBinaries, loadAllowlist, parseArgs, unapproved } from './native-binaries.ts';
import type { AllowedBinary } from './native-binaries.ts';

function withTree(build: (root: string) => void, check: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'native-'));
  try {
    build(root);
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('plain JavaScript dependencies pass', () => {
  withTree(
    (root) => {
      mkdirSync(join(root, '.pnpm', 'a@1.0.0', 'node_modules', 'a'), { recursive: true });
      writeFileSync(join(root, '.pnpm', 'a@1.0.0', 'node_modules', 'a', 'index.js'), 'export {};\n');
    },
    (root) => assert.deepEqual(findNativeBinaries(root), []),
  );
});

test('flags addons by extension and executables by magic bytes', () => {
  withTree(
    (root) => {
      const pkg = join(root, '.pnpm', 'b@1.0.0', 'node_modules', 'b');
      mkdirSync(pkg, { recursive: true });
      writeFileSync(join(pkg, 'binding.node'), 'not really an addon');
      writeFileSync(join(pkg, 'tool'), Uint8Array.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]));
      writeFileSync(join(pkg, 'lib.dat'), Uint8Array.from([0xcf, 0xfa, 0xed, 0xfe, 0x07, 0x00]));
      writeFileSync(join(pkg, 'mod.bin'), Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00]));
    },
    (root) =>
      assert.deepEqual(
        findNativeBinaries(root).map((finding) => finding.kind),
        ['node-addon', 'mach-o', 'webassembly', 'elf'],
      ),
  );
});

test('does not follow symbolic links', () => {
  withTree(
    (root) => {
      const real = join(root, '.pnpm', 'c@1.0.0', 'node_modules', 'c');
      mkdirSync(real, { recursive: true });
      writeFileSync(join(real, 'binding.node'), 'x');
      symlinkSync(real, join(root, 'c'));
    },
    (root) => assert.equal(findNativeBinaries(root).length, 1),
  );
});

const WASM = Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

function entry(path: string, bytes: Uint8Array): AllowedBinary {
  return {
    path,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    kind: 'webassembly',
    reason: 'test',
    approvedBy: 'test',
    date: '2026-10-12',
  };
}

test('allowlist accepts a binary only with the same path, kind and sha256', () => {
  withTree(
    (root) => writeFileSync(join(root, 'codec.wasm'), WASM),
    (root) => {
      const found = findNativeBinaries(root);
      assert.deepEqual(unapproved(root, found, [entry('codec.wasm', WASM)]), []);
      const tampered = Uint8Array.from([...WASM, 0xff]);
      assert.equal(unapproved(root, found, [entry('codec.wasm', tampered)]).length, 1);
      assert.equal(unapproved(root, found, [entry('other.wasm', WASM)]).length, 1);
    },
  );
});

test('native code in the allowlist must be approved by Rodolfo', () => {
  withTree(
    (root) => {
      const native = { ...entry('binding.node', WASM), kind: 'node-addon', approvedBy: 'someone else' };
      writeFileSync(join(root, 'list.json'), JSON.stringify({ version: 1, entries: [native] }));
    },
    (root) => assert.throws(() => loadAllowlist(join(root, 'list.json')), /approved by Rodolfo/),
  );
});

test('command line keeps the directory argument with or without --allowlist', () => {
  assert.deepEqual(parseArgs([]), { root: 'node_modules', allowlist: DEFAULT_ALLOWLIST });
  assert.deepEqual(parseArgs(['/tmp/n']), { root: '/tmp/n', allowlist: DEFAULT_ALLOWLIST });
  assert.deepEqual(parseArgs(['/tmp/n', '--allowlist', 'a.json']), { root: '/tmp/n', allowlist: 'a.json' });
  assert.deepEqual(parseArgs(['--allowlist', 'a.json', '/tmp/n']), { root: '/tmp/n', allowlist: 'a.json' });
  assert.throws(() => parseArgs(['--allowlist']), /needs a file/);
  assert.throws(() => parseArgs(['a', 'b']), /unexpected argument/);
});
