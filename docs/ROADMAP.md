# Roadmap

Dono: Gerente de Projeto. Versão 0.11, 2026-11-29. Revisão das dependências técnicas:
Gerente de Engenharia.

> **Fontes vivas para operação diária e cobertura detalhada (Nov/2026):**
> - **[`docs/STATE.md`](STATE.md)** é a **fonte viva operacional** da fila imediata, baseline do `main`, comandos canônicos em Docker, regressões ativas, *circuit breaker* e padrões aprendidos (skill `sonic3-port-state`).
> - **[`docs/DESIGN_MAP.md`](DESIGN_MAP.md)** é o **mapa vivo completo do jogo**, acompanhando item a item todas as telas, os 4 personagens (`Sonic`, `Tails`, `Knuckles` e `Ghost`), as 14 zonas de *Sonic 3 & Knuckles*, chefes, subsistemas e extensibilidade.
> - Este `docs/ROADMAP.md` define a arquitetura macro de fases (Fases 0 a 4), os critérios estruturais de saída dos marcos (`M0` a `M4`) e as dependências de decisão.

Base: fases propostas pela Gerente de Engenharia em 2026-10-12, ajustadas ao `docs/PRODUCT.md`
e às decisões do Rodolfo (`docs/BRIEF.md:50-80` e `docs/DECISIONS.md`): **caminho C**,
reimplementação própria, do zero, sem fork, em **TypeScript** com ponto fixo de 32 bits. O produto
não é um emulador (`docs/BRIEF.md:20-25`; ADR-0013). Os ids `JOG`, `EXT` e `REG` são requisitos do
`docs/PRODUCT.md`; os ids `ADR` estão em `docs/DECISIONS.md`; as tarefas `V`, `W`, `D`, `T`, `E`,
`G` e `P` estão no `docs/KICKOFF.md`.

> **ROM disponível desde 2026-10-17 e Portão H aberto.** O Rodolfo forneceu a cópia combinada de
> 4.194.304 bytes (montada somente leitura fora do repositório, ADR-0020 regra 4). O Portão H foi
> aberto em 2026-10-17 (`33d9b97`, `docs/DECISIONS.md:590-591`), a Fase 1 está funcionalmente
> entregue em container e o projeto opera na **Fase 2** (`docs/STATE.md:17`). A seleção de emulador
> de referência (V5) está documentada em `docs/qa/EMULATOR_LIST.md` e o desenho pronto do serviço
> Docker opcional (`oracle-gx`) está em `docs/qa/GENESIS_PLUS_GX_DOCKER.md`. O time continua sem
> nunca baixar ou versionar ROM (`docs/BRIEF.md:84`; ADR-0001).

## Princípios do roadmap

1. **Os dois objetivos andam juntos.** Toda fase a partir da 1 entrega avanço real tanto no port
   fiel (Objetivo 1) quanto na arquitetura extensível (Objetivo 2, `docs/BRIEF.md:12-13`; ADR-0006),
   exemplificado pela entrega simultânea de AIZ1 jogável e do personagem autoral Ghost (ADR-0025).
2. **Primeira entrega jogável enxuta e expansível:** Angel Island Ato 1 (M2.1) consolidada antes de
   abrir o Ato 2 e as zonas seguintes (D-P4, `docs/BRIEF.md:64`).
3. **Harness primeiro e portão inviolável.** `sh tools/check/check.sh` (12 etapas Node + suíte
   Playwright Chromium sem rede) é o único portão oficial de commit (`pre-commit`) e CI (ADR-0021,
   ADR-0024). O modo rápido `sh tools/check/check-fast.sh` serve apenas à iteração local intermediária
   e nunca substitui o portão oficial.
4. **Tudo em container.** Instalação de pacotes, build, testes, linter, Playwright e futuros
   oráculos de emulador rodam em containers Docker com imagens oficiais fixadas por digest; no Mac
   ficam só Docker, git e o Chrome (`docs/BRIEF.md:76`; ADR-0020).
5. **Entrega no GitHub privado.** Repositório privado com integração controlada pela Gerente de
   Engenharia, sem force push e sem tornar o repositório público (`docs/BRIEF.md:78`; ADR-0022). O
   CI roda `sh tools/check/check.sh` na parte sem ROM (ADR-0021, decisão 3).
6. **Memória viva e escala modular.** A priorização curta de cada sessão vive em `docs/STATE.md`, a
   cobertura funcional completa vive em `docs/DESIGN_MAP.md`, as skills versionadas em
   `.claude/skills/` mantêm paridade testada com `.agents/skills/` (`tools/check/skills-sync.test.ts`),
   e novos personagens/objetos entram por `CharacterProfile` e `STAGE_OBJECT_HANDLERS` sem inflar
   monólitos (`docs/STATE.md:67-69`).

## Visão geral (situação reconciliada em 2026-11-29)

| Fase | Nome | Sai quando | Objetivo | Situação em 2026-11-29 |
|------|------|-----------|----------|------------------------|
| 0 | Discovery | Rodolfo escolhe o caminho e responde as decisões de produto | Decidir com evidência | **concluída** (`2026-10-12`) |
| 1 | Prova de conceito do caminho C | Harness verde; casca no Chrome com ROM, imagem 320x224, entrada, áudio, 60 fps; harness determinístico; esqueleto de extensibilidade | Provar que o caminho C funciona no Chrome e que o repositório nasce separado em núcleo e conteúdo | **funcionalmente concluída em container**: Portão H aberto (`33d9b97`), CI verde (`a28279a`), ROM integrada, renderizador 320x224, teclado+Gamepad, áudio SMPS de 9 trilhas, 60 fps e 6 gabaritos `.hashes` em `tests/golden/` (5 executados sem `/rom` no portão padrão e `aiz1-roll-slope` executado com `/rom`); desenho do container `oracle-gx` pronto em `docs/qa/GENESIS_PLUS_GX_DOCKER.md` para lockstep sob demanda |
| 2 | Fatia vertical (Angel Island + Extensibilidade) | Angel Island completa (Atos 1 e 2 + chefes) com paridade verificada e kit de extensão v1 | Primeira prova completa dos dois objetivos juntos | **em andamento (`622dc06` / `00403d0`)**: AIZ1 jogável com terreno, água `1284 px`, badniks, escudos, objetos, Sonic/Super Sonic e seleção de personagem; primeiro personagem autoral fora da ROM (`Ghost` / `Super Ghost`, 132 quadros, ADR-0025) entregue; spec limpa do minichefe Fire Breath pronta (`docs/specs/objects/aiz1-miniboss.md`); próximos itens em `docs/STATE.md` (Tails, Fire Breath + transição, SFX `0x9F`, AIZ2 e kit v1) |
| 3 | Jogo completo | Zonas completas com chefes, special/bonus stages, personagens (`Sonic`, `Tails`, `Knuckles`), saves persistentes e kit mantido verde | O1 completo; O2 mantido | **planejada e mapeada**: inventário completo das 14 zonas de S3&K, personagens e subsistemas rastreado em `docs/DESIGN_MAP.md`; Tails antecipado na fila imediata a pedido ativo do Rodolfo (`docs/STATE.md:41`) |
| 4 | Publicação (D-P5: só local até aqui) | Revisão de propriedade intelectual, licença, README e hospedagem | Compartilhar sem risco | **futura** |

## Fase 0: Discovery (concluída)

| Marco | Critério de saída | Situação |
|-------|-------------------|----------|
| M0.1 Rodada 1 consolidada | `docs/CONSOLIDATED.md` compara B, C e D com a régua da seção 7 do `docs/PRODUCT.md` | **feito** (`2026-10-12`) |
| M0.2 Caminho e produto decididos | Caminho, sem fork, linguagem, leitura da disassembly, o que conta como emulação, emulador para testes e D-P1 a D-P6 decididos | **feito** (`docs/BRIEF.md:50-67`; ADRs aceitas em `docs/DECISIONS.md:23-32`) |

## Fase 1: Prova de conceito do caminho C

### Time e operação multiagente

| Onda | Movimento | Situação |
|------|-----------|----------|
| 1a, 1b, 2 e 3 | Formação dos papéis de Disassembly, Verificação, Plataforma Web e Desenvolvedor de Engine dentro do teto de 6 agentes (ADR-0017) | **executadas** (commits `93feb0f`, `09b11f2`, `29222c1` e entrada do `Desenvolvedor de Engine` após `2e4ab08` em 2026-10-17) |
| Ondas A–D (Nov/2026) | Organização de fábrica em *floors* isolados (git worktrees) com contratos de *ownership* exclusivo, 29 skills sincronizadas e memória operacional em `STATE.md` / `DESIGN_MAP.md` | **em operação** (`00403d0` e Onda D em 2026-11-29; skill `software-factory-orchestrator`) |

### Marcos da Fase 1

| Marco | Critério de saída | Requisitos | Situação em 2026-11-29 |
|-------|-------------------|------------|------------------------|
| M1.1 Ferramentas e ambiente | Toolchain no container com imagens fixadas por digest (ADR-0020); `ip-check` no comando único; hook `pre-commit`; seleção e desenho do emulador de testes | REG-01, REG-03 | **concluído**: V0, V1, V2, V7 e V8 ativos; V5 entregue (`docs/qa/EMULATOR_LIST.md`) e serviço opcional `oracle-gx` desenhado (`docs/qa/GENESIS_PLUS_GX_DOCKER.md`) |
| M1.7 Esqueleto de extensibilidade | ADR-0019 aceita; separação `src/core/`, `src/original/`, `content/`, `web/`, `tools/`, `tests/`; `depcruise` e linter de ponto fixo ativos | EXT-01, EXT-02, REG-06 | **aceito e expandido** (`33d9b97`, modularizado em `00403d0`) |
| M1.6 Harness mínimo | Replay determinístico com localização de divergência por quadro e campo; `RAM_MAP.md` validado; preparação para lockstep com emulador | JOG-09 (base), EXT-07 (base) | **concluído no motor e pronto para lockstep**: 5 replays sintéticos executados sem `/rom` no portão padrão (`determinism.test.ts` + `engine-golden.test.ts`) e o 6º (`aiz1-roll-slope`) validado em formato sem `/rom` e executado quadro a quadro com `/rom` montada (passando); lockstep externo pronto para ativação via `oracle-gx` |
| **Portão H: harness verde** | Ambiente Docker, comando único (`check.sh`), hooks e esqueleto de replay provados com erros injetados (`docs/qa/proofs/`) | REG-01, EXT-07 | **aberto em 2026-10-17** (`33d9b97`) e mantido verde em toda entrega |
| M1.2 ROM carregada e validada | ROM carregada localmente no navegador, validada por cabeçalho/hash, zero tráfego de rede e 60 s reais sem persistência indevida | JOG-01, JOG-02, REG-04 | **concluído** (`2e4ab08`, `096dea1`; `tests/browser/rom.spec.ts`) |
| M1.3 Primeira imagem | Cena da Angel Island renderizada em 320x224 com escala inteira a partir dos dados descomprimidos da ROM | JOG-08 | **concluído** (Kosinski, KosM e Nemesis em `src/original/`; Planos A/B, água `1284 px`, sprites e objetos reais da AIZ1) |
| M1.4 Entrada e áudio | Teclado e Gamepad movem o personagem; músicas e efeitos tocam sem engasgos | JOG-05, JOG-06 | **funcional em AIZ1** (teclado + Gamepad SOCD + `SmpsSequencer` de 9 trilhas + Web Audio; resta `sfx_SuperTransform` `0x9F` na fila imediata) |
| M1.5 Física de pulo/aéreo e 60 fps | Loop interativo a 59,922743 Hz estável com física completa de solo, rampa, loop e ar | JOG-04, JOG-11 | **concluído em código e Chromium**; validação visual contínua no Chrome do Mac a cada marco |

> **Nota histórica sobre estimativas iniciais da Fase 1:** as tabelas de cenários de chegada da ROM
> calculadas em 2026-10-12 (versões 0.6 a 0.10 deste documento) cumpriram seu papel quando a ROM
> chegou em 2026-10-17 (Cenário 1 confirmado) e a Fase 1 avançou para a Fase 2. O acompanhamento de
> prioridades ativas passa a ser feito diretamente em [`docs/STATE.md`](STATE.md).

## Fase 2: Fatia vertical (Angel Island Zone + Extensibilidade)

A cobertura viva de cada item abaixo está em [`docs/DESIGN_MAP.md`](DESIGN_MAP.md) (seções 1 a 5), e
a ordem imediata de execução está em [`docs/STATE.md`](STATE.md) (seção "Fila imediata").

| Marco | Critério de saída | Requisitos | Situação em 2026-11-29 |
|-------|-------------------|-----------|------------------------|
| M2.1 Primeira entrega jogável (AIZ1) | Angel Island Ato 1 jogável do início ao fim no Chrome com a ROM do usuário, som ativo e controles responsivos (D-P4) | JOG-10 (escopo M2.1), JOG-03 | **núcleo de AIZ1 jogável entregue** (terreno, água `1284 px`, anéis, escudos, badniks, cipós, árvore oca, pedra, plataforma, Sonic/Super Sonic e Ghost); falta implementar o minichefe Fire Breath e a placa/transição de fim de ato já especificados em `docs/specs/objects/aiz1-miniboss.md` |
| M2.2 Zona completa com paridade (AIZ1 + AIZ2) | Atos 1 e 2 de Angel Island com minichefe e chefe do Ato 2; replays por ato verificados pelo harness e áudio sem estalos | JOG-05, JOG-09, JOG-10 (escopo M2.2), JOG-12, EXT-07 | **próxima fronteira após Fire Breath e Tails**: inclui carregamento pós-incêndio da AIZ2, terreno/objetos/chefe do Ato 2 e ativação sob demanda do `oracle-gx` (`docs/qa/GENESIS_PLUS_GX_DOCKER.md`) |
| M2.3 Kit de extensão v1 | Esquemas de conteúdo em texto (D-P6) com validador, guias e exemplos isolados em `content/` (fase, personagem e mecânica) sem quebrar replays originais | EXT-02 a EXT-09 | **em andamento**: fronteiras `src/core/` vs. `content/` ativas e **primeiro personagem autoral completo entregue** (`content/characters/ghost/` — Ghost e Super Ghost com 132 quadros, ADR-0025); falta formalizar validador, guias e exemplos de fase/mecânica |

**Saída da fase 2:** M2.2 e M2.3 cumpridos, consolidando a primeira zona inteira e o kit de
extensão documentado antes da expansão em escala pelas zonas restantes na Fase 3.

## Fase 3: Jogo completo (`Sonic 3 & Knuckles` — ver `docs/DESIGN_MAP.md`)

| Marco | Critério de saída | Requisitos | Situação e notas de escopo |
|-------|-------------------|-----------|----------------------------|
| M3.1 Sonic 3 completo (+ personagens) | Seis zonas da metade Sonic 3 (`AIZ`, `HCZ`, `MGZ`, `CNZ`, `ICZ`, `LBZ`) com 2 atos e chefes, special stages, bonus stages, `Sonic`, `Tails` e `Knuckles`, saves persistentes (FRAM/IndexedDB) e paridade por replay | JOG-07, JOG-09, JOG-10, JOG-13, JOG-14, JOG-18, EXT-07 | **Tails (`CHARACTER_TAILS = 1`) já puxado para prioridade #1 na fila imediata** (`docs/STATE.md:41`); demais zonas e sistemas rastreados em `docs/DESIGN_MAP.md:20-59` |
| M3.2 Ferramentas de criação v1 | Seleção direta de fase, modo de depuração, recarga rápida de conteúdo e pontos de extensão públicos versionados (`src/core/api/`) | EXT-10, EXT-11 | Depende de M2.3; telemetria inicial de debug já presente no HUD (`docs/DESIGN_MAP.md:14`) |
| M3.3 Metade Sonic & Knuckles (`MHZ` a `DDZ`) | Zonas `MHZ`, `FBZ`, `SOZ`, `LRZ`, `HPZ`, `SSZ`, `DEZ` e `DDZ` na ROM combinada S3&K (D-P1, `docs/BRIEF.md:61`) | JOG-17 | Mapeadas integralmente em `docs/DESIGN_MAP.md:39-46` para fechamento completo do jogo combinado |

## Fase 4: Publicação (só local até aqui, D-P5)

O repositório permanece **privado** no GitHub (ADR-0022); publicação externa continua fora de
escopo até esta fase (`docs/BRIEF.md:65`, `:78`).

| Marco | Critério de saída | Requisitos | Depende de |
|-------|-------------------|-----------|------------|
| M4.1 Pronto para publicar | Revisão formal de propriedade intelectual; inventário de licenças completo; licença do projeto escolhida; README declarando uso de IA e exigindo ROM do próprio usuário; operação offline após primeiro acesso | REG-01, REG-02, JOG-15 | M3.1; Revisor de Propriedade Intelectual (`docs/team/roles/ip-compliance-reviewer.md`) |
| M4.2 No ar | Hospedagem escolhida pelo Rodolfo; publicação sem nenhum byte da Sega | REG-01 | M4.1; decisão explícita do Rodolfo |

## Dependências de decisão (situação em 2026-11-29)

| Decisão | Destrava | Situação em 2026-11-29 |
|---------|----------|------------------------|
| Cópia da ROM combinada (Rodolfo) | Aceites com ROM, AIZ1 real e lockstep | **resolvida em 2026-10-17** (`docs/STATUS.md:40-49`) |
| Emulador de referência (V5, ADR-0011) | Lockstep externo de RAM e vídeo | **lista entregue (`docs/qa/EMULATOR_LIST.md`), aceite técnico intermediário delegado à Engenharia (2026-10-25) e desenho Docker pronto (`docs/qa/GENESIS_PLUS_GX_DOCKER.md`)** |
| Portão H (ADR-0021) | Código de plataforma, motor e conteúdo | **aberto em 2026-10-17** (`33d9b97`, `docs/DECISIONS.md:590-591`) |
| ADR-0009, ADR-0010, ADR-0014, ADR-0015, ADR-0016, ADR-0017, ADR-0018 | Caminho C em TS puro, sala limpa, síntese/render próprios, teto de 6 agentes | **aceitas** (`docs/DECISIONS.md:23-32`) |
| ADR-0019, ADR-0020, ADR-0022, ADR-0023, ADR-0024 | Arquitetura modular, Docker por digest, GitHub privado, avaliação V6 e contratos da casca/conteúdo | **aceitas** (`docs/DECISIONS.md:33-38`) |
| ADR-0025 (Super Sonic 5 anéis / 300 quadros e Ghost) | Variante de teste do Super Sonic e primeiro personagem autoral fora da ROM | **aceita em 2026-11-20** (`docs/DECISIONS.md:787-815`) |
| Escopo geral de arte/música por IA nos demais exemplos do M2.3 | Fechamento completo do kit de extensão M2.3 | **arte do Ghost aprovada na ADR-0025; política geral para exemplos restantes até o fechamento do M2.3** (`docs/BRIEF.md:67`) |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 a 0.6 | Criação do roadmap (caminho C em TS), dependências de ADRs, decisões R2 (container, portão H, GitHub privado, CI) e estimativas iniciais em dois cenários de ROM |
| 2026-10-17 | 0.7 a 0.10 | ROM disponível (Cenário 1 confirmado); Portão H aberto (`33d9b97`); M1.7 aceito; V7 verde no GitHub Actions (`a28279a`); M1.2 com aceite provisório (`2e4ab08`) e gatilho 5/5 da Onda 3 atendido |
| 2026-11-29 | 0.11 | Reconciliação completa para Nov/2026 (Onda D): referência explícita às fontes vivas `docs/STATE.md` e `docs/DESIGN_MAP.md`; Fase 1 consolidada como funcionalmente entregue em container; Fase 2 atualizada com AIZ1 jogável, Super Sonic/Ghost (ADR-0025) e spec do Fire Breath; Tails refletido como prioridade ativa; registro de `check-fast.sh`, gabaritos `tests/golden/` e `docs/qa/GENESIS_PLUS_GX_DOCKER.md` |
