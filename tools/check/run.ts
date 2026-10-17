// Metade Node do comando único de checagem (V8; ADR-0021, decisão 1b; ADR-0024). Roda todas as
// etapas, mesmo quando uma falha, imprime um resumo e termina com erro se qualquer etapa falhou.
// O comando único inteiro é tools/check/check.sh, no host, que também roda os testes de navegador.
// Uso (no container): node tools/check/run.ts [--only etapa,etapa]
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit } from 'node:process';

export interface Step {
  readonly name: string;
  readonly command: readonly string[];
}

// Pastas de onde o node --test pega *.test.ts (ADR-0019, regra 7).
const TEST_ROOTS = ['src', 'content', 'web', 'tools', 'tests'];
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.git', '.scratch', '.maestri']);

export function findTestFiles(root: string, dirs: readonly string[] = TEST_ROOTS): string[] {
  const files: string[] = [];
  const pending = dirs.map((dir) => join(root, dir));
  while (pending.length > 0) {
    const dir = pending.pop();
    if (dir === undefined) break;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) pending.push(full);
      else if (entry.isFile() && entry.name.endsWith('.test.ts')) files.push(full);
    }
  }
  return files.sort();
}

const BIN = 'node_modules/.bin';

export function steps(root: string): Step[] {
  return [
    { name: 'types-node', command: [`${BIN}/tsc`, '-p', 'tsconfig.json'] },
    { name: 'types-product', command: [`${BIN}/tsc`, '-p', 'tsconfig.product.json'] },
    { name: 'types-browser', command: [`${BIN}/tsc`, '-p', 'tsconfig.browser.json', '--noEmit'] },
    { name: 'build-browser', command: [`${BIN}/tsc`, '-p', 'tsconfig.browser.json', '--noEmit', 'false'] },
    { name: 'lint', command: [`${BIN}/eslint`, '--max-warnings', '0', '.'] },
    {
      name: 'dependencies',
      command: [`${BIN}/depcruise`, '--config', '.dependency-cruiser.mjs', '--output-type', 'err', ...TEST_ROOTS],
    },
    { name: 'ip-check', command: ['node', 'tools/ip-check/cli.ts'] },
    { name: 'ram-map', command: ['node', 'tools/harness/ram-map.ts'] },
    { name: 'ci-policy', command: ['node', 'tools/ci/workflow-policy.ts'] },
    { name: 'native-binaries', command: ['node', 'tools/deps-check/native-binaries.ts'] },
    { name: 'licenses', command: ['node', 'tools/deps-check/licenses.ts', '--check'] },
    { name: 'tests', command: ['node', '--test', ...findTestFiles(root)] },
  ];
}

export function selectSteps(all: readonly Step[], only: string | undefined): Step[] {
  if (only === undefined) return [...all];
  const wanted = only.split(',').filter((name) => name !== '');
  const unknown = wanted.filter((name) => !all.some((step) => step.name === name));
  if (wanted.length === 0 || unknown.length > 0) {
    throw new Error(`unknown step(s): ${unknown.join(', ') || '(none given)'}; known: ${all.map((step) => step.name).join(', ')}`);
  }
  return all.filter((step) => wanted.includes(step.name));
}

function main(): number {
  const args = argv.slice(2);
  const onlyFlag = args.indexOf('--only');
  if ((onlyFlag >= 0 && args[onlyFlag + 1] === undefined) || args.length > (onlyFlag >= 0 ? 2 : 0)) {
    console.error('usage: run.ts [--only step,step]');
    return 2;
  }
  let selected: Step[];
  try {
    selected = selectSteps(steps('.'), onlyFlag >= 0 ? args[onlyFlag + 1] : undefined);
  } catch (error) {
    console.error(`check: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  const results: Array<{ readonly name: string; readonly code: number }> = [];
  for (const step of selected) {
    console.log(`\n=== check: ${step.name}`);
    const [command, ...rest] = step.command;
    const result = spawnSync(command ?? '', rest, { stdio: 'inherit' });
    const code = result.status ?? 1;
    if (result.error !== undefined) console.error(`check: ${step.name} could not start: ${result.error.message}`);
    results.push({ name: step.name, code });
  }
  console.log('\n=== check: summary');
  for (const { name, code } of results) {
    console.log(`${code === 0 ? 'PASS' : 'FAIL'} ${name}${code === 0 ? '' : ` (exit ${code})`}`);
  }
  const failed = results.filter((result) => result.code !== 0).length;
  console.log(failed === 0 ? 'check: all steps passed' : `check: ${failed} step(s) failed`);
  return failed === 0 ? 0 : 1;
}

if (import.meta.main) {
  exit(main());
}
