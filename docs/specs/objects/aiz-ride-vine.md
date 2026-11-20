# Objetos: cipós de balanço da AIZ (`Obj_AIZRideVine` e `Obj_AIZGiantRideVine`) (E5)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_AIZRideVine` (`sonic3k.asm:46138@73de97c`), `Obj_AIZRideVineHandle` (`:46484`), `Obj_AIZGiantRideVine` (`:46789`), rotina comum de agarrar/soltar o jogador (`:46521-46770`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-19 |
| Chamada por | laço de objetos da fase, um quadro por objeto |
| Pedido de origem | `docs/qa/BACKLOG-REFINAMENTO-AIZ1.md`, item E5 |
| Complementa | `docs/specs/objects/aiz1-objects.md` seção 3.5 (apenas identifica os objetos) |

## Propósito

Um cipó pendurado que o jogador agarra encostando nele. O jogador fica pendurado na ponta (pose
de pendurado, não em pé), balança como um pêndulo e se solta apertando A, B ou C, sendo lançado na
direção do balanço.

## Correção do diagnóstico do backlog

O backlog fala em "trajeto/percurso" e "tirolesa". **Não é uma tirolesa**: o `Obj_AIZRideVine`
(identificador `$06`) é um cipó que **primeiro desliza na diagonal** (efeito de "cipó que cede e
carrega o jogador para a frente/baixo") **e depois balança**, e o `Obj_AIZGiantRideVine`
(identificador `$0C`) é um cipó gigante que **balança continuamente por um relógio global**, com
o mesmo comportamento de agarrar/soltar. A tirolesa da AIZ1 é outro objeto (`Obj_AIZ1ZiplinePeg`,
fora deste pedido).

## Estrutura do conjunto (ambos os cipós)

Cada cipó é uma cadeia de objetos pequenos criados na hora em que o objeto-pai inicializa:

- **Âncora (pai)**: fica parada no ponto onde foi colocada no mapa. Desenha o quadro `$21` do
  mapeamento do cipó (a "argola" do teto). É dona do estado da cena.
- **Pivô (primeiro filho)**: segue a âncora; ele guarda o ângulo geral do balanço.
- **Segmentos**: objetos de 16 x 16 pixels (largura e altura de colisão 8) empilhados a cada 16
  pixels de Y abaixo da âncora; cada um desenha um quadro de cipó conforme o ângulo.
- **Alça (último elo)**: o objeto onde o jogador fica agarrado; desenha o quadro `$20`.

Quantidade: cipó normal = pivô + 3 segmentos + alça (total de 5 filhos, contados em um contador de
cadeia guardado no pai; `sonic3k.asm:46153-46186@73de97c`). Cipó gigante = `subtype & $0F` elos
(`:46799-46829`; ver pendência 3). Arte: `ArtTile_AIZSwingVine`, paleta linha 0, mapeamento do cipó
(`:46193-46198`, `sonic3k.constants.asm@73de97c`; ver `aiz1-objects.md`). Prioridade de desenho
`$200`, largura e altura de 8 pixels.

Cada segmento calcula sua posição a partir do ângulo do elo acima: pega o ângulo do pai somado ao
seu próprio, arredonda para múltiplo de 8 (somando 4 e zerando os 3 bits baixos), pega seno e
cosseno (tabela de 8.8, de -256 a +256, ver `docs/specs/player/slope-resist.md`), e posiciona o
elo a `(-seno + 8) / 16` pixels em X e `(cosseno + 8) / 16` pixels em Y do elo acima, com
deslocamento aritmético para a direita de 4 bits (`:46464-46481`, `:46930-46960`). Quadro desenhado
= `(angulo de 8 bits + 4) / 8` (deslocamento de 3 bits sem sinal) (`:46440-46446`).

## Entradas

| Variável | Tamanho e sinal | Formato | Observação | Fonte |
|----------|-----------------|---------|------------|-------|
| subtype do cipó normal, 7 bits baixos | 8 bits | multiplicado por 16 = distância X até o fim do deslize | `sonic3k.asm:46150-46156@73de97c` |
| subtype do cipó normal, bit 7 | 1 bit | 0 = vira pêndulo depois do deslize; 1 = o cipó cai/some depois do deslize | `:46236-46245` |
| subtype do cipó gigante, nibble baixo | 4 bits | número de elos | `:46799` |
| subtype do cipó gigante, nibble alto | 4 bits | fase inicial do balanço (somada ao relógio global) | `:46806-46808` |
| `AIZ_vine_angle` | 16 bits | relógio global de balanço do gigante; soma `$0180` por quadro | `sonic3k.constants.asm:886@73de97c`, `sonic3k.asm:9729` |
| Ctrl_1_logical, Ctrl_2_logical | 16 bits | botões do jogador 1 e 2 (byte alto = direcional, byte baixo = A/B/C/Start) | `:46488-46497` |
| posição X, Y e velocidades do jogador | 16 bits | pixels / 8.8 | |

## Constantes

| Nome descritivo | Valor (hex) | Convertido | Unidade | Fonte |
|-----------------|-------------|-----------|---------|-------|
| Deslize do cipó normal em X | `$80000` | 8,0 | pixels por quadro (16.16) | `sonic3k.asm:46213@73de97c` |
| Deslize do cipó normal em Y | `$20000` | 2,0 | pixels por quadro (16.16) | `:46214` |
| Espaço entre elos | `$10` | 16 | pixels | `:46176`, `:46810` |
| Janela de agarrar (X) | de -16 a +15 | 32 de largura | pixels em torno do pivô | `:46758-46761` |
| Janela de agarrar (Y) | de 0 a 23 | 24 de altura | pixels abaixo da alça | `:46762-46764` |
| Ajuste Y do jogador agarrado | `$14` | 20 | pixels abaixo da alça | `:46644-46646` |
| Atraso antes de poder reagarrar | `$3C` | 60 | quadros | `:46550`, `:46785` |
| Impulso do cipó normal ao soltar (base) | -`$380` | -896 | em Y, 8.8 | `:46556` |
| Limite lateral ao soltar, com direcional | `$200` | 512 | em X, 8.8 | `:46549-46555` |
| Ao cair do cipó "ruim" (jogador sem controle) | `$300` e `$200` | 768 e 512 | X e Y, 8.8 | `:46579-46582` |
| Multiplicador da velocidade de soltura do gigante | 8 (desloc. 3) | | | `:46571-46576` |
| Rótulo do raio do jogador solto: altura 14, largura 7 | `$E`, `$7` | 14, 7 | pixels | `:46560-46561` |
| Pose agarrado: animação `$14` na pegada; depois quadro direto | `$14` | 20 | índice de animação | `:46779` |
| Quadros de pose pendurado, por inclinação | `$90`, `$91`, `$92` | 144, 145, 146 | quadro do jogador | `:46660-46670` (tabela de 16 entradas) |
| Quadros de pose "girando" (quando o cipó está em deslize/descida) | `$78` a `$7F` | 120 a 127 | quadro do jogador | `:46690-46705` (tabela) |
| Relógio global: passo | `$0180` | 384 | unidades de ângulo por quadro | `sonic3k.asm:9729@73de97c` |
| Amplitude do gigante | `$2C` | 44 | multiplicador do seno | `:46887` |
| Amplitude inicial de oscilação por pêndulo | `$800`, vel. inicial -`$1B0` | 2048 e -432 | | `:46801-46802` |

Conversões feitas com: `printf '%d\n' 0x80000 0x20000 0x380 0x14 0x3C 0x2C 0x1B0 0x180`.

## Comportamento: cipó normal (`$06`)

Estados do objeto-âncora, em ordem:

1. **Esperando.** Se o jogador ainda não agarrou (estado de alça zerado), a âncora só desenha e
   verifica sumiço (ver "Despawn"). A alça, quando o jogador entra na janela de agarrar e ninguém
   está no controle, **prende o jogador** (ver "Agarrar").
2. **Deslize na diagonal.** Quando um jogador está agarrado, a âncora entra em deslize: a cada
   quadro move 8,0 pixels em X e 2,0 pixels em Y (`:46212-46216`), com o pivô liberado para
   balançar (atribui sinal de "balanço em curso" à cadeia, `:46201-46209`). O deslize continua até
   a posição X da âncora alcançar o X-alvo (X inicial + `(subtype & $7F) * 16`).
3. **Fim do deslize**, decidido pelo bit 7 do subtype:
   - Bit 7 **ligado**: a âncora vira uma peça de entulho caindo (velocidade X = 8,0 px/quadro e
     Y = 2,0 px/quadro em 8.8), usando animação própria de "pedaço"; os jogadores agarrados são
     marcados como "soltos à força" (estado `$81`), e a peça é descartada ao sair da tela
     (`:46218-46268`).
   - Bit 7 **desligado**: vira **pêndulo** (passo 4).
4. **Pêndulo.** O ângulo oscila como mola amortecida: soma-se uma aceleração (`$3A`,
   inicial `$400` = 1024) que é reduzida pelo dobro do módulo do ângulo atual, e a variação é
   subtraída do ângulo (`:46271-46300`). O balanço do pêndulo age sobre toda a cadeia (cada elo
   soma seu próprio ângulo ao do pai).
5. **Parada.** Quando ninguém está agarrado e o ângulo volta a menos de 8 unidades do zero, o cipó
   entra num ciclo de amortecimento: reinicia posição `0`, velocidade `-$300`, amplitude `$1000`, e
   oscila com amplitude decrescente de `$40` por ciclo até `$C00`; ao atingir `$C00` passa a seguir
   uma curva em seno até se firmar (`:46301-46366`).

Em todos os estados, o cipó verifica se saiu do alcance horizontal da câmera (distância ao
`Camera_X_pos_coarse_back` maior que `$280` depois de alinhar X a múltiplos de `$80`), e então apaga
todos os elos e libera o bit de respawn (`:46368-46397`).

## Comportamento: cipó gigante (`$0C`)

- O pivô do gigante **não usa pêndulo físico**: seu ângulo vem de um relógio global. Cada quadro,
  o ângulo recebe `seno(AIZ_vine_angle + fase do subtype) * 44` (`:46880-46895`), e a amplitude
  distribuída entre os elos é esse valor dividido por 8. Como o relógio sobe `$0180` por quadro,
  todos os gigantes da fase balançam em sincronia e o jogador não precisa aguardar.
- Quando um jogador agarra, o pivô passa a usar o pêndulo físico dos passos 4-5 (`:46897-46928`),
  com amplitude inicial `$800` e velocidade inicial -`$1B0`.
- A alça tem a mesma lógica de agarrar e soltar do cipó normal.

## Agarrar (rotina comum, `sonic3k.asm:46749-46791@73de97c`)

Para cada jogador (P1 com `Ctrl_1_logical`, P2 com `Ctrl_2_logical`), enquanto o contador de
reagarrar está em zero:

1. Se o contador de reagarrar > 0, ele decrementa e a rotina sai.
2. Calcula `dx = X_jogador - X_alça + 16`; precisa estar em `[0, 32)`. Calcula `dy = Y_jogador -
   Y_alça`; precisa estar em `[0, 24)` sem sinal (isto é, jogador no máximo 23 px abaixo da alça;
   acima da alça não agarra).
3. Só agarra se o jogador não está sob controle de outro objeto, não está em rotina >= 4
   (morrendo, ferido), e o modo de depuração está desligado.
4. Efeitos: zera velocidades X, Y e de chão; coloca o jogador em X da alça e Y da alça + 20;
   animação `$14`; zera o estado do spin dash; marca "controle por objeto = 3"; limpa o bit de
   espelhamento do sprite; marca "agarrado" (valor 1) no estado do jogador; toca o som de agarrar
   (`sfx_Grab`).

## Posição e pose do jogador enquanto agarrado (`:46642-46746`)

- **Cipó em repouso ou pendulando normalmente** (sem deslize): o jogador acompanha X da alça e
  Y da alça + 20. O quadro de pose é escolhido pela inclinação do pivô: ângulo de 8 bits do pivô
  (invertido se o jogador está virado para a esquerda), somado a 8, deslocado de 4 bits para a
  direita, usado como índice numa tabela de 16 entradas que contém apenas os quadros `$90`, `$91`
  e `$92` (pendurado de frente, inclinado para um lado e para o outro; `:46660-46670`). Nunca
  se usa a pose de "em pé".
- **Cipó em deslize ou decaindo** (estado de "descida"): a pose é escolhida a cada `$20` unidades de
  ângulo entre 8 quadros de `$78` a `$7F` (`:46678-46705`), a animação do jogador é zerada e a
  posição vem da base do pivô somada a um deslocamento por octante (8 pares X/Y de -18..+24 pixels
  na tabela de `:46704-46716`; formato: dois bytes com sinal por octante, X e Y).
- Em ambos, o espelhamento e o DPLC (carga de tiles do jogador) são refeitos com o quadro escolhido
  (`:46705-46746`).

## Soltar (`sonic3k.asm:46521-46580@73de97c`)

O jogador é solto quando:
- aperta qualquer um dos botões A, B ou C; ou
- sai da tela ou entra em estado de rotina >= 4 (ferido/morto): solta sem impulso; ou
- o objeto entra no estado "soltar à força" (`$81`): o jogador cai com velocidade X = `$300` e
  Y = `$200`, e fica no ar (`:46579-46582`).

Ao soltar por botão:
1. Libera o controle por objeto, zera o estado de "agarrado" e põe `60` no contador de reagarrar.
2. **Cipó normal em deslize** (`$30` do pai = 1: o cipó está sendo puxado diagonal): impulso é
   a velocidade do último quadro da alça, `(dx_alça * 128)` em X e `(dy_alça * 128)` em Y,
   (deslocamento aritmético de 7 bits à esquerda); direcional esquerda força X = -512; direita
   força X = +512; e soma -896 em Y (`:46538-46559`).
3. **Cipó gigante, ou pêndulo**: velocidade = `seno/cosseno(ângulo do pivô) * 8`
   (X = cosseno * 8, Y = seno * 8, ambos em 8.8; `:46567-46578`).
4. Em todo caso: no ar, estado de pulo = 1, raio vertical 14, raio horizontal 7, animação `2`
   (rolando) e bit de rolamento ligado (`:46556-46563`).

## Despawn e respawn

Despawn quando a coordenada X alinhada a `$80` fica a mais de `$280` pixels da referência de
câmera (`Camera_X_pos_coarse_back`); apaga os filhos e libera o bit de respawn do objeto (`:46368`,
`:46851`).

## Aritmética e precisão

- Posições dos objetos: 16.16 (palavra de pixel + palavra de subpixel); o deslize soma 32 bits.
- Ângulos: 16 bits com sinal; o pivô usa os 8 bits baixos como ângulo de 0 a 255.
- Seno e cosseno: 16 bits com sinal em 8.8; deslocamentos à direita são aritméticos.
- A multiplicação por `$2C` do gigante é de 16 bits com sinal, com resultado de 32 bits, e o ângulo
  guarda a palavra baixa (`:46887-46890`).

## Casos de borda

- Cipó normal com subtype de 7 bits = 0: X-alvo igual ao X inicial; o deslize termina no primeiro
  quadro depois de agarrado.
- Dois jogadores agarrados: dois estados independentes (`$32` e `$33` do objeto-alça).
- Jogador no ar acima da alça não agarra (a janela Y começa na alça, não acima).

## Bugs do original

Nenhum encontrado nas rotinas de cipó. A rotina comum de agarrar contém também uma sequência
de botões escondida, que fica fora de escopo e não é documentada aqui (decisão registrada em
2026-11-19).

## Situação de jogo que exercita a rotina

AIZ1, primeira seção com cipós: pular em direção ao cipó e deixá-lo carregar o jogador; soltar com
A em pontos diferentes do balanço, com e sem direcional.

## Vetores de teste sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| Deslize | X inicial 1000, subtype 5 (`bit7=0`) | X-alvo = 1000 + 5*16 = 1080; o deslize leva 10 quadros (8 px por quadro); Y avança 20 px | 80/8 = 10; 10*2 = 20 |
| Agarrar | alça (500, 300), jogador (490, 310) | dentro (dx=6, dy=10): agarra; jogador vai a (500, 320) | passo 2-4 de "Agarrar" |
| Fora (acima) | alça (500, 300), jogador (500, 290) | dy = -10: não agarra | dy sem sinal fora do intervalo |
| Soltar normal | último deslocamento da alça (8, 2) px, sem direcional | X = 8*128 = 1024, Y = 2*128 - 896 = -640 | passo 2 de "Soltar" |
| Soltar com direita | idem, direita apertada | X = 512, Y = -640 | passo 2 |
| Pose | ângulo 0 | índice (0+8)>>4 = 0 na tabela de pose pendurado | "Posição e pose" |

## Pendências e perguntas em aberto

1. Os valores dos quadros `$1C..$21` e a tabela de 16 poses `$90..$92` são formato de dados do
   jogo; o implementador deve ler o mapeamento do cipó (`Map_AIZMHZRideVine`) da ROM do usuário.
2. Qual quadro exato de pose pendurada vale para cada octante do ângulo está na tabela de 16
   entradas (`:46660-46670@73de97c`); descrevo o formato (índice = `(ângulo + 8) >> 4`, 16 entradas
   de 1 byte com apenas `$90`, `$91`, `$92`) e deixo a leitura para o carregador de ROM.
3. Número exato de elos do gigante com subtype baixo 0 ou 1: o código cria sempre pelo menos o pivô
   e a alça, e sobrescreve o último elo como alça; casos 0 e 1 não aparecem na AIZ1, pelo que
   consegui inferir do código, mas não pude verificar nos dados de objetos (que estão em arquivos
   binários fora do clone). [dedução]
4. Para Sonic 3 sozinho (`s3.asm`), a sequência existe com os mesmos números (`s3.asm:38753@73de97c`
   usa o relógio global); não conferi linha a linha.
