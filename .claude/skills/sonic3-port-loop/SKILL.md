---
name: sonic3-port-loop
description: Ciclo disciplinado de implementação, depuração, triagem e revisão de marcos para o Sonic 3 no navegador. Define taxonomia de correção por camada (ADR-0019), sinais de alerta ("camada errada"), circuit breaker de 3 tentativas (3 strikes), triagem de bugs/regressões e regra de honestidade em playtests/soaks. Use sempre que corrigir um bug, investigar falha de teste/física/render/áudio, revisar uma entrega ou fechar um marco.
---

# Ciclo de Port, Circuit Breaker e Triagem de Qualidade

Metodologia adaptada de `Jakeschincariol/console-skill` (`guardrails.md` + `test-protocol.md`, MIT) e `Donchitos/Claude-Code-Game-Studios` (`bug-triage` + `soak-test`, MIT) para a arquitetura do `sonic3-web`.

## 1. Taxonomia de correção por camada (ADR-0019)

Antes de editar qualquer arquivo, identifique **em qual das 5 camadas está a causa raiz**:

| Camada | Pasta | Dono / Regra | O que pertence aqui |
|--------|-------|--------------|---------------------|
| 1. Spec limpa | `docs/specs/` | Analista de Disassembly (`skdisasm@73de97c`, sem código Sega) | Comportamento exato do original, endereços na ROM, offsets de RAM, casos de aceitação |
| 2. Núcleo Engine | `src/core/` | Engine (`fixed-point-physics-ts`, TS puro, sem float nem API de browser) | Física, colisão, câmera, objetos, estado determinístico em `CoreState`, `usesSonicMoves` |
| 3. Originais / Render / Áudio puros | `src/original/`, `src/render/`, `src/audio/` | Plataforma Web / Áudio | Descompressores, extração da ROM em runtime, sprites/paletas, sequenciador/síntese SMPS |
| 4. Casca Web | `web/` | Plataforma Web | Canvas 320x224, relógio 59,92 Hz, AudioWorklet, entrada teclado/gamepad, HUD, seleção |
| 5. Harness e Testes | `tools/`, `tests/`, `*.test.ts`, `*.spec.ts` | Dono de config/gabaritos: Verificação (ADR-0021) | Checagens Docker (`check.sh`), `ip-check`, replays determinísticos, Playwright E2E |

## 2. Sinais de alerta ("Você está na camada errada")

Pare imediatamente se notar qualquer um destes desvios:

- **Compensar bug de física/colisão em `web/`** (ex.: ajustar posição ou pose visual na casca web porque `src/core/` calculou errado) -> corrija na raiz em `src/core/` com teste TDD.
- **Inventar constante ou comportamento do original** sem documento em `docs/specs/` -> peça ou produza primeiro a spec limpa (`clean-room-spec`).
- **Mudar hash, gabarito ou config de checagem** (`tools/`, `eslint.config.js`, `.dependency-cruiser.mjs`, `allowlist.json`) para "fazer passar" -> proibido sem aprovação explícita da Verificação/Gerência.
- **Usar ponto flutuante, `Math.round`/`Math.floor` ou alocação no laço de quadro em `src/core/`** -> use exclusivamente ponto fixo de 32 bits (`src/core/fixed/`).
- **Colocar scripts de geração ou binários em `docs/specs/` ou fora do container** -> utilitários temporários ficam em `.scratch/`, e toda execução de projeto roda no Docker (ADR-0020).
- **Chutar uma 4ª correção igual depois de 3 falhas** -> acione o Circuit Breaker abaixo.

## 3. Circuit Breaker de 3 tentativas (3 Strikes)

Toda tentativa de correção que falha no mesmo sintoma conta como 1 strike registrado em `docs/STATE.md`:

1. **Strike 1:** aplique o ciclo normal de `systematic-debugging` + `test-driven-development`. Registre problema e tentativa em `docs/STATE.md` se não resolver de primeira.
2. **Strike 2:** **pare de editar código.** Releia a spec em `docs/specs/`, o código da camada afetada e a seção **Becos Sem Saída** em `docs/STATE.md` antes de tentar novamente.
3. **Strike 3 (PARE):** **proibido chutar uma 4ª correção.** Execute o protocolo de escalação:
   - Isole a reprodução mínima (replay fixo ou teste determinístico).
   - Compare A/B o estado (`CoreState` / posição / velocidade / flags / quadro) contra a spec limpa ou contra o emulador de referência (Genesis Plus GX, ADR-0011).
   - Escale para o Rodolfo ou Gerente de Engenharia com **1 pergunta técnica objetiva** trazendo: sintoma exato, arquivo/linha, quadro/estado divergente e as 3 tentativas já feitas.
4. **Ao resolver:** remova o item da tabela de strikes em `docs/STATE.md` e mova a lição para **Padrões Aprendidos** (`X causa Y -> corrija com Z`).

## 4. Ciclo padrão de execução e regressão

1. **Planeje antes de editar:** defina arquivo, regra física/visual e como será testado.
2. **Rode a verificação oficial no container:** `sh tools/check/check.sh` (ou `docker compose run --rm check` / `docker compose run --rm browser-check` durante iteração, fechando sempre com `check.sh` completo).
3. **Compare o resultado antes vs. depois** (triagem):
   - **CORRIGIDO (`FIXED`):** o erro alvo sumiu e o teste de regressão passou.
   - **PERMANECE (`STILL THERE`):** registre strike em `docs/STATE.md`.
   - **NOVO (`NEW`):** verifique se desbloqueou uma etapa posterior ou se quebrou um marco anterior já fechado (regressão em marco fechado tem prioridade P1 imediata).

## 5. Triagem de bugs e honestidade de validação

Separe **Severidade** (impacto real) de **Prioridade** (ordem de correção):

| Severidade | Critério |
|------------|----------|
| **S1 — Crítico** | Crash, travamento (softlock), corrupção de estado/save, perda de determinismo |
| **S2 — Alto** | Mecânica principal quebrada, clipping/túnel, personagem/chefe injogável |
| **S3 — Médio** | Comportamento parcialmente errado com contorno possível |
| **S4 — Baixo** | Detalhe cosmético ou texto sem impacto de gameplay |

- **Alerta sistêmico:** 3+ bugs no mesmo subsistema ou regressão em item marcado `VISTO` em `docs/DESIGN_MAP.md` exige revisão da raiz antes de empilhar mais código.
- **Veredictos honestos (`PASS` / `PASS WITH CONCERNS` / `NOT ASSESSED` / `FAIL`):**
  - Nunca declare `PASS` sem saída real de `sh tools/check/check.sh` após a última edição.
  - Teste curto ou sintético não prova *soak* (memória/estabilidade longa) nem substitui o controle humano no Chrome do Mac: se ainda não foi jogado manualmente pelo Rodolfo, marque explicitamente **"Ainda não jogado por humano (somente suíte automatizada)"**.
