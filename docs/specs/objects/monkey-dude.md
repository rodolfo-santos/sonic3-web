# Objetos: macaco da AIZ (`Obj_MonkeyDude`)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_MonkeyDude` (`sonic3k.asm:182783-182800@73de97c`), filhos (ombro, elos, mão) `:182881-183196`, movimento circular `MoveSprite_CircularSimple` (`:178510-178526`), tabelas de objeto e de animação (`:183354-183400`) |
| Dados | `General/Sprites/Monkey Dude/Map - Monkey Dude.asm` (`@73de97c`), arte `Monkey Dude.kosm` (`Split/s3.txt:235@73de97c`) |
| Status | especificada (animação do corpo parcial, ver Pendências) |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Pedido de origem | Plataforma Web #2 e Rodolfo |

## Resumo

O macaco é um inimigo que sobe e desce o tronco de uma palmeira em passos de 8 pixels. Do corpo sai um braço de cinco peças: o ombro, três elos e a mão. O braço balança. Quando Sonic ou Tails está perto, do lado para o qual o macaco olha, o braço se levanta, a mão solta um coco e o coco voa em arco.

## Partes

| Parte | Quantidade | Quadro de mapeamento | Observação |
|-------|-----------|----------------------|------------|
| Corpo | 1 | 0, 1 ou 2 | colisão de inimigo (`$0B`), prioridade `$280`, paleta linha 1, caixa de corte 32 x 32 |
| Ombro (subtipo 0) | 1 | 3 | peça de 8 x 8; fica a 14 pixels do centro do corpo, para o lado oposto ao que o corpo olha, 2 pixels acima (4 acima se o quadro do corpo não é o 0) |
| Elos (subtipos 2, 4 e 6) | 3 | 3 | peças de 8 x 8, cada uma a 8 pixels da anterior |
| Mão (subtipo 8) | 1 | 6 enquanto segura o coco, 4 depois de soltar | peça de 16 x 16 enquanto segura o coco |
| Coco | 1 por lançamento | 6 | peça de 16 x 16, paleta linha 0, colisão que fere (`$98`) |

Todas as peças do braço são criadas junto do corpo, em lista encadeada (cada uma guarda a anterior), com prioridade `$300`, largura e altura 4 e colisão 0 (`sonic3k.asm:183358-183364@73de97c`). A prioridade de desenho de cada uma copia a do corpo a cada quadro.

Se o corpo está espelhado (olhando para a direita), as peças nascem espelhadas, com o sinal dos deslocamentos invertido.

## Arte e mapeamento

- Arte comprimida em Kosinski Moduled, na metade S3 da imagem de 4 MiB: de `$36800C` a `$3681FE` (498 bytes comprimidos) (`Split/s3.txt:235@73de97c`, mais `$200000` da base do Sonic 3). Carregada na VRAM no tile `$0548` (byte `$A800`) por uma lista de arte do nível, junto do Bloominator e do Caterkiller Jr. (`sonic3k.constants.asm:1206`, `sonic3k.asm:64383-64387@73de97c`).
- Mapeamento: 7 quadros, peças de 6 bytes (formato em `docs/specs/objects/bubble-shield-art.md`).
  - Quadros 0, 1 e 2: o corpo, 4 peças cada. As quatro peças são uma de 8 x 8 (a mão fixa ao corpo), a cabeça (24 x 24), o tronco (16 x 16) e a cauda (16 x 8), que é a única com o bit de prioridade de tile alto e não tem espelho (`Map - Monkey Dude.asm:9-23@73de97c`). Entre os quadros só mudam alturas: no quadro 1 a cabeça e a peça de 8 x 8 sobem 2 e 1 pixel; no quadro 2 a cauda desce 8 pixels.
  - Quadro 3: um elo (8 x 8, um tile). Quadro 4: a mão vazia, **outro tile** de 8 x 8 (o seguinte ao do quadro 3) **com espelho vertical ligado**; não é o mesmo elo espelhado. Quadro 5: outro elo (8 x 8, terceiro tile) (`Map - Monkey Dude.asm:24-29@73de97c`). Correção feita a partir da prova de QA `docs/qa/proofs/2026-11-20-monkey-dude.md`; conferida na fonte. Quadro 6: o coco, 16 x 16, centrado.

## Comportamento do corpo

1. Criação: o subtipo dividido por 4 vira o número de passos de uma subida; metade disso vale para a primeira etapa. Espera inicial de 60 quadros (`sonic3k.asm:182797-182812@73de97c`).
2. Parado (rotina 2): anima os quadros 0 e 1 alternando a cada 8 quadros (`:183393`). Ao fim da espera, vai para a rotina 4.
3. Subindo e descendo (rotina 4): alterna os quadros 0 e 2, cada um por 8 quadros. Quando o quadro muda para 0 e o corpo está descendo, soma 8 a `y_pos`; quando muda para 2 e está subindo, subtrai 8. A etapa acaba quando o contador de passos zera (na descida, quando chega a 1). Aí inverte o sentido, volta ao estado parado por 60 quadros e recomeça com o número de passos completo (`:182818-182860`).
4. O corpo é derrotável como um inimigo comum (colisão de inimigo `$0B`).

## Comportamento do braço

O braço é uma corrente de ângulos. O ombro tem um ângulo (byte de 0 a 255, uma volta inteira) e uma pequena máquina de estados. Cada elo copia o ângulo da peça anterior com um atraso, e a posição de cada peça é a da peça anterior mais um vetor de 8 pixels naquele ângulo (X = seno x 8, Y = cosseno x 8, com o seno e o cosseno de `GetSineCosine`, 8.8, de -256 a +256; 0 aponta para baixo) (`sonic3k.asm:178510-178526@73de97c`, `:183240-183251`).

- Atraso dos elos: o ombro é a referência; os três elos e a mão ficam atrás por 4, 8, 12 e 16 quadros (subtipo x 2). Enquanto o braço sobe (sinalizador do ombro), os atrasos caem à metade; ao baixar, voltam ao dobro (`:183253-183289`).
- Estado do ombro (ângulos em unidades de 1/256 de volta; se o corpo olha para o lado oposto, os sinais se invertem):

| Estado | O que faz | Sai quando |
|--------|-----------|-----------|
| 0 | Gira o ombro a 4 unidades por quadro até chegar a `$80` (braço para cima) | ângulo passa de `$80`; sorteia direção do balanço (+1 ou -1) e espera de 0 a 60 quadros (múltiplos de 4) |
| 2, balanço | Muda o ângulo de 1 em 1 (direção sorteada) e inverte o sentido nos limites `$20` e `$80` (mais ou menos conforme o lado). A cada quadro verifica o jogador | jogador a menos de 128 pixels na horizontal **e do lado para o qual o macaco olha** (o mais próximo entre Sonic e Tails) vai para o estado 4 |
| 4, levantar | Soma 4 por quadro ao ângulo até chegar a `$C0` | vai para o estado 6 e liga o sinalizador "braço armado" |
| 6, armar | Soma 8 por quadro até chegar a `$60` | vai para o estado 8 |
| 8, lançar | Soma 2 por quadro até chegar a `$80` | vai para o estado 10, que reinicia o balanço |

  Os valores de cada estado são os limites do original; o lado oposto usa os mesmos números com o sinal trocado (`sonic3k.asm:183040-183107@73de97c`).
- Mão: ao receber o sinalizador "braço armado" e quando o ombro passa de um ângulo de `$7C` (ou antes de `$84` no lado oposto), solta o coco uma única vez, toca `sfx_MissileThrow` e troca para o quadro 4 (`:183170-183226`). Há só um coco por armada.

## Coco (projétil)

- Nasce na posição da mão, com velocidade X de -2 pixels por quadro (`-$200`, 8.8) e Y de -4 pixels por quadro (`-$400`), isto é, para a esquerda e para cima. Se o macaco olha para a direita, o X é invertido (`sonic3k.asm:183209-183226@73de97c`, `:183391-183392`).
- Gravidade fixa de `$20` por quadro (0,125 pixel por quadro ao quadrado), aplicada por `MoveSprite_LightGravity` (`:178443-178456`). Integração: posição recebe a velocidade antes do incremento da gravidade.
- Colisão que fere o jogador (`$98`), reflete em escudos que refletem (`shield_reaction` bit 3, `:182352`). Some ao sair da tela (`Sprite_CheckDeleteTouchXY`). Não há quique no chão.
- Visual: quadro 6 do macaco, 16 x 16, prioridade `$280`, paleta linha 0.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Tile base da VRAM | `$0548` | 1352 (byte 43264) | tile | `sonic3k.constants.asm:1206@73de97c` |
| Prioridade do corpo | `$280` | 640 | índice | `sonic3k.asm:183357@73de97c` |
| Prioridade das peças do braço | `$300` | 768 | índice | `sonic3k.asm:183363@73de97c` |
| Colisão do corpo | `$0B` | 11 | código de colisão | `sonic3k.asm:183359@73de97c` |
| Colisão do coco | `$98` | 152 | código de colisão | `sonic3k.asm:183371@73de97c` |
| Espera inicial e entre etapas | `60` | 60 | quadros | `sonic3k.asm:182809@73de97c`, `:183003` |
| Passo vertical do corpo | `8` | 8 | pixels | `sonic3k.asm:182828@73de97c` |
| Comprimento de cada elo | `8` | 8 | pixels | `sonic3k.asm:178517`, `:183246@73de97c` |
| Alcance horizontal de ativação | `$80` | 128 | pixels | `sonic3k.asm:183160@73de97c` |
| Velocidade inicial do coco | `-$200`, `-$400` | -512, -1024 | 8.8 | `sonic3k.asm:183391-183392@73de97c` |
| Gravidade do coco | `$20` | 32 | 8.8 por quadro | `sonic3k.asm:178444@73de97c` |

Conversões: `printf '%d\n' 0x0548 0x280 0x300 0x80 0x200 0x400 0x20`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Cálculo do elo | ombro em (100, 200), ângulo 0 | próxima peça em (100, 208) |
| Ângulo | ombro em (100, 200), ângulo `$40` | próxima peça em (108, 200) |
| Arco do coco | solto em (100, 200), olhando para a esquerda | velocidade inicial (-2, -4) pixels por quadro; a velocidade Y soma 0,125 por quadro e zera após 32 quadros (topo do arco) |
| Alcance | jogador a 127 pixels, do lado em que o macaco olha | ativa o braço |
| Do outro lado | jogador a 50 pixels atrás do macaco | não ativa |

## Situação de jogo que exercita a rotina

AIZ1, trecho da selva com palmeiras: aproximar-se de um macaco no tronco e observar o braço subir e o coco ser lançado; passar do lado oposto e ver que ele não reage.

## Pendências

1. Script de animação do corpo: os pares (quadro, atraso) do original começam no segundo par; confirmar na ROM se o quadro inicial 0 do estado parado é ignorado.
2. Tabelas de mapeamento, de animação e a lista de arte: ler da ROM do usuário (endereço do mapeamento não está em `Split/`).
3. Os limites exatos de ângulo do balanço (estado 2) e a conta do sinal no lado oposto exigem um replay para fechar; o comportamento acima segue a leitura da fonte.
