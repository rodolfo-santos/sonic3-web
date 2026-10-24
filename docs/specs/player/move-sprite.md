# Movimento de objeto e gravidade: `MoveSprite`, `MoveSprite2`, `MoveSprite_TestGravity`, `MoveSprite_TestGravity2`

| Campo | Valor |
|-------|-------|
| Tarefa | D3 (e) (`docs/KICKOFF.md:172`, `docs/specs/INDEX.md:300`) |
| Status | aprovada pela Gerente de Engenharia em 2026-10-24 |
| Autor e data | Analista de Disassembly, 2026-10-17 |
| Subsistema | movimento de objeto / física do jogador |
| Variáveis | nomes do `docs/specs/RAM_MAP.md` |

## Propósito

Integrar a velocidade horizontal e vertical (em ponto fixo 8.8, subpixels por quadro) na posição
horizontal e vertical de um objeto ou jogador (em ponto fixo 16.16, pixels no alto de 16 bits e
subpixels no baixo de 16 bits) a cada quadro. `MoveSprite` e `MoveSprite_TestGravity` também somam a
aceleração gravitacional padrão à velocidade vertical; `MoveSprite2` e `MoveSprite_TestGravity2`
integram a velocidade sem aplicar gravidade. As variantes `_TestGravity` invertem o deslocamento
vertical quando a gravidade invertida da fase está ativa.

## Fontes da disassembly

- `sonic3k.asm:36072-36083@73de97c` — `MoveSprite` (104 chamadas diretas no S3&K).
- `sonic3k.asm:36093-36103@73de97c` — `MoveSprite2` (433 chamadas diretas no S3&K).
- `sonic3k.asm:36108-36123@73de97c` — `MoveSprite_TestGravity` (usada pelos modos no ar do jogador no S3&K).
- `sonic3k.asm:36128-36142@73de97c` — `MoveSprite_TestGravity2` (usada pelos modos no chão do jogador no S3&K).
- `s3.asm:29564-29575@73de97c` — `MoveSprite` no Sonic 3 sozinho (que ainda não tem `MoveSprite_TestGravity`).
- `s3.asm:29585-29595@73de97c` — `MoveSprite2` no Sonic 3 sozinho.
- Data de acesso: 2026-10-17.

## Entradas

Para o jogador 1 (ou o equivalente no bloco do objeto apontado como sujeito da chamada):

- `player_x_pos` (`$FFB010`, 32 bits em ponto fixo 16.16): posição X atual (16 bits altos = pixel X em `$FFB010`; 16 bits baixos = subpixel X nos 8 bits altos de `$FFB012` e zero nos 8 bits baixos).
- `player_y_pos` (`$FFB014`, 32 bits em ponto fixo 16.16): posição Y atual (16 bits altos = pixel Y em `$FFB014`; 16 bits baixos = subpixel Y nos 8 bits altos de `$FFB016`).
- `player_x_vel` (`$FFB018`, 16 bits com sinal em ponto fixo 8.8): velocidade horizontal em subpixels por quadro.
- `player_y_vel` (`$FFB01A`, 16 bits com sinal em ponto fixo 8.8): velocidade vertical em subpixels por quadro.
- `reverse_gravity_flag` (`$FFF7C6`, 8 bits): lido apenas por `MoveSprite_TestGravity` e `MoveSprite_TestGravity2` (`0` = gravidade normal para baixo; diferente de `0` = gravidade invertida para cima).

## Saídas e efeitos

- `player_x_pos` (`$FFB010`, 32 bits): atualizado com a soma do deslocamento horizontal em 32 bits.
- `player_y_pos` (`$FFB014`, 32 bits): atualizado com a soma do deslocamento vertical em 32 bits.
- `player_y_vel` (`$FFB01A`, 16 bits com sinal):
  - Em `MoveSprite` e `MoveSprite_TestGravity`: incrementado da gravidade padrão (`+$38`), com truncamento em 16 bits.
  - Em `MoveSprite2` e `MoveSprite_TestGravity2`: inalterado.
- Nenhuma outra variável de RAM ou de câmera é modificada.

## Constantes

- Gravidade vertical padrão por quadro: `$38` (56 subpixels/quadro², ou 0,21875 pixel/quadro²; `sonic3k.asm:36078@73de97c`, `:36115@73de97c`; `s3.asm:29570@73de97c`).
- Deslocamento de alinhamento de velocidade 8.8 para posição 16.16: `8` bits para a esquerda (`sonic3k.asm:36075@73de97c`, `:36080@73de97c`, `:36095@73de97c`, `:36100@73de97c`).

## Algoritmo

### 1. Integração horizontal (comum às quatro rotinas)

1. Ler `player_x_vel` como inteiro de 16 bits com sinal (`-32768` a `+32767`).
2. Estender o sinal para 32 bits e deslocar 8 bits para a esquerda (multiplicar por 256), posicionando a parte inteira da velocidade nos 16 bits altos (`player_x_pos`) e a fração nos 8 bits altos da metade baixa (`player_x_sub`) (`sonic3k.asm:36073-36075@73de97c`).
3. Somar esse valor de 32 bits a `player_x_pos` (soma inteira de 32 bits com transbordo modular em $2^{32}$) (`sonic3k.asm:36076@73de97c`).

### 2. Integração vertical em `MoveSprite` (`sonic3k.asm:36077-36082@73de97c`)

1. Ler o valor atual de `player_y_vel` (16 bits com sinal) antes da gravidade — chamar esse valor lido de velocidade vertical pré-gravidade.
2. Somar `$38` (56) a `player_y_vel` na RAM em aritmética de 16 bits (`sonic3k.asm:36078@73de97c`). A posição no quadro corrente usa a velocidade vertical **pré-gravidade** (integração semi-explícita atrasada em um quadro na ordenada).
3. Estender o sinal da velocidade vertical pré-gravidade de 16 para 32 bits, deslocar 8 bits para a esquerda e somar a `player_y_pos` em 32 bits (`sonic3k.asm:36079-36081@73de97c`).

### 3. Integração vertical em `MoveSprite2` (`sonic3k.asm:36098-36102@73de97c`)

1. Ler `player_y_vel` (16 bits com sinal), sem modificá-lo na RAM.
2. Estender o sinal de 16 para 32 bits, deslocar 8 bits para a esquerda e somar a `player_y_pos` em 32 bits (`sonic3k.asm:36099-36101@73de97c`).

### 4. Integração vertical em `MoveSprite_TestGravity` (`sonic3k.asm:36114-36122@73de97c`)

1. Ler o valor atual de `player_y_vel` (16 bits com sinal) como velocidade vertical pré-gravidade.
2. Somar `$38` (56) a `player_y_vel` na RAM em 16 bits (`sonic3k.asm:36115@73de97c`). Note que em gravidade invertida `player_y_vel` na RAM continua usando a convenção positiva = em direção ao chão gravitacional (que na tela é para cima).
3. Se `reverse_gravity_flag` for diferente de zero, negar a velocidade vertical pré-gravidade em aritmética de 16 bits com sinal antes da extensão de sinal (`sonic3k.asm:36116-36118@73de97c`).
4. Estender o sinal do valor resultante de 16 para 32 bits, deslocar 8 bits para a esquerda e somar a `player_y_pos` em 32 bits (`sonic3k.asm:36119-36121@73de97c`).

### 5. Integração vertical em `MoveSprite_TestGravity2` (`sonic3k.asm:36134-36141@73de97c`)

1. Ler `player_y_vel` (16 bits com sinal) em variável temporária, sem alterar `player_y_vel` na RAM.
2. Se `reverse_gravity_flag` for diferente de zero, negar a variável temporária em aritmética de 16 bits com sinal (`sonic3k.asm:36135-36137@73de97c`).
3. Estender o sinal da variável temporária de 16 para 32 bits, deslocar 8 bits para a esquerda e somar a `player_y_pos` em 32 bits (`sonic3k.asm:36138-36140@73de97c`).

## Casos de borda

- **Velocidade vertical aplicada à posição é a anterior à soma da gravidade:** em `MoveSprite` e `MoveSprite_TestGravity`, quando um objeto começa o quadro com `player_y_vel = 0`, naquele quadro `player_y_pos` não muda e `player_y_vel` termina o quadro valendo `$0038` (56). Só no quadro seguinte `player_y_pos` avança `$00003800` (`sonic3k.asm:36077-36081@73de97c`).
- **Propagação de transporte da fração (`player_x_sub` / `player_y_sub`) para o pixel:** como a soma é feita em 32 bits sobre o par `(pixel, subpixel)`, os 8 bits baixos da palavra de subpixel permanecem zero se já eram zero, e qualquer transporte (positivo) ou empréstimo (negativo) nos 8 bits altos de `player_x_sub` incrementa ou decrementa diretamente a palavra de pixel `player_x_pos`.
- **Negação em 16 bits antes da extensão de sinal na gravidade invertida:** em `MoveSprite_TestGravity` e `MoveSprite_TestGravity2`, a negação quando `reverse_gravity_flag != 0` ocorre em 16 bits antes da extensão para 32 bits (`sonic3k.asm:36118-36119@73de97c`). Para o extremo `-$8000` (-32768), a negação em 16 bits produz novamente `-$8000`, que estendido para 32 bits e deslocado por 8 resulta em `-$00800000`.
- **Transbordo de `player_y_vel` ao somar `$38`:** a adição de `$38` em `player_y_vel` é uma soma de 16 bits sem saturação (`sonic3k.asm:36078@73de97c`); se `player_y_vel` for `$7FD0` (+32720), somar `$38` transborda para `$8008` (-32760).

## Vetores de teste

Todos os vetores abaixo são sintéticos, derivados manualmente das regras acima.

| ID | Rotina | Entrada (`player_x_pos`, `player_y_pos`, `player_x_vel`, `player_y_vel`, `reverse_gravity_flag`) | Saída (`player_x_pos`, `player_y_pos`, `player_y_vel`) | O que verifica |
|----|--------|--------------------------------------------------------------------------------------------------|--------------------------------------------------------|----------------|
| MS-1 | `MoveSprite` | `x_pos = $01000000`, `y_pos = $02000000`, `x_vel = $0180` (+384), `y_vel = $0000` (0), `rev = 0` | `x_pos = $01018000`, `y_pos = $02000000`, `y_vel = $0038` (+56) | No primeiro quadro em queda livre a partir de `y_vel = 0`, `y_pos` não muda e `y_vel` vira `$0038`; `x_pos` avança 1,5 pixel. |
| MS-2 | `MoveSprite` | `x_pos = $01018000`, `y_pos = $02000000`, `x_vel = $0180` (+384), `y_vel = $0038` (+56), `rev = 0` | `x_pos = $01030000`, `y_pos = $02003800`, `y_vel = $0070` (+112) | Segundo quadro consecutivo: transporte do subpixel X para o pixel (`$8000 + $8000 = +1` pixel) e avanço vertical usando o `$0038` anterior. |
| MS-3 | `MoveSprite` | `x_pos = $00504000`, `y_pos = $01202000`, `x_vel = $FF80` (-128), `y_vel = $F980` (-1664), `rev = 0` | `x_pos = $004FC000`, `y_pos = $0119A000`, `y_vel = $F9B8` (-1608) | Subida inicial de pulo (`-$680`) e movimento para a esquerda (`-$80`) com empréstimo do subpixel para a palavra de pixel. |
| MS-4 | `MoveSprite2` | `x_pos = $00504000`, `y_pos = $01202000`, `x_vel = $FF80` (-128), `y_vel = $F980` (-1664), `rev = 0` | `x_pos = $004FC000`, `y_pos = $0119A000`, `y_vel = $F980` (-1664) | `MoveSprite2` produz exatamente a mesma posição no quadro que `MoveSprite`, mas preserva `player_y_vel` inalterado. |
| MS-5 | `MoveSprite_TestGravity` | `x_pos = $01000000`, `y_pos = $02000000`, `x_vel = $0000` (0), `y_vel = $0100` (+256), `rev = 1` | `x_pos = $01000000`, `y_pos = $01FF0000`, `y_vel = $0138` (+312) | Gravidade invertida (`reverse_gravity_flag = 1`): `y_vel` positivo move `y_pos` para cima (`-1` pixel), enquanto `y_vel` soma `+$38`. |
| MS-6 | `MoveSprite_TestGravity2` | `x_pos = $01000000`, `y_pos = $02000000`, `x_vel = $0200` (+512), `y_vel = $FE00` (-512), `rev = 1` | `x_pos = $01020000`, `y_pos = $02020000`, `y_vel = $FE00` (-512) | Gravidade invertida sem gravidade: `y_vel` negativo (`-$200`) é negado para `+$200` no deslocamento, somando `+2` pixels em `y_pos`, e `y_vel` permanece `$FE00`. |

## Replay de verificação

Pendente da ROM do usuário (W4). Situação de jogo que exercita as quatro rotinas: no início do Ato 1 da
Angel Island, andar para a direita no chão exercita `MoveSprite_TestGravity2` a cada quadro dentro de
`Sonic_MdNormal`; apertar o botão de pulo passa para `Sonic_MdJump`, que chama `MoveSprite_TestGravity`
a cada quadro durante toda a parábola aérea.
