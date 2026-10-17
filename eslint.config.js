// Linter do projeto (ADR-0019, regras 3, 4 e 6). Dono: Engenheiro de Verificacao; quem implementa
// pede mudança, nunca edita (ADR-0021, decisão 2). Cada bloco usa uma regra diferente, porque o
// ESLint junta os blocos que casam o mesmo arquivo e o último vence em conflito (skill
// fixed-point-physics-ts, references/patterns.md, seção 4).
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Regra 3: API do navegador só em web/. Lista explícita da ADR-0019 (regra 3 e ajuste A3), mais
// os pares dos timers e outras APIs da página.
const BROWSER_GLOBALS = [
  'window', 'self', 'globalThis', 'document', 'navigator', 'location', 'fetch', 'performance',
  'crypto', 'console', 'ImageData', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
  'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'queueMicrotask',
  'localStorage', 'sessionStorage', 'indexedDB', 'XMLHttpRequest', 'WebSocket', 'Worker',
  'AudioContext', 'AudioWorkletNode',
];

// Nos testes ao lado do código, que rodam no Node, console continua permitido.
const TEST_BROWSER_GLOBALS = BROWSER_GLOBALS.filter((name) => name !== 'console');

// Teste pulado ou exclusivo esconde falha (skill replay-parity-verification, revisão de diff).
const TEST_RUNNERS = ['test', 'it', 'describe', 'suite'];
const TEST_MODIFIERS = ['only', 'skip', 'todo', 'fixme'];

// Regra 2 (sem pacote nem API do Node no produto), do lado do linter.
const NODE_GLOBALS = ['process', 'Buffer', 'require', 'module', '__dirname', '__filename', 'global', 'setImmediate'];

function restrictedGlobals(names, message) {
  return names.map((name) => ({ name, message }));
}

const BROWSER_MESSAGE = 'Browser APIs live only in web/ (ADR-0019, rule 3).';
const NODE_MESSAGE = 'Product code runs in the browser and imports only relative paths (ADR-0019, rule 2).';

export default defineConfig([
  {
    ignores: ['node_modules/**', 'dist/**', '.scratch/**', '.maestri/**', '.claude/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { globals: { console: 'readonly' } },
  },
  {
    // Regra 6: import relativo com a extensão .ts, para o Node rodar o TypeScript direto.
    files: ['**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: String.raw`^\.{1,2}/(?!.*\.ts$)`,
              message: 'Relative imports must end with .ts (ADR-0019, rule 6).',
            },
          ],
        },
      ],
    },
  },
  {
    // Nenhum teste pulado ou exclusivo, em nenhuma pasta (node --test e Playwright).
    files: ['**/*.test.ts', '**/*.spec.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...TEST_RUNNERS.flatMap((object) =>
          TEST_MODIFIERS.map((property) => ({
            object,
            property,
            message: 'Skipped or exclusive tests hide failures; ask the verification engineer.',
          })),
        ),
      ],
    },
  },
  {
    // Regras 2 e 3 no código do produto (fora dos testes do Node e do Playwright).
    files: ['src/**/*.ts', 'content/**/*.ts'],
    ignores: ['**/*.test.ts', '**/*.spec.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...restrictedGlobals(BROWSER_GLOBALS, BROWSER_MESSAGE),
        ...restrictedGlobals(NODE_GLOBALS, NODE_MESSAGE),
      ],
    },
  },
  {
    // Regra 3 nos testes ao lado do código: eles rodam no Node, mas não tocam API do navegador.
    files: ['src/**/*.test.ts', 'content/**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...restrictedGlobals(TEST_BROWSER_GLOBALS, BROWSER_MESSAGE)],
    },
  },
  {
    // Regra 4: ponto fixo e determinismo no núcleo e no conteúdo novo (ADR-0019, ajuste A1);
    // src/core/fixed/ é o único lugar com * e /.
    files: ['src/core/**/*.ts', 'content/**/*.ts'],
    ignores: ['src/core/fixed/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "BinaryExpression:matches([operator='*'], [operator='/'], [operator='%'], [operator='**'])",
          message: 'Use the fixed-point helpers in src/core/fixed/ (ADR-0019, rule 4).',
        },
        {
          selector: "AssignmentExpression:matches([operator='*='], [operator='/='], [operator='%='], [operator='**='])",
          message: 'Use the fixed-point helpers in src/core/fixed/ (ADR-0019, rule 4).',
        },
        {
          selector: 'Literal[raw=/^(\\d[\\d_]*)?\\.|^\\d[\\d_]*[eE]/]',
          message: 'No fractional or exponent literals in game logic; use integer subpixels (ADR-0019, rule 4).',
        },
        {
          selector: "MemberExpression[object.name='Math'][property.name=/^(floor|round|ceil|random)$/]",
          message: 'Not deterministic or not integer: use the fixed-point helpers or the game RNG (ADR-0019, rule 4).',
        },
        {
          selector: "MemberExpression[object.name='Math'][computed=true]",
          message: 'Computed access to Math hides forbidden calls (ADR-0019, rule 4).',
        },
        {
          selector: "VariableDeclarator[init.name='Math']",
          message: 'Destructuring Math hides forbidden calls (ADR-0019, rule 4).',
        },
        {
          selector:
            ":matches(NewExpression[callee.name='Date'], CallExpression[callee.name='Date'], MemberExpression[object.name='Date'])",
          message: 'Game logic advances one frame per step and never reads real time (ADR-0019, rule 4).',
        },
      ],
    },
  },
]);
