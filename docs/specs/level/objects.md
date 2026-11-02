# Gerenciamento de objetos e anéis: `Load_Sprites`, `Load_Rings`, `SpriteLocPtrs`, `RingLocPtrs`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (c) (`docs/KICKOFF.md:170`, `docs/specs/INDEX.md:292`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-19 |
| Subsistema | fase (objetos dinâmicos, anéis e persistência) |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Especificar o ciclo de vida e gerenciamento espacial de entidades dinâmicas:
1. `Load_Sprites`: percorre a lista de objetos estáticos do cenário na ROM (`SpriteLocPtrs`) em torno
   da câmera, instanciando novos objetos em `Dynamic_object_RAM` e rastreando seu estado na tabela
   de renascimento (`Object_respawn_table`).
2. `Load_Rings`: gerencia os anéis dispersos pelo mapa da fase na ROM (`RingLocPtrs`), atualizando a
   janela ativa de renderização, colisões de coleta com o jogador e atração por escudo elétrico.

## Fontes da disassembly

- `sonic3k.asm:37433-37650@73de97c` — `Load_Sprites` no S3&K.
- `sonic3k.asm:18254-18475@73de97c` — `Load_Rings` no S3&K.
- `sonic3k.asm:18502-18570@73de97c` — `Test_Ring_Collisions` (colisão de coleta de anéis).
- `sonic3k.asm:202505-202553@73de97c` — tabela `SpriteLocPtrs` no S3&K.
- `sonic3k.asm:202554-202602@73de97c` — tabela `RingLocPtrs` no S3&K.
- `s3.asm:30867-31080@73de97c` — `Load_Sprites` no Sonic 3 sozinho.
- `s3.asm:15776-15960@73de97c` — `Load_Rings` no Sonic 3 sozinho.
- Data de acesso: 2026-10-19.

## Entradas

- `Current_zone_and_act` (`$FFFE10`, 16 bits): zona e ato da fase.
- `Camera_X_pos` (`$FFEE00`, 16 bits) e `Camera_Y_pos` (`$FFEE04`, 16 bits): coordenadas da câmera.
- Tabelas na ROM:
  - `SpriteLocPtrs`: tabela de ponteiros de 32 bits para a lista de objetos de cada ato.
  - `RingLocPtrs`: tabela de ponteiros de 32 bits para a lista de anéis de cada ato.
- Tabelas em RAM:
  - `Object_respawn_table` (`$FFD800`, 768 bytes, `$300`): 1 byte por objeto, rastreia se o objeto está ativo ou destruído.
  - `Ring_status_table` (`$FFDD00`, até 1024 bytes): rastreia anéis coletados.
  - `Ring_consumption_table` (`$FFDE00`, 130 bytes): fila de animação de anéis sendo coletados.

## Saídas e efeitos

- Alocação e inicialização de instâncias em `Dynamic_object_RAM` (`$FFB000 + object_size * 3` até `$FFB000 + object_size * 90`, onde `object_size = 74` bytes, `$4A`).
- Atualização das coordenadas e ponteiros da janela deslizante:
  - `Object_load_addr_front` (`$FFF788`) e `Object_load_addr_back` (`$FFF78C`).
  - `Ring_start_addr_ROM` (`$FFDE04`) e `Ring_end_addr_ROM` (`$FFDE08`).
- Incremento de anéis e acionamento de efeitos sonoros na coleta.

## Formatos das listas na ROM

### 1. Formato de entrada de objeto (`SpriteLocPtrs`, 6 bytes por objeto)

Todas as entradas de objetos na ROM são obrigatoriamente ordenadas em ordem crescente de coordenada X:

| Deslocamento | Tamanho | Descrição |
|--------------|---------|-----------|
| `+$00` | 16 bits | Coordenada X na fase em pixels. O valor `$FFFF` encerra a lista de objetos da fase. |
| `+$02` | 16 bits | Bits 0..11: coordenada Y na fase em pixels (`$0FFF`). Bit 12: espelhamento horizontal inicial. Bit 13: espelhamento vertical inicial. |
| `+$04` | 8 bits | Identificador do tipo de objeto (`Object_ID`). |
| `+$05` | 8 bits | Subtipo do objeto (`Subtype`), usado para parâmetros específicos (comportamento de inimigo, direção de mola, etc.). |

### 2. Formato de entrada de anel (`RingLocPtrs`, 4 bytes por anel)

Todas as entradas de anéis na ROM são obrigatoriamente ordenadas em ordem crescente de coordenada X:

| Deslocamento | Tamanho | Descrição |
|--------------|---------|-----------|
| `+$00` | 16 bits | Coordenada X na fase em pixels. O valor `$FFFF` encerra a lista de anéis. |
| `+$02` | 16 bits | Coordenada Y na fase em pixels. |

## Endereços na ROM de 4 MiB e constantes

- **Tabela `SpriteLocPtrs` (`sonic3k.asm:202505@73de97c`, `Split/sk.txt:833,656-657@73de97c`):**
  - Endereço inicial na ROM: `$1E3D98` (48 ponteiros de 32 bits = 192 bytes, de `$1E3D98` a `$1E3E57`).
  - Entrada 0 (`AIZ1_Sprites`, endereço `$1E3D98`): `$1E44DA` (`$1E44DA..$1E4875`, 924 bytes).
  - Entrada 1 (`AIZ2_Sprites`, endereço `$1E3D9C`): `$1E4876` (`$1E4876..$1E5A15`, 4.512 bytes).
- **Tabela `RingLocPtrs` (`sonic3k.asm:202554@73de97c`, `Split/sk.txt:697-698@73de97c`):**
  - Endereço inicial na ROM: `$1E3E58` (48 ponteiros de 32 bits = 192 bytes, de `$1E3E58` a `$1E3F17`).
  - Entrada 0 (`AIZ1_Rings`, endereço `$1E3E58`): `$1E5A16` (`$1E5A16..$1E5BBB`, 422 bytes).
  - Entrada 1 (`AIZ2_Rings`, endereço `$1E3E5C`): `$1E5BBC` (`$1E5BBC..$1E6089`, 1.230 bytes).
- Janela de carga de objetos à frente da câmera: `+$0280` pixels (+640 pixels; `sonic3k.asm:37599@73de97c`).
- Janela de descarte de objetos atrás da câmera: `-$0080` pixels (-128 pixels; `sonic3k.asm:37554@73de97c`).
- Margem de criação de objetos na borda: `$80` (128 pixels, arredondamento para múltiplo de chunk).
- Janela de renderização de anéis à frente: `+$0150` pixels (+336 pixels; `sonic3k.asm:18274@73de97c`).
- Janela de renderização de anéis atrás: `-$0008` pixels (-8 pixels; `sonic3k.asm:18258@73de97c`).
- Caixa de coleta normal de anéis do jogador: caixa delimitadora de 16x16 pixels em torno do centro do personagem (`sonic3k.asm:18512-18519@73de97c`).
- Caixa de atração magnética de anéis com escudo elétrico: caixa delimitadora de 128x128 pixels (`$80`x`$80`) centrada no jogador (`sonic3k.asm:18506-18509@73de97c`).
- Duração de animação de brilho de anel coletado: `4` quadros de 6 subquadros cada (total de 24 quadros; `sonic3k.asm:18298-18302@73de97c`).

## Algoritmo

### 1. `Load_Sprites` — janela de objetos dinâmicos (`sonic3k.asm:37433-37650@73de97c`)

1. No primeiro quadro da fase (`Object_load_routine == 0`):
   - Limpar a tabela de renascimento `Object_respawn_table` preenchendo todos os 768 bytes com 0 (exceto se `Respawn_table_keep` estiver ativo após bônus).
   - Localizar o ponteiro da fase atual em `SpriteLocPtrs`.
   - Inicializar `Object_load_addr_back` apontando para o primeiro objeto com `X >= Camera_X_pos - $80`.
   - Inicializar `Object_load_addr_front` apontando para o primeiro objeto com `X >= Camera_X_pos + $280`.
   - Avançar a rotina de carga para o modo cíclico (`Object_load_routine = 4`).
2. Nos quadros normais de jogo:
   - Calcular a borda frontal da câmera: `X_front = Camera_X_pos + $280`.
   - Enquanto o objeto apontado por `Object_load_addr_front` tiver `X <= X_front`:
     - Ler o índice do objeto na tabela de renascimento (`respawn_index`).
     - Se o bit 7 de `Object_respawn_table[respawn_index]` estiver limpo (o objeto ainda não foi destruído permanentemente):
       - Chamar `AllocateObject` para encontrar um slot livre em `Dynamic_object_RAM`.
       - Se encontrar slot livre: inicializar as propriedades do objeto (posição X, posição Y, ID, subtipo, bandeiras de renderização) e marcar o bit 7 em `Object_respawn_table[respawn_index]`.
     - Avançar `Object_load_addr_front` em 6 bytes para o próximo objeto.
   - Calcular a borda traseira: `X_back = Camera_X_pos - $80`.
   - Se a câmera recuar para a esquerda, efetuar o processo simétrico retrocedendo `Object_load_addr_back`.

### 2. `Load_Rings` — anéis visíveis e consumo (`sonic3k.asm:18254-18475@73de97c`)

1. No primeiro quadro da fase:
   - Localizar a lista de anéis do ato atual em `RingLocPtrs`.
   - Avançar `Ring_start_addr_ROM` até o primeiro anel com `X >= Camera_X_pos - 8`.
   - Avançar `Ring_end_addr_ROM` até o primeiro anel com `X > Camera_X_pos + $150`.
2. A cada quadro:
   - Atualizar a lista de anéis sendo consumidos em `Ring_consumption_table`:
     - Para cada anel em processo de coleta, decrementar o temporizador de animação de brilho. Quando a animação termina (4 quadros completados), liberar a entrada.
   - Ajustar as bordas da janela deslizante:
     - Avançar ou retroceder `Ring_start_addr_ROM` acompanhando `Camera_X_pos - 8`.
     - Avançar ou retroceder `Ring_end_addr_ROM` acompanhando `Camera_X_pos + $150`.
3. Em `Test_Ring_Collisions`:
   - Se o jogador estiver invulnerável pós-dano com temporizador de piscar `>= 90` quadros, não coletar anéis.
   - Percorrer todos os anéis entre `Ring_start_addr_ROM` e `Ring_end_addr_ROM`:
     - Se o anel já estiver marcado como coletado na tabela de estado de anéis, ignorar.
     - Se o jogador tiver Escudo Elétrico (`Status_LtngShield` no bit 1 de `player_status_secondary`):
       - Se o anel estiver dentro da caixa magnética de 128x128 pixels, transformá-lo em um projétil de anel atraído que voa acelerando na direção do centro do jogador.
     - Se não tiver escudo magnético:
       - Se a posição do anel interceptar a caixa delimitadora do jogador:
         - Marcar o anel como coletado no mapa de status.
         - Enfileirar a animação de brilho de anel em `Ring_consumption_table`.
         - Incrementar `ring_count` (`$FFFE20`).
         - Se atingir 100 anéis, conceder vida extra (`life_count += 1`).
         - Tocar efeito sonoro de anel `sfx_Ring` alternando canais estéreo.

## Casos de borda

- **Persistência de destruição de inimigos e monitores:** ao destruir um badnik ou quebrar um monitor, o bit 7 de sua entrada em `Object_respawn_table` permanece gravado em 1. Quando a câmera se afasta e retorna ao mesmo ponto, `Load_Sprites` detecta o bit 7 ativo e não recria o objeto destruído.
- **Transição de lista em fim de fase:** o valor especial de coordenada `$FFFF` encerra a lista de objetos e anéis. Ao atingir `$FFFF`, as rotinas de busca param imediatamente a varredura sem acessar memória fora dos limites do arquivo.

## Vetores de teste

| ID | Cenário | Entradas | Saídas esperadas | O que verifica |
|----|---------|----------|------------------|----------------|
| OBJ-1 | Entrada de objeto na ROM | Palavras na ROM: `$0200`, `$0120`, `$05`, `$02` | Objeto criado em `X = 512`, `Y = 288`, `ID = 5`, `Subtype = 2`, sem espelhamento | Decodificação exata da entrada de 6 bytes. |
| OBJ-2 | Objeto destruído previamente | Entrada com `X = 512`, `respawn_index = 10`, `Object_respawn_table[10] = $80` | Objeto não é alocado em `Dynamic_object_RAM` | Persistência do estado destruído. |
| OBJ-3 | Coleta de anel | `Ring_count = 10`, anel intercepta bounding box do jogador | `Ring_count = 11`, anel adicionado à `Ring_consumption_table`, som `sfx_Ring` tocado | Coleta normal de anel e disparo de animação de brilho. |
| OBJ-4 | Atração magnética por escudo elétrico | `player_status_secondary` com bit `Status_LtngShield`, anel a 40 pixels de distância | Anel convertido em objeto de atração magnética em direção ao jogador | Raio de 128x128 pixels de atração do escudo elétrico. |
| OBJ-5 | Fim da lista de anéis | Entrada na ROM com coordenada `X = $FFFF` | Varredura de anéis cessa imediatamente | Reconhecimento do marcador de término da lista. |

## Replay de verificação

Pendente da ROM do usuário (W4). Exercitado na caminhada inicial da Angel Island: coletar os primeiros
anéis flutuantes, destruir o primeiro macaco lançador de coco (badnik Kiki) e afastar a câmera para
conferir que o inimigo destruído não reaparece.
