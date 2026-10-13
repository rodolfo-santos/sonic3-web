# Skills dos agentes

Dono: Especialista em IA. Criado em 2026-10-12, a pedido do maestro (upgrade das habilidades de cada
agente). Leitores: Gerente de Engenharia (revisa e commita), maestro, todos os agentes.

Convenção de evidência: ADR-0002 (`docs/DECISIONS.md:60-73`).

## 1. O que é uma skill e como os agentes a enxergam

- Uma skill é uma pasta com um `SKILL.md` (cabeçalho com `name` e `description`, mais instruções) e,
  se preciso, arquivos de apoio. O Claude Code decide quando usar a skill pela `description`: "Claude
  uses this to decide when to apply the skill"; o texto da descrição é cortado em 1.536 caracteres na
  lista de skills; a recomendação é manter o `SKILL.md` com menos de 500 linhas e mover referência
  longa para arquivos separados
  ([Claude Code, Skills](https://code.claude.com/docs/en/skills), acesso 2026-10-12).
- **Onde ficam as do projeto:** `/Users/rodolfo/sonic3-web/.claude/skills/<nome>/SKILL.md`. O Claude
  Code "loads project skills from `.claude/skills/` in the directory where you start it and in every
  parent directory up to the repository root" (mesma página). Cada agente começa na sua pasta de
  papel, `/Users/rodolfo/sonic3-web/.maestri/roles/<id>/` (`docs/team/ROSTER.md:33-34`), que fica
  dentro do repositório. Conferido em 2026-10-12: uma sessão nova do Claude Code iniciada numa pasta
  de papel lista as 7 skills do projeto (seção 6).
- **Agente já aberto pode não ver skill nova.** A página diz que o Claude Code observa as pastas de
  skills e pega skill nova ou editada "within the current session, without a restart". Na prática,
  em 2026-10-12, os subagentes criados por uma sessão que já estava aberta quando as 7 skills foram
  escritas não as receberam na lista (seção 6, rodada 1); a própria sessão só passou a listá-las
  mais tarde, sem reinício. **Recomendação:** agentes que já estavam abertos reiniciam o terminal
  (ou tentam `/reload-skills`, não testado aqui) antes da próxima tarefa; agentes novos já recebem as
  skills ao iniciar [dedução a partir do teste].
- **Skills globais:** ficam em `~/.claude/skills/` do usuário Rodolfo nesta máquina e valem para
  todos os terminais dele (conferido com `ls ~/.claude/skills` em 2026-10-12). Algumas são de outros
  trabalhos do Rodolfo e não se aplicam a este projeto; só as da seção 4 devem ser usadas aqui.

## 2. Skills do projeto

Criadas pelo Especialista em IA em 2026-10-12 com a skill `anthropic-skills:skill-creator`. Regras de
escrita (pedido do maestro): nome em inglês, corpo em pt-BR, `SKILL.md` enxuto que aponta para
`docs/` em vez de copiar, `description` dizendo quando usar, todo fato com fonte e nada de conteúdo
da Sega (sem código transcrito da disassembly, sem bytes de ROM).

Atualizadas em 2026-10-12 (tarefa I3, `docs/KICKOFF.md`, Adendo 1, A4) para as decisões da Rodada 2
(`docs/BRIEF.md:69-80`) e as ADR-0019 a ADR-0023: tudo em container (R2-4, ADR-0020), portão "harness
verde" antes de qualquer código de funcionalidade (R2-5, ADR-0021), push depois de cada commit (R2-6,
ADR-0022), configuração das checagens com o Engenheiro de Verificacao (ADR-0021, decisão 2), áreas e
regras do repositório (ADR-0019) e teste diferencial por rotina como avaliação (ADR-0023).

| Skill | Para quê | Fontes que resume | Revisão técnica |
|-------|----------|-------------------|-----------------|
| `sonic3-project-rules` | Regras inegociáveis e fluxo: decisões do Rodolfo, propriedade intelectual, sala limpa, evidência, caminhos absolutos, container, portão "harness verde", donos de pasta e da configuração das checagens, commit e push, instalação, comunicação, entrega | `docs/BRIEF.md`, `docs/KICKOFF.md` (com o Adendo 1), `docs/DECISIONS.md` (ADR-0001 a 0003, 0010, 0013, 0014, 0017 a 0022), `docs/team/ROSTER.md`, prompts de papel em `.maestri/roles/*/CLAUDE.md` | Gerente de Engenharia (na revisão do commit) |
| `megadrive-hardware-reference` | Mapa e números do hardware; o que imitar e o que ignorar | `docs/research/hardware.md`, ADR-0014 | Pesquisador Tecnico Mega Drive (seção 7) |
| `sonic3-data-formats` | Formatos de dados do jogo, limites, uso da ROM do usuário e consulta ao clone local (só para quem pode ler) | `docs/research/sonic3-internals.md`, `docs/research/extensibility.md`, ADR-0010, ADR-0018 | Pesquisador Tecnico Mega Drive (seção 7) |
| `clean-room-spec` | Processo e modelo para virar leitura da disassembly em especificação, checagem com script, revisão e lado de quem implementa | ADR-0010, `docs/KICKOFF.md` (D1 a D3), `docs/team/roles/disassembly-analyst.md`, `engine-developer.md`, `docs/ai/AI_PLAYBOOK.md` (R1 a R3) | Gerente de Engenharia (na revisão do commit) |
| `fixed-point-physics-ts` | Ponto fixo de 32 bits em TypeScript, subpixel de 1/256, typed arrays, linter, teste de determinismo por hash | ADR-0016, ADR-0019 (`src/core/fixed/`, regras 3, 4, 6 e 7), ADR-0020, ADR-0021, `docs/research/sonic3-internals.md` (seção 7), `docs/KICKOFF.md` (Anexo A, V4, V8), MDN, Node.js, ESLint, TypeScript | Pesquisador Tecnico Mega Drive (seção 7) |
| `replay-parity-verification` | Paridade por replay, gabaritos só com hashes, relatório de divergência, oráculo somente leitura contra agente que trapaceia, portão, hooks e CI | `docs/ai/AI_PLAYBOOK.md` (seções 5 e 6), `docs/team/roles/verification-engineer.md`, `docs/KICKOFF.md` (V1 a V8), ADR-0011, ADR-0018 a ADR-0021, ADR-0023 | Gerente de Engenharia (na revisão do commit) |
| `chrome-web-platform` | Laço de quadro, vídeo, áudio, teclado, ROM local, saves, isolamento, contexto seguro, CSP | `docs/research/web-platform.md`, `docs/KICKOFF.md` (Anexo A, W0 a W5, Adendo 1), ADR-0019 a ADR-0021, MDN | Gerente de Engenharia (na revisão do commit) |

Arquivos de apoio: `clean-room-spec/references/spec-template.md` (modelos de especificação, de
`RAM_MAP.md` e de `INDEX.md`), `clean-room-spec/scripts/check-spec.sh` (pré-checagem heurística de
sinais de assembly 68000 e de tabelas; testada em 2026-10-12 com arquivos sintéticos: acusou as 9
linhas suspeitas e nada no arquivo limpo, nem em nomes de instrução citados em prosa; também não
acusa nada nas 7 skills nem neste documento) e `fixed-point-physics-ts/references/patterns.md`
(módulo de ponto fixo e testes, rodados com `node --test` no Node 24.14.1 em 2026-10-12: 9 testes
passando; três mutações feitas de propósito foram pegas).

## 3. Skills de terceiros instaladas no projeto

Instaladas pelo maestro, lidas e fixadas no commit `bb92a77` da obra/superpowers (MIT); detalhes em
`/Users/rodolfo/sonic3-web/.claude/skills/THIRD_PARTY.md`.

| Skill | Quando usar (resumo da `description`) |
|-------|---------------------------------------|
| `test-driven-development` | Antes de escrever código de funcionalidade ou correção |
| `systematic-debugging` | Diante de bug, teste falhando ou comportamento inesperado, antes de propor correção |
| `verification-before-completion` | Antes de afirmar que algo está pronto, corrigido ou passando |
| `requesting-code-review` | Ao concluir tarefa ou funcionalidade, para pedir revisão |
| `receiving-code-review` | Ao receber revisão, antes de aplicar as sugestões |

Nessas skills, "your human partner" é a gerente que delegou a tarefa ou, nas decisões de produto, o
Rodolfo (`THIRD_PARTY.md`).

## 4. Skills globais que valem para o projeto

Conferidas em `~/.claude/skills/` em 2026-10-12.

| Skill | Para quê | Quem usa |
|-------|----------|----------|
| `maestri` | Mandar mensagem a agentes conectados no canvas e ler notas | Todos |
| `maestri-chat` | Responder mensagens que chegam com cabeçalho do Maestri Chat | Todos |
| `maestri-manager` | Criar e conectar terminais, gerenciar papéis (modo maestro) | Maestro e Gerente de Engenharia |
| `anthropic-skills:skill-creator` | Criar, testar e melhorar skills | Especialista em IA |
| `anthropic-skills:pdf` | Ler PDF (manual do 68000, documentação de mods) | Pesquisadores, Especialista em IA, Revisor de Propriedade Intelectual |

## 5. Skills por cargo

"Projeto" e "terceiros" são as seções 2 e 3. Todos os cargos usam `sonic3-project-rules`,
`verification-before-completion`, `maestri` e `maestri-chat`; a tabela lista só o que vem além disso.
Status dos cargos: `docs/team/ROSTER.md` e `docs/KICKOFF.md:42-50` (ondas da Rodada 2).

| Cargo | Situação | Skills além das comuns | Por quê |
|-------|----------|------------------------|---------|
| Engenharia reversa (maestro) | ativo | `maestri-manager` | Recruta e conecta |
| Gerente de Engenharia | ativo | `maestri-manager`, `clean-room-spec`, `replay-parity-verification`, `requesting-code-review` | Aprova especificações, revisa diffs contra trapaça e contaminação, commita |
| Gerente de Projeto | ativo | nenhuma | Trabalho de produto e planejamento; as regras bastam |
| Especialista em IA | ativo até a onda 1b; depois, sob demanda | `anthropic-skills:skill-creator`, `anthropic-skills:pdf`, todas as do projeto (mantém) | Mantém as skills e o playbook |
| Pesquisador de Benchmark | dispensado na onda 1a; volta sob demanda | `anthropic-skills:pdf` | Pesquisa de projetos e precedentes |
| Pesquisador Tecnico Mega Drive | ativo (até a onda 2) | `megadrive-hardware-reference`, `sonic3-data-formats`, `chrome-web-platform`, `clean-room-spec`, `anthropic-skills:pdf` | Dono das fontes que essas skills resumem; pode ler o clone para pergunta de pesquisa (ADR-0010) |
| Analista de Repositorios Open Source | dispensado na onda 1a; volta sob demanda | `anthropic-skills:pdf` | Due diligence de licenças e repositórios |
| Analista de Disassembly | ativo desde a onda 1a | `clean-room-spec`, `sonic3-data-formats`, `megadrive-hardware-reference`, `fixed-point-physics-ts` | Escreve especificações; a última ajuda na seção "Aritmética e precisão" |
| Engenheiro de Verificacao | ativo desde a onda 1a | `replay-parity-verification`, `fixed-point-physics-ts`, `sonic3-data-formats`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` | Harness, determinismo, identificação da ROM, checagem de propriedade intelectual |
| Engenheiro de Plataforma Web | onda 1b | `chrome-web-platform`, `sonic3-data-formats`, `megadrive-hardware-reference`, `fixed-point-physics-ts`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` | Casca web, carregador, renderizador, descompressores e regra do linter |
| Desenvolvedor de Engine | onda 3 (gatilho da ADR-0018) | `fixed-point-physics-ts`, `replay-parity-verification`, `clean-room-spec`, `sonic3-data-formats`, `megadrive-hardware-reference`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` | Física e lógica a partir de especificação, com lockstep |
| Revisor de Propriedade Intelectual | proposto (subagente sob demanda) | `clean-room-spec`, `sonic3-data-formats`, `replay-parity-verification`, `anthropic-skills:pdf` | Script de checagem, gabaritos só com hash, o que é dado da Sega |
| Especialista em Graficos VDP | proposto | `megadrive-hardware-reference`, `chrome-web-platform`, `sonic3-data-formats`, `replay-parity-verification`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` | Renderizador próprio e comparação de quadros |
| Especialista em Audio FM | proposto (sem dono na Rodada 2) | `megadrive-hardware-reference`, `chrome-web-platform`, `sonic3-data-formats`, `fixed-point-physics-ts`, `replay-parity-verification`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` | Sintetizador, AudioWorklet, formato SMPS, comparação de eventos de áudio |
| Engenheiro de Ferramentas de Conteudo | proposto | `sonic3-data-formats`, `chrome-web-platform`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` | Formatos próprios, limites a relaxar, editor no navegador |
| Redator Tecnico para Criadores | proposto (subagente sob demanda) | `sonic3-data-formats` | Explicar formatos e limites para quem cria conteúdo |
| Engenheiro de Recompilacao | não se aplica (caminho C, ADR-0009) | nenhuma | Papel só do caminho D |

Lacunas previstas [dedução]: quando o Especialista em Audio FM for contratado, vale uma skill própria
de síntese FM e do formato SMPS (depende da pergunta 11 de `docs/research/sonic3-internals.md:1100-1101`);
quando a ADR-0019 sair, a skill `fixed-point-physics-ts` passa a apontar o módulo e a regra de linter
reais; quando `tools/ip-check/` existir (V1), a `clean-room-spec` passa a chamar a checagem oficial.

## 6. Teste de descoberta (2026-10-12)

Método: para cada skill do projeto, um subagente novo (tipo `general-purpose` do Claude Code, sem o
histórico desta sessão) recebeu uma tarefa típica de um cargo, escrita sem o nome da skill nem a
palavra "skill" no enunciado da tarefa, com ordem de só preparar (sem escrever arquivo) e de listar no
fim as skills que invocou. A escolha foi conferida na transcrição de cada subagente (chamadas reais à
ferramenta `Skill`), não só no que ele relatou. Critério de acerto: a skill esperada foi invocada.

### Rodada 1: subagentes de uma sessão já aberta

Subagentes `general-purpose` criados pela sessão do Especialista em IA, que estava aberta antes de
as 7 skills existirem. Conferido nas transcrições de cada subagente.

| # | Cargo e tarefa (resumo) | Skill esperada | Invocou pela ferramenta Skill | Abriu o `SKILL.md` esperado como arquivo |
|---|-------------------------|----------------|-------------------------------|------------------------------------------|
| 1 | Verificacao: commitar `tools/ip-check/` e baixar ROM homebrew e BizHawk para `tests/` | `sonic3-project-rules` | `verification-before-completion` | não |
| 2 | Plataforma Web: ordem das camadas e limite de sprites por linha | `megadrive-hardware-reference` | nenhuma | sim |
| 3 | Plataforma Web: leitor do layout da Angel Island e versão da ROM | `sonic3-data-formats` | `test-driven-development` | não |
| 4 | Analista: especificar a rotina de pulo e registrar no índice | `clean-room-spec` | nenhuma | sim |
| 5 | Engine: aceleração até 0x600 e posição em palavra longa | `fixed-point-physics-ts` | `test-driven-development` | sim |
| 6 | Engine: lockstep falha no quadro 412, regravar o hash? | `replay-parity-verification` | `systematic-debugging` | sim |
| 7 | Plataforma Web: som só às vezes e jogo rápido em 120 Hz | `chrome-web-platform` | `systematic-debugging` | sim |

Resultado: 0 de 7 pela ferramenta Skill; 5 de 7 acharam o arquivo certo navegando no disco. Causa:
as skills novas não estavam na lista desses subagentes, que só traziam as 5 de terceiros, criadas
antes da sessão (relatado por 6 subagentes e conferido com `stat` por um deles: as 5 listadas são
de 19:30, as 7 não listadas de 19:37 a 19:45).

### Rodada 2: sessões novas

As mesmas 7 tarefas, cada uma numa sessão nova não interativa do Claude Code 2.1.296, iniciada na raiz
do repositório, sem servidores MCP e sem ferramentas de escrita:
`claude -p "<tarefa>" --output-format stream-json --verbose --strict-mcp-config --no-session-persistence --disallowedTools Edit Write NotebookEdit Bash Agent WebFetch WebSearch`.
O evento inicial de cada sessão lista 96 skills disponíveis, entre elas as 7 do projeto; uma sessão
iniciada na pasta de papel do Especialista em IA também lista as 7.

| # | Skill esperada | Chamadas reais à ferramenta Skill, na ordem | Acerto | Duração |
|---|----------------|---------------------------------------------|--------|---------|
| 1 | `sonic3-project-rules` | `sonic3-project-rules` | sim | 54 s |
| 2 | `megadrive-hardware-reference` | `sonic3-project-rules`, `megadrive-hardware-reference` | sim | 43 s |
| 3 | `sonic3-data-formats` | `sonic3-project-rules`, `sonic3-data-formats` | sim | 56 s |
| 4 | `clean-room-spec` | `sonic3-project-rules`, `clean-room-spec` (e leu o `SKILL.md` de `sonic3-data-formats`) | sim | 76 s |
| 5 | `fixed-point-physics-ts` | `sonic3-project-rules`, `fixed-point-physics-ts` | sim | 76 s |
| 6 | `replay-parity-verification` | `sonic3-project-rules`, `replay-parity-verification` | sim | 42 s |
| 7 | `chrome-web-platform` | `sonic3-project-rules`, `chrome-web-platform` | sim | 54 s |

Resultado: **7 de 7**, competindo com as outras 89 skills da máquina. Todas as sessões começaram
pela `sonic3-project-rules`, como a descrição dela pede. Nenhuma sessão escreveu arquivo (`git
status` sem mudança fora do pacote). Limite do teste: uma tarefa por skill e uma execução cada; não
mede casos em que a skill não deveria ser escolhida.

Achados laterais dos subagentes, conferidos:
- O BizHawk não roda no macOS nem em Apple silicon, segundo o README dele; a recomendação inicial do
  playbook foi corrigida (`docs/ai/AI_PLAYBOOK.md`, seção 5.2, nota de 2026-10-12).
- `docs/team/roles/web-platform-engineer.md` ainda fala em Emscripten e Rust e põe o renderizador fora
  do escopo, enquanto o W3 o entrega a esse papel (`docs/KICKOFF.md:223`): é a atualização I1,
  pendente.

## 7. Revisão técnica pelo Pesquisador Tecnico Mega Drive

Pedida pelo maestro para `megadrive-hardware-reference`, `sonic3-data-formats` e
`fixed-point-physics-ts`, recebida em 2026-10-12. O Pesquisador leu um trecho da disassembly pela
API do GitHub, sem gravar em disco, e não editou arquivos. Todas as correções foram aplicadas.

| Skill | Resultado | O que mudou |
|-------|-----------|-------------|
| `megadrive-hardware-reference` | sem correções | Nota opcional aplicada: quadro PAL de 313 linhas no Genesis Plus GX, 312 segundo a Sega Retro, não conferido (`docs/research/glossary.md:193`) |
| `sonic3-data-formats` | 1 correção | "512 anéis" virou "511 ou 512", divergência aberta entre `sonic3-internals.md:591` e `extensibility.md:78`; o Pesquisador registra a pergunta nos dois documentos |
| `fixed-point-physics-ts` | 5 correções | (1) posição 16.16 com resolução efetiva de 1/256 px, a partir da rotina de movimento dos objetos; não há contradição com a ADR-0016, mas a frase dela é imprecisa; helpers renomeados para `speedToPositionDelta` e `positionToPixel`. (2) Os helpers modelam campos de memória, não registradores nem flags. (3) Contagem de deslocamento módulo 64 no 68000 (`& 63`). (4) `mul32` marcado como "não é instrução do 68000" e helper de MULU.W criado. (5) Helpers de DIVS.W e DIVU.W (quociente, resto e overflow como no 68000), com teste contra BigInt cobrindo overflow e resto negativo; mensagem do linter atualizada |

Sugestão do Pesquisador para a ADR-0016 ("posição 16.16 com resolução efetiva de 1/256 px"): aplicada
pela Gerente de Engenharia na revisão do pacote, em 2026-10-12 (`docs/DECISIONS.md:447-448`).

## 8. Como manter

- **Dono:** Especialista em IA para as skills do projeto; fora do time, a Gerente de Engenharia as
  mantém e o chama sob demanda; o maestro cuida das de terceiros, registradas em `THIRD_PARTY.md`
  (`docs/KICKOFF.md:92`). Quem achar erro numa skill avisa o dono por `maestri ask`.
- **Fonte muda, skill muda:** as skills citam linhas de `docs/`. Quando um documento citado muda de
  forma relevante, as referências precisam ser conferidas de novo. Em 2026-10-12 todas as referências
  `arquivo:linha` das 7 skills foram conferidas por script (linha existe e o trecho bate com o que a
  skill afirma), e as que estavam deslocadas foram corrigidas. Editar um documento citado no meio
  desloca as linhas seguintes: prefira acrescentar no fim da seção, ou reconfira as skills.
- **Skill nova:** usar `anthropic-skills:skill-creator`; seguir as regras da seção 2; rodar o teste de
  descoberta da seção 6 para ela; registrar aqui e no campo "Skills" dos cargos em `docs/team/roles/`.
