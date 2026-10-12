# Candidatos a fork ou inspiração

Dono: Analista de Repositorios Open Source. Versão 0.1, 2026-10-12.
Leitores: Gerente de Engenharia (responde no `docs/CONSOLIDATED.md` "fork de quê, inspiração em
quê, ou do zero", Adendo 3 do `docs/KICKOFF.md`), Gerente de Projeto e Rodolfo.

**Método.** Lista de partida do Pesquisador de Benchmark (recebida por `maestri ask` em
2026-10-12; detalhes em `docs/benchmark/BENCHMARK.md`), completada com busca própria: cerca de 35
consultas na API de busca do GitHub, busca nas APIs públicas do Codeberg e do GitLab, e busca na web
restrita ao SourceForge (a API de busca do SourceForge não respondeu). Todo repositório foi lido
**só pela API** (metadados, licença, árvore de arquivos, README, documentos e código original dos
autores). Nenhum repositório foi clonado (o diretório `.scratch/clones/` ficou vazio), nada foi
executado ou instalado, e não houve fork, estrela, issue, PR nem comentário. Não abri ROM, imagens,
áudio, disassembly nem código gerado a partir de ROM: quando havia, registrei só nome e tamanho.

**Convenção (ADR-0002).** Todos os acessos foram em 2026-10-12. `[dedução]` marca inferência minha;
`[terceiros]` marca fonte que não é o próprio projeto; `[benchmark]` marca dado que veio do
Pesquisador de Benchmark e que eu não reconferi.

---

## 1. Resposta curta

- **Fork: nenhum.** Nenhum projeto da comunidade passa ao mesmo tempo pelas três regras eliminatórias
  (licença que permite fork, nada da Sega no repositório, não ser emulador) e cobre o Sonic 3. O mais
  próximo, o Sonic 3 A.I.R., traz música, layouts de fase, arte derivada e 420 scripts presos a
  endereços da ROM no próprio repositório, além de código de emulação de som de um emulador.
- **Inspiração: cinco referências principais**, cada uma para uma parte diferente do problema:
  Sonic 3 A.I.R. (porte web e mods), Sonic3AndKnucklesRecomp (verificação contra o original),
  decompilações RSDK (arquitetura de extensão), Open Surge (conteúdo como dados) e Hatch Engine (fases
  no Tiled e objetos em script). Dossiês na seção 4.
- **Recomendação: começar do zero, com código próprio**, estudando essas cinco referências sem copiar
  código (seção 5). Consequência para a ADR-0009: o caminho B (port de engine existente) fica sem uma
  base que cumpra as regras, o que favorece C (reimplementação própria) ou D com vídeo e som
  reescritos. A escolha continua sendo do Rodolfo.

## 2. Critérios do veredito

Eliminatórios para FORK (um "não" basta para não ser FORK):

| Id | Critério | De onde vem |
|----|----------|-------------|
| E1 | Licença que permite fork e uso no nosso repositório. Sem licença significa sem direito de fork | Papel do Analista; REG-02 |
| E2 | Repositório sem ROM, assets (sprites, músicas, mapas de fase) ou código derivado da Sega | Regra 1 do `docs/BRIEF.md`; REG-01 |
| E3 | O que rodaria no Chrome não é core de emulador nem emulação genérica do hardware | `docs/BRIEF.md:20-25`; REG-06; ADR-0013 |

Classificatórios:

| Id | Critério | De onde vem |
|----|----------|-------------|
| C1 | O1: cobre o Sonic 3 e roda (ou pode rodar com esforço previsível) no Chrome | Objetivo 1 do BRIEF |
| C2 | O2: fase, personagem e mecânica entram como dados ou módulos, com documentação e mods | Objetivo 2 do BRIEF; EXT-01 a EXT-08 |
| C3 | Saúde: atividade, mantenedores, testes, política de contribuição | Papel do Analista |

Vereditos:

- **FORK:** passa E1, E2 e E3 e é forte em C1 ou C2.
- **INSPIRAÇÃO:** falha em algum eliminatório ou é fraco em C1 e C2, mas tem arquitetura, método,
  formato ou ferramenta que vale estudar. Estudar significa entender e reescrever; nunca copiar
  código.
- **DESCARTAR:** nada a aproveitar que outro candidato não cubra melhor, ou risco sem benefício
  (sem licença, abandonado, com conteúdo da Sega).

## 3. Quadro comparativo

Colunas: **Sega** = conteúdo da Sega ou derivado visto na árvore; **Web** = roda no navegador hoje;
**Ext.** = extensibilidade (A alta, M média, B baixa); **Últ.** = último commit.

### 3.1 Sonic 3 (centro da decisão)

| # | Projeto | O que é | Licença | Sega | Web | Ext. | Últ. | Veredito | Motivo |
|---|---------|---------|---------|------|-----|------|------|----------|--------|
| 1 | [Eukaryot/sonic3air](https://github.com/Eukaryot/sonic3air) | Sonic 3 A.I.R.: S3&K completo em script sobre a Oxygen Engine | GPL-3.0 + código não comercial do Genesis Plus GX | Sim: música SMPS e Ogg, trilha remasterizada, layouts, arte, 420 scripts com endereços da ROM | Sim (build Emscripten oficial) | A (mods) | 2026-09-20 | **INSPIRAÇÃO** | Falha E2 e E3 (som do GPGX); referência principal de porte web e mods. [Dossiê](Eukaryot-sonic3air.md) |
| 2 | [mstan/Sonic3AndKnucklesRecomp](https://github.com/mstan/Sonic3AndKnucklesRecomp) | Recompilação estática 68000 para C, com hardware emulado | PolyForm Noncommercial 1.0.0 | Sim: skdisasm como submódulo; binários publicados com código traduzido da ROM | Não (nativo x64) | B (ganchos em C) | 2026-10-03 | **INSPIRAÇÃO** | Falha E2 e E3; referência de verificação (demo de atração, replays, hashes de RAM e VRAM). [Dossiê](mstan-Sonic3AndKnucklesRecomp.md) |
| 3 | [aknetk/Sonic-3-Mixed](https://github.com/aknetk/Sonic-3-Mixed) | Fan game cancelado, remake do S3 | Sem licença | Sim: sprites, músicas e fases (ver dossiê do Hatch) | Não | Não verificado | 2019-09-04 | DESCARTAR | Sem licença, cancelado, commit único |
| 4 | [Hydropper/Sonic-3G](https://github.com/Hydropper/Sonic-3G) | Recriação parcial do S3&K em scripts RSDKv4 | Sem licença | Sim: `Data/Music/HCZ1.ogg` | Não | M (mod RSDK) | 2022-09-03 | DESCARTAR | README: "broken mess"; sem licença |
| 5 | [liliambean/s3unlocked](https://github.com/liliambean/s3unlocked) | ROM hack do Sonic 3 | Sem licença | Sim: `sonic3k.asm`, arte | Não | A só como ROM hack | 2026-10-11 | DESCARTAR | ROM hack, fora de B, C e D (`docs/PRODUCT.md`, seção 8) |
| 6 | [TheBlad768/Sonic-Clean-Engine-S.C.E.-](https://github.com/TheBlad768/Sonic-Clean-Engine-S.C.E.-) | Disassembly do S3K limpa para ROM hacks | NOASSERTION | Sim: `Objects/Players/Sonic/Sonic.asm`, arte | Não (gera ROM) | A só como ROM hack | 2026-10-12 | DESCARTAR | Código e arte da Sega; gera ROM para emulador |
| 7 | [sonicretro/skdisasm](https://github.com/sonicretro/skdisasm) | Disassembly do S3&K | Sem licença; "Commercial usage is expressly prohibited" | Sim: disassembly, arte; `Split/s3.bin` e `Split/sk.bin` com 2.097.152 bytes cada (tamanho de ROM, conteúdo não aberto) | Não | A via SonLVL (ROM hack) | 2026-10-11 | DESCARTAR como base | Só consulta, se a ADR-0010 permitir |
| 8 | [hsandt/sonic-pico8](https://github.com/hsandt/sonic-pico8) | "partial demake" do S3, Angel Island ato 1, em PICO-8 | MIT | Arte e música refeitas a partir das da Sega (README: "BGM: Sonic 3 ... demake") | Sim (exportação web, [itch.io](https://komehara.itch.io/pico-sonic)) | B | 2024-06-17 | DESCARTAR | Física diverge do original de propósito (README, "Notable physics differences"); PICO-8 é proprietário |
| 9 | [Rafaelmdcarneiro/sonic-3-remake](https://github.com/Rafaelmdcarneiro/sonic-3-remake) | Só binários (`ImpostorEngine2.exe`) | Sem licença | Não verificado | Não | Nenhuma | 2024-05-25 | DESCARTAR | Sem código-fonte; binário de procedência desconhecida (regra 3) |
| 10 | [yummyyfood/e-sonic3-web](https://github.com/yummyyfood/e-sonic3-web) | Cópia web antiga do S3AIR | Sem licença | Provável (cópia do S3AIR) [dedução] | Sim | Herda do S3AIR | 2026-06-10 | DESCARTAR | Cópia desatualizada; mesmos problemas do item 1 |

Espelhos do S3AIR no Codeberg (codePugHacKEr/sonic3air, frostedglazes/sonic3air) e no GitLab
(linuxbombay/sonic3air) foram vistos e têm o mesmo veredito do item 1.

### 3.2 Outros Sonic: decompilações, ports e recriações

| # | Projeto | O que é | Licença | Sega | Web | Ext. | Últ. | Veredito | Motivo |
|---|---------|---------|---------|------|-----|------|------|----------|--------|
| 11 | [RSDKModding/RSDKv5-Decompilation](https://github.com/RSDKModding/RSDKv5-Decompilation) e [Sonic-Mania-Decompilation](https://github.com/RSDKModding/Sonic-Mania-Decompilation) | Decompilação do Retro Engine v5 e do Sonic Mania | Própria, não comercial, "all forks must follow this license" | Código decompilado de software proprietário; exige `Data.rsdk` comprado | Só em forks (ant9012) | A (mod loader) | 2026-10-03 | **INSPIRAÇÃO** | Falha E2; não há Sonic 3; melhor arquitetura de extensão. [Dossiê](RSDKModding-RSDKv5-Decompilation.md) |
| 12 | [RSDKv4](https://github.com/RSDKModding/RSDKv4-Decompilation) e [RSDKv3](https://github.com/RSDKModding/RSDKv3-Decompilation) | Sonic 1/2 2013 e Sonic CD 2011 | Própria, não comercial | Idem | Só em forks antigos | A | 2026-09-06 e 2026-10-10 | INSPIRAÇÃO (secundária) | Mesmo motivo do 11; o v5 é a referência mais completa |
| 13 | Ports web RSDK: [VinMannie/Sonic-1-WASM](https://github.com/VinMannie/Sonic-1-WASM), [Sonic-2-WASM](https://github.com/VinMannie/Sonic-2-WASM), [SonicManiaWeb](https://github.com/VinMannie/SonicManiaWeb), [TWS2401/Sonic-CD-WASM](https://github.com/TWS2401/Sonic-CD-WASM) | Builds web dos RSDK | Sem licença | Provável: `index.data` de 38 a 79 MB [benchmark] | Sim | B | 2022-04 a 2023-01 | DESCARTAR | Sem licença, provável dado do jogo versionado, parados |
| 14 | [ant9012/Sonic-Mania-Decompilation-wasm](https://github.com/ant9012/Sonic-Mania-Decompilation-wasm) | Mudanças web do Mania | NOASSERTION (herda a RSDK) | Herda do 11 | Sim, mas exige cabeçalhos de isolamento de origem por usar threads (dossiê RSDK, seção 4) | Herda do 11 | 2026-05-29 | INSPIRAÇÃO (técnica web) | Mostra o custo de threads no Chrome |
| 15 | [Xeeynamo/sonic-hybrid-rsdk](https://github.com/Xeeynamo/sonic-hybrid-rsdk) | Junta S1, S2 e CD num jogo RSDKv4 | Sem licença | Scripts decompilados; exige `Data.rsdk` do usuário | Não | M | 2023-11-04 | INSPIRAÇÃO (ideia) | Ideia de gerar conteúdo a partir dos dados do usuário; sem licença |
| 16 | [SAT-R/sa2](https://github.com/SAT-R/sa2) | Decomp matching de Sonic Advance 1 e 2, com ports | Sem licença | Sim: `graphics/` extraído da ROM | Não (SDL, PS2, PSP) | M | 2026-08-01 | INSPIRAÇÃO (método) | Estrutura de decomp com port; não é Mega Drive; sem licença |
| 17 | [mstan/SonicTheHedgehogRecomp](https://github.com/mstan/SonicTheHedgehogRecomp) e [SonicTheHedgehog2Recomp](https://github.com/mstan/SonicTheHedgehog2Recomp) | Recompilação de S1 e S2 | S1 PolyForm NC; S2 sem licença | Mesma situação do item 2 [benchmark] | Não | B | 2026-10-07 e 2026-10-08 | DESCARTAR | Coberto pelo item 2 |
| 18 | [cuckydev/CuckySonic](https://github.com/cuckydev/CuckySonic) e [SoniCpp](https://github.com/cuckydev/SoniCpp) | Engine "accurate" do Sonic 1 | MIT e sem licença | Sim: `build/data/Level/GHZ/ghz.background.bmp` | Não | B | 2020 (arquivados) | DESCARTAR | Cancelados; assets da Sega no repositório |
| 19 | [GalaxyShad/Open-Sonic-1-Recreation](https://github.com/GalaxyShad/Open-Sonic-1-Recreation) | Recriação do Sonic 1 em C++ | Sem licença | Sim: `content/levels/map256/GHZ.bin` | Não | B | 2025-01-16 | DESCARTAR | Sem licença; dados da Sega versionados |
| 20 | [Wilps93/sonic1-genesis-decompilation](https://github.com/Wilps93/sonic1-genesis-decompilation) | Disassembly e "pseudo-C" do Sonic 1 | GPL-3.0 aplicada a código da Sega | Sim: `disassembly/sonic1_full_disassembly.asm` (4,2 MB) | Não | Nenhuma | 2026-03-25 | DESCARTAR | Código da Sega com licença inválida |
| 21 | [hedge-dev/UnleashedRecomp](https://github.com/hedge-dev/UnleashedRecomp) | Recompilação do Sonic Unleashed (Xbox 360) | GPL-3.0 | Exige cópia do usuário [benchmark] | Não | Não verificado | 2026-06-29 | DESCARTAR para nós | Outra plataforma; precedente de recomp sem takedown já registrado no benchmark |

### 3.3 Recompiladores e decompilações de Mega Drive

| # | Projeto | O que é | Licença | Sega | Web | Ext. | Últ. | Veredito | Motivo |
|---|---------|---------|---------|------|-----|------|------|----------|--------|
| 22 | [mstan/segagenesisrecomp](https://github.com/mstan/segagenesisrecomp) | Recompilador 68000 para C usado pelo item 2 | PolyForm Noncommercial 1.0.0 | Sem ROM | Não | B | 2026-10-08 | INSPIRAÇÃO (junto com o item 2) | Só a CPU é traduzida; VDP, som e Z80 emulados (falha E3). Coberto no dossiê do item 2 |
| 23 | [sp00nznet/genrecomp](https://github.com/sp00nznet/genrecomp) | Toolkit de recompilação estática para Genesis | MIT + submódulo Genesis Plus GX (não comercial) | Não ("no game data or generated code in any repo") | Não | B | 2026-09-29 | INSPIRAÇÃO (método) | Gravação sem tela útil para testes; chips do GPGX falham E3 |
| 24 | [testdriveupgrade/MegaDriveRecomp](https://github.com/testdriveupgrade/MegaDriveRecomp) | Recompilador "as base SegaCXX emulator" | MIT | Não visto | Não | B | 2026-04-30 | DESCARTAR | Base de emulador (falha E3); sem documentação |
| 25 | [Vegasq/db4a](https://github.com/Vegasq/db4a) | Dune (Mega Drive) recompilado para C | MIT | **ROM versionada**: `roms/Dune-The-Battle-for-Arrakis_Genesis_EN/Dune - The Battle for Arrakis (E).bin` (1.048.576 bytes) | Não | B | 2026-09-03 | DESCARTAR | Distribui ROM; só serve como alerta de risco. Corrige o benchmark, que registrou "sem ROM" |

### 3.4 Motores e frameworks de fãs (estilo Sonic, sem recriar o Sonic 3)

| # | Projeto | O que é | Licença | Sega | Web | Ext. | Últ. | Veredito | Motivo |
|---|---------|---------|---------|------|-----|------|------|----------|--------|
| 26 | [alemart/opensurge](https://github.com/alemart/opensurge) e [surgescript](https://github.com/alemart/surgescript) | Motor e jogo "inspired by 16-bit Sonic games" e sua linguagem de script | GPL-3.0 e Apache-2.0 | Não (assets próprios, 285 entradas de licença em `copyright_data.csv`) | Não (SurgeScript tem bloco Emscripten no CMake) | A (fase, personagem e objeto em arquivos de texto e scripts) | 2026-10-09 | **INSPIRAÇÃO** | Melhor referência de conteúdo como dados; física e colisão longe do original. [Dossiê](alemart-opensurge.md) |
| 27 | [HatchGameEngine/HatchGameEngine](https://github.com/HatchGameEngine/HatchGameEngine) | Motor 2D genérico usado em fan games de Sonic | Unlicense | Árvore sem assets da Sega; colisão com indícios de ter seguido a decompilação do RSDKv5 | Não | A (fases no Tiled, objetos como classes de script) | 2026-10-05 | **INSPIRAÇÃO** | Bom modelo para EXT-03 e EXT-05; sem web e com dúvida de origem da colisão. [Dossiê](HatchGameEngine-HatchGameEngine.md) |
| 28 | [aknetk/OpenMania](https://github.com/aknetk/OpenMania) | Framework de fan game "heavily based on Sonic Mania" | Sem licença | Sem assets na árvore | Não | M | 2026-01-30 | DESCARTAR | Sem licença |
| 29 | [clarkeadg/opensonic-js](https://github.com/clarkeadg/opensonic-js) | Port do Open Sonic (fan game) para o navegador | MIT | Personagens da Sega em arte de fã [dedução] | Sim | M (fases e objetos em `public/data`) | 2023-07-24 | INSPIRAÇÃO (secundária) | TypeScript no navegador com dados separados; parado; física não é a do S3 |
| 30 | [Metsker/fast-pace-platformer](https://github.com/Metsker/fast-pace-platformer) | Clone do Sonic 2 em TypeScript e PixiJS, feito com IA | Sem licença | Não visto | Sim (GitHub Pages) | M (fases em texto, editor, teste de simulação) | 2026-07-29 | INSPIRAÇÃO (só ideias) | Separação simulação e desenho em TS e teste de simulação; sem licença, então nada de código |
| 31 | [luksamuk/engine-psx](https://github.com/luksamuk/engine-psx) | Sonic XA, fan game e motor para PlayStation 1 | MPL-2.0 | Não visto (fases próprias em Tiled) | Não | M (fases `.tmx`) | 2026-08-28 | INSPIRAÇÃO (secundária) | Fases em formato aberto (Tiled); C pequeno e legível |
| 32 | [Moonlight-Team/MoonCast](https://github.com/Moonlight-Team/MoonCast) | Física Sonic 2D e 3D para Godot 4 | MIT (só código) | Demo com sons da Sega (`Demo/audio/Sonic 2/S2_37.wav`) | Não verificado | A (habilidades do personagem modulares) | 2026-03-31 | INSPIRAÇÃO (secundária) | Ideia de habilidades como módulos (EXT-04); depende do Godot |
| 33 | [marmitoTH/Godot-Sonic-Physics](https://github.com/marmitoTH/Godot-Sonic-Physics) | Física clássica do Sonic em Godot | MIT-0 | Sim: README diz que sprites e áudio são da Sega | Não verificado | B | 2022-09-14 (arquivado) | DESCARTAR | Arquivado; coberto por referências melhores |
| 34 | [TrianglyRU/OrbinautFramework](https://github.com/TrianglyRU/OrbinautFramework) e [UltraRing/Harmony-Framework](https://github.com/UltraRing/Harmony-Framework) | Frameworks Sonic "accurate" para GameMaker | Sem SPDX e MIT | Provável nos sprites [dedução, não aberto] | Não | A | 2026-09-20 e 2026-08-10 | INSPIRAÇÃO (lógica de física, só leitura) | Exigem GameMaker (proprietário) |
| 35 | [coderman64/motobug-engine](https://github.com/coderman64/motobug-engine), [OurSonic/OurSonic](https://github.com/OurSonic/OurSonic) | Motores Sonic em JavaScript | Sem licença | Sim: README do motobug diz que usa arte da Sega | Sim (motobug) | M | 2022-04 e 2012-09 | DESCARTAR | Sem licença, parados |
| 36 | [chromaticpipe/SRB2-WASM](https://github.com/chromaticpipe/SRB2-WASM) | Sonic Robo Blast 2 (3D, base Doom) para WASM | GPL-2.0 | Não visto | Sim | A (mods SRB2) | 2025-06-15 | DESCARTAR | 3D, não recria o S3 |
| 37 | OpenSonic no SourceForge ([opensonic](https://sourceforge.net/projects/opensonic/)) | Clone do Sonic 1 em C++ e SDL | GPL-2.0 | Não verificado | Não | Não verificado | Projeto criado em 2007 [fonte antiga: 2007] | DESCARTAR | Antigo, sem atividade verificável [terceiros] |

### 3.5 Ferramentas de conteúdo

| # | Projeto | O que é | Licença | Sega | Web | Veredito | Motivo |
|---|---------|---------|---------|------|-----|----------|--------|
| 38 | [sonicretro/SonLVL](https://github.com/sonicretro/SonLVL) | Editor de fases S1, S2 e S3K sobre a disassembly | Sem licença | Pouco: trechos de arte nos INIs | Não (Windows) | INSPIRAÇÃO (modelo de dados) | Os INIs mapeiam todos os dados de uma fase do S3K (tiles, blocos, chunks, layout, objetos, anéis, paleta, colisão) [benchmark] |
| 39 | [Clownacy/ClownMapEd](https://github.com/Clownacy/ClownMapEd) | Editor de sprites e mapeamentos | AGPL-3.0 | Não visto | Sim ([clownmaped.clownacy.com](https://clownmaped.clownacy.com)) | INSPIRAÇÃO (editor web) | Bom modelo para EXT-12; AGPL desaconselha reaproveitar código |
| 40 | [RSDKModding/RetroED](https://github.com/RSDKModding/RetroED) | Editor de cena, animação e paleta do RSDK | GPL-3.0 | Não visto | Não | INSPIRAÇÃO (editor) | Referência de editor de fases e objetos |
| 41 | [MainMemory/RetroConverter](https://github.com/MainMemory/RetroConverter) | Converte fases de Mega Drive para formatos RSDK | Sem licença | Não visto; DLLs binárias versionadas | Não | INSPIRAÇÃO (ideia) | Prova que layout do Mega Drive vira formato aberto; sem licença nem README |

### 3.6 Outros clássicos recriados no navegador (modelos de porte, não candidatos a fork)

Detalhes no `docs/benchmark/BENCHMARK.md`. Licença e último commit reconferidos pela API.

| # | Projeto | Licença | Últ. | Veredito | O que estudar |
|---|---------|---------|------|----------|---------------|
| 42 | [OpenRCT2/OpenRCT2](https://github.com/OpenRCT2/OpenRCT2) | GPL-3.0 | 2026-10-12 | INSPIRAÇÃO (método) | Arquivos do jogo do usuário, build Emscripten e API de plugins tipada [benchmark] |
| 43 | [diasurgical/DevilutionX](https://github.com/diasurgical/DevilutionX) e [d07RiV/diabloweb](https://github.com/d07RiV/diabloweb) | NOASSERTION e sem licença | 2026-10-11 e 2022-05-17 | INSPIRAÇÃO (método) | Dados do jogo do usuário carregados no navegador [benchmark] |
| 44 | [sm64js/sm64js](https://github.com/sm64js/sm64js) e [n64decomp/sm64](https://github.com/n64decomp/sm64) | WTFPL e CC0-1.0 | 2025-02-03 e 2024-02-04 | INSPIRAÇÃO (método) | Decomp portada para JavaScript nativo, sem WebAssembly [benchmark] |
| 45 | [XProger/OpenLara](https://github.com/XProger/OpenLara) | BSD-2-Clause | 2026-07-26 | INSPIRAÇÃO (método) | Reimplementação com WebGL [benchmark] |
| 46 | [zdiemer/chrono-trigger-reimplemented](https://github.com/zdiemer/chrono-trigger-reimplemented) | Sem licença | 2026-10-12 | INSPIRAÇÃO (método) | "reimplemented in C and validated frame by frame against the original ROM", com modelo de hardware só no desenvolvimento: o mesmo desenho que propomos para o caminho C e o JOG-09. Ficha no benchmark: `docs/benchmark/projects/tecnico-round1-additions.md#p-chrono-trigger` |

## 4. Os cinco melhores candidatos (dossiês)

| Dossiê | Veredito | Melhor para | Por que não é FORK |
|--------|----------|-------------|--------------------|
| [Eukaryot-sonic3air.md](Eukaryot-sonic3air.md) | INSPIRAÇÃO | O1: ROM do usuário no navegador (`FileReader`, checagem de cabeçalho, IndexedDB), build Emscripten; O2: mods com sobrescrita de função, recarga ao salvar, um arquivo por objeto | Música, layouts, arte e lógica derivados da Sega no repositório (REG-01); emulação de som do Genesis Plus GX (REG-06); licença GPL misturada com cláusula não comercial; só aceita a ROM combinada S3&K da Steam, fora de venda |
| [mstan-Sonic3AndKnucklesRecomp.md](mstan-Sonic3AndKnucklesRecomp.md) | INSPIRAÇÃO | JOG-09 e EXT-07: demo de atração como teste, replays de entrada, hashes de RAM e VRAM; assets decodificados da ROM do usuário em tempo de execução | Hardware emulado por baixo da tradução (REG-06); código traduzido da ROM nos binários publicados e disassembly como submódulo (REG-01); sem web; PolyForm Noncommercial |
| [RSDKModding-RSDKv5-Decompilation.md](RSDKModding-RSDKv5-Decompilation.md) | INSPIRAÇÃO | EXT-01, EXT-05 e EXT-11: lógica do jogo separada do motor, objetos registrados por nome com variáveis editáveis tipadas, carregador de mods com sobreposição de arquivos | Código decompilado de software proprietário (REG-01); licença não comercial que obriga forks a herdá-la; não tem Sonic 3; anti-exemplo de personagem monolítico |
| [alemart-opensurge.md](alemart-opensurge.md) | INSPIRAÇÃO | EXT-03, EXT-04, EXT-06 e EXT-10: fase, personagem e objeto como arquivos de texto e scripts descobertos por pasta, editor embutido, guias para criadores | Física e colisão longe das do Mega Drive (JOG-09); sem build web; motor C GPL-3.0 cujo mantenedor não aceita contribuições ao motor |
| [HatchGameEngine-HatchGameEngine.md](HatchGameEngine-HatchGameEngine.md) | INSPIRAÇÃO | EXT-03 e EXT-05: fases no editor Tiled, cada objeto do mapa vira uma classe de script de mesmo nome | Sem build web; física no estilo Sonic Mania em ponto flutuante; colisão com indícios de ter seguido a decompilação do RSDKv5 (não estudar esse trecho) |

## 5. Recomendação final

**Começar do zero, com código próprio**, e usar as cinco referências como inspiração, sem copiar
código. Isso atende aos dois objetivos assim:

- **O1 (rodar no Chrome):** o fluxo de ROM do usuário e o build web do Sonic 3 A.I.R. mostram que o
  caminho é viável no Chrome; a verificação do Sonic3AndKnucklesRecomp e do chrono-trigger-reimplemented
  mostra como provar fidelidade quadro a quadro (JOG-09). Nenhum dos dois pode virar a base.
- **O2 (repositório extensível):** RSDK, Open Surge e Hatch mostram, cada um com uma qualidade, o
  desenho que o `docs/PRODUCT.md` pede: núcleo que não conhece o conteúdo, objetos registrados por
  nome com parâmetros, fases e personagens em arquivos de dados.

O que estudar em cada referência, por requisito do `docs/PRODUCT.md`. A evidência de cada linha está
no dossiê citado:

| Requisito | Estudar em | O quê |
|-----------|------------|-------|
| JOG-01, JOG-02, JOG-03 | S3AIR (seção 4) | Seleção de arquivo, conferência do cabeçalho, sistema de arquivos virtual persistido em IndexedDB |
| JOG-09, EXT-07 | S3K Recomp (seções 2 e 7); S3AIR `GameRecorder`; chrono-trigger-reimplemented | Demo de atração como teste, replays de entrada, hashes de RAM e VRAM por quadro, gravação com quadros-chave |
| JOG-11 (Chrome) | S3AIR (seção 4); port web do Mania (dossiê RSDK, seção 4) | Build Emscripten; custo de usar threads (cabeçalhos de isolamento de origem no servidor) |
| EXT-01, EXT-11 | RSDK (seção 2); Open Surge (seção 2) | Lógica do jogo carregada à parte do motor; descoberta de conteúdo por pasta, sem registro no núcleo |
| EXT-03 | Open Surge (`.lev`); Hatch e engine-psx (Tiled); SonLVL (INIs do S3K) | Fase como arquivo de texto ou Tiled; lista completa do que uma fase do S3K contém |
| EXT-04 | Open Surge (`.chr`); MoonCast | Personagem como arquivo próprio; habilidades como módulos. Anti-exemplos: `Player` único do RSDK e scripts de personagem do S3AIR |
| EXT-05 | RSDK (registro por nome, variáveis tipadas); S3AIR (sobrescrita com chamada à original); Hatch (classe por objeto do mapa) | Objeto novo sem tocar no núcleo, com parâmetros editáveis na fase |
| EXT-06 | Open Surge (wiki para criadores); S3AIR (`sample-mods`) | Guias com exemplo funcionando |
| EXT-10 | S3AIR (recarga quando o `mod.json` muda); Open Surge (editor embutido) | Ciclo rápido de criação |
| EXT-12 (futuro) | ClownMapEd (editor no navegador); RetroED | Editor visual |

Regras para estudar sem contaminar o código (proposta para a Gerente de Engenharia decidir):

1. Código de licença permissiva e original do autor (Open Surge, SurgeScript, Hatch fora da colisão,
   engine-psx) pode ser lido livremente; reaproveitar trechos exige cumprir a licença e registrar no
   inventário (REG-02). GPL-3.0 copiada obriga o nosso repositório a ser GPL-3.0.
2. Código derivado de software da Sega (scripts do S3AIR, decompilações RSDK, código e anotações do
   S3K Recomp) entra na mesma decisão da disassembly (ADR-0010). Se for lido, o aprendizado vira
   especificação de comportamento em pt-BR, e a implementação é escrita a partir dela por quem não
   copiou nada (sala limpa). O dossiê do RSDK sugere a mesma regra.
3. Projetos sem licença (fast-pace-platformer, SAT-R/sa2, SonLVL, RetroConverter): só ideias, nunca
   código.

**Se o Rodolfo quiser o atalho mais curto para o O1 mesmo assim:** a única base que roda o Sonic 3
completo no Chrome hoje é o Sonic 3 A.I.R. Usá-lo exigiria uma exceção explícita à regra 1 (o
repositório traz música, fases, arte e código derivados da Sega), reescrever o som para cumprir a
REG-06 e aceitar a ROM combinada S3&K da Steam, que não está mais à venda. O O2 continuaria fraco:
fases em formato binário da ROM e extensões presas a endereços de memória (dossiê, seção 6). Não
recomendo.

## 6. Lacunas: o que não encontrei

- **Nenhuma reimplementação do Sonic 3 em TypeScript, JavaScript, Rust ou WebAssembly** com código
  próprio, no GitHub, no Codeberg, no GitLab ou no SourceForge (buscas de 2026-10-12). O Pesquisador
  de Benchmark chegou à mesma conclusão.
- **Nenhuma decompilação matching do Sonic 3 em C.** O que existe é a disassembly (skdisasm) e a
  recompilação automática do S3K Recomp.
- **Nenhum projeto com a física do Sonic 3 em código próprio e conteúdo como dados ao mesmo tempo.**
  Os motores com bom O2 (Open Surge, Hatch) têm física diferente; os fiéis (S3AIR, S3K Recomp) são
  presos ao formato e à memória do original.
- **Desempenho no Chrome não medido.** Rodar o beta web do S3AIR com a ROM do Rodolfo daria uma linha
  de base, mas depende de aprovação (ADR-0003).
- **Não verificado:** número de mods no GameBanana; conteúdo do `Modding.pdf` do S3AIR (PDF dentro do
  repositório, não baixado); estado do Sonic 3 sozinho no S3K Recomp além de Angel Island; origem da
  colisão do Hatch (só os mantenedores podem confirmar).

## 7. Pendências e perguntas

| # | Para quem | Pergunta ou pendência | Afeta |
|---|-----------|-----------------------|-------|
| 1 | Rodolfo (via Gerente de Engenharia) | Confirma que fork do Sonic 3 A.I.R. está fora pela regra 1, mesmo sendo o atalho mais curto para o O1? | ADR-0009, regra 1 |
| 2 | Rodolfo e Gerente de Projeto | Qual ROM o Rodolfo tem: Sonic 3 sozinho ou Sonic 3 & Knuckles combinada (4 MB, a da Steam)? O S3AIR só aceita a combinada da Steam (`RomCheck size=0x400000`, ver dossiê), que o site oficial diz não estar mais à venda | D-P1, D-P2, JOG-02, uso do S3AIR como referência de teste |
| 3 | Gerente de Engenharia | Estender a ADR-0010 para cobrir a leitura dos scripts do S3AIR, das decompilações RSDK e das anotações do S3K Recomp, e decidir a regra de sala limpa da seção 5 | ADR-0010, REG-01 |
| 4 | Gerente de Engenharia | Avaliar se o executável do S3K Recomp ou o beta web do S3AIR, rodando com a ROM do Rodolfo, servem como segunda referência de testes ao lado do emulador (sempre fora do produto) | ADR-0011 |
| 5 | Revisor de Propriedade Intelectual (quando existir) | Conflito entre GPL-3.0 e a licença não comercial do Genesis Plus GX no S3AIR; origem da colisão do Hatch | REG-02 |
| 6 | Pesquisador de Benchmark | Correções enviadas: o S3K Recomp removeu a dependência AGPL (clownmdemu) do motor em 2026-07-27; o Vegasq/db4a **versiona a ROM** do Dune; o skdisasm tem `Split/s3.bin` e `Split/sk.bin` com tamanho de ROM | `docs/benchmark/BENCHMARK.md` |
| 7 | Pesquisador Tecnico Mega Drive | As constantes de física do Open Surge parecem as clássicas multiplicadas por 60; confirmar se correspondem às do Sonic 3 | Dossiê do Open Surge |

## Histórico

| Data | Versão | Mudança |
|------|--------|---------|
| 2026-10-12 | 0.1 | Primeira versão: 46 itens avaliados, 5 dossiês, recomendação "começar do zero" |
