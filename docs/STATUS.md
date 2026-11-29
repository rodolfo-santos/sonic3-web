# Status

Dono: Gerente de Projeto. Atualizado a cada onda (tarefa P1, `docs/KICKOFF.md`, seção 5).

> **Fontes vivas operacionais (leitura obrigatória no início de cada sessão):**
> - **[`docs/STATE.md`](STATE.md)** é a **fonte viva operacional** do projeto: baseline atual do `main`, comandos canônicos em Docker, fila imediata priorizada, regressões ativas, *circuit breaker* (3 strikes), padrões aprendidos e becos sem saída (mantida pela skill `sonic3-port-state`).
> - **[`docs/DESIGN_MAP.md`](DESIGN_MAP.md)** é o **mapa vivo completo de cobertura** de telas, personagens jogáveis, todas as 14 zonas de *Sonic 3 & Knuckles*, chefes e subsistemas até fechar os Objetivos 1 e 2 (`VISTO`, `PARCIAL`, `SPEC`, `PENDENTE`, `DITO`).
> - Este `docs/STATUS.md` consolida a fotografia executiva de governança, aceites de marcos, decisões do Rodolfo, matriz de riscos e histórico entre ondas.

## Situação em 2026-11-29 (Fase 2 em andamento: Fatia Vertical AIZ1, Super Sonic, Ghost/Super Ghost e Ondas A–D de Escala)

**Resumo:** caminho C em TypeScript puro com ponto fixo de 32 bits (`docs/BRIEF.md:50-67`; ADR-0009,
ADR-0016), regido pelas decisões da Rodada 2 (`docs/BRIEF.md:69-80`): tudo em container Docker
fixado por digest (ADR-0020), portão do harness aberto e inviolável (ADR-0021), GitHub privado com
push pela Gerente de Engenharia (ADR-0022), REA fora (ADR-0023), arquitetura modular núcleo/conteúdo
(ADR-0019, ADR-0024) e variantes aprovadas de Super Sonic com 5 anéis e personagem autoral Ghost
(ADR-0025, `docs/DECISIONS.md:787-815`).

- **Estado de código e baseline (`docs/STATE.md:12-20`):**
  - Commit publicado em `origin/main`: `622dc06` (`feat(web,art): Ghost and Super Ghost refined catalog (132 frames), hover poses and dedicated actions`);
  - Ondas de preparação para escala executadas sobre `622dc06`: Ondas A e B em `00403d0` (`refactor(core,skills): complete Waves A & B...`) e Onda D (upgrade de harness, gabaritos determinísticos, reconciliação documental e desenho Docker do Genesis Plus GX) em 2026-11-29.
- **Fase atual no Roadmap:** **Fase 2 em andamento** (Angel Island Ato 1 jogável com Sonic/Super Sonic e Ghost/Super Ghost; fila imediata em `docs/STATE.md:37-45`: 1. Personagem Tails; 2. Minichefe Fire Breath e transição AIZ1 → AIZ2; 3. SFX dedicado `0x9F` `sfx_SuperTransform`; 4. Angel Island Ato 2 e abertura da Fase 3).
- **Portão H e CI:** Portão H aberto desde 2026-10-17 (`33d9b97`, `docs/DECISIONS.md:590-591`); V7 ativo e verde no GitHub Actions (`.github/workflows/check.yml`, `tools/ci/workflow-policy.ts`).
- **Entregas acumuladas na Fase 1 e Fase 2 até Nov/2026 (`docs/DESIGN_MAP.md:7-66`):**
  - **Núcleo de Física, Colisão e Câmera (`src/core/`):** física em ponto fixo 32 bits (`ground-movement.ts`, `slope-resist.ts`, `jump.ts`, `spindash.ts`, `move-sprite.ts`), colisão dupla de terreno e loopings (`src/core/collision/`, `terrain-collision.ts`), janela dinâmica de PathSwap e câmera (`camera.ts`), água fixa em `1284 px` com física subaquática e contagem de afogamento (`water-and-damage.ts`), decompostos na Onda B em perfis `CharacterProfile` (`character-profile.ts`);
  - **Objetos e Entidades de AIZ1 (`src/core/objects/`):** anéis e espalhamento por dano, monitores e ícones, molas, espinhos, pedra quebrável/empurrável (`breakable-rock.ts`), plataforma que desaba, cipó (`aiz-ride-vine`), árvore oca, escudos (elementais + Insta-Shield) e badniks Rhinobot, Bloominator e Monkey Dude com braço articulado e coco (`aiz1-badniks.ts`), organizados em `STAGE_OBJECT_HANDLERS`; minichefe Fire Breath e fim de ato já especificados em sala limpa (`docs/specs/objects/aiz1-miniboss.md`);
  - **Renderizador, Áudio SMPS e Casca Web (`src/render/`, `src/audio/`, `web/`):** renderizador 320x224 com rampa VDP, paralaxe de Plano B, tiles animados, divisão de paleta subaquática (`waterSplit`), prioridades de plano/sprite, sequenciador SMPS de 9 trilhas + síntese Web Audio (`SmpsSequencer`, BGM de AIZ1, invencibilidade, afogamento, Super `0x2C` e efeitos sonoros), HUD completo e controles por teclado e Gamepad com resolução SOCD;
  - **Super Sonic e Extensibilidade com Ghost / Super Ghost (ADR-0025):** tela de seleção pré-jogo (`Sonic` ou `Ghost`), transformação Super ao segurar pulo por 300 quadros no ar com 5+ anéis e paleta dourada pulsante lida da ROM (`4dd5a73`), e primeiro personagem autoral fora da ROM (`content/characters/ghost/`, 132 quadros / 42 animações, `622dc06`);
  - **Harness, Skills e Oráculo (Ondas A e D):** comando único `sh tools/check/check.sh` intacto (12 etapas Node + 18 testes Playwright Chromium sem rede); modo rápido opcional `sh tools/check/check-fast.sh` para iteração local (excluindo apenas a janela real de 60 s do teste B5); 29 skills sincronizadas `.claude/skills/` ↔ `.agents/skills/` (incluindo `software-factory-orchestrator`) protegidas por `tools/check/skills-sync.test.ts` (com skip gracioso em CI e `pre-commit`); `tests/golden/` ampliada para cobrir os 6 replays de `tests/replays/` (`tests/harness/engine-golden.test.ts`: 5 replays sintéticos executados sem `/rom` no portão padrão e o 6º, `aiz1-roll-slope`, validado em formato/contagem sem `/rom` e executado quadro a quadro apenas com `/rom` montada); e desenho pronto do serviço Docker opcional `oracle-gx` em `docs/qa/GENESIS_PLUS_GX_DOCKER.md`.
- **Verificação automatizada em container:**
  - **552 testes aprovados no Node no portão padrão sem `/rom`** (`0` falhas e `19` `skipped` por ausência de `/rom`; no `checkout-index` do `pre-commit` / CI sem `.agents/skills`: `551` aprovados, `0` falhas e `20` `skipped`). Com `/rom` montada somente leitura, o novo gabarito `aiz1-roll-slope` passa integralmente (`7/7` em `tests/harness/engine-golden.test.ts`), mas **5 testes pré-existentes da baseline `00403d0` ainda falham quando executados com `/rom`**: `tests/harness/aiz1-hollow-tree.test.ts:91` (`X=11300` e `X=11400`), `tests/harness/rom-level.test.ts:183` e `:261`, e `web/server/server.test.ts:10`;
  - **18 testes de navegador no Chromium** via Playwright (`tests/browser/*.spec.ts`, `web/**/*.spec.ts`) aprovados sem rede;
  - **Todas as 12 etapas do comando único (`tools/check/run.ts`) verdes:** `types-node`, `types-product`, `types-browser`, `build-browser`, `lint`, `dependencies`, `ip-check`, `ram-map`, `ci-policy`, `native-binaries`, `licenses` e `tests`.

### ROM: disponível desde 2026-10-17 (bloqueio encerrado)

- O Rodolfo forneceu uma cópia da ROM combinada que estava na pasta Downloads dele; não veio da
  Steam. **A procedência é decisão e responsabilidade do Rodolfo** (maestro, via `maestri ask`,
  2026-10-17).
- A cópia é a imagem única de 4.194.304 bytes em `/Users/rodolfo/sonic3-rom/`, fora do repositório
  e somente leitura. O SHA-1 do arquivo inteiro é `cfbf98c36c776677290a872547ac47c53d2761d6`; ele e
  os hashes das duas metades conferem com os públicos (`docs/research/rom-acquisition.md:272-276`).
- **Regra:** a ROM nunca entra no repositório, nem em imagem ou volume versionado; no container, só
  é montada somente leitura (ADR-0020, item 4, `docs/DECISIONS.md:577-579`).

### Marcos da fase 1 e entrada da fase 2: situação consolidada em 2026-11-29

Para o detalhamento vivo de cada tela, personagem, zona e subsistema, consulte sempre
[`docs/DESIGN_MAP.md`](DESIGN_MAP.md).

| Marco | Portão | Aceite provisório (sem ROM) | Situação em 2026-11-29 | Aceite final (com ROM) | Situação em 2026-11-29 |
|-------|--------|-----------------------------|------------------------|------------------------|------------------------|
| M1.1 Ferramentas e ambiente | antes (faz parte do portão) | Docker com um comando, `ip-check`, hooks, cada um com erro injetado; lista do emulador | **concluído**: V0, V1, V2, V7 e V8 provados; V5 entregue em `docs/qa/EMULATOR_LIST.md` e desenho Docker pronto em `docs/qa/GENESIS_PLUS_GX_DOCKER.md` | Emulador de testes em operação sob profile opcional | desenho pronto (`oracle-gx`); ativação sob demanda para lockstep com ROM |
| M1.7 Esqueleto de extensibilidade, modos, controles e câmera | estrutura antes; página depois | ADR-0019, estrutura e regras no comando único; página mínima; despacho de modos e câmera | **aceito e expandido**: modularizado com `CharacterProfile` e `STAGE_OBJECT_HANDLERS` (`00403d0`) | Igual ao provisório | **aceito** |
| M1.6 Harness mínimo e colisão de terreno | esqueleto antes (faz parte do portão) | Replay determinístico com divergência injetada; `RAM_MAP`; colisão dupla de terreno | **concluído e ampliado**: 5 replays sintéticos executados sem `/rom` no portão padrão (`determinism.test.ts` + `engine-golden.test.ts`) + cabeçalho/contagem do 6º (`aiz1-roll-slope`) + colisão de encostas/loopings | Lockstep contra emulador rodando a ROM | gabarito `aiz1-roll-slope` (300 quadros) passa com `/rom` no motor; falta comparação contra `oracle-gx` |
| **Portão H** | é o portão | Provas de (a) a (d) conferidas pela Gerente de Engenharia | **aberto em 2026-10-17** (`33d9b97`); CI remoto verde (`a28279a`) | Não se aplica | **aberto e ativo** |
| M1.2 ROM carregada e validada | depois | Carregador com arquivos sintéticos, nada na rede, 60 s de privacidade B5 | **aceito** (`2e4ab08`) + medição B4 in-page estabilizada (`096dea1`, `docs/qa/VERIFICATION.md:423-434`) | Cópia real aceita e hash confirmado | **operacional** via seletor local, drag-and-drop e `/api/rom` local |
| M1.3 Primeira imagem e revisão visual | depois | Renderizador 320x224 e descompressores com vetores sintéticos | **concluído** | Tela e entidades reais da Angel Island a partir da ROM | **concluído** (planos A/B, água `1284 px`, objetos, badniks, Sonic/Super Sonic e Ghost) |
| M1.4 Entrada e áudio | depois | Teclado/Gamepad e cadeia de áudio | **concluído**: teclado + Gamepad com SOCD e síntese Web Audio + sequenciador SMPS | Música e efeitos originais | **parcial avançado**: BGM de AIZ1, invencibilidade, afogamento, Super `0x2C` e SFX principais ativos; pendente `sfx_SuperTransform` (`0x9F`) |
| M1.5 Física de pulo/aéreo e 60 fps | depois | Pulo/aéreo e relógio de 59,922743 Hz | **concluído** (`jump.ts`, acumulador com `MAX_CATCHUP_STEPS = 4`) | Loop interativo a 60 fps com conteúdo real | **operacional**; revalidar a cada novo marco no Chrome do Mac |
| M2.1–M2.3 Fatia vertical AIZ + extensibilidade | Fase 2 | Esquemas, separação núcleo/conteúdo e primeiro personagem novo | **em andamento**: Ghost/Super Ghost entregue (`content/characters/ghost/`, ADR-0025); spec do minichefe Fire Breath pronta (`docs/specs/objects/aiz1-miniboss.md`) | AIZ1 + AIZ2 completas com paridade e kit v1 | **em andamento** (ver fila imediata em `docs/STATE.md:37-45`) |

### Ambiente e entrega

- **Container:** instalação, build, testes, linter e Playwright rodam exclusivamente em Docker, com
  `node:24.20.0-trixie-slim` e `mcr.microsoft.com/playwright:v1.63.0-noble` fixadas por digest
  (`docs/DECISIONS.md:560-563`). No Mac ficam só Docker, git e o Chrome (`docs/BRIEF.md:76`).
- **Portão oficial vs. iteração rápida:** `sh tools/check/check.sh` continua sendo o único portão
  oficial para entrega, hook `pre-commit` e CI (ADR-0021). Para iteração local rápida durante o
  desenvolvimento, `sh tools/check/check-fast.sh` roda integralmente a metade Node e 17/18 testes do
  Playwright (omitindo apenas a espera real de 60 s do teste B5).
- **CI:** GitHub Actions roda `sh tools/check/check.sh` na parte sem ROM (ADR-0021, decisão 3).
  Testes que exigem `/rom` ou `.agents/skills` (diretório ignorado pelo `.gitignore`) aplicam skip
  explícito quando ausentes no runner.
- **Push e floors isolados:** o trabalho paralelo ocorre em *floors* isolados (git worktrees) sob
  coordenação no Maestri, e a integração/push em `origin/main` segue a governança da ADR-0022.

### Próximos passos (espelhados da fonte viva `docs/STATE.md`)

A fila operacional viva é mantida em [`docs/STATE.md`](STATE.md) (seção "Fila imediata"):

1. **Personagem Tails (`CHARACTER_TAILS = 1`):** especificação limpa (`skdisasm@73de97c`) de física,
   voo, nado e cansaço + implementação no `CharacterProfile`, objeto das caudas/sprites da ROM, SFX
   de voo e card na tela de seleção (`docs/DESIGN_MAP.md:25`).
2. **Minichefe Fire Breath (AIZ1) e transição AIZ1 → AIZ2:** implementar a partir de
   `docs/specs/objects/aiz1-miniboss.md` (cutscene, 6 acertos, incêndio da floresta e placa de fim
   de ato).
3. **SFX dedicado `sfx_SuperTransform` (`0x9F`):** disparar o efeito sonoro na borda da transformação
   Super no Web Audio (`docs/STATE.md:43`).
4. **Angel Island Ato 2, lockstep `oracle-gx` e abertura da Fase 3:** carregar terreno, eventos,
   objetos e chefe do Ato 2, ativar sob demanda o container descrito em
   `docs/qa/GENESIS_PLUS_GX_DOCKER.md` para comparação de RAM quadro a quadro e formalizar o kit de
   extensão do M2.3 (`docs/DESIGN_MAP.md:32,58,66`).

## Decisões do Rodolfo em vigor (2026-10-12 a 2026-11-20)

| Tema | Decisão | Fonte |
|------|---------|-------|
| Caminho e fork | C, do zero, sem fork | `docs/BRIEF.md:54`, `:56`; ADR-0009, ADR-0015 |
| Linguagem | TypeScript puro; física em ponto fixo; WebAssembly só se a medição pedir | `docs/BRIEF.md:55`; ADR-0016 |
| Disassembly | Clone local parcial para leitura, com sala limpa (ADR-0010) | `docs/BRIEF.md:57`, `:93-99` |
| Emulação proibida | Só rodar o driver de som original emulado | `docs/BRIEF.md:58`; ADR-0014 |
| Emulador para testes | Sim, como oráculo externo em container (ADR-0011; aceite técnico intermediário delegado à Engenharia em 2026-10-25) | `docs/BRIEF.md:59`; `docs/qa/EMULATOR_LIST.md`; `docs/qa/GENESIS_PLUS_GX_DOCKER.md` |
| Paralelismo | Até 6 agentes em paralelo, sem contar o maestro | `docs/BRIEF.md:60`, `:74-75`; ADR-0017 |
| D-P1 a D-P7 | Sonic 3 primeiro; ROM combinada fornecida em 2026-10-17; Mac com Chrome e teclado; AIZ1 no M2.1; só local até a fase 4; esquemas em texto; nome livre | `docs/BRIEF.md:61-66` |
| Toolchain, Docker, Harness e GitHub (R2-1 a R2-8) | Anexo A no container (ADR-0020); harness primeiro (ADR-0021); GitHub privado com push (ADR-0022); REA fora (ADR-0023) | `docs/BRIEF.md:73-80` |
| Super Sonic (5 anéis / 300 quadros) e Ghost (ADR-0025) | Variante declarada de teste para Super Sonic (pulo segurado 5 s com 5+ anéis) e inclusão do personagem autoral Ghost (husky) com tela de seleção | `docs/DECISIONS.md:787-815` |
| Próximo personagem pedido | Tails (`CHARACTER_TAILS = 1`) priorizado na fila imediata | `docs/STATE.md:41`; `docs/DESIGN_MAP.md:25` |

## Pendências do Rodolfo

| Pendência | Quando | Onde |
|-----------|--------|------|
| Escopo geral de arte e música geradas por IA nos demais exemplos do kit de extensão (a arte do Ghost já foi aprovada pontualmente na ADR-0025) | até fechar o M2.3 (`docs/BRIEF.md:67`) | B-39; `docs/DECISIONS.md:798-800` |
| D-P8 (informar): chefes do M3.1 seguem o jogo combinado; decidido pela Gerente de Projeto, reversível | M3.1 | `docs/PRODUCT.md:213` |

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
| R-17 | Conteúdo da Sega chegar ao GitHub, com cópia remota ativa | baixo | alto | `ip-check` no comando único, hook `pre-commit`, CI como segunda barreira; repositório privado | Gerente de Engenharia; Engenheiro de Verificacao | ADR-0021, decisão 3; ADR-0022 |
| R-18 | Aceite automático roda no Chromium do container Playwright, não no Chrome do Mac exigido pelo JOG-11 | médio | baixo | Aceite visual manual e medição de fps no Chrome do Mac via serviço `web` (`127.0.0.1:8080`) | Gerente de Projeto | `docs/KICKOFF.md`, Adendo 1, A2; `docs/qa/VERIFICATION.md:409-421` |
| R-19 | Minutos de CI do plano da conta acabarem | baixo | baixo | CI restrito a push na `main` e `workflow_dispatch`, com `concurrency` cancelando execuções substituídas | Gerente de Engenharia | `.github/workflows/check.yml:6-16`; ADR-0021, decisão 3 |
| R-13 | Clone completo da disassembly traria binários do tamanho das ROMs e `.exe` | baixo | alto | Clone parcial sem blobs, só `*.asm` e docs em `.scratch/clones/`, mascarado por `tmpfs` nos containers | Gerente de Engenharia | ADR-0010; `compose.yaml:38,68,97,168` |
| R-14 | Divergências sutis frente ao hardware antes do lockstep automatizado completo | médio | médio | Especificações limpas linha a linha + testes de oráculo matemático (`aiz1-roll-slope.test.ts`) + gabaritos `.hashes` + desenho pronto do `oracle-gx` | Gerente de Engenharia; Engenheiro de Verificacao | `docs/qa/GENESIS_PLUS_GX_DOCKER.md`; `tests/harness/engine-golden.test.ts` |
| R-15 | Refinamento de síntese FM/SFX para paridade sonora completa das próximas zonas | médio | médio | Sequenciador SMPS de 9 trilhas já ativo; tratar lacunas pontuais (`0x9F`, SFX Tails) por marco | Gerente de Engenharia | `docs/STATE.md:43`; `docs/DESIGN_MAP.md:55` |
| R-01 | Risco jurídico / takedown | baixo | alto | REG-01, ROM sempre local do usuário, sala limpa (ADR-0010), repositório privado e só local até a fase 4 (D-P5) | Gerente de Engenharia | `docs/BRIEF.md:84-99`; ADR-0001 |
| R-02 | Contaminação por licença de terceiros (ex.: cláusula não comercial do Genesis Plus GX) | baixo | médio | Motor 100% próprio (ADR-0015); `licenses.ts --check`; Genesis Plus GX isolado fora do produto em profile Docker opcional | Gerente de Engenharia; Engenheiro de Verificacao | `docs/qa/LICENSES.md`; `docs/qa/GENESIS_PLUS_GX_DOCKER.md` |
| R-04 | Extensibilidade ficar para trás frente ao port do jogo original | baixo | alto | Ghost/Super Ghost já entregue em `content/` (ADR-0025); `CharacterProfile` e `STAGE_OBJECT_HANDLERS` extraídos na Onda B; `depcruise` ativo | Gerente de Projeto; Gerente de Engenharia | `docs/STATE.md:68-69,82`; `docs/DESIGN_MAP.md:60-66` |
| R-05 | Escopo total das 14 zonas de S3&K no caminho C | alto | alto | Mapa completo rastreado em `docs/DESIGN_MAP.md`, memória de sessão em `docs/STATE.md`, arquitetura modular de objetos/perfis e entregas incrementais por ato | Gerente de Engenharia; Gerente de Projeto | `docs/DESIGN_MAP.md:29-46`; `docs/STATE.md` |
| R-06 | Agente alterar teste, gabarito ou regra para simular aprovação | baixo | alto | `check.sh` inviolável, `pre-commit` exportando o índice limpo, CI independente e revisão de diff contra trapaça | Engenheiro de Verificacao; Gerente de Engenharia | ADR-0021; skill `replay-parity-verification` |
| R-07 | Testes que dependem da ROM ou de `.agents/` falharem no CI ou ficarem invisíveis | baixo | médio | Skip explícito quando `/rom` ou `.agents/skills` não existem no CI, mantendo validação de formato dos gabaritos e testes sintéticos sempre ativos | Engenheiro de Verificacao | `tools/check/skills-sync.test.ts`; `tests/harness/engine-golden.test.ts` |
| R-09 | Desalinhamento entre documentos históricos e estado vivo do código | baixo | baixo | `docs/STATE.md` e `docs/DESIGN_MAP.md` instituídos como fontes vivas obrigatórias; `STATUS.md` e `ROADMAP.md` reconciliados apontando para elas | Gerente de Projeto; todos os agentes | Skill `sonic3-port-state`; Onda D (2026-11-29) |
| R-21 | Perda de contexto entre sessões, reinícios ou trocas de modelo | médio | médio | `docs/STATE.md` com baseline, comandos canônicos, *circuit breaker*, padrões aprendidos e becos sem saída lido no início de toda sessão | Todos os agentes; maestro | Skill `sonic3-port-state`; `docs/STATE.md:1-11,59-75` |
| R-22 | Procedência da cópia local da ROM | baixo | médio | Responsabilidade exclusiva do Rodolfo; montagem somente leitura fora do git (ADR-0020); projeto local até a fase 4 | Rodolfo | `docs/DECISIONS.md:577-579` |

## Histórico de rodadas e ondas

| Data | Rodada / Onda | Resumo |
|------|---------------|--------|
| 2026-10-12 | Rodada 1 | Discovery concluído; caminho A descartado; Rodolfo escolheu caminho C do zero em TypeScript |
| 2026-10-12 | Rodada 2 (início) | Decisões R2: tudo em container (ADR-0020), harness primeiro com portão (ADR-0021), GitHub privado (ADR-0022), REA fora (ADR-0023); onda 1a executada |
| 2026-10-17 | Rodada 2 (Portão H e Onda 3) | ROM fornecida e conferida; Portão H aberto (`33d9b97`); W1, V7 (CI verde no GitHub Actions) e W2 (`2e4ab08`) entregues; `Desenvolvedor de Engine` em operação |
| 2026-10-24 | Onda 3 | 12/12 especificações aprovadas (`2b96bbe`); V5 (`EMULATOR_LIST.md`) e V6 (`DIFFERENTIAL_TESTING_EVAL.md`) entregues; piloto E1/E2 e descompressores W3 aceitos |
| 2026-10-26 a 2026-11-08 | Fase 1 → AIZ1 visual | Renderizador 320x224, colisão dupla (`findFloor`/`findWall`), pulo/aéreo (M1.5), câmera/modos (M1.7), extração real da Selva Principal de AIZ1 e sprites do Sonic (`ab656c6`) |
| 2026-11-09 a 2026-11-19 | Marcos de Gameplay AIZ1 | Spin Dash, anéis/HUD, objetos de fase (`e118ffe`), badniks, dano, escudos, água `1284 px` e afogamento (`8937799`), loopings, Gamepad/SOCD, áudio SMPS e medição B4 (`096dea1`..`b9043c1`), spec limpa do minichefe Fire Breath (`31303fe`) e Monkey Dude (`19ad425`) |
| 2026-11-20 a 2026-11-24 | ADR-0025: Super Sonic e Ghost | ADR-0025 aceita (`335de93`); seleção de personagem, Super Sonic com 5 anéis / 300 quadros de pulo segurado e paleta pulsante (`6f65095`, `8ea8928`, `4dd5a73`), Ghost nativo e catálogo refinado de 132 quadros / 42 animações para Ghost e Super Ghost (`a2c45fb`, `1ea5645`, `622dc06`) |
| 2026-11-25 | Ondas A e B | Criação das fontes vivas `docs/STATE.md` e `docs/DESIGN_MAP.md`, curadoria e sincronização de 29 skills (incluindo `software-factory-orchestrator`), e decomposição modular de `src/core/player/` (`CharacterProfile`) e `src/core/objects/` (`STAGE_OBJECT_HANDLERS`) (`00403d0`) |
| 2026-11-29 | Onda D (Harness e Docs) | Criação do modo rápido opcional `tools/check/check-fast.sh` (mantendo `check.sh` integral), teste de paridade `.claude/skills` ↔ `.agents/skills` com skip em CI, ampliação de `tests/golden/` para os 6 replays (`5` executados sem `/rom` no portão padrão e `aiz1-roll-slope` executado com `/rom`, via `engine-golden.test.ts`), desenho do container `oracle-gx` (`docs/qa/GENESIS_PLUS_GX_DOCKER.md`) e reconciliação de `STATUS.md`, `ROADMAP.md` e `VERIFICATION.md` |
