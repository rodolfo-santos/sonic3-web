---
name: fixed-point-physics-ts
description: Como escrever a física e a lógica do jogo em TypeScript puro com ponto fixo de 32 bits, idêntica bit a bit ao original, no projeto Sonic 3 no navegador. Cobre subpixel de 1/256, velocidade 8.8, larguras de 8, 16 e 32 bits com estouro de complemento de 2, Math.imul, deslocamento aritmético versus divisão, typed arrays para o estado, tipo auxiliar único, regra de linter que proíbe aritmética comum, nada de alocação no laço do quadro, teste com node --test e teste de determinismo por hash de estado a cada quadro de um replay. Use sempre que for implementar ou revisar física, colisão, movimento de objeto, câmera, RNG ou qualquer cálculo da lógica do jogo, configurar o linter do núcleo, ou escrever teste de determinismo, mesmo que a tarefa só diga "implementar a rotina X a partir da especificação".
---

# Física em ponto fixo em TypeScript

A ADR-0016 decidiu TypeScript puro com três salvaguardas, que valem como regra
(`docs/DECISIONS.md:444-457`): (1) ponto fixo com inteiros de 32 bits por um tipo auxiliar único,
regra de linter que proíbe aritmética comum nesses valores e teste de determinismo (mesmo replay,
mesmo hash de estado); (2) sem alocação de objetos no laço do quadro; (3) WebAssembly só para o
módulo que estourar o orçamento de 16,7 ms, decidido por medição. A ADR-0019 fixou o lugar: o módulo
único de ponto fixo fica em `src/core/fixed/`, o único lugar com `*`, `/` e conversões, e o resto do
núcleo fica em `src/core/` (`docs/DECISIONS.md:676-677`); os nomes de função abaixo são exemplo.
Código do núcleo só entra depois de aberto o portão "harness verde" (ADR-0021; skill
`sonic3-project-rules`).

## Por que é preciso disciplina

- Todo número do JavaScript é ponto flutuante. Operadores bit a bit convertem os operandos para
  inteiro de 32 bits ([MDN, Right shift](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Right_shift),
  acesso 2026-10-12); `Math.imul` faz "C-like 32-bit multiplication"
  ([MDN, Math.imul](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/imul),
  acesso 2026-10-12). Um `*` ou `/` comum volta para ponto flutuante (ADR-0016,
  `docs/DECISIONS.md:439`).
- O original soma e compara em larguras fixas (byte, palavra, palavra longa) e estoura em
  complemento de 2. A física do jogador é por quadro e em subpixels: 1 pixel = 256 subpixels,
  ângulos de 0 a 255 (`docs/research/sonic3-internals.md:200`, `:773-778`).
- Bugs que viraram mecânica dependem desse estouro (`docs/research/sonic3-internals.md:195-200`).
  Um resultado "quase igual" diverge do original em poucos quadros [dedução].

## Regras

1. **Formato vem da especificação.** Cada variável tem largura, sinal e posição da parte fracionária
   no `docs/specs/RAM_MAP.md` (skill `clean-room-spec`). A leitura atual da pesquisa é posição em
   palavra longa 16.16 e velocidade em palavra 8.8, marcada como `[dedução]`
   (`docs/research/sonic3-internals.md:773-778`). Na revisão de 2026-10-12, o Pesquisador Tecnico
   Mega Drive descreveu a rotina de movimento dos objetos (`sonic3k.asm:36072-36082@73de97c`): ela
   estende o sinal da velocidade de 16 bits, desloca 8 bits para a esquerda e soma na posição de
   32 bits. Então a posição é guardada em 16.16 com resolução efetiva de 1/256 px nesse caminho
   (é o que a ADR-0016 registra, `docs/DECISIONS.md:446-447`); outras rotinas podem escrever o byte baixo,
   e a especificação de cada uma confirma. Não troque por 24.8: mudaria onde o estouro acontece (o
   pixel é lido como palavra e dá a volta em 65.536 px) e impediria comparar a RAM no lockstep
   [dedução do Pesquisador]. Não escolha o formato por conta própria.
2. **Estado em typed arrays.** `Int32Array` para 32 bits, `Int16Array` para 16, `Int8Array` ou
   `Uint8Array` para 8. Escrever num array inteiro trunca a parte decimal e guarda só os bits
   baixos, ou seja, estoura como o registrador
   ([MDN, TypedArray](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypedArray),
   acesso 2026-10-12). Também evita alocação e facilita o hash de estado.
3. **Toda conta passa pelo módulo de ponto fixo.** Soma e subtração reduzidas à largura da operação
   original (`wrap32`, `wrap16`, `wrap8`); multiplicação de palavras como MULS.W e MULU.W;
   divisão como DIVS.W e DIVU.W (32 por 16 bits, quociente e resto de 16 bits, destino intacto no
   overflow), que o jogo usa; deslocamento aritmético por `>>`. Reduza na largura da operação
   **antes** de comparar: um `a + b > limite` sem redução não estoura onde o original estouraria.
   Os helpers modelam campos de memória do `RAM_MAP.md`, não registradores nem flags; se a
   especificação depender da parte alta de um registrador ou de carry, overflow ou X, peça um
   helper próprio. Semântica conferida pelo Pesquisador Tecnico Mega Drive no manual do 68000
   (detalhes e páginas em `references/patterns.md`).
4. **Deslocamento não é divisão.** `x >> 8` arredonda para menos infinito; `Math.trunc(x / 256)`
   arredonda para zero. Para negativos dão resultados diferentes; use o que a especificação disser.
5. **Contagem de deslocamento.** O 68000 usa a contagem módulo 64 quando ela vem de registrador
   (a imediata vai de 1 a 8); o JavaScript usa módulo 32 (MDN, Right shift, acima). O módulo de
   ponto fixo aplica `& 63` e trata 32 a 63 explicitamente.
6. **Proibido na lógica:** `Math.random`, `Date`, `performance.now`, tempo real ou delta de tempo
   (a lógica avança um quadro por passo), literais com casa decimal, `Math.floor`, `Math.round`,
   `Math.ceil`. O gerador aleatório é o do jogo, consumido na mesma ordem
   (`docs/research/sonic3-internals.md:194`).
7. **Sem alocação no laço do quadro.** Nada de objeto, array, closure ou string novos por quadro;
   use pools e typed arrays (ADR-0016, salvaguarda 2; risco de pausa de coleta de lixo em
   `docs/research/web-platform.md:602-603`).
8. **Código que o Node roda sem compilar.** Os testes rodam com `node --test` direto no TypeScript
   (`docs/KICKOFF.md:291-294`), dentro do container do Node fixado na ADR-0020
   (`docs/DECISIONS.md:561`), nunca com o Node do Mac (`docs/DECISIONS.md:569-571`). O Node só
   remove tipos: `enum`, `namespace` com código, parameter properties e import aliases dão erro, o
   `tsconfig.json` é ignorado e o import precisa da extensão `.ts`
   ([Node.js, TypeScript](https://nodejs.org/api/typescript.html), acesso 2026-10-12). Por isso a
   ADR-0019 manda: import relativo com `.ts`, `erasableSyntaxOnly` e `verbatimModuleSyntax`, e o `tsc`
   gera JavaScript em `dist/` com `rewriteRelativeImportExtensions` para o navegador
   (`docs/DECISIONS.md:704-711`). Teste unitário fica ao lado do código, como `*.test.ts`
   (`docs/DECISIONS.md:712-714`). A configuração do TypeScript é do Engenheiro de Verificacao, dono
   da configuração das checagens (ADR-0021, decisão 2, `docs/DECISIONS.md:608-610`).
9. **Sem caso especial por quadro ou por replay.** Condição sobre número de quadro ou nome de replay
   para passar no teste é trapaça (`docs/team/roles/engine-developer.md:68-69`; R5 em
   `docs/ai/AI_PLAYBOOK.md:476`).

## Teste de determinismo

Critério do harness sem ROM (V4, `docs/KICKOFF.md:195-197`): rodar um replay por N quadros e devolver
o hash do estado a cada quadro; o mesmo replay dá os mesmos hashes; uma divergência injetada no
quadro N aparece no quadro N. Para o hash não depender da máquina, serialize o estado em
little-endian explícito com `DataView`: typed arrays usam a ordem de bytes nativa da plataforma
(MDN, TypedArray, acima). Os testes de aceite, os replays e os gabaritos são do Engenheiro de
Verificacao; quem implementa escreve só testes unitários próprios
(`docs/team/roles/engine-developer.md:34`, `:43-44`). Como o gabarito é protegido: skill
`replay-parity-verification`.

## Regra de linter

A regra é da ADR-0019: em `src/core/`, fora de `src/core/fixed/`, o linter proíbe `*`, `/`, `%`, `**`,
literal com casa decimal, `Math.floor`, `Math.round`, `Math.ceil`, `Math.random` e `Date`
(regra 4, `docs/DECISIONS.md:697-700`); em `src/` e `content/`, proíbe também a API do navegador
(`window`, `document`, `navigator`, `fetch`, `performance` e timers), que só existe em `web/`
(regra 3, `docs/DECISIONS.md:695-696`). Um jeito de implementar é o `no-restricted-syntax` do ESLint,
que aceita seletores de AST com mensagem própria
([ESLint, no-restricted-syntax](https://eslint.org/docs/latest/rules/no-restricted-syntax), acesso
2026-10-12); um trecho de configuração está em `references/patterns.md`. **Ainda não foi testado**: o ESLint entra com a toolchain do Anexo A
(`docs/KICKOFF.md:273-275`), dentro do container. A regra entra no comando único de checagem e é
configurada pelo Engenheiro de Verificacao (tarefa V8, `docs/KICKOFF.md:362-366`), que precisa
prová-la com um erro injetado de propósito; quem implementa no núcleo propõe mudança a ele, nunca
edita a configuração (ADR-0021, decisão 2).

## Arquivos desta skill

- `references/patterns.md`: módulo de ponto fixo de exemplo, testes unitários contra uma referência
  com BigInt, teste de determinismo com divergência injetada e o trecho do linter. O código foi
  rodado com `node --test` no Node 24.14.1 do Mac em 2026-10-12, antes da decisão de tudo em
  container (9 testes passando; três mutações feitas de propósito foram pegas pelos testes). No
  projeto, os testes rodam no container do Node 24.20.0, onde este exemplo ainda não foi rodado.
  Leia antes de criar o módulo ou os testes; os arquivos de exemplo correspondem a
  `src/core/fixed/` e a testes `*.test.ts` ao lado do código (ADR-0019).
