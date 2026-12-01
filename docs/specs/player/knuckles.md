# Knuckles normal em Sonic 3 & Knuckles

| Campo | Referência |
|---|---|
| Rotina e entrada na ROM combinada | `Obj_Knuckles`, endereço `$016444`, lido no ponteiro do jogador 1 em `$006B66`. `sonic3k.asm:8425-8428@73de97c`, `sonic3k.asm:30346-30349@73de97c` |
| Status | Especificada. Analista de Disassembly, 2026-12-01. |
| Escopo | Knuckles solo, modo 3 e personagem 2. Super Knuckles e Hyper Knuckles ficam para uma fase futura. No original, se a transformação estiver disponível, ela tem prioridade sobre o início do planeio. `sonic3k.asm:7692-7699@73de97c`, `sonic3k.asm:30400-30403@73de97c`, `sonic3k.asm:32579-32641@73de97c` |
| Dependências | [Colisão](collision.md), [inclinações](slope-resist.md), [Spin Dash](spindash.md), [água e respiração](water-drowning.md), [sprites de Knuckles](knuckles-sprites.md). |

## Estado e ordem do quadro

O controle lê as direções mantidas e os novos apertos de A, B ou C. Estar no ar e estar enrolado selecionam o modo de movimento. Se um objeto assume o controle pelo bit 0, o jogador perde a habilidade aérea. Num quadro jogável, a física resolve o movimento antes da travessia da superfície da água. A animação e a carga de arte vêm depois. `sonic3k.asm:30449-30513@73de97c`.

| Campo do [mapa de RAM](../RAM_MAP.md) | Leitura e efeito |
|---|---|
| Posição X/Y e velocidade X/Y | Posição em 16.16 e velocidade com sinal em 8.8. Um subpixel de velocidade vale 1/256 px por quadro. A posição avança pela velocidade do passo, antes do acréscimo da gravidade comum. Em gravidade invertida muda o sentido do deslocamento vertical no mundo. `sonic3k.constants.asm:15-24@73de97c`, `sonic3k.asm:36072-36082@73de97c`, `sonic3k.asm:36108-36141@73de97c` |
| Inércia (`ground_vel`) | Palavra com sinal no chão. Durante o planeio guarda o módulo da velocidade antes da projeção horizontal. O rumo é um byte circular, com volta completa de 256 unidades. `sonic3k.constants.asm:51-52@73de97c`, `sonic3k.asm:31638-31671@73de97c`, `sonic3k.asm:31712-31719@73de97c` |
| Habilidade aérea (`double_jump_flag`, +$2F) | Um byte distingue movimento comum (0), planeio (1), queda após planeio (2), deslizamento no chão (3), parede (4) e subida da borda (5). O pouso comum limpa esse campo e os sinais de salto e empurrão. `sonic3k.constants.asm:58@73de97c`, `sonic3k.asm:30727-30737@73de97c`, `sonic3k.asm:32869-32909@73de97c` |
| Propriedade da habilidade (+$25) | Guarda o rumo no planeio, o contador de animação ao escalar e a posição no roteiro ao transpor a borda. Na parede, a metade fracionária de X guarda temporariamente a coordenada inteira da pegada. `sonic3k.asm:30855-30866@73de97c`, `sonic3k.asm:31078-31093@73de97c`, `sonic3k.asm:31424-31430@73de97c`, `sonic3k.asm:31507-31535@73de97c` |
| Contatos do planeio | O estado global de colisão do planeio indica contato com piso e parede. É distinto dos sinais de movimento do jogador. Os sensores consultam a camada sólida ativa. `sonic3k.constants.asm:174-180@73de97c`, `sonic3k.constants.asm:666-667@73de97c`, `sonic3k.asm:32665-32711@73de97c` |

## Chão, salto e Spin Dash

Parâmetros básicos sem bônus. As acelerações estão em subpixels por quadro ao quadrado. Os raios se medem do centro até o sensor. Conversões de hexadecimal conferidas com `printf '%d\n'`.

| Grandeza | Em seco | Submerso | Fonte |
|---|---:|---:|---|
| Velocidade alcançada pelo direcional | 6 px/quadro | 3 px/quadro | `sonic3k.asm:30401@73de97c`, `sonic3k.asm:30601@73de97c` |
| Aceleração no chão | 12 | 6 | `sonic3k.asm:30402@73de97c`, `sonic3k.asm:30602@73de97c` |
| Frenagem ao inverter o direcional | 128 | 64 | `sonic3k.asm:30403@73de97c`, `sonic3k.asm:30603@73de97c`, `sonic3k.asm:32128-32134@73de97c` |
| Gravidade aérea comum | 56 | 16 | `sonic3k.asm:36077-36081@73de97c`, `sonic3k.asm:30698-30711@73de97c`, `sonic3k.asm:31798-31809@73de97c` |
| Impulso inicial perpendicular ao solo | 6 px/quadro | 3 px/quadro | `sonic3k.asm:32492-32509@73de97c` |
| Subida máxima ao soltar o salto | 4 px/quadro | 2 px/quadro | `sonic3k.asm:32548-32565@73de97c` |
| Raio horizontal × vertical em pé | 9 × 19 px | idem | `sonic3k.asm:30391-30394@73de97c` |
| Raios ao entrar em bola | 7 × 14 px | idem | `sonic3k.asm:23293-23302@73de97c`, `sonic3k.asm:32517-32533@73de97c` |
| Raios ao planar e agarrar | 10 × 10 px | idem | `sonic3k.asm:32601-32605@73de97c`, `sonic3k.asm:30853-30866@73de97c` |

No chão, soltar o direcional reduz a inércia pela aceleração até zero. Segurá-lo no sentido do movimento preserva o excedente de velocidade já adquirido em descidas ou por impulso. No ar, o direcional vale o dobro da aceleração de chão, salvo no salto iniciado já rolando. Na parte final da subida, com velocidade vertical entre −4 px/quadro inclusive e zero exclusivo, o arrasto retira de X sua trigésima segunda parte, arredondada para baixo em unidades de 8.8. `sonic3k.asm:31991-32022@73de97c`, `sonic3k.asm:32111-32124@73de97c`, `sonic3k.asm:32179-32190@73de97c`, `sonic3k.asm:32398-32467@73de97c`.

Baixo, sem esquerda/direita, inicia a rolagem a partir de 1 px/quadro em módulo. O centro desce 5 px na gravidade normal para manter os pés no piso. A bola perde metade da aceleração de chão por quadro. Virar contra o movimento acrescenta frenagem de 32 subpixels por quadro ao quadrado. Abaixo de 0,5 px/quadro a rolagem livre termina e o centro recupera a altura de pé. A projeção horizontal da bola tem limite de 16 px/quadro em cada sentido. `sonic3k.asm:23258-23312@73de97c`, `sonic3k.asm:32237-32346@73de97c`, `sonic3k.asm:32351-32391@73de97c`.

O pulo exige novo aperto e pelo menos 6 px livres na direção da normal. Soma o impulso à velocidade de saída, com projeções pelo ângulo do piso e produtos truncados para baixo em 8.8. Saltar em pé encolhe a caixa e corrige o centro em 5 px. Se já estiver rolando, Knuckles salta com os raios de pé, conserva Y e recebe a marca de salto de rolagem. `sonic3k.asm:32475-32541@73de97c`.

O bônus dos tênis eleva o limite de corrida a 12 px/quadro e a aceleração a 24 subpixels por quadro ao quadrado. A frenagem continua em 128. Cruzar a superfície da água regrava os parâmetros conforme o meio. Quando o bônus expira, a rotina de Knuckles normal repõe os parâmetros secos, inclusive se ele ainda estiver submerso. `sonic3k.asm:40855-40865@73de97c`, `sonic3k.asm:30549-30569@73de97c`, `sonic3k.asm:30601-30603@73de97c`, `sonic3k.asm:30628-30630@73de97c`.

Agachado, Knuckles inicia o Spin Dash com um novo aperto de salto e carga zero. Enquanto mantém baixo, a carga perde a parte inteira de 1/32 de seu valor bruto a cada quadro. Cada novo aperto acrescenta 512 unidades depois dessa perda, até 2.048. Soltar baixo dispara a bola no sentido do olhar. A velocidade vale 8 px/quadro mais 0,5 para cada grupo inteiro de 256 unidades de carga, até 12 px/quadro. O disparo usa a mesma escala sob a água. `sonic3k.asm:30664-30671@73de97c`, `sonic3k.asm:23681-23701@73de97c`, `sonic3k.asm:23726-23782@73de97c`, `sonic3k.asm:23795-23814@73de97c`.

## Planar, soltar e escorregar

Durante um salto iniciado pelo jogador, um novo aperto de salto permite planar quando a velocidade vertical já alcançou o limite de salto curto (−4 em seco, −2 na água, em px/quadro). Se ainda sobe mais depressa, soltar limita a subida e encerra essa avaliação. Ao abrir os braços, Knuckles sai da bola, zera o ângulo de piso e começa com módulo 4 px/quadro no sentido do olhar. A velocidade vertical recebe mais 2 px/quadro, com mínimo zero. Esses valores são os da entrada na habilidade. O restante daquele quadro ainda usa o controle aéreo, a integração e a colisão do salto. O despacho próprio do planeio começa no quadro seguinte se ele continuar no ar. `sonic3k.asm:31798-31809@73de97c`, `sonic3k.asm:32548-32626@73de97c`, `sonic3k.asm:30698-30721@73de97c`.

Abaixo de 4 px/quadro, o módulo ganha 8/256 px/quadro por passo, inclusive em curva. A partir de 4, ganha 4/256 apenas em rumo horizontal e enquanto o módulo anterior for menor que 24 px/quadro. O teste precede a soma. O rumo vale 0 para a direita e 128 para a esquerda. Esquerda conduz a fase pelo semicírculo positivo, direita pelo negativo, em passos de duas unidades por quadro. Inverter o comando durante a curva reflete a fase para o outro semicírculo. Soltar o direcional deixa a curva terminar no próximo rumo horizontal. A componente X é o produto do módulo pelo cosseno do rumo, truncado para baixo na escala 8.8. `sonic3k.asm:31638-31719@73de97c`.

Antes de mover, se a velocidade vertical é menor que 128/256 px/quadro, ganha 32/256. A partir de 128/256, perde 32/256, inclusive na igualdade. Assim, a queda sustentada oscila em torno do limiar. Vale também debaixo d'água. Acima de Y mínimo da câmera + 16 px, X e o módulo caem pela metade, salvo em fase com envolvimento vertical (mínimo −256). Seguem-se os limites de fase, a integração sem gravidade comum e a resolução de contato. Piso tem prioridade sobre parede, e parede sobre soltar o botão. `sonic3k.asm:30715-30719@73de97c`, `sonic3k.asm:30739-30754@73de97c`, `sonic3k.asm:31721-31746@73de97c`.

Soltar todos os botões de salto em espaço livre reduz X a um quarto, com arredondamento para baixo, preserva Y e restaura os raios de pé. O sinal de X antes da redução determina o lado do olhar. Nos quadros seguintes, Knuckles se desloca, recupera o controle aéreo e recebe a gravidade do meio. Ao pousar zera as três velocidades. Em chão com ângulo entre −32 e +31 unidades, inclusive, trava o movimento por 15 quadros e assume a pose de aterrissagem. `sonic3k.asm:30748-30769@73de97c`, `sonic3k.asm:30935-30982@73de97c`.

Quando Knuckles toca esse setor de chão ainda planando, começa a deslizar de barriga. Nos demais ângulos ele volta ao movimento de chão com X igual à inércia e Y zero. No deslizamento, segurar salto freia X em 32/256 px/quadro por passo. No sentido negativo, chegar a zero já encerra. No positivo, zero ainda admite um passo de acompanhamento do piso. Soltar salto o levanta imediatamente na avaliação do estado. Ao levantar, zera as velocidades, recupera a caixa de pé, ajusta Y pela diferença de raios e trava o movimento por 15 quadros. Um desnível de 14 px ou mais leva à queda de caixa aberta. A poeira do primeiro contato exige ao menos 12 unidades de ar. `sonic3k.asm:30776-30809@73de97c`, `sonic3k.asm:30986-31071@73de97c`.

## Agarrar, escalar e pular da parede

Ao bater de lado, o rumo do planeio escolhe a face da parede. Com agarramento habilitado, duas sondas laterais a distância zero confirmam o apoio. Na face esquerda há correção de +1 px em X nesse encaixe. Se as sondas discordam ou sobra distância, há uma segunda chance junto à borda: a sonda fica 11 px para fora do centro em X e 11 px acima em gravidade normal. Aceita distância de piso de 0 a 11 px e alinha Y por ela. Bloqueio de agarramento (bit alto) ou falha nessa sondagem leva à queda com raios de pé. O freio de um quarto é próprio da soltura voluntária. `sonic3k.asm:20151-20181@73de97c`, `sonic3k.asm:20464-20496@73de97c`, `sonic3k.asm:30812-30839@73de97c`, `sonic3k.asm:30869-30932@73de97c`.

A pegada zera as velocidades e memoriza X. Knuckles permanece preso sem segurar salto. Perde a pegada se o X inteiro mudar, se um objeto passar a sustentá-lo ou se a fase bloquear o agarramento. Cima tem prioridade sobre baixo. Com parede contínua, escala 1 px por quadro no sentido escolhido, diretamente na posição. Na subida, uma folga de pelo menos 4 px na sonda superior inicia a transposição da borda. Uma distância diferente de zero e menor que 4 impede o avanço. O teto expulsa a penetração. Na descida, perder o apoio lateral causa queda, e alcançar o piso termina a escalada em pé. Parado, Knuckles também pode pousar se o chão subir até ele. `sonic3k.asm:30853-30866@73de97c`, `sonic3k.asm:31074-31169@73de97c`, `sonic3k.asm:31240-31305@73de97c`, `sonic3k.asm:31370-31422@73de97c`.

No alto da parede, o roteiro da borda desloca o centro a cada pose. O deslocamento horizontal acompanha a face e o vertical acompanha a gravidade. Ao concluir, a face esquerda recebe mais −1 px em X, as velocidades zeram e começa a espera em pé. A subida normal respeita o mínimo Y da câmera + 16 px. Na gravidade invertida a subida aumenta Y, limitada ao máximo Y da câmera + 208 px. O limite de escalada deixa de valer no modo de envolvimento vertical. `sonic3k.asm:31144-31170@73de97c`, `sonic3k.asm:31309-31368@73de97c`, `sonic3k.asm:31477-31486@73de97c`, `sonic3k.asm:31507-31549@73de97c`, `sonic3k.asm:31572-31592@73de97c`.

Um **novo aperto** de salto enquanto preso inverte o olhar e lança Knuckles para longe da parede a 4 px/quadro na horizontal e −3,5 px/quadro na vertical interna. Esses impulsos também valem submerso. Volta ao ar em bola com raios 7 × 14 px, salto ativo e habilidade aérea livre para outro planeio. Se o botão que iniciou o planeio continua apenas mantido, a pegada se conserva. `sonic3k.asm:31446-31474@73de97c`.

## Água e limites da fase

Com água habilitada, o **centro** precisa passar abaixo da superfície atual para submergir. Na igualdade, o personagem está fora. A primeira entrada reduz X à metade e Y a um quarto, com arredondamento para baixo em 8.8, salvo quando um objeto controla o jogador. Troca os parâmetros de chão, reinicia o ar e liga a contagem de respiração. Permanecer submerso não repete a redução de entrada. Na saída, os parâmetros secos voltam. Fora da rotina de dano e sem controle externo, Y dobra se for maior ou igual a −4 px/quadro. O caminho que produz o borrifo limita a subida a 16 px/quadro. `sonic3k.asm:30581-30659@73de97c`.

Em Angel Island 1, a altura inicial é 1.284 px. No Ato 2, com água habilitada durante a transição do incêndio, parte de 1.320 px e a drenagem pode levá-la a 1.560 px. A entrada direta de Knuckles com ato real e aparente em 2 desliga a água e inicializa os três níveis em 4.096 px. Esses valores são alturas no mundo. A colisão compara Y com a superfície visível daquele quadro. As alturas iniciais foram conferidas na ROM local nas palavras em `$006D2C` e `$006D2E`. `Split/sk.txt:9@73de97c`, `sonic3k.asm:8676-8728@73de97c`, `sonic3k.asm:9787-9846@73de97c`, `sonic3k.asm:30589-30595@73de97c`. [Eventos e exceções de Angel Island 2](../level/aiz2.md).

O limite lateral usa a próxima posição inteira. O intervalo autorizado vai de X mínimo da câmera + 16 até X máximo + 296 px, inclusive. Sair dele alinha X à margem, zera sua fração, a velocidade horizontal e inércia. Com o plano de morte ativo, ultrapassar o máximo Y + 224 px mata na gravidade normal. Na invertida, atingir ou cruzar o mínimo Y mata. `sonic3k.asm:23207-23251@73de97c`.

## Casos sintéticos KN-1 a KN-7

Salvo indicação, use gravidade normal, piso horizontal, controle livre, perfil seco e nenhuma transformação disponível. As velocidades fracionárias abaixo se referem à escala interna de 1/256 px/quadro.

| Caso | Preparação e entrada | Resultado observável |
|---|---|---|
| KN-1 | Partir do repouso e segurar direita por quatro quadros. Em ensaios independentes, tentar pular com 5 e 6 px de espaço acima. | A inércia chega a 48/256. Com 5 px Knuckles permanece no chão. Com 6 sai a −6 px/quadro em Y, com raios 7 × 14 e centro 5 px mais baixo. `sonic3k.asm:32179-32190@73de97c`, `sonic3k.asm:32488-32535@73de97c` |
| KN-2 | Iniciar Spin Dash agachado, bombear uma vez e soltar baixo no quadro seguinte, olhando para a esquerda. | A carga passa de zero a 512. O disparo dá inércia −9 px/quadro, bola ativa e carga desarmada. `sonic3k.asm:23681-23699@73de97c`, `sonic3k.asm:23726-23782@73de97c`, `sonic3k.asm:23795-23814@73de97c` |
| KN-3 | Novo salto no ar com Y = −3 px/quadro, olhando à direita. Depois, começar um passo sustentado já em rumo 0, módulo 4 e Y = 128/256, sem obstáculo. | Na entrada da habilidade a caixa mede 10 × 10 em raios e Y vale zero. No passo sustentado, X passa a 1.028/256 e Y a 96/256. No seguinte, Y volta a 128/256. `sonic3k.asm:32548-32562@73de97c`, `sonic3k.asm:32600-32625@73de97c`, `sonic3k.asm:31638-31671@73de97c`, `sonic3k.asm:31715-31731@73de97c` |
| KN-4 | Resolver a soltura em espaço livre com X = −1.031/256. Em outro ensaio, manter salto no deslizamento com X = +64/256 sobre piso contínuo. | Na soltura, X passa a −258/256 e os raios voltam a 9 × 19. No chão, X cai a 32/256, depois zero, ainda deslizando. No passo seguinte Knuckles levanta com trava de 15 quadros. `sonic3k.asm:30748-30769@73de97c`, `sonic3k.asm:30986-31029@73de97c` |
| KN-5 | Planar à direita até uma parede vertical com as duas sondas a zero. Segurar cima três quadros com espaço. Testar em seguida folgas superiores de 3 e 4 px. | Na pegada as três velocidades zeram. Knuckles sobe 3 px com X fixo. A folga de 3 o mantém preso no lugar. A de 4 inicia a subida da borda. `sonic3k.asm:30831-30866@73de97c`, `sonic3k.asm:31104-31153@73de97c`, `sonic3k.asm:31477-31486@73de97c` |
| KN-6 | Preso à parede à direita e olhando para ela, manter o botão anterior por um quadro. Depois soltar e apertar salto. Repetir debaixo d'água e na parede à esquerda. | Manter conserva a pegada. O novo aperto dá X = −4 e Y = −3,5 px/quadro na parede à direita, mesmo submerso. Na outra face X = +4. Em ambos os lados a habilidade volta a 0. `sonic3k.asm:31446-31474@73de97c` |
| KN-7 | Avaliar água em Y igual à superfície e depois 1 px abaixo, com velocidades brutas X = −513 e Y = 257 no instante de entrada. Reavaliar ainda abaixo e depois na igualdade, sem outro movimento entre avaliações. | A primeira igualdade é seca. Ao entrar, X = −257 e Y = 64. Reavaliar abaixo mantém os valores. A última igualdade encerra a submersão e dobra Y para 128. `sonic3k.asm:30589-30619@73de97c`, `sonic3k.asm:30622-30655@73de97c` |

Para um replay em Angel Island, partir do chão com Spin Dash, saltar e planar até uma parede. Alternar uma subida até a borda com um salto de parede. Em outra passagem, soltar o planeio antes do pouso e atravessar a linha d'água. Os oráculos acima são deduções das rotinas, sem captura de replay.

Duas diferenças do original interessam à revisão de paridade. Ao frear, a animação de derrapagem pode começar em velocidades distintas conforme o sentido. Ao parar a escalada sem direcional, uma medida de chão interfere no índice da pose. O clone separa as correções com `FixBugs`. Adotá-las depende de decisão da Gerente de Engenharia. `sonic3k.asm:32128-32160@73de97c`, `sonic3k.asm:32194-32223@73de97c`, `sonic3k.asm:31383-31444@73de97c`.
