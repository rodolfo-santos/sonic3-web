# Status

Dono: Gerente de Projeto. Atualizado a cada onda (tarefa P1, `docs/KICKOFF.md`, seção 5).

## Situação em 2026-11-08 (Rodada 2, fase 1: Marcos M1.5, M1.6, M1.7 e Revisão Visual de Angel Island Act 1)

**Resumo:** caminho C em TypeScript (`docs/BRIEF.md:50-67`), com as decisões da Rodada 2
(`docs/BRIEF.md:69-80`): tudo em container (ADR-0020), harness primeiro com portão (ADR-0021),
GitHub privado com push (ADR-0022), REA fora (ADR-0023).

- **Time:** ondas 1a, 1b, 2 e **3** executadas (commits `93feb0f`, `09b11f2`, `29222c1` e entrada em
  operação do `Desenvolvedor de Engine` após `2e4ab08` em 2026-10-17). Ativos no canvas do Maestri
  em Antigravity (Gemini 4), **6 de 6 no teto da ADR-0017** (fora o maestro `Antigravity #2` e com
  terminais antigos sem `#2` inativos/ignorados): `Gerente de Engenharia`, `Gerente de Projeto`,
  `Analista de Disassembly #2`, `Engenheiro de Plataforma Web #2`, `Engenheiro de Verificacao #2` e
  `Desenvolvedor de Engine` (`docs/team/ROSTER.md:7-12`, `:139-155`; `docs/KICKOFF.md:513-536`).
- **Base commitada e estado de código:** commit `ab656c6` (`Add Angel Island Zone Act 1 ROM extractor and terrain loop integration`) publicado em `origin/main` sobre `340b066` (`Add 320x224 software renderer (W3), terrain collision (E3) and zero-friction UX`) e `2b96bbe` (`Accept Wave 3...`).
- **Portão H: aberto em 2026-10-17** pela Gerente de Engenharia, com as provas de V0, V8, V2
  e V4 (`docs/DECISIONS.md:590-591`). W1 a W5 e as rotinas de Engine autorizadas, passando pelo
  comando único.
- **V7 concluído no GitHub Actions; V5 e V6 entregues:** V7 verde no GitHub Actions (run `39039594711`);
  V5 (lista do emulador) entregue em `docs/qa/EMULATOR_LIST.md` com recomendação de Genesis Plus GX (backup BlastEm);
  V6 (teste diferencial com núcleo 68000) concluído em `docs/qa/DIFFERENTIAL_TESTING_EVAL.md`.
- **Conclusão dos Marcos M1.5, M1.6 e M1.7:**
  - **M1.5 (Física de Pulo e Aéreo):** rotinas `Sonic_Jump`, `Sonic_JumpHeight` e `Sonic_ChgJumpDir` implementadas em `src/core/player/jump.ts` a partir de `docs/specs/player/jump.md`, com impulso inicial normal ao solo (`-0x0680`), corte de pulo ao soltar botão, aceleração da gravidade (`$0038`), controle horizontal no ar com desaceleração e recentralização;
  - **M1.6 (Colisão de Terreno com 2 Blocos e Sensores Duplos):** subsistema de colisão em `src/core/collision/` implementado conforme `docs/specs/level/collision.md` e `layout.md`, com sensores duplos nos pés (`findFloor` com sensores esquerdo e direito a 9px para cálculo de ângulo e aderência contínua à inclinação do terreno) e colisão horizontal com 2 blocos de verificação (`findWall`), suportando caminhos primário e secundário de solidez;
  - **M1.7 (Despacho de Modos e Loop de Jogo):** despacho de modos de controle implementado em `src/core/player/modes.ts` (`Sonic_MdNormal`, `Sonic_MdAir`, `stepPlayerFrame`) a partir de `docs/specs/player/modes.md`, orquestrando a transição entre solo, ar, pulo e colisão a cada quadro.
- **Revisão Visual Completa de Angel Island Act 1:**
  - **Carregamento da Selva Principal (LevelLoadBlock 26 / $0D00):** extração autêntica em `src/original/level.ts` a partir da ROM de 4 MiB com tiles secundários (`$3A944E`), blocos 16x16 secundários (`$3A458A`) e paleta `Pal_AIZ` (`$0A8B7C`) com ajuste exato de CRAM[47] = `$020E` (verde da folhagem);
  - **Plano B (céu/fundo) e Backdrop:** correção de wrap horizontal em módulo 512 (`$01FF`), cor de backdrop index 32 (VDP Reg `$8720`, linha 2 cor 0) e deformação vertical correta com paralaxe;
  - **Extração e Renderização dos Sprites Reais do Sonic:** `src/original/sonic-sprites.ts` e `docs/specs/player/sprites.md` extraindo da ROM os padrões não comprimidos (`ArtUnc_Sonic`), mapeamentos de peças (`Map_Sonic`) e comandos de PLC (`PLC_Sonic`) para desenhar o Sonic real nos estados em pé, andando, correndo, rolando, derrapando e agachado;
  - **Relógio de Quadro Preciso (59,922743 Hz):** acumulador de tempo real em `web/main.ts` com passo nominal exato (`FRAME_DURATION_MS = 1000 / 59.922743`) e limite de recuperação (`MAX_CATCHUP_STEPS = 4`) para evitar espiral da morte em monitores de alta taxa (60, 120 e 144 Hz).
- **Testes 100% Verdes no Container:**
  - **229 testes unitários do Node** aprovados sem falhas (`tests 229, pass 229, fail 0`);
  - **15 testes de navegador no Chromium** via Playwright aprovados (100% verde em 1.1m, incluindo V1, V2, V3, W1 e W2 com 60 s reais de privacidade e regressão `pagehide`);
  - **Todas as 12 etapas do comando único de checagem (`check.sh`) aprovadas:** `types-node`, `types-product`, `types-browser`, `build-browser`, `lint`, `dependencies`, `ip-check`, `ram-map`, `ci-policy`, `native-binaries`, `licenses` e `tests`.
- **ROM disponível desde 2026-10-17:** imagem de 4.194.304 bytes em `/Users/rodolfo/sonic3-rom/`, SHA-1 `cfbf98c36c776677290a872547ac47c53d2761d6`. Carregamento automático via endpoint `/api/rom` com montagem somente leitura no container ou seleção manual por botão e arrastar e soltar.

### ROM: disponível desde 2026-10-17 (bloqueio encerrado)

- O Rodolfo forneceu uma cópia da ROM combinada que estava na pasta Downloads dele; não veio da
  Steam. **A procedência é decisão e responsabilidade do Rodolfo** (maestro, via `maestri ask`,
  2026-10-17).
- A cópia é a imagem única de 4.194.304 bytes em `/Users/rodolfo/sonic3-rom/`, fora do repositório
  e somente leitura. O SHA-1 do arquivo inteiro é `cfbf98c36c776677290a872547ac47c53d2761d6`; ele e
  os hashes das duas metades conferem com os públicos (`docs/research/rom-acquisition.md:272-276`).
  A conferência foi feita pelo maestro.
- **Regra:** a ROM nunca entra no repositório, nem em imagem ou volume versionado; no container, só
  é montada somente leitura (ADR-0020, item 4, `docs/DECISIONS.md:577`).
- **O que falta para os aceites finais:** as implementações restantes, a validação com a ROM real
  e o emulador de testes, cuja lista (V5, entregue em `docs/qa/EMULATOR_LIST.md` e commitada em
  `2b96bbe`) aguarda a aprovação do Rodolfo (ADR-0011). O portão H já está aberto.

### Marcos da fase 1: aceite provisório e final

| Marco | Portão | Aceite provisório (sem ROM) | Situação em 2026-11-07 | Aceite final (com ROM) | Situação |
|-------|--------|-----------------------------|------------------------|------------------------|----------|
| M1.1 Ferramentas e ambiente | antes (faz parte do portão) | Docker com um comando, checagem de propriedade intelectual, hooks, cada um com erro injetado; lista do emulador | V0, V1, V2, V8 e V7 feitos; **V5 entregue em `docs/qa/EMULATOR_LIST.md` e commitado em `2b96bbe`** (recomendação de Genesis Plus GX acolhida pela Engenharia) | Emulador de testes instalado | liberada instalação no container (Genesis Plus GX) |
| M1.7 Esqueleto de extensibilidade, modos, controles e câmera | estrutura antes; página depois | ADR-0019, estrutura e regras no comando único; página mínima no Chrome; despacho de modos, controles e câmera | **aceito e concluído**: esqueleto da ADR-0019 aceito no A9; despacho de modos (`modes.ts`), agachar (`Sonic_Duck`), olhar para cima (`Sonic_LookUp`), Spin Dash (`SonicKnux_Spindash`) e controle de câmera vertical/horizontal integrados; especificação de câmera e limites dinâmicos de AIZ1 (`docs/specs/level/camera.md`) aprovada | Igual ao provisório | **aceito** |
| M1.6 Harness mínimo e colisão de terreno | esqueleto antes (faz parte do portão) | Replay determinístico com divergência injetada detectada; mapa de RAM inicial; colisão de terreno com 2 blocos e sensores duplos | **concluído**: replay V4, RAM inicial D3 (d); colisão de terreno com 2 blocos e sensores duplos (`src/core/collision/`) concluída e testada | Comparação com o original no emulador | depende da execução com ROM no emulador instalado (V5) |
| **Portão H** | é o portão | Provas de (a) a (d) conferidas pela Gerente de Engenharia | **aberto em 2026-10-17** (`33d9b97`); V7 concluído com execução remota verde no GitHub Actions (`207562c`, `a28279a`, run `39039594711`) | Não se aplica | |
| M1.2 ROM carregada e validada | depois | Carregador com arquivos sintéticos, duas formas de cópia (imagem de 4 MiB primeiro), nada na rede | **aceite provisório concedido e publicado em `2e4ab08`**: W2 (`docs/platform/W2.md`) verificado com testes Node e Chromium sem rede, 60 s de privacidade e regressão `pagehide` | Cópia real aceita e hash confirmado | carregamento local e via endpoint local `/api/rom` funcional; validação manual visual no Chrome do Mac pendente |
| M1.3 Primeira imagem, entidades e revisão visual | depois | Renderizador e descompressores com dados e vetores sintéticos | **concluído com ROM e dados sintéticos**: descompressores Kosinski/KosM/Nemesis aceitos; renderizador 320x224 com rampa VDP, Selva Principal (LevelLoadBlock 26), Plano B com wrap 512, backdrop 32, sprites do Sonic com bancos angulares WALK/RUN, objetos/anéis da AIZ1 e tiles animados da palmeira (`docs/specs/level/animated-tiles.md`) implementados no laço de renderização | Tela da Angel Island a partir da ROM | **concluído**: renderização real da Selva Principal, sprites do Sonic com animação angular, entidades dinâmicas (anéis, molas, espinhos, monitores) e folhagens animadas (`ArtUnc_AniAIZ1_0`) a partir da ROM de 4 MiB |
| M1.4 Entrada e áudio | depois | Teclado e cadeia de áudio com sinal sintético; sintetizador FM sem dono | controles de teclado mapeados e ativos na casca web com relógio de 59,92 Hz; AudioWorklet e sintetizador FM sem dono | Música e efeitos originais | depende da cadeia de áudio |
| M1.5 Física de pulo/aéreo e 60 fps | depois | Medição com cena sintética no Chrome do Mac; pulo e controle aéreo | **concluído**: física de pulo e controle aéreo (`jump.ts`) integrados com gravidade $0038 e velocidade -0x0680; relógio de 59,922743 Hz com acumulador estável | Revalidação com conteúdo original | loop interativo a 60 fps executando com física completa no terreno real |

Fonte da tabela: `docs/KICKOFF.md:460-549` (A9 a A11), `docs/DECISIONS.md:590-608`,
`docs/qa/proofs/2026-10-17-w2-rom.md`, `docs/specs/INDEX.md:273-305` e `git log -n 5` conferidos em
2026-11-07.

### Ambiente e entrega

- **Container:** instalação, build, testes, linter e Playwright rodam em Docker, com
  `node:24.20.0-trixie-slim` e `mcr.microsoft.com/playwright:v1.63.0-noble` fixadas por digest
  (`docs/DECISIONS.md:560-563`). No Mac ficam só Docker, git e o Chrome (`docs/BRIEF.md:76`). O
  Chrome do Mac é usado no aceite manual e na medição de quadros por segundo (`docs/KICKOFF.md`,
  Adendo 1, A2).
- **CI:** GitHub Actions com o mesmo comando único, só na parte que não precisa de ROM (ADR-0021,
  decisão 3). V7 (B-46) concluído: 11/11 provas locais da política (`docs/qa/proofs/2026-10-17-v7-ci.md:3-6`,
  commit `207562c`), correção de permissão do volume `dist` no runner Linux
  (`docs/qa/proofs/2026-10-17-ci-dist-permissions.md:3-25`, commit `a28279a`) e execução remota
  verde confirmada no GitHub Actions (run `39039594711`, `docs/KICKOFF.md:509-510`).
- **Push:** a Gerente de Engenharia faz push para o repositório privado
  `rodolfo-santos/sonic3-web` depois de cada commit; nunca force push, nunca público
  (`docs/BRIEF.md:78`; ADR-0022). Remoto `origin` conferido com `git remote -v` em 2026-10-12;
  último commit publicado: `83b0859` (conferido em 2026-11-07).

### Próximos passos (Rodada 2)

1. **Instalação do emulador V5 no container:** com a recomendação técnica de Genesis Plus GX (backup
   BlastEm em `docs/qa/EMULATOR_LIST.md`) acolhida, preparar o serviço de testes com oráculo para
   iniciar as comparações de RAM e quadro a quadro com o jogo original.
2. **Cadeia de áudio (M1.4 / W4):** implementação do AudioWorklet para efeitos e reprodução de som
   sem latência e sem engasgos no navegador.
3. **Aceite visual manual no Chrome do Mac:** conferência no navegador host com a cópia real da ROM
   fornecida pelo Rodolfo.
4. **Transição para a Fase 2 (Fatia Vertical / M2.1):** avanço para Angel Island Zone Ato 1 jogável
   de ponta a ponta com suporte a loop de terreno completo e objetos da fase.
5. **Datas:** não há novo prazo aprovado nesta retomada. As faixas do `docs/ROADMAP.md` são
   estimativas anteriores, a recalibrar com evidência do piloto e da implementação.

## Decisões do Rodolfo (2026-10-12)

| Tema | Decisão | Fonte |
|------|---------|-------|
| Caminho e fork | C, do zero, sem fork | `docs/BRIEF.md:54`, `:56` |
| Linguagem | TypeScript puro; física em ponto fixo; WebAssembly só se a medição pedir | `docs/BRIEF.md:55` |
| Disassembly | Clone local para leitura, com sala limpa; clone parcial (ADR-0010) | `docs/BRIEF.md:57`, `:93-99` |
| Emulação proibida | Só rodar o driver de som original emulado | `docs/BRIEF.md:58` |
| Emulador para testes | Sim, com versão, origem e hash aprovados antes de instalar | `docs/BRIEF.md:59` |
| Paralelismo e gasto | Até 6 agentes em paralelo, sem contar o maestro; assinatura Claude Team, sem teto em dólar | `docs/BRIEF.md:60`, `:74-75` |
| D-P1 a D-P6 | Sonic 3 primeiro; ROM combinada (cópia fornecida em 2026-10-17); Mac com Chrome e teclado; Angel Island ato 1 no M2.1; só local até a fase 4; arquivos de texto com guia | `docs/BRIEF.md:61-66` |
| Toolchain (R2-1) | Anexo A do `docs/KICKOFF.md` aprovado como está | `docs/BRIEF.md:73` |
| Docker (R2-4) | Tudo em container; imagens oficiais | `docs/BRIEF.md:76` |
| Harness primeiro (R2-5) | Nenhum código de engine ou funcionalidade antes do harness verde | `docs/BRIEF.md:77` |
| GitHub (R2-6) | Repositório privado; push depois de cada commit; nunca force push; nunca público | `docs/BRIEF.md:78` |
| Onda 1a (R2-7) | Liberada (executada) | `docs/BRIEF.md:79` |
| REA (R2-8) | Não instalado | `docs/BRIEF.md:80` |

## Pendências do Rodolfo

| Pendência | Quando | Onde |
|-----------|--------|------|
| Arte e música geradas por IA no conteúdo novo | até o M2.3 (`docs/BRIEF.md:67`) | B-39 |
| D-P8 (informar): chefes do M3.1 seguem o jogo combinado; decidido pela Gerente de Projeto, reversível | M3.1 | `docs/PRODUCT.md:213` |

Resolvidas: aprovação da toolchain (`docs/BRIEF.md:73`); teto de gasto com API, substituído pelo teto
de 6 agentes (`docs/BRIEF.md:60`, `:75`); ROM (B-00) e D-P7 (nome livre), em 2026-10-17; delegação do
aceite técnico intermediário (incluindo escolha e instalação de emulador V5) à Gerente de Engenharia
em 2026-10-25 (o Rodolfo não precisa ser acionado a cada micro-aceite dos agentes).

## Riscos

Escala: probabilidade e impacto em baixo, médio ou alto. Classificação da Gerente de Projeto
[dedução], com a evidência que a sustenta.

| Id | Risco | Prob. | Impacto | Mitigação | Dono | Evidência |
|----|-------|-------|---------|-----------|------|-----------|
| R-17 | Conteúdo da Sega chegar ao GitHub, agora que o repositório tem cópia fora do Mac | baixo | alto | Checagem de propriedade intelectual no comando único, hook `pre-commit`, CI como segunda checagem; repositório nunca público | Gerente de Engenharia (commit e push); Engenheiro de Verificacao (checagens) | ADR-0022, consequências; ADR-0021, decisão 3 |
| R-18 | Aceite automático roda no navegador do container do Playwright, não no Chrome do Mac exigido pelo JOG-11 | médio | baixo | Aceite manual e medição de fps no Chrome do Mac; JOG-11 ajustado no `docs/PRODUCT.md` | Gerente de Projeto | `docs/KICKOFF.md`, Adendo 1, A2 |
| R-19 | Minutos de CI do plano da conta acabarem | baixo | baixo | Execuções curtas; CI em push na `main` e sob demanda. O plano da conta do Rodolfo não foi conferido | Gerente de Engenharia | ADR-0021, decisão 3 (2.000 minutos por mês no GitHub Free para repositório privado, [GitHub Docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions), acesso 2026-10-12, citado pela Gerente de Engenharia) |
| R-13 | Clone completo da disassembly traria arquivos com o tamanho das ROMs e executáveis | médio | alto | Clone parcial sem blobs, só `*.asm` e documentação, num commit fixo (ADR-0010) | Gerente de Engenharia | `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada e 6 `.exe` na árvore da skdisasm (`gh api repos/sonicretro/skdisasm/git/trees/HEAD?recursive=1`, acesso 2026-10-12) |
| R-14 | Código feito antes da paridade precisa ser refeito quando a ROM chegar | médio | médio | Piloto de física limitado a 10 a 20 unidades; exemplos do kit só depois da engine | Gerente de Engenharia | `docs/ai/AI_PLAYBOOK.md`, seção 8.3; `docs/ROADMAP.md`, princípio 6 |
| R-15 | Sintetizador FM sem dono na Rodada 2 atrasa o áudio original | médio | médio | Entra quando abrir vaga no teto de 6 agentes; cadeia de áudio tem dono (W4) | Gerente de Engenharia | Teto em `docs/BRIEF.md:60`; `docs/KICKOFF.md`, seção 3 |
| R-01 | Pedido de remoção (takedown) ou problema jurídico, maior por depender da disassembly | médio | alto | REG-01, ROM sempre do usuário, sala limpa e clone parcial (ADR-0010), repositório privado e só local até a fase 4 (D-P5) | Gerente de Engenharia | Takedowns de 2026 em `docs/BRIEF.md:88-92` |
| R-02 | Licença de código de terceiros contamina o projeto | baixo | médio | Código próprio do zero (ADR-0015); regras de estudo sem copiar código; inventário de licenças | Gerente de Engenharia | `docs/reuse/CANDIDATES.md`, seção 5 |
| R-04 | Extensibilidade fica para depois sob pressão de "fazer rodar" | médio | alto | Estrutura e regras do M1.7 dentro do portão; esquemas (B-24) logo depois; M2.3 com critério de saída | Gerente de Projeto | Objetivos de mesmo peso (`docs/BRIEF.md:12-13`) |
| R-05 | Escopo grande no caminho C: ninguém recriou o Sonic 3 em TypeScript; física idêntica, volume de objetos e áudio FM são os pontos difíceis | alto | alto | Primeira entrega pequena (M2.1); verificação quadro a quadro; reavaliação ao fim da fase 2 | Gerente de Engenharia (execução), Gerente de Projeto (escopo) | `docs/CONSOLIDATED.md:16-24` |
| R-06 | Agentes de IA "passam" nos testes alterando os testes ou o ambiente | médio | alto | Engenheiro de Verificacao dono do harness e da configuração das checagens; hooks impedem quem implementa de editar (ADR-0021, decisão 2) | Gerente de Engenharia | `docs/team/roles/verification-engineer.md:168`; `docs/ai/AI_PLAYBOOK.md`, seção 6 |
| R-07 | Testes de paridade precisam da ROM local, então não rodam no CI | alto | médio | CI só com a parte sem ROM (EXT-07); paridade roda no Mac quando houver ROM | Gerente de Engenharia | ADR-0001; ADR-0021, decisão 3 |
| R-09 | Documentos desalinhados depois de mudanças (o BRIEF foi renumerado três vezes em 2026-10-12) | médio | baixo | Cada dono reconfere citações de linha ao mudar um documento citado | Gerente de Projeto | Citações do BRIEF deslocadas pela Gerente de Engenharia e conferidas pela Gerente de Projeto em 2026-10-12 |
| R-21 | Troca automática de modelo (Claude para Codex e Gemini) apaga o histórico de conversa dos agentes no meio da rodada | alto | médio | Cada agente mantém o arquivo de passagem de trabalho em `.maestri/handoff/` ao fim de cada passo; documentos do repositório são a fonte de verdade | Cada agente; maestro | Mensagem do maestro em 2026-10-17: Claude com 97% do limite semanal, reinício em 2026-10-18 às 17h59; vigia `tools/team/agent-failover.py` |
| R-22 | Questionamento sobre a procedência da cópia da ROM, que veio da pasta Downloads do Rodolfo e não da Steam | baixo | médio | Procedência é decisão e responsabilidade do Rodolfo; a ROM fica fora do repositório, nunca é publicada e só é montada somente leitura (ADR-0020); projeto só local até a fase 4 (D-P5) | Rodolfo | Maestro, via `maestri ask`, 2026-10-17; `docs/DECISIONS.md:577` |

Riscos encerrados: R-03 (caminho D virar emulador: D não foi escolhido), R-08 (custo com API:
substituído pelo teto de 6 agentes, `docs/BRIEF.md:75`), R-10 (gargalo de decisão) e, em 2026-10-17,
R-11, R-12 e R-20 (a ROM chegou como imagem única, com hash conferido) e R-16 (portão aberto
no commit `33d9b97`, `docs/DECISIONS.md:590-591`).

## Histórico de rodadas

| Data | Rodada | Resumo |
|------|--------|--------|
| 2026-10-12 | 1 | Discovery concluído e commitado; caminho A descartado; Rodolfo escolheu C, do zero, em TypeScript; falta de ROM é o bloqueio principal |
| 2026-10-12 | 2 (início) | Decisões R2: container, harness primeiro com portão, GitHub privado com push, REA fora; onda 1a executada; portão fechado; ROM ainda ausente |
| 2026-10-17 | 2 (meio) | Ondas 1b e 2 executadas; V0, V1, ADR-0019, D1, D2, pesquisa da ROM, desenho da casca e esquemas entregues; portão ainda fechado; ROM ausente; D-P7 pendente do Rodolfo |
| 2026-10-17 | 2 (meio) | ROM fornecida pelo Rodolfo e conferida; bloqueio encerrado; aceites finais dependem do portão H e do emulador de testes; D-P7 decidida: nome livre |
| 2026-10-17 | 2 (retomada) | Reconciliação com `33d9b97`: portão H aberto e M1.7 aceito; V8, V2 e V4 feitos; V7 aprovado localmente; W1 implementado e verificado automaticamente e por HTTP no Mac, com aceite visual manual pendente; W2 não iniciado; emulador e especificações de compressão/fase pendentes |
| 2026-10-17 | 2 (Antigravity) | W1 e V7 publicados (`207562c`, `a28279a`) com CI remoto verde no GitHub Actions (run `39039594711`); W2 (M1.2 provisório, 65/65 Node e 12/12 Chromium) e D3 (b) (5/5 especificações do gatilho) aprovados e publicados em `2e4ab08`; Onda 3 executada com `Desenvolvedor de Engine` em operação (`B-14` feito, 6/6 no teto); `B-38`, `B-17`, `V5` e `V6` em andamento |
| 2026-10-24 | 2 (Onda 3) | Aceite formal da Onda 3 publicado no commit `2b96bbe`: D3 (c) e D3 (e) formalmente aprovadas (12/12 especificações em `docs/specs/`); V5 (`docs/qa/EMULATOR_LIST.md`) submetido à aprovação do Rodolfo; V6 (`docs/qa/DIFFERENTIAL_TESTING_EVAL.md`) concluído; piloto de física E1/E2 (`src/core/`) e descompressores de W3 (`src/original/`) aceitos com 127 testes no Node e 12 no Chromium |
| 2026-10-26 | 2 (Zero-Friction & Renderizador) | Renderizador de software 320x224 com rampa VDP (W3 parte 2), subsistema de colisão com terreno E3 (`findFloor`/`findWall`), escala inteira no Canvas (V1/V2/V3), carregamento automático de ROM via backend (`GET /api/rom`) com botão `[ ▶ COMEÇAR JOGO ]` e simulação interativa a 60 fps com controles no teclado (setas, espaço, Z, X, C). 152 testes Node e 15 testes Playwright 100% verdes |
