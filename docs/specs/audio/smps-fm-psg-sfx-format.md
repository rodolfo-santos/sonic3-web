# Áudio: voz FM, volume, envelope PSG, tabela de SFX e comandos usados pelos efeitos

| Campo | Valor |
|-------|-------|
| Rotinas | Envio da voz FM `zSendFMInstrument` (`Sound/Z80 Sound Driver.asm:1531-1580@73de97c`), ponteiro de voz (`:1461-1478`), tabelas de registradores (`:1484-1518`), volume `cfSetVolume`, `cfChangeVolume`, `zSendTL` (`:3095-3210`), envelope de volume PSG `zDoVolEnv` (`:4085-4175`), tabela de envelopes (`:4494-4570`), tabelas de ponteiros (`:4450-4465`, `:4614`), troca de banco e partida de SFX (`:1919-2075`), tabela de comandos de coordenação (`:2947-2993`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/audio/smps-aiz1.md` (música e interpretador), `docs/specs/audio/sfx-ring-spindash.md` |
| Pedido de origem | Especialista em Áudio FM e Rodolfo |

## 1. Voz FM (25 bytes)

Cada voz ocupa **25 bytes**, em sequência. A voz de número N começa N x 25 bytes depois do início da tabela de vozes (`Sound/Z80 Sound Driver.asm:1470-1478@73de97c`). Dentro de cada grupo de quatro, os bytes estão na ordem dos operadores **1, 2, 3, 4** (S1 a S4 do YM2612). O driver os escreve nos deslocamentos de registrador `+0`, `+8`, `+4` e `+$C`, porque no chip os quatro slots estão intercalados nessa ordem (os comentários do driver chamam o segundo e o terceiro de "operador 3" e "operador 2" por causa do deslocamento do registrador; é a mesma coisa) (`:1484-1518`).

| Byte | Conteúdo | Registrador (canal 0) |
|------|----------|----------------------|
| 0 | bits 5 a 3: realimentação do operador 1; bits 2 a 0: algoritmo (0 a 7). Os bits 7 e 6 são ignorados | `$B0` |
| 1 a 4 | detune (bits 6 a 4) e múltiplo (bits 3 a 0), operadores 1, 2, 3, 4 | `$30`, `$38`, `$34`, `$3C` |
| 5 a 8 | escala de taxa RS (bits 7 e 6) e taxa de ataque AR (bits 4 a 0), operadores 1, 2, 3, 4 | `$50`, `$58`, `$54`, `$5C` |
| 9 a 12 | modulação de amplitude AM (bit 7) e primeira taxa de decaimento D1R (bits 4 a 0) | `$60`, `$68`, `$64`, `$6C` |
| 13 a 16 | segunda taxa de decaimento D2R (bits 4 a 0) | `$70`, `$78`, `$74`, `$7C` |
| 17 a 20 | nível de sustentação SL (bits 7 a 4) e taxa de liberação RR (bits 3 a 0) | `$80`, `$88`, `$84`, `$8C` |
| 21 a 24 | nível total TL (bits 6 a 0), mais um marcador no bit 7 (ver abaixo) | `$40`, `$48`, `$44`, `$4C` |

- Para outro canal, soma-se o número do canal (0 a 2 na parte I, 0 a 2 na parte II do chip) ao endereço do registrador; o canal 3 em diante usa a parte II (`zWriteFMIorII`).
- O driver também escreve em `$B4` (pan, AMS, FMS) com o byte de pan da própria faixa antes da voz (`:1531-1537`): padrão `$C0` (os dois lados) (`:2185`).
- A voz não leva SSG-EG; ele só é escrito pelo comando `$FF $05` (`:2990`).
- **Antes** de escrever uma voz nova, o driver põe nos quatro operadores o nível de sustentação mínimo e a liberação máxima (`$FF` nos registradores `$80` a `$8C`), para o som anterior não vazar (`:2676-2681`).
- **Bit 7 do TL = "portadora".** Nos dados da ROM os bytes de TL dos operadores que vão à saída (portadoras) têm o bit 7 ligado; os moduladores têm o bit 7 desligado. Portadoras por algoritmo (numeração padrão do YM2612): algoritmos 0 a 3, operador 4; algoritmo 4, operadores 2 e 4; algoritmos 5 e 6, operadores 2, 3 e 4; algoritmo 7, todos (`Sound/_smps2asm_inc.asm:933-960@73de97c`). Exemplo conferido: o efeito do anel usa algoritmo 4 e os quatro TL gravados valem, nesta ordem, `$23`, `$80`, `$23`, `$80`. O que vale ao ler a ROM é o bit 7 de cada byte, que o driver testa.

## 2. Volume SMPS e TL

- Cada faixa tem um byte de volume, de 0 (mais alto) a 127 (mais baixo), que é uma **atenuação**. O valor do cabeçalho do efeito (último byte do descritor da faixa) entra direto nesse byte.
- Comando de volume absoluto (`$E4`): grava `valor XOR $7F` sem o bit 7 (FM). Comando de variação (`$E6`, um parâmetro): soma o valor com sinal à atenuação (positivo reduz o volume), saturando em 0 e 127; o `$E5` tem dois parâmetros e só usa o segundo, como o `$E6` (`:3095-3170`).
- **Aplicação (`zSendTL`):** para cada um dos quatro operadores lê o TL da voz; se o bit 7 está ligado (portadora), **soma a atenuação da faixa**; escreve o resultado com o bit 7 zerado. Moduladores (bit 7 desligado) não recebem atenuação (`:3178-3210`). No original, a soma é truncada em 7 bits (estouro dá volta e fica alto), efeito que só aparece com atenuação extrema.
- Isso ocorre ao carregar a voz e a cada mudança de volume.
- PSG: o byte de volume da faixa PSG vale de 0 a 15 em passos de atenuação de 2 dB (cada unidade soma 2 dB; 15 silencia). O comando de volume absoluto usa os bits 6 a 3 do parâmetro, invertidos (`:3112-3123`). Mais o valor do envelope, abaixo.

## 3. Envelopes de volume PSG

- A faixa PSG guarda o número do envelope ("tone") escolhido pelo comando `$F5` (1 a 39). O número 0 é "sem envelope" (`:4096-4101`).
- Cada envelope é uma sequência de bytes. A cada tick, o driver lê o byte seguinte e **soma como atenuação** ao volume da faixa (resultado de 4 bits; se passar de 15, vira silêncio) (`:4101-4123`). Se o bit 4 do resultado liga, o canal fica em silêncio (`:4115-4119`).
- Bytes de controle (bit 7 ligado): `$80` volta ao início do envelope; `$81` mantém o último volume e para de avançar (a faixa entra em estado de pausa sem silenciar); `$83` silencia o canal e marca a faixa como em pausa; qualquer outro valor negativo lê o byte seguinte como novo índice (laço), só aparece no envelope 11 (`$0B`), que nenhum som usa (`:4153-4195`).
- Os envelopes usados pelos SFX desta lista:
  - **13 (`sTone_0D`)** (pulo, derrapagem, splash): um valor 0, depois `$81`: volume constante da faixa.
  - **14 (`sTone_0E`)** (quebra de monitor e carcaça): um valor 2, depois `$83`: dura um tick e silencia.
  - **29 (`sTone_1D`)** (disparo do spin dash): 45 valores de 0 a 10, subindo 1 a cada 4 ticks, depois `$81`: abafa lentamente.
  - **23 (`sTone_17`)** (escudo Insta): ver Pendências.
- A tabela de envelopes é dado do jogo e está no bloco de dados do driver; a engine a lê da ROM (seção 5).

## 4. Comandos de coordenação usados pelos efeitos

Opcodes `$E0` a `$FF` (`:2947-2993`). Já descritos em `smps-aiz1.md`: `$EF` (voz), `$F2` (parar), `$F3` (modo de ruído PSG), `$F5` (envelope PSG), `$F6` (salto), `$F7` (repetição), `$E7` (não reataca a nota seguinte).

| Opcode | Nome | Parâmetros | Efeito | Usado em |
|--------|------|------------|--------|----------|
| `$E0` | pan | 1 byte: `$40` direita, `$80` esquerda, `$C0` centro (bits 7 e 6), bits 5 a 0 = AMS/FMS | escreve `$B4` | anel, `$59` |
| `$E6` | variação de volume FM | 1 byte com sinal | soma à atenuação, ver seção 2 | mola, rolamento, afogamento, spin dash |
| `$E9` | transposição crescente do spin dash | nenhum | soma o contador de "revs" à transposição da faixa; o contador sobe 1 por uso, até 16 | `$AB` |
| `$EC` | variação de volume PSG | 1 byte com sinal | soma à atenuação do PSG | splash, `$59` |
| `$F0` | modulação (vibrato) | 4 bytes: espera, velocidade, passo, número de passos | depois de `espera` ticks, a cada `velocidade` ticks soma `passo` (com sinal) ao deslocamento de frequência; a cada `número de passos` inverte o sinal do passo | pulo, mola, rolamento, afogamento, quebra |
| `$F4` e `$FA` | liga ou desliga a modulação | `$F4` 1 byte | liga/desliga | mola |
| `$FF $07` | zera o contador de "revs" | nenhum | contador = 0 | fim do `$AB` |

O comando `$FF $07` é `cfResetSpindashRev` (`:3030-3051`, `:4046`). O `$E9` é `cfSpindashRev`.

## 5. Onde estão as tabelas (resposta ao item 3)

1. O driver Z80 é copiado da ROM para a RAM do Z80 na inicialização: duas cargas Kosinski, uma do código do driver (`Z80_SoundDriver`) e uma do bloco de dados (`Z80_SoundDriverData`), esta no endereço Z80 `$1300`, depois a de variáveis padrão (`sonic3k.asm:1429-1440@73de97c`). O endereço de cada bloco na ROM é a constante absoluta de 32 bits nas duas instruções de carga em `sonic3k.asm:1432` e `:1436`; não está em `Split/`. **Pedido ao Engenheiro de Verificação #2:** medir esses dois endereços na ROM do usuário (ler os 4 bytes da instrução, ou procurar o fluxo Kosinski).
2. Depois de descomprimido, o bloco de dados começa por 7 palavras de 16 bits, em Z80, little-endian: ponteiro da tabela de músicas (cópia), ponteiro das vozes universais, ponteiro da tabela de músicas, **ponteiro da tabela de SFX**, ponteiro dos envelopes de modulação, ponteiro dos envelopes de volume, e um limite de músicas (`:4450-4465`). A tabela de SFX tem uma palavra por efeito, na ordem dos IDs a partir do `$33`: índice = ID - `$33` (`:1919`, `:1932`).
3. Cada entrada é um endereço de 16 bits na janela de banco do Z80 (`$8000` a `$FFFF`). O banco de SFX é fixo: contém a amostra da Sega no começo e os efeitos depois (`sonic3k.asm:201348-201353@73de97c`); o banco é o que contém o endereço `$F8000` da imagem (`Split/sk.txt:559@73de97c`), portanto o endereço na imagem é `$F8000 + (entrada - $8000)` [dedução]. Verificação de consistência: o primeiro efeito (`$33`) deve cair em `$FDE30`, ou seja, entrada `$DE30`.
4. Para achar um efeito **sem** a tabela: não há assinatura confiável. Alternativa aproximada: a partir de `$FDE30`, os efeitos vêm em ordem de ID e cada um começa em endereço par, mas o tamanho varia, então a tabela do driver é o caminho.
5. Cabeçalho de cada efeito: ver `sfx-ring-spindash.md`, seção "Formato do cabeçalho". As vozes ficam no próprio efeito; o ponteiro de voz do cabeçalho vale na janela do banco.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Ordem dos operadores | voz com TL nos bytes 21 a 24 = a, b, c, d | escritos em `$40`, `$48`, `$44`, `$4C`: operador 1 = a, 3 = b, 2 = c, 4 = d |
| Atenuação só nas portadoras | voz com TL `$80`, `$10`, `$80`, `$20`, atenuação 5 | TL escritos: 5, 16, 5, 32 |
| Envelope `$0D` | tom 13 com volume de faixa 3, 6 ticks | atenuação 3 em todos os ticks |
| Envelope `$0E` | tom 14, volume 0 | tick 0: atenuação 2; tick 1: silêncio |
| Indexação da tabela de SFX | ID `$AB` | entrada de índice 120 (`$AB` - `$33`) |
| Endereço do primeiro efeito | entrada `$DE30` | imagem `$FDE30` |

## Situação de jogo que exercita a rotina

Coletar anéis, pular, derrapar, entrar na água, carregar e soltar o spin dash, quebrar pedra e monitor na AIZ1.

## Pendências

1. Endereços dos dois blocos Kosinski e dos efeitos: Engenheiro de Verificação #2.
2. Confirmar na ROM o byte 7 a 9 das vozes do Insta-Shield e o envelope 23 usados pelo `$42`.
3. Detalhe fino da modulação (valor inicial do contador de passos e se a espera conta em ticks do efeito) conferir com o replay.
