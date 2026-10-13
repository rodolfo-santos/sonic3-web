import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEGIN_MARKER, END_MARKER, parsePnpmLicenses, renderInventory, replaceSection, unacceptedLicenses } from './licenses.ts';

// Saída sintética no formato de `pnpm licenses list --json` (agrupada por licença).
const PNPM_JSON = JSON.stringify({
  MIT: [
    { name: 'b-lib', versions: ['2.0.0', '1.0.0'] },
    { name: 'a-tool', versions: ['3.1.0'] },
  ],
  'GPL-3.0-only': [{ name: 'c-copyleft', versions: ['0.1.0'] }],
});

test('flattens versions, marks direct dependencies and sorts by name', () => {
  const packages = parsePnpmLicenses(PNPM_JSON, new Set(['a-tool']));
  assert.deepEqual(
    packages.map((pkg) => `${pkg.name}@${pkg.version}:${pkg.license}:${pkg.direct}`),
    ['a-tool@3.1.0:MIT:true', 'b-lib@1.0.0:MIT:false', 'b-lib@2.0.0:MIT:false', 'c-copyleft@0.1.0:GPL-3.0-only:false'],
  );
});

test('licenses outside the accepted list are reported', () => {
  const packages = parsePnpmLicenses(PNPM_JSON, new Set());
  assert.deepEqual(unacceptedLicenses(packages).map((pkg) => pkg.name), ['c-copyleft']);
});

test('only the generated section between the markers is replaced', () => {
  const packages = parsePnpmLicenses(PNPM_JSON, new Set(['a-tool']));
  const document = `# Title\n\nintro\n\n${BEGIN_MARKER}\nold\n${END_MARKER}\n\nfooter\n`;
  const updated = replaceSection(document, renderInventory(packages));
  assert.match(updated, /^# Title\n\nintro\n\n/);
  assert.match(updated, /\nfooter\n$/);
  assert.match(updated, /Total: 4 package\(s\), 1 direct\./);
  assert.match(updated, /\| `a-tool` \| 3\.1\.0 \| MIT \| yes \|/);
  assert.doesNotMatch(updated, /\nold\n/);
  assert.equal(replaceSection(updated, renderInventory(packages)), updated);
});

test('missing markers are an error', () => {
  assert.throws(() => replaceSection('# no markers\n', 'x'), /markers not found/);
});
