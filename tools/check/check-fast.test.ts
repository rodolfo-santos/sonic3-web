import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const CHECK_SH = 'tools/check/check.sh';
const CHECK_FAST_SH = 'tools/check/check-fast.sh';
const ROM_SPEC = 'tests/browser/rom.spec.ts';

test('check-fast.sh is valid POSIX sh and excludes only the 60-second B5 privacy test while keeping check.sh full', () => {
  const syntax = spawnSync('sh', ['-n', CHECK_FAST_SH], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);

  const fastScript = readFileSync(CHECK_FAST_SH, 'utf8');
  const fullScript = readFileSync(CHECK_SH, 'utf8');
  const romSpec = readFileSync(ROM_SPEC, 'utf8');

  assert.match(fastScript, /docker compose run --rm check\b/);
  assert.match(fastScript, /docker compose run --rm browser-check\b/);
  assert.match(fastScript, /--grep-invert "\$PRIVACY_60S_GREP"/);

  const grepMatch = /^PRIVACY_60S_GREP='([^']+)'$/m.exec(fastScript);
  assert.ok(grepMatch !== null, 'check-fast.sh must pin PRIVACY_60S_GREP to a single literal title');
  const invertedTitle = grepMatch[1] ?? '';
  assert.ok(invertedTitle.includes('60 real seconds'), 'PRIVACY_60S_GREP must target the 60s window test');
  assert.ok(
    romSpec.includes(`test('${invertedTitle}'`),
    `tests/browser/rom.spec.ts must contain exact test title '${invertedTitle}'`,
  );

  // ADR-0021: the canonical gate check.sh must never filter or weaken browser tests.
  assert.doesNotMatch(fullScript, /--grep-invert|--grep\b/);
});
