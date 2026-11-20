# Fire Breath em Angel Island, Ato 1

**Status** · Especificada para a ROM combinada Sonic 3 & Knuckles. Leitura da skdisasm no commit `73de97c`, em 2026-11-20, pelo Analista de Disassembly. Os endereços abaixo são deslocamentos em bytes na imagem combinada.

O jogador encontra o Fire Breath duas vezes. Na floresta verde, a nave chega com uma formação ao fundo, bombardeia e sai pela direita. O incêndio encobre a troca do cenário. Já na floresta queimada, a nave trava outra arena, usa o lança-chamas e pode ser destruída com **seis acertos**. A placa e os resultados desse segundo encontro encerram o ato que o jogador vê. Referências em `sonic3k.asm:136799@73de97c`, `sonic3k.asm:136929@73de97c`, `sonic3k.asm:104774@73de97c`, `sonic3k.asm:137287@73de97c`, `sonic3k.asm:137308@73de97c`, `sonic3k.asm:137455@73de97c`, `sonic3k.asm:62749@73de97c`.

## Entradas, estado e pontos de observação

| Responsável | Entrada ou efeito por quadro | Fonte |
|---|---|---|
| Carregador de objetos | A apresentação tem entrada própria na lista de objetos de Sonic 3. A posição e a orientação de instanciação vêm do registro do ato na ROM do usuário. | `Levels/Misc/Object pointers - S3 Set.asm:129@73de97c`, `sonic3k.asm:202714@73de97c`, [formato de objetos](../level/objects.md) |
| Evento da fase | O redimensionamento da câmera cria a nave da luta conforme a rota e o ato aparente. O identificador interno do cenário já corresponde ao Ato 2. | `sonic3k.asm:39093@73de97c`, `sonic3k.asm:39102@73de97c`, `sonic3k.asm:39204@73de97c`, `sonic3k.asm:39213@73de97c` |
| Objeto principal | `Obj_AIZMinibossCutscene` para a apresentação, `Obj_AIZMiniboss` para a luta. Cada atualização trata o estado de movimento e depois a resposta ao dano. [dedução] Entradas na combinada em `$0684EC` e `$068A24`, respectivamente, pela posição dos despachos antes das primeiras rotinas de inicialização. | `sonic3k.asm:136799@73de97c`, `sonic3k.asm:136814@73de97c`, `sonic3k.asm:137287@73de97c`, `sonic3k.asm:137305@73de97c` |
| Registro do chefe | Posição X/Y de 32 bits em 16.16, velocidades com sinal de 16 bits em 8.8. O movimento comum soma as duas componentes à posição, preservando a fração. HP, contador de inversões e tempo de dano são de um byte. A espera de movimento usa palavra de 16 bits. | `sonic3k.asm:36093@73de97c`, `sonic3k.constants.asm:36@73de97c`, `sonic3k.asm:178012@73de97c`, `sonic3k.asm:178035@73de97c`, `sonic3k.asm:137833@73de97c` |
| Estado compartilhado | Observar personagem principal, câmera e seus limites, `Boss_flag`, `Events_fg_5`, ato interno e aparente, `Current_music`, cronômetro do HUD e pontuação. O gerador aleatório participa da dispersão das explosões de derrota. | `sonic3k.asm:136818@73de97c`, `sonic3k.asm:136869@73de97c`, `sonic3k.asm:136945@73de97c`, `sonic3k.asm:137319@73de97c`, `sonic3k.asm:176842@73de97c`, `sonic3k.asm:180900@73de97c`, [mapa de RAM](../RAM_MAP.md) |

**Convenção de tempo.** Um contador de espera carregado com N vence na atualização N+1. Se a rotina desloca antes de verificar a espera, esse último quadro também desloca. Os tempos abaixo contam atualizações do estado, a partir da primeira depois da carga. `sonic3k.asm:178035@73de97c`, `sonic3k.asm:179773@73de97c`.

## Primeiro encontro e incêndio da floresta

1. A nave guarda o limite direito anterior da câmera, marca o encontro ativo e solicita a arte. Ao atingir o limiar da câmera, fixa os limites horizontais nesse X, carrega a paleta, pede o fade da música e cria seis naves pequenas ao fundo. Elas entram pela esquerda, em grupos com altura, tamanho, atraso e velocidade próprios. O corpo principal entra depois da espera. `sonic3k.asm:136814@73de97c`, `sonic3k.asm:136832@73de97c`, `sonic3k.asm:137644@73de97c`, `sonic3k.asm:137705@73de97c`, `sonic3k.asm:137924@73de97c`.
2. A descida inicia a música de minichefe e traz o motor inferior, uma peça lateral e três lançadores dorsais. Ao terminar a descida, a nave oscila verticalmente e dá o sinal de abrir os lançadores. Eles abrem com atrasos próprios e emitem salvas de mísseis com clarão na boca. Há projéteis apenas visuais que sobem e reaparecem descendo no enquadramento. A variante que testa o piso também tem seu dano desativado quando criada pelos lançadores desta apresentação. As explosões de impacto herdam essa condição. `sonic3k.asm:136855@73de97c`, `sonic3k.asm:136881@73de97c`, `sonic3k.asm:137021@73de97c`, `sonic3k.asm:137051@73de97c`, `sonic3k.asm:137125@73de97c`, `sonic3k.asm:137151@73de97c`, `sonic3k.asm:137535@73de97c`, `sonic3k.asm:137616@73de97c`.
3. Depois da oscilação programada, uma sequência de explosões começa no centro da tela. A nave espera mais um intervalo curto, retoma a paleta do chefe, corta a música e parte horizontalmente para a direita. Nesse instante envia `Events_fg_5`. A saída tem prazo próprio para liberar o estado de chefe, recuperar a música da fase e recarregar a arte dos monitores. O lança-chamas horizontal da batalha tem uma chamada marcada como inativa no caminho da apresentação. `sonic3k.asm:136882@73de97c`, `sonic3k.asm:136909@73de97c`, `sonic3k.asm:136922@73de97c`, `sonic3k.asm:136929@73de97c`, `sonic3k.asm:136949@73de97c`, `sonic3k.asm:176903@73de97c`.
4. O evento de fundo consome o sinal, altera cores do cenário, faz o fogo subir e ondular e redesenha os planos. Durante a cobertura pelo fogo, enfileira blocos, chunks e tiles da floresta queimada e tenta criar um piso de transição. Quando a carga termina, troca o ato **interno**, recarrega layout, sólidos, água e paleta `PalID_AIZFire` e reposiciona jogadores e câmera juntos. O fogo baixa, voltam os objetos da fase e o limite direito abre. O ato **aparente** continua sendo o primeiro até os resultados da batalha. `sonic3k.asm:104659@73de97c`, `sonic3k.asm:104685@73de97c`, `sonic3k.asm:104708@73de97c`, `sonic3k.asm:104729@73de97c`, `sonic3k.asm:104768@73de97c`, `sonic3k.asm:104793@73de97c`, `sonic3k.asm:105095@73de97c`, `sonic3k.asm:105125@73de97c`, `Lockon S3/Screen Events.asm:683@73de97c`, `Lockon S3/Screen Events.asm:702@73de97c`, `sonic3k.asm:62749@73de97c`.

| Parâmetro da apresentação | Valor e unidade | Fonte |
|---|---|---|
| Limiar da câmera | X = 12048 px, inclusive | `sonic3k.asm:136826@73de97c` |
| Reserva de vida da primeira nave | 96 acertos na inicialização | `sonic3k.asm:136817@73de97c` |
| Espera entre trava e entrada | 181 quadros | `sonic3k.asm:136841@73de97c`, `sonic3k.asm:178035@73de97c` |
| Oscilação antes das explosões centrais | 128 quadros | `sonic3k.asm:136882@73de97c` |
| Espera entre explosões centrais e partida | 17 quadros | `sonic3k.asm:136923@73de97c` |
| Velocidade da partida | +4 px/quadro em X | `sonic3k.asm:136936@73de97c` |
| Duração da partida iniciada no primeiro ato interno | 289 atualizações | `sonic3k.asm:136939@73de97c`, `sonic3k.asm:136949@73de97c` |

## Arena e ciclo de combate

O evento arma a luta ao cruzar o primeiro limiar da rota. Fixa o limite esquerdo e tenta alocar uma nave. Em modo de posicionamento de debug, ou sem vaga, o evento avança mesmo sem criá-la. Se o ato aparente já for o segundo, o redimensionamento pula a criação. Ao ser criada, a nave tem seis pontos de vida, marca `Boss_flag` e solicita a arte e a paleta. Ela aguarda um **segundo limiar**, desta vez para travar os dois limites X, pedir o fade e iniciar a espera de entrada. `sonic3k.asm:39093@73de97c`, `sonic3k.asm:39111@73de97c`, `sonic3k.asm:39204@73de97c`, `sonic3k.asm:39222@73de97c`, `sonic3k.asm:137305@73de97c`, `sonic3k.asm:137316@73de97c`, `sonic3k.asm:136839@73de97c`.

| Coordenada de mundo | Valor | Fonte |
|---|---|---|
| Criação, Sonic ou Tails | câmera X ≥ 3920 px | `sonic3k.asm:39111@73de97c` |
| Nave, Sonic ou Tails, X inicial | 4592 px | `sonic3k.asm:39119@73de97c` |
| Nave, Sonic ou Tails, Y inicial | 649 px | `sonic3k.asm:39120@73de97c` |
| Trava, Sonic ou Tails | câmera X ≥ 4320 px | `sonic3k.asm:137318@73de97c` |
| Criação, Knuckles | câmera X ≥ 4160 px | `sonic3k.asm:39222@73de97c` |
| Nave, Knuckles, X inicial | 4560 px | `sonic3k.asm:39230@73de97c` |
| Nave, Knuckles, Y inicial | 1056 px | `sonic3k.asm:39231@73de97c` |
| Trava, Knuckles | câmera X ≥ 4288 px | `sonic3k.asm:137321@73de97c` |

| Estado observável | Movimento e condição de saída |
|---|---|
| Descida | Depois da mesma espera de entrada usada na apresentação, começa a música e surgem os acessórios. A nave desce com X fixo. O corpo já participa dos contatos durante a descida. Ao vencer a espera, começa a oscilar. `sonic3k.asm:137329@73de97c`, `sonic3k.asm:136866@73de97c`, `sonic3k.asm:137344@73de97c`. |
| Preparação e disparo | A oscilação continua entre duas esperas consecutivas. No fim da primeira, a rota de Knuckles habilita os lançadores dorsais. No fim da segunda, todas as rotas disparam uma rajada horizontal e tocam o som de lança-chamas. `sonic3k.asm:137350@73de97c`, `sonic3k.asm:137356@73de97c`, `sonic3k.asm:137365@73de97c`. |
| Recuo | Depois do disparo, a nave conta inversões da oscilação. Só muda de estado em uma inversão com o contador já negativo **e** velocidade Y negativa. Nesse quadro troca a velocidade, sem integrar a posição. Na primeira passagem sobe a velocidade constante. `sonic3k.asm:137374@73de97c`, `sonic3k.asm:137385@73de97c`, `sonic3k.asm:178012@73de97c`. |
| Travessia | Depois de subir, para nos dois eixos. Passada a pausa, atravessa horizontalmente enquanto oscila em Y. Na primeira travessia vai para a esquerda. Ao vencer a primeira contagem de inversões vira o desenho e dá o passo do quadro, conservando o sentido da velocidade X. Ao vencer a segunda contagem, para outra vez. `sonic3k.asm:137405@73de97c`, `sonic3k.asm:137416@73de97c`, `sonic3k.asm:137430@73de97c`, `sonic3k.asm:137443@73de97c`. |
| Retorno e repetição | Após a pausa, a nave desce a velocidade constante e volta à preparação para atirar do outro lado. Cada nova travessia começa no sentido oposto à anterior. Orientação do jato e posição dos filhos acompanham o espelhamento do corpo. `sonic3k.asm:137385@73de97c`, `sonic3k.asm:137420@73de97c`, `sonic3k.asm:137450@73de97c`, `sonic3k.asm:177386@73de97c`. |

**Forma do voo.** A ondulação é produzida por aceleração vertical constante alternada. Ela começa com velocidade positiva e aceleração para cima. Ao atingir ou ultrapassar o limite em módulo, o sentido da aceleração muda e a velocidade recebe um passo no sentido de volta já nesse quadro. A posição usa a velocidade resultante nos quadros com deslocamento. Uma chamada a `Swing_UpAndDown_Count` só desconta uma unidade quando há inversão. Com contagem inicial N, o primeiro sinal de término ocorre na inversão N+1. Isso distingue o trajeto de uma amostragem de seno e determina quando a nave vira e atira. `sonic3k.asm:136894@73de97c`, `sonic3k.asm:177942@73de97c`, `sonic3k.asm:177968@73de97c`, `sonic3k.asm:178012@73de97c`.

| Parâmetro de movimento | Valor e unidade | Fonte |
|---|---|---|
| Velocidade da descida inicial | +1 px/quadro | `sonic3k.asm:136867@73de97c` |
| Duração da descida inicial | 176 quadros com deslocamento | `sonic3k.asm:136868@73de97c`, `sonic3k.asm:137344@73de97c` |
| Velocidade inicial e limiar da oscilação | 192/256 px/quadro | `sonic3k.asm:136895@73de97c` |
| Módulo da aceleração da oscilação | 16/256 px/quadro² | `sonic3k.asm:136898@73de97c` |
| Primeira espera de preparação | 21 quadros | `sonic3k.asm:137352@73de97c` |
| Segunda espera de preparação | 31 quadros | `sonic3k.asm:137358@73de97c` |
| Contagem inicial após disparar | 8 inversões no contador | `sonic3k.asm:137367@73de97c` |
| Subida ou descida entre posições de ataque | 96 quadros | `sonic3k.asm:137387@73de97c` |
| Velocidade vertical entre posições | 1 px/quadro em módulo | `sonic3k.asm:137389@73de97c` |
| Pausa antes e depois da travessia | 17 quadros cada | `sonic3k.asm:137412@73de97c`, `sonic3k.asm:137450@73de97c` |
| Velocidade horizontal da travessia | 1 px/quadro em módulo | `sonic3k.asm:137420@73de97c` |
| Contagem inicial de cada trecho horizontal | 4 inversões no contador | `sonic3k.asm:137418@73de97c`, `sonic3k.asm:137444@73de97c` |

## Armas, colisões e dano

**Jato horizontal.** Cada disparo cria quatro segmentos presos à frente da nave. O segmento mais próximo da boca começa primeiro. Os demais entram com atraso crescente até a ponta. Cada um acompanha a posição e a orientação do pai, anima a chama e termina com quadros da explosão. O segmento mais próximo cria ainda uma língua de fogo que nasce à frente, à altura do corpo. Ela guarda essa posição, avança em saltos nas mudanças de quadro e desaparece ao fim da animação. A colocação depende da orientação da nave. A rajada expira pela animação, sem consulta ao piso. `sonic3k.asm:137169@73de97c`, `sonic3k.asm:137189@73de97c`, `sonic3k.asm:137203@73de97c`, `sonic3k.asm:137215@73de97c`, `sonic3k.asm:137240@73de97c`, `sonic3k.asm:137262@73de97c`, `sonic3k.asm:137956@73de97c`.

**Ataque dorsal na luta de Knuckles.** Os três lançadores recebem o mesmo sinal e começam a abrir com defasagem pelo índice do filho. Cada um cria um clarão e um míssil, fecha e volta a esperar o próximo sinal. O míssil sobe a 4 px/quadro por 97 atualizações, espera 9, reaparece 32 px acima da câmera e aguarda um atraso próprio do lançador. Desce a 4 px/quadro em uma das colunas da arena. A coluna depende do lançador, da sequência de disparos e da orientação da nave. O alvo é relativo à câmera. Ao tocar ou penetrar o piso durante a queda, ajusta Y à superfície, toca a detonação e cria sete explosões temporárias defasadas sobre o impacto. O míssil desaparece. Esse é o efeito de fogo no chão. O míssil pendente observa a derrota do chefe para sair da lista de objetos. `sonic3k.asm:137125@73de97c`, `sonic3k.asm:137461@73de97c`, `sonic3k.asm:137496@73de97c`, `sonic3k.asm:137511@73de97c`, `sonic3k.asm:137554@73de97c`, `sonic3k.asm:137583@73de97c`, `sonic3k.asm:137609@73de97c`, `sonic3k.asm:137728@73de97c`, `sonic3k.asm:137742@73de97c`, `sonic3k.asm:137970@73de97c`, `sonic3k.asm:178050@73de97c`.

Para reconstruir a geometria das armas, os descritores dos filhos fornecem deslocamentos locais com sinal. O espelhamento troca o sinal do deslocamento horizontal. O índice de cada filho avança em passos de dois. Se a lista de objetos ficar cheia, a criação interrompe o grupo no primeiro filho sem vaga e preserva os anteriores. `sonic3k.asm:177010@73de97c`, `sonic3k.asm:177386@73de97c`.

| Medida para reproduzir os ataques | Valor ou localização na ROM | Fonte |
|---|---|---|
| Intervalo entre ativações de segmentos vizinhos | 4 quadros, da boca para fora (espera inicial igual ao dobro da diferença entre o último subtipo e o do segmento) | `sonic3k.asm:137189@73de97c`, `sonic3k.asm:137956@73de97c`, `sonic3k.asm:177034@73de97c` |
| Distância inicial da ponta livre | 96 px horizontais a partir do centro, no sentido do disparo | `sonic3k.asm:137248@73de97c` |
| Deslocamento da ponta durante a animação | O quadro novo seleciona o avanço na tabela em `$068A18`. Quadros repetidos entre atualizações conservam a posição. | `sonic3k.asm:137262@73de97c`, `sonic3k.asm:137278@73de97c` |
| Defasagem de abertura dos lançadores adjacentes | 16 quadros | `sonic3k.asm:137728@73de97c`, `sonic3k.asm:137734@73de97c` |
| Defasagem adicional antes da queda dos mísseis de combate de lançadores adjacentes | 32 quadros | `sonic3k.asm:137561@73de97c`, `sonic3k.asm:137742@73de97c`, `sonic3k.asm:137773@73de97c` |
| Seleção de coluna | Cada lançador percorre quatro grupos ciclicamente. O índice do lançador escolhe a coluna dentro do grupo. Usar a ordem da ROM para o lado atual, somando à câmera o X da coluna selecionada. | `sonic3k.asm:137748@73de97c`, `sonic3k.asm:137762@73de97c`, `sonic3k.asm:137777@73de97c`, `sonic3k.asm:137812@73de97c` |
| Intervalo entre explosões vizinhas na ordem de ativação do impacto | 4 quadros, do último subtipo ao primeiro. Cada filho conserva sua posição e expira com a animação. | `sonic3k.asm:137625@73de97c`, `sonic3k.asm:137191@73de97c`, `sonic3k.asm:137633@73de97c`, `sonic3k.asm:137970@73de97c` |

As caixas abaixo dão **semilargura × semialtura**, em torno do centro de cada objeto. O tamanho de desenho serve à exibição. Para contato, o jogo usa a forma selecionada pelo atributo de colisão e o retângulo ativo do jogador. A classe decide entre atacar um inimigo e sofrer dano ao tocar um perigo. `sonic3k.asm:176993@73de97c`, `sonic3k.asm:20678@73de97c`, `sonic3k.asm:20710@73de97c`, `sonic3k.asm:20809@73de97c`.

| Alvo | Meias dimensões | Resultado do contato e fonte |
|---|---|---|
| Corpo | 24 × 24 px | Aceita ataques. O contato comum aciona o dano ao jogador. `sonic3k.asm:137879@73de97c`, `sonic3k.asm:20765@73de97c`, `sonic3k.asm:20913@73de97c`. |
| Escape sob o corpo | 24 × 4 px | Faixa perigosa, centrada 32 px abaixo da nave. Aceita imunidade do escudo de fogo. Perde o contato quando o pai é derrotado. `sonic3k.asm:137920@73de97c`, `sonic3k.asm:137883@73de97c`, `sonic3k.asm:20778@73de97c`, `sonic3k.asm:136964@73de97c`, `sonic3k.asm:136974@73de97c`. |
| Segmento ou ponta do jato | 8 × 8 px | Perigo com imunidade do escudo de fogo. Os segmentos entram na lista de contatos durante a animação ativa. A ponta tem seu próprio ciclo. `sonic3k.asm:137187@73de97c`, `sonic3k.asm:137210@73de97c`, `sonic3k.asm:137228@73de97c`, `sonic3k.asm:137909@73de97c`, `sonic3k.asm:20761@73de97c`. |
| Míssil de combate | 4 × 4 px | Perigo próprio ao longo do voo. O raio vertical usado para procurar o piso é de 8 px. `sonic3k.asm:137520@73de97c`, `sonic3k.asm:137544@73de97c`, `sonic3k.asm:137899@73de97c`, `sonic3k.asm:20774@73de97c`. |
| Explosão de impacto | 8 × 8 px | Perigosa durante a animação se o projétil de origem tinha colisão ativa. `sonic3k.asm:137616@73de97c`, `sonic3k.asm:137639@73de97c`, `sonic3k.asm:137904@73de97c`, `sonic3k.asm:20773@73de97c`. |

Um ataque válido ao corpo desconta um ponto, desativa de imediato a caixa do corpo e inverte as velocidades X, Y e de solo do atacante. Contam a invencibilidade, a animação de rolagem ou spin dash, o planeio ou deslizamento de Knuckles e, para Tails voando fora da água, o contato pelo setor das caudas. Knuckles atingindo em planeio passa a cair. O escudo de fogo protege contra os objetos que declaram essa reação, como o escape e o jato. `sonic3k.asm:20913@73de97c`, `sonic3k.asm:20929@73de97c`, `sonic3k.asm:20945@73de97c`, `sonic3k.asm:20960@73de97c`, `sonic3k.asm:21039@73de97c`, `sonic3k.constants.asm:188@73de97c`.

Em acerto não letal, soa `sfx_BossHit` uma vez. Por **32 atualizações** do chefe, quatro entradas de sua linha de paleta alternam a cada quadro entre cores claras e as cores de recuperação, começando pelas claras. O movimento prossegue. No fim, o corpo recupera a classe de contato salva. Isso vale também quando dois jogadores alcançam o corpo na mesma janela. O acerto letal segue diretamente para a derrota. `sonic3k.asm:20696@73de97c`, `sonic3k.asm:20952@73de97c`, `sonic3k.asm:137826@73de97c`, `sonic3k.asm:137838@73de97c`, `sonic3k.asm:137870@73de97c`.

## Arte e animação

O carregamento usa **PLC** (lista de padrões gráficos) para descomprimir em Nemesis os tiles da nave, da formação distante, do fogo e das explosões em posições fixas da memória de vídeo. Os quadros de mapeamento selecionam peças desses tiles residentes. O corpo e os acessórios funcionam sem DPLC por quadro. A placa de fim de ato, criada depois, usa DPLC próprio. `sonic3k.asm:137310@73de97c`, `sonic3k.asm:200032@73de97c`, `sonic3k.asm:137875@73de97c`, `sonic3k.asm:176192@73de97c`. Ver também [descompressão Nemesis](../compression/nemesis.md).

| Recurso na ROM do usuário | Início na imagem combinada | Fonte |
|---|---|---|
| Arte Nemesis da nave | `$364BF2` | `Split/s3.txt:160@73de97c`, `Lockon S3/LockOn Data.asm:884@73de97c` |
| Arte Nemesis das naves distantes | `$3671A2` | `Split/s3.txt:161@73de97c`, `Lockon S3/LockOn Data.asm:890@73de97c` |
| Arte Nemesis de fogo | `$37FB50` | `Split/s3.txt:175@73de97c`, `Lockon S3/LockOn Data.asm:1037@73de97c` |
| Arte da explosão compartilhada | `$0D73CE` | `Split/sk.txt:326@73de97c` |
| Paleta inicial do chefe | `$06917C` | `Split/sk.txt:114@73de97c`, `sonic3k.asm:138052@73de97c` |
| Mapeamento da nave e acessórios | `$3624D0` | `Lockon S3/LockOn Pointers.asm:462@73de97c`, `Levels/AIZ/Misc Object Data/Map - Miniboss.asm:1@73de97c` |
| Mapeamento da formação distante | `$3625EA` | `Lockon S3/LockOn Pointers.asm:463@73de97c`, `Levels/AIZ/Misc Object Data/Map - Miniboss Small.asm:1@73de97c` |
| Mapeamento das chamas | `$36165C` | `Lockon S3/LockOn Pointers.asm:444@73de97c`, `Levels/AIZ/Misc Object Data/Map - Miniboss Flame.asm:1@73de97c` |

[dedução] Os endereços da metade Sonic 3 foram calculados pela soma dos tamanhos em `Lockon S3/LockOn Pointers.asm:386@73de97c` até cada símbolo e cruzados com os inícios dos quadros ou os deslocamentos em `Split/s3.txt`. A base da metade está em `sonic3k.asm:203825@73de97c`. As conversões de base foram feitas por ferramenta. Os destinos em tiles e a prioridade de cada componente estão em `sonic3k.constants.asm:1195@73de97c`, `sonic3k.constants.asm:1199@73de97c`, `sonic3k.constants.asm:1200@73de97c`, `sonic3k.constants.asm:1423@73de97c` e `sonic3k.asm:137875@73de97c`.

O casco conserva o quadro base. O movimento aparente do motor vem de um filho inferior que alterna dois quadros a cada duas atualizações. A peça lateral acompanha a orientação do corpo. Os lançadores dorsais têm animações separadas para abrir, sustentar a abertura, mostrar o clarão e fechar. O míssil tem seu próprio ciclo de dois quadros. As chamas e explosões avançam por quadros de durações diferentes. A máquina de estados anima o escape e os lançadores. A peça lateral permanece no mesmo quadro durante o voo. Ler da ROM os mapeamentos, os deslocamentos dos filhos e as durações. `sonic3k.asm:136964@73de97c`, `sonic3k.asm:136986@73de97c`, `sonic3k.asm:137038@73de97c`, `sonic3k.asm:137089@73de97c`, `sonic3k.asm:137130@73de97c`, `sonic3k.asm:138000@73de97c`, `sonic3k.asm:138014@73de97c`, `sonic3k.asm:138032@73de97c`, `sonic3k.asm:177428@73de97c`, `sonic3k.asm:177652@73de97c`.

## Derrota e passagem ao Ato 2

1. O sexto acerto zera a vida e marca a derrota. O corpo fica sem contato e sem velocidade nos dois eixos. O cronômetro do HUD para e o jogo acrescenta 1.000 pontos à pontuação exibida, sujeito ao teto normal. A nave permanece na posição do último acerto durante a primeira espera. `sonic3k.asm:20952@73de97c`, `sonic3k.asm:137857@73de97c`, `sonic3k.asm:180900@73de97c`, `sonic3k.asm:17681@73de97c`, `sonic3k.asm:179742@73de97c`.
2. Um emissor tenta criar até 31 explosões, espaçadas por três atualizações e distribuídas em torno do ponto da derrota. Cada posição usa o gerador aleatório, com deslocamento em cada eixo entre −32 e +31 px. As explosões da derrota são visuais, com som próprio. Se faltarem vagas, pode faltar parte do efeito. `sonic3k.asm:137862@73de97c`, `sonic3k.asm:176745@73de97c`, `sonic3k.asm:176801@73de97c`, `sonic3k.asm:176883@73de97c`, `sonic3k.asm:176841@73de97c`, `sonic3k.asm:176931@73de97c`, `sonic3k.asm:176957@73de97c`.
3. Após 64 atualizações de espera, o corpo se transforma no controlador de fim de ato, pede o retorno gradual da música e solta quatro detritos. São as peças que caem, piscam e somem ao sair da área visível. A fuga horizontal da nave pertence à apresentação. O encerramento desta batalha mostra a destruição do veículo e segue para a placa, sem uma fuga individual de Eggman. `sonic3k.asm:180909@73de97c`, `sonic3k.asm:179742@73de97c`, `sonic3k.asm:137455@73de97c`, `sonic3k.asm:137715@73de97c`, `sonic3k.asm:137990@73de97c`, `sonic3k.asm:179081@73de97c`.
4. Após mais 120 quadros, o controlador libera `Boss_flag`, cria a placa e restaura os recursos da floresta queimada. A placa cai, pode ser rebatida e, depois de assentar com o jogador no chão, dá lugar aos resultados. O fim dos resultados atualiza o ato aparente, limpa o checkpoint e apresenta o título do Ato 2. O controlador devolve os controles e aplica os limites de câmera do novo ato após o cartão. `sonic3k.asm:180463@73de97c`, `sonic3k.asm:180483@73de97c`, `sonic3k.asm:176654@73de97c`, `sonic3k.asm:176235@73de97c`, `sonic3k.asm:176289@73de97c`, `sonic3k.asm:176321@73de97c`, `sonic3k.asm:62749@73de97c`, `sonic3k.asm:180497@73de97c`, `sonic3k.asm:180666@73de97c`.

## Áudio

| Quando | Pedido | Fonte |
|---|---|---|
| Trava de câmera, saída da apresentação e retorno pós-derrota | `cmd_FadeOut` (`$E1`). A restauração consulta o ato aparente e o estado de invencibilidade. | `sonic3k.asm:136844@73de97c`, `sonic3k.asm:136934@73de97c`, `sonic3k.asm:180396@73de97c`, `sonic3k.asm:180426@73de97c`, `sonic3k.constants.asm:1447@73de97c` |
| Início da descida nos dois encontros | `mus_Miniboss` (`$2E`), também gravado como música corrente. Na combinada, o driver encaminha esse pedido à música de minichefe de Sonic & Knuckles. O identificador `$28` seleciona a música de continuação. | `sonic3k.asm:136866@73de97c`, `sonic3k.asm:137337@73de97c`, `sonic3k.constants.asm:1508@73de97c`, `sonic3k.constants.asm:1502@73de97c`, `sonic3k.asm:27@73de97c`, `Sound/Z80 Sound Driver.asm:4600@73de97c` |
| Lançamento dorsal | `sfx_Projectile` (`$4D`) | `sonic3k.asm:137128@73de97c`, `sonic3k.constants.asm:1547@73de97c` |
| Retorno do projétil visual da apresentação | `sfx_MissileThrow` (`$51`) | `sonic3k.asm:137153@73de97c`, `sonic3k.constants.asm:1551@73de97c` |
| Impacto do míssil no terreno | `sfx_MissileExplode` (`$4E`) | `sonic3k.asm:137590@73de97c`, `sonic3k.constants.asm:1548@73de97c` |
| Rajada horizontal | `sfx_FlamethrowerQuiet` (`$4F`) | `sonic3k.asm:137368@73de97c`, `sonic3k.constants.asm:1549@73de97c` |
| Acerto que deixa vida | `sfx_BossHit` (`$6E`) | `sonic3k.asm:137834@73de97c`, `sonic3k.constants.asm:1580@73de97c` |
| Explosões do emissor | `sfx_Explode` (`$B4`) | `sonic3k.asm:176919@73de97c`, `sonic3k.asm:176931@73de97c`, `sonic3k.constants.asm:1650@73de97c` |
| Queda da placa | `sfx_Signpost` (`$B8`) | `sonic3k.asm:176229@73de97c`, `sonic3k.constants.asm:1654@73de97c` |
| Resultados do ato | `mus_GotThroughAct` (`$29`) | `sonic3k.asm:62670@73de97c`, `sonic3k.constants.asm:1503@73de97c` |

## Verificação e casos de borda

Casos sintéticos derivados das regras acima, com entradas inventadas para observar o primeiro quadro divergente.

| Situação | Resultado esperado |
|---|---|
| A câmera de Sonic está 1 px antes da trava e avança 1 px | No primeiro quadro a nave espera. No segundo, os limites horizontais coincidem e começa o fade. |
| A descida começa em Y = 700 px, livre de ataques | Após os 176 deslocamentos, Y = 876 px. A oscilação produz seu primeiro deslocamento no quadro seguinte. |
| A oscilação começa com Y inteiro e velocidade inicial positiva | O primeiro passo soma 176/256 px a Y, inclusive à parte fracionária. |
| Dois jogadores em ataque tocam o casco com 2 HP na mesma janela | O primeiro rebate, o chefe fica com 1 HP e o segundo contato encontra a caixa desativada. Ao completar 32 atualizações de reação, o próximo ataque válido pode derrotá-lo. |
| Um jogador protegido pelo escudo de fogo atravessa apenas a faixa de escape | Conserva o escudo e os anéis. A vida do chefe permanece igual. |
| Um míssil desce sobre o piso com espaço para todos os filhos | O projétil some e o impacto da luta deixa sete explosões temporárias. Na apresentação, o mesmo tipo de impacto tem colisão inativa. |
| O último golpe ocorre com a nave subindo ou atravessando a arena | O casco para nos dois eixos. O tempo do ato congela, e as explosões, os detritos e a placa seguem a partir desse ponto. |

**Replay pendente.** Em uma passagem com Sonic, registrar a câmera no incêndio, os atos interno e aparente, o primeiro disparo, a virada da nave e os contatos até a placa. Em outra com Knuckles, deixar cair uma salva antes de derrotá-la. Comparar quadro a quadro posição fracionária, HP, contato de cada filho, paleta e pedidos de áudio. A posição exata do registro de apresentação no layout deve ser lida da ROM do usuário. A comparação com a ROM e a aprovação da Gerente de Engenharia estão pendentes. O texto também localiza as entradas equivalentes do cartucho Sonic 3 em `s3.asm:82396@73de97c` e `s3.asm:82883@73de97c`. Esse cartucho tem condição própria para os lançadores dorsais em `s3.asm:82947@73de97c`.
