# Fase: como o bloco 16x16 vira forma de colisão (indexação do índice de solidez)

| Campo | Valor |
|-------|-------|
| Rotinas | `LoadSolids` (`sonic3k.asm:9575-9601@73de97c`), leitura do bloco e da forma em `FindFloor` (`:19250-19326`) e `FindWall` (`:19509-19640`), escolha do mapa ativo (`:18764-18770`, `:19716-19722`, `:19784-19790`, `:19846-19852`, `:19874-19880`, `:19984-19990`, `:20022-20026`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-19 |
| Complementa | `docs/specs/level/collision.md` (visão geral e endereços das tabelas) |
| Pedido de origem | pergunta do Desenvolvedor de Engine sobre o bloco 166 na posição (6, 2) |

## Propósito

Dizer, em ordem, de onde vem cada número entre "pixel do sensor" e "altura sólida da coluna", para
o carregador de colisão não indexar errado.

## Cadeia de leitura (um sensor em X, Y)

1. **Chunk:** o byte do layout na linha `Y / 128` e coluna `X / 128` é o número do chunk (0 a 255),
   sem bits extras (ver `docs/specs/player/modes.md` e a resposta anterior sobre o byte de chunk;
   `sonic3k.asm:19177-19199@73de97c`).
2. **Bloco dentro do chunk:** o chunk tem 8 x 8 blocos de 16 x 16 pixels, uma palavra de 16 bits por
   bloco, em ordem de linha. O deslocamento em bytes é `(Y & $70) + ((X >> 4) & 7) * 2`
   (`:19189-19197`). Para a posição (coluna 6, linha 2): 2 * 16 + 6 * 2 = **44 bytes**, palavra 22.
3. **Palavra do bloco:** bits 0 a 9 = número do bloco (0 a 1023); bit 10 = H-flip; bit 11 = V-flip;
   bit 12 = sólido de topo do caminho 1; bit 13 = sólido de laterais/base do caminho 1; bit 14 = sólido
   de topo do caminho 2; bit 15 = sólido de laterais/base do caminho 2 (`:19253-19257`,
   `docs/specs/level/layout.md`).
4. **Bloco vazio:** se o número do bloco é 0, ou o bit de solidez testado está desligado, o bloco
   conta como vazio e a leitura da forma nem acontece. A sonda segue para o bloco vizinho (ver
   `collision.md`).
5. **Índice de forma (um byte, 0 a 255):** lido do mapa de colisão ativo, na posição
   `número do bloco * 2` bytes a partir do endereço base do mapa (`:19268-19272`). Zero = bloco sem
   colisão (trata como vazio). **O índice é do bloco, não do chunk nem da posição**: dois blocos com
   o mesmo número, em qualquer chunk, dão a mesma forma. Flip e bits de solidez **não alteram o
   índice**.
6. **Ângulo da superfície:** byte da tabela de ângulos na posição `índice de forma`. Depois de
   lido, H-flip nega o ângulo e V-flip o reflete em torno de 90 graus (soma `$40`, nega, subtrai
   `$40`) (`:19280-19296`). O H-flip nega só o ângulo e o V-flip faz a reflexão; para
   parede o roteiro é o mesmo (`:19586-19600`).
7. **Altura da coluna (piso):** byte **com sinal** da tabela de alturas na posição
   `índice * 16 + coluna`. A coluna é `X & 15`, invertida (`15 - coluna`) se o bloco tem H-flip
   (`:19288-19290`). Para parede, usa-se a tabela rotacionada na posição `índice * 16 + linha`, com
   a linha `Y & 15`, invertida se o bloco tem V-flip (`:19514-19520`).
8. **Sinal da altura:** o byte é negado se o bit de flip testado, combinado por ou-exclusivo com a
   máscara da chamada, está ligado: V-flip para piso (máscara 0 em piso, `$0800` em teto), H-flip
   para parede (máscara 0 em parede direita, `$0400` em parede esquerda) (`:19298-19302`,
   `:19534-19552`). Valor zero = coluna vazia; positivo de 1 a 16 = sólido a partir da base; negativo
   = sólido a partir do topo; 16 = coluna cheia, que faz a sonda também olhar o bloco vizinho.

## Escolha do mapa de colisão (camada primária ou secundária)

- A tabela de ponteiros de solidez fornece o endereço do **mapa primário**. O **secundário** é o
  primário mais `$0600` bytes (formato Sonic 3, caso da AIZ) ou mais 1 byte (formato Sonic & Knuckles,
  intercalado). Em qualquer formato, a leitura é sempre "byte na posição `número do bloco * 2`" a
  partir do ponteiro escolhido (`sonic3k.asm:9575-9601@73de97c`).
- A escolha é refeita no começo de cada rotina de sensor: mapa **primário** quando o bit de topo do
  jogador é `$0C` (rotinas de piso, parede no chão, teto e aterrissagem) e o bit de laterais é
  `$0D` (colisão de parede no ar); **secundário** nos demais casos, ou seja, com `$0E` e `$0F`
  (`:18764-18770`, `:19716-19722`, `:19984-19990`).
- O caminho do jogador muda por `Obj_PathSwap` (`docs/specs/objects/path-swap.md`). Nenhuma
  rotação ou flip do índice acontece por causa do caminho: só troca o mapa e o bit de solidez
  testado.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Bits do número do bloco | `$03FF` | 1023 | máscara | `sonic3k.asm:19253@73de97c` |
| Distância entre mapa primário e secundário (formato S3) | `$0600` | 1536 | bytes | `:9586@73de97c` |
| Bytes por forma na tabela de alturas | `$10` | 16 | bytes | `:19285@73de97c` |
| Bytes por bloco no chunk | `2` | 2 | bytes | `:19192@73de97c` |
| Blocos por chunk | `8 x 8` | 64 | blocos | `:19189-19197@73de97c` |

Conversões feitas com: `printf '%d\n' 0x3FF 0x600 0x10`.

## É plausível o bloco 166 na posição (6, 2) dar "faixa de 1 pixel"?

Não dá para afirmar só por esse número, porque as tabelas de forma e de altura são dados da ROM que
não estão no clone (só no arquivo binário). Em termos de comportamento:

- Uma forma cujas 16 colunas valem 1 (ou quase) existe como "borda fina"/"fio" de superfície e é
  válida. Se o seu resultado é **uma altura 1 em todas as colunas** para um bloco que deveria ser
  rampa ou cheio, a suspeita é de indexação errada.
- Conferir, nesta ordem: (a) o byte lido está em `número * 2` (+1 se o carregador guarda só o byte
  baixo da palavra do formato S3, o que vale para a AIZ), **não** em `número` e **não** no byte alto
  (que é sempre zero e dá "sem colisão"); (b) o mapa secundário começa `$0600` bytes depois do
  primário, e o par de bit/mapa usado bate com o caminho do jogador; (c) as alturas são lidas
  **com sinal**; (d) o índice de forma multiplica por 16 (não por 8 nem por 256); (e) para chunk, o
  byte do layout é o número completo do chunk.
- Ordem de grandeza útil: forma 0 é vazio, formas de 1 a 255 são todas as outras; um mesmo bloco
  nunca resulta em duas formas diferentes entre quadros, só entre caminhos.

## Vetores de teste sintéticos

| Caso | Entradas | Esperado | Cálculo |
|------|----------|----------|---------|
| Posição do bloco no chunk | chunk 5, coluna 6, linha 2 | palavra em `chunk * 128 + 44` | 2 * 16 + 6 * 2 |
| Byte do índice, caminho 1 | bloco 166, formato S3 | deslocamento 333 a partir do início do mapa primário | 2 * 166 + 1 |
| Byte do índice, caminho 2 | idem | deslocamento 333 + 1536 = 1869 | `printf '%d\n' $((333+1536))` |
| Sem colisão | bloco 0, qualquer bit | vazio sem consultar tabela | passo 4 |
| Bit desligado | bloco 166, bit 12 = 0 no caminho 1 | vazio no caminho 1; no caminho 2 depende do bit 14 | passos 3 e 4 |
| Coluna com H-flip | X & 15 = 3 | coluna 12 da tabela | 15 - 3 |
| Linha com V-flip (parede) | Y & 15 = 3 | linha 12 da tabela rotacionada | 15 - 3 |
| Altura negada | altura 5, V-flip, piso | -5 | passo 8 |

## Situação de jogo que exercita a rotina

AIZ1, correr pelo primeiro looping nos dois caminhos e andar sobre bordas finas de plataforma.

## Pendências

O conteúdo das tabelas de forma e altura (qual índice é uma "faixa de 1 pixel") é dado da ROM do
usuário e não pode ser inferido pelo clone. O Engenheiro de Verificação pode comparar a forma que
o carregador lê para o bloco 166 com a leitura do emulador de referência, quando houver ROM.
