# Angel Island, Ato 2

O incêndio muda a fase em dois momentos. Quando Fire Breath vai embora pela primeira vez, as chamas cobrem a troca do terreno. O jogador atravessa a floresta queimada e enfrenta o minichefe ainda no Ato 1 do placar. Só depois da placa e dos resultados aparece o título do Ato 2. `sonic3k.asm:136929-136946@73de97c`, `sonic3k.asm:104768-104788@73de97c`, `sonic3k.asm:39086-39123@73de97c`, `sonic3k.asm:62748-62760@73de97c`.

| Campo | Valor |
|---|---|
| Rotina de entrada | `AIZ1_AIZ2_Transition`, endereço `$04FC0E` na ROM combinada, destino do sinal do fundo. `sonic3k.asm:104659-104674@73de97c` |
| Chamadores | Evento de fundo do Ato 1 durante o incêndio. Depois da troca, o laço da fase seleciona os eventos de tela e de fundo e o redimensionamento do Ato 2. `sonic3k.asm:102300-102303@73de97c`, `sonic3k.asm:38801-38815@73de97c`, `sonic3k.asm:38849-38850@73de97c` |
| Dependências | [Carga de terreno](load-block.md), [layout](layout.md), [colisão por caminho](collision-index-lookup.md), [objetos e anéis](objects.md), [paletas](palettes-plc.md) e [Fire Breath](../objects/aiz1-miniboss.md) |
| Status e autoria | Especificada para Sonic 3 & Knuckles, pelo Analista de Disassembly em 2026-12-01. |

## Do incêndio ao cartão do Ato 2

| Momento | Entrada e efeito observável |
|---|---|
| Saída da nave | No estado de floresta normal, o fundo consome `Events_fg_5`, inicia a subida das chamas e muda parte da paleta. O mesmo sinal tem outro uso na introdução. O estado do fundo determina quem o consome. `sonic3k.asm:104616-104630@73de97c`, `sonic3k.asm:104659-104708@73de97c` |
| Fogo cobre o terreno | Quando o Y inteiro do fundo chega a `$190` px, entram na fila os chunks e os dois bancos de blocos e tiles da AIZ2, além da arte de molas e espinhos. Os blocos secundários começam 2.744 bytes após os primários, e os tiles secundários a partir do índice 508. Um piso temporário sustenta os jogadores se houver vaga para o objeto. O primeiro plano é redesenhado de baixo para cima. `sonic3k.asm:104708-104739@73de97c`, `sonic3k.asm:104747-104765@73de97c`, `sonic3k.asm:104823-104836@73de97c` |
| Troca de coordenadas | Concluído o redesenho e esvaziada a fila de módulos gráficos, o ato interno passa de `$0000` para `$0001`. O jogo reinicia os gerenciadores de objetos, anéis e limites de câmera, limpa interruptores e o estado de chefe, carrega layout, colisão, água e a paleta da mata queimada. Ajusta trechos do layout em RAM, com alterações adicionais de terreno para Knuckles. O piso temporário sai. `sonic3k.asm:104768-104792@73de97c`, `sonic3k.asm:104823-104895@73de97c` |
| Continuidade na tela | Os dois jogadores, a câmera e sua cópia perdem 12.032 px em X e 128 px em Y. A diferença entre cada jogador e a câmera se conserva. O ajuste mexe na parte inteira de 16 bits e preserva a fração. Os limites horizontais coincidem em 16 px, e os verticais passam a 0 e `$260` px. O deslocamento de objetos auxiliares alcança os auxiliares ativos de Super Tails em coordenadas da fase. `sonic3k.asm:104793-104816@73de97c`, `sonic3k.asm:104195-104223@73de97c` |
| Saída do fogo | O redesenho continua já sob o ato interno 2. Quando o fogo chega a `$310` px no eixo do fundo, o jogo pede a arte de objetos e inimigos, restaura as cores do fundo queimado e abre o limite direito até `$6000` px. Na entrada direta do Ato 2 o jogo já inicia o fundo normal, ou o fundo do navio se a câmera começa em X ≥ `$3E80` px. `sonic3k.asm:105077-105145@73de97c`, `sonic3k.asm:105169-105185@73de97c`, `sonic3k.asm:105036-105050@73de97c` |
| Derrota do Fire Breath | A luta só entra no caminho de redimensionamento se o ato aparente ainda for 1. O último acerto para o cronômetro. Seguem as explosões, a placa e os resultados. A placa repõe a paleta da floresta queimada e os recursos de fim de luta. `sonic3k.asm:39086-39123@73de97c`, `sonic3k.asm:39197-39235@73de97c`, `sonic3k.asm:137857-137868@73de97c`, `sonic3k.asm:137455-137458@73de97c`, `sonic3k.asm:180463-180490@73de97c`, `sonic3k.asm:176654-176658@73de97c` |
| Resultado e cartão | Ao encerrar os resultados, o ato aparente passa a `$01`, o checkpoint e a marca de entrada em bônus são limpos e o cartão do Ato 2 aparece. O controlador devolve os comandos quando acabam os resultados. Ao terminar o cartão, carrega os limites do ato e abre a câmera gradualmente. O jogador continua da posição em que terminou o ato. `sonic3k.asm:62748-62760@73de97c`, `sonic3k.asm:180497-180510@73de97c`, `sonic3k.asm:180666-180700@73de97c`, `sonic3k.asm:178245-178262@73de97c` |

## Recursos na ROM combinada

Os endereços são deslocamentos em bytes a partir do início da imagem de 4 MiB. A parte de Sonic 3 começa em `$200000`. A entrada de carga do ato fica em `$091F24`. Nos campos que combinam identificador de paleta ou de arte com endereço, o ponteiro ocupa os 24 bits baixos. Os dois campos de chunks apontam para o mesmo conjunto. `sonic3k.asm:203823-203826@73de97c`, `sonic3k.asm:199534-199536@73de97c`, [formato do bloco de carga](load-block.md).

| Recurso | Offset | Leitura | Fonte |
|---|---:|---|---|
| Layout dos dois planos | `$281C6C` | Cabeçalho e linhas, segundo ponteiro em `$09D5C4` | `Split/s3.txt:421@73de97c`, `sonic3k.asm:200547-200549@73de97c` |
| Chunks de 128 × 128 px | `$3B51E8` | Kosinski | `Split/s3.txt:397@73de97c` |
| Blocos primários de 16 × 16 px | `$3B0052` | Kosinski | `Split/s3.txt:371@73de97c` |
| Blocos secundários | `$3B08F2` | Kosinski | `Split/s3.txt:372@73de97c` |
| Tiles primários de 8 × 8 px | `$3B15D2` | Kosinski modular | `Split/s3.txt:343@73de97c` |
| Tiles secundários | `$3B3784` | Kosinski modular | `Split/s3.txt:344@73de97c` |
| Blocos do navio | `$3B1372` | Substituem o banco secundário | `Split/s3.txt:373@73de97c`, `sonic3k.asm:39145-39147@73de97c` |
| Tiles do navio | `$3B48C6` | Substituem os tiles secundários | `Split/s3.txt:345@73de97c`, `sonic3k.asm:39148-39150@73de97c` |
| Arte adicional do bombardeio | `$399CC4` | Módulos usados na rota de Sonic e Tails | `Split/s3.txt:271@73de97c`, `sonic3k.asm:39151-39153@73de97c` |
| Índices de colisão | `$275360` | A entrada em `$098104` aponta para o primeiro byte útil, `$275361`. O segundo caminho começa em `$275961`. Para ambos, avançar dois bytes por número de bloco. | `Split/s3.txt:481@73de97c`, `sonic3k.asm:200449-200457@73de97c`, `sonic3k.asm:9575-9593@73de97c`, `sonic3k.asm:19250-19275@73de97c` |
| Ângulos de colisão | `$096000` | Índice de forma | `Split/sk.txt:836@73de97c` |
| Alturas de piso | `$096100` | Perfil vertical da forma | `Split/sk.txt:837@73de97c` |
| Alturas de parede | `$097100` | Perfil rotacionado da forma | `Split/sk.txt:838@73de97c` |
| Posições de objetos | `$1E4876` | Entrada em `$1E3D9C`, registros de seis bytes | `Split/sk.txt:657@73de97c`, `sonic3k.asm:202505-202507@73de97c`, [formato de objetos](objects.md) |
| Posições de anéis | `$1E5BBC` | Entrada em `$1E3E5C`, lista própria de pares X/Y | `Split/sk.txt:698@73de97c`, `sonic3k.asm:202554-202556@73de97c`, [formato de anéis](objects.md) |
| Paleta normal do terreno queimado | `$0A8BDC` | 48 cores a partir da segunda linha | `Split/sk.txt:165@73de97c`, `Levels/Misc/Palette pointers.asm:20@73de97c` |
| Paleta subaquática | `$0A8D1C` | 64 cores, quatro linhas | `Split/sk.txt:168@73de97c`, `Levels/Misc/Palette pointers.asm:53@73de97c` |
| Paleta do cenário da luta final | `$0A8C3C` | 48 cores a partir da segunda linha | `Split/sk.txt:166@73de97c`, `Levels/Misc/Palette pointers.asm:57@73de97c` |
| Altura inicial da água | `$006D2E` | Segunda palavra de 16 bits, big-endian. Na imagem combinada local vale `$0528`, ou 1.320 px. | `Split/sk.txt:9@73de97c`, `sonic3k.asm:9833-9846@73de97c` |
| Entrada direta de Sonic e Tails | `$1E3C1C` | Par X/Y de base em pixels (6304, 1242). Tails solo aparece em Y = 1246. | `Split/sk.txt:738@73de97c`, `sonic3k.asm:38191-38211@73de97c`, `sonic3k.asm:8415-8422@73de97c` |
| Entrada direta de Knuckles | `$1E3CDC` | Par X/Y de base em pixels (4464, 1275) | `Split/sk.txt:787@73de97c`, `sonic3k.asm:38191-38207@73de97c` |

Conferência local, 2026-12-01. A leitura dos ponteiros de terreno, layout, colisão, objetos, anéis e paletas na imagem de 4.194.304 bytes confirmou os destinos acima. As leituras da altura da água e das posições iniciais usam o byte mais significativo primeiro. Os arquivos de recorte identificam os recursos adicionais do navio. [Mapa da ROM combinada](../rom/combined-map.md).

## Água e alterações no terreno

Com Sonic ou Tails, a inicialização põe o nível visível, a média e o alvo em 1.320 px, a velocidade em 1 px por quadro e seleciona a paleta subaquática da AIZ2. Para Knuckles a distinção é o ato aparente. Durante o incêndio a água ainda é habilitada. Numa carga direta com ambos os atos em 2, o nível, a média e o alvo recebem `$1000` px e a água fica desligada. Na restauração com água ativa, o checkpoint ainda pode repor a média salva. `sonic3k.asm:9787-9819@73de97c`, `sonic3k.asm:9833-9862@73de97c`, `sonic3k.asm:9889-9918@73de97c`, `sonic3k.asm:61816-61824@73de97c`.

- A partir de X de câmera `$2440` px, a drenagem depende do primeiro interruptor da fase. Se ele estiver desligado, chegar a `$2850` px o liga. Com o interruptor ligado e alvo diferente de `$618` px, quatro células verticais do primeiro plano se esvaziam e o alvo passa a `$618` px (1.560 px). A superfície desce à medida que Y aumenta. Antes de `$2900` px a mudança também inicia um tremor. Um objeto com duração de 180 quadros encerra o tremor se houver vaga para criá-lo. `sonic3k.asm:8688-8739@73de97c`.
- Ao voltar para X menor que `$2440` px com alvo em 1.560 px, o novo alvo é 1.320 px e a velocidade passa a 2 px por quadro. O interruptor continua ligado. Na rota de Knuckles, os alvos de água deixam de ser recalculados quando o limite inferior pretendido da câmera é `$820` px ou X já alcançou `$3B60` px. A aproximação da média ao alvo ainda depende da água estar habilitada. `sonic3k.asm:8680-8707@73de97c`, `sonic3k.asm:8624-8635@73de97c`.
- Por atualização, o jogo move a média de 16 bits pelo passo inteiro da velocidade, com o sinal da diferença entre alvo e média. Com a deformação travada ou o jogador no estado de morte (rotina ≥ 6), a média fica parada. A linha de água na tela depende da média menos o Y da câmera. Na sequência do navio a interrupção de linha passa a servir à rolagem, e o evento desliga a água. `sonic3k.asm:8506-8548@73de97c`, `sonic3k.asm:8617-8637@73de97c`, `sonic3k.asm:104967-104976@73de97c`, [interrupções por linha](../../research/hardware.md).

Com passo de 2 px, uma média ímpar pode atravessar o alvo par e oscilar 1 px em torno dele. Por exemplo, com média 1321 e alvo 1320, duas atualizações produzem 1319 e 1321. A rotina testa igualdade e aplica o passo inteiro. Esse efeito é uma dedução aritmética para o teste sintético. Uma correção de paridade cabe à Gerente de Engenharia. `sonic3k.asm:8624-8635@73de97c`.

## Câmera, bombardeio e chefe

Os marcos abaixo usam o X inteiro da **câmera** e incluem o valor de fronteira. O estado de redimensionamento guarda o próximo marco. Os limites de referência do Ato 2 vão de 0 a 17.984 px em X e de 0 a 1.424 px em Y. O evento corrente pode substituir esses valores. `sonic3k.asm:38113-38133@73de97c`, `sonic3k.asm:39052-39095@73de97c`.

| Trecho | Sonic e Tails | Knuckles | Fonte |
|---|---|---|---|
| Campo após o incêndio | Em `$2E0`, o limite inferior volta a `$590`. Com ato aparente 1, o Y máximo diminui para `$2B8` a partir de X `$ED0`. Em `$F50` a arena fecha à esquerda e tenta criar Fire Breath. Com ato aparente 2, fixa o limite esquerdo em `$F50` e pula a luta. | Mesmo teste do ato. A aproximação começa em `$E80`, o Y máximo passa a `$450` e a arena fecha em `$1040`. No caminho da luta, o alvo da água passa a `$F80`. | `sonic3k.asm:39086-39123@73de97c`, `sonic3k.asm:39197-39235@73de97c` |
| Abertura da parte baixa | Em `$1500`, Y máximo e alvo passam a `$630`. | Em `$11A0`, o alvo inferior passa a `$820`. | `sonic3k.asm:39129-39134@73de97c`, `sonic3k.asm:39241-39245@73de97c` |
| Aproximação do navio | Em `$3C00`, com a fila modular livre, carrega os blocos e tiles do navio, a arte adicional do bombardeio e a paleta da arena. Sinaliza o fundo por `Events_fg_5`. Em `$3F00`, o limite superior passa a `$15A`. Em `$4000`, o inferior se iguala a ele. | Em `$3B80`, aguarda a mesma fila, troca os bancos secundários e a paleta, fixa o limite esquerdo, põe o alvo inferior em `$5DA` e sinaliza o fundo. Em `$3F80`, fixa ali o limite esquerdo. | `sonic3k.asm:39140-39181@73de97c`, `sonic3k.asm:39251-39280@73de97c`, `sonic3k.asm:105181-105201@73de97c` |
| Bombardeio | Em `$4160`, `Events_fg_4` dispara a rolagem automática. A câmera avança 4 px por quadro. No limite de repetição, câmera e jogadores recuam juntos 512 px enquanto o navio lança bombas. Após a passagem do navio, o limite de repetição muda e a pequena nave ao fundo encerra a rolagem. | A rota segue do último limite esquerdo até a arena inferior. | `sonic3k.asm:39187-39194@73de97c`, `sonic3k.asm:104937-104976@73de97c`, `sonic3k.asm:105003-105019@73de97c`, `sonic3k.asm:105246-105295@73de97c`, `sonic3k.asm:105303-105336@73de97c`, `sonic3k.asm:105369-105379@73de97c`, `sonic3k.asm:105635-105649@73de97c`, `sonic3k.asm:39273-39281@73de97c` |
| Chefe final | A câmera trava em X `$4880` e o jogo prepara a música, a arte e a paleta de Eggman. O corpo aceita contato quando aparece e começa com oito acertos de resistência. | A arena trava em X `$4100`. O chefe usa as posições da rota inferior. | `sonic3k.asm:138056-138099@73de97c`, `sonic3k.asm:138102-138138@73de97c` |

A lista de posições da AIZ2 contém monitores, trocadores de caminho, cipós, molas, espinhos, plataformas que cedem, pisos de cortiça, pontes de troncos, troncos que caem, troncos com espinhos, ponte levadiça, botões e starposts. Entre os inimigos estão Bloominator, Rhinobot, Monkey Dude e Caterkiller Jr. O chefe final é o objeto `$92` (`Obj_AIZEndBoss`) dessa lista. O bombardeiro nasce do evento de tela. Ao vencer o chefe, o jogador encontra a cápsula e segue pela sequência de saída da sua rota. A queda leva a Hydrocity, Ato 1. `Split/sk.txt:657@73de97c`, `sonic3k.asm:37451-37465@73de97c`, `sonic3k.asm:200430@73de97c`, `Levels/Misc/Object pointers - SK Set 1.asm:2-15@73de97c`, `Levels/Misc/Object pointers - SK Set 1.asm:41-53@73de97c`, `Levels/Misc/Object pointers - SK Set 1.asm:141-147@73de97c`, `sonic3k.asm:104967-104975@73de97c`, `sonic3k.asm:138312-138330@73de97c`, `sonic3k.asm:138345-138424@73de97c`.

## Casos sintéticos para verificação

| Situação | Resultado esperado | Evidência da regra |
|---|---|---|
| Redesenho terminado, ainda resta um módulo gráfico. No quadro seguinte a fila esvazia. | O ato interno muda só no segundo quadro. O aparente continua em 1 nos dois. | `sonic3k.asm:104768-104788@73de97c` |
| Na troca interna, jogador em (12300, 930), câmera em (12100, 800). | Jogador em (268, 802), câmera em (68, 672). A posição relativa continua (200, 130). | `sonic3k.asm:104793-104808@73de97c` |
| Entrada direta com Tails no ato aparente 2. | O campo abre a rota posterior ao minichefe. O jogador parte do par de entrada do ato com ajuste de Y, sem passar pelo incêndio. | `sonic3k.asm:38191-38211@73de97c`, `sonic3k.asm:8415-8422@73de97c`, `sonic3k.asm:39086-39099@73de97c`, `sonic3k.asm:105036-105050@73de97c` |
| Sonic, média e alvo em 1320, passo inicial 1, interruptor livre. Câmera passa de `$284F` para `$2850`. | Antes da fronteira a média fica em 1320. No primeiro quadro da drenagem o alvo vale 1560 e a média 1321. | `sonic3k.asm:8624-8635@73de97c`, `sonic3k.asm:8698-8728@73de97c` |
| Recuo de câmera de `$2440` para `$243F`, interruptor já ligado, média 1500 e alvo 1560. | O primeiro quadro mantém o alvo. No segundo, o alvo passa a 1320 e a média recua 2 px em relação ao quadro anterior. | `sonic3k.asm:8688-8707@73de97c`, `sonic3k.asm:8624-8635@73de97c` |
| Sonic em `$3C00` com a fila ocupada, depois livre na mesma posição. | A primeira atualização adia a troca. A segunda carrega os recursos do navio e sinaliza o fundo uma vez. | `sonic3k.asm:39140-39159@73de97c` |
| Rolagem do bombardeio, câmera 4 px antes do limite de repetição e jogador a 80 px da câmera. | Ao atingir o limite, câmera e jogador recuam 512 px no mesmo quadro. O jogador fica a 76 px da câmera após o avanço de 4 px. | `sonic3k.asm:105246-105295@73de97c` |
| Knuckles inicia o ato diretamente ou chega pelo incêndio. | Na inicialização direta a água fica desativada. Na troca interna anterior aos resultados, a média inicial vale 1320. | `sonic3k.asm:9787-9846@73de97c`, `Split/sk.txt:9@73de97c` |

Para um replay, atravesse o incêndio com Tails, faça a luta e o placar, acione a drenagem e volte para além de sua fronteira esquerda. Depois avance até o bombardeio e a cápsula. Uma entrada direta com Knuckles exercita a rota inferior e a exceção da água. Os casos acima derivam das condições das rotinas. A comparação quadro a quadro com o original fica para o replay.
