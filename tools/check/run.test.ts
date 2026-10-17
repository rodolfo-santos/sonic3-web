import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findTestFiles, selectSteps, steps } from './run.ts';

test('the single command has every step required by ADR-0021 and ADR-0019', () => {
  assert.deepEqual(
    steps('.').map((step) => step.name),
    ['types-node', 'types-product', 'types-browser', 'build-browser', 'lint', 'dependencies', 'ip-check', 'ram-map', 'ci-policy', 'native-binaries', 'licenses', 'tests'],
  );
});

test('--only selects known steps and rejects unknown ones', () => {
  const all = steps('.');
  assert.deepEqual(selectSteps(all, 'lint,tests').map((step) => step.name), ['lint', 'tests']);
  assert.equal(selectSteps(all, undefined).length, all.length);
  assert.throws(() => selectSteps(all, 'lint,bogus'), /unknown step/);
  assert.throws(() => selectSteps(all, ''), /unknown step/);
});

test('test discovery finds *.test.ts in the five areas and skips node_modules and dist', () => {
  const root = mkdtempSync(join(tmpdir(), 'check-'));
  try {
    for (const path of ['src/core/a.test.ts', 'web/b.test.ts', 'tests/c.test.ts', 'src/core/a.ts', 'src/node_modules/x.test.ts', 'dist/d.test.ts', 'docs/e.test.ts']) {
      mkdirSync(join(root, path, '..'), { recursive: true });
      writeFileSync(join(root, path), '');
    }
    assert.deepEqual(
      findTestFiles(root).map((file) => file.slice(root.length + 1)),
      ['src/core/a.test.ts', 'tests/c.test.ts', 'web/b.test.ts'],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
