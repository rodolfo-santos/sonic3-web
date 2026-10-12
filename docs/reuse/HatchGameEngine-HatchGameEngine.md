# Dossiê: HatchGameEngine/HatchGameEngine

Autor: Analista de Repositorios Open Source. Data: 2026-10-12. Commit analisado:
[`a1c86bf`](https://github.com/HatchGameEngine/HatchGameEngine/commit/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1)
(2026-10-05, último commit do branch `master` na data de acesso). Método: leitura só pela API do
GitHub (`gh api repos/...`, árvore recursiva, `contents` em modo raw, commits, releases, busca de
código, de issues e de commits), sem clonar e sem rodar nada. Convenção ADR-0002: fato com link e
data de acesso; inferência marcada [dedução]; fonte de terceiros marcada [terceiros].

**Veredito: INSPIRAÇÃO.** O Hatch é um motor 2D genérico, de domínio público (Unlicense), que separa
bem o motor do conteúdo do jogo (fases em Tiled, objetos e personagens como classes de script), o
que é um bom modelo para o O2 (repositório extensível). Não serve como FORK hoje: não tem build para
navegador (O1 exigiria um port de WebAssembly que ninguém começou), a física e a colisão foram
desenhadas no estilo Sonic Mania e não no do Sonic 3, e há indícios (mesmos nomes de funções e
variáveis de colisão) de que a colisão e o namespace `RSDK` foram escritos a partir da decompilação
do RSDKv5, cuja licença é não comercial e exige ser mantida nas cópias; a similaridade medida não
comprova cópia literal (seção 5), mas a dúvida põe em risco a própria Unlicense nesse trecho e cria
risco para REG-01 e REG-02.
REG-06 não é problema: não há emulação de hardware.

---

## 1. Ficha

| Campo | Valor | Evidência |
|-------|-------|-----------|
| O que é | Motor multiplataforma "primarily focused on powering two-dimensional video games, such as those found on the Sega Mega Drive", com suporte nativo a tilesets, parallax e paletas | [introduction.md#L3](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/introduction.md#L3) (acesso 2026-10-12) |
| Licença | Unlicense (dedicação ao domínio público) | [LICENSE.txt#L1-L24](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/LICENSE.txt#L1-L24); API `license.spdx_id = Unlicense` (acesso 2026-10-12) |
| Linguagem | C++ no motor; jogos escritos na linguagem própria **HSL** (Hatch Scripting Language), orientada a objetos, compilada para bytecode | [introduction.md#L5](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/introduction.md#L5); [hello_world.md#L76](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/hello_world.md#L76) (acesso 2026-10-12) |
| Renderizadores | OpenGL, Direct3D, SDL2 e software | pastas `source/Engine/Rendering/{GL,D3D,SDL2,Software}` na [árvore](https://github.com/HatchGameEngine/HatchGameEngine/tree/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Rendering) (acesso 2026-10-12) |
| Plataformas | Windows, macOS, Linux, Switch, PlayStation, Xbox, Android, iOS declaradas no código; **nenhuma Web/Emscripten** | [Application.cpp#L52-L68](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Application.cpp#L52-L68); [README.md#L9-L20](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/README.md#L9-L20) (acesso 2026-10-12) |
| Mantenedores | Organização HatchGameEngine (criada 2024-10-01). Maiores contribuidores: Lactozilla (1345 commits), Axanery (299), nicholatian (74), Mefiresu (72), aknetk (39). Histórico importado começa em 2020-11 com commits de "Aurum" (Justin Akan-Etuk, mesmo nome do dono da conta aknetk nos commits de `aknetk/Sonic-3-Mixed`) | API `orgs/HatchGameEngine`, `repos/.../contributors`, `repos/.../commits` (acesso 2026-10-12) |
| Atividade | ~1.900 commits; último em 2026-10-05; 19 issues abertas, 19 forks, 40 estrelas; branches ativos (`libhsl`, `vfs-api`, `task-system-and-tweening` etc.) | API `repos/HatchGameEngine/HatchGameEngine` e `/branches` (acesso 2026-10-12) |
| Releases | Só uma release no GitHub: v1.3 (2025-03-15), sem binários; tags v1.0 a v1.3; o CMake já declara 1.4.0 | API `/releases`, `/tags`; [CMakeLists.txt#L4](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/CMakeLists.txt#L4) (acesso 2026-10-12) |
| CI | GitHub Actions compila Linux e Windows (e Switch em job separado) | [cmake-multi-platform.yml#L19](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/.github/workflows/cmake-multi-platform.yml#L19) (acesso 2026-10-12) |
| Testes automatizados | Nenhuma suíte de testes encontrada na árvore (só build no CI) | [dedução] pela árvore do commit analisado |
| Documentação | Manual Doxygen em `docs/main` (tutorial "Hello World", configuração, linguagem de script); várias páginas do manual estão vazias (ex.: `entities.md`, `scenes.md` com 0 KB); site em hatchgameengine.github.io/docs | árvore de [`docs/main`](https://github.com/HatchGameEngine/HatchGameEngine/tree/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main); API `repos/HatchGameEngine/docs` (`homepage`) (acesso 2026-10-12) |
| Jogos que usam | Sonic Galactic: "is currently using Hatch Game Engine" [terceiros] | [itch.io Sonic Galactic Demo](https://boom-ringgames.itch.io/sonic-galactic-demo) e [Lutris](https://lutris.net/games/sonic-galactic/) (acesso 2026-10-12) |
| Política sobre IA | Nenhuma encontrada: sem CONTRIBUTING, CODE_OF_CONDUCT ou AGENTS/CLAUDE na árvore; busca de issues por "AI-generated", "LLM", "ChatGPT", "Copilot" sem resultado | árvore do commit; API `search/issues` (acesso 2026-10-12) |
| Conteúdo da Sega na árvore | Não encontrado: 1.946 arquivos, só código, bibliotecas e mídia de tutorial (`docs/main/files`, `docs/main/media`) | API `git/trees/a1c86bf...?recursive=1` (acesso 2026-10-12) |
| Binários na árvore | Sim: `VisualC/SDL2.dll`, `.lib` em `meta/win/lib`, `.exe` e `.dll` em `tools/` (HatchPack, Animation Editor, Tile Collision Editor, Dependency Walker). Pela regra 3 do BRIEF, nunca executar | mesma árvore (acesso 2026-10-12) |

### Projetos relacionados (só metadados, README, licença e árvore)

| Repositório | O que é | Licença | Conteúdo da Sega | Veredito sugerido |
|-------------|---------|---------|------------------|-------------------|
| [aknetk/OpenMania](https://github.com/aknetk/OpenMania) (commit `a3119eb`, 2026-01-30) | "WIP open-source framework for making Sonic fangames, heavily based on Sonic Mania", feito em HSL para o Hatch, "compatible with Mania mods" ([README.md#L2-L3](https://github.com/aknetk/OpenMania/blob/a3119ebe615304753755a1d658ec4931e3406211/README.md#L2-L3)); 117 scripts `.hsl`, 117 bytecodes `.ibc`; jogador num único `Scripts/Player/Player.hsl` de 228 KB | Nenhum arquivo de licença (API `license: null`); o README diz "Feel free to use this code in other engines" ([README.md#L22](https://github.com/aknetk/OpenMania/blob/a3119ebe615304753755a1d658ec4931e3406211/README.md#L22)), o que não substitui uma licença | Sem sprites ou músicas do jogo na árvore (só botões de celular e fonte de depuração); o código é declaradamente "heavily based on Sonic Mania" [dedução: derivado da lógica do Sonic Mania, provavelmente via decompilação] | DESCARTAR como fork (sem licença e derivado de código de jogo da Sega); no máximo referência de como um jogo Sonic se organiza sobre o Hatch |
| [aknetk/Sonic-3-Mixed](https://github.com/aknetk/Sonic-3-Mixed) (commit `8e58032`, 2019-09-04) | Código do remake cancelado "Sonic 3'Mixed", na engine anterior do mesmo autor (ImpostorEngine2) ([README.md#L3](https://github.com/aknetk/Sonic-3-Mixed/blob/8e5803281669677878d449a0234515654ed958fd/README.md#L3)) | Nenhuma (API `license: null`) | **Sim.** `source/Resources` tem 1.740 arquivos (328 MB) com `Sprites/AIZ`, `Sprites/HCZ`, `Classic/Music`, `Classic/Stages`; `notes/` tem trecho em assembly ("AIZ Hollow Tree (ASM).txt") e tiles da Angel Island. Também traz `.exe` e `.dll`. **Não clonado** | DESCARTAR (sem licença, contém assets e trechos de código da Sega, parado desde 2019) |

---

## 2. Arquitetura

- **Motor e jogo separados.** O motor é um executável C++; o jogo é uma pasta `Resources/` (dados,
  `GameConfig.xml`) mais `Scripts/` (HSL). O ponto de entrada do jogo é `Scripts/init.hsl`
  ([hello_world.md#L27-L37](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/hello_world.md#L27-L37)).
  `GameConfig.xml` define título, resolução, cena inicial e lista de cenas
  ([gameconfig.md#L25](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/manual/gameconfig.md#L25)).
- **Cenas (fases).** Três leitores de formato: Tiled (`.tmx`, XML aberto), formato próprio do Hatch e
  formato de cena binário do RSDK v5 (Sonic Mania), escolhido pelo número mágico do arquivo
  ([Scene.cpp#L2246-L2255](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Scene.cpp#L2246-L2255);
  pasta [`SceneFormats`](https://github.com/HatchGameEngine/HatchGameEngine/tree/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/ResourceTypes/SceneFormats)).
  Colisão de tiles vem de arquivo próprio (HCOL) ou do `TileConfig` do RSDK
  ([Scene.cpp#L3273-L3279](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Scene.cpp#L3273-L3279)).
  Não há editor de fases próprio: o fluxo é usar o Tiled e as ferramentas `tools/` (editor de
  animação e de colisão de tiles, só Windows)
  ([introduction.md#L9](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/introduction.md#L9)).
- **Entidades e objetos.** Toda entidade é instância de uma classe HSL; o motor carrega as classes
  sozinho ([introduction.md#L35-L45](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/introduction.md#L35-L45)).
  No Tiled, cada objeto de uma camada de objetos vira uma instância da classe de mesmo nome
  ([TiledMapReader.cpp#L851-L866](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/ResourceTypes/SceneFormats/TiledMapReader.cpp#L851-L866)),
  e propriedades customizadas do Tiled (int, float, bool, cor, arquivo, lista) viram campos
  ([TiledMapReader.cpp#L171-L254](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/ResourceTypes/SceneFormats/TiledMapReader.cpp#L171-L254)).
- **Personagens e física.** O motor não tem "personagem": o jogador é uma classe HSL do jogo (no
  OpenMania, `Scripts/Player/Player.hsl`). O motor oferece rotinas de colisão no estilo Sonic
  (sensores, modos chão/parede/teto, "path grip", colisão no ar) expostas ao script como
  `Collision.ProcessEntityMovement`, `CheckTileCollision`, `CheckTileGrip` etc.
  ([StandardLibrary.cpp#L20906-L20909](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Bytecode/StandardLibrary.cpp#L20906-L20909);
  [Scene.cpp#L4720-L4785](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Scene.cpp#L4720-L4785)).
  Essas rotinas usam ponto flutuante, e não o ponto fixo do Mega Drive
  ([Scene.cpp#L4785-L4834](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Scene.cpp#L4785-L4834)).
- **Recursos e arquivos.** Sistema de arquivos virtual com provedores de pasta, pacote e memória
  (`MemoryVFS`)
  ([Filesystem/VFS](https://github.com/HatchGameEngine/HatchGameEngine/tree/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Filesystem/VFS)).
  [dedução] Um provedor em memória é o lugar natural para servir, em tempo de execução, os recursos
  convertidos da ROM do usuário.
- **Paletas.** API de paletas (trocar, rotacionar, misturar cores, paleta por linha)
  ([StandardLibrary.cpp#L22320](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Bytecode/StandardLibrary.cpp#L22320)),
  útil para efeitos do Mega Drive (água, ciclo de cores) [dedução].
- **Ciclo de criação.** Em modo desenvolvedor, F1 recompila os scripts e reinicia o jogo sem fechar
  ([hello_world.md#L119](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction/hello_world.md#L119)),
  o que se parece com o EXT-10 do `docs/PRODUCT.md`.

## 3. Como adicionar uma fase, um personagem e uma mecânica nesse código

Tudo abaixo é no lado do jogo (pasta `Resources/` e `Scripts/`), sem tocar no C++ do motor
[dedução a partir das seções acima].

- **Fase nova:** desenhar o mapa no Tiled (tileset PNG, camadas de tiles, camada de objetos com
  objetos nomeados como as classes HSL), gerar o arquivo de colisão de tiles com a ferramenta de
  colisão (HCOL), e apontar a cena no `GameConfig.xml` ou na lista de cenas. Fases originais do
  Sonic 3 exigiriam um conversor nosso, rodando no navegador, da ROM do usuário para tileset, mapa,
  colisão e posição de objetos no formato do Hatch.
- **Personagem novo:** uma classe HSL própria (ex.: `Scripts/Player/<Nome>.hsl`) com eventos
  `Create` e `Update`, constantes de física no próprio script, sprites no formato de animação do
  Hatch (gerado pelo `makesprite` ou pelo editor de animação) e chamadas a
  `Collision.ProcessEntityMovement`. Não existe hoje um "registro de personagens": a seleção é
  lógica do jogo, e teríamos de criá-la.
- **Mecânica nova:** uma classe HSL (ex.: mola com força configurável) cujas propriedades vêm de
  propriedades customizadas do objeto no Tiled; basta posicioná-la na camada de objetos de qualquer
  fase. É o caso que o Hatch atende melhor.

## 4. Esforço para levar ao Chrome

O Hatch **não roda no navegador hoje**: não há arquivo de plataforma Emscripten em
[`cmake/Platforms`](https://github.com/HatchGameEngine/HatchGameEngine/tree/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/cmake/Platforms),
a busca de código por "emscripten" só acha cabeçalhos do SDL2 vendorizado e o `stb_vorbis.c`, a
busca por "WebAssembly" não acha nada, e nenhuma issue ou PR trata de port para web
(API `search/code` e `search/issues`, acesso 2026-10-12).

O que ajuda e o que falta [dedução, a confirmar numa prova de conceito aprovada pelo Rodolfo]:

| Item | Situação no código | Trabalho |
|------|--------------------|----------|
| Janela, entrada e áudio | SDL2, que tem port oficial para Emscripten | baixo |
| Vídeo | Já existe caminho OpenGL ES 2 (Switch e Android) em [GL/Includes.h#L5-L18](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Rendering/GL/Includes.h#L5-L18), base para WebGL; renderizador por software como alternativa | médio |
| Laço principal | `Application::Run` usa `while (Running)` bloqueante ([Application.cpp#L2076](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Application.cpp#L2076)); já existe `RunFrame` separado ([#L1777](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Application.cpp#L1777)), o que facilita usar `emscripten_set_main_loop` | médio |
| Arquivos e saves | VFS com provedor de memória; faltaria ROM via seletor de arquivo e saves em IndexedDB ou OPFS | médio |
| Dependências opcionais | FFmpeg (vídeo), assimp (3D), curl e WebSocket (rede), Discord SDK: desligar no build web | baixo |
| Desempenho da VM de script | Desconhecido em WebAssembly | risco não medido |

Estimativa grosseira [dedução]: semanas de trabalho de um dev experiente em C++ e Emscripten para o
motor abrir no Chrome, sem contar o jogo. O jogo Sonic 3 em si (física, objetos, chefes, conversor
da ROM) teria de ser escrito do zero em HSL: o Hatch não traz nada do Sonic 3.

## 5. Riscos de licença e de propriedade intelectual

1. **Origem da colisão e do namespace `RSDK` (risco alto).** O commit
   [`914d3ab`](https://github.com/HatchGameEngine/HatchGameEngine/commit/914d3ab02f0e70c485d153b2b88ff2f7a5fa7997)
   (2023-05-22) diz ter adicionado as funções `SetupCollisionConfig`, `ProcessObjectMovement`,
   `SetPathGripSensors`, `ProcessPathGrip`, `ProcessAirCollision_Down/Up`, `FindFloorPosition` etc.
   e as variáveis `CollisionMinimumDistance`, `LowCollisionTolerance`, `FloorAngleTolerance` e outras:
   são os mesmos nomes da decompilação do RSDKv5
   ([Collision.hpp#L49-L74](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Collision.hpp#L49-L74),
   acesso 2026-10-12). Comparando `SetPathGripSensors` nos dois
   ([Hatch Scene.cpp#L4785](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Scene.cpp#L4785)
   e [RSDKv5 Collision.cpp#L2088](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Collision.cpp#L2088)),
   o papel da função e os nomes coincidem, mas a versão do Hatch é mais curta (49 linhas contra 72)
   e usa ponto flutuante. Uma medição de similaridade de tokens feita pelo Analista (normalização de
   identificadores e `difflib` do Python sobre o texto das funções, sem executar código do projeto)
   deu 0,21 em `SetPathGripSensors`, 0,36 em `ProcessPathGrip` e 0,27 em `ProcessAirCollision`
   (1,0 = idêntico): isso **não comprova cópia literal**, mas é compatível com uma reescrita guiada
   pela decompilação. O Hatch também tem um
   namespace de script `RSDK.Math` (aleatório e trigonometria no estilo RSDK)
   ([StandardLibrary.cpp#L10611-L10618](https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Bytecode/StandardLibrary.cpp#L10611-L10618)),
   criado no commit [`4c761a2`](https://github.com/HatchGameEngine/HatchGameEngine/commit/4c761a2a13461ef38d94d6096412656e778f922d).
   [dedução] Essa parte do motor parece derivada da decompilação do RSDKv5, cuja licença diz que o
   código "is a decompilation of RSDK", proíbe uso comercial e exige que "this license must be in all
   modified copies of source code, and all forks must follow this license"
   ([LICENSE.md#L1-L18](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L1-L18),
   acesso 2026-10-12). Se for derivada, a Unlicense não vale para esse trecho, e o trecho é derivado
   de código proprietário (RSDK é da Evening Star, usado em jogos da Sega), o que conflita com
   REG-01 e REG-02. Não encontrei no repositório nota de crédito ou de licença sobre isso.
2. **Leitores de formatos do RSDK.** `RSDKSceneReader`, `TileConfig` do RSDK e `RSDKModel` leem
   formatos de arquivos de jogos da Sega. Ler um formato não é copiar código [dedução], mas esses
   leitores não têm utilidade para o nosso caso e sairiam num fork.
3. **Dependências vendorizadas** (cabeçalhos lidos pela API, acesso 2026-10-12): miniz (domínio
   público/Unlicense), stb (domínio público), nanoprintf (0BSD ou Unlicense), jsmn (MIT), spng
   (BSD-2-Clause e libpng-2.0), Clipper2 (Boost 1.0), poly2tri (BSD de 3 cláusulas), SDL2 (zlib).
   Opcionais com licença a revisar: FFmpeg (LGPL ou GPL conforme o build), assimp, curl e o
   cabeçalho do Discord Game SDK (proprietário). Nada disso impede o uso não comercial, mas o
   inventário (REG-02) teria de cobrir cada uma.
4. **Binários na árvore** (`.exe`, `.dll`, `.lib`): não executar (regra 3 do BRIEF, ADR-0003).
5. **Projetos irmãos com conteúdo da Sega:** `aknetk/Sonic-3-Mixed` tem sprites, músicas e fases do
   Sonic 3 (ver tabela da seção 1). Não usar nada dele.

## 6. Avaliação contra a régua do `docs/PRODUCT.md`

Nota 2 = atende com o que existe ou trabalho previsível; 1 = trabalho grande ou risco alto; 0 = não
atende ou só contrariando regra. Nota do motor como base de fork, não do jogo pronto (não há jogo
Sonic 3 sobre o Hatch).

| Requisito | Nota | Justificativa |
|-----------|------|---------------|
| JOG-09 (paridade quadro a quadro) | 1 | Colisão em ponto flutuante e no estilo Mania; paridade com o Sonic 3 exigiria reescrever colisão e física em ponto fixo, seguindo o original [dedução] |
| EXT-01 (núcleo separado de conteúdo) | 2 | Motor C++ e jogo em `Resources/` + `Scripts/` por desenho (seção 2) |
| EXT-03 (fase nova como dados) | 2 | Tiled `.tmx` com camada de objetos e propriedades; colisão em arquivo; cena no `GameConfig.xml` |
| EXT-04 (personagem como módulo isolado) | 1 | Possível como classe HSL, mas não há registro de personagens nem modelo pronto; teria de ser desenhado por nós |
| EXT-05 (mecânica como objeto registrado) | 2 | Classe HSL posicionada no Tiled, com parâmetros por propriedade customizada |
| EXT-06 (guias) | 1 | Há tutorial e manual da linguagem, mas páginas importantes do manual estão vazias; guias de fase, personagem e mecânica seriam nossos |
| EXT-08 (formatos abertos, versionados, validados) | 1 | Tiled é aberto e documentado; sprites e colisão usam formatos próprios do Hatch, sem esquema versionado nem validador |
| REG-01 (nada da Sega) | 1 | Árvore sem assets da Sega, mas a colisão parece derivada da decompilação do RSDKv5 (risco 1 da seção 5); um fork teria de remover ou reescrever esse trecho |
| REG-02 (licença compatível, não comercial) | 1 | Unlicense é permissiva, mas a dúvida de origem pode impor a licença não comercial do RSDKv5 a parte do código |
| REG-06 (não é emulador) | 2 | Motor genérico, sem emulação de CPU, VDP ou chip de som |

## 7. Estratégia recomendada

**Usar como inspiração, sem copiar código.** O que estudar e como:

1. Separação motor e jogo, com `GameConfig.xml` e ponto de entrada de script: modelo para o EXT-01.
2. Camada de objetos do Tiled virando instâncias de classes, com propriedades customizadas como
   parâmetros: modelo direto para EXT-03 e EXT-05 (e Tiled como formato de fase aberto, D-P6).
3. Sistema de arquivos virtual com provedor em memória: modelo para servir recursos extraídos da
   ROM do usuário em tempo de execução (ADR-0001).
4. Recompilação de scripts com uma tecla: modelo para o EXT-10.
5. API de paletas: referência para efeitos do Mega Drive.

**Não estudar** o código de colisão (`Scene.cpp` a partir da linha 4473) nem o namespace `RSDK`:
pela suspeita de origem na decompilação do RSDKv5, ler esse trecho para reimplementar contaminaria
o nosso código com o mesmo risco.

**Se o Rodolfo ainda quiser avaliar um fork**, condições prévias: (a) confirmação dos mantenedores
sobre a origem da colisão e do namespace `RSDK` (pergunta feita pelo Rodolfo, já que o time não abre
issues); (b) remover os leitores e o namespace `RSDK` e reescrever a colisão em ponto fixo seguindo
o Sonic 3; (c) prova de conceito do port Emscripten. Sincronização com o original: manter o motor
como subárvore (`git subtree`) do `master` do upstream, com os nossos ajustes (plataforma web,
remoções) em commits separados e rebase periódico; o upstream recebe commits toda semana, então a
divergência cresce rápido se o port não for aceito lá [dedução].

## 8. Evidências

- Repositório e metadados: https://github.com/HatchGameEngine/HatchGameEngine (API `repos/HatchGameEngine/HatchGameEngine`, `/commits`, `/releases`, `/tags`, `/contributors`, `/branches`, `/git/trees/a1c86bf...?recursive=1`) (acesso 2026-10-12)
- Licença: https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/LICENSE.txt (acesso 2026-10-12)
- README: https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/README.md (acesso 2026-10-12)
- Introdução e tutorial: https://github.com/HatchGameEngine/HatchGameEngine/tree/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/introduction (acesso 2026-10-12)
- Configuração do jogo: https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/docs/main/manual/gameconfig.md (acesso 2026-10-12)
- Leitor de Tiled: https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/ResourceTypes/SceneFormats/TiledMapReader.cpp (acesso 2026-10-12)
- Cena e colisão: https://github.com/HatchGameEngine/HatchGameEngine/blob/a1c86bffb8d37e0b9b7ad6c03e48c3725fa01ae1/source/Engine/Scene.cpp (acesso 2026-10-12)
- Commits sobre colisão e RSDK: https://github.com/HatchGameEngine/HatchGameEngine/commit/914d3ab02f0e70c485d153b2b88ff2f7a5fa7997 e https://github.com/HatchGameEngine/HatchGameEngine/commit/4c761a2a13461ef38d94d6096412656e778f922d (acesso 2026-10-12)
- Decompilação do RSDKv5 (comparação de nomes e licença): https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md e `RSDKv5/RSDK/Scene/Collision.hpp` e `Collision.cpp` no mesmo commit (acesso 2026-10-12)
- Sonic Galactic usa o Hatch [terceiros]: https://boom-ringgames.itch.io/sonic-galactic-demo e https://lutris.net/games/sonic-galactic/ (acesso 2026-10-12)
- OpenMania: https://github.com/aknetk/OpenMania/blob/a3119ebe615304753755a1d658ec4931e3406211/README.md (acesso 2026-10-12)
- Sonic-3-Mixed: https://github.com/aknetk/Sonic-3-Mixed/tree/8e5803281669677878d449a0234515654ed958fd (árvore lida pela API, não clonado) (acesso 2026-10-12)

## 9. Pendências e perguntas

1. **Origem da colisão e do namespace `RSDK`:** só os mantenedores podem confirmar se foi port da
   decompilação do RSDKv5. Se o Rodolfo considerar fork, ele precisa perguntar (o time não abre
   issues). Até lá, o trecho fica marcado como não confiável para estudo.
2. **Gateway Sonic:** o buscador indica um tópico no fórum Sonic Retro (fevereiro de 2026) em que o
   Axanery descreve um framework Sonic para o Hatch como "rewrite of Sonic Mania" em HSL [terceiros].
   As páginas do fórum responderam 403 ao acesso direto (2026-10-12), então não está verificado.
3. **Site de documentação** (hatchgameengine.github.io/docs) não foi lido; o manual no repositório
   foi a fonte.
4. **Desempenho da VM de script em WebAssembly:** desconhecido; só uma prova de conceito aprovada
   pelo Rodolfo responde.
5. **Biblioteca `HatchGameEngine/hsl`** (Unlicense, "compiler and VM", branch `libhsl` no motor):
   não avaliada; pode permitir usar a linguagem de script separada do motor.
