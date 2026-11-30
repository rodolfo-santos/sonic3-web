# Arte, mapeamentos, DPLC, paletas, animações e objeto das caudas do Tails (`ArtUnc_Tails`, `Map_Tails`, `PLC_Tails`, `Obj_Tails_Tail`)

| Campo | Valor |
|-------|-------|
| Rotinas | `Animate_Tails` / `Animate_Tails_Part2` (`sonic3k.asm:29393-29646@73de97c`), `Tails_Tail_Load_PLC` / `Tails_Load_PLC` (`:29652-29709`), `Obj_Tails_Tail` / `Obj_Tails_Tail_Main` (`:30057-30159`), `SuperHyper_PalCycle_NormalTails` / `SuperHyper_PalCycle_ApplyTails` (`:4803-4835`), `Draw_Sprite` / `Render_Sprites` (`:36171-36400`) |
| Status | especificada (espelhar em `docs/specs/INDEX.md`) |
| Autor e data | Analista de Disassembly, 2026-11-29 |
| Subsistema | jogador (extração em runtime da ROM do usuário, sprites 8x8, DPLC, paletas e acoplamento das caudas) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |
| Companheiras | `docs/specs/player/tails.md` (física, voo, nado, Spin Dash e SFX), `docs/specs/player/sprites.md` (formatos binários base de `Map_*`, `PLC_*` e `Draw_Sprite`) |

## Propósito

Definir os contratos de extração em tempo de execução, a partir da imagem combinada de 4 MiB do
Sonic 3 & Knuckles fornecida localmente pelo usuário (zero IP da Sega no código ou no bundle,
ADR-0001 / ADR-0010), para todo o pipeline gráfico do Tails:
1. Endereços exatos, tamanhos e metades da ROM (`S&K` vs. `Sonic 3`) para a arte do corpo
   (`ArtUnc_Tails` e `ArtUnc_Tails_Extra`), mapeamentos (`Map_Tails`), listas dinâmicas de carga
   (`PLC_Tails` / `DPLC_Tails`) e scripts de animação (`AniTails`).
2. Endereços exatos e contrato do objeto separado das caudas (`Obj_Tails_Tail`), incluindo
   `ArtUnc_Tails_Tail`, `Map_Tails_Tail`, `PLC_Tails_Tail` (`DPLC_Tails_Tail`), tabela de seleção
   `Obj_Tails_Tail_AniSelection` e scripts `AniTails_Tail`.
3. Paletas normal, subaquática e ciclo de Super Tails (índices exatos da CRAM usados pela pelagem).
4. Máquina de animação do corpo (3 faixas de velocidade no chão, voo e nado) e algoritmo completo
   de acoplamento, rotação direcional em 8 setores e ordem de desenho das caudas com o corpo.

---

## Entradas e Estado de RAM

| Variável | Endereço / Offset | Tamanho e sinal | Formato | Papel no pipeline gráfico | Fonte |
|----------|-------------------|-----------------|---------|---------------------------|-------|
| `player_mappings` | `+$0C` (`Obj_Tails`) | 32 bits, sem sinal | ponteiro ROM | Sempre `Map_Tails` (`$148EB8`) em modo normal e Super Tails | `sonic3k.asm:26147@73de97c` |
| `player_art_tile` | `+$0A` (`Obj_Tails`) | 16 bits, sem sinal | atributos VDP | Base `ArtTile_Player_2` (`$06A0`), paleta linha `0`, bit 15 = prioridade visual | `sonic3k.asm:26160@73de97c`, `:26173@73de97c` |
| `player_render_flags` | `+$04` (`Obj_Tails`) | 8 bits, sem sinal | flags | Bit 0 = H-flip, bit 1 = V-flip, bit 2 = coordenadas de fase, bit 7 = visível na tela | `sonic3k.asm:26151@73de97c`, `:29413-29414@73de97c` |
| `player_anim`, `player_prev_anim` | `+$20`, `+$21` | 8 bits cada | id (`$00..$29`) | Script de animação ativo e detector de troca | `sonic3k.asm:29398-29401@73de97c` |
| `player_mapping_frame` | `+$22` | 8 bits, sem sinal | índice (`$00..$FA`) | Quadro atual em `Map_Tails` e `PLC_Tails` | `sonic3k.asm:29432@73de97c`, `:29673@73de97c` |
| `player_anim_frame`, `player_anim_frame_timer` | `+$23`, `+$24` | 8 bits | cursor / temporizador | Posição no script de `AniTails` e quadros restantes | `sonic3k.asm:29402-29433@73de97c` |
| `Player_prev_frame_P2` | `$FFF7DE` | 8 bits, sem sinal | cache DPLC | Último `mapping_frame` do corpo do Tails enviado para VRAM (`ArtTile_Player_2`) | `sonic3k.constants.asm:716@73de97c`; `sonic3k.asm:29676-29678@73de97c` |
| `Tails_tails` (slot de `Obj_Tails_Tail`) | `$FFCC0A` | 74 bytes | slot SST | Objeto independente das caudas: `+$30` guarda ponteiro do pai (`Obj_Tails`); `+$34` guarda o último `parent.anim` mapeado | `sonic3k.constants.asm:322@73de97c`; `sonic3k.asm:26193-26194@73de97c`, `:30069@73de97c`, `:30095-30098@73de97c` |
| `Player_prev_frame_P2_tail` | `$FFF7DF` | 8 bits, sem sinal | cache DPLC | Último `mapping_frame` das caudas enviado para VRAM (`ArtTile_Player_2_Tail`) | `sonic3k.constants.asm:717@73de97c`; `sonic3k.asm:29655-29657@73de97c` |
| `Palette_frame_Tails`, `Palette_timer_Tails` | `$FFF668`, `$FFF669` | 8 bits cada | cursor / temporizador | Estado independente do ciclo de cores de Super Tails (Fase 3) | `sonic3k.constants.asm:606-607@73de97c`; `sonic3k.asm:4805-4816@73de97c` |

---

## Saídas e Efeitos na RAM

| Recurso / Variável | Efeito | Em que condição | Fonte |
|--------------------|--------|-----------------|-------|
| `player_mapping_frame`, `player_render_flags` (bits 0..1) | Atualizados por `Animate_Tails` com base em `player_anim`, `player_ground_vel` e `player_angle` | A cada quadro em `Tails_Control` (quando bit 1 de `player_object_control == 0`) | `sonic3k.asm:26292-26300@73de97c`, `:29393-29600@73de97c` |
| VRAM a partir de `ArtTile_Player_2` (`$06A0`, byte `$D400`) | Preenchida por `Tails_Load_PLC` com fatias de `ArtUnc_Tails` (`frame < $D1`) ou `ArtUnc_Tails_Extra` (`frame >= $D1`) | Sempre que `player_mapping_frame != Player_prev_frame_P2` | `sonic3k.asm:29671-29708@73de97c` |
| Estado de `Obj_Tails_Tail` (`x_pos`, `y_pos`, `angle`, `status`, `priority`, `art_tile`, `anim`, `mapping_frame`, `render_flags`) | Sincronizado com `Obj_Tails` e animado via `AniTails_Tail` / `Animate_Tails_Part2` | A cada quadro durante `Run_Objects` no slot `Tails_tails` | `sonic3k.asm:30067-30111@73de97c` |
| VRAM a partir de `ArtTile_Player_2_Tail` (`$06B0`, byte `$D600`) | Preenchida por `Tails_Tail_Load_PLC` com fatias de `ArtUnc_Tails_Tail` | Sempre que `tail_mapping_frame != Player_prev_frame_P2_tail` | `sonic3k.asm:29652-29666@73de97c` |

---

## Contratos de Extração em Runtime na ROM Combinada de 4 MiB

Todos os endereços abaixo referem-se à imagem canônica combinada de `4.194.304` bytes
(`S&K` em `$000000..$1FFFFF` + `Sonic 3` em `$200000..$3FFFFF`, conforme `docs/specs/rom/combined-map.md`),
validada por hash antes da leitura. **Atenção arquitetural:** diferentemente do Sonic (cujos dados
principais ficam todos na metade `S&K`), os dados do Tails são **distribuídos entre as duas
metades** da imagem combinada (`ArtUnc_Tails`, `ArtUnc_Tails_Tail`, `Map_Tails_Tail` e
`PLC_Tails_Tail` residem na metade `Sonic 3`; `ArtUnc_Tails_Extra`, `Map_Tails`, `PLC_Tails`,
`AniTails`, `Obj_Tails_Tail_AniSelection`, `AniTails_Tail` e as paletas residem na metade `S&K`).

### 1. Tabela de Símbolos e Intervalos na ROM

Conversões verificadas com `printf '%s = %d\n'`.

| Símbolo | Metade da ROM | Endereço inicial (4 MiB) | Fim exclusivo | Tamanho (hex / dec) | Estrutura / contagem | Fonte |
|---------|---------------|-------------------------:|--------------:|--------------------:|----------------------|-------|
| `ArtUnc_Tails` | Sonic 3 (`+$200000`) | `$3200E0` | `$336620` | `$16540` (`91456` B) | `2858` azulejos 8x8 em 4bpp descomprimidos (`32` B/tile); usado para `frame < $D1` | `Lockon S3/LockOn Pointers.asm:380@73de97c`; `Split/s3.txt:121@73de97c` |
| `ArtUnc_Tails_Extra` | S&K | `$143D00` | `$146620` | `$02920` (`10528` B) | `329` azulejos 8x8 em 4bpp descomprimidos; usado para `frame >= $D1` (`209..250`, incl. Super Tails `$EB..$ED`) | `sonic3k.asm:201536-201537@73de97c`; `Split/sk.txt:287@73de97c` |
| `Map_Tails` | S&K | `$148EB8` | `$14A08A` | `$011D2` (`4562` B) | `251` ponteiros de 16 bits (`$00..$FA`, `$1F6` B); listas de peças a partir de `$1490AE` | `sonic3k.asm:201545-201546@73de97c`; `General/Sprites/Tails/Map - Tails.asm:1-1087@73de97c` |
| `PLC_Tails` (`DPLC_Tails`) | S&K | `$14A08A` | `$14A8D6` | `$0084C` (`2124` B) | `251` ponteiros de 16 bits (`$00..$FA`, `$1F6` B); listas DPLC a partir de `$14A280` | `sonic3k.asm:201547-201548@73de97c`; `General/Sprites/Tails/DPLC - Tails.asm:1-1064@73de97c` |
| `AniTails` | S&K | `$015AB0` | `$015C3E` | `$0018E` (`398` B) | `42` ponteiros de 16 bits (`$00..$29`, `84` B) + scripts `AniTails00..AniTails29` | `sonic3k.asm:29648-29649@73de97c`; `General/Sprites/Tails/Anim - Tails.asm:1-90@73de97c` |
| `ArtUnc_Tails_Tail` | Sonic 3 (`+$200000`) | `$336620` | `$337780` | `$01160` (`4448` B) | `139` azulejos 8x8 em 4bpp descomprimidos (`32` B/tile) para `Obj_Tails_Tail` | `Lockon S3/LockOn Pointers.asm:381@73de97c`; `Split/s3.txt:122@73de97c` |
| `Map_Tails_Tail` | Sonic 3 (`+$200000`) | `$344BB8` | `$344D74` | `$001BC` (`444` B) | `45` ponteiros de 16 bits (`$00..$2C`, `$5A` B); listas de peças a partir de `$344C12` | `Lockon S3/LockOn Pointers.asm:388@73de97c`; `General/Sprites/Tails/Map - Tails tails.asm:1-135@73de97c` |
| `PLC_Tails_Tail` (`DPLC_Tails_Tail`) | Sonic 3 (`+$200000`) | `$344D74` | `$344E80` | `$0010C` (`268` B) | `45` ponteiros de 16 bits (`$00..$2C`, `$5A` B); listas DPLC a partir de `$344DCE` | `Lockon S3/LockOn Pointers.asm:389@73de97c`; `General/Sprites/Tails/DPLC - Tails tails.asm:1-135@73de97c` |
| `Obj_Tails_Tail_AniSelection` | S&K | `$016164` | `$016196` | `$00032` (`50` B) | `50` bytes de mapeamento (`parent.anim -> tail.anim`, índices `$00..$31`) e `0` bytes de alinhamento | `sonic3k.asm:30116-30157@73de97c` |
| `AniTails_Tail` | S&K | `$016196` | `$0161FA` | `$00064` (`100` B) | `13` ponteiros de 16 bits (`$00..$0C`, `26` B) + scripts `AniTails_Tail00..0C` | `sonic3k.asm:30158-30159@73de97c`; `General/Sprites/Tails/Anim - Tails Tail.asm:1-28@73de97c` |
| `Pal_SonicTails` | S&K | `$0A8A3C` | `$0A8A5C` (ativo) | `$00020` (`32` B carregados; arquivo `$40` B) | `16` cores CRAM linha 0 compartilhadas por Sonic e Tails (`PalID_SonicTails = $03`) | `Levels/Misc/Palette pointers.asm:12@73de97c`; `Split/sk.txt:160@73de97c` |
| `Pal_AIZ_Water` (linha 0) | S&K | `$0A8C9C` | `$0A8D1C` (`$0A8CBC` linha 0) | `$00080` (`128` B; `32` B linha 0) | Paleta subaquática completa da AIZ1 (`PalID_AIZ_Water = $2B`); linha 0 nos primeiros 32 bytes | `Levels/Misc/Palette pointers.asm:52@73de97c`; `Split/sk.txt:167@73de97c` |
| `PalCycle_SuperTails` (Fase 3) | S&K | `$003A8A` | `$003AAE` | `$00024` (`36` B) | `6` passos × `3` cores de 16 bits (índices 8, 9 e 11 da linha 0) | `sonic3k.asm:4911-4917@73de97c` |
| `ArtKosM_SuperTailsBirds` (Fase 3) | S&K | `$14C7D4` | `$14C926` | `$00152` (`338` B) | Arte Kosinski Moduled dos 4 Super Flickies (`Obj_SuperTailsBirds`), carregada em `ArtTile_Player_1` | `sonic3k.asm:201556-201557@73de97c`, `:35046-35048@73de97c`; `Split/sk.txt:426@73de97c` |

### 2. Constantes de VRAM e Limiares de DPLC

| Constante | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------|-------------|------------------|---------|-------|
| `ArtTile_Player_2` (base VRAM do corpo do Tails) | `$06A0` | `1696` (byte VRAM `$D400` = `54272`) | azulejo VRAM | `sonic3k.constants.asm:1433@73de97c`; `sonic3k.asm:29685@73de97c` |
| `ArtTile_Player_2_Tail` (base VRAM das caudas) | `$06B0` | `1712` (byte VRAM `$D600` = `54784`) | azulejo VRAM | `sonic3k.constants.asm:1434@73de97c`; `sonic3k.asm:29664@73de97c` |
| Limiar de troca para `ArtUnc_Tails_Extra` | `$D1` | `209` (`2 * $D1` no índice em bytes) | `mapping_frame` | `sonic3k.asm:29687-29689@73de97c` |
| Quantidade de quadros em `Map_Tails` / `PLC_Tails` | `$FB` | `251` (`$00..$FA`) | quadros | `General/Sprites/Tails/Map - Tails.asm:3-253@73de97c` |
| Quantidade de quadros em `Map_Tails_Tail` / `PLC_Tails_Tail` | `$2D` | `45` (`$00..$2C`) | quadros | `General/Sprites/Tails/Map - Tails tails.asm:2-46@73de97c` |

*Nota sobre VRAM:* mesmo no modo solo (`player_mode == 2`, Tails em `Player_1`), o jogo **sempre**
carrega o corpo de Tails em `ArtTile_Player_2` (`$06A0`) e as caudas em `ArtTile_Player_2_Tail`
(`$06B0`). Isso deixa o banco `ArtTile_Player_1` (`$0680`) livre para os 4 Super Flickies de
`Obj_SuperTailsBirds` (`sonic3k.asm:35047@73de97c`). No renderizador web, basta montar dois vetores
virtuais de azulejos separados — um para o corpo (`PLC_Tails[body_frame]`) e outro para as caudas
(`PLC_Tails_Tail[tail_frame]`).

---

## Formatos Binários e Carregamento Sob Demanda (`Tails_Load_PLC` e `Tails_Tail_Load_PLC`)

O formato binário de azulejos 4bpp (32 bytes/tile), mapeamentos de peças (palavra `piece_count`
real seguida de `piece_count` entradas de 6 bytes: `int8 y_offset`, `uint8 size`, `uint16_be tile_word`,
`int16_be x_offset`), ordem coluna-maior dos tiles multi-tile, espelhamento de peças em `Draw_Sprite`
(`piece_x = screen_x - x_offset - width_px` quando `obj_h_flip == true`) e entradas DPLC de 16 bits
(`num_tiles = ((req >> 12) & $0F) + 1`, `start_tile = req & $0FFF`) é **idêntico** ao especificado
em `docs/specs/player/sprites.md` (seções 1 a 4), com as seguintes regras específicas de Tails:

1. **Corpo (`Tails_Load_PLC`, `sonic3k.asm:29671-29709@73de97c`):**
   - Compara `frame = player_mapping_frame` (`0..250`) com `Player_prev_frame_P2`; se igual, retorna.
   - Lê o deslocamento `offset_u16 = readU16BE($14A08A + frame * 2)` e vai para `list_addr = $14A08A + offset_u16`.
   - Lê `entry_count = readU16BE(list_addr)`; se `entry_count == 0` (quadro `$00` vazio), retorna.
   - Seleciona a base de arte na ROM:
     - Se `frame < $D1` (`209`): `art_base = $3200E0` (`ArtUnc_Tails`, metade Sonic 3).
     - Se `frame >= $D1` (`209`): `art_base = $143D00` (`ArtUnc_Tails_Extra`, metade S&K).
   - Para cada entrada `req` de 16 bits, copia `num_tiles` azulejos a partir de `art_base + start_tile * 32` para o banco do corpo (`ArtTile_Player_2`), avançando o cursor em `num_tiles`.
2. **Caudas (`Tails_Tail_Load_PLC`, `sonic3k.asm:29652-29666@73de97c`):**
   - Compara `tail_frame = tail_mapping_frame` (`0..44`) com `Player_prev_frame_P2_tail`; se igual, retorna.
   - Lê o deslocamento `offset_u16 = readU16BE($344D74 + tail_frame * 2)` e vai para `list_addr = $344D74 + offset_u16`.
   - Lê `entry_count = readU16BE(list_addr)`; se `entry_count == 0` (quadro `$00` vazio), retorna.
   - Usa sempre `art_base = $336620` (`ArtUnc_Tails_Tail`, metade Sonic 3), copiando cada fatia para o banco das caudas (`ArtTile_Player_2_Tail`).
   - Cada quadro visível de `Map_Tails_Tail` (`$01..$2C`) possui exatamente `1` peça de sprite (e `1` entrada em `PLC_Tails_Tail`), com tamanho variando entre `4×1` (`32×8` px, hélice de voo), `2×3` (`16×24` px), `3×2` (`24×16` px) e `3×3` (`24×24` px).

---

## Paletas Normal, Subaquática e Super Tails

1. **Paleta normal (`Pal_SonicTails`, `$0A8A3C..$0A8A5B`, `32` bytes = 16 cores):**
   - Tanto `Map_Tails` quanto `Map_Tails_Tail` usam a **Linha 0 da CRAM** (`Normal_palette`, `$FFFC00..$FFFC1F`), a mesma linha do Sonic (`PalID_SonicTails = $03`, `Levels/Misc/Palette pointers.asm:12@73de97c`).
   - Dentro da Linha 0 (índices `0..15`, palavra de 16 bits BGR do VDP conforme `docs/research/hardware.md:201`):
     - Índice `0` é transparente.
     - Índices `2, 3, 4` (`+$04, +$06, +$08`) são os 3 tons de azul do Sonic (não usados pela pelagem de Tails, reutilizados pelos Super Flickies em Super Tails).
     - **Índices `8, 9` e `11` (`+$10, +$12` e `+$16`)** são os 3 tons da pelagem laranja/dourada do Tails (confirmado por `SuperHyper_PalCycle_ApplyTails`, `sonic3k.asm:4826-4828@73de97c`, que escreve os 2 primeiros tons em `+$10..+$13`, **pula o índice 10 em `+$14`**, e escreve o terceiro tom em `+$16`).
     - Os demais índices da Linha 0 (pele, branco do focinho/barriga/ponta das caudas, vermelho/branco dos sapatos, preto dos olhos/contornos) são lidos diretamente de `Pal_SonicTails` em runtime.
2. **Paleta subaquática (`Water_palette`, linha 0):**
   - Na Angel Island Ato 1, carregada de `Pal_AIZ_Water` (`$0A8C9C..$0A8D1B`, `128` bytes; linha 0 nos primeiros 32 bytes `$0A8C9C..$0A8CBB`, `docs/specs/level/aiz1-water-palette-split.md`). Nas demais zonas com água (HCZ, CNZ, ICZ, LBZ), a linha 0 subaquática vem do respectivo `PalID_*_Water` na tabela `PalPoint` (`Levels/Misc/Palette pointers.asm:52-67@73de97c`).
   - O renderizador aplica a linha 0 de `Water_palette` para todos os pixels de Tails e `Obj_Tails_Tail` traçados abaixo da linha de varredura `Water_level - Camera_Y_pos` (ou em toda a tela quando `Water_full_screen_flag != 0`).
3. **Ciclo de paleta Super Tails (referência Fase 3, `sonic3k.asm:4803-4835@73de97c`, `:4911-4917@73de97c`):**
   - Base na ROM: `PalCycle_SuperTails` em `$003A8A` (`6` passos × `6` bytes = `36` bytes).
   - O temporizador `Palette_timer_Tails` recarrega com `$0B` (`12` quadros por passo -> ciclo completo de `72` quadros), avançando `Palette_frame_Tails` de `0` até `$24` em passos de `6` e reiniciando em `0`.
   - Para cada passo `p` (`0..5`), lê 3 palavras de 16 bits big-endian em `$003A8A + p * 6` e grava nos **índices `8`, `9` e `11`** (`+$10, +$12, +$16`) de `Normal_palette` e (se `Water_flag != 0`) de `Water_palette` (usando a mesma tabela para terra e água).
   - Em seguida, `SuperHyper_PalCycle_ApplyTails` prossegue para `SuperHyper_PalCycle_SuperSonic`, ciclando os índices `2, 3, 4` para os Super Flickies. Na reversão (`SuperHyper_PalCycle_RevertNotSonic`, `sonic3k.asm:4725-4736@73de97c`), aplica o passo `0` de `PalCycle_SuperTails` (cores originais da pelagem de Tails) imediatamente, sem fade gradual.

---

## Máquina de Animação do Corpo (`Animate_Tails` e `AniTails`)

### 1. Algoritmo de `Animate_Tails` (`sonic3k.asm:29393-29600@73de97c`)

1. **Troca de animação:** se `player_anim != player_prev_anim`, grava `player_prev_anim = player_anim`, zera `player_anim_frame = 0`, zera `player_anim_frame_timer = 0` e limpa `Status_Push` (bit 5 de `player_status`).
2. **Leitura do byte de modo (`header = script[0]`):**
   - **Animação padrão por tabela (`header < $80`):** sincroniza o bit 0 de `player_render_flags` com `facing_left` (limpando V-flip), decrementa `player_anim_frame_timer`; se `< 0`, recarrega `player_anim_frame_timer = header` e avança `player_anim_frame` interpretando `$FF` (reinicia em `0`), `$FE n` (retrocede `n` passos) e `$FD id` (troca `player_anim = id`).
     - **Atenção:** ao contrário do Sonic (cujos scripts `SonAni_Roll`/`SonAni_Roll2` usam o modo especial `$FE`), os scripts de rolamento do Tails (`AniTails02` e `AniTails03`) têm cabeçalhos fixos **`1`** (`2` quadros/passo) e **`0`** (`1` quadro/passo) (`General/Sprites/Tails/Anim - Tails.asm:46-47@73de97c`), portanto rodam neste ramo de temporização fixa!
   - **Locomoção no solo (`header == $FF`, `sonic3k.asm:29468-29550@73de97c`):**
     - Se `player_flip_type < 0` ou `player_flip_angle != 0`: desvia para `Anim_Tumble` (cambalhota 3D em rampas espirais).
     - Calcula a orientação e o banco de inclinação a partir de `angle = player_angle` (`0..255`):
       1. Se `angle > 0` e `angle < $80` (positivo em 8 bits com sinal): `angle = (angle - 1) & $FF`.
       2. Se `facing_left == 0` (olhando para a direita): `angle = (~angle) & $FF`.
       3. `angle = (angle + $10) & $FF`. Se bit 7 de `angle` estiver ativo (teto/quadrantes superiores), `flip_invert = $03`; senão `flip_invert = 0`.
       4. Bits `1..0` de `player_render_flags` recebem `facing_left ^ flip_invert`.
     - Se `Status_Push` (bit 5 de `player_status`) estiver ativo: desvia para o ramo de empurrar (`AniTails04`, período `max(0, ($0800 - abs_vel) >> 6)`).
     - Caso contrário, calcula `bank_pair = (angle >> 4) & $06` (valores `0, 2, 4, 6` para $0^\circ, 45^\circ, 90^\circ, 135^\circ$) e `abs_vel = abs(player_ground_vel)` (dobrado se bit 7 de `player_status_secondary` estiver ativo).
     - **Seleção em 3 faixas de velocidade (diferente do Sonic, que tem 2):**
       - `abs_vel < $0600` (`6,0` px/q): usa **`AniTails00`** (caminhada, 8 quadros base `$07, $08, $01..$06`), deslocamento de banco `bank_offset = bank_pair * 4` (`0, 8, 16, 24`).
       - `$0600 <= abs_vel < $0700` (`6,0..7,0` px/q): usa **`AniTails01`** (corrida, 4 quadros base `$21..$24`), deslocamento de banco `bank_offset = bank_pair * 2` (`0, 4, 8, 12`).
       - `abs_vel >= $0700` (`>= 7,0` px/q): usa **`AniTails1F`** (corrida máxima / dash, 2 quadros base `$C3, $C4`), deslocamento de banco `bank_offset = bank_pair` (`0, 2, 4, 6`).
     - Lê `base_frame = script[1 + player_anim_frame]` (reiniciando em `0` se `$FF`), grava `player_mapping_frame = base_frame + bank_offset`.
     - Decrementa `player_anim_frame_timer`; se `< 0`, recarrega `player_anim_frame_timer = max(0, ($0800 - abs_vel) >> 8)` e incrementa `player_anim_frame += 1`.
   - **Empurrar (`sonic3k.asm:29584-29600@73de97c`) e despacho de outros cabeçalhos negativos (`:29552-29603@73de97c`):** o ramo de empurrar (`AniTails04`, quadros `$A9..$AC`, período `max(0, ($0800 - abs_vel) >> 6)`) **não** é despachado por `header == $FD`; após testar `$FF` (`:29469@73de97c`) e `$FE` (`:29554@73de97c`), qualquer outro cabeçalho negativo desvia diretamente para o ramo direcional das caudas (`$FC`, `:29603-29646@73de97c`), pulando `:29584-29600@73de97c`. Assim, o ramo de empurrar só é alcançado quando `Status_Push == 1` dentro do ramo `$FF` (`:29497-29498@73de97c`).
   - **Nota sobre gravidade invertida (`sonic3k.asm:26295-26297@73de97c`):** após `Animate_Tails`, se `reverse_gravity_flag != 0`, o bit 1 (V-flip) de `player_render_flags` é invertido.

### 2. Catálogo Principal de Animações (`AniTails`, `General/Sprites/Tails/Anim - Tails.asm:1-90@73de97c`)

| ID (`player_anim`) | Estado / Pose | Quadros (`mapping_frame`) | Temporização / controle |
|-------------------:|---------------|---------------------------|-------------------------|
| `$00` | Caminhando (`Walk`) | `$07, $08` e `$01..$06` (+`0/8/16/24` por ângulo) | Modo `$FF` (velocidade `< $0600`) |
| `$01` | Correndo (`Run`) | `$21..$24` (+`0/4/8/12` por ângulo) | Modo `$FF` (`$0600 <= vel < $0700`) |
| `$02` | Rolando / Pulando (`Roll`) | `$96, $97, $98` | Período fixo `1` (`2` q/passo), `$FF` |
| `$03` | Rolando rápido (`Roll2`) | `$96, $97, $98` | Período fixo `0` (`1` q/passo), `$FF` |
| `$04` | Empurrando (`Push`) | `$A9, $AA, $AB, $AC` | Cabeçalho `$FD` no dado, mas só alcançado via `Status_Push == 1` dentro do ramo `$FF` (`max(0, ($0800 - abs_vel) >> 6)`) |
| `$05` | Em pé / Espera (`Wait` / `Idle`) | Pose inicial **`$AD`** (`173` dec), piscar `$AF/$AE`, espera sentado `$B1`, bocejo `$B2..$B4` | Período fixo `7` (`8` q/passo), loop `$FE, $1C` |
| `$06` | Equilibrando na borda (`Balance`) | Alternância `$9A, $9B` | Período fixo `9`, `$FF` |
| `$07` | Olhando para cima (`LookUp`) | `$B0` | Período fixo `$3F`, `$FF` |
| `$08` | Agachado (`Duck`) | `$99` | Período fixo `$3F`, `$FF` |
| `$09` | Spin Dash (`Spindash`) | `$86, $87, $88` | Período fixo `0` (`1` q/passo), `$FF` |
| `$0D` | Freando / Derrapando (`Stop` / `Skid`) | `$8E, $8F, $8E, $8F` | Período fixo `3`, `$FD, $00` (volta a `Walk`) |
| `$10` | Mola vertical (`Spring`) | Alterna `$8B, $8C` (6 pares) | Período fixo `3`, `$FD, $00` |
| `$14` | Pendurado em polia/cipó (`Hang2`) | `$91` | Período fixo `$13`, `$FF` |
| `$15` | Respirando bolha (`Bubble`) | `$9F, $9F, $03, $04` | Período fixo `$0B`, `$FD, $00` |
| `$16` / `$17` / `$18` | Morte / Afogamento (`Death` / `Drown`) | `$9C` | Períodos `$20`, `$2F`, `3`, `$FF` |
| `$1A` / `$1B` | Ferido / Recuo (`Hurt`) | `$8A` (`$1A`) ou `$89, $8A` (`$1B`) | Períodos `$40` / `9`, `$FF` |
| `$1C` | Invisível (`Blank`) | `$00` | Período `$77`, `$FF` |
| `$1F` | Corrida máxima (`Dash` / `HaulAss`) | `$C3, $C4` (+`0/2/4/6` por ângulo) | Modo `$FF` (`vel >= $0700`) |
| `$20` | Voando — planando/descendo (`Fly`) | `$A0` | Período `$1F`, `$FF` |
| `$21` | Voando — subindo (`Fly2`) | `$A0` | Período `$1F`, `$FF` |
| `$22` | Voando carregando Sonic — descendo (`Carry`) | `$A2` | Período `$1F`, `$FF` |
| `$23` | Voando carregando Sonic — subindo (`Ascend`) | `$A1` | Período `$1F`, `$FF` |
| `$24` | Voando cansado (`FlyTired`) | `$A3, $A4` | Período `$0B` (`12` q/passo), `$FF` |
| `$25` | Nadando — descendo/plano (`Swim`) | `$BD, $BE, $BF, $C0, $C1` | Período `7` (`8` q/passo), `$FF` |
| `$26` | Nadando — subindo (`Swim2`) | `$BD, $BE, $BF, $C0, $C1` | Período `3` (`4` q/passo), `$FF` |
| `$27` | Nadando carregando Sonic (`SwimCarry`) | `$CF, $D0` | Período `4` (`5` q/passo), `$FF` |
| `$28` | Nadando cansado (`SwimTired`) | `$C2, $CD, $CE` | Período `$0B` (`12` q/passo), `$FF` |
| `$29` | Transformação Super Tails (Fase 3) | `$EB` (2x), depois `$EC/$ED` (5 pares) | Período `2` (`3` q/passo), `$FD, $00` (usa `ArtUnc_Tails_Extra`, pois `$EB >= $D1`) |

*Nota para pré-visualização / pose inicial:* o primeiro quadro de espera em pé do Tails é
**`mapping_frame = $AD` (`173` decimal)** em `Map_Tails`, acompanhado de `Obj_Tails_Tail` na
animação `$01` (quadros `$22..$26` de `Map_Tails_Tail`). Nunca usar `mapping_frame = $00` como
pose inicial.

---

## Objeto Separado das Caudas: Acoplamento, Rotação e Ordem de Desenho (`Obj_Tails_Tail`)

### 1. Acoplamento com o Corpo (`Obj_Tails_Tail_Main`, `sonic3k.asm:30057-30111@73de97c`)

1. **Criação:** instanciado em `Tails_Init` no slot fixo `Tails_tails` (`$FFCC0A`) com
   `mappings = Map_Tails_Tail` (`$344BB8`), `art_tile = ArtTile_Player_2_Tail` (`$06B0`, paleta 0),
   `priority = $100`, `width_pixels = $18`, `height_pixels = $18`, `render_flags = $04`, e
   `parent` (`offset +$30`) apontando para `Obj_Tails`.
2. **Herança a cada quadro (`sonic3k.asm:30069-30079@73de97c`):**
   - `tail.angle = parent.angle`
   - `tail.status = parent.status`
   - `tail.x_pos = parent.x_pos` (exatamente a mesma coordenada central — os deslocamentos visuais
     já vêm embutidos em `x_offset` e `y_offset` das peças de `Map_Tails_Tail`)
   - `tail.y_pos = parent.y_pos`
   - `tail.priority = parent.priority`
   - Copia o bit 15 (`high_priority`) de `parent.art_tile` para o bit 15 de `tail.art_tile`,
     preservando `ArtTile_Player_2_Tail` e linha de paleta `0`.
3. **Ordem de desenho (camada visual):**
   - `Player_1` (`$FFB000`) / `Player_2` (`$FFB04A`) executam `Draw_Sprite` **antes** do slot
     `Tails_tails` (`$FFCC0A`) dentro de `Run_Objects`, inserindo ambos no mesmo nível de prioridade
     (`$100`) da `Sprite_table_input` (`sonic3k.asm:36171-36183@73de97c`, `:36358-36378@73de97c`).
   - No VDP do Mega Drive, entradas que aparecem primeiro na tabela de atributos de sprite têm
     precedência visual sobre as posteriores (`docs/research/hardware.md:240`).
   - **Consequência obrigatória para renderizadores por ordem do pintor (Canvas 2D / WebGL):**
     desenhar **`Obj_Tails_Tail` atrás (antes) do corpo de `Obj_Tails`**.
4. **Invisibilidade durante invencibilidade pós-dano:** `Obj_Tails_Tail` não testa
   `parent.invulnerability_timer` diretamente, portanto nas piscadas pós-dano o corpo alterna
   visibilidade a cada 4 quadros enquanto a cauda continua seguindo `Obj_Tails_Tail_AniSelection`
   (e durante o recuo em `Hurt` `$1A/$1B`, a seleção é `$00` = invisível, já que as caudas estão
   desenhadas no próprio sprite de dano do corpo).

### 2. Seleção da Animação das Caudas (`Obj_Tails_Tail_AniSelection`, `sonic3k.asm:30081-30157@73de97c`)

1. Lê `key = parent.anim`.
2. **Override de empurrar (`sonic3k.asm:30083-30093@73de97c`):** se o bit `Status_Push` (bit 5 de
   `parent.status`) estiver ligado, `WindTunnel_flag_P2 == 0`, **e** `parent.mapping_frame` estiver
   no intervalo `$A9..$AC` (`169..172`), sobrescreve `key = $04`.
3. **Detector de mudança (`sonic3k.asm:30095-30098@73de97c`):** compara `key` com `tail.objoff_34`.
   Se for diferente, grava `tail.objoff_34 = key` e atualiza `tail.anim = Obj_Tails_Tail_AniSelection[key]`.
4. **Tabela de mapeamento `parent.anim -> tail.anim` e scripts `AniTails_Tail` (`General/Sprites/Tails/Anim - Tails Tail.asm:1-28@73de97c`):**

| `parent.anim` (corpo) | `tail.anim` | Comportamento das caudas | Quadros em `Map_Tails_Tail` | Período / controle |
|-----------------------|------------:|--------------------------|-----------------------------|--------------------|
| `$00` (`Walk`), `$01` (`Run`), `$06` (`Balance`), `$1F` (`Dash`), `$25..$28` (`Swim*`), `$1A/$1B` (`Hurt`), `$16..$18` (`Death`/`Drown`), `$29` (`SuperTransform`), demais não listados | `$00` | **Invisível** (as caudas já fazem parte dos quadros do corpo nessas poses!) | `$00` (0 peças) | Período `$20`, `$FF` |
| `$05` (`Wait`), `$08` (`Duck`) | `$01` | Balanço suave atrás do corpo (`Swish`) | `$22, $23, $24, $25, $26` | Período `7` (`8` q/passo), `$FF` |
| `$07` (`LookUp`) | `$02` | Agito rápido inicial (`Flick`) | `$22, $23, $24, $25, $26` | Período `3` (`4` q/passo), `$FD, $01` (transita para `$01`) |
| `$02` (`Roll`), `$03` (`Roll2`) | `$03` | **Direcional rotacionada em 8 setores** (seção 3 abaixo) | `$05..$14` (4 bancos × 4 quadros + flips) | Modo especial `$FC` (`4` q/passo) |
| `$04` (`Push`) | `$09` | Balanço empurrando | `$1E, $1F, $20, $21` | Período `9` (`10` q/passo), `$FF` |
| `$09` (`Spindash`) | `$07` | Cauda tremulando no Spin Dash | `$01, $02, $03, $04` | Período `2` (`3` q/passo), `$FF` |
| `$0D` (`Stop` / `Skid`) | `$08` | Cauda na derrapagem | `$1A, $1B, $1C, $1D` | Período `2` (`3` q/passo), `$FF` |
| `$14` (`Hang2`) | `$0A` | Cauda pendurada em polia/cipó | `$29, $2A, $2B, $2C` | Período `9` (`10` q/passo), `$FF` |
| `$20` (`Fly`), `$22` (`Carry`), `$24` (`FlyTired`) | `$0B` | **Hélice giratória no topo da cabeça (lenta)** | `$27, $28` (peça `4×1` = `32×8` px em `y = -20`, `x = -25`; `$28` tem H-flip) | Período `1` (`2` q/passo), `$FF` |
| `$21` (`Fly2` subindo), `$23` (`Ascend` subindo) | `$0C` | **Hélice giratória no topo da cabeça (rápida)** | `$27, $28` | Período `0` (`1` q/passo), `$FF` |

### 3. Algoritmo de Rotação das Caudas em Rolamento/Pulo (`tail.anim == $03`, modo `$FC`, `sonic3k.asm:29603-29646@73de97c`)

Quando `Obj_Tails_Tail_Main` chama `Animate_Tails_Part2` com `AniTails_Tail` e encontra o cabeçalho
`$FC` (`AniTails_Tail03`), executa:

1. Decrementa `tail.anim_frame_timer -= 1`. Se continuar `>= 0`, retorna sem alterar orientação nem
   `tail.mapping_frame`.
2. Calcula o ângulo de 8 bits do vetor de velocidade do pai:
   `angle = GetArcTan(parent.x_vel, parent.y_vel)` (`0..255`).
   *(No estágio bônus Slot Machine, `Current_zone == $15`, soma o byte de rotação `Stat_table` a `angle`.)*
3. Ajusta o ângulo pela orientação horizontal (`facing = tail.status & $01`):
   - Se `facing == 0` (olhando para a direita): `angle = (~angle) & $FF`.
   - Se `facing == 1` (olhando para a esquerda): `angle = (angle + $80) & $FF`.
4. Determina inversão de quadrante superior:
   - `angle = (angle + $10) & $FF`.
   - Se bit 7 de `angle` for `1` (`angle >= $80`): `flip_invert = $03` (inverte H-flip e V-flip); senão `flip_invert = 0`.
   - Atualiza os bits `1..0` de `tail.render_flags` com `facing ^ flip_invert`.
   - Se `reverse_gravity_flag != 0`: inverte o bit 1 (V-flip) de `tail.render_flags`.
     *(Em `Obj_Tails_Tail_Main`, `sonic3k.asm:30103-30107@73de97c`, a inversão final de gravidade invertida é **pulada** quando `tail.anim == 3`, evitando dupla inversão.)*
5. Seleciona o banco de direção (4 bancos de 4 quadros cada, cobrindo `8` direções de `45°` com os flips):
   - `bank_offset = (angle >> 3) & $0C` (valores possíveis: `0`, `4`, `8`, `12`).
     - `bank_offset == 0`: quadros `$05..$08` (cauda horizontal atrás).
     - `bank_offset == 4`: quadros `$09..$0C` (diagonal `45°`).
     - `bank_offset == 8`: quadros `$0D..$10` (vertical `90°`).
     - `bank_offset == 12`: quadros `$11..$14` (diagonal `135°`).
6. Recarrega `tail.anim_frame_timer = 3` (`4` quadros por passo), avança o script `AniTails_Tail03`
   (`$05, $06, $07, $08` com loop `$FF`) para gravar o quadro base em `tail.mapping_frame`, e soma
   `tail.mapping_frame = tail.mapping_frame + bank_offset`.

---

## Casos de Borda

1. **Voo no ar vs. nado subaquático na camada das caudas:** no voo (`$20..$24`), a hélice acima da
   cabeça de Tails é desenhada exclusivamente por `Obj_Tails_Tail` (`$27, $28`), enquanto o corpo
   (`$A0..$A4`) não contém a hélice. Já no nado (`$25..$28`), as caudas estão incluídas nos próprios
   quadros do corpo (`$BD..$C2, $CD..$D0`) e `Obj_Tails_Tail` seleciona `$00` (invisível). Um
   renderizador que omitir `Obj_Tails_Tail` exibirá Tails voando sem hélice, parado sem caudas e
   rolando sem rastro de caudas!
2. **Fronteira `$D1` (`209`) em `Tails_Load_PLC`:** quadros `0..208` leem azulejos de `ArtUnc_Tails`
   (`$3200E0`, metade Sonic 3); quadros `209..250` leem de `ArtUnc_Tails_Extra` (`$143D00`, metade
   S&K). Usar `ArtUnc_Tails` para quadros `>= $D1` (como `$EB..$ED` de Super Tails) produzirá
   gráficos corrompidos.
3. **Cache de DPLC separado entre corpo e caudas:** o corpo usa `Player_prev_frame_P2` e as caudas
   usam `Player_prev_frame_P2_tail`. Ao reiniciar fase ou trocar personagem, ambos devem ser
   invalidados (ex.: `$FF`) para garantir carga na primeira atualização.
4. **Nenhuma tabela de mapeamento separada para Super Tails:** ao contrário de `Map_SuperSonic` /
   `PLC_SuperSonic`, Super Tails continua usando `Map_Tails` e `PLC_Tails`; a única diferença visual
   no corpo é a animação de transformação `$29` (`$EB..$ED`) e o ciclo de cores em `PalCycle_SuperTails`.

---

## Bugs do Original

Nenhum bug sob `FixBugs` foi identificado nas rotinas `Animate_Tails`, `Tails_Load_PLC`,
`Tails_Tail_Load_PLC` ou `Obj_Tails_Tail` em `sonic3k.asm@73de97c`.

---

## Situação de Jogo que Exercita a Rotina

No Ato 1 da Angel Island com Tails solo (`player_mode == 2`):
1. Parado no início do ato (`mapping_frame = $AD` + `Obj_Tails_Tail` em `$01` = `$22..$26` atrás do corpo).
2. Acelerar continuamente de `0` até `> $0700` em terreno plano e em rampa/loop para percorrer as 3
   faixas de locomoção (`Walk` `$01..$08`, `Run` `$21..$24`, `Dash` `$C3..$C4`) com bancos de ângulo.
3. Rolar em rampa e pular em arco parabólico para validar a rotação direcional em 8 setores de
   `Obj_Tails_Tail` (`tail.anim = $03`, bancos `$05..$14` + flips).
4. Voar subindo (`tail.anim = $0C`, hélice rápida `$27/$28` a cada 1 quadro), planando/cansado
   (`tail.anim = $0B`, hélice lenta a cada 2 quadros) e mergulhar na água (`Pal_AIZ_Water` abaixo da
   superfície, `tail.anim = $00` durante nado `$25..$28`).

---

## Vetores de Teste Sintéticos

| Caso | Cenário | Entradas | Saídas esperadas | O que verifica |
|------|---------|----------|------------------|----------------|
| TS-1 | Extração DPLC do corpo abaixo e acima de `$D1` | (A) `body_frame = $AD` (`173`), entrada DPLC sintética `req = $7010`; (B) `body_frame = $EB` (`235`), entrada DPLC sintética `req = $3004` | (A) `art_base = $3200E0` (`ArtUnc_Tails`), `num_tiles = 8`, `start_tile = $010` (`16`), endereço ROM = `$3200E0 + 512 = $3202E0`. (B) `art_base = $143D00` (`ArtUnc_Tails_Extra`), `num_tiles = 4`, `start_tile = 4`, endereço ROM = `$143D00 + 128 = $143D80` | Seleção correta de metade da ROM no limiar `$D1` (`209`). |
| TS-2 | Extração DPLC das caudas (`Obj_Tails_Tail`) | `tail_frame = $27` (hélice de voo), entrada DPLC sintética `req = $3087` | `art_base = $336620` (`ArtUnc_Tails_Tail`), `num_tiles = 4`, `start_tile = $087` (`135`), endereço ROM = `$336620 + 135 * 32 = $337700` (`4` tiles = `128` bytes), destino `ArtTile_Player_2_Tail` (`$06B0`) | Leitura correta da metade Sonic 3 para `ArtUnc_Tails_Tail`. |
| TS-3 | Seleção das 3 faixas de velocidade em `Animate_Tails` | `player_anim = $00`, `player_angle = $00`, `facing_left = 0`, `player_anim_frame = 0`, `player_ground_vel` valendo: (A) `$0400`; (B) `$0640`; (C) `$0720` | (A) `AniTails00` (`Walk`), `mapping_frame = $07`, `timer = ($0800 - $0400) >> 8 = 4`; (B) `AniTails01` (`Run`), `mapping_frame = $21`, `timer = 1`; (C) `AniTails1F` (`Dash`), `mapping_frame = $C3`, `timer = 0` | Comutação correta nos limiares `$0600` e `$0700`. |
| TS-4 | Rotação direcional das caudas (`tail.anim = $03`) | `parent.x_vel = +$0200`, `parent.y_vel = -$0200` (subindo à direita, `GetArcTan = $E0`), `facing_left = 0`, `reverse_gravity_flag = 0`, `tail.anim_frame = 0`, `tail.anim_frame_timer = 0` | `angle = ~$E0 = $1F`; `$1F + $10 = $2F` (bit 7 = 0 -> `flip_invert = 0`, `render_flags` bits `1..0 = 0`); `bank_offset = ($2F >> 3) & $0C = 4`; `mapping_frame = $05 + 4 = $09` (diagonal `45°`), `timer = 3` | Cálculo exato de ângulo, flip e banco de rotação no modo `$FC`. |
| TS-5 | Seleção de `Obj_Tails_Tail` em voo vs. nado | (A) `parent.anim = $21` (voando subindo); (B) `parent.anim = $24` (voando cansado); (C) `parent.anim = $26` (nadando subindo) | (A) `tail.anim = $0C` (`$27/$28`, período `0`); (B) `tail.anim = $0B` (`$27/$28`, período `1`); (C) `tail.anim = $00` (`mapping_frame = $00`, invisível) | Hélice ativa no ar (2 velocidades) e oculta no nado. |
| TS-6 | Índices de paleta do ciclo Super Tails | Passo `p = 2` em `PalCycle_SuperTails` (`$003A8A + 12 = $003A96`), palavras sintéticas `[C0, C1, C2]` | `Normal_palette` índices `8`, `9` e `11` (`+$10, +$12, +$16`) recebem `C0`, `C1`, `C2`; índice `10` (`+$14`) permanece **intacto** | Preservação do índice `10` da linha 0 conforme `SuperHyper_PalCycle_ApplyTails`. |

---

## Dependências de Hardware

- **VDP — formato de azulejo 4bpp, peças de sprite e ordem de precedência:** `docs/research/hardware.md:190-245`. Na tabela de atributos de sprite (SAT), o menor índice tem prioridade sobre o maior, garantindo que o corpo de Tails sobreponha a junção das caudas em `Obj_Tails_Tail`.
- **CRAM e troca por linha de água (H-INT):** `docs/research/hardware.md:201-225` e `docs/specs/level/aiz1-water-palette-split.md`.

---

## Perguntas em Aberto

Nenhuma pendência técnica para extração em runtime na Fase 2.

---

## Fontes

- Clone `skdisasm@73de97c` (`docs/specs/SOURCES.md`), consultado em 2026-11-29:
  - `sonic3k.asm:4803-4835@73de97c`, `:4911-4917@73de97c` (`SuperHyper_PalCycle_NormalTails`, `SuperHyper_PalCycle_ApplyTails`, `PalCycle_SuperTails`).
  - `sonic3k.asm:26141-26196@73de97c`, `:26292-26300@73de97c` (`Tails_Init`, `Tails_Control`).
  - `sonic3k.asm:29393-29709@73de97c` (`Animate_Tails`, `Animate_Tails_Part2`, `Tails_Tail_Load_PLC`, `Tails_Load_PLC`).
  - `sonic3k.asm:30057-30160@73de97c` (`Obj_Tails_Tail`, `Obj_Tails_Tail_Main`, `Obj_Tails_Tail_AniSelection`, `AniTails_Tail`).
  - `sonic3k.asm:35045-35080@73de97c` (`Obj_SuperTailsBirds`), `:36171-36400@73de97c` (`Draw_Sprite`, `Render_Sprites`), `:200666-200690@73de97c` (`Pal_SonicTails`, `Pal_AIZ_Water`), `:201536-201558@73de97c` (`ArtUnc_Tails_Extra`, `Map_Tails`, `PLC_Tails`, `ArtKosM_SuperTailsBirds`).
  - `General/Sprites/Tails/Anim - Tails.asm:1-90@73de97c`, `General/Sprites/Tails/Anim - Tails Tail.asm:1-28@73de97c`, `General/Sprites/Tails/Map - Tails.asm:1-1087@73de97c`, `General/Sprites/Tails/DPLC - Tails.asm:1-1064@73de97c`, `General/Sprites/Tails/Map - Tails tails.asm:1-135@73de97c`, `General/Sprites/Tails/DPLC - Tails tails.asm:1-135@73de97c`.
  - `Lockon S3/LockOn Pointers.asm:380-389@73de97c`; `Levels/Misc/Palette pointers.asm:12,52@73de97c`; `Split/sk.txt:160,167,287,426@73de97c`; `Split/s3.txt:121-122@73de97c`.
  - `sonic3k.constants.asm:322@73de97c`, `:605-607@73de97c`, `:716-717@73de97c`, `:1433-1434@73de97c`.
- `docs/specs/rom/combined-map.md`, `docs/specs/player/sprites.md`, `docs/specs/level/aiz1-water-palette-split.md`, `docs/research/hardware.md:190-245`.
