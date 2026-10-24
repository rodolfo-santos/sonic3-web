# Bloco de carga de nível: `LoadLevelLoadBlock`, `LoadLevelLoadBlock2`, `LevelLoadBlock`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:289`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Subsistema | fase (carregamento de arte, blocos e chunks) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o processo de carga dos recursos primários e secundários de uma fase a partir da
tabela central `LevelLoadBlock`:
1. `LoadLevelLoadBlock`: inicializa a carga dos padrões gráficos de azulejos 8x8 (em formato Kosinski
   Modulado - KosM) para a memória de vídeo (VRAM), dividindo a descompactação em lotes e
   processando as filas até a conclusão.
2. `LoadLevelLoadBlock2`: descompacta na memória de trabalho (RAM) as definições de blocos de 16x16
   em `Block_table` (`$FF9000`) e de chunks de 128x128 em `RAM_start` (`$FF0000`), chama a carga da
   malha de layout (`Load_Level`), enfileira o carregamento de padrões adicionais Nemesis (`Load_PLC`)
   e carrega a paleta de cores inicial da fase (`LoadPalette`).

## Fontes da disassembly

- `sonic3k.asm:9737-9781@73de97c` — `LoadLevelLoadBlock` no S3&K.
- `sonic3k.asm:38709-38776@73de97c` — `LoadLevelLoadBlock2` no S3&K.
- `sonic3k.asm:199534-199587@73de97c` — tabela `LevelLoadBlock` no S3&K.
- `sonic3k.macros.asm:177-185@73de97c` — macro `levartptrs`.
- `s3.asm:7500-7544@73de97c` — `LoadLevelLoadBlock` no Sonic 3 sozinho.
- `s3.asm:31964-32031@73de97c` — `LoadLevelLoadBlock2` no Sonic 3 sozinho.
- `s3.asm:115691-115744@73de97c` — tabela `LevelLoadBlock` no Sonic 3 sozinho.
- Data de acesso: 2026-10-19.

## Entradas

- `Current_zone_and_act` (`$FFFE10`, 16 bits): palavra composta por `current_zone` no byte alto e
  `current_act` no byte baixo (`$0000` = Angel Island Ato 1, `$0001` = Angel Island Ato 2).
- `Player_mode` (`$FFFF08`, 16 bits): personagem em jogo (0 = Sonic & Tails, 1 = Sonic sozinho,
  2 = Tails sozinho, 3 = Knuckles sozinho).
- `Last_star_post_hit` (`$FFFF28`, 8 bits): indicador de poste de salvamento atingido.
- Tabela `LevelLoadBlock` na ROM (`sonic3k.asm:199534@73de97c`).

## Saídas e efeitos

- VRAM `$0000` em diante: padrões de azulejos 8x8 de cenário primários e secundários descompactados.
- `Block_table` (`$FF9000`, até 6144 bytes): definições dos blocos 16x16 descompactadas (formato Kosinski).
- `RAM_start` (`$FF0000`, até 32768 bytes): definições dos chunks 128x128 descompactadas (formato Kosinski).
- `Level_layout_header` (`$FF8000`) e `Level_layout_main` (`$FF8008`): malha de chunks preenchida via `Load_Level`.
- Fila Nemesis (`Nem_decomp_queue`): requisições de carga de arte de objetos enfileiradas via `Load_PLC`.
- Paleta alvo (`Target_palette_line_2` ou `Normal_palette`): cores carregadas via `LoadPalette`.

## Estrutura de cada entrada da tabela `LevelLoadBlock`

Cada entrada da tabela possui 24 bytes (seis campos de 32 bits):

| Campo | Deslocamento | Tamanho | Descrição |
|-------|--------------|---------|-----------|
| 1 | `+$00` | 32 bits | Byte alto: identificador `PLC_ID_1` (bits 24..31). Três bytes baixos: ponteiro ROM para arte primária 8x8 (KosM). |
| 2 | `+$04` | 32 bits | Byte alto: identificador `PLC_ID_2` (bits 24..31). Três bytes baixos: ponteiro ROM para arte secundária 8x8 (KosM). |
| 3 | `+$08` | 32 bits | Byte alto: identificador `Palette_ID` (bits 24..31). Três bytes baixos: ponteiro ROM para blocos primários 16x16 (Kosinski). |
| 4 | `+$0C` | 32 bits | Byte alto: cópia de `Palette_ID` (bits 24..31). Três bytes baixos: ponteiro ROM para blocos secundários 16x16 (Kosinski). |
| 5 | `+$10` | 32 bits | Ponteiro ROM para chunks primários 128x128 (Kosinski). |
| 6 | `+$14` | 32 bits | Ponteiro ROM para chunks secundários 128x128 (Kosinski). |

## Constantes da Angel Island

- Tamanho de cada entrada na tabela `LevelLoadBlock`: `24` bytes (`sonic3k.asm:9753-9754@73de97c`).
- Código de substituição para Knuckles / pós-incêndio no Ato 1: `$0D00` (`sonic3k.asm:9746@73de97c`, `:38718@73de97c`).
- Configuração do Ato 1 normal (Sonic/Tails antes do incêndio, índice 0 na tabela):
  - `PLC_ID_1`: `$0B` (arte comum de fase e vidas do Ato 1; `sonic3k.asm:199535@73de97c`).
  - `PLC_ID_2`: `$0B` (igual ao primário).
  - `Palette_ID`: `$0A` (`PalID_AIZIntro`, paleta verdejante do início da ilha).
  - Padrões primários e secundários 8x8: `AIZ1_8x8_Primary_KosM` e `AIZ1_8x8_Secondary_KosM`.
  - Blocos 16x16: `AIZ1_16x16_Primary_Kos` e `AIZ1_16x16_Secondary_Kos`.
  - Chunks 128x128: `AIZ1_128x128_Kos` (primário e secundário idênticos).
- Configuração do Ato 2 (selva incendiada, índice 1 na tabela):
  - `PLC_ID_1`: `$0C` (`sonic3k.asm:199536@73de97c`).
  - `PLC_ID_2`: `$0C`.
  - `Palette_ID`: `$0B` (`PalID_AIZFire`, paleta com tons alaranjados de fogo).
  - Padrões primários e secundários 8x8: `AIZ2_8x8_Primary_KosM` e `AIZ2_8x8_Secondary_KosM`.
  - Blocos 16x16: `AIZ2_16x16_Primary_Kos` e `AIZ2_16x16_Secondary_Kos`.
  - Chunks 128x128: `AIZ2_128x128_Kos`.

## Algoritmo

### 1. Cálculo do índice de fase (`sonic3k.asm:9738-9756@73de97c`)

1. Ler `Current_zone_and_act` em 16 bits.
2. **Exceção da Angel Island Ato 1:** se `Current_zone_and_act == 0`:
   - Se `Player_mode >= 2` (Knuckles) ou `Last_star_post_hit != 0` (retorno de checkpoint após o bombardeio da ilha):
     - Substituir temporariamente o índice por `$0D00` (seleciona a variante de fase principal com a selva queimada; `sonic3k.asm:9740-9746@73de97c`).
3. Aplicar transformação de mapeamento da tabela de zonas:
   - Rotacionar o byte inferior 1 bit à direita.
   - Deslocar a palavra inteira 4 bits à direita.
   - Aplicar máscara com `$01F8` (obtém deslocamento múltiplo de 8).
   - Multiplicar por 3 (somando o valor consigo mesmo e depois somando o dobro: `d0 + 2*d0`), resultando em saltos de 24 bytes por zona/ato.
4. Somar o deslocamento calculado ao endereço-base da tabela `LevelLoadBlock`.

### 2. `LoadLevelLoadBlock` — carga dos padrões 8x8 em VRAM (`sonic3k.asm:9757-9780@73de97c`)

1. Ler o primeiro dword da entrada (`+$00`) e isolar os 24 bits de endereço (`ROM_addr_1 = dword & $00FFFFFF`).
2. Ler a palavra de cabeçalho do arquivo KosM apontado (`tile_count = ROM[ROM_addr_1]`).
3. Chamar `Queue_Kos_Module` para enfileirar `ROM_addr_1` com destino VRAM `$0000` (azulejo 0).
4. Ler o segundo dword da entrada (`+$04`) e isolar o endereço (`ROM_addr_2 = dword & $00FFFFFF`).
5. Se `ROM_addr_2 != ROM_addr_1`:
   - Chamar `Queue_Kos_Module` para enfileirar `ROM_addr_2` com destino VRAM iniciado logo após os azulejos do bloco primário (`destino = tile_count`).
6. Configurar rotina de interrupção vertical para o modo de carga (`V_int_routine = VInt_ID_C`, valor `$0C`).
7. Entrar em laço de sincronização:
   - Executar `Process_Kos_Queue`.
   - Aguardar quadro vertical (`Wait_VSync`).
   - Chamar `Process_Nem_Queue_Init` para descompactar lotes de Nemesis.
   - Executar `Process_Kos_Module_Queue`.
   - Repetir até que `Kos_modules_left == 0`.

### 3. `LoadLevelLoadBlock2` — blocos 16x16, chunks 128x128, layout e paleta (`sonic3k.asm:38709-38776@73de97c`)

1. Calcular o ponteiro da entrada em `LevelLoadBlock` usando as mesmas regras de índice e a mesma exceção de `$0D00` para Knuckles / checkpoint no Ato 1.
2. Salvar o ponteiro da entrada na pilha.
3. Avançar 8 bytes no ponteiro (apontando para os dwords de blocos 16x16 em `+$08`).
4. Ler `ROM_blocks_1` (bits 0..23 de `+$08`) e descompactar via `Kos_Decomp` para o endereço de RAM `Block_table` (`$FF9000`).
5. Ler `ROM_blocks_2` (bits 0..23 de `+$0C`). Se for diferente de `ROM_blocks_1`, descompactar via `Kos_Decomp` sequencialmente após os blocos primários.
6. Ler `ROM_chunks_1` (bits 0..23 de `+$10`) e descompactar via `Kos_Decomp` para o endereço de RAM `RAM_start` (`$FF0000`).
7. Ler `ROM_chunks_2` (bits 0..23 de `+$14`). Se for diferente de `ROM_chunks_1`, descompactar via `Kos_Decomp` sequencialmente após os chunks primários.
8. Chamar `Load_Level` para copiar a malha de chunks da ROM para `Level_layout_header` (`$FF8000`).
9. Recuperar o ponteiro da entrada da pilha.
10. Ler `PLC_ID_1` (byte alto de `+$00`) e `PLC_ID_2` (byte alto de `+$04`).
11. Se `PLC_ID_2 != 0` e `PLC_ID_2 != PLC_ID_1`: chamar `Load_PLC` com `PLC_ID_2`.
12. Ler `Palette_ID` (byte alto de `+$08`) e chamar `LoadPalette` com `Palette_ID`.

## Casos de borda

- **Substituição da entrada no Ato 1:** se o jogador estiver jogando com Sonic ou Tails a partir do início da fase sem passar por checkpoints (`Last_star_post_hit == 0`), carrega a paleta verdejante (`PalID_AIZIntro`) e arte de floresta intacta. Se for Knuckles ou após o checkpoint do bombardeio, o desvio para `$0D00` carrega imediatamente a fase incendiada (`PalID_AIZFire` / `PalID_AIZ`).
- **Padrões primários e secundários idênticos:** se os ponteiros ROM primário e secundário forem iguais, a rotina pula a segunda chamada a `Queue_Kos_Module` ou `Kos_Decomp`, evitando duplicar transferências em fases que não usam conjuntos duplos.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| LB-1 | Cálculo de índice AIZ 1 Sonic | `Current_zone_and_act = $0000`, `Player_mode = 0`, `Last_star_post_hit = 0` | Deslocamento 0 na tabela `LevelLoadBlock`; `Palette_ID = $0A`, `PLC_ID_1 = $0B` | Entrada padrão da floresta intacta para Sonic/Tails. |
| LB-2 | Cálculo de índice AIZ 1 Knuckles | `Current_zone_and_act = $0000`, `Player_mode = 3`, `Last_star_post_hit = 0` | Zona/ato sobrescrita para `$0D00`; carrega entrada da floresta incendiada | Desvio automático de rota para Knuckles no Ato 1. |
| LB-3 | Cálculo de índice AIZ 1 pós-checkpoint | `Current_zone_and_act = $0000`, `Player_mode = 0`, `Last_star_post_hit = 1` | Zona/ato sobrescrita para `$0D00`; carrega entrada pós-incêndio | Persistência do estado de incêndio ao renascer em poste de salvamento. |
| LB-4 | Cálculo de índice AIZ 2 | `Current_zone_and_act = $0001` | Deslocamento 24 na tabela `LevelLoadBlock`; `Palette_ID = $0B`, `PLC_ID_1 = $0C` | Entrada padrão do Ato 2 da Angel Island. |
| LB-5 | Destino de descompactação em RAM | Execução de `LoadLevelLoadBlock2` em AIZ 1 | Blocos 16x16 em `$FF9000`, chunks 128x128 em `$FF0000`, layout em `$FF8000` | Endereços exatos de memória de trabalho do S3&K. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado na transição do título para a fase Angel Island Ato 1 e
na transição do Ato 1 para o Ato 2.
