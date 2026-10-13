# Padrões de ponto fixo em TypeScript (exemplos testados)

Os três arquivos abaixo foram rodados juntos com `node --test fixed.test.ts determinism.test.ts`
no Node 24.14.1 do Mac (Apple M4, little-endian) em 2026-10-12, pelo Especialista em IA, no
scratchpad da sessão, antes da decisão de tudo em container (R2-4): 9 testes passando. No projeto
eles rodam no container do Node 24.20.0 da ADR-0020, onde ainda não foram rodados. Para conferir que os testes pegam erro, três mutações
foram feitas de propósito, uma por vez: multiplicação de `mul32` trocada por `(a * b) | 0` (2
testes falharam), contagem de deslocamento sem `& 63` (1 falhou) e resto de DIVS.W sem sinal (1
falhou). Nomes, pastas e o formato de cada variável são exemplo; os definitivos vêm da ADR-0019 e
de `docs/specs/RAM_MAP.md`.

A semântica das instruções do 68000 imitadas aqui (operações de palavra, ASR, contagem módulo 64,
MULS.W, MULU.W, DIVS.W, DIVU.W) foi conferida pelo Pesquisador Tecnico Mega Drive na revisão de
2026-10-12, no M68000 Family Programmer's Reference Manual
([PRM](https://www.nxp.com/docs/en/reference-manual/M68000PRM.pdf), acesso 2026-10-12, páginas 1-25,
4-7, 4-21, 4-22, 4-92, 4-113 e 4-135) `[fonte antiga: 1992]`.

Conteúdo: 1. módulo de ponto fixo; 2. testes unitários contra BigInt; 3. teste de determinismo;
4. trecho de linter proposto.

A simulação do teste de determinismo usa constantes inventadas (dado sintético, ADR-0018, regra 2).
Nada aqui vem do jogo.

## 1. Módulo único de ponto fixo (`fixed.ts`, em `src/core/fixed/` pela ADR-0019)

Os helpers modelam campos de memória (variáveis do `RAM_MAP.md`), não registradores: num
registrador de dados, operações de palavra ou byte mudam só a parte baixa e preservam a alta; num
registrador de endereço, operações de palavra estendem o sinal para 32 bits (PRM p. 1-25 e 4-7).
Flags (carry, overflow, X) também não são modeladas. Se a especificação depender disso, peça um
helper próprio.

```ts
// Módulo único de ponto fixo (exemplo; nome e pasta finais vêm da ADR-0019).
// Todos os valores são inteiros guardados em number; cada função devolve o resultado já
// reduzido à largura indicada, com o mesmo estouro (wrap) de um registrador de complemento de 2.

// Velocidade em 8.8 (1 px = 256 unidades). Posição em 16.16 (pixel na palavra alta), com
// resolução efetiva de 1/256 px quando só a velocidade a altera. O formato de cada variável
// vem do docs/specs/RAM_MAP.md.
export const SPEED_FRACTION_BITS = 8;
export const POSITION_FRACTION_BITS = 16;

export function wrap32(value: number): number {
  return value | 0;
}

export function wrap16(value: number): number {
  return (value << 16) >> 16;
}

export function wrap8(value: number): number {
  return (value << 24) >> 24;
}

export function add32(a: number, b: number): number {
  return (a + b) | 0;
}

export function sub32(a: number, b: number): number {
  return (a - b) | 0;
}

export function add16(a: number, b: number): number {
  return wrap16(a + b);
}

export function sub16(a: number, b: number): number {
  return wrap16(a - b);
}

// Multiplicação de 32 bits com os 32 bits baixos do produto exato. Não é instrução do 68000
// (MULS.L só existe do 68020 em diante); use só em contas nossas, fora da paridade.
export function mul32(a: number, b: number): number {
  return Math.imul(a, b);
}

// MULS.W: palavra baixa de cada operando, com sinal; resultado de 32 bits (exato).
export function mulSigned16(a: number, b: number): number {
  return Math.imul(wrap16(a), wrap16(b));
}

// MULU.W: palavra baixa de cada operando, sem sinal; devolve o padrão de 32 bits do produto
// (use >>> 0 se precisar do valor sem sinal).
export function mulUnsigned16(a: number, b: number): number {
  return Math.imul(a & 0xffff, b & 0xffff);
}

// Deslocamento aritmético para a direita: arredonda para menos infinito, como um ASR.L.
// Contagem vinda de registrador no 68000 é módulo 64; o JavaScript usa módulo 32, então
// contagens de 32 a 63 são tratadas aqui.
export function shiftRightArithmetic(value: number, count: number): number {
  const effective = count & 63;
  if (effective >= 32) {
    return value < 0 ? -1 : 0;
  }
  return value >> effective;
}

// Deslocamento para a esquerda de 32 bits (ASL.L ou LSL.L), contagem módulo 64.
export function shiftLeft32(value: number, count: number): number {
  const effective = count & 63;
  return effective >= 32 ? 0 : value << effective;
}

// Divisão truncada para zero, exata para operandos de 32 bits. Não é instrução do 68000
// (DIVS.L só existe do 68020 em diante); para paridade use divSigned16 ou divUnsigned16.
export function divTrunc32(dividend: number, divisor: number): number {
  if (divisor === 0) {
    throw new RangeError("division by zero");
  }
  return Math.trunc(dividend / divisor) | 0;
}

// DIVS.W: dividendo de 32 bits por divisor de 16 bits, com sinal. Devolve o registrador de
// destino depois da instrução: resto (com o sinal do dividendo) na palavra alta e quociente na
// palavra baixa; se o quociente não cabe em 16 bits, o destino fica intacto (overflow).
// Quociente: wrap16(result). Resto: result >> 16. Overflow: divSigned16Overflows.
export function divSigned16(dividend: number, divisor: number): number {
  const d = wrap16(divisor);
  if (d === 0) {
    throw new RangeError("division by zero (68000 trap)");
  }
  const quotient = Math.trunc((dividend | 0) / d);
  if (quotient < -0x8000 || quotient > 0x7fff) {
    return dividend | 0;
  }
  const remainder = (dividend | 0) - Math.imul(quotient, d);
  return ((remainder << 16) | (quotient & 0xffff)) | 0;
}

export function divSigned16Overflows(dividend: number, divisor: number): boolean {
  const d = wrap16(divisor);
  const quotient = Math.trunc((dividend | 0) / d);
  return quotient < -0x8000 || quotient > 0x7fff;
}

// DIVU.W: dividendo de 32 bits por divisor de 16 bits, sem sinal; mesmo formato de resultado.
// Quociente: result & 0xffff. Resto: result >>> 16. Overflow: divUnsigned16Overflows.
export function divUnsigned16(dividend: number, divisor: number): number {
  const d = divisor & 0xffff;
  if (d === 0) {
    throw new RangeError("division by zero (68000 trap)");
  }
  const n = dividend >>> 0;
  const quotient = Math.trunc(n / d);
  if (quotient > 0xffff) {
    return dividend | 0;
  }
  const remainder = n - quotient * d;
  return ((remainder << 16) | quotient) | 0;
}

export function divUnsigned16Overflows(dividend: number, divisor: number): boolean {
  return Math.trunc((dividend >>> 0) / (divisor & 0xffff)) > 0xffff;
}

// Velocidade 8.8 (palavra com sinal) alinhada para somar numa posição 16.16.
export function speedToPositionDelta(speed: number): number {
  return shiftLeft32(wrap16(speed), POSITION_FRACTION_BITS - SPEED_FRACTION_BITS);
}

// Pixel de uma posição 16.16: a palavra alta, com sinal.
export function positionToPixel(position: number): number {
  return shiftRightArithmetic(position, POSITION_FRACTION_BITS);
}
```

Por que `divTrunc32` é exato [dedução]: para inteiros de 32 bits, o erro de arredondamento da
divisão em ponto flutuante é menor que a distância do quociente real até o inteiro mais próximo,
porque o dividendo é menor que 2^53. O teste abaixo confere contra `BigInt` em 100 mil casos. Os
helpers de DIVS.W e DIVU.W devolvem o registrador de destino inteiro (resto na palavra alta,
quociente na baixa) em vez de um objeto, para não alocar no laço do quadro.

## 2. Testes unitários contra uma referência exata (`fixed.test.ts`, ao lado do módulo)

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  add16, add32, divSigned16, divSigned16Overflows, divTrunc32, divUnsigned16,
  divUnsigned16Overflows, mul32, mulSigned16, mulUnsigned16, shiftLeft32, shiftRightArithmetic,
  positionToPixel, speedToPositionDelta, sub16, wrap16, wrap8,
} from "./fixed.ts";

// Referência com BigInt: reduz o valor exato à largura pedida, em complemento de 2.
function referenceWrap(value: bigint, bits: number): number {
  return Number(BigInt.asIntN(bits, value));
}

// Gerador determinístico (xorshift32) para os casos aleatórios; nunca Math.random em teste.
function makeRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state | 0;
  };
}

test("wrap16 and wrap8 behave like 16-bit and 8-bit registers", () => {
  assert.equal(wrap16(0x7fff + 1), -0x8000);
  assert.equal(wrap16(-0x8000 - 1), 0x7fff);
  assert.equal(wrap8(0x80), -0x80);
  assert.equal(add16(0x7f00, 0x0200), referenceWrap(0x7f00n + 0x0200n, 16));
  assert.equal(sub16(-0x7f00, 0x0200), referenceWrap(-0x7f00n - 0x0200n, 16));
});

test("32-bit arithmetic matches a BigInt reference", () => {
  const next = makeRandom(0x1234567);
  for (let i = 0; i < 100_000; i += 1) {
    const a = next();
    const b = next();
    assert.equal(add32(a, b), referenceWrap(BigInt(a) + BigInt(b), 32));
    assert.equal(mul32(a, b), referenceWrap(BigInt(a) * BigInt(b), 32));
    assert.equal(mulSigned16(a, b), referenceWrap(BigInt(wrap16(a)) * BigInt(wrap16(b)), 32));
    assert.equal(mulUnsigned16(a, b), referenceWrap(BigInt(a & 0xffff) * BigInt(b & 0xffff), 32));
    if (b !== 0) {
      assert.equal(divTrunc32(a, b), referenceWrap(BigInt(a) / BigInt(b), 32));
    }
  }
});

test("plain * loses low bits where Math.imul does not", () => {
  const a = 0x7fffffff;
  assert.notEqual((a * a) | 0, referenceWrap(BigInt(a) * BigInt(a), 32));
  assert.equal(mul32(a, a), referenceWrap(BigInt(a) * BigInt(a), 32));
});

test("arithmetic shift rounds toward minus infinity, division toward zero", () => {
  assert.equal(shiftRightArithmetic(-1, 8), -1);
  assert.equal(divTrunc32(-1, 256), 0);
  assert.equal(shiftRightArithmetic(-0x180, 8), -2);
  assert.equal(divTrunc32(-0x180, 256), -1);
  assert.equal(shiftRightArithmetic(-5, 40), -1);
  assert.equal(-5 >> 40, -5 >> 8); // o JavaScript usa a contagem módulo 32
  assert.equal(shiftRightArithmetic(-5, 64), -5); // o 68000 usa módulo 64: 64 vira 0
  assert.equal(shiftRightArithmetic(-5, 63), -1);
  assert.equal(shiftLeft32(3, 66), 12);
});

// Referência exata de DIVS.W e DIVU.W com BigInt: registrador de destino depois da instrução.
function referenceDivs(dividend: number, divisor: number): { result: number; overflow: boolean } {
  const n = BigInt(dividend | 0);
  const d = BigInt(wrap16(divisor));
  const q = n / d; // BigInt trunca para zero
  const r = n % d; // resto com o sinal do dividendo
  const overflow = q < -0x8000n || q > 0x7fffn;
  const result = overflow ? (dividend | 0) : referenceWrap((r << 16n) | (q & 0xffffn), 32);
  return { result, overflow };
}

function referenceDivu(dividend: number, divisor: number): { result: number; overflow: boolean } {
  const n = BigInt(dividend >>> 0);
  const d = BigInt(divisor & 0xffff);
  const q = n / d;
  const r = n % d;
  const overflow = q > 0xffffn;
  const result = overflow ? (dividend | 0) : referenceWrap((r << 16n) | q, 32);
  return { result, overflow };
}

test("DIVS.W and DIVU.W match the reference, including overflow and negative remainders", () => {
  const next = makeRandom(0x5eed);
  let overflows = 0;
  let negativeRemainders = 0;
  for (let i = 0; i < 100_000; i += 1) {
    // metade dos dividendos é pequena, para exercitar o caso sem overflow
    const dividend = i % 2 === 0 ? next() : next() >> 12;
    const divisor = next() | 1; // nunca zero na palavra baixa
    const signed = referenceDivs(dividend, divisor);
    assert.equal(divSigned16(dividend, divisor), signed.result);
    assert.equal(divSigned16Overflows(dividend, divisor), signed.overflow);
    const unsigned = referenceDivu(dividend, divisor);
    assert.equal(divUnsigned16(dividend, divisor), unsigned.result);
    assert.equal(divUnsigned16Overflows(dividend, divisor), unsigned.overflow);
    if (signed.overflow) overflows += 1;
    if (!signed.overflow && (signed.result >> 16) < 0) negativeRemainders += 1;
  }
  assert.ok(overflows > 1000, "random cases must include overflows");
  assert.ok(negativeRemainders > 1000, "random cases must include negative remainders");
  // casos fixos: -7 / 2 dá quociente -3 e resto -1; 0x10000 / 1 estoura e mantém o destino
  assert.equal(wrap16(divSigned16(-7, 2)), -3);
  assert.equal(divSigned16(-7, 2) >> 16, -1);
  assert.equal(divSigned16(0x10000, 1), 0x10000);
  assert.equal(divSigned16Overflows(0x10000, 1), true);
  assert.throws(() => divSigned16(5, 0x10000)); // palavra baixa do divisor é zero
});

test("8.8 speed aligns with a 16.16 position", () => {
  assert.equal(speedToPositionDelta(0x100), 0x10000); // 1 px por quadro
  assert.equal(speedToPositionDelta(-0x80), -0x8000); // meio pixel para trás
  assert.equal(speedToPositionDelta(0x18000), -0x800000); // só a palavra baixa conta
  assert.equal(positionToPixel(0x00128000), 0x12);
  assert.equal(positionToPixel(-0x8000), -1); // arredonda para menos infinito
});

test("typed arrays wrap on store", () => {
  const words = new Int16Array(1);
  words[0] = 0x7fff + 1;
  assert.equal(words[0], -0x8000);
  const longs = new Int32Array(1);
  longs[0] = 0x7fffffff + 1;
  assert.equal(longs[0], -0x80000000);
});
```

## 3. Teste de determinismo por hash de estado (`determinism.test.ts`)

Mostra o critério do V4 (`docs/KICKOFF.md:195-197`): mesmo replay, mesmos hashes por quadro; uma
divergência injetada no quadro N aparece no quadro N. O replay é só botões por quadro. O estado
fica num `Int32Array` e é serializado em little-endian com `DataView` antes do hash. A ordem do
passo (soma a velocidade atual na posição, depois aplica a gravidade) bate com a rotina de
movimento do original segundo a revisão do Pesquisador Tecnico Mega Drive (2026-10-12).

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { add16, add32, speedToPositionDelta } from "./fixed.ts";

// Simulação de brinquedo com constantes inventadas (dado sintético, nada do jogo).
const TOY_GRAVITY = 0x30;
const TOY_JUMP = -0x500;
const BUTTON_JUMP = 1;

const STATE_Y = 0; // 32 bits, 16.16
const STATE_Y_VEL = 1; // guardado em 32 bits, tratado como 16 bits 8.8

function stepFrame(state: Int32Array, buttons: number): void {
  if ((buttons & BUTTON_JUMP) !== 0) {
    state[STATE_Y_VEL] = TOY_JUMP;
  }
  state[STATE_Y] = add32(state[STATE_Y], speedToPositionDelta(state[STATE_Y_VEL]));
  state[STATE_Y_VEL] = add16(state[STATE_Y_VEL], TOY_GRAVITY);
}

// Serializa em little-endian explícito para o hash não depender da máquina.
function hashState(state: Int32Array, scratch: DataView): string {
  for (let i = 0; i < state.length; i += 1) {
    scratch.setInt32(i * 4, state[i], true);
  }
  return createHash("sha256").update(new Uint8Array(scratch.buffer)).digest("hex");
}

function runReplay(replay: Uint8Array, injectAtFrame = -1): string[] {
  const state = new Int32Array(2);
  const scratch = new DataView(new ArrayBuffer(state.length * 4));
  const hashes: string[] = [];
  for (let frame = 0; frame < replay.length; frame += 1) {
    stepFrame(state, replay[frame]);
    if (frame === injectAtFrame) {
      state[STATE_Y] ^= 1; // divergência injetada de propósito, só no teste
    }
    hashes.push(hashState(state, scratch));
  }
  return hashes;
}

function makeReplay(frames: number): Uint8Array {
  const replay = new Uint8Array(frames);
  for (let frame = 0; frame < frames; frame += 1) {
    replay[frame] = frame % 90 === 10 ? BUTTON_JUMP : 0;
  }
  return replay;
}

test("same replay produces the same per-frame hashes", () => {
  const replay = makeReplay(600);
  assert.deepEqual(runReplay(replay), runReplay(replay));
});

test("a divergence injected at frame N is first seen at frame N", () => {
  const replay = makeReplay(600);
  const expected = runReplay(replay);
  const actual = runReplay(replay, 412);
  const firstDivergent = actual.findIndex((hash, frame) => hash !== expected[frame]);
  assert.equal(firstDivergent, 412);
});
```

## 4. Trecho de linter proposto (não testado)

Para `eslint.config.js` (ESLint 10, configuração "flat"), seguindo as regras 3 e 4 da ADR-0019
(`docs/DECISIONS.md:695-700`). Cada bloco usa uma regra diferente, para não depender de como o ESLint
combina as opções de uma mesma regra em dois blocos que casam o mesmo arquivo: a página de
configuração diz só que blocos que casam o mesmo arquivo "are merged" e que o último vence em
conflito
([ESLint, Configuration Files](https://eslint.org/docs/latest/use/configure/configuration-files),
acesso 2026-10-12). O módulo `src/core/fixed/` fica fora do segundo bloco porque é o único lugar com
`*` e `/`. A configuração é do Engenheiro de Verificacao, que a testa com um erro injetado no comando
único (tarefa V8, `docs/KICKOFF.md:362-366`; ADR-0021, decisão 2).

```js
const browserGlobals = ["window", "document", "navigator", "fetch", "performance",
  "setTimeout", "setInterval", "requestAnimationFrame"];

export default [
  {
    // Regra 3 da ADR-0019: API do navegador só em web/.
    files: ["src/**/*.ts", "content/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...browserGlobals.map((name) => ({ name, message: "Browser APIs live only in web/ (ADR-0019, rule 3)." })),
      ],
    },
  },
  {
    // Regra 4 da ADR-0019: ponto fixo e determinismo no núcleo.
    files: ["src/core/**/*.ts"],
    ignores: ["src/core/fixed/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "BinaryExpression[operator=/^(\\*|\\/|%|\\*\\*)$/]",
          message: "Use the fixed-point helpers in src/core/fixed/ (mulSigned16, mulUnsigned16, divSigned16, divUnsigned16, shiftRightArithmetic).",
        },
        {
          selector: "AssignmentExpression[operator=/^(\\*=|\\/=|%=|\\*\\*=)$/]",
          message: "Use the fixed-point helpers in src/core/fixed/.",
        },
        {
          selector: "Literal[raw=/^[0-9]*\\.[0-9]/]",
          message: "No fractional literals in game logic; use integer subpixels.",
        },
        {
          selector: "MemberExpression[object.name='Math'][property.name=/^(floor|round|ceil|random)$/]",
          message: "Not deterministic or not integer: use the fixed-point helpers or the game RNG.",
        },
        {
          selector: ":matches(NewExpression[callee.name='Date'], MemberExpression[object.name='Date'])",
          message: "Game logic advances one frame per step and never reads real time.",
        },
      ],
    },
  },
];
```

Seletores com expressão regular nos atributos (`[attr=/regex/]`) e o `:matches(...)` seguem a
sintaxe de seletores do ESLint
([ESLint, Selectors](https://eslint.org/docs/latest/extend/selectors), acesso 2026-10-12); o
`no-restricted-globals` aceita objetos com `name` e `message`
([ESLint, no-restricted-globals](https://eslint.org/docs/latest/rules/no-restricted-globals), acesso
2026-10-12). Nada disso foi testado aqui.
