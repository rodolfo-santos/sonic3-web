# Extensibilidade: o que é preciso entender para criar fases, personagens e mecânicas

Dono: Pesquisador Tecnico Mega Drive. Rodada 1 (discovery), adendos de 2026-10-12. Status: entregue para revisão.

Escopo: o que um desenvolvedor precisa entender, com fonte, para acrescentar ao Sonic 3 (Mega Drive)
uma fase nova, um personagem novo ou uma mecânica nova, e o que disso é limite do hardware versus
convenção do jogo que uma engine própria poderia relaxar. Segue o objetivo 2 do projeto (repositório
extensível) definido em `docs/BRIEF.md`. O caminho A (emulação) foi descartado pelo Rodolfo em
2026-10-12 (`docs/BRIEF.md`, seção Caminhos; `docs/KICKOFF.md`, Adendo 2); por isso o impacto por
caminho cobre só B, C e D.

Convenções: fato seguido de [fonte](url) (acesso 2026-10-12); "[dedução]" marca inferência minha;
"[fonte antiga: AAAA-MM]" marca fonte (ou arquivo) sem alteração há mais de 12 meses; "[terceiros]"
marca blog, fórum, agregador ou vídeo; "[data da fonte desconhecida]" quando a página não tem data.
Nenhum trecho de código da disassembly foi copiado; descrevo formatos com minhas palavras e cito
arquivo e linha.

Versões usadas (permalinks fixos):
- skdisasm (disassembly da comunidade) no commit `73de97c` de 2026-10-11:
  [github.com/sonicretro/skdisasm](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163) (acesso 2026-10-12).
- SonLVL (editor de fases da comunidade) no commit `3e57d00` de 2026-08-30:
  [github.com/sonicretro/SonLVL](https://github.com/sonicretro/SonLVL/tree/3e57d00a9be8466c363939a08dbf0f6be4e18ae9) (acesso 2026-10-12).
- Sonic 3 A.I.R. no commit `de0fd6a` de 2026-09-20:
  [github.com/Eukaryot/sonic3air](https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1) (acesso 2026-10-12).
- Fontes de hardware: BlastEm (espelho libretro, `vdp.h` alterado em 2026-07) e Genesis Plus GX
  (commit de 2026-10-06), ambos emuladores de código aberto usados aqui só como especificação; e plutiedev.com.

Limitação desta pesquisa: as wikis da Sonic Retro (info.sonicretro.org, onde fica o SCHG e o Sonic
Physics Guide) e a Sega Retro responderam HTTP 403 às nossas ferramentas em 2026-10-12 (teste com
WebFetch e curl registrado nos rascunhos da sessão). Por isso os formatos abaixo foram confirmados
diretamente no código da skdisasm e no código do SonLVL, que lê e grava esses formatos. Conferir no
SCHG fica como pergunta em aberto.

Arquivo baixado nesta pesquisa (regra 3 do brief): `Modding.pdf` do repositório do Sonic 3 A.I.R.
(documento, 44 páginas, 655.459 bytes, SHA-256 `fc0a9f1389218adc2e05d6db768d764aef0bf4b3711b1dcb143fc300ee684053`), salvo num diretório novo e
vazio do scratchpad marcado como não confiável (`untrusted_air_modding_pdf/`), lido só como PDF.
Nenhum binário foi executado.

## Sumário

- Uma fase do Sonic 3 & Knuckles é uma pilha de dados em quatro níveis (tile 8x8, bloco 16x16, chunk 128x128, layout de chunks) mais colisão, objetos, anéis, paleta, arte e rotinas de evento escritas em código por ato; todos esses dados ficam em tabelas indexadas por zona e ato (seção 1).
- Criar uma zona nova no jogo original exige acrescentar entrada em pelo menos 10 tabelas paralelas da disassembly (arte, layout, colisão, objetos, anéis, limites de câmera, rotinas de tela e de fundo, tiles animados, paletas, PLCs) e escrever as rotinas de evento em assembly 68000 (seção 1.8).
- Personagem: Sonic, Tails e Knuckles são três objetos com código próprio (`Obj_Sonic`, `Obj_Tails`, `Obj_Knuckles`), e o jogo decide o comportamento pelo campo `character_id` e pela variável global `Player_mode`, citados 129 e 193 vezes no código principal (seção 2).
- Mecânica: tudo é objeto num slot de 74 bytes ($4A), com 110 slots no total; um objeto novo precisa de código, de um ID numa lista de 256 ponteiros (que já está cheia no conjunto 1) e de entradas no layout de objetos (seção 3).
- Fixo pelo hardware: VRAM de 64 KB, 80 sprites por tela e 20 por linha em H40, 4 paletas de 16 cores com 9 bits de cor, peças de sprite de até 4x4 tiles, índice de tile de 11 bits; convenção do jogo: 110 slots, 256 chunks, 768 blocos, IDs de 1 byte, layout de até 32 linhas de chunks, 512 anéis, 64 tamanhos de colisão (tabelas nas seções 1.9, 2.6, 3.6 e 7).
- Numa reimplementação (C) quase todas as convenções podem ser relaxadas; numa decompilação com camada de hardware reescrita (D), os limites de hardware só caem se os formatos de dados que os embutem (ex.: índice de tile de 11 bits) também mudarem (seção 7).
- A skdisasm contém os dados binários do jogo (1.315 arquivos binários, cerca de 6,9 MB, incluindo dois arquivos de 2 MiB na pasta `Split/`), então ela não pode ser copiada para o repositório do projeto; os formatos e as listas de offsets servem para extrair dados da ROM do usuário em tempo de execução [dedução] (seção 4).
- O SonLVL lê e grava os formatos de layout, objetos e anéis do Sonic 3 & Knuckles e já vem configurado na skdisasm; é a ferramenta de edição de fases de fato da comunidade (seção 4).
- Sonic 3 A.I.R. (referência para o caminho B) exige a ROM do usuário, roda a lógica do jogo traduzida para uma linguagem de script própria e aceita mods de música, sprites, paletas, layouts de fases existentes, dados brutos e scripts; não aceita sprites ou animações novas e só troca layouts de atos que já existem (seção 6).
- A dedução do brief sobre o caminho A fica registrada como decidida pelo Rodolfo; resumo de contexto na seção 5.

## 1. Adicionar uma fase

### 1.1 Hierarquia dos dados de fase

- O jogo monta a fase em quatro níveis: tiles de 8x8 pixels (arte), blocos de 16x16 (4 tiles), chunks de 128x128 (8x8 blocos) e o layout, que é uma grade de IDs de chunk para o primeiro plano (FG) e para o fundo (BG). A RAM reserva $8000 bytes para definições de chunk com $80 bytes por chunk, e $1800 bytes para blocos com 8 bytes por bloco e espaço para $300 blocos ([sonic3k.constants.asm#L290-L298](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L290-L298), acesso 2026-10-12). Isso dá 256 chunks e 768 blocos por fase [dedução].
- Bloco 16x16: 4 índices de padrão de 2 bytes; cada índice tem bit de prioridade, 2 bits de paleta, flip horizontal e vertical e 11 bits de número de tile ([SonLVLAPI/DataTypes.cs#L150-L182 e #L266-L270](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/DataTypes.cs#L150-L182), acesso 2026-10-12) [fonte antiga: 2019-09]. O mesmo layout de bits aparece no comentário do campo `art_tile` da disassembly ([sonic3k.constants.asm#L13](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L13), acesso 2026-10-12).
- Chunk 128x128: 64 entradas de 2 bytes; cada entrada tem 10 bits de índice de bloco, flip horizontal e vertical, 2 bits de solidez para o caminho 1 e 2 bits para o caminho 2 ([DataTypes.cs#L502-L530](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/DataTypes.cs#L502-L530), acesso 2026-10-12) [fonte antiga: 2019-09]. 64 x 2 = $80 bytes, coerente com a RAM [dedução].
- Na skdisasm cada zona tem sua pasta com subpastas `Tiles`, `Blocks`, `Chunks`, `Layout`, `Collision`, `Object Pos`, `Ring Pos`, `Palettes`, `Animated Tiles`, `Start Location` e outras ([árvore Levels/AIZ](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/AIZ), acesso 2026-10-12).

### 1.2 Layout (primeiro plano e fundo)

- Formato, segundo o leitor do SonLVL: cabeçalho de 4 palavras (largura do FG, largura do BG, altura do FG e altura do BG, em chunks), seguido de uma tabela de ponteiros de linha (um para FG e um para BG por linha, endereços na RAM a partir de $8000) e depois as linhas, com 1 byte por chunk ([S3K/Layout.cs#L8-L26 e #L29-L68](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/S3K/Layout.cs#L8-L68), acesso 2026-10-12) [fonte antiga: 2020-03].
- A disassembly confirma: 8 bytes de cabeçalho, $40 ponteiros de linha de 1 palavra e os dados, num total de $1000 bytes copiados para a RAM por `Load_Level` a partir da tabela `LevelPtrs` ([sonic3k.constants.asm#L292-L293](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L292-L293); [sonic3k.asm#L38782](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38782); [sonic3k.asm#L200547](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200547), acesso 2026-10-12).
- Consequências: no máximo 32 linhas de chunks (4.096 pixels de altura), IDs de chunk de 1 byte e FG mais BG somando cerca de 4 KB [dedução a partir das linhas acima]. O SonLVL limita o editor a 200 x 32 chunks e 3.960 bytes ([Layout.cs#L62-L68](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/S3K/Layout.cs#L62-L68), acesso 2026-10-12). A rotina de setup da fase fixa a volta vertical da tela em $FFF ([sonic3k.asm#L102246](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L102246), acesso 2026-10-12), coerente com 4.096 pixels [dedução].
- O layout não é desenhado de uma vez: rotinas como `DrawTilesAsYouMove` e `Draw_TileRow` copiam para os planos do VDP as linhas e colunas que entram na tela ([sonic3k.asm#L102852](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L102852), [#L103212](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L103212), acesso 2026-10-12). Isso existe porque o plano do VDP tem no máximo 128 tiles de largura (ver 1.9) [dedução].

### 1.3 Colisão

- Cada bloco tem um índice de colisão primário e um secundário (dois "caminhos"), que apontam para um tile de colisão; a solidez de cada bloco dentro do chunk é definida separadamente para cada caminho (ver 1.1). `LoadSolids` escolhe os dados de colisão do ato pela tabela `SolidIndexes` e trata dois formatos de armazenamento: intercalado (primário e secundário alternados byte a byte, formato do Sonic & Knuckles) e não intercalado (secundário $600 bytes depois do primário) ([sonic3k.asm#L9575-L9600](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L9575); [sonic3k.asm#L200455](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200455), acesso 2026-10-12). O SonLVL lê os dois índices do mesmo arquivo no caso S3K ([LevelData.cs#L706-L745](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/LevelData.cs#L706-L745), acesso 2026-10-12).
- Os tiles de colisão em si são globais (não por zona): `AngleArray` (ângulo de cada tile), `HeightMaps` (alturas, para chão e teto) e `HeightMapsRot` (as mesmas formas giradas, para paredes) ([sonic3k.asm#L200439-L200447](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200439), acesso 2026-10-12). `Height Maps.bin` tem 4.096 bytes e `angles.bin` 256 bytes ([árvore Levels/Misc](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc), acesso 2026-10-12), ou seja, 256 tiles de colisão com 16 alturas de 1 byte e 1 ângulo cada [dedução]. As versões "S3" desses arquivos têm o dobro do tamanho; o motivo não foi verificado (pergunta 3).
- A troca de caminho (camada) é feita por um objeto, `Obj_PathSwap` (ID 2 nas duas listas de objetos) ([sonic3k.asm#L39739](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L39739); [Object pointers - SK Set 1.asm](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc/Object%20pointers%20-%20SK%20Set%201.asm), acesso 2026-10-12).
- As rotinas que usam esses dados: `Player_AnglePos`, `FindFloor`, `FindWall` e `SonicKnux_DoLevelCollision` ([sonic3k.asm#L18764](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L18764), [#L19223](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L19223), [#L19509](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L19509), [#L24075](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L24075), acesso 2026-10-12). Detalhes de sensores e modos de ângulo estão em `sonic3-internals.md`.

### 1.4 Objetos e anéis no layout

- Objeto: registro de 6 bytes com X (16 bits), uma palavra que junta Y (12 bits) com três flags (bit 15 "carregar em qualquer Y", bit 14 flip vertical, bit 13 flip horizontal), 1 byte de ID e 1 byte de subtipo; a lista termina com X igual a $FFFF ([S3K/Object.cs#L11-L81](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/S3K/Object.cs#L11-L81), acesso 2026-10-12) [fonte antiga: 2018-04]. A rotina do jogo que lê esse registro faz o mesmo: posiciona o objeto, copia os flips para `render_flags` e `status`, busca o código pelo ID na lista de ponteiros e guarda o subtipo e o endereço da entrada de respawn ([sonic3k.asm#L37851-L37883](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37851-L37883), acesso 2026-10-12).
- Anel: registro de 4 bytes (X e Y), lista ordenada, com um registro zerado no início e $FFFF no fim ([S3K/Ring.cs#L18-L48 e #L138](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/S3K/Ring.cs#L18-L48), acesso 2026-10-12) [fonte antiga: 2018-04]. Anéis não ocupam slot de objeto: há uma tabela de estado com 1 palavra por anel ($400 bytes) e ponteiros para o primeiro e o último anel visíveis ([sonic3k.constants.asm#L355 e #L395-L397](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L355), acesso 2026-10-12), o que limita a 512 anéis por ato [dedução].
- Ponteiros por ato: `SpriteLocPtrs` (objetos) e `RingLocPtrs` (anéis) ([sonic3k.asm#L202505](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L202505), [#L202554](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L202554), acesso 2026-10-12). Alguns atos têm versões distintas para Sonic 3 sozinho e para S3&K (ex.: `Object Pos/1-S3.bin` e `1.bin` em AIZ) ([árvore Levels/AIZ/Object Pos](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/AIZ/Object%20Pos), acesso 2026-10-12).
- Posição inicial do jogador: arquivos por personagem em `Start Location/Sonic` e `Start Location/Knuckles` de cada zona ([árvore Levels/AIZ](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/AIZ), acesso 2026-10-12).

### 1.5 Paletas e ciclos de paleta

- Paletas são carregadas por ID a partir de `PalPoint`; cada entrada da lista diz origem, destino na RAM de paleta e tamanho ([sonic3k.asm#L200654](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200654); [Palette pointers.asm, macro nas linhas 3-7](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc/Palette%20pointers.asm#L3-L7), acesso 2026-10-12). A paleta inicial de cada ato está na entrada do ato em `LevelLoadBlock` (ver 1.6).
- A RAM mantém a paleta normal, a paleta alvo (usada em fades) e uma paleta de água separada, cada uma com 4 linhas de $20 bytes ([sonic3k.constants.asm#L534-L540 e #L787-L796](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L787-L796), acesso 2026-10-12).
- Ciclos de paleta (água brilhando, luzes) ficam em `Animate_Palette` ([sonic3k.asm#L5050](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L5050), acesso 2026-10-12), e há macros para scripts de paleta ([sonic3k.macros.asm#L224-L246](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.macros.asm#L224-L246), acesso 2026-10-12).

### 1.6 Arte e carregamento

- Cada ato tem uma entrada em `LevelLoadBlock` com 2 listas de carga de padrões (PLC), 1 paleta e pares "primário" e "secundário" de arte 8x8 (Kosinski Moduled), blocos 16x16 (Kosinski) e chunks 128x128 (Kosinski); o primário é compartilhado pela zona e o secundário é do ato ([sonic3k.asm#L199530-L199545](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L199530); macro `levartptrs` em [sonic3k.macros.asm#L176-L177](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.macros.asm#L176-L177), acesso 2026-10-12).
- PLC é uma lista de pedidos "descomprima esta arte para este endereço da VRAM" ([sonic3k.macros.asm#L186-L197](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.macros.asm#L186-L197); `Offs_PLC` em [sonic3k.asm#L199596](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L199596), acesso 2026-10-12). A descompressão de Kosinski Moduled é feita em módulos de $1000 bytes ao longo de vários quadros por uma fila ([sonic3k.constants.asm#L335 e #L918-L923](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L918-L923); `Queue_Kos_Module` e `Process_Kos_Module_Queue` em [sonic3k.asm#L2690](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2690) e [#L2758](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L2758), acesso 2026-10-12). Formatos de compressão: ver `sonic3-internals.md`.
- Tiles animados (cachoeiras, engrenagens) são trocados na VRAM por rotinas e scripts por zona em `Animate_Tiles` e nas tabelas `Offs_AniFunc` e `Offs_AniPLC` ([sonic3k.asm#L53860-L53890](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L53860); macro `zoneanimdecl` em [sonic3k.macros.asm#L153-L174](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.macros.asm#L153-L174), acesso 2026-10-12).

### 1.7 Eventos de fase e câmera

- Limites iniciais da câmera por ato (X inicial e final, Y inicial e final) ficam na tabela `LevelSizes` ([sonic3k.asm#L38131](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38131), acesso 2026-10-12). Durante o jogo, os limites são variáveis de RAM com valor atual e valor alvo ([sonic3k.constants.asm#L368-L388](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L368-L388), acesso 2026-10-12).
- Cada ato tem quatro rotinas: inicialização da tela e do fundo (`LevelSetupArray`) e eventos de tela e de fundo executados a cada quadro (`LevelEventArray`), chamadas por `LevelSetup` e `ScreenEvents`; o evento de fundo é onde fica a deformação (parallax) e o desenho do BG ([sonic3k.asm#L102226-L102310](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L102226-L102310); exemplo `AIZ1_ScreenEvent` e `AIZ1_BackgroundEvent` em [#L104343](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L104343) e [#L104597](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L104597), acesso 2026-10-12). Há ainda `Do_ResizeEvents`, herdado do esquema do Sonic 2, cujo comentário registra um bug de índice que faz competição e bônus executarem rotinas de outras fases ([sonic3k.asm#L38801-L38808](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38801-L38808), acesso 2026-10-12).
- O README da skdisasm avisa que o S3&K é "heavily event-driven", com instruções codificadas fixas por fase que precisam ser consideradas em qualquer modificação e exigem conhecimento de assembly ([README.md#L85-L87](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L85-L87), acesso 2026-10-12).
- Água: alturas iniciais por ato vêm de `StartingWaterHeights` e a variação dinâmica de `DynamicWaterHeight_Index` ([sonic3k.asm#L8610-L8641](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L8610-L8641), acesso 2026-10-12). O efeito visual (troca de paleta no meio do quadro) está em `sonic3-internals.md` e `hardware.md`.

### 1.8 Tabelas por zona e ato que precisam de entrada nova

Para uma zona nova no jogo original, a lista mínima de tabelas paralelas, todas indexadas pela
combinação zona e ato (`Current_zone_and_act`) [dedução a partir das rotinas citadas]:

| Tabela | O que guarda | Onde |
|---|---|---|
| `LevelLoadBlock` | PLCs, paleta, arte 8x8, blocos, chunks | [sonic3k.asm#L199534](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L199534) |
| `LevelPtrs` | layout FG e BG | [#L200547](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200547) |
| `SolidIndexes` | índices de colisão | [#L200455](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200455) |
| `SpriteLocPtrs` | layout de objetos | [#L202505](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L202505) |
| `RingLocPtrs` | layout de anéis | [#L202554](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L202554) |
| `LevelSizes` | limites da câmera | [#L38131](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L38131) |
| `LevelSetupArray`, `LevelEventArray` | rotinas de tela e de fundo | [#L102300](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L102300) |
| `Offs_AniFunc`, `Offs_AniPLC` | tiles animados | [#L53876](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L53876) |
| `PalPoint` (via `LevelLoadBlock`) | paletas | [#L200654](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200654) |
| `Offs_PLC` | listas de arte | [#L199596](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L199596) |
| `StartingWaterHeights` e afins | água | [#L8610](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L8610) |
| lista de objetos por faixa de zona | qual conjunto de 256 objetos vale | [#L37433-L37450](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37433) |

Não verificado: tabelas de música por fase, cartões de título (`TitleCard_LevelGfx` em
[#L62462](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L62462)),
listas de debug e menus de seleção também dependem da zona [dedução; pergunta 5].

### 1.9 Fixo pelo hardware versus convenção do jogo (fases)

| Item | Fixo pelo hardware ou convenção? | Valor e fonte | Pode relaxar em C? Em D com hardware reescrito? [dedução] |
|---|---|---|---|
| VRAM de 64 KB para toda a arte visível | Hardware | `VRAM_SIZE (64*1024)` em [BlastEm vdp.h#L23](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L23) | C: sim (texturas). D: só se a camada de vídeo e o formato de `art_tile` mudarem |
| Índice de tile de 11 bits (2.048 tiles de 32 bytes) | Hardware (formato do VDP) | [sonic3k.constants.asm#L13](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L13); [DataTypes.cs#L176-L182](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/DataTypes.cs#L176-L182) | C: sim. D: exige mudar blocos, mapeamentos e objetos que guardam o índice |
| Plano de até 128 tiles de largura; combinações válidas de 32x32 até 32x128 tiles | Hardware | [plutiedev.com/vdp-registers](https://plutiedev.com/vdp-registers) [data da fonte desconhecida] | C: sim (desenhar direto do layout). D: o streaming de linhas pode virar desenho direto |
| Resolução 320x224 (H40, V28) | Hardware | [plutiedev.com/vdp-registers](https://plutiedev.com/vdp-registers) [data da fonte desconhecida] | C: sim (mas câmera e eventos assumem 320 de largura) |
| 4 paletas de 16 cores, 9 bits por cor | Hardware | `CRAM_SIZE 64` e `CRAM_BITS 0xEEE` em [BlastEm vdp.h#L17 e #L37](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L17-L37) | C: sim. D: precisa de formato de paleta novo |
| Chunk de 128x128 e bloco de 16x16 | Convenção | [sonic3k.constants.asm#L290-L298](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L290-L298) | C e D: sim, é só formato |
| 256 chunks e 768 blocos por fase | Convenção (RAM de 64 KB) | idem | C: sim. D: sim se as tabelas de RAM forem redeclaradas maiores e o ID de chunk deixar de ter 1 byte |
| Layout com até 32 linhas e cerca de 4 KB | Convenção | [sonic3k.constants.asm#L292-L293](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L292-L293) | C e D: sim, com formato novo |
| 2 caminhos de colisão, 256 tiles de colisão globais | Convenção | 1.3 | C e D: sim |
| 512 anéis e 768 entradas de respawn por ato | Convenção | [sonic3k.constants.asm#L355-L357](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L355-L357) | C e D: sim |
| ROM de até 4 MB sem mapeador | Hardware (espaço do cartucho $000000 a $3FFFFF) | [plutiedev.com/memory-map](https://plutiedev.com/memory-map) [data da fonte desconhecida] | C e D: irrelevante (dados vêm do repositório e da ROM do usuário) |

Fontes primárias desta seção: skdisasm (`sonic3k.asm`, `sonic3k.constants.asm`, `sonic3k.macros.asm`,
`README.md`), código do SonLVL (`S3K/Layout.cs`, `S3K/Object.cs`, `S3K/Ring.cs`, `DataTypes.cs`,
`LevelData.cs`), BlastEm `vdp.h`, plutiedev.com.

## 2. Adicionar um personagem

### 2.1 Como o jogo distingue Sonic, Tails e Knuckles

- Cada objeto de jogador tem o campo `character_id` (0 Sonic, 1 Tails, 2 Knuckles) ([sonic3k.constants.asm#L66](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L66), acesso 2026-10-12), e a variável global `Player_mode` vale 0 (Sonic e Tails), 1 (Sonic), 2 (Tails) ou 3 (Knuckles) ([sonic3k.constants.asm#L914](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L914), acesso 2026-10-12).
- No `sonic3k.asm` (203.832 linhas), `Player_mode` aparece em 193 linhas e `character_id` em 129 (método: `grep -c` sobre o arquivo do commit `73de97c` lido por streaming, 2026-10-12). Exemplo de ramificação dentro de código genérico: a resposta a toque testa se o jogador é o Sonic para aplicar o insta-shield ([sonic3k.asm#L20650-L20665](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L20650-L20665), acesso 2026-10-12). Um personagem novo exigiria revisar essas ramificações uma a uma [dedução].
- Os três personagens são objetos com código separado: `Obj_Sonic`, `Obj_Tails` e `Obj_Knuckles`, com habilidades próprias como `Sonic_InstaShield`, `Tails_FlyingSwimming` e `Knuckles_Glide` ([sonic3k.asm#L21888](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21888), [#L26096](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L26096), [#L30346](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L30346), [#L23508](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23508), [#L27610](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L27610), [#L30727](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L30727), acesso 2026-10-12). Os dois primeiros slots de objeto são reservados para jogador 1 e jogador 2 ([sonic3k.constants.asm#L311-L312](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L311-L312), acesso 2026-10-12).

### 2.2 Física

- Velocidade máxima, aceleração e desaceleração são variáveis de RAM (`Max_speed`, `Acceleration`, `Deceleration`) ([sonic3k.constants.asm#L669-L671](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L669-L671), acesso 2026-10-12), preenchidas na inicialização do personagem com $600, $C e $80 ([sonic3k.asm#L21950-L21952](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21950-L21952), acesso 2026-10-12). Em pixels por quadro com 8 bits de fração isso dá 6, 0,046875 e 0,5 [dedução da conversão].
- Já a força do pulo é valor imediato dentro de cada rotina de pulo: $680 normal, $800 em super e $380 debaixo d'água no Sonic ([sonic3k.asm#L23342-L23350](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L23342-L23350)), e $600 no Knuckles ([#L32494](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L32494), acesso 2026-10-12). A gravidade padrão de objetos ($38) também é imediata em `MoveSprite` ([#L36072-L36078](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36072-L36078), acesso 2026-10-12). Ou seja: parte da física é dado (RAM) e parte é constante espalhada pelo código [dedução].
- Caixa de colisão do Sonic: raio vertical $13 e horizontal 9, com valores padrão guardados no slot ([sonic3k.asm#L21940-L21943](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L21940-L21943), acesso 2026-10-12).
- Valores, sensores e diferenças entre personagens em detalhe: ver `sonic3-internals.md` (o Sonic Physics Guide estava inacessível nesta sessão).

### 2.3 Sprites: arte, mapeamentos, DPLC e animações

- Cada personagem tem arte sem compressão (ex.: `Sonic.unc` com 131.296 bytes), arquivos de mapeamento (`Map - Sonic.asm`), de DPLC (`DPLC - Sonic.asm`) e de animação (`Anim - Sonic.asm`), com variantes para Sonic 3 sozinho, competição (2P), estágio especial, snowboard e surf ([árvore General/Sprites/Sonic](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/General/Sprites/Sonic), acesso 2026-10-12). Os rótulos ficam em `ArtUnc_Sonic`, `Map_Sonic`, `PLC_Sonic`, `Map_Tails`, `Map_Knuckles` ([sonic3k.asm#L201527-L201549](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L201527-L201549), acesso 2026-10-12).
- Mapeamento: tabela de deslocamentos para quadros; cada quadro é uma lista de peças de 6 bytes (Y relativo de 1 byte com sinal, 1 byte de tamanho com largura e altura de 1 a 4 tiles, índice de padrão de 2 bytes e X relativo de 2 bytes) ([DataTypes.cs#L1251-L1370](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/DataTypes.cs#L1251-L1370), acesso 2026-10-12) [fonte antiga: 2019-09].
- DPLC (dynamic pattern load cue): para cada quadro de animação, uma lista de entradas de 2 bytes com deslocamento de 12 bits dentro da arte e quantidade de tiles menos 1 em 4 bits, ou seja, até 16 tiles por entrada ([DataTypes.cs#L1604-L1650](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/DataTypes.cs#L1604-L1650), acesso 2026-10-12) [fonte antiga: 2019-09]. É isso que permite ao personagem ter centenas de quadros sem ocupar a VRAM com todos: só os tiles do quadro atual são copiados ([dedução]; rotinas `Perform_Player_DPLC` em [sonic3k.asm#L25300](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L25300) e `Perform_DPLC` em [#L178988](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L178988), acesso 2026-10-12).
- Animação: scripts por personagem (ex.: `AniSonic` em [sonic3k.asm#L25245](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L25245)) interpretados por `Animate_Sprite` ([#L36197](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36197), acesso 2026-10-12). O formato do script não foi verificado no SCHG (pergunta 4).

### 2.4 Paleta

- Sonic e Tails compartilham uma paleta e Knuckles tem outra (`Pal_SonicTails` e `Pal_Knuckles`) ([sonic3k.asm#L200666-L200672](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L200666-L200672), acesso 2026-10-12); a paleta do personagem ocupa uma das 4 linhas de 16 cores do hardware [dedução]. O Sonic 3 A.I.R. separou as três paletas e documenta que, no jogo original, Tails divide a paleta com o Sonic ([Modding.pdf, p. 17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).

### 2.5 Interação com objetos

- O jogador testa colisão de toque contra uma lista de objetos com `TouchResponse` (seção 3.3), e cada tipo de objeto tem tratamento: monitores, inimigos, dano e especiais ([sonic3k.asm#L20646-L21198](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L20646), acesso 2026-10-12). Escudos são objetos próprios em slots fixos (`Obj_InstaShield`, `Obj_FireShield`, `Obj_LightningShield`, `Obj_BubbleShield`) ([sonic3k.asm#L34606-L34939](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L34606); slots em [sonic3k.constants.asm#L316-L329](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L316-L329), acesso 2026-10-12).
- Muitos objetos (molas, plataformas, chefes) verificam o personagem diretamente, o que explica as 129 referências a `character_id` [dedução].

### 2.6 Fixo pelo hardware versus convenção (personagens)

| Item | Hardware ou convenção? | Valor e fonte | Pode relaxar em C? Em D com hardware reescrito? [dedução] |
|---|---|---|---|
| Peça de sprite de 1x1 a 4x4 tiles (até 32x32 pixels) | Hardware | [plutiedev.com/sprite-table](https://plutiedev.com/sprite-table) [data da fonte desconhecida] | C: sim (sprite como imagem inteira). D: sim se o renderizador aceitar peças maiores e o formato de mapeamento mudar |
| 80 sprites por tela e 20 por linha em H40 (64 e 16 em H32) | Hardware | [BlastEm vdp.h#L31-L34](https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h#L31-L34); [Genesis Plus GX vdp_render.c#L48](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_render.c#L48) | C e D: sim; perde-se o comportamento original de sprites sumindo quando há excesso (decisão de fidelidade) |
| 320 pixels de sprite por linha em H40 | Hardware | [Genesis Plus GX vdp_ctrl.c#L2097](https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_ctrl.c#L2097) | Idem |
| Personagem usa 1 paleta de 16 cores (com transparência) | Hardware mais convenção | 2.4 | C: sim; o A.I.R. já usa 32 cores por personagem e 5 bits por canal ([Modding.pdf, p. 17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf)) |
| DPLC (copiar só os tiles do quadro atual) | Convenção imposta pela VRAM | 2.3 | C: desnecessário. D: pode virar operação nula se a VRAM virar textura |
| Três personagens com `character_id` 0 a 2 e `Player_mode` 0 a 3 | Convenção | 2.1 | C: registro de personagens em dados. D: exige refatorar as ramificações |
| Constantes de pulo e gravidade embutidas no código | Convenção | 2.2 | C: parâmetros por personagem. D: extrair para dados |
| Índice de quadro de sprite do personagem de 0x01 a 0xFA | Convenção do formato (ver pergunta 6) | [Modding.pdf, p. 15](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf) diz que o índice de sprite vai de 0x01 a 0xFA | C e D: sim |

Fontes primárias desta seção: skdisasm, SonLVL `DataTypes.cs`, BlastEm, Genesis Plus GX, plutiedev.com,
documentação oficial de modding do Sonic 3 A.I.R.

## 3. Adicionar uma mecânica (sistema de objetos)

### 3.1 Estrutura do slot (SST, sprite status table)

- Cada objeto ocupa $4A bytes (74) ([sonic3k.constants.asm#L113](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L113), acesso 2026-10-12). Os primeiros 4 bytes são o ponteiro do código do objeto, e há campos convencionados para flags de desenho, tamanho, prioridade, `art_tile`, mapeamentos, posição X e Y, velocidades, raios de colisão, animação, ângulo, `collision_flags`, status, subtipo, pai e endereço de respawn ([sonic3k.constants.asm#L8-L114](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L8-L114), acesso 2026-10-12). O README da skdisasm diz que o S&K mudou bastante a tabela em relação ao Sonic 2 e criou rotinas próprias para relações pai e filho ([README.md#L78-L83](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L78-L83), acesso 2026-10-12).
- A RAM de objetos tem 110 slots: jogador 1, jogador 2, um slot reservado, 90 slots dinâmicos e slots fixos de nível (bolhas, cauda do Tails, poeira, escudos, estrelas de invencibilidade) ([sonic3k.constants.asm#L310-L330](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L310-L330), acesso 2026-10-12).

### 3.2 Ciclo de vida

1. Carga: o gerenciador `Load_Sprites` escolhe a lista de ponteiros de objeto (conjunto 1 ou 2, conforme a faixa de zona), lê o layout de objetos do ato e cria os objetos que entram na faixa horizontal da câmera, marcando a entrada correspondente na tabela de respawn ([sonic3k.asm#L37433-L37460](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37433) e [#L37851-L37883](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37851-L37883); descrição da flag "Load at any Y position" em [S3K/Object.cs#L39-L41](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/S3K/Object.cs#L39-L41), acesso 2026-10-12).
2. Criação em tempo de jogo: um objeto cria outro procurando slot livre com `AllocateObject` ou `AllocateObjectAfterCurrent` ([sonic3k.asm#L37946-L37957](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37946-L37957), acesso 2026-10-12).
3. Execução: `Process_Sprites` chama o código de cada slot a cada quadro ([#L36005](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36005)); o objeto usa um contador de rotina no próprio slot (`routine`) como máquina de estados ([sonic3k.constants.asm#L20](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L20), acesso 2026-10-12).
4. Desenho: o objeto se inscreve com `Draw_Sprite` numa fila com 8 níveis de prioridade ([sonic3k.asm#L36171](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36171); [sonic3k.constants.asm#L307](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L307)), e `Render_Sprites` converte os mapeamentos em entradas da tabela de sprites do VDP ([sonic3k.asm#L36358](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36358), acesso 2026-10-12).
5. Fim: `Delete_Sprite_If_Not_In_Range` apaga o objeto quando ele sai da faixa da câmera e `Delete_Current_Sprite` libera o slot ([sonic3k.asm#L37341](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37341), [#L36148](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L36148), acesso 2026-10-12). A tabela de respawn (1 byte por objeto do layout, $300 bytes) lembra quais objetos já foram destruídos ([sonic3k.constants.asm#L357](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L357), acesso 2026-10-12); o uso exato dos bits ao apagar não foi conferido (pergunta 7).

### 3.3 Colisão objeto x jogador (toque)

- O objeto declara colisão em `collision_flags`: 2 bits de tipo e 6 bits de tamanho ([sonic3k.constants.asm#L35](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L35), acesso 2026-10-12). O tamanho indexa `Touch_Sizes`, uma tabela de pares largura e altura ([sonic3k.asm#L20747-L20749](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L20747-L20749), acesso 2026-10-12). Limite: 64 tamanhos [dedução].
- `Touch_Process` percorre a lista de objetos inscritos para colisão naquele quadro, testa sobreposição de retângulos com o jogador e despacha pelo tipo para `Touch_Monitor`, `Touch_Enemy`, `Touch_Hurt` ou `Touch_Special` ([sonic3k.asm#L20691-L20745 e #L20836-L21198](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L20691-L20745), acesso 2026-10-12). Um slot reservado existe só para limpar essa lista a cada quadro ([sonic3k.constants.asm#L313](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L313), acesso 2026-10-12).

### 3.4 Sólidos e plataformas

- Objetos sólidos chamam rotinas compartilhadas como `SolidObjectFull` (sólido por todos os lados) e `SolidObjectTop` (só por cima, plataformas) ([sonic3k.asm#L41040](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L41040), [#L41819](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L41819), acesso 2026-10-12). Exemplos para estudar: `Obj_Spring`, `Obj_Spikes`, `Obj_Monitor` ([#L47540](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L47540), [#L48965](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L48965), [#L40482](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L40482), acesso 2026-10-12).

### 3.5 Como um objeto novo seria registrado no jogo original

- Escrever a rotina do objeto, acrescentar seu ponteiro numa das duas listas de objetos e usar o índice como ID no layout de objetos. A lista "SK Set 1" já tem 256 entradas (o máximo de um ID de 1 byte) e a "SK Set 2" tem 185 ([Object pointers - SK Set 1.asm](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc/Object%20pointers%20-%20SK%20Set%201.asm); [Object pointers - SK Set 2.asm](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/Levels/Misc/Object%20pointers%20-%20SK%20Set%202.asm); contagem de linhas `dc.l` em 2026-10-12). Na prática, um objeto novo no conjunto 1 tem de reaproveitar um ID [dedução].
- Para aparecer no editor, o SonLVL usa definições de objeto em XML ou C# por zona, que a skdisasm já traz em `SonLVL INI Files` ([árvore](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/SonLVL%20INI%20Files), acesso 2026-10-12).

### 3.6 Fixo pelo hardware versus convenção (objetos)

| Item | Hardware ou convenção? | Valor e fonte | Pode relaxar em C? Em D com hardware reescrito? [dedução] |
|---|---|---|---|
| RAM principal de 64 KB | Hardware | [Copetti](https://www.copetti.org/writings/consoles/mega-drive-genesis/) [terceiros]; mapa em [plutiedev.com/memory-map](https://plutiedev.com/memory-map) | C: irrelevante. D: só importa se o código decompilado assumir endereços fixos |
| 110 slots de $4A bytes (90 dinâmicos) | Convenção (orçamento de RAM) | [sonic3k.constants.asm#L113 e #L310-L314](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L310-L314) | C: alocação dinâmica. D: sim, se os laços e a busca de slot livre deixarem de assumir o tamanho fixo (a própria busca usa uma tabela de consulta ligada ao tamanho, ver [sonic3k.asm#L37956-L37957](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.asm#L37956-L37957)) |
| ID de objeto de 1 byte (256 tipos por conjunto) | Convenção do formato | 3.5 | C e D: sim, com formato de layout novo |
| 64 tamanhos de colisão de toque, retângulos | Convenção | 3.3 | C e D: sim |
| 8 níveis de prioridade de desenho | Convenção | [sonic3k.constants.asm#L307](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L307) | C e D: sim |
| Prioridade entre sprite e plano (1 bit) | Hardware | bit de prioridade do índice de padrão, [DataTypes.cs#L152](https://github.com/sonicretro/SonLVL/blob/3e57d00a9be8466c363939a08dbf0f6be4e18ae9/SonLVLAPI/DataTypes.cs#L150-L153) | C: sim (camadas livres). D: só com renderizador novo |
| Objetos carregados por faixa horizontal da câmera | Convenção | 3.2 | C e D: sim |

Fontes primárias desta seção: skdisasm e SonLVL.

## 4. Ferramentas da comunidade e a questão dos dados binários

- SonLVL: editor de fases que lê e grava layout, objetos e anéis de S3K (seções 1.2 e 1.4) e tem projetos prontos dentro da skdisasm ([README.md#L55-L57](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L55-L57); [repositório do SonLVL](https://github.com/sonicretro/SonLVL/tree/3e57d00a9be8466c363939a08dbf0f6be4e18ae9), acesso 2026-10-12). O repositório traz também ferramentas auxiliares (ex.: `SonAni`, `SpritePlotter.NET`, `ObjectLayoutDiff`, `ObjectLayoutMerge`) ([árvore](https://github.com/sonicretro/SonLVL/tree/3e57d00a9be8466c363939a08dbf0f6be4e18ae9), acesso 2026-10-12). Não encontrei arquivo de licença no repositório (a API do GitHub não retorna licença) (pergunta 8).
- SonED2: a skdisasm traz projetos para o SonEd2 v. 11.02.24, distribuído no site do autor ([README.md#L60-L63](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L60-L63), acesso 2026-10-12). Não abri o site do SonED2.
- Flex 2 e SonMapEd (editores de mapeamento citados no pedido): não verificados nesta sessão (pergunta 9).
- O Sonic 3 A.I.R. usa o SonLVL e a skdisasm como cadeia oficial de edição de fases: o modder edita no SonLVL, que sobrescreve `Levels/<zona>/Layout`, `Object Pos` e `Ring Pos` da skdisasm, e o mod aponta para esses binários ([Modding.pdf, p. 12-13](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).

Dados binários na skdisasm (importa para a regra 1 do brief):
- O repositório tem 2.687 arquivos; 1.315 deles têm extensão de dado binário (`.bin`, `.kos`, `.kosm`, `.nem`, `.eni`, `.unc`, `.wav`), somando cerca de 6,9 MB (método: listagem da árvore do commit `73de97c` com tamanhos via `gh api .../git/trees/<sha>?recursive=1`, 2026-10-12). Exemplos: arte do Sonic sem compressão, chunks, layouts e colisão de cada fase, e 50 amostras de áudio em `.wav` ([árvore General/Sprites/Sonic/Art](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/General/Sprites/Sonic/Art); [árvore Sound/DAC](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Sound/DAC), acesso 2026-10-12).
- A pasta `Split/` tem `s3.bin` e `sk.bin` com 2.097.152 bytes cada, a ferramenta `split.exe`, o script `splitS3K.bat` e listas `s3.txt` e `sk.txt` com 502 e 810 linhas `#split` que associam faixas de offset da ROM a arquivos da árvore ([árvore Split](https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163/Split), acesso 2026-10-12). Dois arquivos de 2 MiB com esses nomes, usados como entrada do split, são muito provavelmente as ROMs originais [dedução; não baixei para confirmar].
- O README diz que o modo `Sonic3_Complete` incorpora "all necessary Sonic 3 data split from the original ROM" e que os scripts montam cópias "byte-perfect" ([README.md#L29-L49](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L29-L49), acesso 2026-10-12). Portanto a montagem não pede a ROM do usuário: os dados já estão no repositório [dedução].
- Consequência para o projeto: nenhum arquivo de dados da skdisasm pode entrar no nosso repositório. O que pode ser reaproveitado sem dado da Sega é o conhecimento dos formatos e, possivelmente, as listas de offsets (`s3.txt`, `sk.txt`) para extrair os dados da ROM do usuário no navegador [dedução]. Se as listas de offsets são reutilizáveis do ponto de vista de licença e propriedade intelectual é pergunta para o revisor de PI (pergunta 10).

Fontes primárias desta seção: README e árvore da skdisasm, repositório do SonLVL, documentação oficial do Sonic 3 A.I.R.

## 5. Nota sobre o caminho A (decidido)

O Rodolfo descartou o caminho A em 2026-10-12 (`docs/BRIEF.md`, seção Caminhos; `docs/KICKOFF.md`,
Adendo 2); a dedução do brief fica registrada como decidida e não foi pesquisada a fundo. Contexto
que já tinha fonte: o README da skdisasm avisa que modificar o S3&K exige assembly e cuidado com
eventos codificados por fase ([README.md#L85-L88](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/README.md#L85-L88), acesso 2026-10-12);
e o mecanismo de "raw data modding" do Sonic 3 A.I.R. mostra que aplicar dados binários sobre a
ROM do usuário depois de carregada é viável, mas o próprio autor o descreve como recurso para
especialistas em ROM hacking do S3&K ([Modding.pdf, p. 19-20](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).

## 6. Sonic 3 A.I.R. como referência para o caminho B

O catálogo do projeto é do Pesquisador de Benchmark; aqui fica só o que importa tecnicamente para
extensibilidade no caminho B.

### 6.1 Como separa os dados da ROM do usuário do código próprio

- Exige a ROM do S3&K do usuário: o projeto declara o arquivo `Sonic_Knuckles_wSonic3.bin`, verifica tamanho de 0x400000 bytes (4 MB) e um checksum, e cita a versão Steam como origem ([oxygenproject.json#L7-L20](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L7-L20); [ConfigurationImpl.cpp#L39-L46](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/source/sonic3air/ConfigurationImpl.cpp#L39-L46), acesso 2026-10-12). O site oficial diz que é preciso "a compatible Sonic 3 & Knuckles ROM, like the one from S3&K on Steam" ([sonic3air.org](https://sonic3air.org/), acesso 2026-10-12) [data da fonte desconhecida].
- O próprio autor descreve a ROM como "the primary data source" do jogo ([Modding.pdf, p. 19](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12). O código próprio vem em pacotes de dados (`enginedata.bin`, `gamedata.bin`, `audiodata.bin`) ([oxygenproject.json#L31-L37](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/oxygenproject.json#L31-L37), acesso 2026-10-12).
- A lógica do jogo é escrita em lemonscript (linguagem própria com compilador e runtime no repositório), executada pelo Oxygen Engine, que emula "aspects of Sega Genesis hardware" na medida necessária ([README.md#L22-L27](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L22-L27), acesso 2026-10-12). São 483 arquivos `.lemon` organizados por zona, objetos e personagem (contagem na árvore do commit `de0fd6a`, 2026-10-12). Os scripts levam anotações com o endereço da rotina original na ROM e usam os mesmos endereços de RAM do jogo (ex.: [character.lemon#L25-L42](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/scripts/maingame/character/character.lemon#L25-L42), acesso 2026-10-12), o que indica uma tradução rotina por rotina do código 68000 que preserva o modelo de memória original [dedução].
- Não há núcleo de CPU 68000 nem Z80 no repositório (busca por `m68k`, `musashi`, `68000`, `cyclone`, `z80` nos caminhos da árvore, 2026-10-12) [dedução: o código original não é executado, só traduzido]. O driver de som do Z80 foi reescrito em C++ "heavily based on the S&K sound driver disassembly" da skdisasm, e o código dos chips de som (YM2612 e SN76489) vem do Genesis Plus GX ([SoundDriver.cpp#L14-L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp#L14-L17); [README.md#L54](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L54), acesso 2026-10-12).
- Licença GPL-3.0, com aviso de que uso comercial sem consentimento da Sega é proibido ([README.md#L8-L17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L8-L17); licença via API do GitHub, acesso 2026-10-12).
- Atenção de propriedade intelectual: a pasta de documentação de modding do A.I.R. traz arquivos de layout de fase (ex.: `zone01_aiz/layout_act1.bin`, 2.123 bytes) mapeados por `levellayouts.json` ([levellayouts.json](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/modding/rawdata/levellayouts.json), acesso 2026-10-12). O tamanho é quase igual ao do layout de AIZ1 na skdisasm (2.124 bytes) [dedução: são layouts derivados do jogo original, possivelmente alterados]. Um port do A.I.R. teria de excluir esses arquivos do nosso repositório (pergunta 11).

### 6.2 Como suporta mods

- Tipos de mod suportados: música, conteúdo de fase, sprites de personagem e de HUD, paletas de personagem, dados brutos sobre a ROM e scripts ([Modding.pdf, p. 3](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12). Na versão web e no Android, mods entram como zip por um navegador de arquivos interno (mesma página).
- Estrutura: pasta com `mod.json` (metadados, ID único, versão mínima do jogo), seções opcionais `Settings`, `UsesFeatures` (ex.: botões extras, três ou quatro jogadores) e `OtherMods` (dependências, prioridade, conflitos) ([Modding.pdf, p. 4-6](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf); campos em [Mod.h#L26-L90](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/oxygenengine/source/oxygen/engine/modding/Mod.h#L26-L90), acesso 2026-10-12).
- Fases: um JSON na pasta `rawdata` aponta para binários de layout, objetos e anéis gerados pelo SonLVL, com chaves fixas no formato zona mais ato 1 ou 2, entre 13 zonas listadas ([Modding.pdf, p. 12-13](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12). Isso troca o conteúdo de atos existentes; uma zona nova não tem chave e exigiria script [dedução].
- Sprites: troca de sprites existentes por folhas BMP indexadas ou PNG mais JSON com retângulo e centro; a documentação diz que "no new sprites or animations can be added" ([Modding.pdf, p. 14-16](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).
- Paletas: até 32 cores por personagem e 5 bits por canal, contra 3 bits no original ([Modding.pdf, p. 17-18](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12). É um exemplo concreto de limite de hardware relaxado numa engine própria.
- Dados brutos: binário injetado num endereço da ROM depois de carregada (`RomInject`); o mesmo mecanismo guarda os binários de fase por chave ([Modding.pdf, p. 19-20](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12).
- Scripts: o mod declara uma função com a mesma assinatura de uma função original para substituí-la, e pode chamar a original com o prefixo `base.` ([Modding.pdf, p. 21](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf), acesso 2026-10-12). Esse é o único caminho para personagem ou mecânica nova [dedução].
- Navegador: há build web (pasta `_emscripten`) ([README.md#L32-L38](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/README.md#L32-L38), acesso 2026-10-12) e o site cita uma versão beta "for iOS and Web by Sappharad" ([sonic3air.org](https://sonic3air.org/), acesso 2026-10-12).

## 7. Impacto por caminho (B, C, D)

Tudo nesta seção é [dedução] a partir das seções anteriores, salvo onde há link.

### B: port de engine existente (referência: Sonic 3 A.I.R.)

- Fácil: sistema de mods pronto e documentado (seção 6.2); cadeia de edição de fases com SonLVL já funcionando; separação entre ROM do usuário e código próprio já resolvida (6.1); build web existente.
- Difícil: o modelo de dados é o original traduzido (endereços de RAM, slots, tabelas por zona), então as convenções das tabelas 1.9, 2.6 e 3.6 continuam valendo; fases novas e personagens novos não têm suporte direto (só troca de atos existentes e de sprites existentes); a extensão passa por lemonscript, linguagem própria do projeto; GPL-3.0 contamina o nosso repositório se o código for incorporado; arquivos derivados do jogo na pasta de documentação precisam ser excluídos (6.1).

### C: reimplementação própria

- Fácil: definir formatos próprios e registros em dados (fases, personagens e objetos como módulos isolados, como pede o objetivo 2 no `docs/BRIEF.md`); relaxar quase todas as convenções (slots, IDs de 1 byte, tamanho de layout, 256 chunks) e boa parte dos limites de hardware (VRAM, paletas, sprites por linha); importar o conteúdo original da ROM do usuário com leitores dos formatos documentados aqui (layout, chunk, bloco, mapeamento, DPLC, objetos, anéis) e, se for útil, aceitar os mesmos formatos do SonLVL como formato de troca para usar o SonLVL como editor.
- Difícil: reescrever as rotinas de evento por ato (quatro por ato, seção 1.7), as cerca de 440 entradas das duas listas de objetos, com repetições (seção 3.5, pergunta 13) e a física com fidelidade; decidir caso a caso se o limite de hardware relaxado muda o comportamento original (ex.: sprites que somem com excesso por linha).

### D: decompilação para C legível, com a camada de hardware reescrita como código próprio

- O que a extensibilidade exige: (1) trocar as tabelas paralelas por zona e ato (seção 1.8) por um registro de fases em dados, senão cada zona nova mexe em mais de 10 lugares do código; (2) trocar `character_id` e `Player_mode` (322 linhas somadas) por uma interface de personagem; (3) trocar as listas fixas de 256 ponteiros de objeto por um registro com IDs maiores; (4) definir uma API entre o jogo decompilado e a nova camada de vídeo e som (lista de sprites com mapeamentos, planos, paletas, scroll por linha, filas de DMA e PLC) que não exponha VRAM de 64 KB nem índice de tile de 11 bits; (5) extrair as constantes de física espalhadas para dados.
- Fácil: fidelidade de comportamento (o código é o original); os dados continuam nos formatos originais, então o SonLVL serve de editor sem adaptação.
- Difícil: os limites de hardware estão embutidos nos formatos de dados (ex.: `art_tile`, mapeamentos, blocos), então relaxá-los exige mudar formatos e código juntos; sem os passos (1) a (4), o C decompilado herda a mesma rigidez do assembly e a extensão vira "ROM hacking em C".

### Tabela consolidada: o que cada caminho deixa relaxar

| Limite | Origem | B (A.I.R. hoje) | C | D com hardware reescrito |
|---|---|---|---|---|
| VRAM 64 KB, tile de 11 bits | Hardware | Não documentado (pergunta 12) | Sim | Só mudando formatos |
| 80 sprites e 20 por linha | Hardware | Não verificado | Sim | Sim, na camada nova |
| 4 paletas de 16 cores, 9 bits | Hardware | Parcial: personagens com 32 cores e 15 bits ([Modding.pdf, p. 17](https://github.com/Eukaryot/sonic3air/blob/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1/Oxygen/sonic3air/_master_image_template/doc/Modding.pdf)) | Sim | Sim, com formato novo |
| 110 slots de objeto | Convenção | Não (mesmo modelo de RAM) | Sim | Sim, com refatoração |
| IDs de 1 byte (chunk, objeto) | Convenção | Não | Sim | Com formato novo |
| Zona nova | Convenção (tabelas) | Só via script | Sim | Exige registro de fases |
| Personagem novo com animações novas | Convenção | Não (só troca de sprites) | Sim | Exige interface de personagem |

## 8. Perguntas em aberto

1. Conferir no SCHG da Sonic Retro (inacessível nesta sessão, HTTP 403) os formatos descritos a partir do SonLVL e da disassembly: layout, objetos, anéis, chunk, bloco, mapeamento e DPLC.
2. Confirmar se a conversão "valor / 256 = pixels por quadro" vale para todas as velocidades citadas (Sonic Physics Guide).
3. Por que `Height Maps S3.bin` e `Angles S3.bin` têm o dobro do tamanho das versões S&K?
4. Qual o formato exato dos scripts de animação (`Anim - Sonic.asm`) e quais comandos especiais existem?
5. Lista completa de tabelas dependentes de zona (música, cartão de título, debug, menus, competição) para fechar o checklist da seção 1.8.
6. O limite de 0x01 a 0xFA quadros de sprite por personagem citado pelo A.I.R. é do formato original ou só do A.I.R.?
7. Como exatamente os bits da tabela de respawn são usados ao destruir e ao descarregar um objeto?
8. Qual a licença do SonLVL? Sem arquivo de licença, reaproveitar código dele no projeto não é seguro; ler e citar formatos é.
9. Flex 2 e SonMapEd existem, estão ativos e leem os formatos do S3K? Vale avaliar como editores de mapeamento e DPLC.
10. As listas de offsets `Split/s3.txt` e `Split/sk.txt` (sem dado da Sega) podem ser reutilizadas para extrair dados da ROM do usuário? Pergunta para o revisor de propriedade intelectual.
11. Quais arquivos do repositório do Sonic 3 A.I.R. são derivados do jogo original (layouts em `doc/modding/rawdata`, folhas de sprite em `doc/modding/sprites`, dados em `data`) e teriam de ficar fora de um port?
12. O Oxygen Engine mantém o limite de VRAM e de sprites por linha do hardware ou o relaxa? (O changelog citado em agregador menciona remoção de limite de sprites; não verificado em fonte oficial.)
13. Quantas das cerca de 440 entradas de objeto das duas listas são o mesmo objeto repetido (ex.: `Obj_Ring` aparece mais de uma vez) e quantas rotinas distintas de objeto existem de fato?
14. Limite de anéis por ato: 512 (seções 1.4 e 1.9, deduzido da tabela de estado de $400 bytes com 1 palavra por anel, [sonic3k.constants.asm#L355](https://github.com/sonicretro/skdisasm/blob/73de97c6b55055bcb8089c1d55d006b02136f163/sonic3k.constants.asm#L355), acesso 2026-10-12) ou 511, como diz `sonic3-internals.md` seção 5 a partir da [SCHG: Level Editing](https://web.archive.org/web/20250319093529/https://info.sonicretro.org/SCHG:Sonic_the_Hedgehog_3_%26_Knuckles/Level_Editing) (acesso 2026-10-12) [fonte antiga: 2020-03]? A entrada zerada no início da lista pode explicar 511 [dedução]; confirmar na rotina que carrega os anéis antes de fixar o limite num formato próprio.

## 9. Referências

Repositórios (permalinks fixos, acesso 2026-10-12):
- skdisasm, commit `73de97c` (2026-10-11): https://github.com/sonicretro/skdisasm/tree/73de97c6b55055bcb8089c1d55d006b02136f163 ; arquivos citados: `sonic3k.asm`, `sonic3k.constants.asm`, `sonic3k.macros.asm`, `README.md`, `Levels/Misc/Object pointers - SK Set 1.asm`, `Levels/Misc/Object pointers - SK Set 2.asm`, `Levels/Misc/Palette pointers.asm`, pastas `Levels/`, `General/Sprites/`, `Sound/DAC`, `Split/`, `SonLVL INI Files/`.
- SonLVL, commit `3e57d00` (2026-08-30): https://github.com/sonicretro/SonLVL/tree/3e57d00a9be8466c363939a08dbf0f6be4e18ae9 ; `SonLVLAPI/S3K/Layout.cs` [fonte antiga: 2020-03], `SonLVLAPI/S3K/Object.cs` [fonte antiga: 2018-04], `SonLVLAPI/S3K/Ring.cs` [fonte antiga: 2018-04], `SonLVLAPI/DataTypes.cs` [fonte antiga: 2019-09], `SonLVLAPI/LevelData.cs`.
- Sonic 3 A.I.R., commit `de0fd6a` (2026-09-20): https://github.com/Eukaryot/sonic3air/tree/de0fd6a7c07b399c9a612cb7cb8d61b54cb339d1 ; `README.md`, `Oxygen/sonic3air/oxygenproject.json`, `Oxygen/sonic3air/source/sonic3air/ConfigurationImpl.cpp`, `Oxygen/oxygenengine/source/oxygen/engine/modding/Mod.h`, `Oxygen/oxygenengine/source/oxygen/simulation/sound/SoundDriver.cpp`, `Oxygen/sonic3air/scripts/maingame/character/character.lemon`, `Oxygen/sonic3air/_master_image_template/doc/Modding.pdf` (última alteração 2026-02-21), `Oxygen/sonic3air/_master_image_template/doc/modding/rawdata/levellayouts.json`.
- BlastEm (espelho libretro), `vdp.h` no commit `ab74365`: https://github.com/libretro/blastem/blob/ab743653ed110eeb7b1fe64d00cc5f9279c2bfec/vdp.h
- Genesis Plus GX, commit `49c5847` (2026-10-06): https://github.com/ekeeke/Genesis-Plus-GX/blob/49c584764893b0505ac7f768a754f97330fa4392/core/vdp_render.c e `core/vdp_ctrl.c`.

Páginas (acesso 2026-10-12):
- plutiedev.com: https://plutiedev.com/vdp-registers , https://plutiedev.com/memory-map , https://plutiedev.com/sprite-table [data da fonte desconhecida].
- Site oficial do Sonic 3 A.I.R.: https://sonic3air.org/ [data da fonte desconhecida].
- Copetti, "Mega Drive / Genesis Architecture": https://www.copetti.org/writings/consoles/mega-drive-genesis/ [terceiros].

Documentos do projeto: `docs/BRIEF.md` e `docs/KICKOFF.md` (adendos de 2026-10-12); demais arquivos
de pesquisa em `docs/research/` (`hardware.md`, `sonic3-internals.md`, `web-platform.md`).
