# Tiles animados de cenário da Angel Island Ato 1 (`AnimateTiles_AIZ1`, `AnimateTiles_DoAniPLC`, `AniPLC_AIZ1`, `ArtUnc_AniAIZ1_0`, `ArtUnc_AniAIZ1_1`)

| Campo | Valor |
|---|---|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (c) — complemento de tiles animados da Angel Island (`docs/KICKOFF.md:169-172`, `docs/specs/INDEX.md`, seção 6.1) |
| Status | aprovada em 2026-11-09; durações corrigidas em 2026-11-20 (passo dura timer + 1 quadros) |
| Atualizado em | 2026-11-09 |
| Fontes | `s3.asm:46109-46116@73de97c`, `s3.asm:47208-47264@73de97c`, `s3.asm:47285-47317@73de97c`, `s3.asm:117843-117848@73de97c`, `s3.asm:32174-32188@73de97c`; `Lockon S3/LockOn Pointers.asm:254@73de97c`; `Lockon S3/LockOn Data.asm:433@73de97c`; `Split/s3.txt:64@73de97c`; `sonic3k.macros.asm:114-115@73de97c`, `sonic3k.macros.asm:154-174@73de97c`; `sonic3k.asm:55632-55641@73de97c` |
| Escopo | Estrutura das artes não-comprimidas `ArtUnc_AniAIZ1_0` (folhagem da palmeira) e `ArtUnc_AniAIZ1_1` (cascata de água), substituição dinâmica dos tiles marcadores numerados de 0 a 23 da folha estática e dos tiles de água 766 a 771, cálculo de endereços de VRAM, máquina de estados dos temporizadores em RAM e scripts de animação cíclica com durações heterogêneas |

---

## 1. Localização e formato da arte na ROM

A fase Angel Island Ato 1 utiliza duas folhas de padrões gráficos dinâmicos em formato não-comprimido:

### 1.1. Folhagem da Palmeira (`ArtUnc_AniAIZ1_0`)

| Propriedade | Valor | Fonte |
|---|---|---|
| Símbolo na disassembly | `ArtUnc_AniAIZ1_0` | `s3.asm:117843@73de97c`; `Lockon S3/LockOn Pointers.asm:254@73de97c` |
| Arquivo de origem | `Levels/AIZ/Animated Tiles/Act1 0.unc` | `Split/s3.txt:64@73de97c` |
| Offset na ROM de Sonic 3 isolado (2 MiB) | `0x000A2940` a `0x000A3240` | `Split/s3.txt:64@73de97c` |
| Offset na ROM S3&K combinada (4 MiB) | `0x002A2940` a `0x002A3240` | Base Sonic 3 em `$200000` + offset relativo |
| Tamanho total em bytes | `2.304` bytes (`$0900`) | `Split/s3.txt:64@73de97c` |
| Formato gráfico | Tiles de 8×8 pixels não-comprimidos, 4 bits por pixel planar | `sonic3k.macros.asm:154-174@73de97c` |
| Tamanho de cada tile de 8×8 | `32` bytes (`$0020`) | Padrão VDP do Mega Drive |
| Total de tiles de 8×8 na arte | `72` tiles (`2304 / 32 = 72`) | `s3.asm:47286@73de97c` |
| Quantidade de tiles por transferência | `12` tiles (`$000C`), ou `384` bytes (`$0180`) | `s3.asm:47286@73de97c` |
| Dimensão de cada quadro espacial | `16 × 48` pixels (2 tiles de largura × 6 tiles de altura) | `s3.asm:47286@73de97c` |
| Quantidade de quadros distintos | `6` quadros visuais únicos (`72 / 12 = 6`) | `s3.asm:47287-47295@73de97c` |

#### Organização interna dos 6 quadros da folhagem
Cada quadro consiste em uma fatia contínua de 12 tiles (384 bytes):

| Índice do quadro | Tile base relativo | Faixa de tiles | Offset em bytes na arte (`ArtUnc_AniAIZ1_0`) | Postura visual da folhagem |
|:---:|:---:|:---:|:---:|---|
| 0 | `$00` (0) | 0 a 11 | `$0000` a `$017F` | Posição extrema esquerda do balanço |
| 1 | `$0C` (12) | 12 a 23 | `$0180` a `$02FF` | Posição intermediária esquerda |
| 2 | `$18` (24) | 24 a 35 | `$0300` a `$047F` | Posição central / neutra |
| 3 | `$24` (36) | 36 a 47 | `$0480` a `$05FF` | Posição intermediária leve à direita |
| 4 | `$30` (48) | 48 a 59 | `$0600` a `$077F` | Posição intermediária acentuada à direita |
| 5 | `$3C` (60) | 60 a 71 | `$0780` a `$08FF` | Posição extrema direita do balanço |

---

### 1.2. Cascata de Água (`ArtUnc_AniAIZ1_1`)

| Propriedade | Valor | Fonte |
|---|---|---|
| Símbolo na disassembly | `ArtUnc_AniAIZ1_1` | `s3.asm:117846@73de97c`; `Lockon S3/LockOn Data.asm:433@73de97c` |
| Arquivo de origem | `Levels/AIZ/Animated Tiles/Act1 1.unc` | `s3.asm:117847@73de97c` |
| Offset na ROM de Sonic 3 isolado (2 MiB) | `0x000A3240` a `0x000A3600` | Imediatamente após `ArtUnc_AniAIZ1_0` |
| Offset na ROM S3&K combinada (4 MiB) | `0x002A3240` a `0x002A3600` | Base Sonic 3 em `$200000` + offset relativo |
| Tamanho total em bytes | `960` bytes (`$03C0`) | `s3.asm:47307@73de97c`, `sonic3k.asm:55632@73de97c` |
| Formato gráfico | Tiles de 8×8 pixels não-comprimidos, 4 bits por pixel planar | `sonic3k.macros.asm:154-174@73de97c` |
| Tamanho de cada tile de 8×8 | `32` bytes (`$0020`) | Padrão VDP do Mega Drive |
| Total de tiles de 8×8 na arte | `30` tiles (`960 / 32 = 30`) | `s3.asm:47307@73de97c` |
| Quantidade de tiles por transferência | `6` tiles (`$0006`), ou `192` bytes (`$00C0`) | `s3.asm:47307@73de97c` |
| Dimensão de cada quadro espacial | `16 × 24` pixels (2 tiles de largura × 3 tiles de altura) | `s3.asm:47307@73de97c` |
| Quantidade de quadros distintos | `5` quadros visuais únicos (`30 / 6 = 5`) | `s3.asm:47308-47315@73de97c` |

#### Organização interna dos 5 quadros da cascata
Cada quadro consiste em uma fatia contínua de 6 tiles (192 bytes):

| Índice do quadro | Tile base relativo | Faixa de tiles | Offset em bytes na arte (`ArtUnc_AniAIZ1_1`) | Fase do fluxo d'água |
|:---:|:---:|:---:|:---:|---|
| 0 | `$00` (0) | 0 a 5 | `$0000` a `$00BF` | Crista inicial do fluxo |
| 1 | `$06` (6) | 6 a 11 | `$00C0` a `$017F` | Deslocamento descendente 1 |
| 2 | `$0C` (12) | 12 a 17 | `$0180` a `$023F` | Deslocamento intermediário 2 |
| 3 | `$12` (18) | 18 a 23 | `$0240` a `$02FF` | Queda turbulenta 3 |
| 4 | `$18` (24) | 24 a 29 | `$0300` a `$03BF` | Impacto na base e respingo 4 |

---

## 2. Destino em VRAM e substituição dos marcadores

### 2.1. Conversão de índice de tile para endereço de VRAM

Na arquitetura do Mega Drive, a VRAM armazena cada tile em 32 bytes sequenciais. A conversão de um índice de tile de 11 bits para o endereço linear em bytes da VRAM é calculada como:

$$\text{vram\_byte\_addr} = \text{tile\_id} \times 32 = \text{tile\_id} \ll 5$$

### 2.2. Faixas de destino na VRAM

A tabela `AniPLC_AIZ1` declara três scripts paralelos para animar as duas colunas verticais da palmeira e a cascata de água (`s3.asm:47286-47317@73de97c`, `sonic3k.asm:55632-55641@73de97c`):

1. **Faixa 1 (Script 1 — palmeira, coluna da esquerda, 12 tiles):**
   - Tile inicial: `$02E6` (742 em decimal).
   - Endereço em bytes na VRAM: `$02E6 * 32 = $5CC0`.
   - Extensão de tiles: `$02E6` a `$02F1` (742 a 753 em decimal).
   - Intervalo de bytes na VRAM: `$5CC0` a `$5E3F` (`384` bytes).

2. **Faixa 2 (Script 2 — palmeira, coluna da direita, 12 tiles):**
   - Tile inicial: `$02F2` (754 em decimal).
   - Endereço em bytes na VRAM: `$02F2 * 32 = $5E40`.
   - Extensão de tiles: `$02F2` a `$02FD` (754 a 765 em decimal).
   - Intervalo de bytes na VRAM: `$5E40` a `$5FBF` (`384` bytes).

3. **Faixa 3 (Script 3 — cascata de água, 6 tiles):**
   - Tile inicial: `$02FE` (766 em decimal).
   - Endereço em bytes na VRAM: `$02FE * 32 = $5FC0`.
   - Extensão de tiles: `$02FE` a `$0303` (766 a 771 em decimal).
   - Intervalo de bytes na VRAM: `$5FC0` a `$607F` (`192` bytes).

4. **Faixa total contínua combinada:**
   - Extensão contínua de tiles: `$02E6` a `$0303` (exatamente 30 tiles contíguos).
   - Extensão contínua de bytes na VRAM: `$5CC0` a `$607F` (total de `960` bytes).

### 2.3. Relação com os marcadores 0..23 e tiles de água da folha estática

Nos dados estáticos da fase carregados pelo descompressor Kosinski Moduled no início do nível (`Levels/AIZ/Tiles/Act 1 Primary.kosm` e `Secondary.kosm`):
- Os tiles de índice `$02E6` a `$02FD` (24 tiles) contêm gráficos de **caixas com números gravados de 0 a 23**, marcadores criados pelos artistas para delimitar onde a folhagem dinâmica da palmeira seria injetada.
- Os tiles de índice `$02FE` a `$0303` (6 tiles) contêm o padrão inicial de água estática da cascata.
- O motor de jogo em execução sobrescreve esses 30 tiles a cada ciclo de animação via DMA.
- Caso a rotina de animated tiles não seja executada, ou se o gatilho de introdução não for disparado, a tela exibe as caixas numeradas no tronco da palmeira e a cascata estática congelada.

---

## 3. Subsistema de controle e máquina de estados

### 3.1. Condição de disparo e gatilho da introdução (`s3.asm:46109-46116@73de97c`)

A rotina de animação de tiles `AnimateTiles_AIZ1` é chamada a cada quadro pelo laço principal da engine, mas possui uma guarda condicional estrita:

1. Se a bandeira de batalha contra chefe (`Boss_flag`) estiver com valor diferente de zero, a rotina encerra imediatamente sem enfileirar transferências.
2. Se a variável de rotina de redimensionamento dinâmico (`Dynamic_resize_routine`) for igual a zero, a rotina encerra imediatamente.
3. Somente quando `Dynamic_resize_routine` for diferente de zero o processador de scripts `AnimateTiles_DoAniPLC` é executado.

#### Transição na introdução da Angel Island (`s3.asm:32174-32188@73de97c`)
- No início do Ato 1, durante a chegada de Sonic na prancha de surfe, a câmera horizontal se desloca para a direita com `Dynamic_resize_routine` mantida em zero.
- Quando a câmera horizontal atinge a posição $X \ge 4872$ pixels (`$1308`), o manipulador da fase executa o evento de transição: adiciona 2 à variável `Dynamic_resize_routine` (que passa de 0 para 2).
- A partir desse quadro, a rotina `AnimateTiles_AIZ1` passa a chamar `AnimateTiles_DoAniPLC` continuamente.

### 3.2. Estrutura de temporização na RAM (`Anim_Counters`)

Para cada script da lista de animações de nível, o sistema reserva 2 bytes sequenciais na RAM a partir do endereço base `Anim_Counters`:

- **Script 1 (Palmeira esquerda):** offset `+0` (`duration_timer`) e offset `+1` (`frame_index`).
- **Script 2 (Palmeira direita):** offset `+2` (`duration_timer`) e offset `+3` (`frame_index`).
- **Script 3 (Cascata de água):** offset `+4` (`duration_timer`) e offset `+5` (`frame_index`).

Campos de cada par:
- **Byte 0 (`duration_timer`):** contador regressivo de quadros para troca do quadro atual.
- **Byte 1 (`frame_index`):** índice do passo ativo dentro da sequência do script (base 0).

### 3.3. Algoritmo de processamento de quadro (`AnimateTiles_DoAniPLC`)

A cada quadro do motor de jogo (frequência de 59,92 Hz / 60 Hz NTSC), para cada script ativo:

1. Subtrai 1 do contador regressivo `duration_timer` no primeiro byte de seu par em `Anim_Counters`.
2. Se o resultado não gerar estouro negativo (contador $\ge 0$), o quadro visual atual permanece ativo e o processador avança para o próximo script sem gerar transferência.
3. Se o contador esgotar (resultado negativo, menor que 0):
   a. Obtém o índice do passo atual `frame_index` no segundo byte do par em `Anim_Counters`.
   b. Se `frame_index` for maior ou igual ao número total de passos do script, redefine `frame_index = 0`.
   c. Salva no segundo byte o valor de `frame_index + 1` (preparando o próximo avanço).
   d. Lê a duração especificada na tabela do script para este passo e armazena em `duration_timer`.
   e. Lê o identificador de tile base do passo na tabela, multiplica por 32 para obter o deslocamento em bytes dentro do bloco de arte correspondente (`ArtUnc_AniAIZ1_0` ou `ArtUnc_AniAIZ1_1`).
   f. Soma o deslocamento ao endereço base da arte na ROM para obter o ponteiro de origem de 24 bits.
   g. Obtém o endereço de destino na VRAM configurado no cabeçalho do script (`$5CC0` para o Script 1; `$5E40` para o Script 2; `$5FC0` para o Script 3).
   h. Configura o tamanho da transferência conforme a quantidade de tiles do script (12 tiles = 384 bytes para Scripts 1 e 2; 6 tiles = 192 bytes para o Script 3).
   i. Enfileira a requisição na fila de transferências de DMA da VDP (`Add_To_DMA_Queue`) para execução durante o intervalo de apagamento vertical (VBLANK).
4. Avança o ponteiro de script e o ponteiro de estado em `Anim_Counters` (+2 bytes) e repete até esgotar todos os scripts da lista.

---

## 4. Tabelas completas de passos e temporização

### 4.1. Script 1 — Palmeira Esquerda (VRAM `$02E6` / `$5CC0`, `s3.asm:47286-47296@73de97c`)

O Script 1 possui **9 passos** com durações individuais especificadas em quadros:

| Passo | Quadro visual | Tile base relativo | Offset em bytes na ROM | Duração em quadros (timer + 1) | Tempo equivalente a 60 Hz | Comportamento visual |
|:---:|:---:|:---:|:---:|:---:|:---:|---|
| 0 | 5 | `$3C` (60) | `$0780` (1920) | 80 (timer 79) | ~1,32 segundos | Folha inclinada na extrema direita em repouso |
| 1 | 4 | `$30` (48) | `$0600` (1536) | 6 (timer 5) | ~0,08 segundos | Transição rápida em direção ao centro |
| 2 | 2 | `$18` (24) | `$0300` (768) | 6 (timer 5) | ~0,08 segundos | Passagem pelo ponto central |
| 3 | 1 | `$0C` (12) | `$0180` (384) | 6 (timer 5) | ~0,08 segundos | Transição rápida para a esquerda |
| 4 | 0 | `$00` (0) | `$0000` (0) | 80 (timer 79) | ~1,32 segundos | Folha inclinada na extrema esquerda em repouso |
| 5 | 1 | `$0C` (12) | `$0180` (384) | 4 (timer 3) | ~0,05 segundos | Retorno rápido para a direita |
| 6 | 2 | `$18` (24) | `$0300` (768) | 4 (timer 3) | ~0,05 segundos | Passagem pelo centro |
| 7 | 3 | `$24` (36) | `$0480` (1152) | 2 (timer 1) | ~0,02 segundos | Aceleração visual |
| 8 | 4 | `$30` (48) | `$0600` (1536) | 2 (timer 1) | ~0,02 segundos | Pico de transição retornando à extrema direita |

- **Duração total de um ciclo completo do Script 1:**
  $$80 + 6 + 6 + 6 + 80 + 4 + 4 + 2 + 2 = 190\text{ quadros (~3,17 segundos)}$$

### 4.2. Script 2 — Palmeira Direita (VRAM `$02F2` / `$5E40`, `s3.asm:47297-47306@73de97c`)

O Script 2 possui **8 passos** com durações individuais especificadas em quadros:

| Passo | Quadro visual | Tile base relativo | Offset em bytes na ROM | Duração em quadros (timer + 1) | Tempo equivalente a 60 Hz | Comportamento visual |
|:---:|:---:|:---:|:---:|:---:|:---:|---|
| 0 | 2 | `$18` (24) | `$0300` (768) | 6 (timer 5) | ~0,08 segundos | Transição central para a direita |
| 1 | 3 | `$24` (36) | `$0480` (1152) | 6 (timer 5) | ~0,08 segundos | Inclinação para a direita |
| 2 | 4 | `$30` (48) | `$0600` (1536) | 6 (timer 5) | ~0,08 segundos | Inclinação acentuada |
| 3 | 5 | `$3C` (60) | `$0780` (1920) | 40 (timer 39) | ~0,65 segundos | Repouso moderado na extrema direita |
| 4 | 0 | `$00` (0) | `$0000` (0) | 6 (timer 5) | ~0,08 segundos | Salto rápido para a extrema esquerda |
| 5 | 1 | `$0C` (12) | `$0180` (384) | 6 (timer 5) | ~0,08 segundos | Retorno em direção ao centro |
| 6 | 2 | `$18` (24) | `$0300` (768) | 6 (timer 5) | ~0,08 segundos | Passagem pelo centro |
| 7 | 3 | `$24` (36) | `$0480` (1152) | 6 (timer 5) | ~0,08 segundos | Transição final de retorno |

- **Duração total de um ciclo completo do Script 2:**
  $$6 + 6 + 6 + 40 + 6 + 6 + 6 + 6 = 82\text{ quadros (~1,37 segundos)}$$

### 4.3. Script 3 — Cascata de Água (VRAM `$02FE` / `$5FC0`, `s3.asm:47307-47316@73de97c`, `sonic3k.asm:55632-55641@73de97c`)

O Script 3 possui **8 passos** que animam a cascata com um ciclo de vai-e-vem fluido entre 5 quadros:

| Passo | Quadro visual | Tile base relativo | Offset em bytes na ROM | Duração em quadros (contador + 1) | Tempo equivalente a 60 Hz | Fase do fluxo d'água |
|:---:|:---:|:---:|:---:|:---:|:---:|---|
| 0 | 0 | `$00` (0) | `$0000` (0) | 8 (timer 7) | ~0,13 segundos | Crista inicial em repouso |
| 1 | 1 | `$06` (6) | `$00C0` (192) | 4 (timer 3) | ~0,07 segundos | Fluxo inicial acelerando |
| 2 | 2 | `$0C` (12) | `$0180` (384) | 4 (timer 3) | ~0,07 segundos | Queda intermediária |
| 3 | 3 | `$12` (18) | `$0240` (576) | 4 (timer 3) | ~0,07 segundos | Queda turbulenta |
| 4 | 4 | `$18` (24) | `$0300` (768) | 8 (timer 7) | ~0,13 segundos | Impacto e espuma na base |
| 5 | 3 | `$12` (18) | `$0240` (576) | 4 (timer 3) | ~0,07 segundos | Retorno turbulento |
| 6 | 2 | `$0C` (12) | `$0180` (384) | 4 (timer 3) | ~0,07 segundos | Retorno intermediário |
| 7 | 1 | `$06` (6) | `$00C0` (192) | 4 (timer 3) | ~0,07 segundos | Retorno inicial |

- **Duração total de um ciclo completo do Script 3:**
  $$8 + 4 + 4 + 4 + 8 + 4 + 4 + 4 = 40\text{ quadros (~0,67 segundos)}$$

### 4.4. Assincronismo dos ciclos

Os períodos dos três scripts (190, 82 e 40 quadros) combinam-se organicamente:
- Palmeiras (Script 1 e 2): $\text{mdc}(190, 82) = 2$, gerando ciclo conjunto de $190 \times 82 / 2 = 7.790$ quadros (~2,2 minutos).
- Cascata (Script 3): ciclo rápido de 40 quadros (~0,67 segundos) que corre em paralelo e descompassado das folhagens.

---

## 5. Vetores de teste sintéticos e determinísticos

Os vetores abaixo utilizam valores numéricos exatos para validação bit a bit do motor de animação em testes de unidade puros (sem dependência de ROM real ou VDP físico):

### Vetor AT-1: Bloqueio na introdução e liberação por evento
- **Entrada:** `Boss_flag = 0`, `Dynamic_resize_routine = 0`.
- **Ação:** Executa `AnimateTiles_AIZ1` por 10 quadros sucessivos.
- **Resultado Esperado:** Nenhuma requisição de DMA é gerada; os buffers de VRAM `$5CC0`, `$5E40` e `$5FC0` permanecem intactos.
- **Entrada Modificada:** Altera `Dynamic_resize_routine = 2`.
- **Ação:** Executa 1 quadro de `AnimateTiles_AIZ1`.
- **Resultado Esperado:** Três transferências são enfileiradas imediatamente na fila de DMA:
  1. Origem: `base_ROM_AIZ0 + $0780`, Destino VRAM: `$5CC0`, Tamanho: 384 bytes (12 tiles).
  2. Origem: `base_ROM_AIZ0 + $0300`, Destino VRAM: `$5E40`, Tamanho: 384 bytes (12 tiles).
  3. Origem: `base_ROM_AIZ1 + $0000`, Destino VRAM: `$5FC0`, Tamanho: 192 bytes (6 tiles).

### Vetor AT-2: Progressão temporal do Script 1
- **Regra de temporização (conferida em `sonic3k.asm:55539-55590@73de97c`):** o contador recebe o valor da tabela (79, 5, 3, 1 ...) e é decrementado uma vez por quadro; o passo só muda no quadro em que o decremento passa de 0 para -1. Cada passo dura, portanto, **valor + 1 quadros** (80, 6, 4, 2 ...). A engine que implementa N+1 está correta.
- **Estado inicial:** RAM zerada (`duration_timer = 0`, índice 0).
- **Quadro 0:** o contador passa a -1: passo 0 aparece (tile `$3C`), contador carregado com 79, transferência enfileirada: origem `base_ROM_AIZ0 + $0780`, destino VRAM `$5CC0`, 384 bytes.
- **Quadros 1 a 79:** contador de 78 a 0; nenhuma transferência para o Script 1.
- **Quadro 80:** passo 1 (origem `base_ROM_AIZ0 + $0600`), contador carregado com 5, transferência de 384 bytes.

### Vetor AT-3: Progressão temporal do Script 2
- **Estado inicial:** RAM zerada.
- **Quadro 0:** passo 0 (tile `$18`, origem `base_ROM_AIZ0 + $0300`), contador carregado com 5, destino `$5E40`, 384 bytes.
- **Quadros 1 a 5:** contador de 4 a 0, sem transferência.
- **Quadro 6:** passo 1 (tile `$24`, origem `base_ROM_AIZ0 + $0480`), contador carregado com 5.

### Vetor AT-4: Reinício cíclico do Script 1
- **Estado inicial:** Script 1 no último passo (o 8, tile `$30`) com contador em 0.
- **Quadro seguinte:** o contador passa a -1, o índice volta ao passo 0 (tile `$3C`), contador carregado com 79, transferência de 384 bytes (origem `base_ROM_AIZ0 + $0780`, destino `$5CC0`). O ciclo completo mede 190 quadros.

### Vetor AT-5: Consistência de memória contígua da VRAM
- **Ação:** Executa os três scripts até realizarem pelo menos uma cópia.
- **Resultado:**
  - Faixa 1 cobre exatamente a faixa de bytes `$5CC0` a `$5E3F` da VRAM (384 bytes, tiles 742..753).
  - Faixa 2 cobre exatamente a faixa de bytes `$5E40` a `$5FBF` da VRAM (384 bytes, tiles 754..765).
  - Faixa 3 cobre exatamente a faixa de bytes `$5FC0` a `$607F` da VRAM (192 bytes, tiles 766..771).
  - Não há sobreposição e nem lacunas entre as três faixas (continuidade exata de 960 bytes, 30 tiles contíguos de VRAM).

### Vetor AT-6: Progressão temporal do Script 3 (cascata)
- **Estado inicial:** RAM zerada.
- **Quadro 0:** passo 0 (tile `$00`), contador carregado com 7 (valor da tabela), destino `$5FC0`, 192 bytes.
- **Quadros 1 a 7:** contador de 6 a 0, sem transferência.
- **Quadro 8:** passo 1 (origem `base_ROM_AIZ1 + $00C0`), contador carregado com 3, transferência de 192 bytes. O passo 1 dura 4 quadros (8 a 11); o passo 2 começa no quadro 12.

### Vetor AT-7: Ciclo completo do Script 3
- **Passos:** os dois passos de repouso duram 8 quadros (timer 7) e os seis de fluxo duram 4 (timer 3).
- **Resultado:** o passo 0 volta a aparecer no quadro 40, com transferência de origem `base_ROM_AIZ1 + $0000` e contador carregado com 7. O ciclo é de **40 quadros**.

