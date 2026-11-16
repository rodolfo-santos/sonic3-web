# Arte, mapeamentos de sprite, DPLC e animação do Sonic: `ArtUnc_Sonic`, `Map_Sonic`, `PLC_Sonic`, `Sonic_Load_PLC`, `Animate_Sonic`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) (`docs/KICKOFF.md:172`, `docs/specs/INDEX.md:299`) |
| Status | implementada (revisada e aprovada pela Gerente de Engenharia em 2026-11-16) |
| Autor e data | Analista de Disassembly, 2026-11-02 |
| Subsistema | jogador (arte 8x8, mapeamentos de peças de sprite, DPLC e máquina de animação) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar os dados gráficos e o pipeline de renderização e animação do Sonic na ROM combinada de 4 MiB do Sonic 3 & Knuckles:
1. Endereços exatos na ROM de 4 MiB para os azulejos 8x8 descomprimidos (`ArtUnc_Sonic` e `ArtUnc_Sonic_Extra`), a tabela de mapeamentos de peças de sprite (`Map_Sonic` / `Map_SuperSonic`) e a tabela de listas dinâmicas de carga de padrões (`PLC_Sonic` / `DPLC_Sonic`).
2. Formato binário exato das entradas de `Map_Sonic` e `PLC_Sonic` (`DPLC_Sonic`) no S3&K, bem como o algoritmo de carregamento sob demanda em VRAM (`Sonic_Load_PLC`) e composição de sub-sprites (`Draw_Sprite`).
3. Catálogo dos índices de quadro (`mapping_frame`) e scripts de animação (`AniSonic` / `Animate_Sonic`), incluindo em pé, caminhando (1..8 nos 4 bancos de inclinação), correndo (1..4 nos 4 bancos de inclinação), rolando/pulando (1..5), freando, agachado, olhando para cima, empurrando, Spin Dash, ferido e derrotado.

## Fontes da disassembly

- `sonic3k.asm:24773-25242@73de97c` — `Animate_Sonic`, `Sonic_Ani_Walk_Run`, `Sonic_Ani_Roll`, `Sonic_Ani_Push`, `Sonic_Ani_Slope`.
- `sonic3k.asm:25251-25294@73de97c` — `Sonic_Load_PLC` (transferência via DMA de `ArtUnc_Sonic` para `ArtTile_Player_1` usando `PLC_Sonic`).
- `sonic3k.asm:16310-16420@73de97c` — `Draw_Sprite` e composição na tabela de atributos de sprite (`Sprite_table_buffer`).
- `sonic3k.asm:201527-201543@73de97c` — inclusão de `ArtUnc_Sonic`, `ArtUnc_Sonic_Extra`, `Map_Sonic` e `PLC_Sonic` na metade S&K da ROM.
- `General/Sprites/Sonic/Anim - Sonic.asm:1-120@73de97c` — tabela `AniSonic` e scripts de animação `SonAni_*`.
- `General/Sprites/Sonic/Map - Sonic.asm:1-600@73de97c` — tabela `Map_Sonic`, `Map_SuperSonic` e listas de peças de sprite.
- `General/Sprites/Sonic/DPLC - Sonic.asm:1-600@73de97c` — tabela `PLC_Sonic` (`DPLC_Sonic`), `PLC_SuperSonic` e listas de requisições de azulejos.
- `s3.asm:118393-118406@73de97c` — duplicata de `ArtUnc_Sonic`, `Map_Sonic` (`Map - Sonic S3.asm`) e `PLC_Sonic` (`DPLC - Sonic S3.asm`) na metade Sonic 3 da ROM.
- `Split/sk.txt:476-484@73de97c` e `Split/s3.txt:431-438@73de97c` — intervalos de bytes exatos na imagem de 4 MiB.
- Data de acesso: 2026-11-02.

## Entradas

- Estado do objeto do jogador 1 (`Player_1`, `$FFB000`, conforme `docs/specs/RAM_MAP.md`):
  - `player_mappings` (`$FFB00C`, 32 bits): ponteiro na ROM para a tabela de mapeamento ativa (`Map_Sonic` = `$146620` ou `Map_SuperSonic` = `$146816`).
  - `player_x_pos` (`$FFB010`, 16 bits na palavra inteira superior) e `player_y_pos` (`$FFB014`, 16 bits na palavra inteira superior).
  - `player_ground_vel` (`$FFB01C`, 16 bits com sinal em ponto fixo 8.8).
  - `player_anim` (`$FFB020`, 8 bits sem sinal): identificador da animação atual (`0x00`..`0x20`).
  - `player_prev_anim` (`$FFB021`, 8 bits sem sinal): detector de mudança de animação.
  - `player_mapping_frame` (`$FFB022`, 8 bits sem sinal): índice do quadro gráfico atual (`0x00`..`0xFA`).
  - `player_anim_frame` (`$FFB023`, 8 bits sem sinal): cursor do passo atual dentro do script de `AniSonic`.
  - `player_anim_frame_timer` (`$FFB024`, 8 bits com sinal): contador regressivo de quadros até avançar `player_anim_frame`.
  - `player_angle` (`$FFB026`, 8 bits): ângulo da superfície (`0x00`..`0xFF`).
  - `player_status` (`$FFB02A`, 8 bits): bit 0 = orientação horizontal (`0` = direita, `1` = esquerda), bit 1 = no ar, bit 2 = rolando, bit 5 = empurrando.
  - `player_flip_type` (`$FFB02B`, 8 bits) e `player_flip_angle` (`$FFB027`, 8 bits): controle de cambalhota 3D em rampas/parafusos (`0` em locomoção normal).
- `Super_Sonic_Knux_flag` (`$FFFFB9`, 8 bits): `0` para Sonic normal, não-zero para Super/Hyper Sonic.
- `Player_prev_frame` (`$FFF766`, 8 bits): último `player_mapping_frame` carregado via DPLC em VRAM.

## Saídas e efeitos

- `player_mapping_frame` (`$FFB022`), `player_anim_frame` (`$FFB023`), `player_anim_frame_timer` (`$FFB024`), `player_prev_anim` (`$FFB021`) e bit 0 de `player_render_flags` (`$FFB004`): atualizados por `Animate_Sonic`.
- VRAM a partir do azulejo `ArtTile_Player_1` (`$0680`, endereço de byte em VRAM `$D000`): preenchida por `Sonic_Load_PLC` com os azulejos 8x8 de `ArtUnc_Sonic` exigidos por `player_mapping_frame`, atualizando `Player_prev_frame` (`$FFF766`).
- `Sprite_table_buffer` (`$FFF800`): preenchido por `Draw_Sprite` com as entradas de 8 bytes do VDP correspondentes às peças de `Map_Sonic[player_mapping_frame]`.

## Endereços na ROM de 4 MiB e constantes

- `ArtUnc_Sonic` (azulejos 8x8 de arte do Sonic na metade S&K): endereço inicial `$100000`, endereço final `$1200DF`, tamanho `$200E0` bytes (`131296` bytes = `4103` azulejos 8x8 descomprimidos em 4bpp, `32` bytes por azulejo; `sonic3k.asm:201527-201528@73de97c`, `Split/sk.txt:476@73de97c`).
- Duplicata de `ArtUnc_Sonic` na metade Sonic 3 da ROM: endereço inicial `$300000`, endereço final `$3200DF`, tamanho `$200E0` bytes (`131296` bytes idênticos; `s3.asm:118393-118394@73de97c`, `Split/s3.txt:431@73de97c`).
- `ArtUnc_Sonic_Extra` (azulejos extras para quadros `mapping_frame >= $DA`): tamanho `$03CA0` bytes (`15520` bytes = `485` azulejos 8x8; `sonic3k.asm:25274@73de97c`, `sonic3k.asm:201533-201534@73de97c`, `Split/sk.txt:479@73de97c`).
- `Map_Sonic` (tabela de mapeamentos de sprite do Sonic no S3&K): endereço inicial `$146620`, endereço final do bloco completo `$148181`, tamanho total `$01B62` bytes (`7010` bytes; `sonic3k.asm:201540-201541@73de97c`, `General/Sprites/Sonic/Map - Sonic.asm:1-254@73de97c`, `Split/sk.txt:483@73de97c`).
- `Map_SuperSonic` (subtabela de ponteiros de Super Sonic dentro do bloco `Map_Sonic`): endereço inicial `$146816` (`$146620 + 251 * 2`; `General/Sprites/Sonic/Map - Sonic.asm:253@73de97c`).
- Início das listas de peças de `Map_Sonic` (quadro `0` vazio): endereço `$146A0C` (`$146620 + 502 * 2`; `General/Sprites/Sonic/Map - Sonic.asm:505@73de97c`).
- `PLC_Sonic` / `DPLC_Sonic` (tabela de Dynamic Pattern Load Cues do Sonic no S3&K): endereço inicial `$148182`, endereço final do bloco completo `$148EB7`, tamanho total `$00D36` bytes (`3382` bytes; `sonic3k.asm:201542-201543@73de97c`, `General/Sprites/Sonic/DPLC - Sonic.asm:1-254@73de97c`, `Split/sk.txt:484@73de97c`).
- `PLC_SuperSonic` (subtabela de ponteiros de DPLC de Super Sonic dentro do bloco `PLC_Sonic`): endereço inicial `$148378` (`$148182 + 251 * 2`; `General/Sprites/Sonic/DPLC - Sonic.asm:253@73de97c`).
- Início das listas de requisições de `PLC_Sonic` (quadro `0` vazio): endereço `$14856E` (`$148182 + 502 * 2`; `General/Sprites/Sonic/DPLC - Sonic.asm:505@73de97c`).
- Quantidade de entradas na tabela de cabeçalho de `Map_Sonic` e `PLC_Sonic`: `251` quadros (`$FB` palavras de 16 bits = `502` bytes = `$01F6` bytes para Sonic normal, seguidas de `251` palavras de 16 bits para Super Sonic; `General/Sprites/Sonic/Map - Sonic.asm:1-504@73de97c`).
- `ArtTile_Player_1` (azulejo base do Sonic na VRAM): índice de azulejo `$0680` (`1664` em decimal), correspondente ao endereço de byte `$D000` na VRAM (`$0680 * 32`; `sonic3k.constants.asm:598@73de97c`, `sonic3k.asm:25268@73de97c`).
- Limiar de troca para `ArtUnc_Sonic_Extra`: quadro `$DA` (`218` em decimal; `sonic3k.asm:25270@73de97c`).
- `AniSonic` (tabela de ponteiros relativos de 16 bits e scripts de animação do Sonic na ROM de 4 MiB): endereço inicial `$012AA6` (`76454` em decimal; `sonic3k.asm:25245@73de97c`, `General/Sprites/Sonic/Anim - Sonic.asm:1-80@73de97c`). Contém `36` entradas de 16 bits (`72` bytes de deslocamentos relativos ao início da tabela, `$0000..$0023`), seguidas imediatamente pelos scripts `AniSonic00..AniSonic23`.

## Formato binário de `Map_Sonic`, `PLC_Sonic` (`DPLC_Sonic`) e `ArtUnc_Sonic`

### 1. Formato dos azulejos 8x8 em `ArtUnc_Sonic` (`$100000`)

- Cada azulejo 8x8 ocupa exatamente `32` bytes (`$20` bytes) em formato planar/packed 4bpp do VDP do Mega Drive:
  - São 8 linhas verticais consecutivas (`y = 0..7`), cada uma ocupando `4` bytes (`8` pixels horizontais, 4 bits por pixel em ordem big-endian de nibble: o nibble alto `bits 7..4` do byte é o pixel par à esquerda e o nibble baixo `bits 3..0` é o pixel ímpar à direita).
  - O valor `0` do nibble é transparente; valores `1..15` indexam a linha de paleta selecionada pela peça de sprite (para o Sonic normal, a Linha 0 da CRAM em `Normal_palette`, `$FFFC00..$FFFC1F`).

### 2. Formato binário de `Map_Sonic` (`$146620`)

1. **Tabela de deslocamentos de 16 bits (`$146620..$146815` para Sonic, `$146816..$146A0B` para Super Sonic):**
   - Para um índice de quadro `frame` (`0 <= frame <= 250`), lê-se a palavra de 16 bits big-endian em `table_base + (frame * 2)`, onde `table_base = $146620` (ou `$146816` para Super Sonic).
   - O endereço na ROM da definição do quadro é `frame_addr = table_base + offset_u16` (`sonic3k.asm:16316-16318@73de97c`, `General/Sprites/Sonic/Map - Sonic.asm:2-252@73de97c`).
2. **Cabeçalho do quadro e lista de peças (em `frame_addr`):**
   - **Palavra `+$00` (`uint16_be` `piece_count`):** quantidade exata de peças de sprite que compõem o quadro (`0` para o quadro `$00` invisível; `1..N` para os demais quadros). Em S3&K, a rotina de desenho lê essa palavra e decrementa uma unidade antes do teste de término (`sonic3k.asm:16319@73de97c`), portanto o valor gravado na ROM é a **contagem real de peças** (`piece_count`), e não `piece_count - 1`.
   - **Lista de `piece_count` peças de 6 bytes cada (`+$02` em diante, `6` bytes por peça):**

| Deslocamento na peça | Tipo | Campo | Descrição |
|----------------------|------|-------|-----------|
| `+$00` | `int8` (com sinal) | `y_offset` | Deslocamento vertical em pixels relativo a `player_y_pos` (canto superior da peça quando não invertida). |
| `+$01` | `uint8` | `size` | Tamanho da peça no formato VDP: bits `3..2` = `largura_em_tiles - 1` (`0..3` -> `1..4` azulejos = `8..32` px); bits `1..0` = `altura_em_tiles - 1` (`0..3` -> `1..4` azulejos = `8..32` px). |
| `+$02..+$03` | `uint16_be` | `tile_word` | Atributos e deslocamento de azulejo: bit `15` = prioridade, bits `14..13` = linha de paleta (`0..3`), bit `12` = V-flip, bit `11` = H-flip, bits `10..0` = índice de azulejo relativo a `player_art_tile` (`$0680`). |
| `+$04..+$05` | `int16_be` (com sinal) | `x_offset` | Deslocamento horizontal em pixels relativo a `player_x_pos` (canto esquerdo da peça quando não invertida). |

3. **Ordem de leitura dos azulejos dentro de uma peça multi-tile (coluna-maior / column-major do VDP):**
   - Uma peça de largura $W \in \{1..4\}$ azulejos e altura $H \in \{1..4\}$ azulejos cujo índice inicial é $T_0$ consome $W \times H$ azulejos consecutivos em VRAM na **ordem vertical (coluna por coluna)**:
   - Para a coluna de azulejos $c \in \{0..W-1\}$ e linha de azulejos $r \in \{0..H-1\}$ (antes de aplicar H-flip/V-flip da peça), o azulejo exibido é $T_0 + (c \times H) + r$.

### 3. Formato binário de `PLC_Sonic` / `DPLC_Sonic` (`$148182`) e algoritmo `Sonic_Load_PLC` (`sonic3k.asm:25251-25294@73de97c`)

Como os `4103` azulejos de `ArtUnc_Sonic` não cabem simultaneamente na VRAM, cada quadro `frame` possui uma lista em `PLC_Sonic` indicando quais fatias de `ArtUnc_Sonic` devem ser copiadas para a área fixa do jogador em VRAM (`ArtTile_Player_1 = $0680`, byte `$D000`):

1. **Verificação de cache (`sonic3k.asm:25252-25255@73de97c`):**
   - Ler `frame = player_mapping_frame` (`0..250`).
   - Se `frame == Player_prev_frame`, retornar imediatamente (os azulejos deste quadro já estão na VRAM em `$0680`).
   - Atualizar `Player_prev_frame = frame`.
2. **Localização da lista DPLC (`sonic3k.asm:25256-25264@73de97c`):**
   - Selecionar `plc_base = $148182` (`PLC_Sonic`), ou `plc_base = $148378` (`PLC_SuperSonic`) se `Super_Sonic_Knux_flag != 0`.
   - Ler o deslocamento de 16 bits sem sinal: `offset_u16 = readU16BE(plc_base + frame * 2)`.
   - Calcular `list_addr = plc_base + offset_u16`.
3. **Leitura da contagem de requisições (`sonic3k.asm:25265-25267@73de97c`):**
   - Ler `entry_count = readU16BE(list_addr)` e avançar `list_addr += 2`.
   - Em S3&K, `Sonic_Load_PLC` decrementa uma unidade e testa sinal negativo antes do laço (`sonic3k.asm:25266@73de97c`): portanto, `entry_count` é a **contagem real de entradas** (`0` para quadro vazio, `1..N` para quadros visíveis), diferente do formato de `Offs_PLC` de fase.
4. **Decodificação de cada entrada de 16 bits e cópia para VRAM (`sonic3k.asm:25268-25293@73de97c`):**
   - Inicializar o cursor de destino em VRAM `vram_dest_tile = $0680` (`ArtTile_Player_1`, endereço de byte `$D000`).
   - Selecionar a base de arte na ROM: `art_base = $100000` (`ArtUnc_Sonic`) para `frame < $DA` (`218`). (Se `frame >= $DA`, o jogo seleciona `ArtUnc_Sonic_Extra`).
   - Para cada uma das `entry_count` palavras de 16 bits big-endian `req = readU16BE(list_addr)`:
     - `num_tiles = ((req >> 12) & $0F) + 1` (quantidade de azulejos 8x8 a copiar: `1` a `16` azulejos, ou seja, `32` a `512` bytes).
     - `start_tile = req & $0FFF` (índice do azulejo inicial em `ArtUnc_Sonic`: `0` a `4095`).
     - Endereço de origem na ROM: `rom_src_addr = art_base + (start_tile * 32)`.
     - Copiar `num_tiles * 32` bytes de `rom_src_addr` para a VRAM a partir do azulejo `vram_dest_tile`.
     - Avançar o cursor de destino: `vram_dest_tile += num_tiles`.
   - **Nota para renderizadores em software/WebGL sem VRAM intermediária:** em vez de copiar para um buffer VRAM em `$0680`, o renderizador pode montar um vetor virtual de azulejos `player_vram_tiles[0..K-1]` concatenando na ordem exata as fatias `(start_tile .. start_tile + num_tiles - 1)` da lista `PLC_Sonic[frame]`; cada peça de `Map_Sonic[frame]` cujo `tile_word & $07FF` vale `rel_tile` lerá os azulejos `player_vram_tiles[rel_tile .. rel_tile + W*H - 1]`.

### 4. Composição e espelhamento das peças na tela (`Draw_Sprite`, `sonic3k.asm:16310-16420@73de97c`)

Para desenhar o quadro `frame` na posição de tela `(screen_x = player_x_pos - Camera_X_pos, screen_y = player_y_pos - Camera_Y_pos)`:
1. Determinar os flags de espelhamento do objeto a partir de `player_render_flags` (`$FFB004`):
   - `obj_h_flip = (player_render_flags & $01) != 0` (em `Animate_Sonic`, o bit 0 de `player_render_flags` é sincronizado com o bit 0 de `player_status`, onde `1` = olhando para a esquerda).
   - `obj_v_flip = (player_render_flags & $02) != 0`.
2. Para cada peça de 6 bytes `(y_offset, size, tile_word, x_offset)` de `Map_Sonic[frame]`:
   - Largura em pixels: `width_px = (((size >> 2) & 3) + 1) * 8`.
   - Altura em pixels: `height_px = ((size & 3) + 1) * 8`.
   - Se `obj_h_flip == false`:
     - `piece_x = screen_x + x_offset`.
     - `effective_h_flip = ((tile_word >> 11) & 1) != 0`.
   - Se `obj_h_flip == true`:
     - `piece_x = screen_x - x_offset - width_px` (`sonic3k.asm:16364-16368@73de97c`: nega a coordenada horizontal e subtrai a largura da peça).
     - `effective_h_flip = (((tile_word >> 11) & 1) ^ 1) != 0` (`sonic3k.asm:16370@73de97c`: inverte o bit 11 de espelhamento horizontal).
   - Se `obj_v_flip == false`:
     - `piece_y = screen_y + y_offset`.
     - `effective_v_flip = ((tile_word >> 12) & 1) != 0`.
   - Se `obj_v_flip == true`:
     - `piece_y = screen_y - y_offset - height_px` (`sonic3k.asm:16390-16394@73de97c`: nega a coordenada vertical e subtrai a altura da peça).
     - `effective_v_flip = (((tile_word >> 12) & 1) ^ 1) != 0` (`sonic3k.asm:16396@73de97c`: inverte o bit 12 de espelhamento vertical).

## Catálogo de quadros (`mapping_frame`) e animações (`AniSonic`)

### 1. Índices de quadro principais em `Map_Sonic` e `PLC_Sonic` (`General/Sprites/Sonic/Anim - Sonic.asm:1-120@73de97c`)

| Estado / Pose | Índices de `mapping_frame` (hex) | Índices (decimal) | Observações e bancos de inclinação |
|---------------|----------------------------------|-------------------|------------------------------------|
| Invisível / em branco | `$00` | `0` | `0` peças em `Map_Sonic`, `0` entradas em `PLC_Sonic`. |
| **Caminhando 1..8 (horizontal, $0^\circ$)** | `$01..$08` | `1..8` | Ciclo de 8 quadros (`SonAni_Walk`: `$07, $08` seguidos de `$01` até `$06`). |
| Caminhando 1..8 (rampa diagonal $45^\circ$) | `$09..$10` | `9..16` | Mesma sequência somando `+$08` ao quadro base (`Sonic_Ani_Slope`). |
| Caminhando 1..8 (parede vertical $90^\circ$) | `$11..$18` | `17..24` | Mesma sequência somando `+$10` ao quadro base. |
| Caminhando 1..8 (teto diagonal $135^\circ$) | `$19..$20` | `25..32` | Mesma sequência somando `+$18` ao quadro base. |
| **Correndo 1..4 (horizontal, $0^\circ$)** | `$21..$24` | `33..36` | Ciclo de 4 quadros (`SonAni_Run`: `$21..$24` para velocidade no solo de pelo menos `$0600`). |
| Correndo 1..4 (rampa diagonal $45^\circ$) | `$25..$28` | `37..40` | Quadro base de corrida somado a `+$04`. |
| Correndo 1..4 (parede vertical $90^\circ$) | `$29..$2C` | `41..44` | Quadro base de corrida somado a `+$08`. |
| Correndo 1..4 (teto diagonal $135^\circ$) | `$2D..$30` | `45..48` | Quadro base de corrida somado a `+$0C`. |
| Cambalhota 3D / parafuso (`flip_angle`) | `$31..$6C` | `49..108` | Usado quando `player_flip_angle != 0` em rampas espirais da AIZ/HCZ. |
| **Spin Dash (carregando no solo)** | `$86..$8B` | `134..139` | `SonAni_SpinDash` (ID `$09`): 10 passos alternando o quadro base `$86` com cada quadro de giro de `$87` a `$8B`. |
| Ferido / recuo no ar (`Hurt`) | `$8C..$8D` | `140..141` | `SonAni_Hurt` (ID `$1B`) e `SonAni_Hurt2` (ID `$1A`). |
| Derrotado / morte (`Death`) | `$8F` (e `$8E` afogado) | `143` (`142`) | `SonAni_Death` (ID `$0B`: `$8F`) e `SonAni_Drown` (ID `$10`: `$8E`). |
| Pendurado em polia / cipó (`MonkeyBars`) | `$90..$92` | `144..146` | `AniSonic22` (ID `$22`) e `AniSonic23` (ID `$23`): ciclos de `$90, $91, $92, $91` em polias/cipós. |
| **Rolando / Pulando 1..5 (`Roll` / `Jump`)** | `$96..$9A` | `150..154` | `SonAni_Roll` (ID `$02`) e `SonAni_Roll2` (ID `$03`): 8 passos alternando `$96` com cada quadro da sequência `$97, $98, $99, $9A`. |
| **Agachado (`Duck` / `Crouch`)** | `$9B..$9C` | `155..156` | `SonAni_Duck` (ID `$08`): transição `$9B` e mantém `$9C`. |
| **Freando / Derrapando (`Skid` / `Stop`)** | `$9D..$A0` | `157..160` | `SonAni_Stop` (ID `$0D`): `$9D, $9E, $9F, $A0` com período base `3` (`4` quadros reais por passo). |
| Equilibrando na borda (`Balance`) | `$A1..$A3`, `$A4..$A6`, `$B0..$B3` | `161..166`, `176..179` | `SonAni_Balance` (ID `$06`: `$A4..$A6`), `SonAni_Balance2` (ID `$0C`: `$A1..$A3`), `SonAni_Balance3` (ID `$13`: `$B0..$B3`). |
| Mola vertical (`Spring`) | `$AD..$AE` | `173..174` | Parte final de espera / salto vertical (`$AD..$AF`, ID `$05` / `$15`). |
| **Empurrando parede (`Push`)** | `$B6..$B9` | `182..185` | `SonAni_Push` (ID `$04`): 4 quadros `$B6, $B7, $B8, $B9`. |
| **Em pé (`Stand` / `Wait` / `Idle`)** | `$BA` (e espera `$BB..$BE`) | `186` (`187..190`) | `SonAni_Wait` (ID `$05`): mantém `$BA` por `50` passos de período `5` (`300` quadros = ~5 s) antes da transição `$BB, $BC, $BC` e loop entre `$BD, $BD, $BE, $BE`. |
| **Olhando para cima (`LookUp`)** | `$C3..$C4` | `195..196` | `SonAni_LookUp` (ID `$07`): transição `$C3` e loop contínuo em `$C4` (`$FE, $01`). |

### 2. Tabela de identificadores de animação (`player_anim`, `General/Sprites/Sonic/Anim - Sonic.asm:1-80@73de97c`)

A tabela `AniSonic` inicia no deslocamento `$012AA6` (`76454`) da ROM combinada de 4 MiB, contendo `36` palavras de 16 bits big-endian (`offset_u16` relativo a `$012AA6`). Cada script em `$012AA6 + offset_u16` traz no byte `0` o período base (`< $80`, exibindo o quadro por `periodo + 1` quadros de tela) ou o código de velocidade especial (`$FF` caminhada/corrida, `$FE` rolamento, `$FD` empurrar), seguido da lista de `mapping_frame` até o terminador (`$FF` reinicia do passo 0; `$FE n` retrocede `n` passos; `$FD anim_id` comuta `player_anim`).

| ID (`player_anim`) | Nome na disassembly | Quadros (`mapping_frame`) | Regra de temporização / código de controle |
|--------------------|---------------------|---------------------------|--------------------------------------------|
| `$00` | `SonAni_Walk` | `$07, $08` seguidos de `$01..$06` (+ banco de ângulo) | Código especial `$FF`: velocidade proporcional a `abs(player_ground_vel)` e seleção de banco por `player_angle`. |
| `$01` | `SonAni_Run` | `$21, $22, $23, $24` (+ banco de ângulo) | Código especial `$FF` (selecionado automaticamente quando `abs(player_ground_vel) >= $0600`). |
| `$02` | `SonAni_Roll` | 8 passos alternando `$96` com `$97..$9A` | Código especial `$FE`: período = `max(0, ($0400 - abs(player_ground_vel)) >> 8)`, terminador `$FF`. |
| `$03` | `SonAni_Roll2` | 8 passos alternando `$96` com `$97..$9A` | Código especial `$FE` (rolamento rápido), terminador `$FF`. |
| `$04` | `SonAni_Push` | `$B6, $B7, $B8, $B9` | Código especial `$FD`: período = `max(0, ($0800 - abs(player_ground_vel)) >> 6)`. |
| `$05` | `SonAni_Wait` | `$BA` (50 vezes), seguido de `$BB, $BC, $BC, $BD, $BD, $BE, $BE` e sequência de sono | Período fixo `5` (`6` quadros/passo); termina com `$FE, $35` (volta `53` passos, antes do bloco final de batida de pé). |
| `$06` | `SonAni_Balance` | `$A4, $A5, $A6` | Período fixo `7`, `$FF` (reinicia do passo 0). |
| `$07` | `SonAni_LookUp` | `$C3, $C4` | Período fixo `5` (`6` quadros por passo), `$FE, $01` (repete o último passo `$C4`). |
| `$08` | `SonAni_Duck` | `$9B, $9C` | Período fixo `5` (`6` quadros por passo), `$FE, $01` (mantém `$9C`). |
| `$09` | `SonAni_SpinDash` | 10 passos alternando `$86` com cada quadro de `$87..$8B` | Período fixo `0` (troca a cada quadro), `$FF`. |
| `$0C` | `SonAni_Balance2` | `$A1, $A2, $A3` | Período fixo `5`, `$FF`. |
| `$0D` | `SonAni_Stop` | `$9D, $9E, $9F, $A0` | Período fixo `3` (`4` quadros/passo), `$FD, $00` (ao terminar, muda `player_anim` para `$00` `Walk`). |
| `$10` | `SonAni_Drown` | `$8E` | Período `$2F`, `$FD, $00`. |
| `$0B` | `SonAni_Death` | `$8F` | Período `$0F`, `$FF`. |
| `$1B` | `SonAni_Hurt` | `$8C, $8D` | Período `$09`, `$FF`. |
| `$22` / `$23` | `AniSonic22` / `AniSonic23` | `$90, $91, $92, $91` | Período `$0B`, terminador `$FF` (`$22`) ou `$FD, $00` (`$23`). Uso em polias/cipós, nunca para `LookUp`. |

## Algoritmo da máquina de animação (`Animate_Sonic`, `sonic3k.asm:24773-25085@73de97c`)

1. **Detecção de mudança de animação (`sonic3k.asm:24780-24788@73de97c`):**
   - Ler `anim = player_anim`.
   - Se `anim != player_prev_anim`:
     - `player_prev_anim = anim`.
     - `player_anim_frame = 0` (reinicia o cursor do script).
     - `player_anim_frame_timer = 0` (força atualização imediata neste quadro).
     - Limpar o bit 5 de `player_status` (`status_pushing = 0`).
2. **Temporizador do quadro de animação (`sonic3k.asm:24789-24792@73de97c`):**
   - Decrementar `player_anim_frame_timer -= 1`.
   - Se `player_anim_frame_timer >= 0`, retornar sem alterar `player_mapping_frame`.
3. **Leitura do cabeçalho do script em `AniSonic` (`sonic3k.asm:24793-24803@73de97c`):**
   - Obter o script apontado por `AniSonic[anim]`.
   - Ler o primeiro byte do script (`speed_or_mode`):
     - Se `speed_or_mode == $FF` (`-1`): desviar para `Sonic_Ani_Walk_Run` (item 4).
     - Se `speed_or_mode == $FE` (`-2`): desviar para `Sonic_Ani_Roll` (item 5).
     - Se `speed_or_mode == $FD` (`-3`): desviar para `Sonic_Ani_Push` (item 6).
     - Caso contrário (`speed_or_mode < $80`, animação padrão por tabela):
       - Sincronizar o espelhamento horizontal e vertical: copiar o bit 0 de `player_status` para o bit 0 de `player_render_flags` e limpar o bit 1 (V-flip) de `player_render_flags`.
       - Carregar `player_anim_frame_timer = speed_or_mode`.
       - Ler o byte do script na posição `1 + player_anim_frame`:
         - Se o byte for `< $FC`: gravar em `player_mapping_frame`, incrementar `player_anim_frame += 1` e retornar.
         - Se o byte for `$FF`: reiniciar `player_anim_frame = 0`, ler o byte na posição `1` do script, gravar em `player_mapping_frame` e incrementar `player_anim_frame = 1`.
         - Se o byte for `$FE`: ler o byte seguinte `back_count`, subtrair `player_anim_frame -= back_count`, ler o novo quadro na posição `1 + player_anim_frame`, gravar em `player_mapping_frame` e incrementar `player_anim_frame += 1`.
         - Se o byte for `$FD`: ler o byte seguinte `next_anim` e gravar em `player_anim = next_anim`.
4. **Caminhada e corrida orientadas por velocidade e ângulo (`Sonic_Ani_Walk_Run` e `Sonic_Ani_Slope`, `sonic3k.asm:24833-24982@73de97c`):**
   - Se `player_flip_type == 0` e `player_flip_angle == 0`:
     - Calcular a orientação de espelhamento e o banco de inclinação a partir de `angle = player_angle` (`Sonic_Ani_Slope`, `sonic3k.asm:24943-24982@73de97c`):
       - Se `(angle & $01) == 0` e `angle != 0`, ajustar `angle -= 1`? Na verdade (`sonic3k.asm:24947-24951@73de97c`): se `angle <= 0` (isto é, `0` ou `$80..$FF` com sinal negativo), aplicar ajuste de decremento de 1 unidade no valor angular.
       - Ler `facing = player_status & $01`. Se `facing == 0` (olhando para a direita), inverter os bits do ângulo (`angle = ~angle`, `sonic3k.asm:24955@73de97c`).
       - Somar `+$10` ao ângulo (`angle += $10`, `sonic3k.asm:24957@73de97c`). Se o resultado for negativo (`bit 7 == 1`, quadrantes superiores/teto), inverter ambos os bits de flip (`render_flags ^= $03`).
       - Sincronizar os bits 0..1 de `player_render_flags` com `facing ^ flip_invert`.
       - Calcular o índice de banco de inclinação `slope_bank = (angle >> 5) & $03` (`0` = $0^\circ$, `1` = $45^\circ$, `2` = $90^\circ$, `3` = $135^\circ$).
     - Calcular a velocidade absoluta `abs_vel = abs(player_ground_vel)`:
       - Se `abs_vel >= $0600` (`6,0` px/quadro): selecionar o script `SonAni_Run` (`4` quadros base `$21..$24`), deslocamento de banco `bank_offset = slope_bank * 4` (`0, 4, 8, 12`), e temporizador `timer = max(0, ($0800 - abs_vel) >> 8)`.
       - Se `abs_vel < $0600`: selecionar o script `SonAni_Walk` (`8` quadros base `$07, $08, $01..$06`), deslocamento de banco `bank_offset = slope_bank * 8` (`0, 8, 16, 24`), e temporizador `timer = max(0, ($0800 - abs_vel) >> 8)`.
     - Ler o byte do script na posição `1 + player_anim_frame`. Se for `$FF`, zerar `player_anim_frame = 0` e reler na posição `1`.
     - Gravar `player_mapping_frame = base_frame + bank_offset`, definir `player_anim_frame_timer = timer` e incrementar `player_anim_frame += 1`.
5. **Rolamento / pulo (`Sonic_Ani_Roll`, `sonic3k.asm:24985-25027@73de97c`):**
   - Sincronizar o bit 0 de `player_render_flags` com o bit 0 de `player_status` e limpar o bit 1 de `player_render_flags`.
   - Calcular `abs_vel = abs(player_ground_vel)`.
   - Selecionar `SonAni_Roll2` se `abs_vel >= $0600`, ou `SonAni_Roll` se `abs_vel < $0600`.
   - Calcular `player_anim_frame_timer = max(0, ($0400 - abs_vel) >> 8)`.
   - Avançar `player_anim_frame` pelo script de 8 passos alternando `$96` com `$97..$9A` (reiniciando em `$FF`) e atualizar `player_mapping_frame`.

## Casos de borda

- **Contagem real de peças e de entradas DPLC no S3&K:** tanto em `Map_Sonic` (`$146620`) quanto em `PLC_Sonic` (`$148182`), a primeira palavra de 16 bits de cada quadro armazena a **contagem real** (`0` para o quadro `$00` vazio, `N` para `N` peças/requisições), porque `Draw_Sprite` e `Sonic_Load_PLC` decrementam uma unidade e verificam sinal negativo antes do laço (`sonic3k.asm:16319@73de97c`, `sonic3k.asm:25266@73de97c`). Não confundir com `Offs_PLC` de fase, onde a ROM já armazena `N - 1`.
- **Quadro em pé (`$BA`) vs. animação `SonAni_Wait` (`$05`):** quando Sonic está parado no chão (`player_ground_vel == 0`), a rotina de controle define `player_anim = $05` (`SonAni_Wait`), cujo primeiro quadro é `$BA` (`186`). Portanto, um renderizador estático ou inicial que desenhe Sonic parado deve usar `mapping_frame = $BA` (e nunca `mapping_frame = $00`, que é o quadro vazio de piscar durante invencibilidade pós-dano).
- **Ordem coluna-maior dos azulejos 8x8 dentro de uma peça de sprite:** no VDP do Mega Drive, uma peça de $W \times H$ azulejos preenche primeiro a coluna esquerda de cima para baixo ($r = 0..H-1$) antes de passar para a próxima coluna à direita ($c = 1..W-1$). Se um renderizador em Canvas/WebGL iterar em ordem linha-maior ($r$ externo, $c$ interno), as peças de $2 \times 2$, $3 \times 3$ ou $4 \times 4$ azulejos do Sonic ficarão embaralhadas na diagonal.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| SP-1 | Quadro invisível (`frame = $00`) | `player_mapping_frame = $00`, `Map_Sonic` em `$146620`, `PLC_Sonic` em `$148182` | `piece_count = 0` em `$146A0C`; `entry_count = 0` em `$14856E`; nenhuma peça desenhada | Tratamento seguro de lista vazia sem laço infinito (decremento inicial resultando em contador negativo). |
| SP-2 | Decodificação de entrada DPLC | Entrada de 16 bits `req = $B042` em `PLC_Sonic`, `vram_dest_tile = $0680` | `num_tiles = (($B042 >> 12) & $0F) + 1 = 12` azulejos (`384` bytes); `start_tile = $0042` (`66`); origem ROM = `$100000 + 66 * 32 = $100840`; próximo `vram_dest_tile = $068C` | Extração correta de contagem (`bits 15..12 + 1`) e azulejo inicial (`bits 11..0`) em `Sonic_Load_PLC`. |
| SP-3 | Espelhamento horizontal de peça (`obj_h_flip = 1`) | Peça com `x_offset = -12` (`$FFF4`), `y_offset = -20` (`$EC`), `size = $0B` (`3x4` azulejos -> `width_px = 24`, `height_px = 32`), `obj_h_flip = true`, `obj_v_flip = false` | `piece_x = screen_x - (-12) - 24 = screen_x - 12`; `piece_y = screen_y - 20`; `effective_h_flip` invertido | Fórmula exata `-x_offset - width_px` para alinhar o centro de colisão do Sonic ao virar para a esquerda. |
| SP-4 | Transição de caminhada para corrida | `player_anim = $00` (`Walk`), `player_ground_vel = $0600`, `player_angle = $00`, `player_status & 1 = 0` | Seleciona `SonAni_Run`, `slope_bank = 0`, `player_mapping_frame = $21`, `player_anim_frame_timer = ($0800 - $0600) >> 8 = 2` | Comutação automática de `Walk` (`$01..$08`) para `Run` (`$21..$24`) em `abs(ground_vel) >= $0600`. |
| SP-5 | Caminhada em parede vertical direita ($270^\circ$, `angle = $C0`) | `player_anim = $00`, `player_ground_vel = $0400`, `player_angle = $C0`, `player_status & 1 = 0` (`facing = 0`) | `slope_bank = 2` (`bank_offset = 16 = $10`), primeiro quadro do ciclo (`$07`) soma `+$10` -> `player_mapping_frame = $17` | Seleção correta do banco de inclinação de $90^\circ$ (`$11..$18`) em `Sonic_Ani_Slope`. |
| SP-6 | Olhar para cima (`SonAni_LookUp`, ID `$07`) | `player_anim = $07`, script sintético `[5, $C3, $C4, $FE, 1]` | Quadros `0..5`: `player_mapping_frame = $C3`; quadro `6` em diante: `$C4` contínuo (terminador `$FE, 1` retrocede 1 passo mantendo `$C4`) | Correção de `LookUp` para `$C3/$C4` e regra de repetição final com `$FE`. |

## Replay de verificação

Exercitado desde o início da Angel Island Ato 1
(pose em pé `$BA`, espera `$BB..$BE`, caminhada `$01..$08`, corrida `$21..$24`, pulo/rolamento `$96..$9A`, derrapagem `$9D..$A0`, agachamento `$9B..$9C` e olhar para cima `$C3..$C4`).
