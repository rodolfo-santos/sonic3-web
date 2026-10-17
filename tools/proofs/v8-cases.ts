// Provas do V8 (comando único e regras da ADR-0019). Cada caso copia o repositório para /tmp,
// injeta arquivos sintéticos e roda uma etapa do comando único na cópia; confere o código de saída
// e o motivo. Nada no repositório é alterado. Roda no container (serviço check, sem rede):
//   docker compose run --rm check node tools/proofs/v8-cases.ts
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { cwd, exit } from 'node:process';

interface Case {
  readonly name: string;
  readonly expect: 'pass' | 'fail';
  readonly files: Readonly<Record<string, string>>;
  // Etapas do comando único (--only); sem isso, roda o comando inteiro.
  readonly only?: string;
  // Comando próprio, no lugar do comando único.
  readonly command?: readonly string[];
  // Texto que a saída precisa conter (o motivo certo da falha, ou a prova do sucesso).
  readonly reason?: RegExp;
}

const SKIP = new Set(['node_modules', '.git', 'dist', '.scratch', '.maestri']);
const fn = (body: string): string => `export function f(a: number, b: number): number {\n  return ${body};\n}\n`;

const CASES: readonly Case[] = [
  { name: 'baseline: the whole single command passes on a clean copy', expect: 'pass', files: {}, reason: /check: all steps passed/ },

  // --- tipos (regra 6) ---
  { name: 'types-node: type error in tools/', expect: 'fail', only: 'types-node', files: { 'tools/x.ts': "export const n: number = 'text';\n" }, reason: /TS2322/ },
  { name: 'types-browser: enum in src/ (erasableSyntaxOnly)', expect: 'fail', only: 'types-browser', files: { 'src/core/mode.ts': 'enum Mode { Title }\nexport const mode = Mode.Title;\n' }, reason: /TS1294/ },
  {
    name: 'types-browser: type imported without "import type" (verbatimModuleSyntax)',
    expect: 'fail',
    only: 'types-browser',
    files: { 'src/core/point.ts': 'export interface Point { readonly x: number }\n', 'src/core/use.ts': "import { Point } from './point.ts';\nexport const p: Point = { x: 1 };\n" },
    reason: /TS1484/,
  },
  { name: 'types-browser: implicit any (strict)', expect: 'fail', only: 'types-browser', files: { 'src/render/x.ts': 'export function id(a) { return a; }\n' }, reason: /TS7006/ },
  { name: 'types-browser: unchecked index access', expect: 'fail', only: 'types-browser', files: { 'src/render/x.ts': 'const xs: number[] = [];\nexport const y: number = xs[0];\n' }, reason: /TS2322/ },

  // --- API do navegador só em web/ (regra 3) e nada do Node no produto (regra 2) ---
  { name: 'lint: window in src/render/', expect: 'fail', only: 'lint', files: { 'src/render/draw.ts': "export function draw(): void {\n  window.alert('x');\n}\n" }, reason: /ADR-0019, rule 3/ },
  { name: 'lint: setTimeout in content/', expect: 'fail', only: 'lint', files: { 'content/zone.ts': 'export function later(): void {\n  setTimeout(() => undefined, 1);\n}\n' }, reason: /ADR-0019, rule 3/ },
  { name: 'lint: fetch in src/original/', expect: 'fail', only: 'lint', files: { 'src/original/load.ts': "export function load(): Promise<unknown> {\n  return fetch('x');\n}\n" }, reason: /ADR-0019, rule 3/ },
  { name: 'lint: performance in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/clock.ts': 'export function now(): number {\n  return performance.now();\n}\n' }, reason: /ADR-0019, rule 3/ },
  { name: 'lint: process in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/env.ts': "export const mode = process.env['MODE'];\n" }, reason: /ADR-0019, rule 2/ },
  { name: 'lint: window in a unit test next to the code', expect: 'fail', only: 'lint', files: { 'src/core/a.test.ts': "import { test } from 'node:test';\ntest('x', () => {\n  window.alert('x');\n});\n" }, reason: /ADR-0019, rule 3/ },
  { name: 'lint: browser API in web/ is allowed', expect: 'pass', only: 'lint', files: { 'web/main.ts': 'export function boot(): void {\n  window.requestAnimationFrame(() => undefined);\n  setTimeout(() => undefined, performance.now());\n}\n' } },

  // --- ponto fixo e determinismo no núcleo (regra 4) ---
  { name: 'lint: * in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('a * b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: / in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('a / b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: % in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('a % b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: ** in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('a ** b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: *= in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': 'export function f(a: number, b: number): number {\n  let c = a;\n  c *= b;\n  return c;\n}\n' }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: fractional literal in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('a + b + 0.5') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: exponent literal in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('a + b + 1e3') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: Math.floor in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('Math.floor(a) + b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: Math.random in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('Math.random() + a + b') }, reason: /ADR-0019, rule 4/ },
  { name: "lint: Math['round'] in src/core/", expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn("Math['round'](a) + b") }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: destructured Math in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': 'const { ceil } = Math;\nexport const f = (a: number): number => ceil(a);\n' }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: Date.now in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('Date.now() + a + b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: new Date in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/physics.ts': fn('new Date().getTime() + a + b') }, reason: /ADR-0019, rule 4/ },
  { name: 'lint: * and / are allowed in src/core/fixed/', expect: 'pass', only: 'lint', files: { 'src/core/fixed/fixed.ts': fn('Math.trunc(a / b) + Math.imul(a, b) * 1') } },
  { name: 'lint: * is allowed outside src/core/ (src/render/)', expect: 'pass', only: 'lint', files: { 'src/render/scale.ts': fn('a * b') } },
  { name: 'lint: integer and hex literals and Math.imul are allowed in src/core/', expect: 'pass', only: 'lint', files: { 'src/core/physics.ts': fn('Math.imul(a, 0x100) + b + 256') } },

  // --- import relativo com .ts (regra 6) ---
  { name: 'lint: relative import with .js', expect: 'fail', only: 'lint', files: { 'src/core/a.ts': 'export const a = 1;\n', 'src/core/b.ts': "import { a } from './a.js';\nexport const b = a;\n" }, reason: /ADR-0019, rule 6/ },
  { name: 'lint: relative import without extension', expect: 'fail', only: 'lint', files: { 'src/core/a.ts': 'export const a = 1;\n', 'src/core/b.ts': "import { a } from './a';\nexport const b = a;\n" }, reason: /ADR-0019, rule 6/ },

  // --- dependências (regras 1 e 2) ---
  { name: 'dependencies: src/core/ imports src/render/', expect: 'fail', only: 'dependencies', files: { 'src/render/r.ts': 'export const r = 1;\n', 'src/core/a.ts': "import { r } from '../render/r.ts';\nexport const a = r;\n" }, reason: /core-only-core/ },
  { name: 'dependencies: src/core/fixed/ imports the rest of src/core/', expect: 'fail', only: 'dependencies', files: { 'src/core/a.ts': 'export const a = 1;\n', 'src/core/fixed/f.ts': "import { a } from '../a.ts';\nexport const f = a;\n" }, reason: /fixed-imports-nothing/ },
  { name: 'dependencies: content/ imports src/core/ outside api/', expect: 'fail', only: 'dependencies', files: { 'src/core/state.ts': 'export const s = 1;\n', 'content/z.ts': "import { s } from '../src/core/state.ts';\nexport const z = s;\n" }, reason: /content-only-core-api/ },
  { name: 'dependencies: content/ imports src/core/api/ (allowed)', expect: 'pass', only: 'dependencies', files: { 'content/z.ts': "import type {} from '../src/core/api/index.ts';\nexport const z = 1;\n" } },
  { name: 'dependencies: src/render/ imports web/', expect: 'fail', only: 'dependencies', files: { 'web/main.ts': 'export const m = 1;\n', 'src/render/r.ts': "import { m } from '../../web/main.ts';\nexport const r = m;\n" }, reason: /product-not-to-web-tools-tests/ },
  { name: 'dependencies: src/original/ imports tools/', expect: 'fail', only: 'dependencies', files: { 'src/original/o.ts': "import { isBinary } from '../../tools/ip-check/rules.ts';\nexport const o = isBinary;\n" }, reason: /product-not-to-web-tools-tests/ },
  { name: 'dependencies: src/render/ imports src/original/', expect: 'fail', only: 'dependencies', files: { 'src/original/o.ts': 'export const o = 1;\n', 'src/render/r.ts': "import { o } from '../original/o.ts';\nexport const r = o;\n" }, reason: /leaf-areas-only-core/ },
  { name: 'dependencies: src/core/ imports node:fs', expect: 'fail', only: 'dependencies', files: { 'src/core/io.ts': "import { readFileSync } from 'node:fs';\nexport const io = readFileSync;\n" }, reason: /product-only-relative-imports/ },
  { name: 'dependencies: web/ imports an npm package', expect: 'fail', only: 'dependencies', files: { 'web/main.ts': "import ts from 'typescript';\nexport const v = ts.version;\n" }, reason: /product-only-relative-imports/ },
  { name: 'dependencies: web/server/ imports node:http (allowed)', expect: 'pass', only: 'dependencies', files: { 'web/server/server.ts': "import { createServer } from 'node:http';\nexport const server = createServer;\n" } },
  { name: 'dependencies: unit test in src/core/ imports node:test (allowed)', expect: 'pass', only: 'dependencies', files: { 'src/core/a.test.ts': "import { test } from 'node:test';\ntest('x', () => undefined);\n" } },
  { name: 'dependencies: tools/ imports web/', expect: 'fail', only: 'dependencies', files: { 'web/main.ts': 'export const m = 1;\n', 'tools/t.ts': "import { m } from '../web/main.ts';\nexport const t = m;\n" }, reason: /tools-not-to-web-tests/ },
  { name: 'dependencies: import of a missing file', expect: 'fail', only: 'dependencies', files: { 'src/core/a.ts': "import { x } from './missing.ts';\nexport const a = x;\n" }, reason: /not-to-unresolvable/ },

  // --- propriedade intelectual e testes ---
  { name: 'ip-check: numeric table in src/core/', expect: 'fail', only: 'ip-check', files: { 'src/core/table.ts': `export const t = [${Array.from({ length: 64 }, (_, i) => i).join(', ')}];\n` }, reason: /BLOCK numeric-table/ },
  { name: 'ip-check: lines made only of hex digits (new rule, A7)', expect: 'fail', only: 'ip-check', files: { 'content/tiles.txt': Array.from({ length: 16 }, (_, i) => i.toString(16).padStart(2, '0').repeat(16)).join('\n') }, reason: /BLOCK hex-lines/ },
  { name: 'tests: failing unit test in src/core/', expect: 'fail', only: 'tests', files: { 'src/core/a.test.ts': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('one is two', () => assert.equal(1, 2));\n" }, reason: /✖ one is two/ },
  { name: 'tests: unit test in web/ is discovered and runs', expect: 'pass', only: 'tests', files: { 'web/ok.test.ts': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('web test discovered', () => assert.equal(1, 1));\n" }, reason: /✔ web test discovered/ },

  // --- ADR-0019 versão 2 ---
  // A1: regra 4 também em content/.
  { name: 'A1 lint: * in content/', expect: 'fail', only: 'lint', files: { 'content/mechanic.ts': fn('a * b') }, reason: /ADR-0019, rule 4/ },
  { name: 'A1 lint: Math.random in content/', expect: 'fail', only: 'lint', files: { 'content/mechanic.ts': fn('Math.random() + a + b') }, reason: /ADR-0019, rule 4/ },
  // A3: lista explícita e projeto do tsc sem tipos do navegador.
  { name: 'A3 lint: crypto in src/core/', expect: 'fail', only: 'lint', files: { 'src/core/seed.ts': 'export const seed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;\n' }, reason: /ADR-0019, rule 3/ },
  { name: 'A3 lint: console in src/render/', expect: 'fail', only: 'lint', files: { 'src/render/log.ts': "export function log(): void {\n  console.log('x');\n}\n" }, reason: /ADR-0019, rule 3/ },
  { name: 'A3 lint: ImageData in src/render/', expect: 'fail', only: 'lint', files: { 'src/render/frame.ts': 'export const frame = (): unknown => new ImageData(1, 1);\n' }, reason: /ADR-0019, rule 3/ },
  { name: 'A3 lint: console in a unit test next to the code is allowed', expect: 'pass', only: 'lint', files: { 'src/core/a.test.ts': "import { test } from 'node:test';\ntest('x', () => {\n  console.log('x');\n});\n" } },
  { name: 'A3 types-product: document in src/core/ has no type (no DOM lib)', expect: 'fail', only: 'types-product', files: { 'src/core/dom.ts': 'export const title = (): string => document.title;\n' }, reason: /TS2(304|584)/ },
  { name: 'A3 types-product: web/ keeps the DOM types', expect: 'pass', only: 'types-product,types-browser', files: { 'web/dom.ts': 'export const title = (): string => document.title;\n' } },
  // A4: testes importam node:*, specs importam @playwright/test, nada além disso.
  { name: 'A4 dependencies: unit test imports node:fs (allowed)', expect: 'pass', only: 'dependencies', files: { 'src/core/a.test.ts': "import { readFileSync } from 'node:fs';\nimport { test } from 'node:test';\ntest('x', () => void readFileSync);\n" } },
  { name: 'A4 dependencies: unit test imports an npm package', expect: 'fail', only: 'dependencies', files: { 'src/core/a.test.ts': "import ts from 'typescript';\nimport { test } from 'node:test';\ntest('x', () => void ts);\n" }, reason: /unit-tests-only-node-builtins/ },
  { name: 'A4 dependencies: spec next to the code imports @playwright/test (allowed)', expect: 'pass', only: 'dependencies', files: { 'web/page.spec.ts': "import { test } from '@playwright/test';\ntest('x', () => undefined);\n" } },
  { name: 'A4 dependencies: spec imports node:fs', expect: 'fail', only: 'dependencies', files: { 'web/page.spec.ts': "import { readFileSync } from 'node:fs';\nimport { test } from '@playwright/test';\ntest('x', () => void readFileSync);\n" }, reason: /specs-only-playwright/ },
  // A5: *.spec.ts não roda no node --test.
  { name: 'A5 tests: a *.spec.ts file is not run by node --test', expect: 'pass', only: 'tests', files: { 'web/broken.spec.ts': "import { test } from 'node:test';\ntest('must not run here', () => {\n  throw new Error('ran under node --test');\n});\n" } },
  // Teste pulado ou exclusivo.
  { name: 'lint: test.only in a unit test', expect: 'fail', only: 'lint', files: { 'src/core/a.test.ts': "import { test } from 'node:test';\ntest.only('x', () => undefined);\n" }, reason: /Skipped or exclusive tests/ },
  { name: 'lint: test.skip in a browser spec', expect: 'fail', only: 'lint', files: { 'tests/browser/x.spec.ts': "import { test } from '@playwright/test';\ntest.skip('x', () => undefined);\n" }, reason: /Skipped or exclusive tests/ },

  // --- o comando inteiro propaga a falha de qualquer etapa ---
  { name: 'whole command: one injected error fails the command and names the step', expect: 'fail', files: { 'src/core/physics.ts': fn('a * b') }, reason: /FAIL lint[\s\S]*check: 1 step\(s\) failed/ },
  { name: 'whole command: errors in two steps are both reported', expect: 'fail', files: { 'tools/x.ts': "export const n: number = 'text';\n", 'content/tiles.txt': Array.from({ length: 16 }, () => 'ab'.repeat(16)).join('\n') }, reason: /FAIL types-node[\s\S]*FAIL ip-check[\s\S]*check: 2 step\(s\) failed/ },

  // --- build para o navegador (regra 6) ---
  {
    name: 'build: tsc writes dist/ and rewrites .ts imports to .js',
    expect: 'pass',
    files: { 'src/core/a.ts': 'export const a = 1;\n', 'src/core/b.ts': "import { a } from './a.ts';\nexport const b = a;\n" },
    command: ['sh', '-c', 'node_modules/.bin/tsc -p tsconfig.browser.json --noEmit false && grep "from" dist/src/core/b.js && test ! -e dist/tools && echo "dist has no tools/"'],
    reason: /from "\.\/a\.js"[\s\S]*dist has no tools/,
  },
];

function copyRepository(source: string): string {
  const target = mkdtempSync(join(tmpdir(), 'v8-'));
  cpSync(source, target, {
    recursive: true,
    filter: (path) => !relative(source, path).split('/').some((part) => SKIP.has(part)),
  });
  symlinkSync(join(source, 'node_modules'), join(target, 'node_modules'));
  return target;
}

function tail(text: string, lines: number): string {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.startsWith('=== check'))
    .slice(-lines)
    .map((line) => `    ${line}`)
    .join('\n');
}

function main(): number {
  const source = cwd();
  let failures = 0;
  for (const proof of CASES) {
    const copy = copyRepository(source);
    try {
      for (const [path, content] of Object.entries(proof.files)) {
        mkdirSync(dirname(join(copy, path)), { recursive: true });
        writeFileSync(join(copy, path), content);
      }
      const command = proof.command ?? ['node', 'tools/check/run.ts', ...(proof.only === undefined ? [] : ['--only', proof.only])];
      const result = spawnSync(command[0] ?? '', command.slice(1), { cwd: copy, encoding: 'utf8' });
      const output = `${result.stdout}${result.stderr}`;
      const code = result.status ?? 1;
      const exitOk = proof.expect === 'pass' ? code === 0 : code !== 0;
      const reasonOk = proof.reason === undefined || proof.reason.test(output);
      console.log(`== ${proof.name}`);
      console.log(tail(output, proof.only === 'tests' ? 3 : 6));
      if (exitOk && reasonOk) {
        console.log(`PROOF OK (${proof.expect}, exit ${code}): ${proof.name}`);
      } else {
        failures += 1;
        console.log(`PROOF FAILED (expected ${proof.expect}${reasonOk ? '' : ` with ${String(proof.reason)}`}, exit ${code}): ${proof.name}`);
      }
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }
  console.log(failures === 0 ? `\nv8-cases: all ${CASES.length} proofs confirmed` : `\nv8-cases: ${failures} of ${CASES.length} proof(s) not confirmed`);
  return failures === 0 ? 0 : 1;
}

if (import.meta.main) {
  exit(main());
}
