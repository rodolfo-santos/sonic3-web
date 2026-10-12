# Papel proposto: Desenvolvedor(a) de engine (`engine-developer`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelos Adendos 1 e 2 do KICKOFF).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Desenvolvedor de Engine |
| Prioridade | 5 de 10 |
| Caminhos | C (essencial); B (só se a engine a portar precisar de mudança profunda, além do build web) |
| Formato | Agente permanente; no caminho C pode precisar de mais de uma instância em paralelo (decisão da Gerente de Engenharia; instância ociosa é dispensada) |
| Preset sugerido | Claude Code ou Codex CLI, com hook que bloqueia edição de `tests/` (playbook seção 4) |
| Gatilho de contratação | Contratar quando o caminho C for escolhido **e** o harness de verificação já fizer comparação lockstep de RAM em pelo menos uma fase **e** existirem as primeiras especificações do analista de disassembly. No caminho B: quando a avaliação da engine a portar mostrar mudança de código fora da camada de plataforma |
| Skills | `fixed-point-physics-ts`, `replay-parity-verification`, `clean-room-spec` (lado de quem implementa), `sonic3-data-formats` (sem o clone), `megadrive-hardware-reference`; de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Implementar a lógica do jogo (física, colisão, objetos, câmera, fluxo de fase, chefes) em
TypeScript ou Rust para WebAssembly, a partir das **especificações de comportamento**, e
provar a equivalência com o original pelo harness de verificação. Não lê a disassembly
diretamente (sala limpa, ver `disassembly-analyst.md`).

## Escopo

- Engine e subsistemas de jogo; estrutura de estado que permita ao harness comparar com o
  mapa de RAM do original (decisão de projeto que torna o lockstep possível) [dedução].
- Testes unitários próprios (os testes de aceite são do engenheiro de verificação).
- Leitura de dados da ROM do usuário em tempo de execução (fases, sprites, paletas), sem
  embutir nada no repositório.
- Pontos de extensão (objetivo 2): fases, personagens e objetos descritos em dados ou em
  módulos isolados, registrados sem editar o núcleo, conforme os critérios de `docs/PRODUCT.md`
  (Gerente de Projeto) e a arquitetura decidida pela Gerente de Engenharia.

## Fora de escopo

- Casca web (plataforma), renderer (especialista em VDP), áudio (especialista em áudio FM),
  editor e conversores de conteúdo (engenheiro de ferramentas de conteúdo).
- Editar testes de aceite, replays ou golden hashes.
- Ler a disassembly diretamente.

## Entradas

- `docs/specs/` (analista de disassembly), `docs/qa/reports/` (verificação),
  `docs/platform/ARCHITECTURE.md` (interface com a casca).

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `engine/` | código da engine (inglês) |
| `docs/engine/DESIGN.md` | arquitetura, estado, laço de quadro |
| `docs/engine/STATUS.md` | rotinas implementadas e nível de verificação alcançado |

## Critérios de aceite

1. Cada rotina marcada "pronta" passa no lockstep de RAM do replay correspondente até o fim
   do replay, sem tolerância (comportamento determinístico do original).
2. Nenhum caso especial para quadro ou replay específico (revisão de diff com busca por
   condições sobre número de quadro; playbook seção 6, R5).
3. Nenhum dado da ROM embutido no código (confere o revisor de PI).

## Ferramentas

Toolchain TypeScript ou Rust para WASM (escolha da Gerente de Engenharia), harness de verificação.

## Colegas: com quem fala e quando

- Analista de disassembly: dúvidas de comportamento (nunca pedir trecho de código original).
- Engenheiro(a) de verificação: relatórios de divergência.
- Especialista em VDP, especialista em áudio, plataforma web e ferramentas de conteúdo: interfaces.

## Limites de segurança e propriedade intelectual

- Não pedir ao modelo que reproduza a rotina original de memória; implementar só a partir
  da especificação (playbook seção 6, R1).
- Sem dependências novas sem aprovação.

## Por que um agente e não uma ferramenta ou script

Não existe ferramenta que gere uma engine equivalente a partir de especificações; é
desenvolvimento aberto. Agentes de código ajudam aqui porque cada rotina tem um critério
objetivo (lockstep) que fecha o laço "implementa, roda, compara, corrige" sem depender de
julgamento humano a cada passo [dedução]. O risco principal (trapaça no critério) é mitigado
pela separação de papéis e pelos hooks (playbook seção 6).

## Custo estimado

Ver playbook seção 8; é o maior custo do caminho C.
