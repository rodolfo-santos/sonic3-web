# Tiles animados de cenário da Angel Island Ato 1 (`AnimateTiles_AIZ1`, `AnimateTiles_DoAniPLC`, `AniPLC_AIZ1`, `ArtUnc_AniAIZ1_0`)

| Campo | Valor |
|---|---|
| Dono | Analista de Disassembly (`docs/KICKOFF.md:87`) |
| Tarefa | D3 (c) — complemento de tiles animados da Angel Island (`docs/KICKOFF.md:169-172`, `docs/specs/INDEX.md`, seção 6.1) |
| Status | aprovada pela Gerente de Engenharia em 2026-11-08 |
| Atualizado em | 2026-11-08 |
| Fontes | `s3.asm:46109-46116@73de97c`, `s3.asm:47208-47264@73de97c`, `s3.asm:47285-47317@73de97c`, `s3.asm:117843-117845@73de97c`, `s3.asm:32174-32188@73de97c`; `Lockon S3/LockOn Pointers.asm:254@73de97c`; `Split/s3.txt:64@73de97c`; `sonic3k.macros.asm:114-115@73de97c`, `sonic3k.macros.asm:154-174@73de97c` |
| Escopo | Estrutura da arte não-comprimida `ArtUnc_AniAIZ1_0`, substituição dinâmica dos tiles de marcador numerados de 0 a 23 da folha estática, cálculo de endereços de VRAM, máquina de estados dos temporizadores em RAM e scripts de animação cíclica com durações heterogêneas |

---

## 1. Localização e formato da arte na ROM (`ArtUnc_AniAIZ1_0`)

A arte das folhagens animadas da palmeira da Angel Island 1 reside em formato não-comprimido na seção da ROM de Sonic 3:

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

### 1.1. Organização interna dos 6 quadros visuais

Cada quadro de transferência consiste em uma fatia contínua de 12 tiles (384 bytes). A tabela de scripts referencia esses blocos pelo índice do primeiro tile da fatia (que é sempre um múltiplo de 12):

| Índice do quadro | Tile base relativo | Faixa de tiles | Offset em bytes na arte (`ArtUnc_AniAIZ1_0`) | Postura visual da folhagem |
|:---:|:---:|:---:|:---:|---|
| 0 | `$00` (0) | 0 a 11 | `$0000` a `$017F` | Posição extrema esquerda do balanço |
| 1 | `$0C` (12) | 12 a 23 | `$0180` a `$02FF` | Posição intermediária esquerda |
| 2 | `$18` (24) | 24 a 35 | `$0300` a `$047F` | Posição central / neutra |
| 3 | `$24` (36) | 36 a 47 | `$0480` a `$05FF` | Posição intermediária leve à direita |
| 4 | `$30` (48) | 48 a 59 | `$0600` a `$077F` | Posição intermediária acentuada à direita |
| 5 | `$3C` (60) | 60 a 71 | `$0780` a `$08FF` | Posição extrema direita do balanço |

---

## 2. Destino em VRAM e substituição dos marcadores 0..23

### 2.1. Conversão de índice de tile para endereço de VRAM

Na arquitetura do Mega Drive, a VRAM armazena cada tile em 32 bytes sequenciais. A conversão de um índice de tile de 11 bits para o endereço linear em bytes da VRAM é calculada como:

$$\text{vram\_byte\_addr} = \text{tile\_id} \times 32 = \text{tile\_id} \ll 5$$

### 2.2. Faixas de destino na VRAM

A tabela `AniPLC_AIZ1` declara dois scripts paralelos para animar duas colunas verticais adjacentes de $16 \times 48$ pixels da palmeira (`s3.asm:47286-47306@73de97c`):

1. **Faixa 1 (Script 1 — coluna da esquerda, 12 tiles):**
   - Tile inicial: `$02E6` (742 em decimal).
   - Endereço em bytes na VRAM: `$02E6 * 32 = $5CC0`.
   - Extensão de tiles: `$02E6` a `$02F1` (742 a 753 em decimal).
   - Intervalo de bytes na VRAM: `$5CC0` a `$5E3F` (`384` bytes).

2. **Faixa 2 (Script 2 — coluna da direita, 12 tiles):**
   - Tile inicial: `$02F2` (754 em decimal).
   - Endereço em bytes na VRAM: `$02F2 * 32 = $5E40`.
   - Extensão de tiles: `$02F2` a `$02FD` (754 a 765 em decimal).
   - Intervalo de bytes na VRAM: `$5E40` a `$5FFF` (`384` bytes).

3. **Faixa total contínua combinada:**
   - Extensão contínua de tiles: `$02E6` a `$02FD` (exatamente 24 tiles).
   - Extensão contínua de bytes na VRAM: `$5CC0` a `$5FFF` (total de `768` bytes).

### 2.3. Relação com os marcadores 0..23 da folha estática

Nos dados estáticos da fase carregados pelo descompressor Kosinski Moduled no início do nível (`Levels/AIZ/Tiles/Act 1 Primary.kosm` e `Secondary.kosm`), os tiles de índice `$02E6` a `$02FD` contêm deliberadamente gráficos de **caixas com números gravados de 0 a 23**:

- Esses blocos numerados são marcadores (*placeholders*) criados pelos artistas da Sega para delimitar no editor de níveis onde a arte dinâmica seria inserida.
- O motor de jogo em execução sobrescreve esses 24 tiles a cada ciclo de animação via DMA.
- Caso a rotina de animated tiles não seja executada, ou se o gatilho de introdução não for disparado, a tela exibe essas caixas numeradas no tronco da palmeira.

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

- **Byte 0 (`duration_timer`):** contador regressivo de quadros para troca do quadro atual.
- **Byte 1 (`frame_index`):** índice do passo ativo dentro da sequência do script (base 0).

### 3.3. Algoritmo de processamento de quadro (`AnimateTiles_DoAniPLC`)

A cada quadro do motor de jogo (frequência de 59,92 Hz / 60 Hz NTSC), para cada script ativo:

1. Subtrai 1 do contador regressivo `duration_timer` no byte 0 de `Anim_Counters`.
2. Se o resultado não gerar estouro negativo (contador $\ge 0$), o quadro visual atual permanece ativo e o script avança para o próximo da lista sem gerar transferência.
3. Se o contador esgotar (resultado negativo, menor que 0):
   a. Obtém o índice do passo atual `frame_index` no byte 1 de `Anim_Counters`.
   b. Se `frame_index` for maior ou igual ao número total de passos do script, redefine `frame_index = 0`.
   c. Salva no byte 1 o valor de `frame_index + 1` (preparando o próximo avanço).
   d. Lê a duração especificada na tabela do script para este passo e armazena em `duration_timer` (byte 0 de `Anim_Counters`).
   e. Lê o identificador de tile base do passo na tabela, multiplica por 32 para obter o deslocamento em bytes dentro de `ArtUnc_AniAIZ1_0`.
   f. Soma o deslocamento ao endereço base da arte na ROM para obter o ponteiro de origem de 24 bits.
   g. Obtém o endereço de destino na VRAM configurado no cabeçalho do script (`$5CC0` para o Script 1; `$5E40` para o Script 2).
   h. Configura o tamanho da transferência como 12 tiles (192 palavras de 16 bits = 384 bytes).
   i. Enfileira a requisição na fila de transferências de DMA da VDP (`Add_To_DMA_Queue`) para execução durante o VBLANK.
4. Avança o ponteiro de script e o ponteiro de estado em `Anim_Counters` (+2 bytes) e repete até esgotar todos os scripts da lista.

---

## 4. Tabelas completas de passos e temporização

### 4.1. Script 1 — Faixa da esquerda (VRAM `$02E6` / `$5CC0`, `s3.asm:47286-47296@73de97c`)

O Script 1 possui **9 passos** com durações individuais especificadas em quadros:

| Passo | Quadro visual | Tile base relativo | Offset em bytes na ROM | Duração em quadros | Tempo equivalente a 60 Hz | Comportamento visual |
|:---:|:---:|:---:|:---:|:---:|:---:|---|
| 0 | 5 | `$3C` (60) | `$0780` (1920) | 79 (`$4F`) | ~1,32 segundos | Folha inclinada na extrema direita em repouso |
| 1 | 4 | `$30` (48) | `$0600` (1536) | 5 (`$05`) | ~0,08 segundos | Transição rápida em direção ao centro |
| 2 | 2 | `$18` (24) | `$0300` (768) | 5 (`$05`) | ~0,08 segundos | Passagem pelo ponto central |
| 3 | 1 | `$0C` (12) | `$0180` (384) | 5 (`$05`) | ~0,08 segundos | Transição rápida para a esquerda |
| 4 | 0 | `$00` (0) | `$0000` (0) | 79 (`$4F`) | ~1,32 segundos | Folha inclinada na extrema esquerda em repouso |
| 5 | 1 | `$0C` (12) | `$0180` (384) | 3 (`$03`) | ~0,05 segundos | Retorno rápido para a direita |
| 6 | 2 | `$18` (24) | `$0300` (768) | 3 (`$03`) | ~0,05 segundos | Passagem pelo centro |
| 7 | 3 | `$24` (36) | `$0480` (1152) | 1 (`$01`) | ~0,02 segundos | Aceleração visual |
| 8 | 4 | `$30` (48) | `$0600` (1536) | 1 (`$01`) | ~0,02 segundos | Pico de transição retornando à extrema direita |

- **Duração total de um ciclo completo do Script 1:**
  $$79 + 5 + 5 + 5 + 79 + 3 + 3 + 1 + 1 = 181\text{ quadros (~3,02 segundos)}$$

### 4.2. Script 2 — Faixa da direita (VRAM `$02F2` / `$5E40`, `s3.asm:47297-47306@73de97c`)

O Script 2 possui **8 passos** com durações individuais especificadas em quadros:

| Passo | Quadro visual | Tile base relativo | Offset em bytes na ROM | Duração em quadros | Tempo equivalente a 60 Hz | Comportamento visual |
|:---:|:---:|:---:|:---:|:---:|:---:|---|
| 0 | 2 | `$18` (24) | `$0300` (768) | 5 (`$05`) | ~0,08 segundos | Transição central para a direita |
| 1 | 3 | `$24` (36) | `$0480` (1152) | 5 (`$05`) | ~0,08 segundos | Inclinação para a direita |
| 2 | 4 | `$30` (48) | `$0600` (1536) | 5 (`$05`) | ~0,08 segundos | Inclinação acentuada |
| 3 | 5 | `$3C` (60) | `$0780` (1920) | 39 (`$27`) | ~0,65 segundos | Repouso moderado na extrema direita |
| 4 | 0 | `$00` (0) | `$0000` (0) | 5 (`$05`) | ~0,08 segundos | Salto rápido para a extrema esquerda |
| 5 | 1 | `$0C` (12) | `$0180` (384) | 5 (`$05`) | ~0,08 segundos | Retorno em direção ao centro |
| 6 | 2 | `$18` (24) | `$0300` (768) | 5 (`$05`) | ~0,08 segundos | Passagem pelo centro |
| 7 | 3 | `$24` (36) | `$0480` (1152) | 5 (`$05`) | ~0,08 segundos | Transição final de retorno |

- **Duração total de um ciclo completo do Script 2:**
  $$5 + 5 + 5 + 39 + 5 + 5 + 5 + 5 = 74\text{ quadros (~1,23 segundos)}$$

### 4.3. Assincronismo dos ciclos

Os períodos dos dois scripts (181 quadros e 74 quadros) são primos entre si ($\text{mdc}(181, 74) = 1$). O ciclo conjunto completo das duas colunas leva:
$$181 \times 74 = 13.394\text{ quadros (~223,5 segundos, ou mais de 3,7 minutos)}$$
Esse casamento numérico confere às folhagens um balanço estocástico natural sem repetição aparente pelo jogador.

---

## 5. Vetores de teste sintéticos e determinísticos

Os vetores abaixo utilizam valores numéricos exatos para validação bit a bit do motor de animação em testes de unidade puros (sem dependência de ROM real ou VDP físico):

### Vetor AT-1: Bloqueio na introdução e liberação por evento
- **Entrada:** `Boss_flag = 0`, `Dynamic_resize_routine = 0`.
- **Ação:** Executa `AnimateTiles_AIZ1` por 10 quadros sucessivos.
- **Resultado Esperado:** Nenhuma requisição de DMA é gerada; os buffers de VRAM `$5CC0` e `$5E40` permanecem intactos.
- **Entrada Modificada:** Altera `Dynamic_resize_routine = 2`.
- **Ação:** Executa 1 quadro de `AnimateTiles_AIZ1`.
- **Resultado Esperado:** Duas transferências são enfileiradas imediatamente na fila de DMA:
  1. Origem: `base_ROM + $0780`, Destino VRAM: `$5CC0`, Tamanho: 384 bytes.
  2. Origem: `base_ROM + $0300`, Destino VRAM: `$5E40`, Tamanho: 384 bytes.

### Vetor AT-2: Progressão temporal do Script 1
- **Estado Inicial:** Script 1 com `frame_index = 0`, `duration_timer = 79`.
- **Execução:** Simula 78 quadros de atualização sem eventos externos.
- **Resultado Parcial:** `duration_timer` atinge 1; nenhuma nova transferência é enfileirada para o Script 1 durante os 78 quadros.
- **Execução:** Executa o quadro 79 e depois o quadro 80.
- **Resultado no quadro 80:**
  - `frame_index` avança para 1.
  - `duration_timer` é recarregado com 5.
  - Transferência enfileirada: Origem `base_ROM + $0600`, Destino VRAM `$5CC0`, Tamanho 384 bytes.

### Vetor AT-3: Progressão temporal do Script 2
- **Estado Inicial:** Script 2 com `frame_index = 0`, `duration_timer = 5`.
- **Execução:** Simula 5 quadros de atualização.
- **Resultado no quadro 6:**
  - `frame_index` avança para 1.
  - `duration_timer` é recarregado com 5.
  - Transferência enfileirada: Origem `base_ROM + $0480`, Destino VRAM `$5E40`, Tamanho 384 bytes.

### Vetor AT-4: Reinício cíclico do Script 1
- **Estado Inicial:** Script 1 atinge o final do passo 8 (`frame_index = 8`, `duration_timer = 0`).
- **Execução:** Executa 1 quadro de atualização.
- **Resultado:**
  - `frame_index` retorna para 0 (módulo 9).
  - `duration_timer` é recarregado com 79 (`$4F`).
  - Transferência enfileirada: Origem `base_ROM + $0780`, Destino VRAM `$5CC0`, Tamanho 384 bytes.

### Vetor AT-5: Consistência de memória contígua da VRAM
- **Ação:** Executa ambos os scripts até ambos realizarem pelo menos uma cópia.
- **Resultado:**
  - Faixa 1 cobre exatamente a faixa de bytes `$5CC0` a `$5E3F` da VRAM.
  - Faixa 2 cobre exatamente a faixa de bytes `$5E40` a `$5FFF` da VRAM.
  - Não há sobreposição e nem lacunas entre as duas faixas (continuidade exata de 768 bytes).
