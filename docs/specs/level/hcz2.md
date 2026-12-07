# Hydrocity, Ato 2

O jogador chega ao Ato 2 sem tela de carga. O redemoinho do minichefe o arrasta para baixo enquanto o terreno da HCZ1 já foi trocado pelo da HCZ2. No início do ato, uma parede do cenário avança atrás dele com a tela tremendo. A água sobe ou desce conforme a câmera e, para Knuckles, a rota alta tem outra superfície. No fim, o chefe da zona trava uma arena própria. Depois da cápsula, gêiseres levam os jogadores para Marble Garden. `sonic3k.asm:105759-105837@73de97c`, `sonic3k.asm:140063-140143@73de97c`, `sonic3k.asm:106175-106219@73de97c`, `sonic3k.asm:8753-8771@73de97c`, `sonic3k.asm:140843-140859@73de97c`, `sonic3k.asm:141610-141714@73de97c`.

| Campo | Referência |
|---|---|
| Versão e status | Sonic 3 & Knuckles, zona/ato interno `$0101`. Especificada pelo Analista de Disassembly em 2026-12-06. `sonic3k.asm:105796@73de97c` |
| Entrada por quadro | Com a água ativa, o tratamento da superfície chama `DynamicWaterHeight_HCZ2`, com entrada em `$006E9C`. O redimensionamento é `HCZ2_Resize`, em `$01C8F6`. Os eventos de tela e fundo são `HCZ2_ScreenEvent` e `HCZ2_BackgroundEvent`. A parede móvel fica em `HCZ2_WallMove`, em `$050FF0`. `sonic3k.asm:8617-8645@73de97c`, `sonic3k.asm:8753@73de97c`, `sonic3k.asm:38852@73de97c`, `sonic3k.asm:39346@73de97c`, `sonic3k.asm:102305-102307@73de97c`, `sonic3k.asm:106175@73de97c` |
| Contratos de leitura | [Carga de terreno](load-block.md), [layout e câmera](layout.md), [câmera](camera.md), [colisão por caminho](collision-index-lookup.md), [objetos e anéis](objects.md), [paletas](palettes-plc.md), [tiles animados](animated-tiles.md), [imersão do personagem](../player/water-drowning.md), [Hydrocity, Ato 1](hcz1.md) e [minichefe da HCZ1](../objects/hcz1-miniboss.md). |

## Endereços na ROM combinada

Cada offset conta bytes desde o início da imagem de 4 MiB. Aos recortes de `Split/s3.txt` soma-se `$200000`. A entrada de carga tem 24 bytes, como na HCZ1. O byte alto dos campos de tiles identifica a lista de arte e o dos campos de blocos identifica a paleta. A HCZ2 reutiliza os bancos primários da HCZ1 e troca só os secundários. `sonic3k.asm:203823-203826@73de97c`, `sonic3k.macros.asm:177-184@73de97c`, `sonic3k.asm:199537-199538@73de97c`, [carga de terreno](load-block.md).

| Recurso | Offset do campo → destino, em bytes | Como ler | Evidência |
|---|---|---|---|
| Entrada HCZ2 em `LevelLoadBlock` | `$091F54` | Quarta entrada da tabela, que começa em `$091F0C`. | `sonic3k.asm:199538@73de97c`, `sonic3k.macros.asm:177-184@73de97c` |
| Tiles primários | `$091F54` → `$3B9668` | Os mesmos da HCZ1. Kosinski modular, lista de arte `$10`. | `Split/s3.txt:346@73de97c`, `sonic3k.asm:199538@73de97c` |
| Tiles secundários | `$091F58` → `$3BFA6C` | Kosinski modular, lista de arte `$11`. | `Split/s3.txt:348@73de97c` |
| Blocos primários | `$091F5C` → `$3B91F8` | Os mesmos da HCZ1. Kosinski, paleta `$0D`. | `Split/s3.txt:374@73de97c` |
| Blocos secundários | `$091F60` → `$3BF17C` | Kosinski. | `Split/s3.txt:376@73de97c` |
| Chunks primários | `$091F64` → `$3BA2AA` | Os mesmos da HCZ1. Kosinski. | `Split/s3.txt:398@73de97c` |
| Chunks secundários | `$091F68` → `$3C18EE` | Kosinski. | `Split/s3.txt:400@73de97c` |
| Layout dos dois planos | `$09D5CC` → `$2834FA` | O cabeçalho dá 144 colunas e 24 linhas de chunks no primeiro plano, 20 colunas e 8 linhas no fundo. | `Split/s3.txt:423@73de97c`, `sonic3k.asm:200547-200550@73de97c`, [layout](layout.md) |
| Índices de colisão | `$09810C` → `$276B61` | O recorte começa em `$276B60` e tem dois caminhos de `$600` bytes. O segundo começa em `$277161`. Avançar dois bytes por índice de bloco. | `Split/s3.txt:483@73de97c`, `sonic3k.asm:200449-200458@73de97c`, `sonic3k.asm:9575-9593@73de97c` |
| Objetos | `$1E3DA4` → `$1E6990` | 510 registros de seis bytes até o terminador. | `Split/sk.txt:659@73de97c`, `sonic3k.asm:202505-202508@73de97c`, [objetos](objects.md) |
| Anéis | `$1E3E64` → `$1E7C70` | Lista própria de pares X/Y. | `Split/sk.txt:700@73de97c`, `sonic3k.asm:202554-202557@73de97c` |
| Paleta normal do terreno | `$0A8794` → `$0A8DFC` | ID `$0D`. São 48 cores, a partir da cor 16. | `Levels/Misc/Palette pointers.asm:22@73de97c`, `Split/sk.txt:170@73de97c` |
| Paleta de água | `$0A88BC` → `$0A8EDC` | ID `$32`. São 64 cores. Knuckles recebe depois o ajuste de três cores do personagem, lido da entrada de Hydrocity em `$007A50`. | `Levels/Misc/Palette pointers.asm:59@73de97c`, `Split/sk.txt:172@73de97c`, `Split/sk.txt:39@73de97c`, `sonic3k.asm:9853-9874@73de97c`, `sonic3k.asm:9889-9918@73de97c` |
| Música da fase | `$2CC0C6` | ID `$04`, cabeçalho SMPS de `Snd_HCZ2`, logo depois de `Snd_HCZ1` no mesmo banco. | `sonic3k.asm:7508-7510@73de97c`, `sonic3k.constants.asm:1466@73de97c`, `Lockon S3/LockOn Pointers.asm:317-318@73de97c`, `Sound/Z80 Sound Driver.asm:4586@73de97c`, [formato do banco](../audio/smps-aiz1.md) |
| Limites da câmera | `$01BCDE` | X de 0 a 24.576 px e Y de 0 a 4.096 px. | `sonic3k.asm:38135@73de97c` |
| Altura inicial da água | `$006D32` | 1.792 px. | `Split/sk.txt:9@73de97c` |

**Conferência local em 2026-12-06.** Na imagem de 4.194.304 bytes, li os seis campos da entrada de carga e segui os ponteiros de layout, colisão, objetos, anéis e paletas. Para a música, somei ao início de `Snd_HCZ1` o comprimento dela e conferi no destino seis canais FM, três PSG, divisor 1 e andamento `$25`, como no cabeçalho de `Sound/Music/HCZ2.asm:1-5@73de97c`. Posições, limites e alturas foram lidos como palavras de 16 bits big-endian. As conversões de base foram feitas com `printf`. [mapa da ROM](../rom/combined-map.md).

## Chegada pelo Ato 1 e entrada direta

1. **Troca durante os resultados.** O fundo da HCZ1 consome `Events_fg_5` e enfileira chunks, blocos e tiles secundários da HCZ2, mais as listas de arte `$10` e `$11`. Os chunks vão para o deslocamento `$A00` da RAM, os blocos para o deslocamento `$558` da tabela de blocos e os tiles a partir do tile `$11B`. Como na HCZ1, o byte `Events_bg+$16` suspende a animação de tiles. `sonic3k.asm:105759-105779@73de97c`.
2. **Ato interno.** Com a fila de descompressão vazia, o ato passa a `$0101`. Os gerenciadores de redimensionamento, objetos e anéis recomeçam, `Boss_flag` e a memória de objetos são limpos e os interruptores apagados. O jogo põe o objeto de respingos de Hydrocity, subtipo 1, na terceira vaga dinâmica fixa. Recarrega layout, colisão e água, fixa o nível, a média e o alvo da água em 1.696 px e aplica a paleta da HCZ2 de imediato. `sonic3k.asm:105793-105814@73de97c`, `sonic3k.asm:75288@73de97c`.
3. **Deslocamento.** Jogadores, objetos, câmera, cópia da câmera e limites X recuam 13.824 px. Y não muda. O fundo volta ao estado 0 do Ato 2, que cria a parede móvel no quadro seguinte. `sonic3k.asm:105816-105826@73de97c`, `sonic3k.asm:106086-106092@73de97c`.
4. **Descida.** Depois do cartão do Ato 2, o carregador do minichefe leva o jogador do fundo da arena até Y = 2.088 px. Então o controle volta e três objetos abrem os limites da câmera aos poucos até os valores da tabela do Ato 2. O passo de cada limite cresce a cada quadro: o acumulador soma 1/4 px em X máximo e Y mínimo e 1/2 px em Y máximo. `sonic3k.asm:140114-140143@73de97c`, `sonic3k.asm:180666-180700@73de97c`, `sonic3k.asm:178245-178316@73de97c`. Detalhes em [minichefe da HCZ1](../objects/hcz1-miniboss.md).

| Entrada direta (seleção de fase ou reinício) | Valor | Evidência |
|---|---|---|
| Sonic | O par em `$1E3C24` põe Sonic em (368, 2.092) px. | `Split/sk.txt:740@73de97c`, `sonic3k.asm:38191-38211@73de97c` |
| Tails | Solo, aparece em (368, 2.096) px. Como parceiro de Sonic, em (336, 2.096) px. | `sonic3k.asm:8389-8399@73de97c`, `sonic3k.asm:8415-8422@73de97c` |
| Knuckles | O par em `$1E3CE4` também contém (368, 2.092) px. | `Split/sk.txt:789@73de97c` |
| Câmera inicial | (208, 1.996) px, com recuo de 160 px em X e 96 px em Y. | `sonic3k.asm:38113-38134@73de97c`, `sonic3k.asm:38280-38307@73de97c` |
| Fundo na carga | Com câmera X abaixo de 3.072 px e Y a partir de 1.280 px, a fase começa no modo da parede (estado 4) e cria a parede. Senão, começa no modo normal (estado `$10`). | `sonic3k.asm:106041-106066@73de97c` |

## Água

O jogo sempre ativa a água em Hydrocity, com troca de paleta na linha da superfície e passo de 1 px por quadro. `sonic3k.asm:9787-9852@73de97c`, `sonic3k.asm:1253-1266@73de97c`.

- **Rota de Sonic e Tails.** Com câmera X até 15.872 px inclusive, o alvo é 1.792 px. Acima disso, 2.016 px. Só o alvo muda, e a média caminha até ele a 1 px por quadro. `sonic3k.asm:8753-8771@73de97c`, `sonic3k.asm:8830-8845@73de97c`, `sonic3k.asm:8617-8637@73de97c`.
- **Rota de Knuckles** (`Player_mode` 3). Até X 16.640 px inclusive, o alvo é 1.792 px. Acima, a altura de 864 px é aplicada de imediato à média e ao alvo, porque a entrada tem o bit 15 ligado. `sonic3k.asm:8758-8771@73de97c`, `sonic3k.asm:8830-8845@73de97c`.
- **Pausa durante a descida.** Enquanto `_unkFAA2` estiver marcado, a rotina não faz nada. O minichefe marca esse byte ao fim da espera da derrota, e o carregador o limpa quando o jogador 1 fica submerso. Até lá, a água fica nos 1.696 px da troca. Depois, desce 1 px por quadro até 1.792 px. `sonic3k.asm:8754-8756@73de97c`, `sonic3k.asm:139583-139584@73de97c`, `sonic3k.asm:140063-140068@73de97c`.
- **Túneis.** A lista em `$007130` tem duas regiões de 14 bytes, no formato da HCZ1. Ficam entre X 14.720 e 16.128 px e empurram para a direita. `sonic3k.asm:8880-8961@73de97c`, `sonic3k.asm:8981@73de97c`, [Hydrocity, Ato 1](hcz1.md).
- **Ciclo de cores.** A HCZ2 não tem animação de paleta própria. `sonic3k.asm:3347@73de97c`.

## Parede móvel e tremor

No começo do ato, uma parede pintada no plano de fundo persegue o jogador para a direita. O deslocamento da parede é uma palavra longa em 16.16, em `Events_bg+$00`, que começa em zero e diminui. `sonic3k.asm:106094-106116@73de97c`, `sonic3k.asm:106175-106219@73de97c`.

1. Com o jogador 1 morto (rotina 6 ou mais), a parede para, mas o fundo continua alinhado. `sonic3k.asm:106176-106177@73de97c`.
2. Parada em zero, a parede espera o X do jogador 1 chegar a 1.664 px. Nesse quadro liga o tremor contínuo e começa a andar. `sonic3k.asm:106196-106199@73de97c`.
3. Cada quadro tira do deslocamento 0,875 px, ou 1,25 px se o jogador 1 já passou de X 2.696 px. Quando o contador de quadros da fase menos 1 é múltiplo de 16, toca `sfx_Rumble2`. `sonic3k.asm:106178-106181@73de97c`, `sonic3k.asm:106201-106208@73de97c`.
4. Quando a palavra alta de 16 bits com sinal (`>> 16`, piso em complemento de 2) do deslocamento chega a −1.536 px (ou menos), a parede para; a checagem de parada em zero também lê essa palavra alta. Se o tremor ainda for contínuo, ele vira um tremor temporizado de 14 quadros e toca `sfx_Crash`, uma única vez. `sonic3k.asm:106184-106193@73de97c`.
5. Em todo quadro, o fundo fica 1.280 px acima da câmera em Y. Em X, fica 512 px à esquerda da câmera mais a palavra alta de 16 bits com sinal (`>> 16`) do deslocamento. `sonic3k.asm:106210-106218@73de97c`.
6. O objeto sólido da parede só existe no estado 4 do fundo. Ele é invisível, fica em X = 1.470 − palavra alta de 16 bits com sinal (`>> 16`) do deslocamento e Y = 1.792, com semilargura de 75 px e semialtura de 256 px para pisar e para bater por baixo. Sólido por todos os lados. `sonic3k.asm:106272-106289@73de97c`.
7. Nesse estado, a colisão com o plano de fundo só vale com o jogador 1 em X de 1.008 a 3.087 px e Y de 1.536 a 2.111 px. `sonic3k.asm:106101-106113@73de97c`.
8. Quando a câmera chega a X 3.072 px, o redimensionamento marca `Events_fg_5` uma vez. O fundo então limpa o sinal, desliga o tremor contínuo e a colisão de fundo e redesenha o plano de baixo para cima, a partir da linha 1.024. Depois segue no modo normal. `sonic3k.asm:39346-39366@73de97c`, `sonic3k.asm:106119-106155@73de97c`.

O evento de tela soma o deslocamento do tremor ao Y da cópia da câmera antes de desenhar o primeiro plano. A amplitude e o tempo do tremor ficam no módulo comum de tremor. `sonic3k.asm:106035-106038@73de97c`, `sonic3k.asm:104229@73de97c`, [câmera](camera.md).

## Fundo, paralaxe e tiles animados

1. **Y do fundo.** (Y da câmera − tremor), deslocado 2 bits com sinal, mais o tremor. `sonic3k.asm:106226-106231@73de97c`.
2. **Faixas horizontais.** A primeira faixa rola com metade do X da câmera, em 16.16. Cada faixa seguinte rola X/16 mais devagar. O índice em `$23C800` dá, para cada faixa, uma contagem e os deslocamentos na tabela de rolagem, e termina com um byte negativo. A tabela de alturas em `$23C7D2` termina com `$7FFF`. `sonic3k.asm:106232-106254@73de97c`, `Lockon S3/LockOn Pointers.asm:159-160@73de97c`.
3. **Diferenças guardadas.** Três diferenças entre entradas da tabela de rolagem vão para `Events_bg+$10`, `+$12` e `+$14`. `sonic3k.asm:106257-106266@73de97c`.
4. **Pseudoparalaxe.** `AnimateTiles_HCZ2` usa `Events_bg+$12` e `+$14` para escolher a fase da arte enviada por DMA aos tiles `$2D2`, `$2D6`, `$2DE` e `$2EE`. As artes de origem começam em `$2A87A0`, `$2A8BA0`, `$2A93A0` e `$2AA3A0`. `sonic3k.asm:54198-54380@73de97c`, `Split/s3.txt:82-85@73de97c`.
5. **Animação por tempo.** A lista de animação da HCZ2 tem dois scripts. Um tem 4 quadros de 21 tiles a partir do tile `$25E`, com arte em `$2A7D20`. O outro tem 16 quadros de 6 tiles a partir do tile `$115`, com arte em `$2A7660` e durações por quadro. `sonic3k.asm:55712-55732@73de97c`, `Split/s3.txt:80-81@73de97c`, [tiles animados](animated-tiles.md).

## Objetos do percurso

A lista do Ato 2 tem 510 registros. Por tipo: 21 monitores, 44 trocas de caminho, 12 molas, 38 espinhos, 33 paredes quebráveis, 2 blocos invisíveis, 61 sprites estáticos, 5 starposts, 2 barras quebráveis, 36 ventiladores pequenos e 1 grande. Há ainda 7 lançadores de mão, 19 portas, 9 blocos de Hydrocity, 1 gerador de bolhas, 50 blocos-serpente, 27 colunas giratórias, 16 laços torcidos e 48 blocos invisíveis que ferem (8 horizontais e 40 verticais). Completam a lista 7 pontes, 4 respingos, 8 gotas, 1 cena de Knuckles e 2 anéis gigantes. Os inimigos são Jawz (19), Turbo Spiker (16), Mega Chopper (8) e Poindexter (11). Há dois registros do chefe da zona, tipo `$9A`: um em (16.584, 1.760) px na rota de Sonic e Tails e outro em (17.928, 616) px na de Knuckles. [dedução] Contagem feita na imagem local, cruzando o tipo de cada registro com o catálogo do conjunto 1. `Split/sk.txt:659@73de97c`, `Levels/Misc/Object pointers - SK Set 1.asm:154-155@73de97c`, `sonic3k.asm:200430@73de97c`, [objetos](objects.md).

## Música

| Momento | Pedido | Fonte |
|---|---|---|
| Cartão do Ato 2 depois dos resultados da HCZ1 | Música da fase pelo ato aparente, `mus_HCZ2` (`$04`). Com invencibilidade, `mus_Invincibility`. | `sonic3k.asm:62262-62276@73de97c`, `sonic3k.asm:180426-180444@73de97c`, `sonic3k.constants.asm:1466@73de97c`, `sonic3k.constants.asm:1506@73de97c` |
| Ativação do chefe da zona | `cmd_FadeOut` e, 121 atualizações depois, `mus_EndBoss` (`$19`), gravado como música corrente | `sonic3k.asm:140851-140852@73de97c`, `sonic3k.asm:180570-180578@73de97c`, `sonic3k.asm:180642-180648@73de97c`, `sonic3k.constants.asm:1487@73de97c` |
| Derrota do chefe | Retorno gradual à música da fase | `sonic3k.asm:142105-142108@73de97c`, `sonic3k.asm:179742-179755@73de97c`, `sonic3k.asm:180396-180445@73de97c` |
| Saída da cápsula | Música da fase de novo, antes dos gêiseres | `sonic3k.asm:141063@73de97c` |
| Parede e saída | `sfx_Rumble2` (`$6F`), `sfx_Crash` (`$5F`), `sfx_Geyser` (`$57`) | `sonic3k.asm:106191-106208@73de97c`, `sonic3k.asm:141628-141629@73de97c`, `sonic3k.asm:141661-141662@73de97c`, `sonic3k.constants.asm:1581@73de97c`, `sonic3k.constants.asm:1565@73de97c`, `sonic3k.constants.asm:1557@73de97c` |

## Chefe final e saída para Marble Garden

O padrão de ataque do chefe fica para uma especificação própria. Aqui ficam só a arena, a vida, a derrota e a passagem para a próxima zona. `sonic3k.asm:140843-142116@73de97c`.

| Parâmetro | Sonic e Tails | Knuckles | Fonte |
|---|---|---|---|
| Janela de ativação da câmera | X 16.128 a 16.640, Y 1.080 a 2.104 px | X 17.632 a 17.984, Y 0 a 952 px | `sonic3k.asm:140835-140841@73de97c`, `sonic3k.asm:140844-140850@73de97c` |
| Trava vertical | Teto e piso-alvo em 1.848 px | 696 px | `sonic3k.asm:140835-140841@73de97c`, `sonic3k.asm:180581-180602@73de97c` |
| Trava horizontal | X de 16.384 a 16.464 px | X de 17.728 a 17.808 px | `sonic3k.asm:140835-140841@73de97c`, `sonic3k.asm:180605-180626@73de97c` |
| Cápsula | (16.976, 2.016) px | (18.272, 864) px | `sonic3k.asm:141028-141045@73de97c` |

1. **Ativação.** A escolha da tabela depende do personagem do jogador 1. Na ativação, o chefe marca `Boss_flag`, pede o fade e guarda os limites atuais da câmera. Também pede a lista de arte `$6C`, com chefe, nave de Robotnik, explosões e cápsula. A cor 15 da primeira linha vira preta e a paleta do chefe vai para a segunda linha. `sonic3k.asm:140843-140859@73de97c`, `sonic3k.asm:180642-180658@73de97c`, `sonic3k.asm:200079-200083@73de97c`.
2. **Trava.** Até cada eixo travar, o teto e o limite esquerdo copiam a câmera. Ao alcançar o valor da tabela, o eixo trava. Com música, Y e X prontos, a luta começa. `sonic3k.asm:180570-180637@73de97c`.
3. **Vida e acerto.** São **oito acertos**. A reação dura 32 atualizações, com `sfx_BossHit` no primeiro quadro. Três cores da segunda linha, as de índice 10, 11 e 14, alternam com a fileira de clarão primeiro. Os endereços ficam em `$06BC30` e as duas fileiras de três cores em `$06BC36`. Ao fim, a caixa salva volta ao corpo. `sonic3k.asm:140894@73de97c`, `sonic3k.asm:142072-142102@73de97c`, `sonic3k.asm:142112-142116@73de97c`.
4. **Derrota.** Explosões e parada do cronômetro, como no minichefe. Depois de 64 atualizações, o chefe marca o próprio bit 4. Cai com a entrada 3 do índice de velocidades, sob gravidade, desenhado em quadros alternados por 120 atualizações. `sonic3k.asm:142105-142108@73de97c`, `sonic3k.asm:141002-141015@73de97c`.
5. **Cápsula.** O chefe marca `_unkFAA8` e limpa `Boss_flag`. O limite direito guardado vira o limite esquerdo da arena mais 384 px, e um objeto abre o limite direito aos poucos. A cápsula nasce na posição da rota. A cada quadro seguinte, o limite esquerdo copia a câmera. `sonic3k.asm:141018-141052@73de97c`, `sonic3k.asm:178245-178262@73de97c`.
6. **Depois dos resultados da cápsula.** Quando `_unkFAA8` zera, o jogo limpa os controles lógicos e trava os dois controles. Grava `$80` em `object_control` do jogador 1 e logo restaura os dois jogadores, o que zera `object_control`, limpa o estado no ar e põe a animação 5. Volta a música da fase, cria a sequência de saída, zera o teto da câmera e apaga o chefe. `sonic3k.asm:141053-141070@73de97c`, `sonic3k.asm:180447-180458@73de97c`.
7. **Gêiseres.** A sequência enfileira a arte do gêiser vertical a partir do tile `$36B`. Liga o tremor contínuo e toca `sfx_Rumble2` quando os três bits baixos do contador de interrupções são zero, por 96 atualizações. Então cria o gêiser do jogador 2, que espera 5 atualizações, e vira o gêiser do jogador 1. Esse acelera o ciclo de cores da HCZ1, religa o tremor e toca `sfx_Geyser`. Cada gêiser nasce no X do seu jogador, 304 px abaixo do topo da câmera. `sonic3k.asm:141610-141677@73de97c`, `sonic3k.constants.asm:1217@73de97c`, `Lockon S3/LockOn Pointers.asm:559@73de97c`.
8. **Subida.** O gêiser sobe 6 px por quadro. Quando o Y do jogador passa a ser maior que o Y do gêiser menos 96, o jogador recebe `object_control` `$81` e a animação `$1A`. A partir daí, gêiser e jogador sobem 6 px por quadro. O gêiser do jogador 1 também roda o ciclo de cores da HCZ1 a cada quadro. Depois de 96 atualizações, pede a fase `$0200`, Marble Garden, Ato 1. `sonic3k.asm:141680-141714@73de97c`, `sonic3k.asm:3319-3345@73de97c`, `sonic3k.asm:180728@73de97c`.

| Recurso do chefe | Início na imagem combinada | Fonte |
|---|---|---|
| Rotina `Obj_HCZEndBoss` | `$06AEB6` | `sonic3k.asm:140843@73de97c` |
| Paleta do chefe, 16 cores | `$06BF0A` | `Split/sk.txt:118@73de97c`, `sonic3k.asm:142444-142445@73de97c` |
| Arte Nemesis do chefe, a partir do tile `$320` | `$36929E` | `Lockon S3/LockOn Pointers.asm:494-495@73de97c`, `sonic3k.constants.asm:1213@73de97c` |
| Mapeamento do chefe | `$3634D4` | `Lockon S3/LockOn Pointers.asm:467-474@73de97c` |

[dedução] A paleta segue o último roteiro de animação antes dela, alinhado em palavra. O código seguinte começa logo depois dos 32 bytes, e conferi seu primeiro código de operação na imagem local. A arte e o mapeamento saem da soma dos tamanhos em `Lockon S3/LockOn Pointers.asm` a partir das âncoras do minichefe. Na imagem local, conferi o cabeçalho Nemesis e o primeiro deslocamento do mapeamento.

## Peculiaridades do original

| Comportamento | Onde | Efeito visível | Reproduzir? |
|---|---|---|---|
| A janela de colisão com o fundo usa só a posição do jogador 1. Tails segue a decisão tomada para Sonic. | `sonic3k.asm:106102-106113@73de97c` | [dedução] Tails fora da janela ainda colide com o fundo se Sonic estiver dentro, e vice-versa | pendente: decisão da Gerente de Engenharia |
| Entrando direto com câmera X a partir de 3.072 px, o redimensionamento marca `Events_fg_5` logo no início. No modo normal, ninguém consome esse sinal. | `sonic3k.asm:39356-39361@73de97c`, `sonic3k.asm:106041-106066@73de97c`, `sonic3k.asm:106158-106170@73de97c` | [dedução] Nenhum na HCZ2 | pendente: decisão da Gerente de Engenharia |
| Depois dos resultados da cápsula, o jogador 1 recebe `object_control` `$80` e é restaurado na mesma atualização. | `sonic3k.asm:141059-141062@73de97c` | Só a trava dos controles persiste | pendente: decisão da Gerente de Engenharia |

## Casos sintéticos para verificação

| Preparação | Resultado esperado | Regra de origem |
|---|---|---|
| Sonic, `_unkFAA2` zerado, média 1.696 e câmera X 4.000. | O alvo vira 1.792 e a média chega lá em 96 quadros. | `sonic3k.asm:8753-8771@73de97c`, `sonic3k.asm:8617-8637@73de97c` |
| Sonic, câmera X 15.872 e depois 15.873. | O alvo passa de 1.792 para 2.016 e a média sobe 1 px por quadro em direção a ele. | `sonic3k.asm:8830-8845@73de97c` |
| Knuckles, câmera X 16.641. | Média e alvo valem 864 no mesmo quadro. | `sonic3k.asm:8758-8771@73de97c`, `sonic3k.asm:8830-8845@73de97c` |
| Parede parada, jogador 1 em X 1.663 e depois 1.664. | Nada no primeiro quadro. No segundo, tremor contínuo e deslocamento −0,875 px, isto é, `$FFFF2000` em 16.16. | `sonic3k.asm:106178-106202@73de97c` |
| Deslocamento −100 px (`$FF9C0000`), jogador 1 em X 2.700. | Próximo deslocamento −101,25 px (`$FF9AC000`, palavra alta de 16 bits com sinal `$FF9A` = −102 por `>> 16`). A parede fica em X = 1.470 − (−102) = 1.572 no quadro seguinte. | `sonic3k.asm:106179-106202@73de97c`, `sonic3k.asm:106279-106282@73de97c` |
| Câmera (3.000, 2.000) sem tremor, deslocamento −40 px. | Fundo em X = 2.448 e Y = 720. | `sonic3k.asm:106210-106218@73de97c` |
| Modo normal, câmera Y 2.000, tremor +3. | Y do fundo = (1.997 >> 2) + 3 = 502. | `sonic3k.asm:106226-106231@73de97c` |
| Gêiser em Y 1.000, jogador parado em Y 900. | Após 1 quadro o gêiser está em 994. A captura ocorre no 1º quadro em que 900 > Y do gêiser − 96, isto é, Y do gêiser ≤ 995. | `sonic3k.asm:141680-141690@73de97c` |

Para o replay, partir da derrota do minichefe da HCZ1 com Sonic e Tails. Registrar ato interno e aparente, as três alturas da água, `_unkFAA2`, os limites da câmera durante a abertura gradual, o deslocamento da parede, o indicador de tremor e a câmera do fundo. Seguir até a parede parar. Em outra passagem, ir do chefe final até o pedido de Marble Garden e registrar o Y dos gêiseres e dos jogadores. Repetir a água com Knuckles. Os resultados acima são previsões da especificação para comparação quadro a quadro.

## Perguntas em aberto

1. O layout não foi decodificado nesta leitura. A geometria da arena do Ato 2 sob o redemoinho, que permite ao carregador atravessar o piso, precisa ser confirmada no replay.
2. As durações por quadro do segundo script de tiles animados e a tabela de alturas das faixas devem ser lidas da ROM do usuário pelo carregador. Esta especificação só localiza os dados.
3. O padrão de ataque do chefe da zona (`sonic3k.asm:140873-142070@73de97c`) não foi especificado. Pede uma especificação própria em `docs/specs/objects/`.
4. A cena de Knuckles e a parede quebrável da rota dele (`sonic3k.asm:45589@73de97c`) ficaram fora deste recorte.

## Fontes

Lidos em 2026-12-06, no clone da skdisasm no commit `73de97c`: `sonic3k.asm:3319-3349@73de97c`, `sonic3k.asm:7508-7510@73de97c`, `sonic3k.asm:8617-8645@73de97c`, `sonic3k.asm:8753-8981@73de97c`, `sonic3k.asm:9787-9918@73de97c`, `sonic3k.asm:38113-38307@73de97c`, `sonic3k.asm:39346-39366@73de97c`, `sonic3k.asm:54198-54380@73de97c`, `sonic3k.asm:55712-55732@73de97c`, `sonic3k.asm:62262-62760@73de97c`, `sonic3k.asm:105759-105837@73de97c`, `sonic3k.asm:106030-106290@73de97c`, `sonic3k.asm:140843-142116@73de97c`, `sonic3k.asm:142444-142445@73de97c`, `sonic3k.asm:178245-178329@73de97c`, `sonic3k.asm:180396-180728@73de97c`, `sonic3k.asm:199537-199538@73de97c`, `sonic3k.asm:200079-200083@73de97c`, `sonic3k.constants.asm:1213-1217@73de97c`, `sonic3k.constants.asm:1466-1581@73de97c`, `Lockon S3/LockOn Pointers.asm:159-160@73de97c`, `Lockon S3/LockOn Pointers.asm:317-318@73de97c`, `Lockon S3/LockOn Pointers.asm:467-559@73de97c`, `Levels/Misc/Palette pointers.asm:22@73de97c`, `Levels/Misc/Palette pointers.asm:59@73de97c`, `Levels/Misc/Object pointers - SK Set 1.asm:154-155@73de97c`, `Split/sk.txt:9-789@73de97c`, `Split/s3.txt:80-483@73de97c`, `Sound/Music/HCZ2.asm:1-5@73de97c`. No cartucho Sonic 3, as rotinas equivalentes estão em `s3.asm:6746@73de97c`, `s3.asm:32515@73de97c`, `s3.asm:46329@73de97c`, `s3.asm:71627@73de97c`, `s3.asm:71872@73de97c`, `s3.asm:72001@73de97c` e `s3.asm:86343@73de97c`. Endereços conferidos na imagem combinada local do usuário, sem copiar bytes para o repositório.
