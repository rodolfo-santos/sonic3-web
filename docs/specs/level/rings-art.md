# Arte, mapeamentos e animação global dos anéis (`ArtNem_RingHUDText`, `CMap_Ring`, `Map_Ring`, `ChangeRingFrame`)

| Campo | Valor |
|-------|-------|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (c) — complemento de arte e animação de anéis da Angel Island (`docs/KICKOFF.md:169-172`, `docs/specs/INDEX.md`, seção 6.1) |
| Status | implementada em src/original/level-objects.ts e web/main.ts |
| Atualizado em | 2026-11-07 |
| Fontes | `sonic3k.asm:9709-9731@73de97c`, `sonic3k.asm:18254-18760@73de97c`, `sonic3k.asm:35460-35939@73de97c`, `sonic3k.asm:199729-199768@73de97c`, `sonic3k.asm:202140-202141@73de97c`; `s3.asm:7468-7490@73de97c`; `General/Sprites/Ring/Map - Ring.asm:1-27@73de97c`, `General/Sprites/Ring/Anim - Ring Sparkle.asm:1-4@73de97c`, `General/Sprites/Ring/Anim - Ring.asm:1-3@73de97c`; `sonic3k.constants.asm:355@73de97c`, `sonic3k.constants.asm:879-885@73de97c`, `sonic3k.constants.asm:1435-1436@73de97c`; `Split/sk.txt:378@73de97c` |
| Escopo | Endereços exatos na ROM combinada de 4 MiB, layout de tiles em VRAM (`ArtTile_Ring`), formatos de `CMap_Ring` e `Map_Ring` (quadros `0..3` girando e `4..7` de brilho/coleta), linha de paleta 1 e temporização global (`Rings_frame_timer`, `Rings_frame` e tabela de consumo) |

---

## 1. Endereços na ROM combinada S3&K (4 MiB) e destino em VRAM

Na imagem combinada Sonic 3 & Knuckles (`4.194.304` bytes), toda a arte e as tabelas de mapeamento dos anéis residem na metade S&K (`$000000..$1FFFFF`):

| Símbolo na disassembly | Offset inicial na ROM | Offset final (exclusivo) | Tamanho em bytes | Compressão / Formato | Destino em VRAM / Uso | Fonte |
|------------------------|-----------------------|--------------------------|------------------|----------------------|-----------------------|-------|
| `ArtNem_RingHUDText` | `$192AEE` | `$192D2A` | `572` (`$023C`) | Nemesis (`docs/specs/compression/nemesis.md`) | Tile base `ArtTile_Ring = $06BC` (endereço VRAM `$D780`) | `sonic3k.asm:202140-202141@73de97c`; `Split/sk.txt:378@73de97c`; `sonic3k.constants.asm:1435@73de97c` |
| `CMap_Ring` | `$00EBEE` | `$00EC2E` | `64` (`$0040`) | Tabela fixa de 8 quadros × 8 bytes sem cabeçalho | Renderizador rápido de anéis estáticos da fase (`Render_Rings`) | `sonic3k.asm:18712-18760@73de97c` |
| `Map_Ring` (`Map_Ring_`) | `$01A99A` | `$01A9EE` | `84` (`$0054`) | Mapeamento padrão de sprites S3&K (9 offsets de 16 bits + 8 quadros de 1 peça + 1 quadro vazio) | Objetos dinâmicos de anel (`Obj_Ring`, `Obj_Bouncing_Ring`, `Obj_Attracted_Ring`) | `sonic3k.asm:35886-35887@73de97c`; `General/Sprites/Ring/Map - Ring.asm:1-27@73de97c` |
| `Ani_RingSparkle` | `$01A992` | `$01A99A` | `8` (`$0008`) | Script de animação de objeto (atraso `5`, quadros `4..7`, terminador `$FC`) | Brilho de coleta em objetos dinâmicos de anel | `sonic3k.asm:35884-35885@73de97c`; `General/Sprites/Ring/Anim - Ring Sparkle.asm:1-4@73de97c` |

### 1.1. Carga em VRAM e organização dos tiles 8×8 (`ArtTile_Ring = $06BC`)

O bloco `ArtNem_RingHUDText` é enfileirado nas listas padrão de carga de fase (`PLC_01` para Sonic em `sonic3k.asm:199732@73de97c`, `PLC_05` para Knuckles em `:199753@73de97c` e `PLC_07` para Tails em `:199766@73de97c`, detalhadas em `docs/specs/level/palettes-plc.md`) com destino em `ArtTile_Ring = $06BC` (endereço em bytes na VRAM: `$06BC * 32 = $D780`).

Os primeiros **14 tiles 8×8** (`$06BC` a `$06C9`, `448` bytes descompactados) pertencem aos anéis; a partir de `ArtTile_HUD = $06CA` (`+$0E`, `sonic3k.constants.asm:1436@73de97c`) ficam os rótulos de texto do HUD ("SCORE", "TIME", "RINGS"):

| Offset de tile relativo a `ArtTile_Ring` | Índice de tile em VRAM | Quantidade de tiles | Dimensão em pixels (L × A) | Conteúdo gráfico (ordem column-major do VDP) | Fonte |
|------------------------------------------|------------------------|--------------------:|----------------------------|----------------------------------------------|-------|
| `+$00` | `$06BC..$06BF` | `4` | `16 × 16` (`2 × 2` tiles) | Anel de frente (quadro 0) | `sonic3k.asm:18715-18716@73de97c`; `Map - Ring.asm:12@73de97c` |
| `+$04` | `$06C0..$06C3` | `4` | `16 × 16` (`2 × 2` tiles) | Anel inclinado a 45° (quadro 1 sem espelhamento; quadro 3 com espelhamento horizontal) | `sonic3k.asm:18721-18722@73de97c`, `:18733-18734@73de97c` |
| `+$08` | `$06C4..$06C5` | `2` | `8 × 16` (`1 × 2` tiles) | Anel de perfil / borda fina (quadro 2) | `sonic3k.asm:18727-18728@73de97c`; `Map - Ring.asm:16@73de97c` |
| `+$0A` | `$06C6..$06C9` | `4` | `16 × 16` (`2 × 2` tiles) | Brilho de coleta (usado nos quadros 4 a 7 com as 4 combinações de espelhamento H e V) | `sonic3k.asm:18739-18758@73de97c`; `Map - Ring.asm:20-26@73de97c` |

### 1.2. Linha de paleta e atributo base de tile

Todos os anéis (estáticos e dinâmicos) utilizam a **linha de paleta 1** (segunda linha de 16 cores da CRAM, compartilhada com o HUD e monitores):

- **Anéis estáticos da fase (`CMap_Ring`, `sonic3k.asm:18716@73de97c`):** atributo base `make_art_tile(ArtTile_Ring, 1, 0) = $26BC` (prioridade `0`, linha de paleta `1`, sem flip, tile base `$06BC`).
- **Anéis espalhados por dano (`Obj_Bouncing_Ring`, `sonic3k.asm:35626@73de97c`) e atraídos pelo escudo elétrico (`Obj_Attracted_Ring`, `sonic3k.asm:35753@73de97c`):** gravam `art_tile = make_art_tile(ArtTile_Ring, 1, 1) = $A6BC` (prioridade `1`, linha de paleta `1`, tile base `$06BC`).

---

## 2. Formato e valores exatos de `CMap_Ring` e `Map_Ring`

O jogo possui duas representações dos mesmos 8 quadros visuais do anel (`0..3` girando e `4..7` brilhando na coleta):

### 2.1. `CMap_Ring` — tabela compacta para anéis estáticos da fase (`sonic3k.asm:18712-18760@73de97c`)

Localizada em `$00EBEE..$00EC2E` (`64` bytes), `CMap_Ring` não possui tabela de offsets nem contador de peças por quadro, pois cada quadro do anel tem exatamente **1 peça de sprite** e ocupa **8 bytes fixos** (`index * 8`, `sonic3k.asm:18682@73de97c`):

- **Palavra 0 (`+$00`, 16 bits com sinal, big-endian):** deslocamento vertical `dy` em pixels relativo ao centro Y do anel (sempre `-8` = `$FFF8`).
- **Palavra 1 (`+$02`, 16 bits sem sinal, big-endian):** código de tamanho do VDP no byte baixo (`$0005` para `2×2` tiles = `16×16` px; `$0001` para `1×2` tiles = `8×16` px). `Render_Rings` lê a palavra e grava o byte baixo no byte de tamanho da Sprite Attribute Table (`sonic3k.asm:18686-18687@73de97c`).
- **Palavra 2 (`+$04`, 16 bits sem sinal, big-endian):** palavra de atributo do VDP já somada a `$26BC` (`make_art_tile($06BC, 1, 0)`):
  - Bit 15: prioridade (`0`).
  - Bits 14..13: linha de paleta (`01` = linha 1).
  - Bit 12: espelhamento vertical (`v_flip`, `$1000`).
  - Bit 11: espelhamento horizontal (`h_flip`, `$0800`).
  - Bits 10..0: índice do tile em VRAM (`$06BC + offset_tile`).
- **Palavra 3 (`+$06`, 16 bits com sinal, big-endian):** deslocamento horizontal `dx` em pixels relativo ao centro X do anel (`-8` = `$FFF8` para peças de `16` px de largura; `-4` = `$FFFC` para a peça de `8` px de largura do quadro 2).

### 2.2. `Map_Ring` — mapeamento padrão para objetos de anel (`General/Sprites/Ring/Map - Ring.asm:1-27@73de97c`)

Localizada em `$01A99A..$01A9EE` (`84` bytes), `Map_Ring` segue o formato padrão de mapeamentos de sprite do S3&K (mesmo formato documentado em `docs/specs/player/sprites.md`):

1. **Tabela inicial de 9 offsets de 16 bits com sinal (`$01A99A..$01A9AC`, `18` bytes):** deslocamentos em bytes relativos a `Map_Ring` para os quadros `0` a `8`:
   - Quadro 0: `$0012` (`18`)
   - Quadro 1: `$001A` (`26`)
   - Quadro 2: `$0022` (`34`)
   - Quadro 3: `$002A` (`42`)
   - Quadro 4: `$0032` (`50`)
   - Quadro 5: `$003A` (`58`)
   - Quadro 6: `$0042` (`66`)
   - Quadro 7: `$004A` (`74`)
   - Quadro 8 (vazio): `$0052` (`82`)
2. **Corpo dos quadros `0..7` (`8` bytes cada, `$01A9AC..$01A9EC`):**
   - `+$00` (16 bits): quantidade de peças = `$0001`.
   - `+$02` (8 bits com sinal): `dy` (`-8` = `$F8`).
   - `+$03` (8 bits sem sinal): tamanho VDP (`$05` ou `$01`).
   - `+$04` (16 bits sem sinal): atributo relativo (somado em tempo de desenho ao `art_tile` do objeto).
   - `+$06` (16 bits com sinal): `dx` (`-8` = `$FFF8` ou `-4` = `$FFFC`).
3. **Corpo do quadro `8` (`$01A9EC..$01A9EE`, `2` bytes):** quantidade de peças = `$0000` (quadro em branco).

### 2.3. Tabela completa dos quadros `0..7` (e quadro `8`)

| Quadro | Papel visual | `dy` (px) | Tamanho VDP (`L×A`) | Offset de tile | Espelhamento (`h_flip`, `v_flip`) | Atributo relativo (`Map_Ring`) | Atributo absoluto (`CMap_Ring`) | `dx` (px) | Fonte |
|-------:|--------------|----------:|---------------------|----------------|-----------------------------------|--------------------------------|---------------------------------|----------:|-------|
| `0` | Giro 0° (frente) | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$00` (`$06BC`) | nenhum (`0, 0`) | `$0000` | `$26BC` | `-8` (`$FFF8`) | `sonic3k.asm:18713-18717@73de97c`; `Map - Ring.asm:11-12@73de97c` |
| `1` | Giro 45° | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$04` (`$06C0`) | nenhum (`0, 0`) | `$0004` | `$26C0` | `-8` (`$FFF8`) | `sonic3k.asm:18719-18723@73de97c`; `Map - Ring.asm:13-14@73de97c` |
| `2` | Giro 90° (perfil fino) | `-8` (`$FFF8`) | `$01` (`8×16` px) | `+$08` (`$06C4`) | nenhum (`0, 0`) | `$0008` | `$26C4` | `-4` (`$FFFC`) | `sonic3k.asm:18725-18729@73de97c`; `Map - Ring.asm:15-16@73de97c` |
| `3` | Giro 135° | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$04` (`$06C0`) | horizontal (`1, 0`) | `$0804` | `$2EC0` | `-8` (`$FFF8`) | `sonic3k.asm:18731-18735@73de97c`; `Map - Ring.asm:17-18@73de97c` |
| `4` | Brilho 1 (coleta) | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$0A` (`$06C6`) | nenhum (`0, 0`) | `$000A` | `$26C6` | `-8` (`$FFF8`) | `sonic3k.asm:18737-18741@73de97c`; `Map - Ring.asm:19-20@73de97c` |
| `5` | Brilho 2 (coleta) | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$0A` (`$06C6`) | ambos H+V (`1, 1`) | `$180A` | `$3EC6` | `-8` (`$FFF8`) | `sonic3k.asm:18743-18747@73de97c`; `Map - Ring.asm:21-22@73de97c` |
| `6` | Brilho 3 (coleta) | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$0A` (`$06C6`) | horizontal (`1, 0`) | `$080A` | `$2EC6` | `-8` (`$FFF8`) | `sonic3k.asm:18749-18753@73de97c`; `Map - Ring.asm:23-24@73de97c` |
| `7` | Brilho 4 (coleta) | `-8` (`$FFF8`) | `$05` (`16×16` px) | `+$0A` (`$06C6`) | vertical (`0, 1`) | `$100A` | `$36C6` | `-8` (`$FFF8`) | `sonic3k.asm:18755-18759@73de97c`; `Map - Ring.asm:25-26@73de97c` |
| `8` | Vazio (só em `Map_Ring`) | — | `0` peças | — | — | — | — | — | `Map - Ring.asm:27@73de97c` |

---

## 3. Temporização global de animação dos anéis (`ChangeRingFrame` e brilho de coleta)

### 3.1. Variáveis de RAM de animação de anéis

| Símbolo / Campo | Endereço | Largura | Significado | Fonte |
|-----------------|----------|---------|-------------|-------|
| `Rings_frame_timer` | `$FFFEB2` | 8 bits com sinal | Contador regressivo de quadros (de `7` até `-1`, recarregado com `7`: período de `8` quadros de vídeo por passo) | `sonic3k.constants.asm:879@73de97c`; `sonic3k.asm:9710-9712@73de97c` |
| `Rings_frame` | `$FFFEB3` | 8 bits sem sinal | Quadro global atual dos anéis estáticos (`0`, `1`, `2` ou `3`) | `sonic3k.constants.asm:880@73de97c`; `sonic3k.asm:9713-9714@73de97c` |
| `Ring_spill_anim_counter` | `$FFFEB6` | 8 bits sem sinal | Contador regressivo de vida e velocidade de giro dos anéis espalhados por dano (`255` ao espalhar, cai `1` por quadro até `0`) | `sonic3k.constants.asm:883@73de97c`; `sonic3k.asm:9717-9726@73de97c`, `:35631@73de97c` |
| `Ring_spill_anim_frame` | `$FFFEB7` | 8 bits sem sinal | Quadro atual (`0..3`) dos anéis espalhados (`Obj_Bouncing_Ring`) | `sonic3k.constants.asm:884@73de97c`; `sonic3k.asm:9725@73de97c` |
| `Ring_spill_anim_accum` | `$FFFEB8` | 16 bits sem sinal | Acumulador de fase rotacionado para desacelerar gradualmente o giro dos anéis espalhados | `sonic3k.constants.asm:885@73de97c`; `sonic3k.asm:9721-9723@73de97c` |
| `Ring_status_table` | `$FFEA00` | `512` palavras de 16 bits (`$0400` bytes) | Estado individual de cada anel da fase (`$0000` = girando normal; `$0104..$0607` = brilhando; `$FFFF` = coletado e oculto) | `sonic3k.constants.asm:355@73de97c`; `sonic3k.asm:18395-18420@73de97c` |
| `Ring_consumption_table` | `$FFEF80` | `2` bytes (contador) + até `39` palavras (`$0080` bytes) | Lista compacta dos ponteiros de RAM em `Ring_status_table` dos anéis que estão atualmente animando o brilho de coleta | `sonic3k.constants.asm:462-464@73de97c`; `sonic3k.asm:18395-18420@73de97c` |

### 3.2. Giro sincronizado global (`ChangeRingFrame`, `sonic3k.asm:9709-9731@73de97c`)

A sub-rotina `ChangeRingFrame` é chamada uma vez por quadro no laço principal da fase (`sonic3k.asm:7942@73de97c`):

1. **Anéis estáticos (`Rings_frame_timer` e `Rings_frame`, `sonic3k.asm:9710-9715@73de97c`):**
   - Subtrai `1` de `Rings_frame_timer` (aritmética de 8 bits com sinal: `Rings_frame_timer = (Rings_frame_timer - 1) & $FF`).
   - Se o resultado for **não negativo** em complemento de 2 de 8 bits (`0 <= Rings_frame_timer <= 127`, isto é, bit 7 == `0`): mantém `Rings_frame` inalterado.
   - Se o resultado for **negativo** (`Rings_frame_timer == $FF` = `-1`, isto é, passou de `0` para `-1`):
     - Recarrega `Rings_frame_timer = 7` (`$07`).
     - Avança o quadro: `Rings_frame = (Rings_frame + 1) & $03`.
   - Assim, cada quadro (`0`, `1`, `2`, `3`) permanece visível por exatamente **8 quadros de vídeo** (com o contador descendo de `7` até `0`), completando um ciclo de rotação a cada **32 quadros** (~`0,534` s em NTSC).
2. **Anéis espalhados por dano (`Ring_spill_anim_*`, `sonic3k.asm:9717-9727@73de97c`):**
   - Se `Ring_spill_anim_counter != 0`:
     - Lê `counter = Ring_spill_anim_counter` (8 bits sem sinal, `1..255`).
     - Soma ao acumulador de 16 bits: `accum = (Ring_spill_anim_accum + counter) & $FFFF` e grava em `Ring_spill_anim_accum`.
     - Rotaciona `accum` de 16 bits para a esquerda em 7 bits (equivalente a `(accum >> 9) & $03`) e aplica a máscara `& $03`, gravando o resultado (`0..3`) em `Ring_spill_anim_frame`.
     - Decrementa `Ring_spill_anim_counter = (Ring_spill_anim_counter - 1) & $FF`.

### 3.3. Animação de brilho (sparkle) na coleta (`sonic3k.asm:18395-18420@73de97c`, `:18549@73de97c`)

1. **Anéis estáticos da fase (`Ring_status_table` e `Render_Rings`, `sonic3k.asm:18395-18420@73de97c`, `:18665-18680@73de97c`):**
   - Enquanto um anel da fase não foi coletado, sua palavra em `Ring_status_table` vale `$0000`. Em `Render_Rings`, como o byte baixo é `0`, o jogo usa `Rings_frame` (`0..3`) para indexar `CMap_Ring` (`sonic3k.asm:18677-18680@73de97c`).
   - No quadro em que o jogador coleta o anel (`Test_Ring_Collisions`, `sonic3k.asm:18549@73de97c`), a palavra em `Ring_status_table` recebe `$0604` (byte alto = timer `6`, byte baixo = quadro `4`), o endereço dessa entrada é inserido em `Ring_consumption_table` e `GiveRing` é chamada.
   - Em cada quadro subsequente, a rotina de manutenção do gerenciador de anéis (`sonic3k.asm:18395-18420@73de97c`) percorre as entradas ativas em `Ring_consumption_table`:
     - Decrementa o byte alto (timer) em `1`.
     - Quando o byte alto chega a `0`: recarrega o byte alto com `6` e incrementa o byte baixo (quadro) em `+1` (`4 -> 5 -> 6 -> 7 -> 8`).
     - Enquanto o byte baixo for `4`, `5`, `6` ou `7`, `Render_Rings` lê esse byte baixo (pois é diferente de zero) e desenha o respectivo quadro de brilho de `CMap_Ring` por **6 quadros de vídeo** cada (totalizando `24` quadros de brilho).
     - Quando o byte baixo atinge `8` (`sonic3k.asm:18407-18414@73de97c`), a palavra em `Ring_status_table` é substituída por `$FFFF` (`-1`, que faz `Render_Rings` ignorar o anel no teste de sinal em `sonic3k.asm:18665-18666@73de97c`) e a entrada é removida de `Ring_consumption_table`.
2. **Objetos dinâmicos de anel (`Ani_RingSparkle`, `General/Sprites/Ring/Anim - Ring Sparkle.asm:1-4@73de97c`):**
   - Usam `Animate_Sprite` com atraso de cabeçalho `5` (`6` quadros de vídeo por passo, `5..0`), percorrendo os quadros `4, 5, 6, 7` e executando o comando `$FC` ao final, que incrementa `routine` em `+2` para deletar o objeto (`sonic3k.asm:35478-35485@73de97c`, `:35705-35712@73de97c`).

---

## 4. Vetores de teste sintéticos (`RG-1` a `RG-4`)

Vetores sintéticos construídos manualmente para validar os testes unitários da engine (`E1`), sem dados copiados da ROM.

### Vetor `RG-1` — Ciclo de temporização global (`ChangeRingFrame`)

- **Estado inicial:** `Rings_frame_timer = 1`, `Rings_frame = 3`, `Ring_spill_anim_counter = 0`.
- **Quadro 1:**
  - `Rings_frame_timer` decrementa de `1` para `0` (não negativo).
  - `Rings_frame` permanece `3`.
- **Quadro 2:**
  - `Rings_frame_timer` decrementa de `0` para `-1` (`$FF`, negativo em 8 bits com sinal).
  - Recarrega `Rings_frame_timer = 7`.
  - Incrementa e mascara `Rings_frame = (3 + 1) & 3 = 0`.
- **Quadros 3 a 9 (7 quadros seguintes):**
  - `Rings_frame_timer` cai de `7` até `0`; `Rings_frame` permanece `0` durante todos os 8 quadros (quadros 2 a 9).
- **Quadro 10:**
  - `Rings_frame_timer` passa para `-1` → recarrega `7` e avança `Rings_frame = 1`.

### Vetor `RG-2` — Geometria e atributos em `CMap_Ring` para os quadros de giro (`0..3`)

- **Cenário:** Um anel estático na fase em `(ring_x, ring_y) = (320, 200)` com câmera em `(camera_x, camera_y) = (160, 100)`, `Screen_Y_wrap_value = $07FF`, status `$0000` em `Ring_status_table`.
- **Coordenadas base de tela (`Render_Rings`, `sonic3k.asm:18667-18676@73de97c`):**
  - `screen_y_base = ((200 - 100 + 8) & $07FF) + $78 = 108 + 120 = 228` (`$00E4`, equivalente a `200 - 100 + 128`).
  - `screen_x_base = 320 - 160 + $80 = 160 + 128 = 288` (`$0120`).
- **Saída na Sprite Attribute Table conforme `Rings_frame`:**
  - **`Rings_frame = 0` (frente):** `Y = 228 + (-8) = 220` (`$00DC`), tamanho = `$05` (`16×16`), atributo = `$26BC` (paleta 1, tile `$06BC`, sem flip), `X = 288 + (-8) = 280` (`$0118`).
  - **`Rings_frame = 1` (45°):** `Y = 220` (`$00DC`), tamanho = `$05` (`16×16`), atributo = `$26C0` (paleta 1, tile `$06C0`, sem flip), `X = 280` (`$0118`).
  - **`Rings_frame = 2` (perfil fino 8×16):** `Y = 220` (`$00DC`), tamanho = `$01` (`8×16`), atributo = `$26C4` (paleta 1, tile `$06C4`, sem flip), `X = 288 + (-4) = 284` (`$011C`).
  - **`Rings_frame = 3` (135° espelhado):** `Y = 220` (`$00DC`), tamanho = `$05` (`16×16`), atributo = `$2EC0` (paleta 1, tile `$06C0`, `h_flip = 1`), `X = 280` (`$0118`).

### Vetor `RG-3` — Sequência de brilho de coleta (sparkle `4..7`) e descarte (`$FFFF`)

- **Cenário:** O anel estático no índice `k` de `Ring_status_table` é tocado pelo jogador no quadro `T = 0`.
- **Evolução esperada da palavra `Ring_status_table[k]`:**
  - **Quadro `T = 0` (coleta em `Test_Ring_Collisions`):** `Ring_status_table[k] = $0604` (desenha quadro `4`: atributo `$26C6`, sem flip).
  - **Quadros `T = 1..5`:** o byte alto cai de `6` para `5, 4, 3, 2, 1`; o byte baixo continua `4` (6 quadros visíveis no quadro `4`).
  - **Quadro `T = 6`:** o byte alto chega a `0` → recarrega `6` e incrementa o byte baixo para `5` (`$0605`, atributo `$3EC6`, `h_flip = 1`, `v_flip = 1`).
  - **Quadro `T = 12`:** transita para `$0606` (quadro `6`, atributo `$2EC6`, `h_flip = 1`, `v_flip = 0`).
  - **Quadro `T = 18`:** transita para `$0607` (quadro `7`, atributo `$36C6`, `h_flip = 0`, `v_flip = 1`).
  - **Quadro `T = 24`:** o byte alto de `$0107` decrementa para `0`, o byte baixo incrementa para `8` → a rotina detecta `frame == 8`, grava `Ring_status_table[k] = $FFFF` (`-1`, oculto permanentemente) e remove o ponteiro de `Ring_consumption_table`.

### Vetor `RG-4` — Desaceleração do giro de anéis espalhados (`Ring_spill_anim_*`)

- **Estado inicial (no momento do dano, `sonic3k.asm:35631@73de97c`):** `Ring_spill_anim_counter = $FF` (`255`), `Ring_spill_anim_accum = $0000`.
- **Quadro 1 (`ChangeRingFrame`):**
  - `accum = ($0000 + $00FF) & $FFFF = $00FF`.
  - `Ring_spill_anim_frame = ($00FF >> 9) & $03 = 0`.
  - `Ring_spill_anim_counter = $FE` (`254`).
- **Quadro 2 (`ChangeRingFrame`):**
  - `accum = ($00FF + $00FE) & $FFFF = $01FD`.
  - `Ring_spill_anim_frame = ($01FD >> 9) & $03 = 0`.
  - `Ring_spill_anim_counter = $FD` (`253`).
- **Quadro 3 (`ChangeRingFrame`):**
  - `accum = ($01FD + $00FD) & $FFFF = $02FA`.
  - `Ring_spill_anim_frame = ($02FA >> 9) & $03 = 1` (avança para o quadro `1` no 3º quadro quando `counter` está próximo de `255`).
  - `Ring_spill_anim_counter = $FC` (`252`).

---

## 5. Fontes

| Arquivo | Linhas (@73de97c) | Conteúdo consultado |
|---------|-------------------|---------------------|
| `sonic3k.asm` | `9709-9731` | `ChangeRingFrame`: atualização de `Rings_frame_timer`, `Rings_frame` e `Ring_spill_anim_*` |
| `sonic3k.asm` | `18254-18760` | `Load_Rings`, manutenção de `Ring_consumption_table`, `Test_Ring_Collisions`, `Render_Rings` e `CMap_Ring` |
| `sonic3k.asm` | `35460-35939` | `Obj_Ring`, `GiveRing`, `Obj_Bouncing_Ring`, `Obj_Attracted_Ring`, inclusão de `Ani_RingSparkle` e `Map_Ring` |
| `sonic3k.asm` | `199729-199768`, `202140-202141` | `PLC_01`, `PLC_05`, `PLC_07` e inclusão de `ArtNem_RingHUDText` |
| `General/Sprites/Ring/Map - Ring.asm` | `1-27` | Mapeamentos de peças de `Map_Ring_` (quadros `0..8`) |
| `General/Sprites/Ring/Anim - Ring Sparkle.asm` | `1-4` | Script de animação `Ani_RingSparkle_` |
| `General/Sprites/Ring/Anim - Ring.asm` | `1-3` | Script de animação `Ani_Ring_` |
| `sonic3k.constants.asm` | `355`, `462-464`, `879-885`, `1435-1436` | Endereços de RAM e constantes `ArtTile_Ring` (`$06BC`) e `ArtTile_HUD` (`$06CA`) |
| `Split/sk.txt` | `378` | Intervalo exato `$192AEE..$192D2A` de `ArtNem_RingHUDText` na ROM |
