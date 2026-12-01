---
name: software-factory-orchestrator
description: Orquestracao de fabrica de software multiagente no canvas do Maestri com roteamento de modelos, floors isolados em git worktrees, contratos com ownership exclusivo de arquivos e revisao cruzada read-only. Use sempre que montar equipe, distribuir trabalho paralelo no canvas, orquestrar ondas ou operar como Maestro de fabrica.
user-invocable: true
---

# Software Factory Orchestrator (Maestri)

Playbook operacional para atuar como **Maestro** de uma fabrica de software multiagente no **Maestri**, combinando **especificacao/contrato antes de codigo**, **isolamento fisico por git worktree (`maestri floor`)**, **roteamento de modelos por camada cognitiva** e **revisao cruzada independente (read-only)**.

---

## 1. Principios da Fabrica

1. **Isolamento por Floor (Git Worktree) + Ownership Exclusivo de Arquivos:**
   Nunca dois agentes editam o mesmo checkout nem o mesmo diretorio. Cada frente paralela roda em seu proprio Floor (`maestri floor create`) com lista explicita de pastas/arquivos permitidos e proibidos.
2. **Separacao Criador <-> Verificador com Familia Cruzada:**
   Nenhum agente aprova o proprio codigo. Se o Builder usa um modelo/familia (ex.: `Claude Sonnet` via Antigravity), o Revisor roda em outro contexto limpo, em modo **read-only** (`--disallowedTools Edit,Write,NotebookEdit` ou `--mode plan`), preferencialmente de outra familia/tier (`Claude Opus` ou `Gemini 4 Neon`).
3. **Contrato de Tarefa antes da Execucao:**
   Todo despacho traz: objetivo mensuravel, referencia de spec/plano, **ownership exclusivo** (pode editar / proibido tocar), **portao objetivo** (comando de check/build/teste) e instrucao obrigatoria de **ask back** (`maestri ask "<Maestro>" "<resultado>"`).
4. **Portao Objetivo antes de Review e de Land:**
   Nenhum Builder declara entrega pronta por opiniao. E obrigatorio rodar o comando verificador real no ambiente oficial e anexar o resumo fiel da saida (contagens, erros/skips, `git status`) antes de mover o floor para `--state review`.
5. **Fan-Out Controlado (<= 3 Floors) + Circuit Breaker (3 Strikes):**
   No maximo **2 a 3 Floors ativos em paralelo** para nao saturar revisao e integracao. Se uma frente acumular 3 tentativas falhas no mesmo problema (ou 2 strikes sem avanco estrutural), pare o loop do Builder, isole a causa ou escale para Arquiteto (`Fable`) / usuario.

---

## 2. Matriz de Roteamento de Modelos & Presets

Politica padrao (**Prioridade Antigravity**, usando cota nativa Gemini para Builders/Ops e reservando Claude CLI para Arquitetura e Revisao cruzada):

| Papel | Preset Maestri | Comando CLI (preserva session resume) | Quando usar |
|---|---|---|---|
| **Maestro / Orquestrador** | `Antigravity` (Orchestrator) | `agy` (ou `gemini-pro-orchestrator-neon`) | Quebrar demandas, gerenciar Floors, `Factory Board`, `ask --batch` e decisoes |
| **Arquiteto / Spec / Strike 2+** | `Factory Architect (Fable)` | `claude --model fable --effort high` | Decomposicao arquitetural, specs limpas, investigacao profunda e desbloqueio apos falha |
| **Builder Paralelo A** | `Factory Builder (AGY Carbon)` | `agy --model gemini-4-carbon-high` | Builders paralelos na cota nativa Gemini (casca web, core, harness) |
| **Builder Paralelo B** | `Factory Builder (AGY Carbon)` | `agy --model gemini-4-carbon-high` | Builders paralelos em Floors isolados (evitar `claude-sonnet-5-5-*` no `agy` por cota 3P reduzida) |
| **Builder Alt (cota 3P/curta)** | `Factory Builder (AGY Sonnet)` | `agy --model claude-sonnet-5-5-high` | Apenas tarefas curtas quando houver folga 3P; em caso de limite, usar `claude --model sonnet` |
| **Revisor Cruzado (Read-Only)** | `Factory Reviewer RO (Opus)` | `claude --model opus --effort high --disallowedTools Edit,Write,NotebookEdit` | Auditoria adversaria de `git diff`, contrato, arquitetura e validacao em portal |
| **Verificador / Plano (AGY)** | `Factory Verifier (AGY Neon)` | `agy --model gemini-4-neon-high --mode plan` | Segunda opiniao arquitetural, revisao read-only na cota Antigravity |
| **Integrador / Ops / Release** | `Factory Ops (AGY Flash)` | `agy --model gemini-3.8-flash-high` | `git status`, commits limpos, `floor land`, portao pos-merge e rebuild de servicos |

> **Regra de Session Resume:** nunca embrulhe o agente em scripts externos; mantenha o binario (`agy`, `claude`, `codex`) na frente com flags diretas.

---

## 3. Ciclo Fechado da Fabrica

1. **Intake & Baseline:** verificar `git status --short` no repo alvo. **Nunca** abrir worktrees (`maestri floor create`) com trabalho pendente fora do `HEAD` se os Floors precisarem dele — commitar a baseline limpa antes.
2. **Task Contract:** definir faixas com zero sobreposicao de caminhos e registrar no fichario `Software Factory` (`Factory Board` + `Factory Routing`).
3. **Floor Create:** criar 1 Floor por faixa (`maestri floor create "<Nome>" --from "<repo-abs-path>" --branch "<branch>"`).
4. **Reuse or Recruit:** rodar `maestri list` primeiro. Reutilizar quem ja cobre o papel; recrutar apenas o que falta com codinome proprio, `--preset` e `--role`.
5. **Parallel Dispatch (`--batch`):** despachar Builders em paralelo via `maestri ask --batch '{...}'`, exigindo:
   - leitura do contrato e respeito estrito ao ownership;
   - Pre-Flight Confirmation quando o contrato tiver fronteira compartilhada (secao 5);
   - `maestri floor status "..."` no inicio, em bloqueio (`--state blocked`) e na entrega (`--state review`);
   - portao objetivo executado depois da ultima edicao + commit local na branch do Floor;
   - retorno completo por `maestri ask "<Maestro>" "..."`.
6. **Cross-Family Review (Read-Only):** acionar o Revisor (`Factory Reviewer RO (Opus)` ou `Factory Verifier (AGY Neon)`) para auditar o `git diff` real da branch do Floor, evidencias do portao e, quando aplicavel, validar no portal web. Veredito: `APPROVED` ou `CHANGES REQUESTED` (arquivo:linha).
7. **Land & Post-Merge Gate:** somente com `APPROVED` (e confirmacao do usuario quando aplicavel a `floor land`), o Integrador traz a branch para o alvo, roda o portao completo pos-integracao, roda as duas trilhas de validacao (secao 7), atualiza a memoria viva (`docs/STATE.md` / `Factory Board`) com o Scorecard da onda (secao 6) e mantem `git push` sob governanca explicita do projeto.

---

## 4. Protocolo Operacional no Maestri

- **Sempre rode `maestri list` antes de `maestri recruit`** para evitar duplicar terminais.
- **Verifique onde o `Ground` aponta (`maestri floor list`):** se o `Ground` do workspace estiver em outra pasta, passe explicitamente `--dir "<caminho-real>"` em recrutas do Ground e `--from "<caminho-real>"` em `maestri floor create`.
- **Conexoes de notas e portais:** no Maestri, notas e portais conectam apenas dentro do **mesmo floor**. Mantenha o `Factory Board` conectado ao Maestro, Revisor e Integrador no Ground, e envie o contrato integral dentro do prompt para Builders em Floors isolados.
- **Docker Compose em Floors paralelos:** se o `compose.yaml` do projeto fixar `name:` (volumes `dist`/`node_modules` compartilhados), **serializar os portoes `check.sh`** entre worktrees ou isolar com `COMPOSE_PROJECT_NAME` por floor, e sempre reconstruir `dist`/servico web no Ground apos o `floor land`.
- **Nunca edite arquivos que outro agente esta modificando** e nunca confie em resumo sem conferir `git diff` e a saida do portao.

---

## 5. Gate Pre-Flight Confirmation (fronteira compartilhada)

Vale para contratos **multi-floor** em que dois ou mais Floors dependem de uma fronteira compartilhada (tipo exportado, contrato de API, formato de dados, constante, rota, esquema de teste). Antes de editar qualquer arquivo, cada Builder envia ao Maestro por `maestri ask`:

- 2 a 3 frases com a abordagem escolhida;
- as premissas que assume sobre a fronteira e os contratos que espera receber ou entregar aos outros Floors.

O Maestro confere se as premissas dos Floors batem entre si e responde `GO` ou `AJUSTAR` (com o ponto exato). O Builder so edita depois do `GO`. O gate e dispensado quando o contrato traz a tag `[skip-preflight]` (frente isolada, sem fronteira compartilhada, ou correcao trivial ja descrita no contrato). Premissa divergente descoberta depois da edicao conta como retrabalho no Scorecard.

---

## 6. Scorecard por onda (Factory Board)

Ao fechar cada onda, o Maestro registra no `Factory Board` um Scorecard de exatamente 3 linhas:

1. **Taxa de 1a tentativa:** fracao de entregas aprovadas sem `CHANGES REQUESTED`, por papel e por modelo (ex.: `Builder AGY Carbon 3/4`, `Revisor Opus 4/4`).
2. **Causa-raiz dos retrabalhos:** uma causa por retrabalho (contrato ambiguo, premissa divergente, portao rodado antes da ultima edicao, limite de cota, etc.), sem culpar o agente.
3. **1 ajuste concreto:** uma unica mudanca em skill, contrato-modelo ou roteamento para a proxima onda, com o arquivo ou preset afetado.

O ajuste da linha 3 entra no `Factory Routing` ou nesta skill antes de a proxima onda ser despachada.

---

## 7. Trilhas de validacao separadas

O portao pos-land e o aceite de uma onda rodam em duas trilhas independentes. Uma trilha verde nao compensa a outra.

| Trilha | Escopo | Como validar | Depende de ROM? |
|---|---|---|---|
| **Nucleo / ROM Deterministico** | `src/core/`, `src/original/`, replays e gabaritos de hash | `sh tools/check/check.sh` e, para paridade, `docker compose run --rm -v <pasta-da-rom>:/rom:ro check` | Gabaritos sem ROM no portao padrao; paridade quadro a quadro so com `/rom` montada somente leitura |
| **Web UX / Dogfood do jogador novo** | `web/`, tela de selecao, HUD, controles, carregamento da ROM | Playwright no portao padrao mais passagem manual no portal como um jogador que acabou de chegar: pagina limpa, `/api/rom` em `204`, ROM escolhida pela interface, escolha de personagem e primeiros segundos de jogo | **Nao.** Sem `/api/rom` e sem montar `/rom`, igual a hospedagem publica |

Regras da trilha Web UX:

- reconstruir `dist` e o servico `web` no Ground antes de testar, e confirmar `204` em `/api/rom`;
- nao usar ROM pre-carregada pelo servidor para dar o fluxo como valido; o dogfood precisa passar pelo carregamento feito pelo proprio jogador;
- registrar no relatorio qual trilha cada evidencia cobre.
