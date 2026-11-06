# Paletas de cores e carregador de padrões: `LoadPalette`, `Load_PLC`, `PalPoint`, `Offs_PLC`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:293`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Subsistema | fase (paletas de cores e carregamento de arte via Nemesis) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o sistema de carregamento de cores e de arte comprimida sob demanda:
1. `LoadPalette` e variantes: carrega tabelas de cores da ROM para a memória de paletas (CRAM)
   utilizando a tabela descritora `PalPoint`, com suporte a buffers de interpolação para fade e
   separação entre paletas terrestres e subaquáticas.
2. `Load_PLC` e variantes: consulta a tabela de listas de padrões `Offs_PLC` e enfileira requisições
   de descompactação Nemesis na fila `Nem_decomp_queue` para transferência assíncrona para a VRAM.

## Fontes da disassembly

- `sonic3k.asm:5346-5416@73de97c` — `LoadPalette`, `LoadPalette_Immediate`, `LoadPalette2`, `LoadPalette2_Immediate`.
- `sonic3k.asm:7665@73de97c`, `sonic3k.asm:10636@73de97c`, `sonic3k.asm:100262@73de97c` — configuração do registrador `$87` do VDP (`$8720`, cor de fundo / backdrop na linha 2, cor 0 da CRAM).
- `sonic3k.asm:38899-39015@73de97c` — `AIZ1_Resize` (troca imediata para `PalID_AIZ` em `Camera_X_pos >= $1308` e ajustes dinâmicos em `Normal_palette_line_3 + $1E`).
- `sonic3k.asm:2026-2132@73de97c` — `Load_PLC`, `Load_PLC_Raw`, `Load_PLC_2`, `Clear_Nem_Queue`.
- `sonic3k.asm:199596-199680@73de97c` — tabela `Offs_PLC` no S3&K.
- `sonic3k.asm:200654-200690@73de97c` — inclusão de `PalPoint` e blocos binários `Pal_SonicTails`, `Pal_AIZIntro`, `Pal_AIZ`, `Pal_AIZFire`.
- `Levels/Misc/Palette pointers.asm:1-74@73de97c` — tabela `PalPoint` e macro `palptr`.
- `s3.asm:4728-4798@73de97c` — rotinas de paleta no Sonic 3 sozinho.
- `s3.asm:2160-2249@73de97c` — rotinas de PLC no Sonic 3 sozinho.
- `s3.asm:115753-115837@73de97c` — tabela `Offs_PLC` no Sonic 3 sozinho.
- Data de acesso: 2026-11-02.

## Entradas

- Identificador numérico da paleta (`Palette_ID`, 8 bits sem sinal): índice na tabela `PalPoint`.
- Identificador numérico do PLC (`PLC_ID`, 8 bits sem sinal): índice na tabela `Offs_PLC`.
- Tabela `PalPoint` (`Levels/Misc/Palette pointers.asm:9-74@73de97c`).
- Tabela `Offs_PLC` (`sonic3k.asm:199596@73de97c`).

## Saídas e efeitos

- Buffers de paleta em RAM:
  - `Target_palette` (`$FFFC80`, 128 bytes): buffer alvo de terra, usado para transições de escurecimento ou clareamento (`Pal_FadeToBlack`, `Pal_FadeFromWhite`).
  - `Normal_palette` (`$FFFC00`, 128 bytes): buffer ativo de terra, transferido diretamente para a CRAM pelo VDP a cada quadro vertical.
  - `Target_water_palette` (`$FFF000`, 128 bytes): buffer alvo subaquático.
  - `Water_palette` (`$FFF080`, 128 bytes): buffer ativo subaquático para linhas de varredura sob a água.
- Fila de descompactação Nemesis (`Nem_decomp_queue`, `$FFF680`): preenchida com as entradas de 6 bytes de cada fatia gráfica a ser descompactada em VRAM.

## Estrutura das tabelas descritoras

### 1. Tabela de ponteiros de paleta (`PalPoint`, 8 bytes por entrada)

Cada entrada na tabela `PalPoint` descreve uma paleta individual ou conjunto de linhas:

| Deslocamento | Tamanho | Descrição |
|--------------|---------|-----------|
| `+$00` | 32 bits | Ponteiro na ROM para os dados brutos de cores em formato BGR do Mega Drive. |
| `+$04` | 16 bits | Endereço relativo de destino no buffer de RAM (ex.: `Normal_palette_line_2` = `$FC20`, `Normal_palette` = `$FC00`). |
| `+$06` | 16 bits | Contador de laço em dwords: número de dwords (4 bytes) da transferência menos 1 (`(tamanho_bytes >> 2) - 1`). |

Estrutura das linhas de paleta no Mega Drive (total de 4 linhas x 16 cores = 64 cores de 16 bits = 128 bytes):
- Linha 0 (cores 0..15, `Normal_palette` em `$FFFC00`..`$FFFC1F`): paleta do personagem jogável (Sonic, Tails, Knuckles) e HUD.
- Linha 1 (cores 16..31, `Normal_palette_line_2` em `$FFFC20`..`$FFFC3F`): cores do primeiro plano da fase.
- Linha 2 (cores 32..47, `Normal_palette_line_3` em `$FFFC40`..`$FFFC5F`): cores secundárias do cenário e vegetação.
- Linha 3 (cores 48..63, `Normal_palette_line_4` em `$FFFC60`..`$FFFC7F`): cores do plano de fundo e inimigos.

### 1.1. Cor de backdrop do VDP (registrador `$87`)

- Na inicialização da fase (`Level`, `sonic3k.asm:7665@73de97c`, `sonic3k.asm:10636@73de97c`) e no retorno de tela (`sonic3k.asm:100262@73de97c`), o jogo grava a palavra `$8720` na porta de controle do VDP (`$C00004`).
- No registrador `$87` do VDP, os bits 5..4 definem a linha de paleta (`2`, zero-indexada) e os bits 3..0 definem o índice da cor (`0`).
- Portanto, a cor de fundo global da tela (backdrop exibido onde tanto o Plano A quanto o Plano B possuem índice de cor 0 transparente) é **sempre a Linha 2, Cor 0 da CRAM**, correspondente a `Normal_palette_line_3 + $00` (`$FFFC40`, índice global de cor 32 na CRAM), e **não** a cor 0 da linha 0 (`$FFFC00`) nem preto fixo (`$0000`).

### 2. Tabela de deslocamento de listas de padrões (`Offs_PLC`)

- Tabela de palavras de 16 bits indexada por `PLC_ID`:
  - Cada entrada contém o deslocamento relativo a `Offs_PLC` até a lista na ROM: `offset = Offs_PLC[PLC_ID * 2]`.
- Cada lista de padrões na ROM possui a seguinte estrutura:
  - Palavra 0 (`+$00`): número de itens da lista menos 1 (`item_count - 1`). Se for negativo (`$FFFF`), a lista é vazia.
  - Entradas subsequentes (6 bytes por item):
    - Dword 0 (`+$00`): ponteiro na ROM para o bloco comprimido com Nemesis (`fromROMaddr`).
    - Word 4 (`+$04`): endereço de destino em VRAM em bytes (`toVRAMtile << 5`).

## Endereços na ROM de 4 MiB e constantes da Angel Island

- **Tabela `PalPoint` (`sonic3k.asm:200654@73de97c`, `Levels/Misc/Palette pointers.asm:1-74@73de97c`, `Split/sk.txt:232,157@73de97c`):**
  - Endereço inicial na ROM: `$0A872C` (66 entradas de 8 bytes = 528 bytes, de `$0A872C` a `$0A893B`).
  - `PalID_SonicTails` (`$03`, entrada em `$0A8744`): dados em `Pal_SonicTails = $0A8A3C` (32 bytes = `$20` bytes carregados; `Split/sk.txt:160@73de97c`), destino `Normal_palette` (`$FC00`, linha 0 da CRAM, cores 0..15), contador de dwords `$0007` (8 dwords = 16 cores).
  - `PalID_Knuckles` (`$05`, entrada em `$0A8754`): dados em `Pal_Knuckles = $0A8AFC` (`Split/sk.txt:162@73de97c`), destino `Normal_palette` (`$FC00`, linha 0 da CRAM, cores 0..15), tamanho `$20` bytes (16 cores, contador de dwords `$0007`).
  - `PalID_AIZIntro` (`$0A`, entrada em `$0A877C`, `Levels/Misc/Palette pointers.asm:19@73de97c`): dados em `Pal_AIZIntro = $0A8B1C` (`$0A8B1C..$0A8B7B`, 96 bytes = `$60` bytes; `Split/sk.txt:163@73de97c`), destino `Normal_palette_line_2` (`$FC20`, a partir da **linha 1 da CRAM**, cor 16), contador de dwords `$0017` (24 dwords = 96 bytes = **48 cores**, preenchendo as **linhas 1, 2 e 3 da CRAM**, cores 16..63).
  - `PalID_AIZFire` (`$0B`, entrada em `$0A8784`, `Levels/Misc/Palette pointers.asm:20@73de97c`): dados em `Pal_AIZFire = $0A8BDC` (`$0A8BDC..$0A8C3B`, 96 bytes; `Split/sk.txt:165@73de97c`), destino `Normal_palette_line_2` (`$FC20`, linhas 1..3 da CRAM), tamanho `$60` bytes (48 cores, contador `$0017`).
  - `PalID_AIZ` (`$2A` = 42 decimal, entrada na tabela `PalPoint` em `$0A872C + (42 * 8) = $0A887C`, `Levels/Misc/Palette pointers.asm:51@73de97c`, `sonic3k.asm:200678-200679@73de97c`):
    - Ponteiro de origem na ROM: `Pal_AIZ = $0A8B7C` (intervalo `$0A8B7C..$0A8BDB`; `Split/sk.txt:164@73de97c`).
    - Tamanho exato: `96` bytes (`$60` bytes = `48` palavras de 16 bits big-endian = `24` dwords; campo contador da entrada = `$0017`, isto é, `24 - 1`).
    - Destino em RAM: `Normal_palette_line_2` (`$FC20`, isto é, `$FFFC20`..`$FFFC7F`, ou `$FFFD20`..`$FFFD7F` via `LoadPalette`), preenchendo as **linhas 1, 2 e 3 da CRAM** (cores 16..63: linha 1 em `$FFFC20..$FFFC3F`, linha 2 em `$FFFC40..$FFFC5F`, linha 3 em `$FFFC60..$FFFC7F`).
    - Quando é usada: paleta principal da **Selva Principal da Angel Island Ato 1** (`X >= $1308`), em conjunto com os blocos secundários `AIZ1_16x16_MainLevel_Kos` (`$3A458A`, descompactados a partir de `Block_table + $0268`, bloco `$004D`) e os azulejos secundários `AIZ1_8x8_MainLevel_KosM` (`$3A944E`, descompactados a partir do byte VRAM `$17C0`, azulejo `$00BE`). É carregada diretamente por `LoadLevelLoadBlock2` quando se usa a entrada 26 de `LevelLoadBlock` (`$0D00` em `$09217C`, ao iniciar direto na selva sem introdução) ou por `AIZ1_Resize` (`sonic3k.asm:38929-38930@73de97c`) via `LoadPalette_Immediate(PalID_AIZ)` assim que `Camera_X_pos >= $1308`.
  - `PalID_AIZ_Water` (`$2B`, entrada em `$0A8884`, `Levels/Misc/Palette pointers.asm:52@73de97c`): dados em `Pal_AIZ_Water = $0A8C9C` (`$0A8C9C..$0A8D1B`, 128 bytes; `Split/sk.txt:167@73de97c`), destino `Normal_palette` (`$FC00`, redirecionado por `LoadPalette2` para `Water_palette`), tamanho `$80` bytes (64 cores = todas as 4 linhas subaquáticas, contador `$001F`).
  - `PalID_AIZ2_Water` (`$2C`, entrada em `$0A888C`, `Levels/Misc/Palette pointers.asm:53@73de97c`): dados em `Pal_AIZ2_Water = $0A8D1C` (`$0A8D1C..$0A8D9B`, 128 bytes; `Split/sk.txt:168@73de97c`), destino `Normal_palette`, tamanho `$80` bytes (64 cores, contador `$001F`).
  - `PalID_AIZBoss` (`$30`, entrada em `$0A88AC`, `Levels/Misc/Palette pointers.asm:57@73de97c`): dados em `Pal_AIZBoss = $0A8C3C` (`$0A8C3C..$0A8C9B`, 96 bytes; `Split/sk.txt:166@73de97c`), destino `Normal_palette_line_2` (`$FC20`, linhas 1..3), tamanho `$60` bytes (48 cores, contador `$0017`).
- **Tabela `Offs_PLC` (`sonic3k.asm:199596@73de97c`):**
  - Endereço inicial na ROM: `$09238C` (124 palavras de 16 bits = 248 bytes, de `$09238C` a `$092483`).
  - `PLCID_0A` (`$0A`): lista `PLC_0A` (gráficos da introdução de AIZ).
  - `PLCID_0B` (`$0B`): lista `PLC_0B` (gráficos gerais do Ato 1).
  - `PLCID_0C` (`$0C`): lista `PLC_0C_0D` (gráficos gerais do Ato 2).

## Algoritmo

### 1. Carregamento de paletas (`LoadPalette` e variantes)

1. **`LoadPalette` (carrega para o buffer de transição / fade; `sonic3k.asm:5346-5359@73de97c`):**
   - Calcular o deslocamento na tabela `PalPoint`: `offset = Palette_ID << 3` (multiplicação por 8).
   - Ler os dados da entrada:
     - `ROM_ptr = PalPoint[offset]` (32 bits).
     - `RAM_addr = PalPoint[offset + 4]` (16 bits).
     - `loop_count = PalPoint[offset + 6]` (16 bits).
   - Somar a diferença `Target_palette - Normal_palette` (`+$0080`) a `RAM_addr` para redirecionar o destino para o buffer alvo.
   - Copiar em laço `loop_count + 1` dwords (4 bytes cada) de `ROM_ptr` para `RAM_addr`.
2. **`LoadPalette_Immediate` (carrega direto para o buffer ativo de vídeo; `sonic3k.asm:5365-5378@73de97c`):**
   - Executa a mesma leitura, porém grava diretamente em `RAM_addr` (isto é, em `Normal_palette`), surtindo efeito imediato na tela sem esperar interpolação de fade.
3. **`LoadPalette2` (carrega paleta subaquática para o buffer ativo; `sonic3k.asm:5383-5396@73de97c`):**
   - Redireciona o destino subtraindo `Normal_palette - Water_palette` (`-$0B80`), gravando no buffer ativo subaquático `Water_palette`.
4. **`LoadPalette2_Immediate` (carrega paleta subaquática para o buffer alvo; `sonic3k.asm:5402-5415@73de97c`):**
   - Redireciona o destino subtraindo `Normal_palette - Target_water_palette`, gravando em `Target_water_palette`.

### 2. Carregamento de listas de padrões (`Load_PLC` e variantes)

1. **`Load_PLC` (`sonic3k.asm:2026-2053@73de97c`):**
   - Obter o deslocamento na tabela: `offset = Offs_PLC[PLC_ID * 2]`.
   - Localizar a lista de padrões na ROM: `list_ptr = Offs_PLC + offset`.
   - Localizar o primeiro slot livre na fila `Nem_decomp_queue` (cada slot ocupa 6 bytes; um slot está livre se o ponteiro ROM for zero).
   - Ler a quantidade de itens: `count = list_ptr[0]`. Se `count < 0`, retornar.
   - Para cada um dos `count + 1` itens da lista:
     - Copiar o ponteiro ROM de 32 bits para o slot na fila.
     - Copiar o endereço de destino em VRAM de 16 bits para o slot na fila.
     - Avançar para o próximo slot.
2. **`Load_PLC_2` (`sonic3k.asm:2095-2114@73de97c`):**
   - Chama previamente `Clear_Nem_Queue` para apagar todas as requisições anteriores da fila, e em seguida enfileira a nova lista a partir do início da fila.

### 3. Transição de paleta e recursos da Selva Principal em `AIZ1_Resize` (`sonic3k.asm:38899-39015@73de97c`)

1. **Estágio 0 (`Dynamic_resize_routine == 0`, rotina inicial da introdução, `sonic3k.asm:38913-38943@73de97c`):**
   - Enquanto `Camera_X_pos < $1000`, mantém `AIZ1_palette_cycle_flag = 1`.
   - Quando `Camera_X_pos >= $1000`, zera `AIZ1_palette_cycle_flag = 0` e trava `Camera_min_X_pos = Camera_X_pos`.
   - Quando `Camera_X_pos >= $1308`:
     - Se `Last_star_post_hit == 0` e `Player_mode < 2`, enfileira `Load_PLC(PLCID_0B)` (`$0B`).
     - Chama `LoadPalette_Immediate(PalID_AIZ)` (`$2A`), copiando imediatamente os `96` bytes de `Pal_AIZ` (`$0A8B7C..$0A8BDB`) para `Normal_palette_line_2..4` (`$FFFC20..$FFFC7F`).
     - Se `Player_mode == 3` (Knuckles), sobrescreve `Normal_palette_line_4 + $10` (`$FFFC70..$FFFC77`, cores 56..59 da CRAM) com as 4 cores de destaque da cachoeira (`$0EE4, $0EA6, $0E62, $0E40`, constantes definidas em `sonic3k.asm:104562-104565@73de97c`).
     - Avança `Dynamic_resize_routine` para `2`.
2. **Estágio 2 (`Dynamic_resize_routine == 2`, rotina de preparação da selva, `sonic3k.asm:38946-38976@73de97c`):**
   - Fixa `Camera_min_X_pos = $1308`.
   - Quando `Camera_X_pos >= $1400`:
     - Se `Last_star_post_hit == 0` e `Player_mode < 2`:
       - Enfileira `AIZ1_16x16_MainLevel_Kos` (`$3A458A`) via `Queue_Kos` para `Block_table + $0268` (`$FF9268`, a partir do bloco 16x16 de índice `$004D` = 77).
       - Enfileira `AIZ1_8x8_MainLevel_KosM` (`$3A944E`) via `Queue_Kos_Module` para o endereço de VRAM `$17C0` (`tiles_to_bytes($0BE)`, a partir do azulejo 8x8 de índice `$00BE` = 190).
       - Sinaliza `Events_fg_5 = $FF` para que `AIZ1_BackgroundEvent` comute a deformação do Plano B da introdução para a selva principal (`AIZ1_Deform`).
     - Registra o checkpoint implícito do início da selva (`Last_star_post_hit = 1`, `Saved_X_pos = $13A0`, `Saved_Y_pos = $041A`) e avança `Dynamic_resize_routine` para `4`.
3. **Estágio 4 (`Dynamic_resize_routine == 4`, rotina de execução na selva normal, `sonic3k.asm:38979-39017@73de97c`):**
   - Define a cor 15 da linha 2 da paleta (`Target_palette_line_3 + $1E` em `$FFFD5E`, e `Normal_palette_line_3 + $1E` em `$FFFC5E` se não houver fade em curso) como `$020E`.
   - Quando `Camera_X_pos >= $2B00`, altera `Normal_palette_line_3 + $1E` (`$FFFC5E`) para `$0004`.
   - Quando `Camera_X_pos >= $2D80`, altera `Normal_palette_line_3 + $1E` (`$FFFC5E`) para `$0C02` (ou `$0E40` para Knuckles).

## Casos de borda

- **Divisão horizontal de água via H-Int:** na Angel Island, o rasterizador do Mega Drive processa a linha d'água via interrupção horizontal (H-Int), aplicando a paleta terrestre `Normal_palette` nas linhas superiores e comutando a CRAM para `Water_palette` durante o traçado das linhas submersas (`sonic3k.asm:9823-9831@73de97c`).
- **Lista de PLC vazia:** se a palavra inicial da lista na ROM for `$FFFF` (`-1`), `Load_PLC` aborta imediatamente sem modificar a fila Nemesis nem alocar slots.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| PAL-1 | Carga de paleta para fade AIZ 1 | `Palette_ID = $0A` (`PalID_AIZIntro`) | 48 cores copiadas para `Target_palette_line_2` (`$FFFD20`); `Normal_palette` inalterada | Carregamento para buffer alvo de fade. |
| PAL-2 | Carga de paleta imediata AIZ 2 | `LoadPalette_Immediate` com `Palette_ID = $0B` (`PalID_AIZFire`) | 48 cores copiadas diretamente para `Normal_palette_line_2` (`$FFFC20`) | Aplicação imediata de cor na tela sem fade. |
| PAL-3 | Carga de paleta subaquática | `LoadPalette2` com `Palette_ID = $2B` (`PalID_AIZ_Water`) | 64 cores copiadas para `Water_palette` (`$FFF080`) | Redirecionamento correto para buffer subaquático ativo. |
| PLC-1 | Enfileiramento de PLC AIZ 1 | `PLC_ID = $0B` (`PLCID_0B`), fila Nemesis inicialmente vazia | Slots preenchidos em `Nem_decomp_queue` com os ponteiros ROM e endereços VRAM dos padrões de AIZ 1 | Alocação correta de slots de descompactação Nemesis. |
| PLC-2 | Substituição de fila via `Load_PLC_2` | `Load_PLC_2` com `PLC_ID = $0C` | `Nem_decomp_queue` completamente zerada antes da inserção da nova lista | Limpeza prévia de requisições pendentes. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado ao iniciar a Angel Island (transição de fade-in da paleta
verdejante) e ao entrar na água no Ato 1 (comutação de paleta por H-Int).
