# Formatos de fase e dados da Angel Island

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:289-293`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Jogo | S3&K (`sonic3k.asm`) e Sonic 3 sozinho (`s3.asm`), commit `73de97c` |
| Dono da pasta | Analista de Disassembly (`docs/specs/level/`) |

## Visão geral da arquitetura de fases

No Sonic 3 & Knuckles, os dados gráficos, de estrutura espacial e de colisão de uma fase são
organizados em uma hierarquia estrita de quatro camadas:

1. **Padrões de arte 8x8 (Tiles / Chars):**
   - Blocos elementares de 8x8 pixels em VRAM, com 4 bits por pixel (16 cores por ponto).
   - Comprimidos com Kosinski Modulado (KosM) para arte de fase e descompactados em VRAM pela fila
     de módulos (`Queue_Kos_Module` / `Process_Kos_Module_Queue`).
   - Arte complementar (monitores, anéis, sprites de chefes) usa o compressor Nemesis, processado
     via listas de carga de padrões (PLCs).

2. **Blocos 16x16 (Blocks / Metatiles):**
   - Grade de 2x2 azulejos de 8x8 pixels.
   - Cada bloco de 16x16 ocupa 8 bytes na memória de trabalho em `Block_table` (`$FF9000`), composto por
     quatro descritores de azulejo VDP de 16 bits (superior-esquerdo, superior-direito,
     inferior-esquerdo, inferior-direito).
   - O descritor de azulejo inclui prioridade alta (bit 15), linha de paleta 0 a 3 (bits 13..14),
     espelhamento vertical (bit 12), espelhamento horizontal (bit 11) e índice do azulejo em VRAM
     (bits 0..10).
   - Comprimidos com Kosinski padrão e carregados para `Block_table`.

3. **Super-blocos 128x128 (Chunks):**
   - Grade de 8x8 blocos de 16x16 pixels (total de 64 blocos por chunk).
   - Cada chunk ocupa 128 bytes (`$80`) em `RAM_start` (`$FF0000`), sendo composto por 64 palavras
     de 16 bits (uma por bloco 16x16 em ordem linha por linha).
   - A palavra de 16 bits de cada bloco dentro do chunk codifica:
     - Bits 0..9: índice do bloco de 16x16 na tabela `Block_table` (0 a 767).
     - Bit 10: espelhamento horizontal do bloco no chunk.
     - Bit 11: espelhamento vertical do bloco no chunk.
     - Bit 12: tipo de solidez para colisão primária (caminho 1).
     - Bit 13: tipo de solidez para colisão secundária (caminho 2).

4. **Malha de layout da fase (Layout):**
   - Matriz 2D de bytes representando a posição dos chunks 128x128 em dois planos independentes:
     Primeiro Plano (FG - Scroll A) e Plano de Fundo (BG - Scroll B).
   - Carregado em `Level_layout_header` (`$FF8000`) e `Level_layout_main` (`$FF8008`) a partir dos
     dados brutos descompactados da ROM.

5. **Colisão de terreno (Solids & Heightmaps):**
   - Sistema de colisão em duas camadas (primária e secundária), permitindo caminhos sobrepostos
     (loopings, pontes e caminhos alternativos).
   - Cada bloco 16x16 tem um índice de colisão que aponta para um ângulo em `AngleArray` (256 bytes)
     e um mapa de altura vertical em `HeightMaps` (16 bytes com as alturas de piso/teto para cada uma
     das 16 colunas de pixel do bloco) ou horizontal em `RotatedHeightMaps` para paredes.

6. **Objetos e Anéis:**
   - Lista sequencial de objetos dinâmicos classificados por coordenada X na ROM (`SpriteLocPtrs`),
     gerenciados em janela deslizante em torno da câmera com tabela de persistência (`Object_respawn_table`).
   - Lista sequencial de anéis com posições em 16 bits na ROM (`RingLocPtrs`), com controle de
     coleta e rotação via `Ring_consumption_table`.

7. **Paletas de cores e carregador de gráficos:**
   - Quatro linhas de 16 cores (total de 64 entradas de 16 bits no formato BGR de 9 bits do Mega Drive).
   - Tabela central `PalPoint` indexada por ID de paleta, suportando paletas normais de terra e
     paletas subaquáticas, com interpolação suave via `Pal_FadeToBlack` e interrupção horizontal (H-Int)
     para divisão de água.

## Documentos de especificação nesta pasta

- [load-block.md](file:///Users/rodolfo/sonic3-web/docs/specs/level/load-block.md): tabela `LevelLoadBlock` e rotinas de carga de arte, blocos e chunks (`LoadLevelLoadBlock`, `LoadLevelLoadBlock2`).
- [layout.md](file:///Users/rodolfo/sonic3-web/docs/specs/level/layout.md): malha de layout 128x128, limites de câmera (`Get_LevelSizeStart`, `LevelSizes`) e pontos de partida (`Start_Locations`).
- [collision.md](file:///Users/rodolfo/sonic3-web/docs/specs/level/collision.md): colisão por blocos 16x16 (`LoadSolids`), índices de solidez (`SolidIndexes`), mapas de altura e sensores de piso/parede (`FindFloor`, `FindWall`).
- [objects.md](file:///Users/rodolfo/sonic3-web/docs/specs/level/objects.md): gerenciamento de objetos e anéis por câmera (`Load_Sprites`, `Load_Rings`).
- [palettes-plc.md](file:///Users/rodolfo/sonic3-web/docs/specs/level/palettes-plc.md): paletas de cores (`LoadPalette`, `PalPoint`) e listas de padrões Nemesis (`Load_PLC`, `Offs_PLC`).
