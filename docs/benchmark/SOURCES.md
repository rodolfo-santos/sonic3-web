# Fontes do benchmark

Dono: Pesquisador de Benchmark. Rodada 1 (discovery), com os Adendos 1, 2 e 3 do
`docs/KICKOFF.md`. Atualizado em 2026-10-12.

## Convenções

- **Acesso:** todas as fontes abaixo foram abertas (ou consultadas pela API) em 2026-10-12.
  Parte delas foi lida na sessão anterior desta mesma rodada, também em 2026-10-12, e
  revalidada por amostragem (Sonic 3 A.I.R., Sonic3AndKnucklesRecomp, skdisasm, RSDKv4,
  EmulatorJS, GhidraMCP, ReVa: mesmos dados na releitura).
- **Tipo:** **P** = primária (repositório, arquivo, documento oficial, post do próprio autor do
  projeto); **T** = terceiros (imprensa, blog de terceiros, fórum, wiki comunitária, agregador).
- **Marcas:** `[fonte antiga: AAAA-MM]` para conteúdo com mais de 12 meses; `[via busca]` quando
  a página recusou leitura direta (HTTP 403) ou não foi aberta, e o dado veio do resumo do
  buscador.
- **Metadados de GitHub** (licença, estrelas, último commit, release): API do GitHub,
  `https://api.github.com/repos/<dono>/<repo>`, `.../commits?per_page=1` e
  `.../releases/latest`. Não repito a URL da API em cada linha; o repositório listado é a
  fonte e a API é o meio.
- **Buscas negativas** (o que procurei e não achei) estão no fim.

## Categoria 1: Sonic 3 e S3&K

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 1.1 | https://github.com/Eukaryot/sonic3air (README, LICENSE, API) | P | o que é o A.I.R.; GPL-3.0; aviso não comercial; estrutura Oxygen/lemonscript; "emulates aspects of Sega Genesis hardware"; código de som do Genesis Plus GX; build web; commit 2026-09-20; release v26.03.28.0; criado 2021-10-21 |
| 1.2 | https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/scripts/level/01_aiz/aiz1_transition_cutscene.lemon | P | anotações `address-hook(0x...)` (17 no arquivo; linhas 15, 36, 54) |
| 1.3 | Árvore do repositório sonic3air via API (`git/trees/main?recursive=1`) | P | 483 arquivos `.lemon` em `Oxygen/sonic3air/scripts`; ModManager; sample-mods; Modding.pdf |
| 1.4 | https://github.com/Eukaryot/sonic3air/tree/main/Oxygen/sonic3air/build/_emscripten (CMakeLists.txt, how-to-build.txt, dist/sonic3air_web.html linhas 296-329) | P | flags Emscripten (SDL2, Vorbis, zlib, IDBFS, GLES2); leitura da ROM por FileReader e checagem de cabeçalho; gerenciador de arquivos com BrowserFS |
| 1.5 | https://sonic3air.org/ | P | "fan-made widescreen remaster"; exige ROM compatível; FAQ sobre a ROM da Steam indisponível; versão v26.03.28.0; sem aviso legal |
| 1.6 | https://projects.sappharad.com/s3air_ios/20260328_beta/ | P | beta web/iOS 2026.03.28; requisito de WebAssembly; limites de memória; trilha remasterizada fora; "You will encounter problems" |
| 1.7 | https://gamebanana.com/mods/650382 | T | mod "Extra Character Framework + JUWL Characters" (171 likes) |
| 1.8 | https://gamebanana.com/mods/402492 , https://gamebanana.com/mods/723647 | T [via busca] | edições do jogo inteiro (Legacy Edition Remake, VR Edition) |
| 1.9 | https://github.com/mstan/Sonic3AndKnucklesRecomp (README, CLAUDE.md, LICENSE.md, releases) | P | o que é; status por alvo; alvos `_oracle`; licença PolyForm NC; dependências AGPL; binários nos Releases; Mods; desafios do lock-on; v0.5.2 em 2026-10-03; criado 2026-05-29 |
| 1.11 | https://github.com/Eukaryot/sonic3air/blob/main/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf (lido pelas páginas 1-8, 12-13, 16-19, 21-23; cópia guardada em diretório isolado e não confiável fora do repo, SHA-256 fc0a9f1389218adc2e05d6db768d764aef0bf4b3711b1dcb143fc300ee684053) | P | o que é modificável (p. 3); mods na versão web por zip (p. 3); estrutura do mod.json e 3-4 jogadores (p. 4-5); fase = layout, objetos e anéis de atos existentes via SonLVL (p. 12-13); sprites só substituem (p. 16); paletas (p. 17); injeção binária na ROM (p. 19); scripts substituem funções originais (p. 21) |
| 1.10 | https://github.com/aknetk/Sonic-3-Mixed | P | remake cancelado; sem licença; commit único 2019-09-04 [fonte antiga: 2019-09] |

## Categoria 2: Sonic, Mega Drive e outros clássicos no navegador

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 2.1 | https://github.com/Revolution641/SonicWASMports | T (lista comunitária) | lista de ports web de Sonic; aviso "UNOFFICIAL ports"; último commit 2024-12-05 [fonte antiga: 2024-12] |
| 2.2 | https://github.com/VinMannie/Sonic-1-WASM , https://github.com/VinMannie/Sonic-2-WASM , https://github.com/VinMannie/SonicManiaWeb , https://github.com/TWS2401/Sonic-CD-WASM | P | sem licença; tamanho de `index.data` e `.wasm`; datas 2022-2023 [fonte antiga: 2023-01] |
| 2.3 | https://github.com/RSDKModding/RSDKv5-Decompilation/blob/master/README.md?plain=1#L93 | P | fork "WebASM by heyjoeway" citado (o repositório do fork responde 404 na API) |
| 2.4 | https://github.com/chromaticpipe/SRB2-WASM | P | SRB2 em WASM; GPL-2.0; commit 2025-04-12 [fonte antiga: 2025-04] |
| 2.5 | https://github.com/clarkeadg/opensonic-js | P | engine Sonic em TypeScript; MIT; 2023-07-24 [fonte antiga: 2023-07] |
| 2.6 | https://github.com/coderman64/motobug-engine | P | engine estilo Sonic em JS; sem licença; 2022-04-06 [fonte antiga: 2022-04] |
| 2.7 | https://github.com/cuckydev/CuckySonic | P | engine cancelada; MIT; arquivado; 2020-07-10 [fonte antiga: 2020-07] |
| 2.8 | https://github.com/d07RiV/diabloweb | P | Diablo em WASM a partir da devilution; DIABDAT.MPQ do usuário; 2022-05-17 [fonte antiga: 2022-05] |
| 2.9 | https://github.com/diasurgical/devilutionX (README linhas 40-42 e 82) e https://github.com/diasurgical/devilution | P | mods; Sustainable Use License; "Diablo devolved"; release 1.5.5 |
| 2.10 | https://github.com/OpenRCT2/OpenRCT2 (readme.md linhas 66-74, licence.txt, `emscripten/`, `distribution/scripting/`) | P | reimplementação de jogo em x86 assembly; exige arquivos originais; build web; API de scripting; GPL-3.0; v0.5.6 |
| 2.11 | https://github.com/OpenTTD/OpenTTD (README linhas 10, 23-24, 76-88; `os/emscripten/README.md`; `ci-emscripten.yml`; COPYING.md) | P | base no TTD; build web; mods; dados livres ou originais |
| 2.12 | https://github.com/n64decomp/sm64 , https://github.com/sm64js/sm64js , https://github.com/sm64pc/sm64ex (README linha 14) | P | CC0; WTFPL; texture packs; datas 2023-08 e 2025-02 [fonte antiga: 2025-02] |
| 2.13 | https://github.com/ArkShocer/sm64 ; descrição do sm64js "no emulation or web assembly" | P [via busca] | build Emscripten da decomp; sm64js sem WASM |
| 2.14 | https://techaeris.com/2015/03/31/browser-super-mario-64-remake-receives-dmca-take-notice-nintendo/ | T [via busca] [fonte antiga: 2015-03] | Nintendo derruba recriação web do SM64 |
| 2.15 | https://github.com/XProger/OpenLara | P | engine de Tomb Raider; BSD-2-Clause; build WebGL |
| 2.16 | https://www1.ru/en/news/2026/08/05/426661-gta-iii-zapustili-priamo-v-brauzere-rossiiskie-entuziasty-sdelali-nevozmoznyi-port.html | T | reGTA3 DOS; re3 no navegador; arquivos do usuário; "claims" da Take-Two contestadas (2026-08-05) |
| 2.17 | https://stuff.co.za/2025/12/23/vice-city-rockstar-80s-play-browser/ | T | Vice City web da DOS.Zone; WebAssembly; arquivos do usuário; demo desligada (2025-12-23) |
| 2.18 | https://github.com/yukonga/revcdos | P | "Web-based port of GTA: Vice City running in browser via WebAssembly"; MIT; push 2026-06-19 |
| 2.19 | https://jojudge.com/s2cx/ (redirecionado de heyjoeway.github.io/s2cx) e https://github.com/heyjoeway/s2cx/blob/main/.gitmodules | P | Sonic 2 Community's Cut: "emulator + patch", recursos adicionados, submódulos s2disasm e Genesis Plus GX; release 1.0.0 em 2021-01-22 [fonte antiga: 2021-01] |
| 2.20 | https://info.sonicretro.org/Sonic_3_Complete | T [via busca] [fonte antiga: 2013-08] | Sonic 3 Complete: o que muda, versão 130810 |
| 2.21 | https://github.com/EmulatorJS/EmulatorJS/blob/main/data/loader.js#L172 e `data/src/emulator.js` linha 979 | P | suporte a patch de ROM por URL (`gamePatchUrl`) |

## Categoria 3: disassembly e decompilação

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 3.1 | https://github.com/sonicretro/skdisasm (README) | P | aviso não comercial; scripts de montagem byte-perfect; estrutura com dados por fase; flag `Sonic3_Complete`; projetos SonLVL/SonED2; commit 2026-10-11; criado 2013-12-02 |
| 3.2 | https://github.com/sonicretro/s1disasm , https://github.com/sonicretro/s2disasm | P | disassemblies irmãs; s1disasm v26.08 |
| 3.3 | https://github.com/RSDKModding/RSDKv3-Decompilation , https://github.com/RSDKModding/RSDKv4-Decompilation , https://github.com/RSDKModding/RSDKv5-Decompilation , https://github.com/RSDKModding/Sonic-Mania-Decompilation (README e LICENSE.md) | P | licenças v2 e v2.1; exigência de assets; mod loader (v3 linha 30, v4 linha 23, v5 linha 12); datas e estrelas |
| 3.4 | https://github.com/orgs/RSDKModding/repositories | P | não há decompilação RSDK do Sonic 3; existem RetroED, S3KOEditorLink, RSonic3D, Example-Mods, Modding-Wiki |
| 3.5 | https://github.com/mstan/segagenesisrecomp (README, LICENSE.md, árvore) | P | o que é; tabela de status (VDP, YM2612, SN76489, Z80 próprios; interpretador de reserva); disassemblies usadas; PolyForm NC; criado 2026-03-25 |
| 3.6 | https://github.com/Mhopkinsinc/segagenesisrecomp | P | espelho; commit 2026-09-22 |
| 3.7 | https://github.com/mstan/SonicTheHedgehogRecomp , https://github.com/mstan/SonicTheHedgehog2Recomp | P | Green Hill completa; 530+ funções; sem binários (S1); README linha 203 (S2); CLAUDE.md; R.A.I.D. |
| 3.8 | https://github.com/sp00nznet/genrecomp (README linha 139, LICENSE) | P | toolkit MIT; chips do Genesis Plus GX; exige ROM |
| 3.9 | https://github.com/Vegasq/db4a (README linha 354) | P | Dune de Mega Drive para C; CLAUDE.md |
| 3.10 | https://benoitren.be/soniccd.html | P (autor) | decompilação matching do Sonic CD; 99,99%; Sonic CD original em 68000; port de PC traduzido para C |
| 3.11 | https://github.com/hedge-dev/UnleashedRecomp | P | recompilação do Sonic Unleashed; GPL-3.0; v1.0.3 |
| 3.12 | https://www.dsogaming.com/news/download-and-play-an-unofficial-pc-port-of-sonic-unleashed/ | T [via busca] | previsão de que a Sega não derrubaria (opinião) |
| 3.13 | https://github.com/N64Recomp/N64Recomp | P | recompilador N64; MIT |

## Categoria 4: IA e ferramentas

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 4.1 | https://blog.chrislewis.au/decompiling-a-nintendo-64-game-in-84-days/ | P (autor) | 2.145/2.145 funções em 84 dias; modelos; harness; ajuda humana (2026-08-26) |
| 4.2 | https://blog.chrislewis.au/ | P (autor) | índice de posts: 2025-11-04 a 2026-10-02 |
| 4.3 | https://blog.chrislewis.au/using-coding-agents-to-decompile-nintendo-64-games/ | P (autor) | fluxo inicial com decomp.me e Claude (2025-11-04) |
| 4.4 | https://github.com/cdlewis/snowboardkids-decomp | P | sem assets nem assembly; exige cópia do jogo |
| 4.5 | https://gambiconf.substack.com/p/starting-a-decompilation-project | P (autor, blog) | Klonoa 51%, 663 funções, Claude Code, asmlift, transmuter, gba-kit (2026-08-17) |
| 4.6 | https://github.com/macabeus/kleod , https://github.com/macabeus/mizuchi , https://github.com/macabeus/asmlift , https://github.com/macabeus/transmuter , https://github.com/macabeus/sa3 | P | repositórios, licenças, datas; descrição do Mizuchi |
| 4.7 | Relato de Justin Fischer no LinkedIn sobre Snatcher em TypeScript | T [via busca] | números do relato (não verificados) |
| 4.8 | https://github.com/bgyss/snatcher-port (README, linha 56) | P | port nativo; "Bring your own disc"; "never share" |
| 4.9 | https://babyloniantwins.com/blog/porting-a-1993-amiga-game-to-godot/ | P (autor) | port do próprio autor com Claude Fable 5 no Claude Code; vasm byte a byte (2026-09-01) |
| 4.10 | https://social.omgmog.net/2026/blogporting-a-1993-amiga-game-to-godot | T | caminho até o post primário |
| 4.11 | https://quesma.com/blog/chromatron-recompiled/ e https://p.migdal.pl/chromatron-oxide/ | P (autor) | quatro reconstruções; Rust pixel-perfect; WASM (2026-03-04) |
| 4.12 | https://github.com/LaurieWired/GhidraMCP | P | MCP do Ghidra; Apache-2.0; release 2.0 |
| 4.13 | https://github.com/cyberkaida/reverse-engineering-assistant | P | ReVa; Apache-2.0; v7.3.1 |
| 4.14 | https://github.com/mrexodia/ida-pro-mcp | P | MCP do IDA Pro; MIT |
| 4.15 | https://github.com/decompme/decomp.me | P | site colaborativo; MIT |
| 4.16 | https://github.com/albertan017/LLM4Decompile | P | decompilação com LLM; MIT |
| 4.17 | https://github.com/vladtrc/iw4L (README linhas 26, 42, 74) | P | escrito por LLM; senha `t.me/contextrot`; sem assets |
| 4.18 | https://aisignal.day/en/ai-game-decompile-howto-2026/ | T (sem data) | práticas recomendadas; projetos citados |

## Ferramentas de conteúdo

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 5.1 | https://github.com/sonicretro/SonLVL/blob/master/INI%20Files/Sonic%203K%20Git%20INIs/SonLVL.ini | P | dados editáveis por fase no S3K (linhas 1-7 e seções por fase) |
| 5.2 | https://github.com/sonicretro/SonLVL | P | árvore (S3SSEdit, SonAni etc.); sem licença; Snapshot-2026.14 |
| 5.3 | https://github.com/Clownacy/ClownMapEd | P | editor de sprites; versão web; AGPL-3.0; v1.3.0.4 |
| 5.4 | https://github.com/RSDKModding/RetroED , https://github.com/RSDKModding/S3KOEditorLink | P | editor RSDK; ligação com o S3&K do Origins |
| 5.5 | https://gamebanana.com/mods/616423 | T [via busca] | mod "All 5 Characters (DECOMP ONLY)" do Mania |

## Categoria 5: precedentes legais

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 6.1 | https://github.com/github/dmca/blob/master/2019/10/2019-10-21-sega.md | P [fonte antiga: 2019-10] | Sega Sammy: remoção de código-fonte vazado |
| 6.2 | https://github.com/github/dmca/blob/master/2020/08/2020-08-13-SonicUnleashed.md | P [fonte antiga: 2020-08] | Gameloft: código do Sonic Unleashed mobile |
| 6.3 | https://github.com/github/dmca/blob/master/2021/02/2021-02-19-take-two.md | P [fonte antiga: 2021-02] | Take-Two: re3 e forks |
| 6.4 | https://github.com/github/dmca/blob/master/2022/06/2022-06-21-esa.md | P [fonte antiga: 2022-06] | ESA (Sega of America membro) contra site com ROMs completas, incluindo Sonic Advance |
| 6.5 | https://github.com/github/dmca/tree/master/2022 (2022-02-16, 2022-02-25, 2022-03-04 emulatorjs e contra-notificações de 2022-03-15 e 2022-04-19) | P [fonte antiga: 2022-04] | disputas de cópia de código do EmulatorJS entre desenvolvedores (não envolvem a Sega) |
| 6.6 | https://en.wikipedia.org/wiki/Streets_of_Rage_Remake | T [fonte antiga: 2011-04] | pedido da Sega e remoção dos downloads, com citações a Kotaku AU, Game Developer e Wired UK |
| 6.7 | https://en.wikipedia.org/wiki/Christian_Whitehead | T [via busca] [fonte antiga: 2009] | vídeo do Sonic CD removido; C&D negado |
| 6.8 | https://www.techdirt.com/2016/09/14/sega-takes-potshots-dmca-happy-nintendo-while-being-cool-about-fan-games/ | T [fonte antiga: 2016-09] | Sega incentiva fan game no GameGrumps |
| 6.9 | https://www.destructoid.com/sega-reminds-fans-that-sonic-fan-games-are-ok-but-exceptions-may-occur/ | T [fonte antiga: 2021-05] | declaração informal da Sega sobre fan games sem lucro (2021-05-11) |
| 6.10 | https://torrentfreak.com/take-two-dismisses-claims-against-lead-defendants-in-gta-mods-lawsuit-230405/ | T [via busca] [fonte antiga: 2023-04] | fim do processo do re3 |
| 6.11 | https://videogameschronicle.com/news/sega-is-delisting-the-sonic-games-included-in-the-sonic-origins-collection | T [via busca] [fonte antiga: 2022-04] | retirada dos Sonic clássicos das lojas em 2022-05-20 |
| 6.12 | https://kotaku.com/activision-and-bethesda-crackdown-on-genai-mw2-and-fallout-projects-2000739580 | T | Fallout: New York e MW2 com IA (2026-10-03) |
| 6.13 | https://www.thegamer.com/ai-vibecoded-decompilations-takedown-fallout-mw2-dmca/ | T | mesma onda de takedowns; "The difference seems to come with scale" (2026-10-03) |
| 6.14 | https://kotaku.com/zelda-and-banjo-recompiled-devs-go-to-war-with-ai-vibe-coded-slopcomps-2000739936 | T | críticas da comunidade a ports feitos com IA (2026-10-05) |
| 6.15 | https://www.videogameschronicle.com/news/banjo-kazooie-pc-port-decomp-developer-says-ai-generated-pc-ports-are-a-race-to-the-bottom-and-disrespectful/ | T [via busca] (403 na leitura direta) | "race to the bottom" (opinião) |

## Emuladores (nota de ferramenta de teste)

| # | Fonte | Tipo | Sustenta |
|---|-------|------|----------|
| 7.1 | https://github.com/ekeeke/Genesis-Plus-GX (LICENSE.txt) e https://github.com/libretro/Genesis-Plus-GX | P | licença não comercial; commits 2026-10 |
| 7.2 | https://github.com/Clownacy/clownmdemu-frontend (README linha 9) e https://github.com/Clownacy/clownmdemu-core | P | versão web; AGPL-3.0 |
| 7.3 | https://github.com/jsgroth/jgenesis (README) | P | web WASM oficialmente suportado; GPL-3.0 |
| 7.4 | https://github.com/EmulatorJS/EmulatorJS e https://emulatorjs.org/docs/systems/sega-mega-drive | P | GPL-3.0; cores de Mega Drive; PicoDrive quebrado |
| 7.5 | https://github.com/notaz/picodrive (COPYING), https://github.com/arianrhodsandlot/nostalgist , https://github.com/BinBashBanana/webretro | P | licenças e datas (webretro [fonte antiga: 2022-07]) |

## Buscas negativas (o que procurei e não achei)

| Busca | Onde | Resultado |
|-------|------|-----------|
| "sega", "sonic", "Sonic Mania", "SEGA CORPORATION", "decompilation sega", "genesis rom", "mega drive" | `gh api search/code` com `repo:github/dmca` | nenhum pedido contra disassembly, decomp, A.I.R. ou recompilação de Sonic |
| "dos.zone", "reVC", "revcdos" | `repo:github/dmca` | nenhum pedido da Take-Two sobre o port web |
| "Sega DMCA takedown Sonic fan game GitHub"; "Sega cease and desist Sonic fan game" | WebSearch | só Streets of Rage Remake (2011) e casos sem fonte primária (Sonic.EXE no Roblox, terceiros) |
| "Sonic 3 JavaScript HTML5 remake browser engine github"; `gh search repos` por "sonic 3 remake", "sonic engine typescript", "sonic wasm" | WebSearch e GitHub | nenhuma reimplementação do Sonic 3 em JS/TS/Rust; só fan games HTML5 sem código-fonte no itch.io |
| "Sonic the Hedgehog Mega Drive decompilation to C github 68000" | WebSearch | nenhuma decomp matching de Sonic de Mega Drive |
| "SEGA 二次創作 ガイドライン ファンゲーム ソニック" | WebSearch | nenhuma diretriz oficial da Sega para fan games de Sonic (só de outros títulos e empresas) |
| "Sonic Unleashed Recompiled Sega response legal takedown" | WebSearch | nenhuma ação da Sega |
