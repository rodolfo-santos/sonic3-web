# Benchmark: projetos parecidos com "Sonic 3 no navegador"

Dono: Pesquisador de Benchmark. Rodada 1 (discovery), com o Adendo 1 (extensibilidade) e o
Adendo 2 (caminho A descartado) do `docs/KICKOFF.md`. Atualizado em 2026-10-12.

Fontes completas, com o que cada uma sustenta: `docs/benchmark/SOURCES.md`.

## Como ler

- Todas as fontes foram abertas em 2026-10-12. Cada fato traz o link e "(acesso 2026-10-12)".
- `[dedução]` marca inferência minha. `[terceiros]` marca blog, fórum, agregador, imprensa ou
  vídeo. `[fonte antiga: AAAA-MM]` marca fonte (ou último sinal de atividade) com mais de 12
  meses. `[via busca]` marca dado lido no resumo de um buscador porque a página recusou a
  leitura direta (HTTP 403); vale como pista, não como prova.
- Metadados de GitHub (licença, estrelas, último commit, última release) vêm da API do GitHub
  (`api.github.com/repos/<dono>/<repo>`, `.../commits?per_page=1`, `.../releases/latest`).
- Caminhos, conforme `docs/BRIEF.md`: **B** port de engine existente; **C** reimplementação
  própria; **D** decompilação para C legível (ou recompilação, com a ressalva do BRIEF:
  se o hardware do Mega Drive continua emulado por baixo, fica perto demais de um emulador).
  **A (emulação) foi descartado pelo Rodolfo em 2026-10-12**; emuladores aparecem só na nota
  "Emuladores: ferramenta de referência para testes".
- Os dois objetivos (BRIEF): **Obj. 1** rodar o Sonic 3 no Chrome; **Obj. 2** repositório
  extensível (novas fases, personagens e mecânicas).
- Extensibilidade, escala usada no quadro: **Alta** (sistema de mods ou API documentada e
  comunidade publicando conteúdo novo), **Média** (código-fonte editável e algum mecanismo de
  extensão, pouca comunidade ou pouca documentação), **Baixa** (só editando código gerado ou
  dados binários), **Não encontrado**.
- Âncoras estáveis: categoria 3 em `#cat-3`, categoria 4 em `#cat-4`, cada projeto em
  `#p-<slug>` (combinado com a Especialista em IA, que referencia este arquivo no playbook).

## Resumo

1. **Já existe Sonic 3 & Knuckles rodando no navegador sem ser emulador de console:** o
   Sonic 3 A.I.R. (engine Oxygen, C++) tem build oficial para WebAssembly, em beta pública
   de 2026-03-28, que pede a ROM do próprio usuário. É a prova mais forte do caminho B e a
   referência mais completa de extensibilidade (sistema de mods e mods publicados; fases novas só
   substituem atos existentes, segundo o manual de modding).
   Ressalva: a própria engine "emula aspectos do hardware do Mega Drive" na medida em que o
   jogo precisa ([README](https://github.com/Eukaryot/sonic3air#repository-overview), acesso 2026-10-12).
2. **Recompilação estática do Sonic 3 para C já existe, mas é nativa, não web:**
   Sonic3AndKnucklesRecomp (release v0.5.2 de 2026-10-03), com indício de uso de IA (CLAUDE.md e selo R.A.I.D. no README), com Sonic 3
   sozinho em "Playable bring-up" e o cartucho combinado em "early bring-up". Mantém VDP, som
   e Z80 emulados por código próprio (clean-room), exatamente o ponto de atenção do BRIEF.
3. **Não achei decompilação "matching" do Sonic 3 em C, nem reimplementação completa do
   Sonic 3 em TypeScript, JavaScript ou Rust.** O caminho C não tem precedente direto; os
   precedentes estão em outros jogos (sm64js em JavaScript, Chromatron em Rust, Snatcher em
   TypeScript, este último só como relato do autor).
4. **Recriações de outros clássicos que rodam no navegador seguem o mesmo padrão:** código
   recriado (decomp ou reimplementação) compilado com Emscripten, mais o arquivo de dados do
   próprio usuário carregado no navegador (diabloweb, OpenRCT2, OpenTTD, GTA III/Vice City da
   DOS.Zone). Esse é o padrão que atende à regra 1 do BRIEF.
5. **IA em decompilação já entrega resultado medido:** Snowboard Kids (N64) 100% matching
   em 84 dias; Klonoa (GBA) em 51%; Babylonian Twins (Amiga, 68000) portado para Godot pelo
   próprio autor do jogo com Claude Code. Em 68000 de Mega Drive, o uso declarado de IA está
   nos recompiladores do mstan e no db4a (todos com CLAUDE.md no repositório).
6. **Legal:** não encontrei ação da Sega contra disassembly, decompilação, A.I.R. ou
   recompilação de Sonic; a Sega já tirou do ar um remake de fã de Streets of Rage (2011) e
   declara tolerar fan games sem lucro (2021, declaração informal). Os takedowns de 2026
   atingiram reconstruções feitas com IA de Activision e Bethesda, e a Take-Two contestou ports
   web de GTA feitos a partir de decompilação.

## Quadro comparativo

Ordem: Sonic 3 primeiro, depois Sonic e Mega Drive, depois outros clássicos, IA e
ferramentas. "Web" = roda no navegador hoje.

| # | Projeto | Cat. | Caminho | Stack | Licença | Última atividade | Web | Extensibilidade | Situação legal |
|---|---------|------|---------|-------|---------|------------------|-----|-----------------|----------------|
| 1 | [Sonic 3 A.I.R.](#p-s3air) | 1 | B | C++, Oxygen + lemonscript, SDL2/OpenGL | GPL-3.0 + aviso de não comercial | commit 2026-09-20 | sim (beta) | Alta para mecânicas e personagens; limitada para fases (só atos existentes) | sem ação da Sega encontrada |
| 2 | [A.I.R. para iOS e Web](#p-s3air-web) | 1, 2 | B | Emscripten, GLES2, IDBFS | GPL-3.0 | beta 2026-03-28 | sim | Alta (manual diz que mods entram por zip na web; não testado) | idem |
| 3 | [Sonic3AndKnucklesRecomp](#p-s3k-recomp) | 1, 3, 4 | D (hardware emulado) | C gerado da ROM, CMake, SDL2 | PolyForm Noncommercial; dependências atuais permissivas (AGPL removida do motor em 2026-07-27) | release 2026-10-03 | não | Baixa | sem ação encontrada; risco nos binários |
| 4 | [Sonic 3'Mixed](#p-s3-mixed) | 1 | C | C | sem licença | 2019-09-04 | não | Não encontrado | cancelado |
| 5 | [Ports web das decomps RSDK](#p-rsdk-web) | 2 | B | Emscripten | sem licença | 2022/2023 | sim | Baixa | risco: provável hospedagem de dados do jogo |
| 6 | [SRB2 WASM](#p-srb2-wasm) | 2 | B | C, Emscripten | GPL-2.0 | 2025-04-12 | sim | Não verificado | fan game com assets próprios |
| 7 | [Open Sonic JS](#p-opensonic-js) | 2 | C | TypeScript | MIT | 2023-07-24 | sim | Não verificado | sem ação encontrada |
| 8 | [Motobug Engine](#p-motobug) | 2 | C | JavaScript | sem licença | 2022-04-06 | sim | Não verificado | sem ação encontrada |
| 9 | [CuckySonic](#p-cuckysonic) | 2 | C | C/C++ | MIT | 2020-07-10 (cancelado) | não | Não encontrado | sem ação encontrada |
| 10 | [skdisasm](#p-skdisasm) | 3 | base de C e D | assembly 68000 (AS) | sem licença; aviso de não comercial | commit 2026-10-11 | não se aplica | Média (via SonLVL) | contém código e dados da Sega |
| 11 | [Decompilações RSDK v3/v4/v5](#p-rsdk) | 2, 3 | B (outros Sonic) | C/C++ | licença própria não comercial | commits 2026-09/10 | via forks | Alta | exigem assets comprados |
| 12 | [segagenesisrecomp](#p-segagenesisrecomp) | 3, 4 | D (hardware emulado) | C | PolyForm Noncommercial | commit 2026-10-08 | não | Baixa | sem ação encontrada |
| 13 | [Sonic 1 e 2 Recomp](#p-s1-s2-recomp) | 3, 4 | D (hardware emulado) | C | PolyForm NC / sem licença | release 2026-10-08 | não | Baixa | sem ação encontrada |
| 14 | [genrecomp](#p-genrecomp) | 3 | D (chips do GPGX) | C | MIT (+ GPGX não comercial) | commit 2026-09-29 | não | Baixa | sem ação encontrada |
| 15 | [db4a (Dune, Mega Drive)](#p-db4a) | 3, 4 | D | C | MIT | commit 2026-09-03 | não | Não encontrado | versiona a ROM do Dune (1 MiB); sem ação encontrada |
| 16 | [Sonic CD decomp (BenoitRen)](#p-soniccd-decomp) | 3 | D | C | não informada | não informada | não | Não encontrado | sem ação encontrada |
| 17 | [Unleashed Recompiled](#p-unleashed-recomp) | 3, 5 | D (outro Sonic) | C++ | GPL-3.0 | commit 2026-06-29 | não | Não verificado | sem ação da Sega encontrada |
| 18 | [N64Recomp](#p-n64recomp) | 3 | D (ferramenta) | C++ | MIT | commit 2026-05-27 | não | Não verificado | ferramenta, sem jogo |
| 19 | [diabloweb / DevilutionX](#p-diabloweb) | 2 | D para web (outro jogo) | C++ para WASM | sem licença / Sustainable Use | 2022-05 / 2026-10 | sim | Alta (DevilutionX) | dados do usuário |
| 20 | [OpenRCT2](#p-openrct2) | 2 | C (outro jogo) | C++, Emscripten | GPL-3.0 | release 2026-10-10 | build web no repo | Alta | exige arquivos originais |
| 21 | [OpenTTD](#p-openttd) | 2 | C (outro jogo) | C++, Emscripten | ver COPYING.md | commit 2026-10-12 | build web no repo | Alta | dados livres ou originais |
| 22 | [Super Mario 64: decomp, sm64js e web](#p-sm64-web) | 2, 3 | D e C (outro jogo) | C; JavaScript | CC0 / WTFPL | 2023-08 / 2025-02 | sim | Média | exige ROM; Nintendo já agiu contra recriação web (2015) |
| 23 | [OpenLara](#p-openlara) | 2 | C (outro jogo) | C, WebGL | BSD-2-Clause | commit 2026-07-26 | sim (demo) | Não verificado | sem ação encontrada |
| 24 | [GTA III e Vice City no navegador (DOS.Zone)](#p-re3-web) | 2, 5 | D para web (outro jogo) | re3/reVC, WebAssembly | MIT (revcdos) / não informada | 2026-08 | sim | Não verificado | Take-Two contestou; equipe disputou |
| 25 | [Snowboard Kids decomp](#p-snowboard-kids) | 4 | D (método) | C, IDO | sem licença | commit 2026-10-10 | não | Não se aplica | exige cópia do jogo |
| 26 | [Klonoa EoD e Mizuchi](#p-klonoa-mizuchi) | 4 | D (método) | C, agbcc; TypeScript | MIT | commit 2026-09/10 | não | Não se aplica | exige ROM |
| 27 | [Snatcher (Sega CD) com agentes](#p-snatcher-ts) | 4 | C | TypeScript (relato); C++ | não informada / sem licença | 2026-10-05 | relato: sim | Não encontrado | "bring your own disc" |
| 28 | [Babylonian Twins (Amiga para Godot)](#p-babylonian-twins) | 4 | C (jogo próprio) | 68000 para Godot 4 | proprietária (autor) | post 2026-09-01 | não | Não se aplica | autor é o dono |
| 29 | [Chromatron (Quesma)](#p-chromatron) | 4 | C | C, C++, Rust para WASM | não informada | post 2026-03-04 | sim | Não se aplica | permissão não mencionada |
| 30 | [GhidraMCP](#p-ghidramcp) | 4 | ferramenta (C, D) | Java, Python | Apache-2.0 | release 2026-10-10 | não se aplica | não se aplica | ferramenta |
| 31 | [ReVa](#p-reva) | 4 | ferramenta (C, D) | Java | Apache-2.0 | release 2026-09-03 | não se aplica | não se aplica | ferramenta |
| 32 | [ida-pro-mcp](#p-ida-pro-mcp) | 4 | ferramenta (C, D) | Python | MIT | commit 2026-09-26 | não se aplica | não se aplica | depende do IDA Pro |
| 33 | [decomp.me](#p-decompme) | 4 | ferramenta (D) | TypeScript, Python | MIT | commit 2026-10-12 | site web | não se aplica | ferramenta |
| 34 | [LLM4Decompile](#p-llm4decompile) | 4 | ferramenta (D) | Python | MIT | commit 2026-02-12 | não | não se aplica | ferramenta |
| 35 | [iw4L](#p-iw4l) | 4, 5 | C (outro jogo) | Rust, bevy, wgpu | Apache-2.0 | commit 2026-10-12 | não | Não verificado | exemplo de risco de segurança |
| 36 | [SonLVL](#p-sonlvl) | ferramenta | conteúdo (C, D) | C#/.NET | sem licença | commit 2026-08-30 | não | é a ferramenta de extensão | edita dados da disassembly |
| 37 | [ClownMapEd](#p-clownmaped) | ferramenta | conteúdo (C, D) | C++/Qt, versão web | AGPL-3.0 | release 2026-08-16 | sim | é a ferramenta de extensão | sem ação encontrada |
| 38 | [RetroED](#p-retroed) | ferramenta | conteúdo (B, RSDK) | C++ | GPL-3.0 | commit 2026-10-06 | não | é a ferramenta de extensão | sem ação encontrada |

Fora do quadro, por decisão do Adendo 2: emuladores (ver a nota no fim) e ROM hacks
(Sonic 2 Community's Cut, Sonic 3 Complete), usados só para validar a dedução do BRIEF.

## Top 5 referências

Critério: o quanto cada projeto ajuda a decidir e a executar B, C ou D, pesando igual os
dois objetivos, mais maturidade, licença e risco legal.

### 1. Sonic 3 A.I.R. e o build web do Sappharad ([ficha](#p-s3air))

- **Por quê:** é a única recriação completa do Sonic 3 & Knuckles que já roda no navegador
  sem ser emulador de console, com a ROM do usuário carregada localmente e saves no navegador.
- **Obj. 1:** atende hoje, em beta, com limites declarados ("all content must fit into
  memory"; trilha remasterizada fora por padrão) ([página da beta](https://projects.sappharad.com/s3air_ios/20260328_beta/), acesso 2026-10-12).
- **Obj. 2:** é a referência mais forte: gerenciador de mods na engine
  ([ModManager.cpp](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/oxygenengine/source/oxygen/engine/modding/ModManager.cpp)),
  mods de exemplo e manual de modding no repositório
  ([doc/sample-mods](https://github.com/Eukaryot/sonic3air/tree/main/Oxygen/sonic3air/_master_image_template/doc/sample-mods),
  [Modding.pdf](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf)),
  e mods publicados, inclusive um framework de personagens extras
  ([GameBanana 650382](https://gamebanana.com/mods/650382)) (acesso 2026-10-12).
- **Limites de extensão documentados:** fase "nova" só substitui layout, objetos e anéis de
  atos que já existem; sprites só substituem os existentes ("no new sprites or animations can
  be added"); mudança de dado fora disso é injeção binária na ROM "only really usable for
  experts on S3&K ROM hacking" ([Modding.pdf, p. 12-13, 16, 19](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).
  Num fork esses limites podem ser removidos, porque temos o código da engine [dedução].
- **Cuidado:** GPL-3.0 obriga o derivado a ser GPL-3.0; a engine emula aspectos do hardware;
  os scripts seguem a estrutura do código original por endereço de ROM (ver ficha).

### 2. Sonic3AndKnucklesRecomp e segagenesisrecomp ([ficha](#p-s3k-recomp))

- **Por quê:** é o precedente mais próximo do caminho D para o próprio Sonic 3, feito com
  agentes de IA, com método verificável (verificação cruzada entre o código recompilado e um
  interpretador 68000 próprio, que em 2026-07-27 substituiu os alvos "oracle" com clownmdemu;
  anotações de Ghidra reproduzíveis; disassembly fixada como submódulo)
  ([CLAUDE.md do motor:12-17](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md#L12-L17), acesso 2026-10-12).
- **Obj. 1:** não atende (só nativo x64; não achei alvo web). **Obj. 2:** fraco (o C é gerado
  a cada build; extensões são "mods" opt-in como widescreen).
- **Cuidado:** mantém VDP, som e Z80 como emulação própria (o alerta do BRIEF para o D);
  licença PolyForm Noncommercial. O motor removeu a dependência AGPL (clownmdemu) em
  2026-07-27 e hoje lista ymfm (BSD-3-Clause), superzazu/z80 (MIT) e SDL2 (zlib)
  ([CLAUDE.md:12-17](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md#L12-L17), [THIRD-PARTY-LICENSES.md:10-19](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md#L10-L19), acesso 2026-10-12);
  o README do jogo diz que os binários de release são "AGPL-free clean-room builds".

### 3. skdisasm com SonLVL e ClownMapEd ([ficha](#p-skdisasm), [SonLVL](#p-sonlvl), [ClownMapEd](#p-clownmaped))

- **Por quê:** é a especificação de referência que todos os outros usam (A.I.R. não, mas o
  recompilador e as ferramentas sim) e mostra quais dados de fase existem e como se separam.
- **Obj. 1:** indireto (guia para C e D). **Obj. 2:** o mapeamento do SonLVL para Sonic 3 & K
  lista, por fase, arte, blocos, chunks, layout, objetos, anéis, posição inicial, paletas,
  tiles animados e colisão ([SonLVL.ini](https://github.com/sonicretro/SonLVL/blob/master/INI%20Files/Sonic%203K%20Git%20INIs/SonLVL.ini), acesso 2026-10-12):
  é um bom modelo do formato de dados de fase que o nosso repositório precisaria expor
  [dedução]. O ClownMapEd prova que um editor de sprites do Sonic roda no navegador.
- **Cuidado:** a disassembly contém código e dados da Sega; só citar arquivo e linha.

### 4. Decompilações RSDK e RetroED ([ficha](#p-rsdk), [RetroED](#p-retroed))

- **Por quê:** é o ecossistema mais maduro de Sonic recriado com mods: carregador de mods
  embutido nas três versões, editor de fases (RetroED), wiki de modding e mods publicados.
- **Obj. 1:** prova que engine de Sonic decompilada roda no navegador (forks com Emscripten),
  mas não cobre o Sonic 3. **Obj. 2:** é o melhor modelo de arquitetura extensível.
- **Cuidado:** licença proíbe uso comercial; exige assets comprados; os ports web encontrados
  parecem hospedar os dados do jogo [dedução].

### 5. OpenRCT2, como modelo de arquitetura ([ficha](#p-openrct2))

- **Por quê:** é uma reimplementação de um jogo escrito em assembly que hoje roda no navegador
  a partir do próprio repositório, exige os arquivos originais do usuário e tem API de plugins
  documentada.
- **Obj. 1:** mostra o caminho técnico (Emscripten, pasta `emscripten/` no repositório).
  **Obj. 2:** modelo de extensão por plugins com tipos publicados
  ([openrct2.d.ts](https://github.com/OpenRCT2/OpenRCT2/blob/develop/distribution/scripting/openrct2.d.ts), acesso 2026-10-12).
- **Cuidado:** outro jogo e outro gênero; vale como modelo, não como código reaproveitável.

Leitura para o Adendo 3 (fork ou inspiração) [dedução; o veredito é do Analista de
Repositorios Open Source em `docs/reuse/CANDIDATES.md`]: o único candidato real a fork é o
Sonic 3 A.I.R. (único S3&K completo, já roda na web, tem mods); o Sonic3AndKnucklesRecomp é
inspiração (descoberta, anotações, oracle), não fork (licença não comercial, hardware emulado,
sem web); os demais do top 5 são inspiração.

Menções honrosas: Snowboard Kids e Klonoa (método de decompilação com IA, ver
`docs/ai/AI_PLAYBOOK.md`), sm64js (port da decompilação para JavaScript puro, sem WASM) e
diabloweb (arquivo de dados do usuário carregado no navegador).

## Leitura por caminho (B, C, D) e nota sobre A

### B: port de engine existente

- **Prova no navegador:** sim, para o próprio Sonic 3 & K: [A.I.R. web](#p-s3air-web). Para
  outros Sonic: ports web das [decompilações RSDK](#p-rsdk-web).
- **Maturidade:** A.I.R. estável no PC (v26.03.28.0) e beta na web; RSDK estável no PC, ports
  web de 2022/2023 sem manutenção [fonte antiga: 2023-01].
- **Risco legal:** médio [dedução]. A.I.R. está no ar desde 2021 sem ação da Sega encontrada,
  exige a ROM e declara ser sem fins lucrativos; mas os scripts seguem o código original
  rotina a rotina (anotações de endereço) e a engine emula partes do hardware.
- **Obj. 1:** atende já (beta). **Obj. 2:** atende bem para mecânicas e personagens (scripts
  que substituem funções originais, mods publicados); fica limitado para fases (só troca layout,
  objetos e anéis de atos existentes) e sprites (só substituição), conforme o
  [Modding.pdf](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf) (acesso 2026-10-12). Num fork, esses limites seriam trabalho nosso
  na engine [dedução]. Outro limite: ficar preso à linguagem lemonscript e à GPL-3.0.
- **Reaproveitaríamos:** a engine inteira, o build Emscripten, o carregamento da ROM pelo
  navegador e o sistema de mods. Pergunta aberta para o Rodolfo: a "simulação de aspectos do
  hardware" dentro do A.I.R. conflita com a decisão "não é um emulador"? [dedução: é bem menos
  que um emulador de console, mas não é zero].

### C: reimplementação própria

- **Prova no navegador:** não há para o Sonic 3. Há para outros jogos: [sm64js](#p-sm64-web)
  (JavaScript nativo a partir da decompilação), [Chromatron](#p-chromatron) (Rust para WASM,
  feito com agentes), [Snatcher](#p-snatcher-ts) (TypeScript, só relato do autor),
  [OpenLara](#p-openlara), [OpenRCT2](#p-openrct2), [OpenTTD](#p-openttd). Engines de Sonic
  na web ([Open Sonic JS](#p-opensonic-js), [Motobug](#p-motobug)) não reproduzem o Sonic 3.
- **Maturidade para Sonic 3:** nenhuma. [Sonic 3'Mixed](#p-s3-mixed) e
  [CuckySonic](#p-cuckysonic) foram cancelados.
- **Risco legal:** menor no código se ele for escrito a partir de especificação e o conteúdo
  vier da ROM em tempo de execução; continua havendo risco de obra derivada se o código for
  transcrito da disassembly [dedução].
- **Obj. 1:** só no fim de um projeto longo. **Obj. 2:** é o que melhor atende, porque a
  arquitetura (dados de fase, objetos, personagens) é desenhada por nós desde o começo.
- **Reaproveitaríamos:** a disassembly e o SonLVL como especificação, ClownMapEd como
  referência de ferramenta web, o método de verificação quadro a quadro do Snatcher e do
  Chromatron, e um emulador apenas como oráculo de testes.

### D: decompilação para C (ou recompilação)

- **Prova no navegador:** não há para Mega Drive. Há para outros jogos com decompilação em C:
  [diabloweb](#p-diabloweb), [Super Mario 64 web](#p-sm64-web), [GTA III/Vice City da
  DOS.Zone](#p-re3-web). Para o Sonic 3 existe [recompilação nativa](#p-s3k-recomp), não web.
- **Maturidade:** recompiladores de Mega Drive são de 2026 (o segagenesisrecomp foi criado em
  2026-03-25); Sonic 1 com a Green Hill completa, Sonic 3 sozinho em "Playable bring-up".
  Decompilação matching com IA tem resultado medido em N64 e GBA, não em Mega Drive.
- **Ressalva técnica [dedução, a confirmar com o Pesquisador Tecnico Mega Drive]:**
  decompilação "matching" exige reproduzir a saída de um compilador (IDO no Snowboard Kids,
  agbcc no Klonoa). Se o Sonic 3 foi escrito à mão em assembly 68000, não há compilador para
  "casar", e o D vira tradução de assembly para C legível, não matching. A página do Sonic CD
  diz que o Sonic CD original foi escrito em assembly 68000
  ([BenoitRen](https://benoitren.be/soniccd.html), acesso 2026-10-12).
- **Risco legal:** médio a alto [dedução]: o C gerado ou traduzido é derivado direto do código
  da Sega; os projetos sérios não versionam o C gerado (Sonic 1 Recomp e snatcher-port dizem
  isso explicitamente).
- **Obj. 1:** depende de reescrever a camada de hardware para a web; hoje nenhum projeto de
  Mega Drive faz isso. **Obj. 2:** fraco enquanto o C for gerado; melhora só se o C for
  traduzido uma vez, revisado e reorganizado por módulos [dedução].
- **Reaproveitaríamos:** os arquivos de descoberta e anotação do Sonic3AndKnucklesRecomp
  (`game.toml`, rótulos, tabelas de salto, anotações do Ghidra), a ideia do alvo "oracle" para
  paridade e o mapa dos problemas do cartucho combinado (lock-on).

### Nota sobre A (descartado) e validação da dedução do BRIEF

O BRIEF deduzia que emulação pura atenderia o Obj. 1 mas não o Obj. 2, porque a única forma de
mudar o jogo seria ROM hacking. A evidência **confirma em parte**:

- ROM hacking estende bastante: o Sonic 2 Community's Cut é "distributed as an emulator +
  patch" e acrescenta widescreen, Knuckles, Drop Dash e homing attack
  ([jojudge.com/s2cx](https://jojudge.com/s2cx/), acesso 2026-10-12), construído sobre a
  s2disasm e um fork do Genesis Plus GX ([.gitmodules](https://github.com/heyjoeway/s2cx/blob/main/.gitmodules), acesso 2026-10-12)
  [fonte antiga: 2021-01]. O Sonic 3 Complete muda música, layouts de objetos e ordem das
  fases do S3&K [via busca] ([Sonic Retro](https://info.sonicretro.org/Sonic_3_Complete), acesso 2026-10-12)
  [terceiros] [fonte antiga: 2013-08]. O EmulatorJS aceita um patch de ROM por URL
  (`gamePatchUrl`, [loader.js:172](https://github.com/EmulatorJS/EmulatorJS/blob/main/data/loader.js#L172), acesso 2026-10-12).
- O que o ROM hacking não dá [dedução]: fases e objetos são editados como dados binários pelo
  SonLVL, mas o resultado só existe depois de remontar a ROM pelo script da disassembly
  (`buildscr=../buildSK.bat`, [SonLVL.ini:6](https://github.com/sonicretro/SonLVL/blob/master/INI%20Files/Sonic%203K%20Git%20INIs/SonLVL.ini#L6), acesso 2026-10-12);
  mecânicas e personagens novos exigem assembly 68000 dentro dos limites do hardware; e o
  conteúdo novo só se distribui como patch sobre a ROM. Não atende o requisito do BRIEF de
  "código-fonte legível e organizado por módulos".

## Fichas por categoria

Campos de cada ficha: link; o que é; caminho; stack; licença; atividade; situação legal;
reaproveitar; extensibilidade; riscos.

<a id="cat-1"></a>
### Categoria 1: reimplementações, ports e remakes do Sonic 3 e S3&K

<a id="p-s3air"></a>
#### Sonic 3 A.I.R. (Angel Island Revisited)

- **Link:** https://github.com/Eukaryot/sonic3air e https://sonic3air.org/
- **O que é:** "a fan-made remaster of Sonic 3 & Knuckles"; exige "a compatible Sonic 3 &
  Knuckles ROM" ([README](https://github.com/Eukaryot/sonic3air#sonic-3-air), [sonic3air.org](https://sonic3air.org/), acesso 2026-10-12).
- **Caminho:** B.
- **Stack:** C++ ([API GitHub](https://api.github.com/repos/Eukaryot/sonic3air), acesso 2026-10-12);
  linguagem de script própria (lemonscript) e Oxygen Engine, que inclui "a simulation
  environment built around lemonscript that - as far as needed for the purposes of S3AIR -
  emulates aspects of Sega Genesis hardware"; base SDL2 e OpenGL; código de emulação do chip
  de som vem do Genesis Plus GX ([README](https://github.com/Eukaryot/sonic3air#repository-overview), acesso 2026-10-12).
  São 483 arquivos `.lemon` em `Oxygen/sonic3air/scripts` (contagem pela árvore do repositório
  via API, acesso 2026-10-12); um script de fase traz 17 anotações `address-hook(0x...)` com
  endereços da ROM ([aiz1_transition_cutscene.lemon:15](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/scripts/level/01_aiz/aiz1_transition_cutscene.lemon#L15), acesso 2026-10-12)
  [dedução: os scripts reescrevem as rotinas originais uma a uma, presas aos endereços da ROM].
- **Licença:** GPL-3.0 ([LICENSE](https://github.com/Eukaryot/sonic3air/blob/main/LICENSE)) e
  aviso no README: "non-profit fan game project", "Any commercial use of this project without
  SEGA's explicit consent is strictly prohibited" ([README](https://github.com/Eukaryot/sonic3air#disclaimer), acesso 2026-10-12).
- **Atividade:** último commit 2026-09-20 (`de0fd6a`, suporte a SDL3); release
  v26.03.28.0-stable em 2026-03-28; repositório criado em 2021-10-21; 653 estrelas
  ([API](https://api.github.com/repos/Eukaryot/sonic3air/commits?per_page=1), [releases](https://github.com/Eukaryot/sonic3air/releases), acesso 2026-10-12).
- **Situação legal:** não encontrei ação da Sega (busca no repositório público de DMCA do
  GitHub por "sega" e "sonic" sem resultado relacionado, ver [categoria 5](#cat-5)). O site não
  traz aviso legal ([sonic3air.org](https://sonic3air.org/), acesso 2026-10-12).
- **Reaproveitar:** engine inteira (GPL-3.0); build web pronto; sistema de mods; os scripts
  como documentação legível da lógica do jogo (sem copiar para o nosso repositório se o
  caminho não for B) [dedução].
- **Extensibilidade (Alta para mecânicas e personagens; limitada para fases e sprites):** gerenciador de mods na engine
  ([ModManager.cpp](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/oxygenengine/source/oxygen/engine/modding/ModManager.cpp));
  mods de exemplo (script, áudio) e manual
  ([sample-mods](https://github.com/Eukaryot/sonic3air/tree/main/Oxygen/sonic3air/_master_image_template/doc/sample-mods),
  [Modding.pdf](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf));
  Oxygen pode ser compilado como aplicação própria sem o código do S3AIR (OxygenApp)
  ([README](https://github.com/Eukaryot/sonic3air#repository-overview)); mods publicados:
  "Extra Character Framework + JUWL Characters" (171 likes,
  [GameBanana 650382](https://gamebanana.com/mods/650382)), "Sonic 3 Legacy Edition Remake"
  e "VR Edition" como edições do jogo inteiro [via busca]
  ([402492](https://gamebanana.com/mods/402492), [723647](https://gamebanana.com/mods/723647)) [terceiros] (acesso 2026-10-12).
  Editor de fases dentro do A.I.R.: não encontrado; o manual manda usar o SonLVL com a
  skdisasm. O manual de modding lista o que dá para mudar: "Game music", "Level contents",
  "Character and HUD sprites", "Character palettes", "Overwriting parts of the ROM (raw data
  modding)" e "Game functionality (script modding)" (p. 3); scripts de mod podem "overwrite
  functions of the original scripts" com a mesma assinatura e chamar a original com o prefixo
  "base." (p. 21); um mod pode habilitar três ou quatro jogadores (p. 5); fase modificada é
  descrita por JSON com chaves de zona e ato existentes ("aiz" a "dez", ato 1 ou 2) apontando
  para os binários de layout, objetos e anéis gerados pelo SonLVL (p. 12-13); sprites só
  substituem existentes (p. 16); paletas de personagem com 32 cores (p. 17)
  ([Modding.pdf](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).
  [dedução: personagens e mecânicas novas são viáveis por script; zonas novas com arte nova
  não estão previstas no sistema de mods atual.]
- **Riscos:** GPL-3.0 contamina o derivado; mantenedor principal único [dedução]; scripts
  presos a endereços da ROM (derivado próximo do código original) [dedução]; a engine inclui
  código de som do Genesis Plus GX, cuja licença proíbe uso comercial, ao lado da GPL-3.0
  (compatibilidade não verificada) [dedução]; a engine "emula aspectos" do hardware (ver
  pergunta aberta no caminho B).

<a id="p-s3air-web"></a>
#### Sonic 3 A.I.R. para iOS e Web (Sappharad)

- **Link:** https://projects.sappharad.com/s3air_ios/20260328_beta/ ; código em
  [`Oxygen/sonic3air/build/_emscripten`](https://github.com/Eukaryot/sonic3air/tree/main/Oxygen/sonic3air/build/_emscripten).
- **O que é:** beta pública do A.I.R. para iOS e navegador; "A browser with support for
  WebAssembly is required"; "This is a beta release" ([página](https://projects.sappharad.com/s3air_ios/20260328_beta/), acesso 2026-10-12).
- **Caminho:** B (port para WebAssembly de engine existente).
- **Stack:** Emscripten com `-s USE_SDL=2`, `USE_VORBIS`, `USE_ZLIB`, `-lidbfs.js`
  (saves no IndexedDB), `RMX_USE_GLES2`
  ([CMakeLists.txt](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/build/_emscripten/CMakeLists.txt));
  gerenciador de arquivos em React com BrowserFS ([how-to-build.txt](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/build/_emscripten/how-to-build.txt)).
  A ROM é escolhida num `<input type="file">`, lida com `FileReader`, conferida pelo cabeçalho
  (código "MK-1563" do Sonic & Knuckles) e gravada no sistema de arquivos do Emscripten como
  `Sonic_Knuckles_wSonic3.bin`
  ([sonic3air_web.html:296-329](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/build/_emscripten/dist/sonic3air_web.html#L296-L329), acesso 2026-10-12).
- **Licença:** GPL-3.0 (mesmo repositório).
- **Atividade:** beta 2026.03.28; commits no diretório web em 2026-04-15 (`33b4285`) e
  2026-03-26 (via API de commits do repositório, acesso 2026-10-12).
- **Situação legal:** a página não traz aviso legal; pede a ROM do usuário
  ([página](https://projects.sappharad.com/s3air_ios/20260328_beta/), acesso 2026-10-12).
- **Reaproveitar:** o fluxo de carregar ROM local e validar cabeçalho; build Emscripten com
  Docker; saves em IndexedDB.
- **Extensibilidade (Alta, não testada):** herda o sistema de mods da engine; o manual diz que,
  "On Android and the Web version", os mods entram pelo "integrated File Browser" com o botão
  "Import file..." em forma de zip ([Modding.pdf, p. 3](https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12);
  o mesmo gerenciador serve para backup e envio de saves ([página](https://projects.sappharad.com/s3air_ios/20260328_beta/), acesso 2026-10-12).
- **Riscos:** limites declarados: "all content must fit into memory", trilha remasterizada
  (mais de 100 MB) fora por padrão, "You will encounter problems"
  ([página](https://projects.sappharad.com/s3air_ios/20260328_beta/), acesso 2026-10-12);
  números de desempenho no Chrome: não encontrados.

<a id="p-s3k-recomp"></a>
#### Sonic3AndKnucklesRecomp (mstan)

- **Link:** https://github.com/mstan/Sonic3AndKnucklesRecomp
- **O que é:** "Native x64 static recompilation of Sonic the Hedgehog 3 and Sonic & Knuckles",
  com três alvos: Sonic 3 sozinho ("Playable bring-up (Angel Island, saves)"), Sonic & Knuckles
  sozinho ("Bring-up") e o cartucho combinado ("Scaffold / early bring-up")
  ([README](https://github.com/mstan/Sonic3AndKnucklesRecomp#readme), acesso 2026-10-12).
- **Caminho:** D, na forma que o BRIEF sinaliza: o hardware continua emulado por baixo
  (o framework tem "Own VDP, bus, scheduler, YM2612, SN76489, and Z80 integration" e um
  interpretador de reserva) ([segagenesisrecomp README](https://github.com/mstan/segagenesisrecomp#status), acesso 2026-10-12).
  Indício de saída: um renderizador próprio da família Sonic 3 (`game/common/sonic3_video.c`)
  para o widescreen ([CLAUDE.md](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/main/CLAUDE.md), acesso 2026-10-12)
  [dedução: mostra que a camada de vídeo pode ser trocada por código do jogo].
- **Stack:** C gerado a partir da ROM pelo segagenesisrecomp; CMake; SDL2; anotações de
  Ghidra em `ghidra/annotations/`; skdisasm fixada como submódulo ([README](https://github.com/mstan/Sonic3AndKnucklesRecomp#readme), [CLAUDE.md](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/main/CLAUDE.md), acesso 2026-10-12).
  O README do jogo ainda descreve alvos `_oracle` com o interpretador clown68000, mas o motor
  removeu "clownmdemu, the `_oracle` targets" em 2026-07-27 e manteve como verificação cruzada o
  "cosim harness (recomp vs our own Tier-3 interpreter)" ([CLAUDE.md do motor:12-17](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/CLAUDE.md#L12-L17), acesso 2026-10-12);
  o README está desatualizado nesse ponto.
- **Licença:** PolyForm Noncommercial 1.0.0 ([LICENSE.md](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/main/LICENSE.md));
  o README diz que os binários de release são "AGPL-free clean-room builds" e ainda traz o trecho
  "Third-party engine components are separately licensed and mostly AGPL-3.0"
  ([README](https://github.com/mstan/Sonic3AndKnucklesRecomp#license--rom), acesso 2026-10-12), que está
  desatualizado: o motor removeu o clownmdemu (AGPL) em 2026-07-27 e lista hoje ymfm
  (BSD-3-Clause), superzazu/z80 (MIT) e SDL2 (zlib)
  ([THIRD-PARTY-LICENSES.md:10-19](https://github.com/mstan/segagenesisrecomp/blob/6e1f74d66252ae529752115022bb55da3bcc1689/THIRD-PARTY-LICENSES.md#L10-L19), acesso 2026-10-12).
- **Atividade:** release v0.5.2 em 2026-10-03; criado em 2026-05-29; 11 estrelas
  ([API](https://api.github.com/repos/mstan/Sonic3AndKnucklesRecomp/releases/latest), acesso 2026-10-12).
- **Uso de IA:** CLAUDE.md no repositório e selo do Discord "R.A.I.D. — Retro AI Development"
  no README ([CLAUDE.md](https://github.com/mstan/Sonic3AndKnucklesRecomp/blob/main/CLAUDE.md), acesso 2026-10-12).
- **Situação legal:** ROM não incluída; "Generated C is ignored build output"; mas "Prebuilt
  Sonic 3 binaries are on the Releases page" ([README](https://github.com/mstan/Sonic3AndKnucklesRecomp#readme), acesso 2026-10-12).
  Nenhuma ação encontrada.
- **Reaproveitar:** configuração e entradas de descoberta (`game.toml`, rótulos, tabelas de
  salto, endereços de código), anotações reproduzíveis, a verificação cruzada (hoje cosim com
  interpretador próprio), e a
  seção do README sobre por que o modo combinado é difícil (IRQ instalados em RAM, mapa do
  lock-on, SRAM, peculiaridades do cabeçalho).
- **Extensibilidade (Baixa):** página "Mods" com widescreen e "Knuckles & Knuckles", opt-in
  ([README](https://github.com/mstan/Sonic3AndKnucklesRecomp#readme), acesso 2026-10-12); não há
  formato de fase próprio: tudo continua sendo dado da ROM.
- **Riscos:** binários pré-compilados provavelmente contêm código traduzido da ROM
  [dedução: o C é gerado da ROM e compilado; contraste com o snatcher-port, que avisa "contains
  code translated from your disc, never share"]; README desatualizado sobre dependências AGPL
  (removidas do motor em 2026-07-27);
  alvo web inexistente (só a documentação do SDL2 vendorizado menciona Emscripten:
  [README-emscripten.md](https://github.com/mstan/segagenesisrecomp/blob/master/runner/external/SDL2/SDL2-2.28.5/docs/README-emscripten.md), acesso 2026-10-12).

<a id="p-s3-mixed"></a>
#### Sonic 3'Mixed (aknetk)

- **Link:** https://github.com/aknetk/Sonic-3-Mixed
- **O que é:** "Source code to cancelled Sonic 3 remake fangame project, Sonic 3'Mixed. Last
  known 'functioning' build." ([README](https://github.com/aknetk/Sonic-3-Mixed), acesso 2026-10-12).
- **Caminho:** C. **Stack:** C ([API](https://api.github.com/repos/aknetk/Sonic-3-Mixed), acesso 2026-10-12).
- **Licença:** nenhuma declarada (sem arquivo de licença, API).
- **Atividade:** um único commit, 2019-09-04 ("Initial commit") [fonte antiga: 2019-09].
- **Situação legal:** não encontrada. **Reaproveitar:** nada de código (sem licença); só a
  lição de que remake de fã do Sonic 3 já foi tentado e abandonado [dedução].
- **Extensibilidade:** não encontrado. **Riscos:** sem licença, cancelado.

<a id="cat-2"></a>
### Categoria 2: Sonic, Mega Drive e outros clássicos no navegador a partir de código recriado

<a id="p-rsdk-web"></a>
#### Ports web das decompilações RSDK (Sonic 1, 2, CD, Mania)

- **Link:** lista comunitária [Revolution641/SonicWASMports](https://github.com/Revolution641/SonicWASMports);
  [VinMannie/Sonic-1-WASM](https://github.com/VinMannie/Sonic-1-WASM),
  [VinMannie/Sonic-2-WASM](https://github.com/VinMannie/Sonic-2-WASM),
  [VinMannie/SonicManiaWeb](https://github.com/VinMannie/SonicManiaWeb),
  [TWS2401/Sonic-CD-WASM](https://github.com/TWS2401/Sonic-CD-WASM); o fork "WebASM by
  heyjoeway" citado no README do RSDKv5 ([README:93](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/master/README.md?plain=1#L93))
  hoje responde 404 na API (acesso 2026-10-12).
- **O que é:** builds Emscripten das decompilações RSDK; a lista diz "these are UNOFFICIAL
  ports" ([SonicWASMports](https://github.com/Revolution641/SonicWASMports), acesso 2026-10-12).
- **Caminho:** B. **Stack:** Emscripten (`index.wasm` e `index.data` nos repositórios).
- **Licença:** nenhuma declarada nos quatro repositórios (API, acesso 2026-10-12).
- **Atividade:** 2022-04-21 (Sonic 1 e 2), 2022-09-28 (Mania, descrição "MAIN MENU
  CRASHES!!!!"), 2023-01-10 (Sonic CD) [fonte antiga: 2023-01].
- **Situação legal:** os repositórios trazem `index.data` de 38 MB (Sonic 1), 47 MB (Sonic 2)
  e 79 MB (Sonic CD) (árvore via API, acesso 2026-10-12) [dedução: o pacote de dados do
  Emscripten provavelmente contém os dados do jogo, o que seria distribuição de assets da Sega
  e violaria também a licença da decompilação; não abri os arquivos].
- **Reaproveitar:** só a prova de que a engine decompilada compila para WASM.
- **Extensibilidade (Baixa):** não encontrei mods na versão web.
- **Riscos:** exemplo do que não fazer (dados hospedados); abandonados.

<a id="p-srb2-wasm"></a>
#### Sonic Robo Blast 2 em WASM

- **Link:** https://github.com/chromaticpipe/SRB2-WASM
- **O que é:** build web do SRB2, "a 3D Sonic the Hedgehog fangame based on a modified version
  of Doom Legacy" ([README](https://github.com/chromaticpipe/SRB2-WASM), acesso 2026-10-12).
- **Caminho:** B (fan game, não recria o Sonic 3). **Stack:** C, Emscripten [dedução pelo nome].
- **Licença:** GPL-2.0 ([LICENSE](https://github.com/chromaticpipe/SRB2-WASM/blob/master/LICENSE)).
- **Atividade:** último commit 2025-04-12 [fonte antiga: 2025-04]; 3 estrelas.
- **Situação legal:** não encontrada. **Reaproveitar:** pouco (engine 3D diferente).
- **Extensibilidade:** não verificada nesta rodada. **Riscos:** fork pequeno, sem manutenção.

<a id="p-opensonic-js"></a>
#### Open Sonic JS

- **Link:** https://github.com/clarkeadg/opensonic-js
- **O que é:** "Open source Sonic the Hedgehog for the browser"; a lista comunitária o chama de
  "Old Sonic Engine" ([API](https://api.github.com/repos/clarkeadg/opensonic-js), [SonicWASMports](https://github.com/Revolution641/SonicWASMports), acesso 2026-10-12).
- **Caminho:** C (engine estilo Sonic, não o Sonic 3). **Stack:** TypeScript.
- **Licença:** MIT ([LICENSE](https://github.com/clarkeadg/opensonic-js/blob/master/LICENSE)).
- **Atividade:** último commit 2023-07-24 [fonte antiga: 2023-07]; 51 estrelas.
- **Situação legal:** não encontrada. **Reaproveitar:** exemplo de loop de jogo e física estilo
  Sonic em TypeScript no navegador.
- **Extensibilidade:** não verificada. **Riscos:** parado; não segue o comportamento do Sonic 3.

<a id="p-motobug"></a>
#### Motobug Engine

- **Link:** https://github.com/coderman64/motobug-engine
- **O que é:** "A Sonic the Hedgehog-style game engine for the open web" ([API](https://api.github.com/repos/coderman64/motobug-engine), acesso 2026-10-12).
- **Caminho:** C. **Stack:** JavaScript. **Licença:** nenhuma declarada.
- **Atividade:** último commit 2022-04-06; release v0.1 em 2021-08-17 [fonte antiga: 2022-04].
- **Situação legal:** não encontrada. **Reaproveitar:** ideias de física de rampas em JS.
- **Extensibilidade:** não verificada. **Riscos:** sem licença, parado.

<a id="p-cuckysonic"></a>
#### CuckySonic

- **Link:** https://github.com/cuckydev/CuckySonic
- **O que é:** "An accurate Sonic the Hedgehog engine in C++"; README: "This project has been
  cancelled. Check out SoniCpp instead!" ([README](https://github.com/cuckydev/CuckySonic), acesso 2026-10-12).
- **Caminho:** C. **Stack:** C/C++. **Licença:** MIT ([LICENSE](https://github.com/cuckydev/CuckySonic/blob/master/LICENSE)).
- **Atividade:** arquivado; último commit 2020-07-10 [fonte antiga: 2020-07].
- **Situação legal:** não encontrada. **Reaproveitar:** referência histórica de engine "precisa".
- **Extensibilidade:** não encontrado. **Riscos:** cancelado.

<a id="p-diabloweb"></a>
#### diabloweb e DevilutionX (Diablo)

- **Link:** https://github.com/d07RiV/diabloweb ; https://github.com/diasurgical/devilutionX
- **O que é:** Diablo 1 no navegador, "based on https://github.com/diasurgical/devilution",
  com o código "compiled into WebAssembly"; para o jogo completo, "you must use your own
  DIABDAT.MPQ" ([README](https://github.com/d07RiV/diabloweb), acesso 2026-10-12). A devilution
  se descreve como "Diablo devolved - magic behind the 1996 computer game" ([API](https://api.github.com/repos/diasurgical/devilution), acesso 2026-10-12).
- **Caminho:** D levado para a web (outro jogo). **Stack:** C++ para WASM, interface mínima com JS.
- **Licença:** diabloweb sem licença declarada; DevilutionX sob "Sustainable Use License"
  ([README:82](https://github.com/diasurgical/devilutionX/blob/master/README.md?plain=1#L82), acesso 2026-10-12).
- **Atividade:** diabloweb último commit 2022-05-17 [fonte antiga: 2022-05], 2887 estrelas;
  DevilutionX release 1.5.5 em 2025-10-30 e commit em 2026-10-11 (API, acesso 2026-10-12).
- **Situação legal:** não pesquisada a fundo. **Reaproveitar:** o padrão "arquivo de dados do
  usuário carregado no navegador" e a separação entre versão demo livre e dados completos.
- **Extensibilidade (Alta, DevilutionX):** seção "Mods" e ferramentas de modding
  ([README:40-42](https://github.com/diasurgical/devilutionX/blob/master/README.md?plain=1#L40-L42), acesso 2026-10-12).
- **Riscos:** port web parado; outro gênero.

<a id="p-openrct2"></a>
#### OpenRCT2 (RollerCoaster Tycoon 2)

- **Link:** https://github.com/OpenRCT2/OpenRCT2
- **O que é:** "an open-source re-implementation of RollerCoaster Tycoon 2"; o original foi
  "written by Chris Sawyer in x86 assembly"; "OpenRCT2 requires original files of
  RollerCoaster Tycoon 2 to play" ([README:66-74](https://github.com/OpenRCT2/OpenRCT2/blob/develop/readme.md?plain=1#L66-L74), acesso 2026-10-12).
- **Caminho:** C (outro jogo). **Stack:** C++; build web na pasta
  [`emscripten/`](https://github.com/OpenRCT2/OpenRCT2/tree/develop/emscripten) (última mudança
  2026-05-16, via API de commits, acesso 2026-10-12).
- **Licença:** GPL-3.0 ([licence.txt](https://github.com/OpenRCT2/OpenRCT2/blob/develop/licence.txt)).
- **Atividade:** release v0.5.6 em 2026-10-10; 16.421 estrelas (API, acesso 2026-10-12).
- **Situação legal:** exige arquivos originais comprados; nenhuma ação encontrada.
- **Reaproveitar:** organização de um port web dentro do repositório principal; API de plugins.
- **Extensibilidade (Alta):** scripting com tipos publicados
  ([scripting.md](https://github.com/OpenRCT2/OpenRCT2/blob/develop/distribution/scripting/scripting.md),
  [openrct2.d.ts](https://github.com/OpenRCT2/OpenRCT2/blob/develop/distribution/scripting/openrct2.d.ts), acesso 2026-10-12).
- **Riscos:** outro gênero; serve como modelo.

<a id="p-openttd"></a>
#### OpenTTD (Transport Tycoon Deluxe)

- **Link:** https://github.com/OpenTTD/OpenTTD
- **O que é:** "based upon the popular game Transport Tycoon Deluxe", "attempts to mimic the
  original game as closely as possible while extending it with new features"
  ([README:23-24](https://github.com/OpenTTD/OpenTTD/blob/master/README.md?plain=1#L23-L24), acesso 2026-10-12).
- **Caminho:** C (outro jogo). **Stack:** C++; build web com Docker e Emscripten
  ([os/emscripten/README.md](https://github.com/OpenTTD/OpenTTD/blob/master/os/emscripten/README.md))
  e CI dedicada ([ci-emscripten.yml](https://github.com/OpenTTD/OpenTTD/blob/master/.github/workflows/ci-emscripten.yml)) (acesso 2026-10-12).
- **Licença:** ver [COPYING.md](https://github.com/OpenTTD/OpenTTD/blob/master/COPYING.md) (a API do GitHub não identifica: NOASSERTION).
- **Atividade:** commit 2026-10-12; release 15.3 em 2026-04-04 (API, acesso 2026-10-12).
- **Situação legal:** roda com dados livres (OpenGFX, OpenSFX) ou com os arquivos do CD
  original ([README:76-88](https://github.com/OpenTTD/OpenTTD/blob/master/README.md?plain=1#L76-L88), acesso 2026-10-12).
- **Reaproveitar:** CI de build web; ideia de "conjunto de dados substituível".
- **Extensibilidade (Alta):** seção "Add-on content / mods" ([README:10](https://github.com/OpenTTD/OpenTTD/blob/master/README.md?plain=1#L10), acesso 2026-10-12).
- **Riscos:** outro gênero.

<a id="p-sm64-web"></a>
#### Super Mario 64: decompilação, sm64js e builds web

- **Link:** https://github.com/n64decomp/sm64 ; https://github.com/sm64js/sm64js ;
  https://github.com/ArkShocer/sm64
- **O que é:** decompilação completa do SM64 que "requires a prior copy of the game to extract
  the assets" [via busca]; sm64js é "A Super Mario 64 Native Javascript Port" (API) e se
  descreve como port da decompilação "to native Javascript (no emulation or web assembly)"
  [via busca]; ArkShocer/sm64 é build Emscripten da decompilação [via busca] (acesso 2026-10-12).
- **Caminho:** D (decomp) e C (sm64js, reescrita em JS a partir da decomp). **Stack:** C; JS e WebGL.
- **Licença:** CC0-1.0 ([LICENSE.md](https://github.com/n64decomp/sm64/blob/master/LICENSE.md)); sm64js WTFPL (API, acesso 2026-10-12).
- **Atividade:** decomp último commit 2023-08-17 [fonte antiga: 2023-08]; sm64js 2025-02-03
  [fonte antiga: 2025-02], 274 estrelas.
- **Situação legal:** a Nintendo derrubou em 2015 uma recriação web da primeira fase do SM64
  ([Techaeris](https://techaeris.com/2015/03/31/browser-super-mario-64-remake-receives-dmca-take-notice-nintendo/), acesso 2026-10-12)
  [terceiros] [fonte antiga: 2015-03]; não achei ação contra a decomp.
- **Reaproveitar:** a prova de que "decompilação em C" pode virar "JavaScript legível" (sm64js).
- **Extensibilidade (Média):** o fork sm64ex carrega dados externos, "providing support for
  custom texture packs" ([README:14](https://github.com/sm64pc/sm64ex/blob/nightly/README.md?plain=1#L14), acesso 2026-10-12).
- **Riscos:** Nintendo é bem mais agressiva que a Sega (contexto, não precedente direto).

<a id="p-openlara"></a>
#### OpenLara (Tomb Raider)

- **Link:** https://github.com/XProger/OpenLara
- **O que é:** "Classic Tomb Raider open-source engine", com "WebGL build with demo level"
  ([README](https://github.com/XProger/OpenLara), acesso 2026-10-12).
- **Caminho:** C (outro jogo). **Stack:** C, WebGL. **Licença:** BSD-2-Clause ([LICENSE](https://github.com/XProger/OpenLara/blob/master/LICENSE)).
- **Atividade:** commit 2026-07-26; 5.117 estrelas (API, acesso 2026-10-12).
- **Situação legal:** não encontrada. **Reaproveitar:** referência de engine C enxuta com alvo WebGL.
- **Extensibilidade:** não verificada. **Riscos:** 3D, outro gênero.

<a id="p-re3-web"></a>
#### GTA III e Vice City no navegador (DOS.Zone, a partir de re3/reVC)

- **Link:** cobertura em [www1.ru](https://www1.ru/en/news/2026/08/05/426661-gta-iii-zapustili-priamo-v-brauzere-rossiiskie-entuziasty-sdelali-nevozmoznyi-port.html)
  e [Stuff](https://stuff.co.za/2025/12/23/vice-city-rockstar-80s-play-browser/) [terceiros];
  repositório relacionado [yukonga/revcdos](https://github.com/yukonga/revcdos) ("Web-based port
  of GTA: Vice City running in browser via WebAssembly", MIT; relação com a DOS.Zone não
  verificada) (acesso 2026-10-12).
- **O que é:** "the team managed to launch the re3 engine using modern web technologies";
  "the user will need the original game files" (www1.ru, 2026-08-05); no Vice City, "Low-level
  systems such as rendering, input handling, audio, and file access were redesigned to work
  efficiently with WebAssembly" (Stuff, 2025-12-23) (acesso 2026-10-12) [terceiros].
- **Caminho:** D para a web (outro jogo). **Stack:** re3/reVC (C++) para WebAssembly.
- **Licença:** revcdos MIT; port da DOS.Zone não informada.
- **Atividade:** reGTA3 noticiado em 2026-08-05; revcdos último push 2026-06-19 (API).
- **Situação legal:** o port de Vice City "led to claims from Take-Two Interactive" e "the team
  was able to dispute the claims" (www1.ru) [terceiros]; a DOS.Zone desligou a demo para evitar
  "the project being shut down due to rights holder claims" (Stuff) [terceiros]. O re3 original
  recebeu DMCA da Take-Two em 2021 ([github/dmca](https://github.com/github/dmca/blob/master/2021/02/2021-02-19-take-two.md), acesso 2026-10-12).
- **Reaproveitar:** o padrão "arquivos do usuário enviados ao navegador" e a reescrita das
  camadas de renderização, áudio, entrada e arquivos para a web.
- **Extensibilidade:** não verificada. **Riscos:** é o precedente mais parecido com o nosso
  cenário e mostra que publisher pode contestar mesmo sem assets hospedados [dedução].

<a id="cat-3"></a>
### Categoria 3: disassembly e decompilação de Sonic e de jogos 68000

<a id="p-skdisasm"></a>
#### skdisasm (Sonic Retro), com s1disasm e s2disasm

- **Link:** https://github.com/sonicretro/skdisasm (também [s1disasm](https://github.com/sonicretro/s1disasm), [s2disasm](https://github.com/sonicretro/s2disasm)).
- **O que é:** disassembly do Sonic 3 e do Sonic & Knuckles; scripts `buildS3`, `buildSK`,
  `buildS3Complete` e `chkbitperfect` montam cópias "byte-perfect" das ROMs; traz projetos para
  SonLVL e SonED2 ([README](https://github.com/sonicretro/skdisasm#readme), acesso 2026-10-12).
- **Caminho:** base de C (especificação) e D (fonte de rótulos e verificação).
- **Stack:** assembly 68000 (montador AS), scripts Lua e Batch.
- **Licença:** nenhum arquivo de licença (API); aviso: "presented for informational and
  educational purposes only. Commercial usage is expressly prohibited. Sonic Retro claims no
  ownership of any code" ([README](https://github.com/sonicretro/skdisasm#disclaimer), acesso 2026-10-12).
- **Atividade:** commit 2026-10-11 (`73de97c`); criado em 2013-12-02; 263 estrelas; s1disasm
  release v26.08 em 2026-08-01 (API, acesso 2026-10-12).
- **Situação legal:** no ar desde 2013 sem ação encontrada no repositório de DMCA do GitHub.
  O README descreve pastas com "all data directly used for that level, be it tiles, blocks,
  chunks" ([README](https://github.com/sonicretro/skdisasm#the-directory-structure), acesso 2026-10-12):
  o repositório contém código e dados da Sega [dedução].
- **Reaproveitar:** como especificação, citada por arquivo e linha; nunca copiada para o repo.
- **Extensibilidade (Média):** dados separados por fase e flag `Sonic3_Complete` para montar o
  jogo combinado modificável ([README](https://github.com/sonicretro/skdisasm#the-sonic3_complete-flag), acesso 2026-10-12); edição via [SonLVL](#p-sonlvl).
- **Riscos:** clonar traz dados da Sega para a máquina; ver regra 1 do BRIEF. Alerta detalhado
  (`Split/s3.bin` e `Split/sk.bin` de 2 MiB, executáveis versionados) no anexo
  [projects/tecnico-round1-additions.md](projects/tecnico-round1-additions.md).

<a id="p-rsdk"></a>
#### Decompilações RSDK v3, v4 e v5 (RSDKModding)

- **Link:** [RSDKv3](https://github.com/RSDKModding/RSDKv3-Decompilation) (Sonic CD 2011),
  [RSDKv4](https://github.com/RSDKModding/RSDKv4-Decompilation) (Sonic 1 e 2 de 2013),
  [RSDKv5](https://github.com/RSDKModding/RSDKv5-Decompilation) e
  [Sonic Mania](https://github.com/RSDKModding/Sonic-Mania-Decompilation).
- **O que é:** decompilações completas da Retro Engine e dos jogos; exigem os assets: "you
  **must** buy or officially download it for the assets" ([RSDKv4 README:17](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/main/README.md?plain=1#L17), acesso 2026-10-12).
- **Caminho:** B (para outros Sonic; não há decompilação RSDK do Sonic 3 na organização,
  [lista de repositórios](https://github.com/orgs/RSDKModding/repositories), acesso 2026-10-12).
- **Stack:** C/C++, CMake.
- **Licença:** licença própria v2 (v3/v4) e v2.1 (v5): proíbe uso comercial, exige DLC
  desligado por padrão em binários, crédito aos autores, proíbe distribuir assets
  ([v4 LICENSE.md](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/main/LICENSE.md),
  [v5 LICENSE.md](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/master/LICENSE.md), acesso 2026-10-12).
- **Atividade:** commits 2026-09-06 (v4), 2026-10-10 (v3), 2026-10-03 (v5); releases
  2025-11-01/02; estrelas 1.145 (v4), 708 (v3), 565 (v5), 814 (Mania); primeiras releases em
  2021-01 (v3, v4) e 2022-08 (Mania) (API, acesso 2026-10-12).
- **Situação legal:** no ar desde 2020 sem ação encontrada; a licença diz que o DLC desligado
  é "an extra layer of legal protection for Sonic Origins Plus" ([v4 LICENSE.md](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/main/LICENSE.md), acesso 2026-10-12).
- **Reaproveitar:** arquitetura de mod loader e de dados XML; não o código (licença e jogo diferentes).
- **Extensibilidade (Alta):** "built in mod loader and API" nas três versões
  ([v3 README:30](https://github.com/RSDKModding/RSDKv3-Decompilation/blob/master/README.md?plain=1#L30),
  [v4 README:23](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/main/README.md?plain=1#L23),
  [v5 README:12](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/master/README.md?plain=1#L12));
  repositórios de exemplo e wiki ([RSDKv5-Example-Mods](https://github.com/RSDKModding/RSDKv5-Example-Mods),
  [RSDK-Modding-Wiki](https://github.com/RSDKModding/RSDK-Modding-Wiki)); editor [RetroED](#p-retroed);
  mods "Decomp Only" publicados, como "All 5 Characters" [via busca]
  ([GameBanana 616423](https://gamebanana.com/mods/616423)) [terceiros] (acesso 2026-10-12).
- **Riscos:** não cobre o Sonic 3; licença não comercial.

<a id="p-segagenesisrecomp"></a>
#### segagenesisrecomp (mstan)

- **Link:** https://github.com/mstan/segagenesisrecomp (espelho: [Mhopkinsinc/segagenesisrecomp](https://github.com/Mhopkinsinc/segagenesisrecomp)).
- **O que é:** "A static-recompilation framework that translates Sega Genesis (Mega Drive)
  68000 ROM code into native C and runs it against a clean-room Genesis runtime"
  ([README](https://github.com/mstan/segagenesisrecomp#readme), acesso 2026-10-12).
- **Caminho:** D com hardware emulado: "Own VDP, bus, scheduler, YM2612, SN76489, and Z80
  integration" e "Clean-room Tier-3 interpreter handles supported static-dispatch misses"
  ([README](https://github.com/mstan/segagenesisrecomp#status), acesso 2026-10-12).
- **Stack:** C; núcleo compartilhado `m68k-recomp-core`; validação por "recomp-vs-interpreter
  cosim"; usa s1disasm, s2disasm e skdisasm como fontes de build do widescreen
  ([README](https://github.com/mstan/segagenesisrecomp#disassembly-sources), acesso 2026-10-12).
- **Licença:** PolyForm Noncommercial 1.0.0 ([LICENSE.md](https://github.com/mstan/segagenesisrecomp/blob/master/LICENSE.md)).
- **Atividade:** commit 2026-10-08; release v0.1.0 em 2026-06-17; criado em 2026-03-25; 43
  estrelas (API, acesso 2026-10-12). Uso de IA: CLAUDE.md na árvore e Discord R.A.I.D.
- **Situação legal:** ROM não incluída; C gerado não versionado; nenhuma ação encontrada.
- **Reaproveitar:** decodificador 68000 e o desenho de "descoberta guiada por evidência"
  (análise estática + disassembly + evidência de execução declarada no `game.toml`).
- **Extensibilidade (Baixa):** transformações declarativas no C gerado (widescreen), rewind,
  netplay ([README](https://github.com/mstan/segagenesisrecomp#status), acesso 2026-10-12).
- **Riscos:** projeto novo (2026); licença não comercial; hardware emulado.

<a id="p-s1-s2-recomp"></a>
#### Sonic 1 e Sonic 2 Recomp (mstan)

- **Link:** https://github.com/mstan/SonicTheHedgehogRecomp ; https://github.com/mstan/SonicTheHedgehog2Recomp
- **O que é:** Sonic 1 nativo, "Green Hill Zone is fully playable — all 3 acts including the
  Robotnik boss fight", com "530+ statically recompiled C functions"; "No prebuilt binaries are
  distributed — build from source below and supply your own ROM"
  ([README](https://github.com/mstan/SonicTheHedgehogRecomp#readme), acesso 2026-10-12).
- **Caminho:** D com hardware emulado. **Stack:** C (runner), Python nas ferramentas.
- **Licença:** Sonic 1: PolyForm Noncommercial ([LICENSE.md](https://github.com/mstan/SonicTheHedgehogRecomp/blob/master/LICENSE.md)); Sonic 2: sem arquivo de licença (API).
- **Atividade:** Sonic 1 v0.7.0 em 2026-09-14; Sonic 2 v0.8.2 em 2026-10-08 (API, acesso 2026-10-12).
- **Uso de IA:** CLAUDE.md nos dois repositórios e selo R.A.I.D. no README (árvore e README via API, acesso 2026-10-12).
- **Situação legal:** ROM não incluída; nenhuma ação encontrada.
- **Reaproveitar:** a disciplina de não distribuir binário com código traduzido (Sonic 1).
- **Extensibilidade (Baixa):** o Sonic 2 diz que o repositório "owns Sonic 2's implementation:
  characters/AI, campaign" ([README:203](https://github.com/mstan/SonicTheHedgehog2Recomp/blob/master/README.md?plain=1#L203), acesso 2026-10-12).
- **Riscos:** os mesmos do segagenesisrecomp.

<a id="p-genrecomp"></a>
#### genrecomp (sp00nznet)

- **Link:** https://github.com/sp00nznet/genrecomp
- **O que é:** "An open toolkit for statically recompiling Sega Genesis / Mega Drive (M68K)
  games to native x86-64"; os chips "come from" Genesis Plus GX; "You need your own Genesis
  ROM; none is provided or downloaded" ([README](https://github.com/sp00nznet/genrecomp#readme), acesso 2026-10-12).
- **Caminho:** D com hardware emulado (chips do GPGX). **Stack:** C.
- **Licença:** MIT ([LICENSE](https://github.com/sp00nznet/genrecomp/blob/master/LICENSE)); "It links Genesis Plus GX, whose licence"
  restringe ([README:139](https://github.com/sp00nznet/genrecomp/blob/master/README.md?plain=1#L139), acesso 2026-10-12).
- **Atividade:** commit 2026-09-29; 4 estrelas (API). Uso de IA: não encontrei marcador.
- **Situação legal:** nenhuma ação encontrada. **Reaproveitar:** comparação com o segagenesisrecomp.
- **Extensibilidade (Baixa):** não encontrei mecanismo de extensão.
- **Riscos:** pequeno, recente; GPGX não comercial.

<a id="p-db4a"></a>
#### db4a: Dune: The Battle for Arrakis (Mega Drive)

- **Link:** https://github.com/Vegasq/db4a
- **O que é:** "Dune: The Battle for Arrakis (Mega Drive, 1993) statically recompiled to C — a
  native binary with mouse control and widescreen, not an emulator" ([API](https://api.github.com/repos/Vegasq/db4a), acesso 2026-10-12).
- **Caminho:** D. **Stack:** C. **Licença:** MIT ([LICENSE](https://github.com/Vegasq/db4a/blob/master/LICENSE)).
- **Atividade:** commit 2026-09-03 (licença e guia de contribuição); 0 estrelas (API, acesso 2026-10-12).
- **Uso de IA:** CLAUDE.md, descrito como "working notes and hard-won gotchas"
  ([README:354](https://github.com/Vegasq/db4a/blob/master/README.md?plain=1#L354), acesso 2026-10-12).
- **Situação legal:** o repositório versiona a ROM do jogo:
  `roms/Dune-The-Battle-for-Arrakis_Genesis_EN/Dune - The Battle for Arrakis (E).bin`, com
  1.048.576 bytes ([árvore via API](https://api.github.com/repos/Vegasq/db4a/git/trees/HEAD?recursive=1), acesso 2026-10-12), e o README diz que ela já
  está "**Already present**" ([README:142-148](https://github.com/Vegasq/db4a/blob/master/README.md?plain=1#L142-L148), acesso 2026-10-12).
  Nenhuma ação encontrada. **Reaproveitar:** outro exemplo de 68000 de Mega Drive para C com IA,
  só como leitura.
- **Extensibilidade:** não encontrado. **Riscos:** distribui a ROM, o que viola a regra 1 do BRIEF
  e expõe o projeto a takedown [dedução]; não clonar; projeto de uma pessoa, sem tração.

<a id="p-soniccd-decomp"></a>
#### Decompilação do Sonic CD (BenoitRen)

- **Link:** https://benoitren.be/soniccd.html ; repositório https://git.sr.ht/~benoitren/soniccddecompilation
- **O que é:** "matching decompilation" que busca "recreate the original source code of Sonic CD
  as faithfully as possible"; "99,99% of the decompiled code compiles back to the same
  assembly"; parte dos arquivos ELF com informação de depuração; o Sonic CD original era
  "written in Motorola 68000 assembly" e o port de PC de 1995 teve o assembly "translated to C
  code" ([página](https://benoitren.be/soniccd.html), acesso 2026-10-12).
- **Caminho:** D (do port em C, não do 68000). **Stack:** C (compilador original citado:
  Metrowerks CodeWarrior).
- **Licença:** não informada. **Atividade:** iniciado em 2023; data da última atualização não informada.
- **Situação legal:** não encontrada. **Reaproveitar:** evidência de que a própria Sega já
  converteu um Sonic de 68000 para C nos anos 1990 (port de PC) [dedução a partir da página].
- **Extensibilidade:** não encontrado. **Riscos:** fonte única (o próprio autor).

<a id="p-unleashed-recomp"></a>
#### Unleashed Recompiled (Sonic Unleashed, Xbox 360)

- **Link:** https://github.com/hedge-dev/UnleashedRecomp
- **O que é:** "An unofficial PC port of the Xbox 360 version of Sonic Unleashed created
  through the process of static recompilation" ([API](https://api.github.com/repos/hedge-dev/UnleashedRecomp), acesso 2026-10-12).
- **Caminho:** D (precedente em outro Sonic). **Stack:** C++. **Licença:** GPL-3.0 ([COPYING](https://github.com/hedge-dev/UnleashedRecomp/blob/main/COPYING)).
- **Atividade:** commit 2026-06-29; release v1.0.3 em 2025-04-03; 5.153 estrelas (API, acesso 2026-10-12).
- **Situação legal:** não encontrei ação da Sega; a DSOGaming previu que a Sega não derrubaria
  o projeto [via busca] ([DSOGaming](https://www.dsogaming.com/news/download-and-play-an-unofficial-pc-port-of-sonic-unleashed/), acesso 2026-10-12) [terceiros] (opinião).
- **Reaproveitar:** precedente de que recompilação de jogo da Sega com cópia do usuário segue no ar.
- **Extensibilidade:** não verificada. **Riscos:** plataforma e geração diferentes.

<a id="p-n64recomp"></a>
#### N64Recomp

- **Link:** https://github.com/N64Recomp/N64Recomp
- **O que é:** "Tool to statically recompile N64 games into native executables" ([API](https://api.github.com/repos/N64Recomp/N64Recomp), acesso 2026-10-12).
- **Caminho:** D (ferramenta). **Stack:** C++. **Licença:** MIT ([LICENSE](https://github.com/N64Recomp/N64Recomp/blob/main/LICENSE)).
- **Atividade:** commit 2026-05-27; release "mod-tool-release" em 2025-05-04; 8.228 estrelas (API).
- **Situação legal:** ferramenta, sem jogo. **Reaproveitar:** modelo de recompilador genérico.
- **Extensibilidade:** não verificada [dedução: o nome da release sugere ferramenta de mods].
- **Riscos:** outra CPU (MIPS).

<a id="cat-4"></a>
### Categoria 4: reconstruções de jogos feitas com IA e ferramentas usadas

Divisão com a Especialista em IA: aqui fica o catálogo (o que é, situação, links); método,
custo e avaliação de ferramentas ficam em `docs/ai/AI_PLAYBOOK.md`.

<a id="p-snowboard-kids"></a>
#### Snowboard Kids e Snowboard Kids 2 (Chris Lewis)

- **Link:** https://github.com/cdlewis/snowboardkids-decomp ; blog https://blog.chrislewis.au/
- **O que é:** decompilação matching do Snowboard Kids (N64): "2,145 of 2,145" funções em 84
  dias, com GPT-5.5/5.6 (Codex), Claude 4.5 e Fable e GLM 5.2 testados, harness Nigel em quatro
  worktrees, cerca de 4,8% dos commits de matching com ajuda de especialistas humanos
  ([post de 2026-08-26](https://blog.chrislewis.au/decompiling-a-nintendo-64-game-in-84-days/), acesso 2026-10-12);
  Snowboard Kids 2 "100% Decompiled" em 2026-05-17 e "Snowboard Kids: Recompiled" em 2026-10-02
  ([índice do blog](https://blog.chrislewis.au/), acesso 2026-10-12).
- **Caminho:** D (método). **Stack:** C, compilador IDO 5.3. **Licença:** nenhuma declarada (API).
- **Atividade:** commit 2026-10-10; 48 estrelas (API, acesso 2026-10-12).
- **Situação legal:** "This repository does not contain any game assets or assembly whatsoever.
  An existing copy of the game is required" ([README](https://github.com/cdlewis/snowboardkids-decomp#readme), acesso 2026-10-12).
- **Reaproveitar:** loop de agentes, ordenação de funções por similaridade, arquivo de aprendizados.
- **Extensibilidade:** não se aplica (decompilação, não engine). **Riscos:** N64 compilado; o
  método de matching não transfere direto para assembly escrito à mão [dedução].

<a id="p-klonoa-mizuchi"></a>
#### Klonoa: Empire of Dreams e Mizuchi (Macabeus)

- **Link:** https://github.com/macabeus/kleod ; https://github.com/macabeus/mizuchi ;
  [asmlift](https://github.com/macabeus/asmlift), [transmuter](https://github.com/macabeus/transmuter), [gba-kit](https://github.com/macabeus/gba-kit).
- **O que é:** decompilação do Klonoa (GBA) com 51% dos bytes de código e 663 funções, com
  Claude Code fazendo a maior parte do trabalho ([post de 2026-08-17](https://gambiconf.substack.com/p/starting-a-decompilation-project), acesso 2026-10-12) [terceiros, blog do autor];
  Mizuchi "automates the cycle of writing C code, compiling, and comparing against a target
  binary", com integração a Claude, m2c, decomp-permuter e objdiff ([README](https://github.com/macabeus/mizuchi#readme), acesso 2026-10-12).
- **Caminho:** D (método). **Stack:** C com agbcc; ferramentas em TypeScript.
- **Licença:** kleod, mizuchi e asmlift MIT; transmuter sem licença (API, acesso 2026-10-12).
- **Atividade:** kleod commit 2026-09-14; asmlift v0.9.0 em 2026-10-07; mizuchi 2026-08-17 (API).
- **Situação legal:** constrói a ROM a partir da ROM do usuário, sem assembly versionado
  ([post](https://gambiconf.substack.com/p/starting-a-decompilation-project), acesso 2026-10-12). Macabeus também contribui para a decomp do Sonic Advance 3 ([macabeus/sa3](https://github.com/macabeus/sa3)).
- **Reaproveitar:** organização "AI-friendly" do repositório; ferramentas abertas.
- **Extensibilidade:** não se aplica. **Riscos:** ARM/GBA compilado, não 68000.

<a id="p-snatcher-ts"></a>
#### Snatcher (Sega CD): port para TypeScript (relato) e snatcher-port

- **Link:** relato em LinkedIn de Justin Fischer [via busca] (post não aberto; LinkedIn não
  lido diretamente); repositório relacionado [bgyss/snatcher-port](https://github.com/bgyss/snatcher-port).
- **O que é:** o relato diz que o port em TypeScript roda no navegador do início ao fim, com
  936 iterações de loop "Ralph", 769 tarefas, 5.127 commits em 96 dias, 68 mil linhas de
  TypeScript e verificação quadro a quadro contra um emulador de Sega CD [via busca] [terceiros]
  (acesso 2026-10-12). O snatcher-port é outro projeto: "Reverse-engineering Konami's Snatcher
  (Sega CD, 1994) into a native Mac/Windows build. Bring your own disc: no game data included",
  com documento de "agent skills, tools, prior art"
  ([README](https://github.com/bgyss/snatcher-port#readme), acesso 2026-10-12).
- **Caminho:** C. **Stack:** TypeScript (relato); C++ (snatcher-port).
- **Licença:** não informada (relato); snatcher-port sem licença (API).
- **Atividade:** snatcher-port último push 2026-10-05; 8 estrelas (API, acesso 2026-10-12).
- **Situação legal:** snatcher-port avisa que o pacote local "contains code translated from your
  disc, never share" ([README:56](https://github.com/bgyss/snatcher-port/blob/main/README.md?plain=1#L56), acesso 2026-10-12).
- **Reaproveitar:** o desenho de verificação quadro a quadro (memória, sprites, planos) e a
  regra de não distribuir código traduzido.
- **Extensibilidade:** não encontrado. **Riscos:** o resultado em TypeScript não foi verificado
  em fonte primária; é o precedente mais próximo do caminho C em 68000, se confirmado.

<a id="p-babylonian-twins"></a>
#### Babylonian Twins (Amiga, 68000, para Godot 4)

- **Link:** https://babyloniantwins.com/blog/porting-a-1993-amiga-game-to-godot/
- **O que é:** o autor original do jogo (Rabah Shihab) relata o port feito por Claude Fable 5 no
  Claude Code: 72.758 linhas de assembly 68000 em 26 arquivos remontadas com vasm até ficarem
  "byte-identical to the binaries that shipped" (sobra de cerca de 108 bytes na área de
  variáveis), verificação com FS-UAE e comparação de pixels ([post de 2026-09-01](https://babyloniantwins.com/blog/porting-a-1993-amiga-game-to-godot/), acesso 2026-10-12).
- **Caminho:** C (jogo próprio). **Stack:** 68000 e C++ (motor de 2010) para Godot 4.
- **Licença:** proprietária ("© 1993 – 2026 BitHunch LLC"). **Atividade:** post de 2026-09-01; edição para iOS e Android publicada, Steam prevista.
- **Situação legal:** sem risco (o autor é o dono). **Reaproveitar:** o uso de "remontar até ficar
  idêntico byte a byte" como oráculo antes de portar.
- **Extensibilidade:** não se aplica. **Riscos:** sem repositório público.

<a id="p-chromatron"></a>
#### Chromatron recompilado (Quesma)

- **Link:** https://quesma.com/blog/chromatron-recompiled/ ; jogável em https://p.migdal.pl/chromatron-oxide/
- **O que é:** quatro reconstruções do jogo a partir dos binários de Windows XP e PowerPC; a
  quarta (Claude Code com Opus 4.6, PyGhidra, Rust) é "pixel-perfect" ("307,199 out of 307,200
  pixels identical") e roda em WebAssembly ([post de 2026-03-04](https://quesma.com/blog/chromatron-recompiled/), acesso 2026-10-12).
- **Caminho:** C. **Stack:** C, C++, Rust; Ghidra, GhidrAssistMCP, m2c.
- **Licença:** não informada; repositório do código não publicado.
- **Atividade:** post de 2026-03-04. **Situação legal:** o post não menciona permissão do autor
  do jogo original ([post](https://quesma.com/blog/chromatron-recompiled/), acesso 2026-10-12).
- **Reaproveitar:** a ferramenta de comparação de pixels e a conclusão "Models excel at code,
  but not at visual inspection".
- **Extensibilidade:** não se aplica. **Riscos:** jogo pequeno (cerca de 40 kB comprimido).

<a id="p-ghidramcp"></a>
#### GhidraMCP

- **Link:** https://github.com/LaurieWired/GhidraMCP
- **O que é:** "an Model Context Protocol server for allowing LLMs to autonomously reverse
  engineer applications" ([README](https://github.com/LaurieWired/GhidraMCP#readme), acesso 2026-10-12).
- **Caminho:** ferramenta para C e D. **Stack:** plugin Java do Ghidra 12.1.4 e cliente Python.
- **Licença:** Apache-2.0 ([LICENSE](https://github.com/LaurieWired/GhidraMCP/blob/main/LICENSE)).
- **Atividade:** release 2.0 em 2026-10-10; 11.126 estrelas (API, acesso 2026-10-12).
- **Situação legal:** ferramenta. **Reaproveitar:** acesso do agente a uma análise do Ghidra
  (o Sonic3AndKnucklesRecomp já mantém anotações de Ghidra para o Sonic 3).
- **Extensibilidade:** não se aplica. **Riscos:** exige instalar Ghidra e plugin (aprovação do Rodolfo).

<a id="p-reva"></a>
#### ReVa (Reverse Engineering Assistant)

- **Link:** https://github.com/cyberkaida/reverse-engineering-assistant
- **O que é:** "a Ghidra MCP server" com "tool driven approach" para limitar "context rot"
  ([README](https://github.com/cyberkaida/reverse-engineering-assistant#readme), acesso 2026-10-12). Confirma a pista "REA" do KICKOFF.
- **Caminho:** ferramenta para C e D. **Stack:** Java. **Licença:** Apache-2.0 ([LICENSE](https://github.com/cyberkaida/reverse-engineering-assistant/blob/main/LICENSE)).
- **Atividade:** release v7.3.1 em 2026-09-03; commit 2026-10-07; 871 estrelas (API, acesso 2026-10-12).
- **Situação legal:** ferramenta. **Reaproveitar:** alternativa ao GhidraMCP para tarefas longas.
- **Extensibilidade:** não se aplica. **Riscos:** instalação (aprovação).

<a id="p-ida-pro-mcp"></a>
#### ida-pro-mcp

- **Link:** https://github.com/mrexodia/ida-pro-mcp
- **O que é:** "AI-powered reverse engineering assistant that bridges IDA Pro with language
  models through MCP"; último commit adiciona aviso recomendando o "ida-mcp" (API, acesso 2026-10-12).
- **Caminho:** ferramenta. **Stack:** Python. **Licença:** MIT ([LICENSE](https://github.com/mrexodia/ida-pro-mcp/blob/main/LICENSE)).
- **Atividade:** commit 2026-09-26; release 1.4.0 em 2025-10-06; 12.689 estrelas.
- **Situação legal:** ferramenta. **Reaproveitar:** só se o time usar IDA Pro.
- **Extensibilidade:** não se aplica. **Riscos:** depende do IDA Pro (pago) [dedução].

<a id="p-decompme"></a>
#### decomp.me

- **Link:** https://github.com/decompme/decomp.me
- **O que é:** "Collaborative decompilation and reverse engineering website"; usado no primeiro
  fluxo do Chris Lewis ([post de 2025-11-04](https://blog.chrislewis.au/using-coding-agents-to-decompile-nintendo-64-games/), acesso 2026-10-12).
- **Caminho:** ferramenta para D. **Stack:** TypeScript e Python. **Licença:** MIT ([LICENSE](https://github.com/decompme/decomp.me/blob/main/LICENSE)).
- **Atividade:** commit 2026-10-12; 628 estrelas (API).
- **Situação legal:** ferramenta. **Reaproveitar:** só se houver compilador alvo (ver ressalva do D).
- **Extensibilidade:** não se aplica. **Riscos:** suporte a 68000 não confirmado.

<a id="p-llm4decompile"></a>
#### LLM4Decompile

- **Link:** https://github.com/albertan017/LLM4Decompile
- **O que é:** "Reverse Engineering: Decompiling Binary Code with Large Language Models" (API, acesso 2026-10-12).
- **Caminho:** ferramenta para D. **Stack:** Python. **Licença:** MIT ([LICENSE](https://github.com/albertan017/LLM4Decompile/blob/main/LICENSE)).
- **Atividade:** commit 2026-02-12; 7.124 estrelas (API).
- **Situação legal:** ferramenta. **Reaproveitar:** referência acadêmica.
- **Extensibilidade:** não se aplica. **Riscos:** suporte a 68000 não confirmado.

<a id="p-iw4l"></a>
#### iw4L (exemplo de risco)

- **Link:** https://github.com/vladtrc/iw4L
- **O que é:** "Standalone experimental Call of Duty runtime in Rust, built on bevy and wgpu";
  README: "This whole project is written by an LLM" e senha do arquivo divulgada como
  `t.me/contextrot` ([README:26](https://github.com/vladtrc/iw4L/blob/master/README.md?plain=1#L26), [README:74](https://github.com/vladtrc/iw4L/blob/master/README.md?plain=1#L74), acesso 2026-10-12).
- **Caminho:** C (outro jogo). **Stack:** Rust. **Licença:** Apache-2.0 ([LICENSE](https://github.com/vladtrc/iw4L/blob/master/LICENSE)).
- **Atividade:** commit 2026-10-12; 981 estrelas (API).
- **Situação legal:** "distributes no game assets" ([README:42](https://github.com/vladtrc/iw4L/blob/master/README.md?plain=1#L42), acesso 2026-10-12).
- **Reaproveitar:** nada; é o exemplo do BRIEF de binário em zip com senha.
- **Extensibilidade:** não verificada. **Riscos:** segurança (não baixar binários).

<a id="cat-tools"></a>
### Ferramentas de conteúdo da comunidade (Adendo 1)

<a id="p-sonlvl"></a>
#### SonLVL

- **Link:** https://github.com/sonicretro/SonLVL
- **O que é:** editor de fases dos Sonic 16 bits; para Sonic 3 & K, o arquivo de configuração
  mapeia por fase: `tiles`, `blocks`, `chunks`, `layout`, `objects`, `rings`, `startpos`,
  `palette`, `animtiles`, `colind` (23 entradas cada) e, no topo, mapas de altura, ângulos e o
  script de montagem `buildscr=../buildSK.bat` com saída `romfile=../skbuilt.bin`
  ([SonLVL.ini:1-7](https://github.com/sonicretro/SonLVL/blob/master/INI%20Files/Sonic%203K%20Git%20INIs/SonLVL.ini#L1-L7), acesso 2026-10-12).
  Também tem editores de special stage (`S3SSEdit`) e de animação ([árvore](https://github.com/sonicretro/SonLVL), acesso 2026-10-12).
- **Caminho:** ferramenta de conteúdo (especificação para C e D). **Stack:** C#/.NET.
- **Licença:** nenhum arquivo de licença (API).
- **Atividade:** commit 2026-08-30; release "Snapshot-2026.14" em 2026-07-14; 81 estrelas (API, acesso 2026-10-12).
- **Situação legal:** edita os dados da disassembly no disco do usuário. **Reaproveitar:** a
  lista de dados de fase acima como checklist do nosso formato; não o código (sem licença).
- **Extensibilidade:** é a ferramenta de extensão do ROM hacking; mecânicas novas continuam em assembly [dedução].
- **Riscos:** Windows (scripts .bat) [dedução]; sem licença.

<a id="p-clownmaped"></a>
#### ClownMapEd

- **Link:** https://github.com/Clownacy/ClownMapEd
- **O que é:** "sprite editor for the Mega Drive Sonic the Hedgehog games", clone do SonMapEd;
  "You can try ClownMapEd in your web browser at clownmaped.clownacy.com"
  ([README](https://github.com/Clownacy/ClownMapEd#readme), acesso 2026-10-12).
- **Caminho:** ferramenta de conteúdo. **Stack:** C++ e Qt, com build web.
- **Licença:** AGPL-3.0 ([LICENCE.txt](https://github.com/Clownacy/ClownMapEd/blob/master/LICENCE.txt)).
- **Atividade:** release v1.3.0.4 em 2026-08-16 (API, acesso 2026-10-12).
- **Situação legal:** ferramenta. **Reaproveitar:** prova de editor de sprites do Sonic no navegador.
- **Extensibilidade:** é a ferramenta de extensão (sprites e mapeamentos).
- **Riscos:** AGPL-3.0 se o código for incorporado.

<a id="p-retroed"></a>
#### RetroED (e S3KOEditorLink)

- **Link:** https://github.com/RSDKModding/RetroED ; https://github.com/RSDKModding/S3KOEditorLink
- **O que é:** editor das engines RSDK ("RetroED v2.0"); o S3KOEditorLink "Loads Sonic 3 &
  Knuckles from Sonic Origins into an application like RetroED. Windows Only." (API, acesso 2026-10-12)
  [dedução: o S3&K do Sonic Origins usa dados no formato RSDK].
- **Caminho:** ferramenta de conteúdo (B, ecossistema RSDK). **Stack:** C++.
- **Licença:** RetroED GPL-3.0 ([LICENSE](https://github.com/RSDKModding/RetroED/blob/master/LICENSE)); S3KOEditorLink sem licença.
- **Atividade:** RetroED commit 2026-10-06, release 2.0.2 em 2025-03-29; S3KOEditorLink v1 em 2024-07-13 [fonte antiga: 2024-07] (API).
- **Situação legal:** ferramenta. **Reaproveitar:** modelo de editor de fases ligado à engine.
- **Extensibilidade:** é a ferramenta de extensão do ecossistema RSDK.
- **Riscos:** o S3&K do Origins não tem decompilação pública (lacuna).

<a id="cat-5"></a>
### Categoria 5: precedentes legais

#### Linha do tempo

Tipo: **F** = fato documentado (documento primário ou imprensa relatando fato); **O** =
opinião, previsão ou declaração informal.

| Data | Evento | Tipo | Fonte |
|------|--------|------|-------|
| 2009 | Vídeo de Christian Whitehead sobre Sonic CD sai do ar; a Eurogamer falou em possível C&D da Sega, Whitehead negou | O | [Wikipedia](https://en.wikipedia.org/wiki/Christian_Whitehead) [via busca] [terceiros] [fonte antiga: 2009] |
| 2011-04 | Streets of Rage Remake: a Sega pediu que o instalador não fosse redistribuído; links removidos | F | [Wikipedia](https://en.wikipedia.org/wiki/Streets_of_Rage_Remake), citando Kotaku AU e Game Developer (2011-04-12) e Wired UK (2011-04-13) [terceiros] [fonte antiga: 2011-04] |
| 2015-03 | Nintendo derruba recriação web da primeira fase do Super Mario 64 | F | [Techaeris](https://techaeris.com/2015/03/31/browser-super-mario-64-remake-receives-dmca-take-notice-nintendo/) [terceiros] [fonte antiga: 2015-03] |
| 2016-09 | Sega comenta com incentivo um fan game 3D de Sonic no canal GameGrumps | O | [Techdirt](https://www.techdirt.com/2016/09/14/sega-takes-potshots-dmca-happy-nintendo-while-being-cool-about-fan-games/) [terceiros] [fonte antiga: 2016-09] |
| 2019-10-21 | Sega Sammy pede ao GitHub a remoção de código-fonte vazado de um jogo mobile | F | [github/dmca 2019-10-21-sega.md](https://github.com/github/dmca/blob/master/2019/10/2019-10-21-sega.md) [fonte antiga: 2019-10] |
| 2020-08-13 | Gameloft pede remoção de código-fonte do Sonic Unleashed mobile | F | [github/dmca 2020-08-13-SonicUnleashed.md](https://github.com/github/dmca/blob/master/2020/08/2020-08-13-SonicUnleashed.md) [fonte antiga: 2020-08] |
| 2021-02-19 | Take-Two pede remoção do re3 (GTA III decompilado) e forks | F | [github/dmca 2021-02-19-take-two.md](https://github.com/github/dmca/blob/master/2021/02/2021-02-19-take-two.md) [fonte antiga: 2021-02] |
| 2021-05-11 | Representante da Sega no Twitter: sem lucro, "usually" não há problema; doações são "grey area"; "can't promise all content is OK" | O | [Destructoid](https://www.destructoid.com/sega-reminds-fans-that-sonic-fan-games-are-ok-but-exceptions-may-occur/) [terceiros] [fonte antiga: 2021-05] |
| 2021-09 a 2023-04 | Take-Two processa os autores do re3; acordo e extinção em abril de 2023 | F | [TorrentFreak](https://torrentfreak.com/take-two-dismisses-claims-against-lead-defendants-in-gta-mods-lawsuit-230405/) [via busca] [terceiros] [fonte antiga: 2023-04] |
| 2022-04 | Sega anuncia a retirada das versões avulsas dos Sonic clássicos das lojas em 2022-05-20 (antes do Sonic Origins) | F | [VGC](https://videogameschronicle.com/news/sega-is-delisting-the-sonic-games-included-in-the-sonic-origins-collection) [via busca] [terceiros] [fonte antiga: 2022-04] |
| 2022-06-21 | ESA (Sega of America é membro) pede remoção de site de emulador web que hospedava ROMs completas, incluindo Sonic Advance | F | [github/dmca 2022-06-21-esa.md](https://github.com/github/dmca/blob/master/2022/06/2022-06-21-esa.md) [fonte antiga: 2022-06] |
| 2025 (início) | Unleashed Recompiled lançado; imprensa prevê que a Sega não vai derrubar | O | [DSOGaming](https://www.dsogaming.com/news/download-and-play-an-unofficial-pc-port-of-sonic-unleashed/) [via busca] [terceiros] |
| 2025-12-23 | DOS.Zone desliga a demo do Vice City web para evitar "rights holder claims" | F | [Stuff](https://stuff.co.za/2025/12/23/vice-city-rockstar-80s-play-browser/) [terceiros] |
| 2026-08-05 | reGTA3 DOS lançado; imprensa diz que o port de Vice City recebeu "claims" da Take-Two e a equipe contestou | F | [www1.ru](https://www1.ru/en/news/2026/08/05/426661-gta-iii-zapustili-priamo-v-brauzere-rossiiskie-entuziasty-sdelali-nevozmoznyi-port.html) [terceiros] |
| 2026-09-28 a 10-01 | "Fallout: New York" (feito com Claude Opus 5.5) abandonado após suposto C&D da Bethesda | F (C&D "alleged") | [Kotaku 2026-10-03](https://kotaku.com/activision-and-bethesda-crackdown-on-genai-mw2-and-fallout-projects-2000739580) [terceiros] |
| 2026-09-30 | Decompilação de MW2 com IA ("17 agents"): mídia desativada "in response to a report by the copyright owner" | F | [Kotaku](https://kotaku.com/activision-and-bethesda-crackdown-on-genai-mw2-and-fallout-projects-2000739580), [TheGamer 2026-10-03](https://www.thegamer.com/ai-vibecoded-decompilations-takedown-fallout-mw2-dmca/) [terceiros] |
| 2026-10-05 | Devs de Banjo/Zelda Recompiled atacam ports "vibe coded"; "completely ignores the existing patching system" | O | [Kotaku](https://kotaku.com/zelda-and-banjo-recompiled-devs-go-to-war-with-ai-vibe-coded-slopcomps-2000739936), [VGC](https://www.videogameschronicle.com/news/banjo-kazooie-pc-port-decomp-developer-says-ai-generated-pc-ports-are-a-race-to-the-bottom-and-disrespectful/) [terceiros] |
| sem data | Guia da comunidade: publicar só código, exigir a cópia do usuário, não comercializar, declarar uso de IA | O | [AI Signal](https://aisignal.day/en/ai-game-decompile-howto-2026/) (página sem data) [terceiros] |

**Busca negativa (fato sobre o método):** no repositório público de DMCA do GitHub, as buscas
por "sega" (19 arquivos), "sonic" (62), "Sonic Mania" (0), "decompilation sega" (0), "genesis
rom" (6) e "mega drive" (9) não trouxeram nenhum pedido contra disassembly, decompilação, A.I.R.
ou recompilação de Sonic; os pedidos ligados à Sega são de código-fonte vazado (2019) e do
Sonic Unleashed mobile da Gameloft (2020) (busca via `gh api search/code` em `repo:github/dmca`, acesso 2026-10-12).
Ausência de pedido público não é autorização [dedução].

**Leitura [dedução]:** os casos com ação têm em comum (a) dados ou código proprietário
hospedados, (b) produto completo e de alto alcance, ou (c) publisher agressivo (Nintendo,
Take-Two, Microsoft). Os projetos de Sonic que publicam só código e exigem a ROM seguem no ar.
A Sega nunca publicou política escrita de fan games que eu tenha encontrado.

#### Licenças e termos de uso dos projetos-chave

| Projeto | Licença (texto) | Pontos que pesam para nós |
|---------|-----------------|---------------------------|
| Sonic 3 A.I.R. | [GPL-3.0](https://github.com/Eukaryot/sonic3air/blob/main/LICENSE) + [aviso no README](https://github.com/Eukaryot/sonic3air#disclaimer) | derivado tem de ser GPL-3.0; uso comercial proibido sem consentimento da Sega; inclui código de som do GPGX |
| RSDK v3/v4 | [Licença v2](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/main/LICENSE.md) | não comercial; DLC desligado; crédito; sem distribuir assets; forks seguem a licença |
| RSDK v5 / Mania | [Licença v2.1](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/master/LICENSE.md) | idem, incluindo Sonic Mania Plus |
| skdisasm | sem licença; [aviso](https://github.com/sonicretro/skdisasm#disclaimer) | "informational and educational purposes only"; uso comercial proibido |
| segagenesisrecomp, Sonic 1 e S3K Recomp | [PolyForm Noncommercial 1.0.0](https://github.com/mstan/segagenesisrecomp/blob/master/LICENSE.md) | só uso não comercial; dependências AGPL |
| genrecomp | [MIT](https://github.com/sp00nznet/genrecomp/blob/master/LICENSE) | linka o GPGX (não comercial) |
| Genesis Plus GX | [licença própria](https://github.com/ekeeke/Genesis-Plus-GX/blob/master/LICENSE.txt) | "may not be sold, nor may they be used in a commercial product" |
| OpenRCT2 | [GPL-3.0](https://github.com/OpenRCT2/OpenRCT2/blob/develop/licence.txt) | modelo, não dependência |
| ClownMapEd | [AGPL-3.0](https://github.com/Clownacy/ClownMapEd/blob/master/LICENCE.txt) | AGPL se incorporado |

(Todos os links acessados em 2026-10-12.)

## Emuladores: ferramenta de referência para testes (fora do escopo como solução)

Pelo Adendo 2, emulador só serve como oráculo de testes (comparar quadros, posições e estado).
Opções levantadas, sem avaliação como produto (acesso 2026-10-12, API do GitHub):

| Emulador | Por que serve como referência | Licença |
|----------|-------------------------------|---------|
| [Genesis Plus GX](https://github.com/ekeeke/Genesis-Plus-GX) | núcleo usado por EmulatorJS, s2cx, genrecomp e pelo som do A.I.R.; commit 2026-10-06 | [não comercial](https://github.com/ekeeke/Genesis-Plus-GX/blob/master/LICENSE.txt) |
| [ClownMDEmu](https://github.com/Clownacy/clownmdemu-frontend) | o interpretador clown68000 é o "oracle" do Sonic3AndKnucklesRecomp; tem versão web ([README:9](https://github.com/Clownacy/clownmdemu-frontend/blob/master/README.md?plain=1#L9)) | AGPL-3.0 |
| [jgenesis](https://github.com/jsgroth/jgenesis) | "Linux, Windows, and web (WASM) are officially supported"; commit 2026-10-12 | GPL-3.0 |
| [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) | usa `genesis_plus_gx` para Mega Drive ([docs](https://emulatorjs.org/docs/systems/sega-mega-drive)) | GPL-3.0 |
| [PicoDrive](https://github.com/notaz/picodrive), [Nostalgist.js](https://github.com/arianrhodsandlot/nostalgist), [webretro](https://github.com/BinBashBanana/webretro) | alternativas; PicoDrive marcado como quebrado no EmulatorJS; webretro parado desde 2022 | não comercial; MIT; MIT |

O papel de verificação (Engenheiro de Verificação, `docs/team/ROSTER.md`) escolhe qual usar.

## Pistas do KICKOFF: resultado

| Pista | Resultado |
|-------|-----------|
| Sonic 3 A.I.R. | **Confirmada**, com build web oficial em beta ([ficha](#p-s3air)) |
| skdisasm da Sonic Retro | **Confirmada** ([ficha](#p-skdisasm)) |
| Decompilações da RSDK (Sonic 1/2 2013, CD, Mania) | **Confirmadas**; não há RSDK do Sonic 3 ([ficha](#p-rsdk)) |
| EmulatorJS e Genesis Plus GX em WASM | **Confirmadas**, mas fora do escopo como solução pelo Adendo 2 (nota de emuladores) |
| Decompilação com IA de Chris Lewis | **Confirmada** (Snowboard Kids 1 e 2, N64) ([ficha](#p-snowboard-kids)) |
| Decompilação com IA de Macabeus | **Confirmada** (Klonoa GBA, Mizuchi) ([ficha](#p-klonoa-mizuchi)) |
| GhidraMCP | **Confirmada** ([ficha](#p-ghidramcp)) |
| REA | **Confirmada** como ReVa, `cyberkaida/reverse-engineering-assistant` ([ficha](#p-reva)) |

## Lacunas: o que não encontrei

1. Decompilação matching do Sonic 3 (ou de qualquer Sonic de Mega Drive) em C. Só há
   disassembly e recompilação estática.
2. Reimplementação completa do Sonic 3 em TypeScript, JavaScript ou Rust; e qualquer port web
   do Sonic3AndKnucklesRecomp ou do segagenesisrecomp.
3. Decompilação pública do Sonic 3 & Knuckles do Sonic Origins (só o S3KOEditorLink, que lê os
   dados para o RetroED).
4. Política escrita da Sega sobre fan games, ports ou decompilações; e qualquer reação da Sega
   ao A.I.R., ao Sonic3AndKnucklesRecomp ou às decompilações RSDK.
5. Números de desempenho do A.I.R. web no Chrome de desktop; teste real de mods na versão web
   (o manual diz que funcionam, por zip; não há teste nesta fase, sem executar nada).
6. Fonte primária do port de Snatcher em TypeScript (só relato em LinkedIn, lido via buscador).
7. Páginas da Sonic Retro wiki (Sonic 3 Complete, manual do SonLVL, página do A.I.R.) recusaram
   leitura direta (HTTP 403); usei o repositório do SonLVL como fonte primária no lugar.
8. Compatibilidade entre a GPL-3.0 do A.I.R. e a cláusula não comercial do código de som do
   Genesis Plus GX que ele inclui.
9. Se os `index.data` dos ports web RSDK contêm de fato os dados do jogo (não abri os arquivos).
10. Contagem de mods do A.I.R. no GameBanana. Pelo manual, "fase nova" no A.I.R. é sempre
    substituição de um ato existente; não encontrei mod que acrescente zona nova.
11. Se o Sonic 3 original foi escrito à mão em assembly (decide se "matching decomp" faz
    sentido no caminho D); pergunta enviada como pendência ao Pesquisador Tecnico Mega Drive.
12. Situação legal de diabloweb, OpenLara e SRB2 WASM (não pesquisada a fundo).
13. Suporte a 68000 no decomp.me e no LLM4Decompile.

## Pendências e perguntas em aberto

- Anexo com os projetos enviados pelo Pesquisador Tecnico depois da aprovação e o alerta de
  propriedade intelectual da skdisasm: [projects/tecnico-round1-additions.md](projects/tecnico-round1-additions.md).

- Para o Rodolfo (via Gerente de Engenharia): a engine do A.I.R. "emula aspectos do hardware" na
  medida do necessário; isso fica dentro ou fora da regra "não é um emulador" para o caminho B?
- Para o Pesquisador Tecnico Mega Drive: o Sonic 3 foi escrito à mão em assembly 68000 (sem
  compilador)? Isso muda o que "D" significa para nós.
- Registro de segurança: o `Modding.pdf` do A.I.R. foi obtido pela leitura web do arquivo bruto
  do GitHub e guardado num diretório novo e vazio fora do repositório, tratado como não
  confiável (`scratchpad/untrusted_s3air_modding_pdf/`, SHA-256 `fc0a9f13...0684053`); só foi
  lido como PDF, nada foi executado.
