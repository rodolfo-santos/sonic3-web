# Dossiê: RSDKModding/RSDKv5-Decompilation (e Sonic-Mania-Decompilation)

Autor: Analista de Repositorios Open Source. Data: 2026-10-12.
Commits analisados: `RSDKModding/RSDKv5-Decompilation@191d7aea6c262d891244172a8609ac69fbfd7571` (2026-10-03),
`RSDKModding/Sonic-Mania-Decompilation@9dc699428420d752af9767bdb13f585ee0881bc0` (2026-05-12, último commit do `master`;
o repositório teve push em 2026-09-21 em outra ref), `RSDKModding/RSDK-Modding-Wiki@2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297`
(2026-09-13), `RSDKModding/RSDKv5-Example-Mods@01789492409be959abf0b47fdf552bd066891bb8` (2025-10-07),
`RSDKModding/S3KOEditorLink@ab01e60f6366ee6c1795121faee2ec67fd4b33bc` (2024-07-13).
Método: leitura só pela API do GitHub (metadados, árvore, README, LICENSE, wiki e os arquivos de arquitetura citados),
**sem clone**, porque o código é decompilação de software proprietário (derivado), o que pela regra 1 do BRIEF impede
fork público e pede o máximo de distância. Nenhum código foi copiado para este documento; tudo é citado por arquivo e linha.

Convenção (ADR-0002): fato com link e data de acesso; inferência minha marcada [dedução]; [terceiros] para blog, fórum
ou agregador; [fonte antiga: AAAA-MM] para fonte com mais de 12 meses.

**Veredito: INSPIRAÇÃO.** Para o O1 (rodar o Sonic 3 no Chrome) não serve como base: não há Sonic 3 em nenhuma das
decompilações, a lógica do Sonic 3 & Knuckles da coletânea Sonic Origins não foi decompilada e os mantenedores dizem que
não vão fazê-la. Para o O2 (repositório extensível) é a melhor referência de arquitetura que encontrei: núcleo separado da
lógica do jogo, objetos registrados por nome com variáveis editáveis tipadas, fases como dados e um carregador de mods com
sobreposição de arquivos, ganchos e funções públicas. Fork é vetado por REG-01 (código derivado de software proprietário de
Evening Star e Sega) e, em parte, por REG-02 (licença própria não comercial que obriga todo fork a herdá-la); nada disso
impede estudar os padrões e reescrevê-los do zero, sem copiar código.

---

## 1. Ficha

| Campo | RSDKv5-Decompilation | Sonic-Mania-Decompilation |
|-------|----------------------|---------------------------|
| O que é | Decompilação do Retro Engine v5 e v5U (núcleo: vídeo, áudio, entrada, cena, colisão, mods) ([README L3](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md#L3)) (acesso 2026-10-12) | Decompilação da lógica do Sonic Mania (objetos do jogo), que roda sobre o RSDKv5 ([README L2](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L2)) (acesso 2026-10-12) |
| Linguagem | C++ (203 arquivos em `RSDKv5/RSDK/`) | C (1.219 arquivos em `SonicMania/Objects/`, 33 pastas por zona ou função) |
| Licença | "RSDKv5(U) DECOMPILATION SOURCE CODE LICENSE v2.1", própria, não OSI; API do GitHub devolve `NOASSERTION` ([LICENSE.md](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L1-L22)) (acesso 2026-10-12) | "SONIC MANIA DECOMPILATION SOURCE CODE LICENSE v1", própria ([LICENSE.md](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/LICENSE.md#L1-L13)) (acesso 2026-10-12) |
| Conteúdo da Sega no repositório | Nenhum asset de jogo na árvore: só código, shaders, ícones e projetos de build (árvore recursiva, 501 entradas, `.png` só de ícones e `DevFont.png`) (API `git/trees/191d7ae?recursive=1`, acesso 2026-10-12). O código em si é derivado do binário proprietário (LICENSE L3-L4) | Só código (`.c`/`.h`), nenhum asset (árvore recursiva, 1.314 entradas) (API `git/trees/9dc6994?recursive=1`, acesso 2026-10-12) |
| Exige dados comprados | Sim: abre `Data.rsdk` por padrão ([UserCore.cpp L313](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/User/Core/UserCore.cpp#L313), [L557](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/User/Core/UserCore.cpp#L557)) (acesso 2026-10-12) | Sim: "Without assets from the official releases, this decompilation will not run" e "you **must** buy it for the assets" ([README L2](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L2), [L12](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L12)) (acesso 2026-10-12) |
| Sonic 3 | Não há. O v5U só acrescenta compatibilidade com jogos RSDKv3 (Sonic CD) e RSDKv4 (Sonic 1 e 2) ([FAQ L9](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/FAQ.md#L9)) (acesso 2026-10-12) | Não há. "Are there anymore decompilation projects in the works, such as Sonic Origins/Sonic 3 & Knuckles? A: Absolutely not" ([README L139-L140](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L139-L140)) (acesso 2026-10-12) |
| Plataformas oficiais | Windows, Linux, Switch, Android, macOS/iOS (pastas `platforms/` e `dependencies/`); sem Emscripten ([README L89-L99](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md#L89-L99)) (acesso 2026-10-12) | As mesmas, via submódulo `dependencies/RSDKv5` |
| Roda no navegador | Só em forks da comunidade (seção 4) | Só em forks da comunidade (seção 4) |
| Atividade | Último commit 2026-10-03; release v1.1.1 em 2025-11-01; 6 commits desde 2026-01-01; 234 forks; 29 issues abertas (API, acesso 2026-10-12) | Último commit no `master` 2026-05-12; release v1.1.1 em 2025-11-01; 12 commits desde 2026-01-01; 197 forks (API, acesso 2026-10-12) |
| Mantenedores | stxticOVFL (231 commits), Rubberduckycooly (151), MegAmi24 (81), Mefiresu (73), Clownacy (55) (API `contributors`, acesso 2026-10-12) | Rubberduckycooly (774), stxticOVFL (300), Mefiresu (69), MegAmi24 (37) (idem) |
| Política sobre IA | Não encontrada: sem `CONTRIBUTING.md` (404) e nada sobre IA nos modelos de issue (`.github/ISSUE_TEMPLATE/*`) (API, acesso 2026-10-12) | Idem [dedução: ausência de política, não proibição] |
| Saúde do build | CI no GitHub Actions só para Windows x86 e x64 ([build.yml L27-L52](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/.github/workflows/build.yml#L27-L52)); sem testes automatizados na árvore (nenhuma pasta de testes) (acesso 2026-10-12) | CI semelhante; sem testes (árvore) |

Repositórios irmãos citados:

| Repositório | Papel | Licença | Último commit |
|-------------|-------|---------|---------------|
| RSDKModding/RSDKv4-Decompilation | Sonic 1 e 2 (2013) e Retro Engine v4 | "RSDKv3/v4 DECOMPILATION SOURCE CODE LICENSE v2", mesmas cláusulas (sem lucro, crédito, DLC desligada) ([LICENSE.md L1-L16](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/a7f5195e21fdad7b75e4587e249013feeea9e6f3/LICENSE.md#L1-L16)) | 2026-09-06 |
| RSDKModding/RSDKv3-Decompilation | Sonic CD (2011) e Retro Engine v3 | Mesma licença v2 do v4 | 2026-10-10 |
| RSDKModding/RSDKv5-GameAPI | Modelo de projeto de lógica (C e C++) para jogos e mods v5 | Sem arquivo de licença (API `/license` 404) | 2025-12-28 |
| RSDKModding/RSDKv5-Example-Mods | Mods de exemplo (ExampleMod_C, ExampleMod_CPP, ManiaTouchControls, UltrawideMania, DuckysDevTools, MaxControl) | Sem licença | 2025-10-07 |
| RSDKModding/RSDK-Modding-Wiki | Documentação dos formatos, do GameAPI e do mod loader | Sem licença | 2026-09-13 |
| RSDKModding/RetroED | Editor de cenas e dados de todas as versões RSDK | GPL-3.0 | push 2026-10-06 |
| RSDKModding/S3KOEditorLink | Ponte para editar o S3K do Sonic Origins no RetroED | Sem licença | 2024-07-13 [fonte antiga: 2024-07] |

## 2. Arquitetura

### 2.1 Núcleo (RSDK) separado da lógica do jogo

- O núcleo carrega a lógica do jogo como biblioteca dinâmica: abre o arquivo da lógica com `Link::Open` e procura o símbolo
  `LinkGameLogicDLL` ([RetroEngine.cpp L1292-L1311](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/RetroEngine.cpp#L1292-L1311)) (acesso 2026-10-12).
  O Sonic Mania implementa esse ponto de entrada em [Game.c L78](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Game.c#L78) (acesso 2026-10-12).
- A lógica também pode ser ligada estaticamente ao executável (`GAME_STATIC`) ou compilada sem o núcleo (`WITH_RSDK`)
  ([README do Mania L97-L98](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L97-L98)) (acesso 2026-10-12).
- A fronteira entre os dois é uma tabela de funções do motor entregue à lógica (`RSDKFunctionTable`, declarada em
  [Link.hpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/Link.hpp)) (acesso 2026-10-12).
  O núcleo não conhece nenhum objeto concreto do jogo [dedução: os únicos objetos dentro de `RSDKv5/RSDK/Scene/Objects/` são
  `DefaultObject` e `DevOutput`, árvore acesso 2026-10-12].

### 2.2 Objetos: registro por nome e ciclo de vida

- Cada objeto é uma "classe" com tamanho da entidade, tamanho das variáveis estáticas e até nove funções de ciclo de vida
  (Update, LateUpdate, StaticUpdate, Draw, Create, StageLoad, EditorLoad, EditorDraw, Serialize)
  ([Object.hpp L142](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.hpp#L142), [L227-L229](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.hpp#L227-L229)) (acesso 2026-10-12).
  A wiki documenta cada evento em páginas próprias (`docs/RSDKv5/GameAPI/Events/*.md` em
  [RSDK-Modding-Wiki](https://github.com/RSDKModding/RSDK-Modding-Wiki/tree/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/RSDKv5/GameAPI/Events)) (acesso 2026-10-12).
- O registro guarda um hash MD5 do **nome** da classe ([Object.cpp L62-L73](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.cpp#L62-L73)) (acesso 2026-10-12);
  os dados de fase referenciam objetos pelo nome, e o motor resolve o nome para a classe registrada
  ([Scene.cpp L188-L197](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L188-L197)) (acesso 2026-10-12).
  Consequência [dedução]: a ordem de registro não importa para o conteúdo, e um objeto novo entra sem renumerar nada.
- Valores iniciais de variáveis estáticas podem vir de arquivo de dados por classe (`Data/Objects/Static/<hash>.bin`)
  ([Object.cpp L113-L126](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.cpp#L113-L126)) (acesso 2026-10-12).
- No Sonic Mania, os 609 objetos são registrados um a um em [Game.c L148-L854](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Game.c#L148-L854)
  por uma macro ([GameLink.h L1765](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/GameLink.h#L1765)) (acesso 2026-10-12),
  e o código fica organizado por zona (`SonicMania/Objects/AIZ`, `GHZ`, `Global`, `Common`, `Menu`...) (árvore, acesso 2026-10-12).

### 2.3 Variáveis editáveis: o contrato entre objeto e dados da fase

- Na carga da fase (`EditorLoad`), cada objeto declara quais campos são editáveis, com nome e tipo
  ([Object.hpp L188](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.hpp#L188), [L256](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.hpp#L256)) (acesso 2026-10-12).
- O arquivo da cena guarda, para cada objeto usado, a lista de variáveis (hash do nome e tipo) e depois os valores de cada
  entidade; o leitor casa pelo hash do nome e grava no campo certo, por tipo (`VAR_UINT8`, `VAR_INT16`...)
  ([Scene.cpp L454-L572](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L454-L572)) (acesso 2026-10-12).
  Consequência [dedução]: é o mesmo mecanismo que um editor usa para mostrar os parâmetros de um objeto, e é o que o nosso
  EXT-05 pede ("a documentação do objeto lista os parâmetros").

### 2.4 Fases (cenas) como dados

Arquivos por fase, todos em `Data/` (dentro do `Data.rsdk` comprado ou de uma pasta solta):

| Arquivo | Conteúdo | Evidência |
|---------|----------|-----------|
| `Data/Game/GameConfig.bin` | Configuração global (objetos globais, lista de cenas) | [RetroEngine.cpp L1020-L1025](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/RetroEngine.cpp#L1020-L1025) |
| `Data/Stages/<fase>/TileConfig.bin` | Colisão dos tiles | [Scene.cpp L159](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L159) |
| `Data/Stages/<fase>/StageConfig.bin` | Objetos e efeitos sonoros da fase, por nome | [Scene.cpp L163](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L163), [L188-L197](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L188-L197) |
| `Data/Stages/<fase>/16x16Tiles.gif` | Arte dos tiles (imagem indexada) | [Scene.cpp L268](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L268) |
| `Data/Stages/<fase>/Scene<id>.bin` | Camadas (layout, rolagem por linha) e entidades com suas variáveis | [Scene.cpp L293](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L293), [L366-L430](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp#L366-L430) |

Todos são binários com assinatura (ex.: checagem de assinatura em [RetroEngine.cpp L1025-L1030](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/RetroEngine.cpp#L1025-L1030)) (acesso 2026-10-12);
a edição na prática é feita no RetroED (GPL-3.0) [dedução a partir da wiki, `docs/Guides/RetroED/*`].

### 2.5 Personagens: código, não dados

- No Sonic Mania, os personagens não são módulos: são um único objeto `Player` com um `switch` por personagem
  (`ID_SONIC`, `ID_TAILS`, `ID_KNUCKLES`, `ID_MIGHTY`, `ID_RAY`) que escolhe os arquivos de animação
  ([Player.c L779-L806](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Objects/Global/Player.c#L779-L806)) (acesso 2026-10-12).
  As constantes de física (velocidade máxima, aceleração, gravidade, força do pulo) são campos da entidade
  ([Player.h L422-L432](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Objects/Global/Player.h#L422-L432)) (acesso 2026-10-12).
- Sprites e animações são dados (`Players/Sonic.bin` etc., dentro do datapack) e podem ser trocados por mod; o
  comportamento do personagem exige lógica (código) [dedução].

### 2.6 Carregador de mods (acréscimo da comunidade, não existe no motor original)

- O README diz que o mod loader e a API foram acrescentados pela decompilação
  ([README L12](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md#L12)) (acesso 2026-10-12);
  dá para desligá-lo com `RETRO_MOD_LOADER` ([README L84](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md#L84)).
- Estrutura: pasta `mods/`, uma subpasta por mod, `modconfig.ini` com ordem e ativação, `mod.ini` obrigatório, pasta `Data/`
  que sobrepõe arquivos do datapack com o mesmo caminho
  ([wiki ModLoader.md L7-L41](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/RSDKv5/Decompilation/ModLoader.md#L7-L41)) (acesso 2026-10-12).
  No código: leitura do `mod.ini` ([ModAPI.cpp L647-L689](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L647-L689)) e mapa de arquivos sobrepostos ([L344-L369](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L344-L369)) (acesso 2026-10-12).
- Chaves do `mod.ini`: `Name`, `Description`, `Author`, `Version`, `ModID`, `LogicFile`, `RedirectSaveRAM`,
  `DisableGameLogic`, `TargetVersion`, `ForceVersion`, `TxtScripts` ([ModAPI.cpp L662-L702](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L662-L702); [wiki L47-L91](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/RSDKv5/Decompilation/ModLoader.md#L47-L91)) (acesso 2026-10-12).
- Mod de lógica: biblioteca nativa indicada em `LogicFile`, carregada com `Link::Open`, com ponto de entrada `LinkModLogic`
  ([ModAPI.cpp L702-L750](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L702-L750)) (acesso 2026-10-12).
  Exemplo mínimo: [ExampleMod_C/build/mod.ini](https://github.com/RSDKModding/RSDKv5-Example-Mods/blob/01789492409be959abf0b47fdf552bd066891bb8/ExampleMod_C/build/mod.ini) e
  [ExampleMod_C/ExampleMod/dllmain.c L15](https://github.com/RSDKModding/RSDKv5-Example-Mods/blob/01789492409be959abf0b47fdf552bd066891bb8/ExampleMod_C/ExampleMod/dllmain.c#L15) (acesso 2026-10-12).
- API do mod ([ModAPI.cpp L97-L160](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L97-L160)) (acesso 2026-10-12):
  registrar objeto novo (`ModRegisterObject`, [L1668](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L1668)),
  estender objeto existente (`ModRegisterObjectHook`, [L1802](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L1802)),
  chamar o comportamento original a partir do sobrescrito (`Super`, [L1642](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L1642)),
  callbacks do motor (`AddModCallback`), funções públicas entre mods (`AddPublicFunction`/`GetPublicFunction`, [L1039-L1048](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L1039-L1048))
  e recarga de arquivos (`ReloadFile`, `ReloadAllFiles`, [L1961](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L1961), [L1993](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp#L1993)).
- O Sonic Mania expõe 5.317 funções internas para mods (`ADD_PUBLIC_FUNC` em
  [PublicFunctions.c](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/PublicFunctions.c#L1), contagem pela API) e também
  pode ser carregado como mod (`LinkModLogic`, [Game.c L870](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Game.c#L870)) (acesso 2026-10-12).

### 2.7 Ferramentas de criação

- Menu de desenvolvedor com variáveis visíveis, entre elas "Show Hitboxes"
  ([RetroEngine.cpp L365](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/RetroEngine.cpp#L365)), e recarga quando a lista de mods muda
  ([L180-L187](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/RetroEngine.cpp#L180-L187)) (acesso 2026-10-12).
- Funções `EditorLoad`/`EditorDraw` no próprio objeto alimentam o editor; o Mania compila essas funções com
  `GAME_INCLUDE_EDITOR` ([README do Mania L101](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L101)) (acesso 2026-10-12).

## 3. Como adicionar uma fase, um personagem e uma mecânica nesse código

Descrição de como a comunidade faz, para comparar com EXT-03 a EXT-05. Não é proposta de fazer isso no nosso repositório.

- **Fase nova:** criar `Data/Stages/<pasta>/` com `Scene1.bin`, `StageConfig.bin`, `TileConfig.bin` e `16x16Tiles.gif`
  dentro da pasta `Data/` de um mod, e incluir a cena na lista do `GameConfig.bin` (arquivo também sobreposto pelo mod)
  (seções 2.4 e 2.6). As cenas são montadas no RetroED. Sem código, se a fase só usa objetos que já existem [dedução].
- **Personagem novo:** não há registro de personagens. É preciso um mod de lógica que estenda o objeto `Player`
  (`ModRegisterObjectHook` e `Super`) e troque animações e física, além dos sprites em `Data/` (seções 2.5 e 2.6)
  [dedução: o FAQ confirma que até os personagens extras oficiais do Origins Plus "aren't playable on the decomp out of the
  box" e dependem de mods, [FAQ L49-L50](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/FAQ.md#L49-L50), acesso 2026-10-12].
  Isso **não** atende ao nosso EXT-04 (personagem como módulo isolado).
- **Mecânica nova:** mod de lógica que registra um objeto novo com `ModRegisterObject`, declara variáveis editáveis e
  passa a ser posicionável em qualquer cena pelo nome (seções 2.2, 2.3 e 2.6). É o padrão que mais se aproxima do EXT-05.
  Limite: o mod é uma biblioteca nativa compilada (DLL ou `.so`), não dados nem script.

## 4. Esforço para levar ao Chrome

- **Oficial:** não há alvo web. Plataformas oficiais só as listadas no README; o porte WebASM citado é do fork
  `heyjoeway/RSDKv5-Decompilation` (branch `emscripten`) ([README L93](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md#L93)),
  que hoje responde **404** na API; o usuário heyjoeway mantém só forks antigos de outros repositórios RSDK (último push 2022-09-09)
  (API `repos/heyjoeway/RSDKv5-Decompilation` e `users/heyjoeway/repos`, acesso 2026-10-12).
- **Forks web vivos:** `ant9012/RSDKv5-Decompilation-wasm` (branch `stable-web`, último commit 2026-05-28, com
  `platforms/Emscripten.cmake`) e `ant9012/Sonic-Mania-Decompilation-wasm` (último commit 2026-05-28, 0 estrelas,
  [README L109-L112](https://github.com/ant9012/Sonic-Mania-Decompilation-wasm/blob/1271c2d414888636ca947985f6b2e488db864db0/README.md#L109-L112)) (acesso 2026-10-12).
  Eles exigem cabeçalhos de isolamento de origem para threads, porque o vídeo (libtheora) usa várias threads
  ([README L130](https://github.com/ant9012/Sonic-Mania-Decompilation-wasm/blob/1271c2d414888636ca947985f6b2e488db864db0/README.md#L130)) (acesso 2026-10-12).
  O site `jdsle/RSDK` ("RSDK-Library") reúne ports WebAssembly das decompilações e diz não fornecer assets: o usuário
  sobe `Data.rsdk` e `Game.wasm` ([README L16](https://github.com/jdsle/RSDK/blob/9946764c6959451830f0491dbbedd91afd81a101/README.md#L16)) (acesso 2026-10-12).
- **Ports antigos:** `VinMannie/SonicManiaWeb` publica só um binário pronto `RSDKv5.wasm` de 48 MB, sem código-fonte,
  último commit 2022-09-28 (árvore pela API, acesso 2026-10-12) [fonte antiga: 2022-09]. Não baixei.
- **Leitura para nós [dedução]:** o caminho até o Chrome é conhecido (Emscripten + SDL2 + OpenGL ES, lógica como
  `Game.wasm` separado), o que reforça que um motor C/C++ com lógica em módulo separado porta bem para WebAssembly. Mas
  isso não resolve o O1, porque falta o Sonic 3.

## 5. Riscos de licença e de propriedade intelectual

| Risco | Evidência | Leitura |
|-------|-----------|---------|
| Código derivado de software proprietário | "The code in this repository is a decompilation of RSDK... most of the code is to be functionally the same" ([LICENSE.md L3-L4](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L3-L4)); "Retro Engine is currently owned by Evening Star" ([README L6](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md#L6)); o Mania "would not exist without the work of Sega, Headcannon, and Evening Star" ([README do Mania L15](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md#L15)) (acesso 2026-10-12) | Copiar esse código para o nosso repositório viola REG-01 (código proprietário) [dedução] |
| Licença própria, não comercial e "viral" | Sem lucro ([L15](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L15)); crédito obrigatório ([L16](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L16)); proibido distribuir assets ([L17](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L17)); "all forks must follow this license" ([L18](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L18)); DLC desligada por padrão em todo executável ([L10-L14](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md#L10-L14)) (acesso 2026-10-12) | Um fork ficaria preso a uma licença que não é OSI e cujos autores não são donos do código original [dedução]; contamina qualquer código nosso que derive dele |
| Lógica do S3K do Origins fechada | `S3KOEditorLink` não traz lógica do S3K: carrega o próprio `SonicOrigins.exe` do usuário como biblioteca e acha os objetos varrendo endereços do binário ([Game.c L33](https://github.com/RSDKModding/S3KOEditorLink/blob/ab01e60f6366ee6c1795121faee2ec67fd4b33bc/S3KOEditorLink/Game.c#L33), [L46](https://github.com/RSDKModding/S3KOEditorLink/blob/ab01e60f6366ee6c1795121faee2ec67fd4b33bc/S3KOEditorLink/Game.c#L46), [L59-L63](https://github.com/RSDKModding/S3KOEditorLink/blob/ab01e60f6366ee6c1795121faee2ec67fd4b33bc/S3KOEditorLink/Game.c#L59-L63)); só Windows e Steam ([wiki S3KOEditorLink.md L5](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/Guides/RetroED/S3KOEditorLink.md#L5)) (acesso 2026-10-12) [fonte antiga: 2024-07] | Não existe caminho via RSDK para o Sonic 3 sem o binário comprado do Origins; e o S3K do Origins é um remaster em Retro Engine v5U (o Origins usa "Retro Engine v5U as a backend", [wiki HedgehogEngine2.md L9](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/Games/SonicOrigins/HedgehogEngine2.md#L9)), não o Mega Drive original que o JOG-09 pede [dedução] |
| Dados do S3K do Origins | O datapack é `Sonic3ku.rsdk`, dentro da instalação do Sonic Origins ([wiki Datapack.md L25](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/Guides/Games/Sonic3K/Datapack.md#L25)) (acesso 2026-10-12) | Mudaria a fonte de conteúdo da ROM do Mega Drive para um produto de PC diferente; contraria o BRIEF e a ADR-0001 [dedução] |
| Ports web com binário pronto | `VinMannie/SonicManiaWeb`: `RSDKv5.wasm` de 48 MB sem fonte (seção 4) | Não confiável pela regra 3 do BRIEF; não usar |
| Precedentes | Não encontrei takedown dos repositórios RSDKModding; os repositórios seguem públicos com 197 e 234 forks (API, acesso 2026-10-12) | Ausência de ação até hoje não é garantia [dedução] |

## 6. Avaliação contra a régua do `docs/PRODUCT.md` (se fosse a base do nosso repositório)

Notas pela seção 7 do `docs/PRODUCT.md`: 2 atende com o que existe ou trabalho previsível; 1 atende com trabalho grande ou
risco alto; 0 não atende ou só atende contrariando uma regra.

| Requisito | Nota | Justificativa |
|-----------|------|---------------|
| JOG-09 (comportamento igual ao Mega Drive) | 0 | Não há Sonic 3; a única versão RSDK do S3K é o remaster do Origins, com lógica fechada (seção 5) |
| EXT-01 (núcleo separado de conteúdo) | 2 | Núcleo carrega a lógica por tabela de funções e biblioteca separada; o núcleo não conhece objetos concretos (2.1) |
| EXT-03 (fase nova como dados) | 2 | Fase é só arquivos em `Data/Stages/<pasta>/`, sobrepostos por mod, editados no RetroED (2.4, 3) |
| EXT-04 (personagem como módulo isolado) | 1 | Personagens são ramos de um objeto `Player` único; personagem novo exige mod de lógica que estende o `Player` (2.5, 3) |
| EXT-05 (mecânica como objeto registrado) | 2 | `ModRegisterObject` mais variáveis editáveis tipadas; posicionável em qualquer cena pelo nome (2.2, 2.3) |
| EXT-08 (formatos abertos, versionados, validados) | 1 | Formatos documentados pela comunidade (wiki, RetroED), mas binários, sem esquema versionado nem validador com mensagem por campo [dedução] |
| REG-01 (nada da Sega) | 0 | Código decompilado de motor e jogo proprietários (seção 5) |
| REG-02 (licença compatível) | 1 | Compatível com projeto não comercial, mas licença própria, não OSI, obriga forks a herdá-la e foi concedida por quem não é dono do original [dedução] |
| REG-06 (não é emulador) | 2 | Motor nativo; nenhuma emulação de hardware |

Conclusão: corte por REG-01 e JOG-09 (nota 0 em obrigatório). Não pode ser base do produto, nem parcial.

## 7. Estratégia: INSPIRAÇÃO (o que estudar e como, sem copiar código)

Regra de estudo [dedução, proposta]: ler pela web ou API, escrever o que aprendemos como **especificação de comportamento
em pt-BR** nos nossos documentos (nunca código, nunca nomes de função copiados em bloco), e implementar do zero a partir
dessa especificação. Quem implementa não precisa ler o código RSDK; basta a especificação.

| Padrão a estudar | Onde | Para qual requisito nosso |
|------------------|------|---------------------------|
| Fronteira núcleo/lógica como tabela de funções versionada; lógica carregada como módulo separado | 2.1 | EXT-01, EXT-11 |
| Ciclo de vida de objeto com eventos separados (atualizar, desenhar, criar, carregar fase, carregar e desenhar no editor, serializar) | 2.2; wiki `GameAPI/Events` | EXT-05, EXT-12 |
| Registro por **nome** (não por número) e resolução do nome na carga da fase | 2.2 | EXT-03, EXT-05, EXT-11 |
| Variáveis editáveis declaradas pelo próprio objeto, com tipo, gravadas na fase por nome | 2.3 | EXT-05, EXT-08 (vira o esquema JSON dos parâmetros do objeto) |
| Divisão de arquivos da fase: configuração global, configuração da fase (objetos usados), colisão, arte, cena (camadas e entidades) | 2.4 | EXT-03 (a nossa versão em texto versionável) |
| Sobreposição de arquivos por pacote de conteúdo com ordem de prioridade | 2.6 | EXT-09, EXT-14 |
| Estender um objeto existente chamando o comportamento original | 2.6 (`ModRegisterObjectHook`, `Super`) | EXT-04 (alternativa ao `switch` único: cada personagem como módulo que estende uma base) |
| Menu de depuração com caixas de colisão e recarga de arquivos | 2.7 | EXT-10 |
| Editor que reaproveita as funções de editor dos próprios objetos | 2.7 | EXT-12 |
| Lição do que **não** fazer: personagens como `switch` dentro de um único objeto | 2.5 | EXT-04 |
| Lição de web: vídeo com threads exige isolamento de origem; manter o núcleo sem dependência de threads facilita hospedar | 4 | JOG-11, JOG-12 |

Sincronização com o original: não se aplica (não haverá fork). Vale acompanhar a wiki (`RSDK-Modding-Wiki`) e o
`RSDKv5-Example-Mods` só como leitura.

## 8. Evidências

Todos com acesso em 2026-10-12, lidos pela API do GitHub.

- RSDKv5: [LICENSE.md](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/LICENSE.md), [README.md](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/README.md), [FAQ.md](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/FAQ.md), [Object.hpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.hpp), [Object.cpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Object.cpp), [Scene.cpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Scene/Scene.cpp), [RetroEngine.cpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/RetroEngine.cpp), [ModAPI.cpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/Core/ModAPI.cpp), [UserCore.cpp](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/RSDKv5/RSDK/User/Core/UserCore.cpp), [build.yml](https://github.com/RSDKModding/RSDKv5-Decompilation/blob/191d7aea6c262d891244172a8609ac69fbfd7571/.github/workflows/build.yml); releases e contribuidores via API.
- Sonic Mania: [LICENSE.md](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/LICENSE.md), [README.md](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/README.md), [Game.c](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Game.c), [GameLink.h](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/GameLink.h), [PublicFunctions.c](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/PublicFunctions.c), [Player.c](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Objects/Global/Player.c), [Player.h](https://github.com/RSDKModding/Sonic-Mania-Decompilation/blob/9dc699428420d752af9767bdb13f585ee0881bc0/SonicMania/Objects/Global/Player.h).
- RSDKv4: [LICENSE.md](https://github.com/RSDKModding/RSDKv4-Decompilation/blob/a7f5195e21fdad7b75e4587e249013feeea9e6f3/LICENSE.md); RSDKv3: [LICENSE.md](https://github.com/RSDKModding/RSDKv3-Decompilation/blob/c01fc0c360e8e35e791630407ea5c7a426718e54/LICENSE.md).
- Wiki: [ModLoader.md](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/RSDKv5/Decompilation/ModLoader.md), [Sonic3K Datapack.md](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/Guides/Games/Sonic3K/Datapack.md), [S3KOEditorLink.md](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/Guides/RetroED/S3KOEditorLink.md), [HedgehogEngine2.md](https://github.com/RSDKModding/RSDK-Modding-Wiki/blob/2291e76bc9cf07df6121a89e6ce2b8ff0b8f2297/docs/Games/SonicOrigins/HedgehogEngine2.md).
- Exemplos: [RSDKv5-Example-Mods](https://github.com/RSDKModding/RSDKv5-Example-Mods/tree/01789492409be959abf0b47fdf552bd066891bb8); GameAPI: [RSDKv5-GameAPI](https://github.com/RSDKModding/RSDKv5-GameAPI/tree/929bc936f7def4ee40ad956deec3113595868c9e).
- S3KOEditorLink: [Game.c](https://github.com/RSDKModding/S3KOEditorLink/blob/ab01e60f6366ee6c1795121faee2ec67fd4b33bc/S3KOEditorLink/Game.c) [fonte antiga: 2024-07].
- RetroED: [repositório](https://github.com/RSDKModding/RetroED) (GPL-3.0 pela API).
- Web: [ant9012/Sonic-Mania-Decompilation-wasm README](https://github.com/ant9012/Sonic-Mania-Decompilation-wasm/blob/1271c2d414888636ca947985f6b2e488db864db0/README.md), [ant9012/RSDKv5-Decompilation-wasm](https://github.com/ant9012/RSDKv5-Decompilation-wasm/tree/5e9402289c1da6197ca122a26fcb873638090e65), [jdsle/RSDK README](https://github.com/jdsle/RSDK/blob/9946764c6959451830f0491dbbedd91afd81a101/README.md), [VinMannie/SonicManiaWeb](https://github.com/VinMannie/SonicManiaWeb/tree/a65682be7d79607d553f9e43685a9dbaff54fc2e) [fonte antiga: 2022-09], lista [Revolution641/SonicWASMports](https://github.com/Revolution641/SonicWASMports) [terceiros].
- Sinal paralelo (não avaliado a fundo): `MainMemory/RetroConverter` converte fases de Sonic do Mega Drive para formatos RSDK v3, v4 e v5 usando a SonLVLAPI (árvore com `SonLVLAPI.dll`, último commit 2022-02-08, sem licença) [fonte antiga: 2022-02]; `Hydropper/Sonic-3G`, "A recreation of Sonic 3 and Knuckles in RSDKv4", sem licença, último push 2022-09-03 [fonte antiga: 2022-09] (API, acesso 2026-10-12).

## 9. Pendências e perguntas

1. Não li a lógica de colisão do RSDKv5 (`Collision.cpp`) nem a do Mania; se a Gerente de Engenharia quiser comparar o
   modelo de colisão por sensores com o do Mega Drive, isso pede especificação do Pesquisador Tecnico Mega Drive, não do RSDK.
2. Não verifiquei se o Sonic 3 & Knuckles do Origins difere em física do Mega Drive; para o JOG-09 isso não muda o veredito.
3. Não há política escrita sobre contribuições com IA nos repositórios RSDKModding; se o projeto um dia quiser contribuir de
   volta (por exemplo, documentação na wiki), perguntar no Discord indicado no README.
4. Decisão para o time (Gerente de Engenharia): adotar a regra de estudo "especificação em pt-BR, implementação do zero" da
   seção 7 como prática para todo projeto marcado INSPIRAÇÃO cujo código seja derivado de software proprietário.
