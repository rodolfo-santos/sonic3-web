# Áudio: Sequenciador SMPS da Música de Fundo de Angel Island Ato 1 (`Snd_AIZ1`)

| Campo | Valor |
|-------|-------|
| Rotina / Dados | Driver SMPS Z80 (`Sound/Z80 Sound Driver.asm:907-965, 1082-1092, 1820-1840, 2607-2622, 2799-2830@73de97c`) e faixa `Snd_AIZ1` (`Sound/Music/AIZ1.asm:1-60@73de97c`, incluída em `s3.asm:118068@73de97c`) |
| Endereço na ROM de 4 MiB | Bloco SMPS de `Snd_AIZ1` no deslocamento `$2C8000` (`2916352` bytes; janela Z80 base `$8000` = `32768`, tamanho do banco `$8000` = `32768` bytes) |
| Status | implementada (2026-11-16) |
| Autor e data | Analista de Disassembly, 2026-11-16 |
| Chamada por | Atualização por quadro a ~`59,92 Hz` NTSC (`docs/research/hardware.md:38-44`) |
| Sintetizador alvo | Síntese FM (6 canais / canal 6 opcional como DAC PCM) + PSG SN76489 (3 tons) em Web Audio / AudioWorklet (`docs/research/hardware.md:44, 64-68`) |

## Propósito

Especificar em sala limpa o formato binário e a máquina de estados do sequenciador SMPS para reproduzir a música de fundo da Angel Island Zone Ato 1 (`Snd_AIZ1`) diretamente a partir da imagem de ROM do usuário, sem incluir nem distribuir dados musicais ou amostras da Sega no repositório (`ADR-0010`, `ADR-0014`).

## Entradas

- Fatia somente leitura da ROM do usuário a partir do deslocamento `$2C8000` com comprimento `$8000` (`32768` bytes), correspondendo à janela mapeada do banco Z80 em `$8000..$FFFF`.
- Relógio de quadros da simulação (~`59,92 Hz` NTSC).

## Saídas e estado do sequenciador

Para cada uma das faixas ativas (`DAC`, `FM1..FM5` e `PSG1..PSG3`), o sequenciador expõe a cada quadro:
- Se houve novo disparo de nota (`retriggered`), altura atual em semitons (`semitone`), frequência resultante em Hertz (`frequencyHz`), se está em pausa (`resting`), atenuação/volume atual (`volume`), número de instrumento FM ou envelope PSG (`voice`) e identificador de amostra DAC (`dacSample`) quando o canal DAC dispara percussão.

## Constantes e endereços

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Deslocamento ROM `Snd_AIZ1` | `$2C8000` | `2916352` | byte offset | `s3.asm:118068@73de97c` (conferido na imagem 4 MiB S3&K) |
| Base da janela de banco Z80 | `$8000` | `32768` | endereço little-endian | `Sound/_smps2asm_inc.asm:320@73de97c` |
| Tamanho do banco de música | `$8000` | `32768` | bytes | `sonic3k.asm:201280@73de97c` |
| Ponteiro universal de vozes em `Snd_AIZ1` | `$17D8` | `6104` | palavra uint16 LE | `Sound/_smps2asm_inc.asm:293-300@73de97c` |
| Contagem de canais FM + DAC | `$06` | `6` | canais (`DAC` + `FM1..FM5`) | `Sound/Music/AIZ1.asm:4@73de97c` |
| Contagem de canais PSG | `$03` | `3` | canais (`PSG1..PSG3`) | `Sound/Music/AIZ1.asm:4@73de97c` |
| Divisor de tempo inicial (`tempo_div`) | `$01` | `1` | multiplicador de duração | `Sound/Music/AIZ1.asm:5@73de97c` |
| Modificador de andamento (`tempo_mod`) | `$1F` | `31` | incremento do acumulador | `Sound/Music/AIZ1.asm:5@73de97c` |
| Nota base (`nC0`) | `$81` | `129` | byte de evento | `Sound/_smps2asm_inc.asm:34@73de97c` |
| Silêncio / pausa (`nRst`) | `$80` | `128` | byte de evento | `Sound/_smps2asm_inc.asm:33@73de97c` |
| Início das flags de coordenação | `$E0` | `224` | opcode >= `$E0` | `Sound/Z80 Sound Driver.asm:917, 2948@73de97c` |
| Frequência base FM (`semitone = 0`) | — | `16,3516` | Hz (`C0` na tabela FM) | `Sound/Z80 Sound Driver.asm:2825-2829@73de97c` |
| Deslocamento PSG em relação ao FM | — | `+24` | semitons (`2` oitavas, `65,4064 Hz`) | `Sound/Z80 Sound Driver.asm:2809-2815@73de97c` |

Conversões de base verificadas por ferramenta de linha de comando (`printf '%d\n' 0x2c8000 0x8000 0x17d8 0x1f`).

## Formato do cabeçalho SMPS (`Sound/_smps2asm_inc.asm:248-358@73de97c`)

Todos os ponteiros de 16 bits no formato SMPS Z80 da versão S3&K são **little-endian**. Um ponteiro de faixa `ptr_le` localizado dentro do banco converte-se para deslocamento relativo ao início da faixa por `rel_offset = ptr_le - $8000`.

1. **Cabeçalho global (`6` bytes, `+$00..+$05`):**
   - `+$00..+$01` (`uint16_le`): endereço da tabela de instrumentos (`voice_ptr`); quando igual a `$17D8`, refere-se ao banco universal de vozes do driver (`smpsHeaderVoiceUVB`).
   - `+$02` (`uint8`): `fm_count` (quantidade de faixas FM + DAC; a primeira é a faixa DAC).
   - `+$03` (`uint8`): `psg_count` (quantidade de faixas PSG).
   - `+$04` (`uint8`): `tempo_div` (divisor de tempo inicial aplicado às durações das faixas).
   - `+$05` (`uint8`): `tempo_mod` (valor do controlador de andamento principal).
2. **Descritores de faixa DAC e FM (`fm_count` entradas de `4` bytes cada, a partir de `+$06`):**
   - `+$00..+$01` (`uint16_le`): ponteiro de início do fluxo de eventos (`ptr_le - $8000`).
   - `+$02` (`int8` com sinal): transposição em semitons (`transpose`; ignorado na faixa DAC).
   - `+$03` (`int8` com sinal): volume / atenuação inicial (`volume`).
3. **Descritores de faixa PSG (`psg_count` entradas de `6` bytes cada, logo após os descritores FM):**
   - `+$00..+$01` (`uint16_le`): ponteiro de início do fluxo de eventos (`ptr_le - $8000`).
   - `+$02` (`int8` com sinal): transposição em semitons (`transpose`).
   - `+$03` (`int8` com sinal): volume inicial (`volume`).
   - `+$04` (`uint8`): envelope de modulação inicial.
   - `+$05` (`uint8`): identificador de envelope de volume PSG (`sTone_*`).

## Comportamento por quadro

### 1. Inicialização (`Sound/Z80 Sound Driver.asm:1820-1840@73de97c`)

- Ao iniciar ou reiniciar a música, o acumulador de andamento principal `tempo_accumulator` é inicializado com `tempo_mod` e o valor ativo `current_tempo` recebe `tempo_mod`.
- Cada faixa inicia com o cursor `pc = ptr_le - $8000`, `duration_timeout = 1`, `saved_duration = 1`, `tempo_divider = tempo_div`, pilha de retorno vazia, `4` contadores de repetição (`loops[0..3] = 0`), `tie = false`, `resting = true` e `stopped = false`.

### 2. Acumulador de andamento do Sonic 3 (`TempoWait`, `Sound/Z80 Sound Driver.asm:2607-2622@73de97c`)

No início de cada quadro (`59,92 Hz`):
1. Calcular `sum = tempo_accumulator + current_tempo`.
2. Gravar `tempo_accumulator = sum & $FF`.
3. Se `sum >= 256` (estouro de 8 bits / carry ativo), atrasar a música inteira em `1` quadro (o passo deste quadro encerra sem decrementar `duration_timeout` nem ler novos eventos, mantendo as notas soando como no comportamento original do S3&K).
4. Caso contrário (`sum < 256`), avançar cada faixa ativa em `1` passo.

### 3. Leitura de eventos por faixa (`Sound/Z80 Sound Driver.asm:907-980, 1082-1092@73de97c`)

Para cada faixa onde `stopped == false`:
1. Limpar o indicador transitório `retriggered = false` (e limpar `dacSample` caso DAC).
2. Decrementar `duration_timeout -= 1`. Se `duration_timeout > 0`, manter a nota atual sem ler novos bytes.
3. Quando `duration_timeout == 0`, ler bytes sequencialmente a partir de `pc` até consumir uma duração de nota:
   - **Se `byte >= $E0` (flag de coordenação):** executar a flag correspondente (seção seguinte) e continuar lendo o próximo byte (exceto `$F2`, que encerra imediatamente a faixa).
   - **Se `$80 <= byte <= $DF` (pausa ou nota / amostra DAC):**
     - Verificar se o próximo byte `next = bank[pc]` satisfaz `< $80` (`0x00..0x7F`): em caso afirmativo, consumir `pc += 1`, multiplicar por `tempo_divider` (em aritmética de 8 bits, mantendo valores >= 1) e gravar em `saved_duration`. Caso contrário, reutilizar `saved_duration` existente.
     - Se `byte == $80` (`nRst`): marcar `resting = true` e encerrar o passo com `duration_timeout = saved_duration`.
     - Se `byte >= $81`: marcar `resting = false`; se for canal DAC, gravar `dacSample = byte` e `retriggered = true`; se for canal melódico (FM ou PSG), gravar `note = byte`, calcular `semitone = (byte - $81) + transpose`, calcular `frequencyHz = 16.351597831287414 * 2^((semitone + (isPsg ? 24 : 0)) / 12)` e definir `retriggered = !tie`. Limpar `tie = false` ao final e definir `duration_timeout = saved_duration`.
   - **Se `byte < $80` (duração pura sem nota, continuação com a altura anterior):**
     - Calcular a duração multiplicada por `tempo_divider` e gravar em `saved_duration` e `duration_timeout`. Não há novo disparo (`retriggered = false`), limpando `tie = false`.

### 4. Flags de coordenação utilizadas por `Snd_AIZ1` (`Sound/_smps2asm_inc.asm:391-645@73de97c`)

| Opcode | Parâmetros | Efeito |
|--------|------------|--------|
| `$E0` | `1` byte (`pan`) | Atualiza panorâmica / AMS / FMS da faixa. |
| `$E1` | `1` byte (`detune`) | Define desafio fino de afinação (`detune`). |
| `$E4` | `1` byte (`vol`) | Define volume absoluto (`setVol`). |
| `$E5` | `2` bytes (`unused`, `delta_fm`) | Soma `int8(delta_fm)` ao volume apenas se a faixa for FM (`isPsg == false`); ignora em PSG (comportamento original da flag `$E5` em S3K). |
| `$E6` | `1` byte (`delta`) | Soma `int8(delta)` ao volume da faixa. |
| `$E7` | `0` bytes (`no_attack`) | Liga `tie = true` para suprimir o reataque da próxima nota. |
| `$E8` | `1` byte (`fill`) | Define preenchimento/corte de nota (`noteFill`). |
| `$EC` | `1` byte (`delta`) | Soma `int8(delta)` ao volume da faixa PSG. |
| `$EF` | `1` byte (`voice`) + `1` extra se bit 7 ligado | Seleciona o timbre FM `voice & $7F`. |
| `$F0` | `4` bytes (`wait`, `speed`, `change`, `steps`) | Configura LFO de modulação por software. |
| `$F2` | `0` bytes | Marca `stopped = true` e encerra a leitura da faixa. |
| `$F3` | `1` byte (`form`) | Seleciona modo de ruído PSG. |
| `$F4` | `1` byte (`mod_type`) | Ativa modulação por software. |
| `$F5` | `1` byte (`tone`) | Seleciona envelope de volume PSG (`sTone_*`). |
| `$F6` | `2` bytes (`ptr_le`) | Salto incondicional: `pc = ptr_le - $8000`. |
| `$F7` | `1` byte (`slot`), `1` byte (`count`), `2` bytes (`ptr_le`) | Laço contado no índice `idx = slot & 3`: se `loops[idx] == 0`, carrega `count`; decrementa `loops[idx] -= 1`; se `loops[idx] > 0`, salta para `ptr_le - $8000`. |
| `$F8` | `2` bytes (`ptr_le`) | Chamada de sub-rotina: empilha `pc` de retorno e salta para `ptr_le - $8000`. |
| `$F9` | `0` bytes | Retorno de sub-rotina (`$F8`): desempilha `pc` (ou marca `stopped = true` se pilha vazia). |
| `$FA` | `0` bytes | Desativa modulação por software. |
| `$FB` | `1` byte (`delta`) | Soma `int8(delta)` a `transpose` da faixa. |

## Vetores de teste sintéticos

| Caso | Entradas sintéticas | Saídas esperadas | Como foi calculado |
|------|---------------------|------------------|--------------------|
| `SMPS-1` | Cabeçalho sintético: `fm_count = 1`, `psg_count = 1`, `tempo_div = 1`, `tempo_mod = $80` (`128`) | `acc` inicia em `128`. Quadro 1: `128 + 128 = 256` (estouro -> atraso; faixas não avançam). Quadro 2: `0 + 128 = 128 < 256` (faixas avançam). Alternância de 1 passo a cada 2 quadros. | Aplicando `TempoWait` com aritmética de 8 bits. |
| `SMPS-2` | Faixa FM (`transpose = +12`) com evento `[$AC, $06, $E7, $AE, $04]` (`nG3` por 6 ticks, tie `$E7`, `nA3` por 4 ticks) | Tick 1: `semitone = (172 - 129) + 12 = 55`, `frequencyHz = 16.3516 * 2^(55/12) = 392.00 Hz` (`G4`), `retriggered = true`. Ticks 2..6: `retriggered = false`. Tick 7: nota `$AE`, `semitone = 57` (`440.00 Hz`), `retriggered = false` devido ao `$E7`. | Base FM `16,3516 Hz` e transposição `+12`. |
| `SMPS-3` | Faixa PSG (`transpose = -12`) com evento `[$AC, $04]` (`nG3` por 4 ticks) | `semitone = 43 - 12 = 31`; com deslocamento PSG `+24`, `frequencyHz = 16.3516 * 2^((31 + 24)/12) = 392.00 Hz` (`G4`), coincidindo em oitava com FM `nG3` com transposição `+12`. | Tabela PSG `65,4064 Hz` na posição `0` (`+24` semitons). |
| `SMPS-4` | Fluxo com `[$F8, ptrCall, $F2]` chamando sub-rotina com `[$F7, 0, 2, ptrSub, $8D, $02, $F9]` | Sub-rotina executa `nC1` duas vezes pelo laço `$F7` (`loops[0]`: `2 -> 1` salta, `1 -> 0` sai), retorna via `$F9` para o chamador e encerra no `$F2`. | Máquina de pilha `$F8/$F9` + contador `$F7`. |

## Dependências de hardware

- O Mega Drive dispara a lógica musical a ~`59,92 Hz` em NTSC (`docs/research/hardware.md:39`).
- A saída Web Audio executa exclusivamente na camada `web/`, consumindo apenas o estado decodificado por `src/audio/` sem globais de navegador ou Node no núcleo (`ADR-0019`, regras 2 e 3).

## Fontes

- `s3.asm:118068@73de97c` — inclusão de `Snd_AIZ1` no banco de músicas da ROM Sonic 3.
- `Sound/Music/AIZ1.asm:1-60@73de97c` — cabeçalho de 6 canais FM/DAC e 3 canais PSG de `Snd_AIZ1`.
- `Sound/_smps2asm_inc.asm:33-52, 226-237, 248-645@73de97c` — codificação de notas, transposição PSG e macros das flags de coordenação SMPS.
- `Sound/Z80 Sound Driver.asm:907-980, 1082-1092, 1820-1840, 2607-2622, 2799-2830@73de97c` — execução por quadro, acumulador de andamento e tabelas de frequência FM/PSG.
- `docs/research/hardware.md:38-68` — relógios e taxas NTSC de YM2612 e PSG (acesso 2026-10-12).
