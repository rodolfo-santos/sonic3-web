# Dossiê: Eukaryot/sonic3air (Sonic 3 A.I.R. e Oxygen Engine)

Autor: Analista de Repositorios Open Source. Data: 2026-10-12.
Commit analisado: [`de0fd6a`](https://github.com/Eukaryot/sonic3air/commit/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1)
(branch `main`, 2026-09-20). Método: leitura pela API do GitHub (`gh api .../git/trees`,
`.../contents`, `.../releases`, `.../contributors`) e busca de código do GitHub. **Sem clone**:
a árvore contém música e dados de fase da Sega (seção 5), então clonar já seria "baixar"
conteúdo proibido pela regra 1 do `docs/BRIEF.md`. Não abri imagens, áudio nem binários;
dos scripts do jogo (derivados do código da Sega) li só nomes e contagens, e li apenas
scripts de exemplo de mods escritos pelo autor.

Convenção (ADR-0002): links com acesso em 2026-10-12; `[dedução]` marca inferência minha;
`[terceiros]` marca fonte que não é o próprio projeto. Permalinks fixados no commit
`de0fd6a` usam o prefixo `S3AIR/` abaixo, que significa
`https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/`.

**Veredito: INSPIRAÇÃO (a referência principal), não FORK.** É a única recriação completa e
jogável do Sonic 3 & Knuckles com código aberto, já roda no navegador e tem sistema de mods
maduro, então é o que mais se aproxima dos dois objetivos (O1 e O2). Mas o repositório traz
música da Sega, dados de fase e arte derivada, além de 420 arquivos de script presos a
endereços da ROM: um fork no GitHub do Rodolfo violaria a REG-01 (regra 1 do BRIEF), e o
som usa código de emulação de chip do Genesis Plus GX, o que conflita com a REG-06 (critério 1)
e traz uma cláusula não comercial incompatível com a GPL. Estudar a arquitetura, o porte web e
o sistema de mods, sem copiar código derivado.

---

## 1. Ficha

| Campo | Valor | Evidência |
|-------|-------|-----------|
| Repositório | https://github.com/Eukaryot/sonic3air | [repo](https://github.com/Eukaryot/sonic3air) |
| O que é | "fan-made remaster of Sonic 3 & Knuckles" sobre a Oxygen Engine, do próprio autor | [S3AIR/README.md#L3](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L3) |
| Caminho do BRIEF | B (port de engine existente) | `docs/BRIEF.md:34-40` [dedução] |
| Licença | GPL-3.0 (arquivo `LICENSE`), com aviso no README: "Any commercial use of this project without SEGA's explicit consent is strictly prohibited" | [LICENSE](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/LICENSE), [S3AIR/README.md#L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L17) |
| Licenças embutidas | Código de chip de som "based on the Genesis Plus GX source code" (licença própria do GPGX, não comercial) | [S3AIR/README.md#L54](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L54), [ym2612.cpp#L8-L9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/ym2612.cpp#L8-L9), [GPGX LICENSE.txt](https://github.com/ekeeke/Genesis-Plus-GX/blob/master/LICENSE.txt) |
| Stack | C++ (librmx, Oxygen Engine), linguagem de script própria (lemonscript, `.lemon`), SDL2, OpenGL, Ogg/Vorbis, zlib, curl, Dear ImGui | [S3AIR/README.md#L22-L27](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L22-L27), [#L44-L57](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L44-L57) |
| Tamanho | 9.817 arquivos; 211 MB (`size` da API); 485 arquivos em `Oxygen/sonic3air/scripts` | `gh api repos/Eukaryot/sonic3air` e árvore `de0fd6a` (acesso 2026-10-12) |
| Plataformas | Windows, Mac, Linux, Android, Web (Emscripten), Switch (sem manutenção) | [S3AIR/README.md#L32-L38](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L32-L38) |
| Roda no navegador hoje? | Sim: build oficial em `Oxygen/sonic3air/build/_emscripten`; o site oficial aponta para um beta "iOS / Web" do Sappharad | [how-to-build.txt](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/how-to-build.txt), [sonic3air.org](https://sonic3air.org/), [projects.sappharad.com/s3air_ios](https://projects.sappharad.com/s3air_ios/) [terceiros] |
| ROM exigida | Só a ROM combinada Sonic 3 & Knuckles de 4 MB (`Sonic_Knuckles_wSonic3.bin`, checksum fixo), a da versão Steam; o site diz que essa versão "is not available for purchase any more" | [oxygenproject.json#L8-L9](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L8-L9), [#L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L17), [sonic3air.org](https://sonic3air.org/) (FAQ) |
| Conteúdo da Sega na árvore | Sim (detalhe na seção 5): música em SMPS e Ogg, trilha remasterizada, layouts de fase, arte derivada, scripts derivados da disassembly | árvore `de0fd6a` |
| Atividade | Último commit 2026-09-20; 100 ou mais commits desde 2026-01-01; release estável v26.03.28.0 (2026-03-28) e releases de teste v26.07.12.1 e v26.08.15.0 | `gh api .../commits`, `.../releases` (acesso 2026-10-12) |
| Mantenedores | Um autor principal (Eukaryot, 1.604 commits); 20 contribuidores no total; issues desativadas no GitHub; 166 forks | `gh api .../contributors`, `gh api repos/Eukaryot/sonic3air` (acesso 2026-10-12) |
| Política de contribuição | Não aceita PR: pede que cada um faça fork; o autor quer manter a posse do código da engine para talvez relicenciar fora da GPL no futuro, "maybe even commercial ones" | [S3AIR/README.md#L103-L105](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L103-L105) |
| Política sobre IA | Nenhuma encontrada (sem CONTRIBUTING, sem CLAUDE.md na árvore) | árvore `de0fd6a` |
| Testes | Só testes unitários da linguagem (`Oxygen/lemonscript/script/testcode`, `lemonscript_test`) e de biblioteca (`librmx/rmx_test`); nenhum teste de jogo ou de paridade visto | árvore `de0fd6a` |

## 2. Arquitetura

A fonte diz:

- O repositório tem cinco camadas: dependências externas em `framework/`, bibliotecas
  `librmx` (base e mídia sobre SDL2 e OpenGL), a linguagem `lemonscript` (compilador e
  runtime), a **Oxygen Engine** e o código, scripts e dados específicos do S3AIR em
  `Oxygen/sonic3air` ([S3AIR/README.md#L22-L27](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L22-L27)).
- A Oxygen Engine inclui "a simulation environment built around lemonscript that - as far as
  needed for the purposes of S3AIR - emulates aspects of Sega Genesis hardware", e pode ser
  compilada como aplicação própria (OxygenApp) sem o código C++ do S3AIR
  ([S3AIR/README.md#L26](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L26)).
- O modelo de memória é o do Mega Drive: buffer de ROM de até 4 MB, RAM de 64 KB, VRAM de
  64 KB e VSRAM, mais 1 MB de memória compartilhada "not used by original code"
  ([EmulatorInterface.h#L23-L28](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/EmulatorInterface.h#L23-L28)).
  Os scripts leem e escrevem nesses endereços pela interface de memória
  ([EmulatorInterface.h#L79-L130](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/EmulatorInterface.h#L79-L130)).
- Som: emulação dos chips YM2612 e SN76489 (`ym2612.cpp`, `sn76489.cpp`, derivados do
  Genesis Plus GX e do MAME) e um driver de som em C++ "heavily based on the S&K sound driver
  disassembly" ([SoundDriver.cpp#L14-L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp#L14-L17)).
- Vídeo: renderizadores OpenGL e software próprios, com shaders de planos e de sprites no
  estilo do VDP (`render_plane.shader`, `render_sprite_vdp.shader`,
  `RenderVdpSpriteShader.cpp`) (árvore `Oxygen/oxygenengine/data/shader` e
  `Oxygen/oxygenengine/source/oxygen/rendering`).
- **Lógica do jogo**: toda em lemonscript, em `Oxygen/sonic3air/scripts`, organizada por
  tipo e por zona: `maingame/character` (8 arquivos, física e controle dos personagens),
  `objects/01_aiz` a `objects/14_ddz` (um arquivo por objeto), `enemies/` (um por inimigo),
  `bosses/` (um por chefe), `level/01_aiz` a `level/14_ddz` (eventos de cada fase),
  `general/` (câmera, interrupções, descompressão Kosinski e Nemesis, carga de padrões)
  (árvore `de0fd6a`). A busca de código do GitHub acha a marca `address-hook` em
  [420 arquivos](https://github.com/search?q=%22address-hook%22+repo%3AEukaryot%2Fsonic3air&type=code)
  do repositório, 210 deles em `scripts/objects`: cada função do script se prende a um
  endereço da rotina original na ROM.
- Dados: o conteúdo original (arte, layouts, objetos, paletas) vem da ROM do usuário em tempo
  de execução; o repositório acrescenta layouts alterados em `data/rawdata`, sprites
  extras em `data/sprites` e áudio em `data/audio` (seção 5). O arquivo de layouts tem
  comentários de teste apontando para caminhos da skdisasm
  ([levellayouts.json#L2-L5](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/data/rawdata/levellayouts.json#L2-L5)).
- Gravação de entradas por quadro, com quadros-chave de estado, em `GameRecorder`
  ([GameRecorder.h#L16-L55](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/GameRecorder.h#L16-L55)).

Eu deduzo:

- É uma **reimplementação de alto nível do código 68000 em script**, rodando sobre uma
  camada que imita a memória, o vídeo e o som do Mega Drive. Não há CPU 68000 emulada, mas o
  estado do jogo fica nos mesmos endereços de RAM do original [dedução]. Isso é ótimo para
  comparar com um emulador (JOG-09) e ruim para legibilidade: o código trata o jogo como
  "objeto no slot X da RAM com rotina no endereço Y", não como entidades com dados nomeados.
- O quanto é orientado a dados: pouco. Fases, objetos e personagens seguem os formatos
  binários originais lidos da ROM; os dados próprios do S3AIR são JSON de metadados (sprites,
  áudio, mods) [dedução a partir dos arquivos citados].

## 3. Como adicionar uma fase, um personagem e uma mecânica

Tudo entra como **mod** em `<pasta de dados>/mods/<mod>/`, com um `mod.json`; a ordem e a
prioridade ficam em `mods/active-mods.json`
([ModManager.cpp#L27-L45](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/engine/modding/ModManager.cpp#L27-L45),
[Mod.h#L69-L74](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/engine/modding/Mod.h#L69-L74)).
O jogo recarrega um mod quando a data do `mod.json` muda
([ModManager.cpp#L307-L308](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/engine/modding/ModManager.cpp#L307-L308)).
Há mods de exemplo para fase, script, sprite, paleta, áudio, fonte e dados brutos em
`_master_image_template/doc/sample-mods`, e um `Modding.pdf` na mesma pasta (árvore `de0fd6a`).

- **Fase:** o exemplo oficial troca o layout, os objetos e os anéis de um ato existente
  (Ice Cap ato 2) apontando arquivos binários no formato original
  ([sample-level-mod/mod.json#L7](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/sample-mods/sample-level-mod/mod.json#L7),
  [leveldata.json#L2-L4](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/sample-mods/sample-level-mod/rawdata/leveldata.json#L2-L4)).
  Uma zona totalmente nova (arte, blocos, colisão, eventos e música próprios) não tem exemplo;
  exigiria scripts e injeção de dados no formato da ROM [dedução]. Os arquivos de layout se
  editam com o SonLVL sobre a disassembly (ver `docs/benchmark/BENCHMARK.md`, item SonLVL).
- **Personagem:** não há exemplo oficial. A comunidade publica um framework de personagens
  extras como mod, por exemplo "Extra Character Framework + JUWL Characters"
  ([GameBanana 650382](https://gamebanana.com/mods/650382)) [terceiros]. Pelo mecanismo da
  linguagem, isso se faz sobrescrevendo funções do personagem e somando sprites e paletas
  [dedução].
- **Mecânica:** um script de mod declara uma função com o mesmo nome de uma função original e
  chama a original com `base.`; o exemplo oficial muda o voo do Tails assim e expõe opções no
  menu ligadas a variáveis globais
  ([sample-script-mod/scripts/main.lemon#L10-L33](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/sample-mods/sample-script-mod/scripts/main.lemon#L10-L33),
  [sample-script-mod/mod.json#L12-L41](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/sample-mods/sample-script-mod/mod.json#L12-L41)).
  Dados também podem ser injetados na ROM carregada por endereço (`RomInject`)
  ([rominjections.json#L5-L15](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/sample-mods/sample-rawdata-mod/rawdata/rominjections.json#L5-L15)).

Leitura para o O2: o sistema de mods é real e usado pela comunidade, mas cada extensão exige
conhecer endereços de RAM e da ROM e nomes de funções que espelham rotinas originais. Isso
atende a "não editar o núcleo" e falha em "fase e personagem como dados com esquema aberto"
(EXT-03, EXT-04, EXT-08) [dedução].

## 4. Esforço para levar ao Chrome

Já existe. O build web usa Emscripten via Docker e empacota scripts e dados com o
`file_packager` do Emscripten
([how-to-build.txt#L2-L27](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/how-to-build.txt#L2-L27)).
A página do jogo pede a ROM ao usuário com `FileReader`, confere o código de produto
"MK-1563" no cabeçalho, grava a ROM no sistema de arquivos virtual e persiste em IndexedDB
(IDBFS)
([sonic3air_web.html#L225-L235](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/dist/sonic3air_web.html#L225-L235),
[#L301-L321](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/dist/sonic3air_web.html#L301-L321),
[#L450-L452](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/dist/sonic3air_web.html#L450-L452),
[#L532-L537](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/dist/sonic3air_web.html#L532-L537)).
A trilha remasterizada pode vir de um servidor (`fetch('audioremaster.bin')`,
[#L269](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten/dist/sonic3air_web.html#L269)).
A release estável v26.03.28.0 publica um `sonic3air_web_data.zip` (só o nome, não baixei)
(`gh api .../releases`, acesso 2026-10-12).

Para nós: esse é o padrão a seguir no JOG-01, JOG-02 e JOG-03. Não medi desempenho (ADR-0003
proíbe rodar código baixado); nenhum número de quadros por segundo no Chrome foi encontrado.

## 5. Riscos de licença e de propriedade intelectual

Conteúdo da Sega ou derivado encontrado na árvore `de0fd6a` (só nomes e tamanhos, nada aberto):

| Item | Caminho | Por que é risco |
|------|---------|-----------------|
| Música de protótipo em formato do driver da Sega | 10 arquivos `proto*.smps` em [`data/audio/original`](https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/data/audio/original) | Dados musicais da Sega ("músicas", regra 1) [dedução pelo nome e extensão] |
| Áudio gravado de jogos da Sega | `sfxFF_sega.ogg`, `sonic1_boss.ogg`, `sonic2_boss.ogg`, `supertheme_sonic2.ogg` na mesma pasta | Idem |
| Trilha remasterizada | 107 arquivos `.ogg` (cerca de 128 MB) em [`data/audio/remastered`](https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/data/audio/remastered), por SpinnRG ([README#L75-L76](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L75-L76)) | Arranjos de composições da Sega (obra derivada) [dedução] |
| Layouts de fase | 12 arquivos `layout_*.bin` em [`data/rawdata`](https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/data/rawdata) e cópias em `doc/modding/rawdata` | "mapas de fase" da regra 1, alterados a partir dos originais [dedução] |
| Arte derivada | 51 `zone_preview/*.bmp`, `titlescreen/*.bmp`, `levels/dez1_background.bmp`, `objects/monitors.bmp`, `rings.bmp`, `characters/*.bmp` em [`data/sprites`](https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/data/sprites) | "sprites" da regra 1 (prévias de fase e extensões de tela larga) [dedução pelos nomes, imagens não abertas] |
| Lógica derivada do código da Sega | 420 arquivos com `address-hook` (busca acima); driver de som baseado na disassembly ([SoundDriver.cpp#L14-L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp#L14-L17)) | "código derivado da Sega": impede fork público pela regra 1 (instrução do papel) |

Licença:

- GPL-3.0 para o código do autor. O README proíbe uso comercial sem consentimento da Sega
  ([#L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L17)),
  o que bate com a nossa REG-02 (não comercial).
- O código de chip de som deriva do Genesis Plus GX, cuja licença diz "Redistributions may not
  be sold, nor may they be used in a commercial product or activity"
  ([GPGX LICENSE.txt](https://github.com/ekeeke/Genesis-Plus-GX/blob/master/LICENSE.txt)).
  A GPL-3.0 proíbe restrições adicionais (seção 7 do [texto da GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html)),
  então a combinação tem um conflito de licença que não cabe a nós resolver [dedução, a validar
  pelo Revisor de Propriedade Intelectual].
- REG-06 (não é emulador): não há CPU emulada, mas o build inclui emulação de chips de som
  vinda de um emulador e uma camada que imita a memória e o vídeo do Mega Drive
  ([S3AIR/README.md#L26](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L26)).
  O critério 1 da REG-06 ("não contém core de emulador nem emulação genérica do hardware")
  falha pelo som; o vídeo é discutível [dedução].
- Disponibilidade da ROM: o S3AIR só aceita a ROM combinada de 4 MB da versão Steam, que o
  próprio site diz não estar mais à venda ([sonic3air.org](https://sonic3air.org/), FAQ).
  Isso conflita com a recomendação D-P1 (a) "Sonic 3 sozinho" do `docs/PRODUCT.md` (seção 9).

## 6. Avaliação contra a régua do `docs/PRODUCT.md`

Nota 2 = atende com o que existe; 1 = atende com trabalho grande ou risco alto; 0 = não atende
ou só contrariando uma regra. Avaliação do **fork do repositório como está**.

| Requisito | Nota | Justificativa |
|-----------|------|---------------|
| JOG-01 carregar ROM local | 2 | `FileReader` + IDBFS, sem envio (seção 4) |
| JOG-02 validar versão | 1 | Valida cabeçalho e checksum, mas só da ROM combinada S3&K da Steam; não aceita Sonic 3 sozinho (seção 5) |
| JOG-04 e JOG-05 desempenho e áudio | 1 | Build web existe; sem medição pública encontrada |
| JOG-07 save | 2 | Saves em IDBFS no build web (seção 4) |
| JOG-09 paridade com o original | 1 | É um remaster com mudanças de propósito (tela larga, correções); a favor: estado nos mesmos endereços de RAM e gravador de entradas, o que facilita comparar com emulador [dedução] |
| EXT-01 núcleo separado do conteúdo | 1 | Engine separada do jogo (README#L26), mas toda a lógica do jogo é um bloco de scripts presos a endereços |
| EXT-03 fase nova como dados | 1 | Troca layout de ato existente; zona nova exige scripts e formatos binários originais |
| EXT-04 personagem novo isolado | 1 | Só por framework da comunidade [terceiros] |
| EXT-05 mecânica nova registrada | 1 | Possível por script com `base.`, sem registro de objetos documentado como API estável |
| EXT-08 formatos abertos e validados | 0 | Dados de fase no formato binário da ROM; JSON só para metadados |
| REG-01 nada da Sega no repo | 0 | Áudio, layouts, arte e código derivado da Sega na árvore (seção 5) |
| REG-02 licença compatível | 1 | GPL-3.0 com código GPGX de licença não comercial embutido |
| REG-06 não é emulador | 1 | Emulação de chip de som vinda de emulador; precisa ser reescrita |

Corte da régua (seção 7.5 do PRODUCT): nota 0 em REG-01 e em EXT-08 impede recomendar o fork
**sozinho** como produto.

## 7. Estratégia: o que estudar e como (sem copiar código)

1. **Porte web e ROM do usuário** (seção 4): `FileReader`, checagem de cabeçalho, sistema de
   arquivos virtual e IDBFS. Padrão direto para JOG-01 a JOG-03. Código da página é do
   Sappharad sob GPL-3.0; estudar o fluxo e reescrever.
2. **Organização por arquivo**: um arquivo por objeto, inimigo, chefe e evento de fase,
   agrupados por zona. Bom modelo de pastas para o nosso conteúdo (EXT-01, EXT-02).
3. **Sistema de mods**: `mod.json`, prioridade, sobrescrita de função com chamada à original,
   opções de mod ligadas a variáveis, recarga quando o arquivo muda (seção 3). Inspiração para
   EXT-05, EXT-10 e EXT-14.
4. **Gravador de entradas com quadros-chave** (`GameRecorder`) e o modo de desenvolvimento
   (`oxygen/menu/devmode`, 44 arquivos): inspiração para o harness do JOG-09 e para EXT-10.
5. **Uso como oráculo de comportamento, não como código**: quem ler os scripts do jogo lê
   material derivado do código da Sega, no mesmo ponto cinzento da disassembly (ADR-0010).
   Recomendo tratar a leitura dos scripts com a mesma decisão da ADR-0010 e separar quem lê de
   quem escreve o nosso código (sala limpa) [dedução].

Opção que a Gerente de Engenharia pode avaliar, sem recomendação forte: **fork parcial só da
Oxygen Engine, da lemonscript e da librmx** (código do autor, GPL-3.0), sem a pasta
`Oxygen/sonic3air` e sem `simulation/sound` (GPGX e driver derivado). Prós: porte web, mods e
ferramentas prontos. Contras: a engine é desenhada em torno da memória do Mega Drive, o que
puxa o nosso código para o estilo "endereço de RAM" e contra o EXT-03 e o EXT-08; o repositório
inteiro passaria a ser GPL-3.0; o autor não aceita PRs e avisa que pode relicenciar a engine
([README#L103-L105](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L103-L105));
e sincronizar com o original exigiria filtrar caminhos a cada atualização (ex.: reescrever o
histórico só com as pastas permitidas) [dedução].

## 8. Evidências

Todas com acesso em 2026-10-12.

- Repositório e metadados: https://github.com/Eukaryot/sonic3air (`gh api repos/Eukaryot/sonic3air`, `.../commits`, `.../releases`, `.../contributors`).
- Árvore completa no commit `de0fd6a`: `gh api repos/Eukaryot/sonic3air/git/trees/main?recursive=1` (9.817 arquivos, não truncada).
- README: https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md
- Build web: https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/build/_emscripten
- Sistema de mods: https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/engine/modding e https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/sample-mods
- Busca de código `address-hook`: https://github.com/search?q=%22address-hook%22+repo%3AEukaryot%2Fsonic3air&type=code (420 arquivos pela API de busca).
- Licença do Genesis Plus GX: https://github.com/ekeeke/Genesis-Plus-GX/blob/master/LICENSE.txt
- Site oficial (plataformas, ROM exigida, Steam fora de venda): https://sonic3air.org/
- Port iOS e Web: https://projects.sappharad.com/s3air_ios/ [terceiros]
- Mod de personagens: https://gamebanana.com/mods/650382 [terceiros]
- Ficha do Pesquisador de Benchmark: `docs/benchmark/BENCHMARK.md` (item Sonic 3 A.I.R.).

## 9. Pendências e perguntas

1. **Para o Rodolfo (via Gerente de Engenharia):** a regra 1 vale também para um fork que só
   **referencia** o repositório original sem copiá-lo (ex.: o produto baixaria o S3AIR do
   GitHub dele em tempo de build)? Hoje entendo que não: seria "baixar" (ADR-0003 e regra 1).
2. **Para a Gerente de Projeto:** o S3AIR só aceita a ROM combinada Sonic 3 & Knuckles (Steam),
   fora de venda. Isso afeta D-P1 e D-P2: qual ROM o Rodolfo tem?
3. **Para o Revisor de Propriedade Intelectual (quando existir):** confirmar o conflito GPL-3.0
   e licença do Genesis Plus GX e se a leitura dos scripts do S3AIR entra na ADR-0010.
4. Não medi desempenho no Chrome (ADR-0003). Se o Rodolfo aprovar, abrir o beta web do
   Sappharad com a própria ROM daria uma linha de base de desempenho e de fidelidade.
