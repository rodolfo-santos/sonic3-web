// Regras de dependência da ADR-0019 (regras 1 e 2), checadas no comando único (V8).
// Dono: Engenheiro de Verificacao; quem implementa pede mudança, nunca edita (ADR-0021, decisão 2).
// Caminhos relativos à raiz do repositório.
const AREAS = '^(src|content|web|tools|tests)/';
const TEST_FILE = '\\.test\\.ts$';
const SPEC_FILE = '\\.spec\\.ts$';
const TEST_OR_SPEC = '\\.(test|spec)\\.ts$';
// Caminho resolvido do @playwright/test, direto ou dentro da pasta .pnpm.
const PLAYWRIGHT_TEST = 'node_modules/.*@playwright/test/';

export default {
  forbidden: [
    {
      name: 'product-not-to-web-tools-tests',
      comment: 'Nothing in src/ or content/ imports web/, tools/ or tests/ (ADR-0019, rule 1).',
      severity: 'error',
      from: { path: '^(src|content)/' },
      to: { path: '^(web|tools|tests)/' },
    },
    {
      name: 'core-only-core',
      comment: 'src/core/ imports no other area (ADR-0019, rule 1).',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: AREAS, pathNot: '^src/core/' },
    },
    {
      name: 'fixed-imports-nothing',
      comment: 'src/core/fixed/ imports nothing outside itself; its tests may use node:test (ADR-0019, table).',
      severity: 'error',
      from: { path: '^src/core/fixed/', pathNot: TEST_OR_SPEC },
      to: { pathNot: '^src/core/fixed/' },
    },
    {
      name: 'leaf-areas-only-core',
      comment: 'src/original/, src/render/ and src/audio/ import only src/core/ and their own folder (ADR-0019, rule 1).',
      severity: 'error',
      from: { path: '^src/(original|render|audio)/' },
      to: { path: AREAS, pathNot: ['^src/core/', '^src/$1/'] },
    },
    {
      name: 'content-only-core-api',
      comment: 'content/ imports only src/core/api/ and content/ itself (ADR-0019, rule 1).',
      severity: 'error',
      from: { path: '^content/' },
      to: { path: AREAS, pathNot: ['^src/core/api/', '^content/'] },
    },
    {
      name: 'web-not-to-tools-tests',
      comment: 'web/ imports src/ and content/, never the harness (ADR-0019, table).',
      severity: 'error',
      from: { path: '^web/' },
      to: { path: '^(tools|tests)/' },
    },
    {
      name: 'tools-not-to-web-tests',
      comment: 'tools/ imports src/ and content/ only to test them (ADR-0019, table).',
      severity: 'error',
      from: { path: '^tools/' },
      to: { path: '^(web|tests)/' },
    },
    {
      name: 'tests-not-to-web',
      comment: 'tests/ imports src/, content/ and tools/ (ADR-0019, table).',
      severity: 'error',
      from: { path: '^tests/' },
      to: { path: '^web/' },
    },
    {
      name: 'product-only-relative-imports',
      comment:
        'src/, content/ and web/ (except web/server/) import only relative paths: no npm package and no Node module (ADR-0019, rule 2).',
      severity: 'error',
      from: { path: '^(src|content|web)/', pathNot: ['^web/server/', TEST_OR_SPEC] },
      to: { dependencyTypesNot: ['local'] },
    },
    {
      name: 'unit-tests-only-node-builtins',
      comment: 'Unit tests next to the product code may import node:* and nothing else from outside (ADR-0019, adjustment A4).',
      severity: 'error',
      from: { path: [`^(src|content)/.*${TEST_FILE}`, `^web/(?!server/).*${TEST_FILE}`] },
      to: { dependencyTypesNot: ['local', 'core'] },
    },
    {
      name: 'specs-only-playwright',
      comment: 'Browser tests next to the product code may import @playwright/test and nothing else from outside (ADR-0019, adjustment A4).',
      severity: 'error',
      from: { path: [`^(src|content)/.*${SPEC_FILE}`, `^web/(?!server/).*${SPEC_FILE}`] },
      to: { dependencyTypesNot: ['local'], pathNot: PLAYWRIGHT_TEST },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'Every import must resolve to a file.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^(node_modules|dist|\\.scratch|\\.maestri)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.js', '.mjs'] },
  },
};
