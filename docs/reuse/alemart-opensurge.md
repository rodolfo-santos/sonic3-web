# Dossiê: alemart/opensurge (e SurgeScript)

Autor: Analista de Repositorios Open Source. Data: 2026-10-12.
Commits analisados: `alemart/opensurge@61975c23e7e877a55dfcab0e10f035907ae4ecb4` (2026-10-09) e
`alemart/surgescript@a0e8719d833000715c98eb34c129c56d6321d735` (2026-10-11).
Método: leitura só pela API do GitHub (metadados, árvore recursiva, arquivos com `Accept: raw`,
releases, commits, busca de issues), wiki do projeto (markdown bruto) e site oficial. Nenhum clone,
nenhum build, nada executado. Convenção ADR-0002: fato com link e data; inferência `[dedução]`;
`[terceiros]`; `[fonte antiga: AAAA-MM]`.

Permalinks usados abaixo: `OS` = `https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4`
e `SS` = `https://github.com/alemart/surgescript/blob/a0e8719d833000715c98eb34c129c56d6321d735`.

**Veredito: INSPIRAÇÃO.** Para o O1 (rodar o Sonic 3 no Chrome) o Open Surge não ajuda como base:
a física usa `double` em pixels por segundo e colisão por máscara de imagem, não o modelo de blocos
16x16 e tabelas de altura do Mega Drive, não há build web oficial e não há leitura de ROM, então
usá-lo como fork seria fazer o caminho C dentro de um motor C GPL-3.0 de um mantenedor que não aceita
contribuições no motor. Para o O2 (repositório extensível) é a melhor referência encontrada: fase,
personagem e objeto são arquivos de texto ou scripts descobertos automaticamente por pasta, sem
registro no núcleo, com editor embutido, carregador de MODs e guias para criadores. Não tem nada da
Sega (REG-01 ok) nem emulação (REG-06 ok); estudar o desenho sem copiar código evita a obrigação
GPL-3.0 (REG-02). A SurgeScript (Apache-2.0) fica registrada como possível dependência, não como base.

---

## 1. Ficha

| Campo | opensurge | surgescript |
|-------|-----------|-------------|
| O que é | Motor 2D "inspired by 16-bit Sonic games" com o jogo de demonstração Surge the Rabbit | Linguagem de script para jogos, embutível em C |
| Licença do código | GPL-3.0 ([README `OS/README.md#L75-L77`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/README.md#L75-L77), [API /license](https://api.github.com/repos/alemart/opensurge/license)) | Apache-2.0 ([API /license](https://api.github.com/repos/alemart/surgescript/license)) |
| Licença dos assets | CC-BY-3.0 (155), CC-BY-4.0 (59), CC0-1.0 (39), MIT (13), CC-BY-SA-3.0 (11), Apache-2.0 (3), Giftware (2), OFL-1.1 (2), CC-BY-SA-4.0 (1): 285 entradas em [`OS/src/misc/copyright_data.csv`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/misc/copyright_data.csv) (contagem feita por mim sobre o arquivo); política em [`OS/CONTRIBUTING.md#L15-L20`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L15-L20) | n/a |
| Stack | C, Allegro 5, PhysicsFS, SurgeScript ([`OS/README.md#L73`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/README.md#L73), [`#L132-L140`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/README.md#L132-L140)) | C, CMake |
| Plataformas | Windows, Linux, Android, macOS (builds da comunidade), ChromeOS via Flatpak ([opensurge2d.org](https://opensurge2d.org)); nenhuma no navegador | Biblioteca e interpretador; CMake tem bloco para WebAssembly do interpretador ([`SS/CMakeLists.txt#L256-L259`](https://github.com/alemart/surgescript/blob/a0e8719d833000715c98eb34c129c56d6321d735/CMakeLists.txt#L256-L259)) |
| Roda no navegador hoje | Não. Sem "emscripten" no `CMakeLists.txt` nem na árvore; busca de issues por emscripten, webassembly e html5 retornou 0 ([busca](https://github.com/alemart/opensurge/issues?q=emscripten)) | Só o interpretador de linha de comando tem opção de build Emscripten (link acima) |
| Atividade | push 2026-10-09; 145 commits desde 2025-10-12 ([API commits?since=2025-10-12](https://api.github.com/repos/alemart/opensurge/commits?since=2025-10-12T00:00:00Z)); release v0.6.1.3 em 2026-01-28 ([releases](https://github.com/alemart/opensurge/releases)) | push 2026-10-11; release v0.6.1 em 2024-08-23 ([releases](https://github.com/alemart/surgescript/releases)) |
| Mantenedores | alemart com 3733 commits; o segundo contribuidor tem 13 ([API contributors](https://api.github.com/repos/alemart/opensurge/contributors)); fator ônibus 1 [dedução] | alemart com 1278 commits; outro com 1 |
| Popularidade | 482 estrelas, 49 forks (API, 2026-10-12) | 64 estrelas, 11 forks |
| Testes e CI | Nenhuma pasta de testes na árvore; único workflow é o de GitHub Pages ([API workflows](https://api.github.com/repos/alemart/opensurge/actions/workflows)) | Exemplo `examples/unit_testing.ss` e guia `docs/tutorials/testing.md` na árvore |
| Contribuições | Motor: "Contributions to the game engine are unlikely to be accepted at this time" ([`OS/CONTRIBUTING.md#L50-L54`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L50-L54)); conteúdo só se o contribuidor for o autor e com aprovação do Alexandre ([`#L11`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L11), [`#L26`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L26)) | n/a |
| Política sobre IA | Não encontrada no CONTRIBUTING; busca de issues por "AI" e "chatgpt" não achou política (só a issue #141, sem relação) | Não encontrada |
| Conteúdo da Sega | Nenhum na árvore atual (ver seção 5) | Nenhum |

## 2. Arquitetura

A divisão é explícita: "game engine and game data" ([`OS/CONTRIBUTING.md#L7`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L7)).
O núcleo em C fica em `src/` (core, entities, physics, scenes, scripting); todo o conteúdo fica em
pastas de dados na raiz: `levels/`, `characters/`, `sprites/`, `images/`, `scripts/`, `themes/`,
`musics/`, `samples/`, `quests/`, `languages/` (árvore no commit analisado).

| Elemento | Formato | Onde é definido | Como o núcleo descobre |
|----------|---------|-----------------|-------------------------|
| Fase | `.lev` em texto: cabeçalho (`name`, `author`, `license`, `version`, `requires`, `theme`, `bgtheme`, `music`, `setup`, `players`) e linhas `brick id x y` e `entity "Nome" x y id` ([`OS/levels/sandbox.lev#L8-L18`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/levels/sandbox.lev#L8-L18); [wiki level-specification](https://github.com/alemart/opensurge/wiki/level-specification)) | `levels/` | Varredura da pasta na seleção de fases ([`OS/src/scenes/stageselect.c#L353`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scenes/stageselect.c#L353)) |
| Cenário e colisão | Brickset `.brk`: imagem, script do tijolo, tipo (`SOLID`, `PASSABLE`, `CLOUD`), comportamento e **máscara de colisão em imagem** (preto sólido, magenta ou transparente vazio) ([wiki bricksets](https://github.com/alemart/opensurge/wiki/bricksets)) | `themes/` | Referenciado pelo campo `theme` da fase |
| Sprite e animação | `.spr` em texto: `source_file`, `frame_size`, `hot_spot`, blocos `animation n` com `repeat`, `fps`, `data` ([wiki sprites](https://github.com/alemart/opensurge/wiki/sprites)) | `sprites/` | Varredura da pasta ([`OS/src/core/sprite.c#L141-L142`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/sprite.c#L141-L142)); pasta `sprites/overrides/` tem precedência ([`#L101`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/sprite.c#L101)) |
| Personagem | `.chr` em texto: `multipliers` (aceleração, pulo, gravidade etc. como multiplicadores do padrão do motor), `animations`, `abilities`, `samples`, `companions` ([wiki characters](https://github.com/alemart/opensurge/wiki/characters); [`OS/characters/surge.chr#L10-L14`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/characters/surge.chr#L10-L14)) | `characters/` | Varredura da pasta ([`OS/src/entities/character.c#L67`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/entities/character.c#L67)) |
| Objeto, inimigo, mecânica, habilidade | Script `.ss` (SurgeScript): `object "Nome" is "entity"` ou `is "companion"`, com estados ([wiki characters, exemplo Super Peel Out](https://github.com/alemart/opensurge/wiki/characters); [docs SurgeScript](https://docs.opensurge2d.org)) | `scripts/` (170 arquivos `.ss` na árvore) | Todo `.ss` de `scripts/` é compilado na carga ([`OS/src/scripting/scripting.c#L457-L461`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scripting/scripting.c#L457-L461)) |
| Configuração por fase | "Setup scripts" em `scripts/setup/`, ligados pelo campo `setup` do `.lev` (tamanho de ponte, eventos de interruptor) ([wiki setup-scripts](https://github.com/alemart/opensurge/wiki/setup-scripts)) | `scripts/setup/` | Pelo nome no `.lev` |
| Física do jogador | Código C em `src/physics/physicsactor.c` (2926 linhas): posição e velocidades em `double` ([`#L44-L52`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c#L44-L52)); constantes em pixels por segundo ([`#L469-L492`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c#L469-L492)); passo fixo de simulação ([`#L519-L586`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c#L519-L586)) | núcleo | n/a |

**Quanto é dado e quanto é núcleo.** Fases, cenário, sprites, personagens (exceto o modelo físico),
objetos, chefes, HUD, câmera e pausa são conteúdo: o `.lev` de exemplo liga até "Default Camera",
"Default HUD" e "Default Pause and Quit" como objetos de script ([`OS/levels/sandbox.lev#L17`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/levels/sandbox.lev#L17)).
Ficam no núcleo C: física e colisão do jogador, renderização, áudio, entrada, parser de arquivos e a
máquina virtual da SurgeScript.

**Fidelidade ao Sonic do Mega Drive.** Os valores padrão em
[`physicsactor.c#L478-L492`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c#L478-L492)
são as constantes clássicas por quadro multiplicadas por 60: aceleração 3/64, desaceleração 0,5,
atrito 3/64, velocidade máxima 6, ar 6/64, pulo 6,5, soltar pulo 4, gravidade 14/64, ladeira 8/64
(fonte: o próprio arquivo). Que esses números coincidem com o Sonic do Mega Drive é `[dedução]` a
confirmar contra `docs/research/` (Pesquisador Tecnico Mega Drive). O algoritmo, porém, é próprio:
ponto flutuante em vez de ponto fixo 8.8 ou 16.16, pixels por segundo, sensores sobre máscaras de
imagem em vez de blocos 16x16 com tabela de alturas e ângulo, e não há modo "Sonic 3" ou tabela de
constantes por jogo: o `.chr` só aplica multiplicadores sobre esse padrão ([wiki characters, linha 19 do markdown](https://github.com/alemart/opensurge/wiki/characters)).
Consequência `[dedução]`: aparência de Sonic clássico, sem paridade quadro a quadro.

**MODs.** A versão 0.6.1 introduziu "the MOD loader and its compatibility mode" e um "Import
Utility for upgrading MODs" ([`OS/CHANGELOG.md#L49-L50`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CHANGELOG.md#L49-L50)).
O modo de compatibilidade gera um pacote de arquivos por faixa de versão do motor
([`OS/src/core/modutils.c#L36-L56`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/modutils.c#L36-L56)).
Arquivos são montados via PhysicsFS ([`OS/src/core/asset.c#L149-L159`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/asset.c#L149-L159)).
MODs da comunidade são listados no site ([opensurge2d.org/#games](https://opensurge2d.org/#games)).

**Editor de fases embutido.** F12 liga e desliga o editor durante o jogo; Ctrl+S salva o `.lev`
([wiki how-to-make-a-level](https://github.com/alemart/opensurge/wiki/how-to-make-a-level); [wiki level-specification](https://github.com/alemart/opensurge/wiki/level-specification)).
Há modo desenvolvedor na tela de abertura e seleção de fases.

## 3. Como adicionar uma fase, um personagem e uma mecânica nesse código

Segundo a documentação oficial (wiki, acesso 2026-10-12):

- **Fase:** copiar `levels/empty.lev` para `levels/<nome>.lev`, escolher `theme` (brickset),
  `bgtheme` e `music`, abrir pela seleção de fases e montar no editor (F12), salvando com Ctrl+S
  ([wiki how-to-make-a-level](https://github.com/alemart/opensurge/wiki/how-to-make-a-level)).
  Cenário novo exige um brickset novo: imagem, script `.brk` e máscara de colisão
  ([wiki bricksets](https://github.com/alemart/opensurge/wiki/bricksets)). Objetos configuráveis
  da fase vão num setup script ligado pelo campo `setup`
  ([wiki setup-scripts](https://github.com/alemart/opensurge/wiki/setup-scripts)). O núcleo acha a
  fase sozinho ([`stageselect.c#L353`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scenes/stageselect.c#L353)).
  Nenhum arquivo do núcleo é tocado.
- **Personagem:** criar `characters/<nome>.chr` com multiplicadores, animações (apontando para um
  `.spr` novo em `sprites/` e imagem em `images/`), sons e habilidades; adicionar o nome ao campo
  `players` da fase ([wiki characters](https://github.com/alemart/opensurge/wiki/characters)).
  Habilidades novas entram como objetos `companion` em `.ss`. Nenhum arquivo do núcleo é tocado,
  mas a física só varia por multiplicadores; mudar o algoritmo (ex.: drop dash com regras próprias)
  é feito em script por cima do motor, ou em C.
- **Mecânica:** escrever `scripts/<pasta>/<nome>.ss` com `object "Nome" is "entity"`, sprite em
  `sprites/` e sons; o objeto aparece no editor e é posicionado com `entity "Nome" x y` no `.lev`
  ([wiki level-specification, comando entity](https://github.com/alemart/opensurge/wiki/level-specification);
  compilação automática em [`scripting.c#L457-L461`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scripting/scripting.c#L457-L461)).

Isso é, na prática, o que o `docs/PRODUCT.md` pede em EXT-03, EXT-04 e EXT-05: diff só na pasta de
conteúdo, sem linha de registro no núcleo `[dedução]`.

## 4. Esforço para levar ao Chrome

Não existe build web oficial, demo no navegador nem port da comunidade encontrado (busca no GitHub
por `opensurge emscripten`, `opensurge web`, `opensurge wasm` e nas issues, 2026-10-12). O que
faltaria, item a item:

| Item | Situação | Evidência | Esforço `[dedução]` |
|------|----------|-----------|---------------------|
| Allegro 5 no navegador | Existe só via backend SDL2, descrito pelo próprio Allegro como "even more experimental" | [`liballeg/allegro5 README_sdl.txt#L30-L36`](https://github.com/liballeg/allegro5/blob/32acef4e7b80f427f63348c2c68fec0bb2aacbe8/README_sdl.txt#L30-L36) | médio a alto: dependência experimental |
| Laço principal bloqueante | `while(...) { al_wait_for_event(...) }` | [`OS/src/core/engine.c#L216-L220`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/engine.c#L216-L220) | médio: exige Asyncify ou reescrever para laço por callback |
| Threads | Carregamento da SurgeScript em thread própria | [`OS/src/scripting/loaderthread.c#L64`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scripting/loaderthread.c#L64) | baixo a médio: remover a thread ou exigir isolamento entre origens para pthreads |
| Gráficos | OpenGL com shaders; opção `WANT_GLES` hoje só para Android e X11 | [`OS/CMakeLists.txt#L87-L91`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CMakeLists.txt#L87-L91); [`OS/CHANGELOG.md#L19`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CHANGELOG.md#L19) | baixo a médio: GLES aproxima de WebGL 2 |
| Sistema de arquivos | PhysicsFS com caminhos de instalação por plataforma | [`OS/src/core/asset.c#L149-L159`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/asset.c#L149-L159); [`OS/README.md#L85-L128`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/README.md#L85-L128) | médio: pacote virtual e persistência em IndexedDB |
| SurgeScript | CMake já tem bloco Emscripten (para o interpretador) | [`SS/CMakeLists.txt#L256-L259`](https://github.com/alemart/surgescript/blob/a0e8719d833000715c98eb34c129c56d6321d735/CMakeLists.txt#L256-L259) | baixo |
| Ler o Sonic 3 da ROM do usuário | Inexistente: o motor não conhece ROM; seria preciso converter em tempo de execução blocos, chunks, layout, paletas e arte em bricksets, máscaras e `.spr` | ausência na árvore; formatos na seção 2 | alto: é o trabalho do caminho C |

Somando: levar o Open Surge "como está" ao Chrome é um projeto médio a alto; levar o **Sonic 3**
nele é o caminho C inteiro mais a adaptação ao modelo do motor `[dedução]`.

## 5. Riscos de licença e de propriedade intelectual

- **Conteúdo da Sega:** a listagem de direitos tem 285 entradas e nenhuma cita Sega, Sonic,
  "ripped" ou "unknown" (busca no arquivo [`copyright_data.csv`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/misc/copyright_data.csv), 2026-10-12).
  As artes do protagonista são de autores identificados com CC-BY-3.0 ou CC0
  ([linhas 24 e 25](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/misc/copyright_data.csv#L24-L25)).
  17 arquivos de mídia ou fase da árvore não têm linha no CSV (quase todos `levels/scenes/*.lev`,
  mais `images/tux concept art.png`): lacuna de inventário, não indício de conteúdo da Sega `[dedução]`.
- **Histórico de marca:** o projeto nasceu como "Open Sonic", descrito no SourceForge como "a free
  open-source game based on the 'Sonic the Hedgehog' universe", última atualização 2018-04-27
  ([SourceForge opensnc](https://sourceforge.net/projects/opensnc/)) `[fonte antiga: 2018-04]`. O
  repositório atual usa só personagens próprios (Surge, Neon, Charge, Tux). O link "Trademark
  policy" do site aponta para uma página do wiki que não aparece na lista de páginas
  ([wiki/_pages](https://github.com/alemart/opensurge/wiki/_pages)): não consegui ler a política.
- **GPL-3.0 do motor:** copiar código do Open Surge obriga o repositório do Rodolfo a ser GPL-3.0
  inteiro (copyleft) `[dedução]`. Compatível com projeto não comercial, mas é uma decisão de licença
  que a ADR ainda não tomou. Estudar arquitetura e formatos sem copiar código não gera essa obrigação.
- **Assets CC-BY e CC-BY-SA:** se algum asset for reaproveitado (ex.: como arte provisória de fase
  de teste, permitido por EXT-03), exige atribuição; CC-BY-SA exige mesma licença no derivado.
- **SurgeScript Apache-2.0:** permissiva, com aviso de licença e de mudanças; usável como
  dependência sem contaminar a licença do projeto `[dedução]`.
- **Emulação:** nenhuma. Não há core de emulador nem emulação de hardware na árvore (pastas `src/`
  listadas na seção 2).

## 6. Avaliação contra a régua do `docs/PRODUCT.md`

Cenário avaliado: Open Surge como **base de fork** para o Sonic 3 no Chrome. Notas: 2 atende com o
que existe ou trabalho previsível; 1 trabalho grande ou risco alto; 0 não atende.

| Requisito | Nota | Justificativa |
|-----------|------|---------------|
| JOG-09 paridade com o original | 1 | Física em `double` e pixels por segundo com colisão por máscara ([`physicsactor.c#L44-L52`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c#L44-L52), [wiki bricksets](https://github.com/alemart/opensurge/wiki/bricksets)); paridade quadro a quadro exigiria reescrever física, colisão e temporização: trabalho grande, equivalente ao caminho C |
| EXT-01 núcleo separado de conteúdo | 2 | Divisão motor e dados declarada ([`CONTRIBUTING.md#L7`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L7)); falta o teste automático de dependências |
| EXT-03 fase como dados | 2 | `.lev` em texto, brickset e descoberta por pasta (seções 2 e 3) |
| EXT-04 personagem como módulo | 2 | `.chr` mais `.spr` e companions, descoberta por pasta ([`character.c#L67`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/entities/character.c#L67)); física só por multiplicadores |
| EXT-05 mecânica como objeto registrado | 2 | `.ss` compilado automaticamente e posicionado pelo `.lev` ([`scripting.c#L457-L461`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scripting/scripting.c#L457-L461)) |
| EXT-06 guias | 2 | Wiki com guias de fase, personagem, sprites, bricksets e scripting ([wiki introduction](https://github.com/alemart/opensurge/wiki/introduction)); em inglês, precisaria de versão nossa |
| EXT-08 formatos versionados e validados | 1 | Formatos documentados e `.lev` com campo `requires` ([`sandbox.lev#L12`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/levels/sandbox.lev#L12)) e modo de compatibilidade por versão; sem esquema formal nem validador que aponte campo e motivo |
| EXT-10 ciclo rápido de criação | 1 | Seleção de fases, editor F12 e modo desenvolvedor existem; recarga a quente do conteúdo não verificada |
| REG-01 nada da Sega | 2 | Seção 5 |
| REG-02 licença compatível | 2 | GPL-3.0 e CC-BY são compatíveis com projeto não comercial, mas o fork tornaria o repositório GPL-3.0 inteiro |
| REG-06 não é emulador | 2 | Motor nativo, sem emulação |

Leitura `[dedução]`: como fork, o O2 sairia quase pronto e o O1 continuaria inteiro por fazer
(física fiel, leitura da ROM, web). Como inspiração, o projeto entrega o desenho do O2 sem custo de
licença.

## 7. Estratégia

**Recomendada: estudar sem copiar código.** O que levar para o nosso desenho (a decidir pela Gerente
de Engenharia na arquitetura):

1. **Descoberta de conteúdo por pasta**, sem registro no núcleo (fases, personagens, sprites e
   scripts varridos na carga): modelo direto para EXT-01, EXT-03 a EXT-05.
2. **Personagem = arquivo de dados + objetos "companion"** para habilidades: separa constantes
   (dados) de comportamento extra (script). No nosso caso, constantes absolutas no formato do Sonic 3
   em vez de multiplicadores, para manter a paridade do personagem original.
3. **Setup scripts por fase** para parametrizar objetos sem mexer no objeto: modelo para EXT-05.
4. **Cabeçalho de versão no arquivo de conteúdo (`requires`) e pacote de compatibilidade por faixa de
   versão** ([`modutils.c#L36-L56`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/modutils.c#L36-L56)): modelo para EXT-08 e EXT-11.
5. **Editor embutido e modo desenvolvedor**: referência para EXT-10 e para o futuro EXT-12.
6. **Wiki com trilha do iniciante ao avançado** ([wiki introduction](https://github.com/alemart/opensurge/wiki/introduction)): modelo para EXT-06.
7. **SurgeScript como candidata a linguagem de objetos**, se a engine for em C ou C++ compilada para
   WebAssembly: Apache-2.0 e já com build Emscripten. Para uma engine em TypeScript não se aplica
   diretamente `[dedução]`.

O que **não** levar: o modelo de física e colisão (máscara de imagem, ponto flutuante), que conflita
com JOG-09.

**Se, ainda assim, o Rodolfo quiser fork (contingência):** fork no GitHub mantendo `upstream`
apontado para `alemart/opensurge`; mudanças do Sonic 3 isoladas em pastas novas (`src/s3/`,
`content/`) para reduzir conflito; rebase periódico a cada release do upstream (cadência observada:
poucas releases por ano, [releases](https://github.com/alemart/opensurge/releases)); repositório
inteiro em GPL-3.0; nenhuma expectativa de levar mudanças do motor para o upstream, porque o
mantenedor não aceita contribuições no motor ([`CONTRIBUTING.md#L50-L54`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/CONTRIBUTING.md#L50-L54)).

## 8. Evidências (todas com acesso 2026-10-12)

- Repositório e metadados: [github.com/alemart/opensurge](https://github.com/alemart/opensurge) e [API](https://api.github.com/repos/alemart/opensurge) (acesso 2026-10-12)
- SurgeScript: [github.com/alemart/surgescript](https://github.com/alemart/surgescript) e [docs.opensurge2d.org](https://docs.opensurge2d.org) (acesso 2026-10-12)
- README, CONTRIBUTING, CHANGELOG, CMakeLists no commit `61975c2`: links nas seções 1, 2 e 4 (acesso 2026-10-12)
- Inventário de licenças de assets: [`src/misc/copyright_data.csv`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/misc/copyright_data.csv) (acesso 2026-10-12)
- Física: [`src/physics/physicsactor.c`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c) (acesso 2026-10-12)
- Descoberta de conteúdo: [`scripting.c`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scripting/scripting.c#L457-L461), [`character.c`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/entities/character.c#L67), [`sprite.c`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/core/sprite.c#L141-L142), [`stageselect.c`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/scenes/stageselect.c#L353) (acesso 2026-10-12)
- Wiki: [introduction](https://github.com/alemart/opensurge/wiki/introduction), [characters](https://github.com/alemart/opensurge/wiki/characters), [level-specification](https://github.com/alemart/opensurge/wiki/level-specification), [how-to-make-a-level](https://github.com/alemart/opensurge/wiki/how-to-make-a-level), [bricksets](https://github.com/alemart/opensurge/wiki/bricksets), [sprites](https://github.com/alemart/opensurge/wiki/sprites), [setup-scripts](https://github.com/alemart/opensurge/wiki/setup-scripts) (acesso 2026-10-12)
- Site e plataformas: [opensurge2d.org](https://opensurge2d.org) (acesso 2026-10-12)
- Allegro e Emscripten: [`liballeg/allegro5` README_sdl.txt](https://github.com/liballeg/allegro5/blob/32acef4e7b80f427f63348c2c68fec0bb2aacbe8/README_sdl.txt#L30-L36) (acesso 2026-10-12)
- Histórico Open Sonic: [sourceforge.net/projects/opensnc](https://sourceforge.net/projects/opensnc/) (acesso 2026-10-12) `[fonte antiga: 2018-04]`

## 9. Pendências e perguntas

1. Confirmar com o Pesquisador Tecnico Mega Drive que as constantes de
   [`physicsactor.c#L478-L492`](https://github.com/alemart/opensurge/blob/61975c23e7e877a55dfcab0e10f035907ae4ecb4/src/physics/physicsactor.c#L478-L492)
   são as mesmas do Sonic 3 (hoje é `[dedução]`).
2. Recarga a quente de fase e script (EXT-10) não verificada; exigiria rodar o motor, o que depende de
   aprovação (ADR-0003).
3. Política de marca do projeto: o link do site não abre uma página legível do wiki.
4. Viabilidade real do Allegro via SDL2 no Chrome não testada (nada foi executado).
5. Para a Gerente de Engenharia: se a engine for em C ou C++ para WebAssembly, avaliar a SurgeScript
   como linguagem dos objetos de conteúdo (Apache-2.0); se for em TypeScript, só o desenho serve.
