# Sprites e paletas de Knuckles normal

| Campo | Referência |
|---|---|
| Status e autoria | Especificada. Analista de Disassembly, 2026-12-01. |
| Entradas | ROM combinada S3&K do jogador, animação, quadro de mapeamento, rumo, inércia, lado do olhar, ângulo do piso, zona e ato. [Física de Knuckles](knuckles.md). |
| Saídas | Peças posicionadas em torno do centro, tiles do quadro em ordem de carga e cores da linha 0. A atualização normal chama a animação antes da lista de carga. `sonic3k.asm:30486-30501@73de97c`, `sonic3k.asm:33069-33104@73de97c`, `sonic3k.asm:33269-33305@73de97c` |
| Variante | Knuckles solo na fase. A seleção do personagem aponta para o mapeamento normal e para a paleta própria. As formas Super e Hyper ficam para uma fase futura. `sonic3k.asm:7692-7699@73de97c`, `sonic3k.asm:30389-30406@73de97c` |

## Onde ler na ROM

Os endereços contam bytes desde o início da [imagem combinada](../rom/combined-map.md). Todos os recursos abaixo estão na primeira metade, correspondente a Sonic & Knuckles. Cada intervalo inclui o início e exclui o fim. Ler o conteúdo em tempo de execução.

| Recurso | Início | Fim exclusivo | Conteúdo e fonte |
|---|---:|---:|---|
| Arte do corpo | `$1200E0` | `$140060` | 4.092 tiles sem compressão. Uma única base atende a todos os quadros. `Split/sk.txt:285@73de97c`, `sonic3k.asm:201530-201532@73de97c`, `sonic3k.asm:33279-33297@73de97c` |
| Mapeamentos | `$14A8D6` | `$14BD0A` | 251 offsets relativos à base, seguidos das listas de peças. A primeira lista está em `$14AACC`. `sonic3k.asm:201549-201552@73de97c`, `General/Sprites/Knuckles/Map - Knuckles.asm:2-255@73de97c` |
| Listas de carga dinâmica de tiles (DPLC) | `$14BD0A` | `$14C652` | 251 offsets relativos à **própria** base. A primeira lista está em `$14BF00`. `General/Sprites/Knuckles/DPLC - Knuckles.asm:2-255@73de97c`, `sonic3k.asm:33279-33290@73de97c`, `Split/sk.txt:425@73de97c` |
| Animações | `$017EF4` | `$01810E` | 37 offsets por ID, de 0 a `$24`, e seus roteiros. O ID é a chave mesmo quando um roteiro aparece fora de ordem na ROM. `sonic3k.asm:33069-33084@73de97c`, `sonic3k.asm:33263-33271@73de97c`, `General/Sprites/Knuckles/Anim - Knuckles.asm:1-87@73de97c` |
| Poses ao virar no planeio | `$016FEE` | `$016FF6` | Oito setores de rumo. `sonic3k.asm:31607-31632@73de97c` |
| Subida da borda | `$016F3E` | `$016F4E` | Quatro registros. Cada um dá quadro, deslocamentos X e Y com sinal e temporizador, um byte por campo. `sonic3k.asm:31507-31549@73de97c` |
| Paleta normal | `$0A8AFC` | `$0A8B1C` | 16 cores, selecionadas pelo ID 5. `Split/sk.txt:162@73de97c`, `Levels/Misc/Palette pointers.asm:14@73de97c`, `sonic3k.asm:200672-200674@73de97c` |
| Água de Angel Island 1 | `$0A8C9C` | `$0A8D1C` | Paleta de 64 cores antes do ajuste de Knuckles. `Split/sk.txt:167@73de97c`, `Levels/Misc/Palette pointers.asm:52@73de97c` |
| Água de Angel Island 2 | `$0A8D1C` | `$0A8D9C` | Base do segundo ato quando há água. `Split/sk.txt:168@73de97c`, `Levels/Misc/Palette pointers.asm:53@73de97c`, `sonic3k.asm:9853-9862@73de97c` |
| Ajuste subaquático de Knuckles | `$007A4A` | `$007A74` | Sete grupos de três cores, indexados pela zona. `Split/sk.txt:39@73de97c`, `sonic3k.asm:9898-9924@73de97c` |

**Conferência local em 2026-12-01.** Leitura da ROM de 4.194.304 bytes, com SHA-1 `88d6499d874dcb5721ff58d76fe1b9af811192e3` na metade S&K. Os mapeamentos (5.172 bytes), as DPLC (2.376 bytes) e as animações (538 bytes) coincidiram integralmente com as respectivas estruturas do clone em uma única posição da imagem para cada recurso. Os ponteiros de arte, mapeamentos e DPLC lidos em `$018136`, `$0164C8` e `$018124` confirmaram as bases acima. O diretório de paletas confirmou o endereço da paleta de Knuckles e os dois endereços de água. A referência relativa da rotina de água confirmou o endereço do ajuste. `sonic3k.asm:30395@73de97c`, `sonic3k.asm:33279-33286@73de97c`, `sonic3k.asm:9906-9917@73de97c`, `Levels/Misc/Palette pointers.asm:3-14@73de97c`, `Levels/Misc/Palette pointers.asm:52-53@73de97c`. [Identificação da metade S&K](../rom/combined-map.md).

## Montagem do quadro

O quadro de mapeamento, de 0 a 250, serve de chave para as duas listas. Cada offset ocupa uma palavra de 16 bits big-endian na posição correspondente ao dobro da chave. Some-o ao começo do respectivo diretório. Cada lista começa com uma palavra que dá a quantidade de entradas. O quadro zero tem ambas as contagens zeradas. Se o quadro se repete, a arte já carregada pode ser reutilizada mesmo que a posição do jogador mude. `General/Sprites/Knuckles/Map - Knuckles.asm:2-255@73de97c`, `General/Sprites/Knuckles/DPLC - Knuckles.asm:2-255@73de97c`, `sonic3k.asm:33269-33286@73de97c`.

Cada entrada DPLC ocupa dois bytes. Os 12 bits inferiores selecionam o primeiro tile na arte. O comprimento da faixa, em tiles, é o valor dos quatro bits superiores mais um. O destino começa no tile `$0680` da memória de vídeo (endereço em bytes `$D000`) e avança pelo comprimento de cada faixa na ordem de leitura. Cada tile de 8 × 8 ocupa 32 bytes, com o pixel esquerdo no nibble alto. `sonic3k.constants.asm:1431@73de97c`, `sonic3k.asm:33277-33302@73de97c`. [Formato dos tiles](sprites.md), [referência de vídeo, linha 200](../../research/hardware.md).

Cada peça ocupa seis bytes: Y relativo com sinal, tamanho, palavra de atributos e X relativo de 16 bits com sinal. O tamanho codifica largura nos bits 2–3 e altura nos bits 0–1, ambas em tiles e com valor mínimo 1. O índice de tile nos 11 bits baixos dos atributos é relativo ao **banco montado** pela DPLC. Os demais bits especificam espelhamento horizontal e vertical, linha de paleta e prioridade. Dentro de uma peça os tiles preenchem as colunas de cima para baixo. Ao espelhar o corpo, espelhe também a origem da peça em torno do centro, descontando sua largura ou altura, e combine a inversão com a da própria peça. `General/Sprites/Knuckles/Map - Knuckles.asm:254-260@73de97c`, `sonic3k.asm:30395-30399@73de97c`, `sonic3k.asm:30490-30501@73de97c`. [Composição de peças e espelhamento](sprites.md).

Na varredura dos 251 quadros da ROM, o maior carregamento usou 29 tiles, a maior composição teve cinco peças e todas as peças couberam no carregamento de seu quadro. `sonic3k.asm:201549-201552@73de97c`, `sonic3k.asm:33279-33302@73de97c`.

## Ordem das poses

O ID de animação escolhe um roteiro. O quadro de mapeamento escolhe a imagem. Nos roteiros temporizados, uma troca de ID reinicia o passo e o relógio. Um atraso de valor *n* exibe a pose por *n* + 1 quadros. Entre os comandos de fim, `$FF` reinicia, `$FE` recua o número de passos indicado no byte seguinte e `$FD` seleciona outro ID. Esses significados valem no corpo do roteiro. No primeiro byte, os valores especiais selecionam o cálculo de cadência pelo movimento. `sonic3k.asm:33069-33142@73de97c`, `sonic3k.asm:33214-33259@73de97c`.

| Ação | Ordem e cadência |
|---|---|
| Planar e virar | O rumo, arredondado para o setor de 32 unidades mais próximo (empate avança), escolhe a pose em cada atualização. À direita o quadro é `$C0`. No giro em direção à esquerda passam as três poses seguintes em ordem crescente. No extremo esquerdo a imagem visível volta a ser `$C0`, espelhada. Na segunda metade da volta, as três poses intermediárias aparecem em ordem decrescente. O ID `$20` acompanha o planeio. `sonic3k.asm:31600-31633@73de97c` |
| Soltar e deslizar | No ar, o ID `$21` passa de `$CA` a `$CB` e sustenta a última pose. Perder uma pegada já começa em `$CB`. O contato de barriga no chão usa `$CC`. Ao levantar do deslizamento aparece `$CD` antes da locomoção. O pouso após a queda usa `$9C`. `sonic3k.asm:30748-30769@73de97c`, `sonic3k.asm:30794-30806@73de97c`, `sonic3k.asm:30977-30981@73de97c`, `sonic3k.asm:31024-31029@73de97c`, `sonic3k.asm:31489-31499@73de97c`, `General/Sprites/Knuckles/Anim - Knuckles.asm:81-84@73de97c` |
| Agarrar e escalar | A pegada começa em `$B7`. Ao subir, o ciclo percorre até `$BC` em ordem crescente. Ao descer, percorre o mesmo intervalo no sentido inverso, com retorno circular. Avança uma pose a cada quatro quadros de movimento. No original, ao largar o direcional na parede, a distância ao piso pode fazer reaparecer a primeira pose. A alternativa `FixBugs` preserva a pausa. `sonic3k.asm:30855-30866@73de97c`, `sonic3k.asm:31296-31306@73de97c`, `sonic3k.asm:31383-31448@73de97c` |
| Transpor a borda | O roteiro próprio começa em `$BD` e passa pelas duas poses seguintes. Cada registro aplica seus deslocamentos uma única vez. A última posição física já vale ao entrar em espera, que substitui a última pose no mesmo quadro. O sinal de X acompanha a face da parede e o de Y acompanha a gravidade. `sonic3k.asm:31477-31486@73de97c`, `sonic3k.asm:31507-31549@73de97c`, `sonic3k.asm:31572-31592@73de97c` |
| Pular e rolar | Pulo em pé e salto da parede selecionam bola, ID 2. A rolagem no chão usa o mesmo ciclo visual. A partir de 6 px/quadro de inércia em módulo, o leitor troca do roteiro 2 para o 3. Ambos intercalam a pose `$9A` antes de cada uma de quatro poses consecutivas, de `$96` a `$99`, e então repetem. Para obter o atraso, subtraia o módulo da inércia em px/quadro de 4, descarte a fração e use zero se o resultado for negativo. `sonic3k.asm:23293-23302@73de97c`, `sonic3k.asm:31454-31471@73de97c`, `sonic3k.asm:32517-32525@73de97c`, `sonic3k.asm:33214-33240@73de97c`, `General/Sprites/Knuckles/Anim - Knuckles.asm:41-42@73de97c` |
| Empurrar | O contato de empurrão durante a locomoção escolhe o roteiro 4. As quatro poses consecutivas de `$CE` a `$D1` repetem em ordem crescente. O atraso é a parte inteira de 8 menos o módulo da inércia em px/quadro, com mínimo zero. `sonic3k.asm:33160-33168@73de97c`, `sonic3k.asm:33243-33259@73de97c`, `General/Sprites/Knuckles/Anim - Knuckles.asm:43@73de97c` |
| Esperar | Parado em piso plano, o ID 5 começa em `$56` e mantém essa imagem por 300 quadros (50 passos de seis). Depois alterna `$D2` e `$D3` em grupos, pausa em `$D4` e passa à sequência de espera longa a partir de `$D7`. No fim repete o roteiro inteiro. Ler as repetições da ROM preserva a duração de cada gesto. `sonic3k.asm:31831-31842@73de97c`, `sonic3k.asm:33089-33113@73de97c`, `General/Sprites/Knuckles/Anim - Knuckles.asm:44-51@73de97c` |

## Paleta acima e abaixo da água

Em seco, carregar as 16 cores de Knuckles na linha 0. Cada cor ocupa uma palavra big-endian com três bits úteis por componente. O índice de pixel zero é transparente no sprite. `sonic3k.asm:7692-7699@73de97c`, `Levels/Misc/Palette pointers.asm:3-14@73de97c`. [Formato de cores do Mega Drive, linha 201](../../research/hardware.md).

Na água, partir da paleta subaquática da zona e do ato. No modo 3, o grupo de Knuckles começa em `$007A4A` mais seis bytes por índice de zona, a partir de zero. Substituir as cores **2, 3 e 4 da linha 0** nas cópias subaquáticas ativa e alvo. Os dois atos de Angel Island usam o mesmo grupo de seis bytes sobre bases de ato diferentes. A troca visível segue a linha d'água na tela. Quando só parte do sprite está submersa, a faixa seca conserva a paleta normal e a faixa molhada segue a troca por linha da fase. `sonic3k.asm:9853-9918@73de97c`, `sonic3k.asm:617-632@73de97c`, `sonic3k.asm:9351-9368@73de97c`. [Troca de paleta em Angel Island](../level/aiz1-water-palette-split.md).

## Verificações sintéticas

- Dê a duas faixas DPLC tamanhos de dois e três tiles. Uma peça que comece no tile local 2 usa o primeiro tile da segunda faixa. Mudar apenas o lado do olhar preserva o carregamento. `sonic3k.asm:33273-33302@73de97c`.
- Comece no rumo 0 e avance por um meio giro. A pose inicial e a final usam o mesmo quadro e lados opostos. Comece depois em `$B7` com a pegada recém-feita e desça por quatro quadros. A pose esperada é `$BC`. `sonic3k.asm:31600-31632@73de97c`, `sonic3k.asm:30859-30866@73de97c`, `sonic3k.asm:31424-31444@73de97c`.
- Use índices de cor distintos em uma paleta de teste e escolha a zona 1. A origem do grupo avança seis bytes. Somente as três entradas previstas mudam nas duas cópias de água. `sonic3k.asm:9906-9918@73de97c`.
