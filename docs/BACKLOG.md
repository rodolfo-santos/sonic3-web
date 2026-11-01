# Backlog

Dono: Gerente de Projeto. Versão 0.16, 2026-10-26.

Cada item tem cargo responsável, critério de aceite e dependências. Requisitos (`JOG`, `EXT`,
`REG`) estão no `docs/PRODUCT.md`; marcos (`M`) e o portão H no `docs/ROADMAP.md`; decisões
(`ADR`) no `docs/DECISIONS.md`; decisões do Rodolfo em `docs/BRIEF.md:50-67` (Rodada 1) e
`docs/BRIEF.md:69-80` (Rodada 2); tarefas `V`, `W`, `D`, `T`, `E`, `G`, `I` e `P` no
`docs/KICKOFF.md`, seção 5 e Adendo 1.

**Prioridade:** P0 = bloqueia o próximo marco; P1 = necessário na fase; P2 = pode esperar.
**Sem ROM:** sim = fecha sem ROM; parcial = aceite provisório com dados sintéticos, aceite final
com a ROM (a ROM existe desde 2026-10-17, B-00 feito; dependências "final: B-00" ficam atendidas); não = bloqueado até a cópia existir (`docs/PRODUCT.md`, seção 9.1; ADR-0018).
**Portão H (ADR-0021):** nenhum código de engine ou de funcionalidade antes de o harness estar
verde (`docs/BRIEF.md:77`). Situação em 2026-10-17: **aberto** (`docs/DECISIONS.md:590-591`; `docs/KICKOFF.md:460-470`; commit `33d9b97`).
**Ambiente:** tudo roda em container (ADR-0020); push para o GitHub privado depois de cada
commit, feito pela Gerente de Engenharia (ADR-0022).
Cargos marcados "(proposto)" ainda não foram contratados (`docs/team/ROSTER.md`); a contratação é
da Gerente de Engenharia, com até 6 agentes em paralelo (ADR-0017).
**Referências para quem implementar:** o que estudar por requisito (sem copiar código) está na
tabela da seção 5 do `docs/reuse/CANDIDATES.md`.

## ROM (bloqueio encerrado em 2026-10-17)

O portão H já está aberto (B-45). Os aceites finais que dependiam da ROM ainda precisam das implementações e do emulador de testes, cuja lista precisa da aprovação do Rodolfo (B-10, parte 2) (`docs/PRODUCT.md`, seção 9.1).

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Status em 2026-10-24 |
|----|------|------|-------------|--------------------|-----------|----------------------|
| B-00 | P0 | Ter uma cópia da ROM combinada Sonic 3 & Knuckles no Mac de referência | Rodolfo | A cópia está fora do repositório, numa das duas formas; o hash foi calculado localmente e só o hash foi registrado (ADR-0001) | B-34 | **feito em 2026-10-17:** imagem única de 4.194.304 bytes em `/Users/rodolfo/sonic3-rom/`, somente leitura; SHA-1 `cfbf98c36c776677290a872547ac47c53d2761d6`, igual ao público; conferida pelo maestro; veio da pasta Downloads do Rodolfo, e a procedência é decisão e responsabilidade dele (`docs/PRODUCT.md`, seção 9.1) |
| B-34 | P0 | T1: como obter no Brasil uma cópia legal da ROM combinada e em que forma ela vem | Pesquisador Tecnico Mega Drive | Critério do T1 (`docs/KICKOFF.md`, seção 5): só vias legais e fontes oficiais, nenhum site de download de ROM (`docs/BRIEF.md:98-99`); base legal de cópia de salvaguarda marcada como "não é parecer jurídico"; resultado em `docs/research/rom-acquisition.md`, entregue ao Rodolfo | nenhuma | **feito** (`84f55f7`, `docs/research/rom-acquisition.md`); levar ao Rodolfo (P3) |
| B-35 | P1 | T2: como as zonas do Sonic 3 se comportam no jogo combinado (referência de paridade) | Pesquisador Tecnico Mega Drive | Pergunta da seção 10 do `docs/PRODUCT.md` respondida com fonte; impacto no JOG-09 e no JOG-10 registrado | nenhuma | **feito**: referência é o S3&K (`docs/research/rom-acquisition.md:216-220`) |
| B-41 | P1 | T3: identificação da imagem combinada por metadado público (tamanho, checksum do cabeçalho, hash) | Pesquisador Tecnico Mega Drive | Dados para o pré-cadastro de hashes do carregador (B-16), com fonte | nenhuma | **feito** (`docs/research/rom-acquisition.md`, seção 3) |

## Fase 0 (concluída)

| Id | Item | Responsável | Status |
|----|------|-------------|--------|
| B-01 | Benchmark de recriações com extensibilidade | Pesquisador de Benchmark | feito |
| B-02 | Base técnica (`docs/research/`) | Pesquisador Tecnico Mega Drive | feito |
| B-03 | Playbook de IA | Especialista em IA | feito |
| B-04 | ROSTER e papéis sem caminho A e sem limite de 8 | Especialista em IA | feito |
| B-05 | `docs/PRODUCT.md` | Gerente de Projeto | feito (v0.5, com as decisões do Rodolfo) |
| B-06 | `docs/CONSOLIDATED.md` | Gerente de Engenharia | feito |
| B-07 | Pacote de decisão para o Rodolfo | Gerente de Projeto e Gerente de Engenharia | feito: decidido em `docs/BRIEF.md:50-67` |
| B-08 | Revisão técnica do roadmap | Gerente de Engenharia | feito |
| B-09 | Commit local da Rodada 1 | Gerente de Engenharia | feito (commits `e223d1b` e `1d81c84`, `git log`) |
| B-36 | Registrar as decisões do Rodolfo nas ADRs | Gerente de Engenharia | feito (`docs/DECISIONS.md:23-37`) |

## Fase 1: time (ondas, `docs/KICKOFF.md`, seção 3)

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Status em 2026-10-24 |
|----|------|------|-------------|--------------------|-----------|----------------------|
| B-12 | P0 | Onda 1a: contratar Engenheiro de Verificacao e Analista de Disassembly; dispensar Analista de Repositorios Open Source e Pesquisador de Benchmark | Gerente de Engenharia | Gatilhos em `docs/team/roles/`; ROSTER atualizado; Rodolfo avisado | `docs/BRIEF.md:79` (onda 1a liberada) | **feito** (commit `93feb0f`; `docs/team/ROSTER.md:10`, `:12`) |
| B-13 | P0 | Onda 1b: contratar Engenheiro de Plataforma Web; dispensar Especialista em IA | Gerente de Engenharia | Gatilho de `docs/team/roles/web-platform-engineer.md`; ROSTER atualizado | B-50 (I1 a I3 entregues) | **feito** (commit `09b11f2`) |
| B-14 | P0 | Onda 3: contratar Desenvolvedor de Engine | Gerente de Engenharia | Gatilho da ADR-0018, regra 4: (a) esqueleto M1.7 aceito, (b) pelo menos 5 especificações aprovadas, (c) vaga no teto de 6 e (d) harness verde (`docs/DECISIONS.md:526-529`) | M1.7 aceito, B-37, B-45; onda 2 (feita, `29222c1`) | **feito em 2026-10-17 (contratado na onda 3)**: gatilho da ADR-0018 (regra 4) atendido com (a) M1.7 aceito (`33d9b97`), (b) 5 de 5 especificações aprovadas e publicadas até `2e4ab08` (`docs/specs/INDEX.md:275-287`, `:294-295`), (c) vaga no teto de 6 (`29222c1`) e (d) portão H aberto (`33d9b97`); `Desenvolvedor de Engine` em operação (6 de 6 agentes ativos no teto da ADR-0017) |
| B-50 | P1 | I1 a I3: atualizar papéis, ROSTER e skills do projeto para as ADR-0009 a ADR-0023 (container, portão, push) | Especialista em IA | Mudanças só em `docs/team/` e nas skills; nenhuma contradição com as ADRs; citações reconferidas | nenhuma | **feito** (commit `b1735a3`) |

## Fase 1: antes do portão H (harness)

Sequência originalmente prevista no Adendo 1, A3: G2 (ADR-0019), V0, V8, V1, V2, V4 e V7.
A abertura foi registrada pela Gerente de Engenharia com V0, V8, V2 e V4 no A9
(`docs/KICKOFF.md:460-465`; `33d9b97`). V7 foi publicado em `207562c` e `a28279a`, com execução remota verde confirmada no GitHub Actions (run `39039594711`, `docs/KICKOFF.md:509-510`).

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco | Status em 2026-10-24 |
|----|------|------|-------------|--------------------|---------|-----------|-------|----------------------|
| B-15 | P0 | G2: ADR-0019, arquitetura do repositório (pastas, regra de dependências, tipo único de ponto fixo, sem alocação no laço do quadro, onde ficam testes protegidos e gabaritos) | Gerente de Engenharia | ADR aceita, ouvido o Engenheiro de Plataforma Web | sim | B-36 | M1.7 | feito (`5cb6054`; ADR-0019 v2 em `84788a1`) |
| B-42 | P0 | V0: ambiente Docker e Compose com as duas imagens fixadas por digest; pnpm dentro do container; só os pacotes do Anexo A | Engenheiro de Verificacao | Sobe com um comando, documentado em `docs/qa/VERIFICATION.md`; dependências fora da pasta do Mac (ADR-0020) | sim | `docs/BRIEF.md:73`, `:76` | M1.1, portão (a) | feito (`675f08e`; `docs/qa/proofs/2026-10-12-v0-environment.md`) |
| B-43 | P0 | V8: comando único de checagem (`tsc`, ESLint, dependency-cruiser, checagem de propriedade intelectual, `node --test`), com a estrutura de pastas e as regras da ADR-0019 e a regra do ponto fixo | Engenheiro de Verificacao | Termina com erro se qualquer etapa falhar; cada etapa provada com erro injetado e saída em `docs/qa/` | sim | B-15, B-42 | M1.1, M1.7, portão (b) | **feito** (`cf979f6`; correções das provas em `455427a`; aceito no A9, `33d9b97`) |
| B-11 | P0 | V1: checagem de propriedade intelectual, como etapa do V8 | Engenheiro de Verificacao | Critério do REG-01: bloqueia cabeçalho de ROM, imagem ou áudio em pasta de testes, tabela numérica longa, texto com cara de assembly 68000 e binário grande, com arquivos sintéticos; deixa passar código comum | sim | B-43 | M1.1, portão (b) | feito (`675f08e`; `docs/qa/proofs/2026-10-12-v1-ip-check.md`) |
| B-44 | P0 | V2: hook `pre-commit` do git que roda o comando único, e hooks do Claude Code (implementador não edita gabaritos, harness nem configuração; lado limpo não lê `.scratch/clones/`) | Engenheiro de Verificacao propõe e testa; Gerente de Engenharia aplica | Cada bloqueio provado com tentativa injetada | sim | B-43 | M1.1, portão (c) | **feito** (`455427a`; hook aplicado no clone da Gerente de Engenharia e provas aceitas no A9, `33d9b97`) |
| B-20 | P0 | V4 e V3: esqueleto de replay determinístico e `docs/qa/VERIFICATION.md` | Engenheiro de Verificacao | Mesmo replay, mesmos hashes por quadro; divergência injetada no quadro N aparece no quadro N; estratégia em dois tempos documentada | parcial | B-43 | M1.6, portão (d) | V3 documentado e V4 **feito** (`b588105`; provas aceitas no A9, `33d9b97`); comparação com o original ainda depende de V5 |
| B-46 | P0 | V7: CI no GitHub Actions com o mesmo comando único e as mesmas imagens | Engenheiro de Verificacao | Termos da ADR-0021, decisão 3: só a parte sem ROM, permissão só de leitura, sem segredos, ações fixadas por SHA, tempo máximo por job | sim | B-43 | complemento do harness | **feito** (`207562c` e `a28279a`): 11/11 provas locais V7 (`docs/qa/proofs/2026-10-17-v7-ci.md:3-6`), prova de permissão do volume `dist` em Linux (`docs/qa/proofs/2026-10-17-ci-dist-permissions.md:3-25`) e execução remota verde confirmada no GitHub Actions (run `39039594711`, `docs/KICKOFF.md:509-510`) |
| B-45 | P0 | G8: conferir as provas e abrir o portão H na ADR-0021 | Gerente de Engenharia | Provas de (a) a (d) conferidas; ADR-0021 atualizada para "portão aberto", conforme abertura no A9 (`docs/KICKOFF.md:460-465`); CI acompanhado separadamente em B-46 | sim | B-42, B-43, B-11, B-44, B-20 | portão | **feito**, aberto pela Gerente de Engenharia em 2026-10-17 (`33d9b97`; `docs/DECISIONS.md:590-591`) |
| B-10 | P0 | Lista de ferramentas: parte 1 (toolchain do Anexo A) e parte 2 (V5, emulador de testes com versão, origem, hash, licença e se roda em container ou só no Mac) | Gerente de Engenharia (G1, G5); Engenheiro de Verificacao (V5) | Parte 1 aprovada (`docs/BRIEF.md:73`); parte 2 aprovada pela Gerente de Engenharia por delegação de autonomia do Rodolfo; instalação no container liberada; a ROM já existe (ADR-0011) | sim | B-00 para instalar | M1.1 | parte 1 aprovada (`docs/BRIEF.md:73`); **parte 2 (V5) entregue** pelo `Engenheiro de Verificacao #2` em `docs/qa/EMULATOR_LIST.md`, acolhida pela Gerente de Engenharia e commitada em `2b96bbe` |

## Fase 1: sem esperar o portão

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco | Status em 2026-10-24 |
|----|------|------|-------------|--------------------|---------|-----------|-------|----------------------|
| B-37 | P0 | D1 a D3: clone parcial, inventário de rotinas e especificações (identificação da ROM combinada, compressão, formatos de fase da Angel Island, `RAM_MAP.md` inicial, 5 primeiras rotinas de física) | Analista de Disassembly | Critérios 1, 2 e 4 de `docs/team/roles/disassembly-analyst.md`; nenhum código colado; vetores sintéticos escritos à mão; **clone parcial** sem blobs, só `*.asm` e documentação, commit fixo, em `.scratch/clones/` (ADR-0010; `docs/BRIEF.md:93-99`) | sim | onda 1a (feita) | M1.2, M1.3, M1.6 | **feito (12 de 12 especificações aprovadas e commitadas em `2b96bbe`)**: D1 e D2 feitos (`25636f8`); identificação, mapa combinado e `RAM_MAP.md` commitados em `b588105`; parâmetros de física aprovados no A9 (`33d9b97`); compressão D3 (b) aprovada e publicada em `2e4ab08`; **formatos de fase D3 (c) e rotinas de física D3 (e) formalmente aprovadas pela Gerente de Engenharia e commitadas em `2b96bbe`** (`docs/specs/INDEX.md:289-301`, `docs/specs/level/`, `docs/specs/player/`) |
| B-47 | P1 | Desenho da casca e das interfaces em `docs/platform/ARCHITECTURE.md`, sem código; contribuição para a ADR-0019 | Engenheiro de Plataforma Web (onda 1b executada) | Documento revisado pela Gerente de Engenharia | sim | B-13 | M1.2 a M1.5 | feito (`84788a1`) |
| B-48 | P2 | V6: avaliar o teste diferencial por rotina com um núcleo 68000 usado só em teste | Engenheiro de Verificacao | Candidatos, licença, como montar o estado a partir do `RAM_MAP.md`, sala limpa e custo; nada instalado (ADR-0023) | sim | B-37 (`RAM_MAP.md`) | M1.6 | **feito**: avaliação V6 entregue pelo `Engenheiro de Verificacao #2` em `docs/qa/DIFFERENTIAL_TESTING_EVAL.md` e commitada em `2b96bbe` |

## Fase 1: depois do portão H

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco | Status em 2026-10-24 |
|----|------|------|-------------|--------------------|---------|-----------|-------|----------------------|
| B-21 | P0 | W1: servidor local nosso e página mínima no Chrome, sobre a estrutura do V8 | Engenheiro de Plataforma Web | EXT-01, EXT-02 (linter), REG-06; página abre no Chrome | sim | B-45, B-13 | M1.7 (aceito no A9) | **publicado em `207562c` e verificado automaticamente**: 57/57 testes Node e 5/5 Chromium (`docs/qa/proofs/2026-10-17-w1-web.md:19`); Gerente de Engenharia confirmou HTTP 200 no Mac em `http://127.0.0.1:8080` em 2026-10-17; aceite visual manual no Chrome do Mac pendente |
| B-16 | P0 | W2: carregar e validar a ROM localmente | Engenheiro de Plataforma Web | Provisório: JOG-01, JOG-02, REG-04 com arquivos sintéticos, as duas formas de cópia, teste no navegador do container do Playwright; hashes pré-cadastrados. Final: cópia real do Rodolfo | parcial | B-45, B-41, B-37 (D3 a); final: B-00 | M1.2 | **aceite provisório de M1.2 concedido e publicado em `2e4ab08`**: implementação (`src/original/rom.ts`, `web/rom/load.ts`, `web/main.ts`, `docs/platform/W2.md`) e prova em `docs/qa/proofs/2026-10-17-w2-rom.md` (65/65 Node, 12/12 Chromium sem rede, 60 s de privacidade sem requisição/persistência e regressão `pagehide`, `:16-81`, `:131-162`); aceite final no Chrome do Mac com a cópia real do Rodolfo pendente |
| B-17 | P1 | W3: renderizador mínimo e descompressores a partir da especificação | Engenheiro de Plataforma Web | Provisório: JOG-08 com dados sintéticos; descompressores testados com os vetores da especificação D3 (b). Final: tela da Angel Island a partir da ROM | parcial | B-16, B-37 (D3 b, c); final: B-00 | M1.3 | **entregue e aceito**: descompressores puros (`src/original/compression.ts`, `kosinski.ts`, `kosinski-moduled.ts`, `nemesis.ts`), renderizador de software 320x224 com rampa VDP (`src/render/`), apresentador no Canvas com escala inteira (`web/video/`), testes V1/V2/V3 e cena sintética |
| B-18 | P1 | W4: teclado e cadeia de áudio (AudioWorklet, latência medida, sinal sintético) | Engenheiro de Plataforma Web | Provisório: JOG-06; JOG-05 com sinal sintético. Final: música e efeitos originais | parcial | B-17; final: B-00 | M1.4 | **teclado e loop interativo entregues na casca web**; AudioWorklet e síntese em andamento |
| B-40 | P2 | Sintetizador FM próprio | **sem dono na Rodada 2** (teto de 6 agentes); entra quando abrir vaga | JOG-05 com sequências sintéticas; sem driver original emulado (ADR-0014, `docs/BRIEF.md:58`) | parcial | B-18; música original: B-00 | M1.4 | sem dono |
| B-19 | P1 | W5: medição provisória de 60 fps no Chrome do Mac | Engenheiro de Plataforma Web | Provisório: JOG-04, JOG-11 com cena sintética, em `docs/platform/PERFORMANCE.md`. Final: revalidar com conteúdo original | parcial | B-18; final: B-00 | M1.5 | não iniciado |
| B-38 | P1 | E1, E2 e E3: física do jogador e colisão de terreno ligadas ao harness | Desenvolvedor de Engine | Testes unitários dos casos de borda com o tipo de ponto fixo da ADR-0019; ligado ao V4 (`docs/ai/AI_PLAYBOOK.md`, seção 8.3); paridade com o original quando houver ROM | parcial | B-14, B-37, B-20 | M2.1 | **entregue e aceito**: piloto de física em ponto fixo (`src/core/fixed/`, `src/core/player/`, `src/core/state/`) e subsistema de colisão com terreno E3 (`src/core/collision/`) com 124 testes unitários e determinismo |

## Kit de extensão (M2.3)

| Id | Prio | Item | Responsável | Critério de aceite | Sem ROM | Depende de | Marco | Status em 2026-10-24 |
|----|------|------|-------------|--------------------|---------|-----------|-------|----------------------|
| B-51 | P1 | Documento dos esquemas de conteúdo (texto que descreve o formato de fase, personagem e objeto), sem código | Engenheiro de Plataforma Web (onda 1b executada; até o portão só documentação), definido pela Gerente de Engenharia em 2026-10-12 | Formato em arquivos de texto (D-P6, `docs/BRIEF.md:66`); conteúdo novo em `content/`, que importa só `src/core/api/` (ADR-0019, `docs/DECISIONS.md:679`, `:683`, `:689-691`); revisado pela Gerente de Engenharia | sim | nenhuma; **pode ser rascunhado antes do portão**, porque documentação não é barrada (ADR-0021, decisão 4) | M2.3; documento decidido em `33d9b97`; Q9 resolvida pela D-P7 no `docs/PRODUCT.md` | **decidido** (`33d9b97`; `docs/platform/CONTENT_SCHEMAS.md:7`); validador e código seguem em B-24 |
| B-24 | P1 | Esquemas de conteúdo versionados, validador e estrutura de pastas (código) | Gerente de Engenharia define; implementador executa, em `content/` e `src/core/api/` (ADR-0019) | EXT-08; parte das decisões da ADR-0024 (Q1 a Q3, Q5 a Q8, Q10) e do documento do B-51 | sim | B-51, B-21; **depois do portão H** (confirmado pela Gerente de Engenharia em 2026-10-12: o validador é código) | M2.3 | não iniciado (depois do portão) |
| B-25 | P1 | Exemplo de fase nova e guia | Implementador | EXT-03, EXT-06 (guia de fase) | parcial | B-24 e engine; "jogável com Sonic": B-00 | M2.3 | não iniciado |
| B-26 | P1 | Exemplo de personagem novo e guia | Implementador | EXT-04, EXT-06 (guia de personagem) | parcial | B-24, B-38 e engine; replays originais: B-00 | M2.3 | não iniciado |
| B-27 | P1 | Exemplo de mecânica nova e guia | Implementador | EXT-05, EXT-06 (guia de mecânica) | parcial | B-24 e engine | M2.3 | não iniciado |
| B-28 | P2 | Teste de descoberta com agente novo | Gerente de Projeto escreve as 5 perguntas; Gerente de Engenharia confere | EXT-02 (4 de 5 acertos) | sim | B-25 a B-27 | M2.3 | não iniciado |
| B-39 | P2 | Decidir uso de arte e música geradas por IA no conteúdo novo | Rodolfo, com pacote da Gerente de Projeto | Decisão registrada antes do fim do M2.3 (`docs/BRIEF.md:67`) | sim | B-25 | M2.3 | não iniciado |

## Depois: fases 2 a 4 (dependem da ROM)

| Id | Prio | Item | Responsável | Critério de aceite | Depende de | Marco |
|----|------|------|-------------|--------------------|-----------|-------|
| B-22 | P1 | Angel Island ato 1 jogável | Desenvolvedor de Engine e Engenheiro de Plataforma Web | JOG-10 (escopo M2.1), JOG-03 | Fase 1; B-00 | M2.1 |
| B-23 | P1 | Angel Island completa com paridade | Os mesmos; verificação pelo Engenheiro de Verificacao | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | B-22 | M2.2 |
| B-29 | P2 | Especificar o papel de ferramentas de conteúdo e editor de fases | Especialista em IA (sob demanda) | Arquivo em `docs/team/roles/` com gatilho de contratação | M2.3 | M3.2 |
| B-30 | P2 | Jogo completo com paridade | Papéis do caminho C | M3.1 (`docs/ROADMAP.md`) | M2.2, M2.3 | M3.1 |
| B-31 | P2 | Ferramentas de criação v1 | Papel de ferramentas de conteúdo (a especificar) | EXT-10, EXT-11 | B-29 | M3.2 |
| B-32 | P2 | Zonas do Sonic & Knuckles (opcional) | Papéis do caminho C | JOG-17 | M3.1 | M3.3 |
| B-33 | P2 | Preparar a publicação | Revisor de Propriedade Intelectual (proposto) e Gerente de Engenharia | REG-01, REG-02, JOG-15 | M3.1 | M4.1 |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão (Gerente de Projeto) |
| 2026-10-12 | 0.2 | Status da fase 0 atualizado (entregas aprovadas, consolidado pronto); referência ao `docs/reuse/CANDIDATES.md` |
| 2026-10-12 | 0.3 | Decisões do Rodolfo: fase 0 concluída; bloqueio da ROM com ação de desbloqueio (B-00, B-34, B-35); fase 1 do caminho C com coluna "Sem ROM", confirmada pela Gerente de Engenharia; novos itens B-36 a B-40 (sintetizador FM sem dono na Rodada 2); clone parcial da disassembly; piloto de física limitado; do kit de extensão só os esquemas são adiantados |
| 2026-10-12 | 0.4 | B-36 feito; B-14 com o gatilho do Desenvolvedor de Engine da ADR-0018; B-15 vira ADR-0019 (pedido da Gerente de Engenharia) |
| 2026-10-12 | 0.5 | Rodada 2 (`docs/BRIEF.md:69-80`), tarefas P1 e P4: fase 1 dividida em time, antes do portão H, sem esperar o portão e depois do portão; itens novos B-41 a B-50 ligados às tarefas do `docs/KICKOFF.md` (V0, V2, V6, V7, V8, G8, T3, I1 a I3, desenho da casca); onda 1a feita; B-11 e B-34 com donos da Rodada 2; gatilho do Desenvolvedor de Engine com "harness verde" |
| 2026-10-12 | 0.6 | B-24 depois do portão (confirmado pela Gerente de Engenharia); novo B-51, documento dos esquemas, que pode ser rascunhado antes do portão |
| 2026-10-12 | 0.7 | B-51 com dono: Engenheiro de Plataforma Web (onda 1b), definido pela Gerente de Engenharia; B-51 e B-24 citam as pastas `content/` e `src/core/api/` da ADR-0019 |
| 2026-10-12 | 0.8 | B-51 entregue como rascunho; B-24 parte da ADR-0024; citação da regra de dependências corrigida para `docs/DECISIONS.md:689-691` |
| 2026-10-17 | 0.9 | Coluna de status nas tabelas da fase 1 e do kit; feitos: B-13, B-15, B-34, B-35, B-41, B-42, B-11, B-47, B-50; onda 2 feita; B-43 e B-37 (D3 a) em andamento |
| 2026-10-17 | 0.10 | B-00 feito (ROM fornecida pelo Rodolfo, hashes conferidos); aceites finais passam a depender do portão H (B-45) e do emulador de testes (B-10, parte 2) |
| 2026-10-17 | 0.11 | Reconciliação com `33d9b97`: portão aberto e M1.7 aceito; V8, V2 e V4 feitos; quatro especificações aprovadas; V7 aprovado localmente; W1 implementado e verificado automaticamente e por HTTP no Mac, com aceite visual manual pendente; W2 não iniciado; sem novo prazo ou aceite M1.2 |
| 2026-10-17 | 0.12 | V7 (B-46) feito com execução remota verde confirmada no GitHub Actions (`207562c`, `a28279a`, run `39039594711`); W1 (B-21) publicado em `207562c`; W2 (B-16) e D3 (b) (em B-37) em verificação/andamento até aprovação final da Gerente de Engenharia; M1.2 ainda sem aceite |
| 2026-10-17 | 0.13 | Aceite provisório de M1.2 (W2, B-16) concedido pela Gerente de Engenharia (`docs/qa/proofs/2026-10-17-w2-rom.md`: 65/65 Node e 12/12 Chromium); D3 (b) (compressão, em B-37) aprovada em `docs/specs/INDEX.md:283-287`, completando 5 de 5 especificações aprovadas do gatilho do Desenvolvedor de Engine (B-14) |
| 2026-10-17 | 0.14 | Commit `2e4ab08` publicado (W2 e D3 b); onda 3 executada (`B-14` feito, `Desenvolvedor de Engine` em operação, 6/6 no teto da ADR-0017); `B-38` (E1/E2), `B-17` (W3), `V5` (`B-10`, parte 2) e `V6` (`B-48`) em andamento |
| 2026-10-24 | 0.15 | Aceite formal da Onda 3 concedido pela Gerente de Engenharia e publicado no commit `2b96bbe`: D3 (c) e D3 (e) formalmente aprovadas em `docs/specs/INDEX.md:289-301`; V5 (`docs/qa/EMULATOR_LIST.md`) submetido à aprovação do Rodolfo; V6 (`docs/qa/DIFFERENTIAL_TESTING_EVAL.md`) concluído; piloto de física E1/E2 (`src/core/`) e descompressores de W3 (`src/original/`) aceitos com 127 testes no Node e 12 no Chromium |
