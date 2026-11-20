# Ghost, husky jogável

![Atlas jogável do Ghost em preto e branco com tênis vermelhos](../../../../content/characters/ghost/ghost-normal.png)

O Ghost tem orelhas triangulares pretas, dorso preto, máscara branca no focinho, peito e barriga brancos, cauda curva de ponta branca e tênis vermelhos. A arte de jogo contém **63 quadros em 21 animações**. A pose de respiração ocupa de 26 a 28 px de largura e de 40 a 41 px de altura visível. A forma enrolada cabe em 32 × 32 px. Todos os desenhos olham para a direita.

| Material | Uso |
|---|---|
| [Prancha de poses local](../../../../.scratch/characters/ghost/ghost-pose-guide.png) | Revisão visual. O número sob cada desenho é o sufixo do quadro no catálogo. Os materiais de autoria e as referências ficam em `.scratch/characters/ghost/` na estação de trabalho. |
| [Atlas normal](../../../../content/characters/ghost/ghost-normal.png) · [alternativo](../../../../.scratch/characters/ghost/ghost-alternate.png) · [super](../../../../.scratch/characters/ghost/ghost-super.png) | Três PNGs indexados de 512 × 448 px. As coordenadas e os índices de pixel são idênticos. |
| [Manifesto](ghost.json) | Retângulos, âncoras, peças, cargas de tiles, cores, sequências e duração de cada pose. |
| [Banco de arte](../../../../.scratch/characters/ghost/ghost.4bpp) | 1.360 tiles de 8 × 8 px, 43.520 bytes sem cabeçalho ou compressão. Uma cópia atende às três paletas. |

## Leitura das referências e direção de desenho

A folha do Ghost mede 765 × 1.024 px. As faixas abaixo identificam as poses no pôster, em coordenadas Y a partir do topo. A folha de Sonic/Super Sonic mede 1.174 × 681 px e orientou a leitura da ação em escala pequena, em especial a passagem de uma silhueta alta para uma bola compacta. Todos os pixels dos quadros do Ghost vêm da folha do husky. A revisão de contraste remapeou o pelo a partir da luminância da folha, isolou as cores da água e dos tênis e redesenhou a máscara escura das duas poses Super. A seleção de contatos, a cadência, os encaixes e as cores indexadas são decisões de arte desta edição, preparada com auxílio de IA em 20/11/2026. [Referência do Ghost](../../../../.scratch/characters/ghost/ghost-spritesheet.jpg) · [Referência de proporções e poses](../../../../.scratch/characters/ghost/sonic-supersonic-reference.jpg)

| Faixa do pôster | Leitura e aplicação no atlas |
|---|---|
| Y 124–212 · respiração e espera | Em `idle`, manter as duas solas na mesma altura enquanto peito e orelhas oscilam. Em `wait`, o pescoço avança em dois tempos, sustenta a inclinação e recolhe. A ponta branca da cauda deixa o arco legível. |
| Y 233–367 · caminhada e corrida | `walk` apresenta a troca de apoio e o braço contrário à perna. Em `run`, intercalar passada aberta com recolhimento do pé. A fileira inferior contém estudos de pernas e cauda. Três deles completam `run-02`, `run-04` e `run-06`. A passada alta à direita foi reduzida para manter a cabeça na escala do ciclo. |
| Y 389–452 · rolar e pular | `spin` tem dez desenhos. O focinho, a faixa branca e o tênis alternam de quadrante. No ar ou no chão, usar o mesmo eixo de rotação. |
| Y 483–544 · Spin Dash | `dash-01/02` comprimem o tronco contra as patas, com o focinho visível. Em `dash-03/04` a cauda fecha o círculo e surge o rastro frio. Os dois últimos quadros sustentam a carga. |
| Y 567–653 · beirada, frenagem e parede | `balance` abre os braços e muda a expressão. `skid` inclina o tronco contra o movimento, `stop` recupera a vertical. `push` alterna o ombro baixo e a postura ereta, com a palma no plano da parede. As plataformas, a parede e o jato de poeira do pôster ficam a cargo do cenário e dos efeitos. |
| Y 677–741 · dano, queda e derrota | `hurt` abre os olhos, acusa o impacto e encolhe o corpo. `fall` reúne a pose curvada e a que projeta as solas à frente. A pose de focinho no chão fecha `death`. Essa associação distingue o personagem atingido daquele que já caiu. |
| Y 750–880 · apoios, água e poses aéreas | Em `rope` e `zipline` as duas mãos fecham sobre o apoio vertical. Em `hang`, o braço de cima sustenta o peso e as pernas ficam suspensas. O atlas conserva o trecho preso às luvas. Em `swim`, a linha d’água corta o peito e as bolhas acompanham a braçada. `leap` estende a silhueta após a saída da água e `cheer` abre os dois braços. |
| Y 838–943 · prancha e Super Ghost | `board` inclui a prancha vermelha em duas inclinações. Em `super`, as botas continuam vermelhas e a aura é parte do contorno. A primeira pose tem luz amarela, a segunda tem luz de gelo. Usar a paleta super também nos ciclos comuns enquanto a forma estiver ativa. |
| Y 944–1016 · amostras de cor | A referência apresenta blocos de cor em fundo preto. A tabela CRAM abaixo fixa três rampas para o material jogável. O JPEG serviu para escolher famílias de cores e não preserva valores originais de CRAM. |

Ao redesenhar, comece pelo contato e pelo eixo do corpo. Desenhe a máscara clara até o focinho, reserve o valor mais escuro para as orelhas, o nariz e a divisão das pernas. Preserve um recorte de fundo entre a cauda e a nuca. No giro, mantenha uma mancha clara de face e uma de sola para indicar a fase. Na exportação, use pixels inteiros, índice zero no exterior e escala inteira por vizinho mais próximo.

## Reprodução e âncoras

O manifesto usa `id` estável por quadro e `animations` por ação. Cada passo informa `frame` e `ticks`, em unidades nominais de 1/60 s para prévia. O estado de jogo decide a entrada e a saída. `loop` retorna ao primeiro passo, `hold` sustenta a pose e `once` percorre a sequência uma vez e conserva a última pose até a transição. Em `introLoop`, tocar a introdução uma vez e voltar ao índice `loopFrom`, contado a partir de zero. No Spin Dash, esse índice vale 2.

- **No chão**, alinhar `feet` à base de apoio. O X é a projeção do eixo de apoio do personagem, o Y é a borda imediatamente após a última linha de sola. Em posições eretas, inclusive caminhar e correr, a distância vertical entre `feet` e `center` é 19 px. No Spin Dash agachado ela é 14 px.
- **Em voo**, alinhar `center` ao centro lógico do personagem. Quando `feetRole` vale `free`, `feet` aponta para a região dos calçados na pose. Com `virtual`, o apoio acompanha a borda inferior nominal da bola, mesmo quando o tênis está acima do eixo.
- **No cenário**, usar `grip` para prender a mão na corda, no puxador ou na barra. Ao empurrar, alinhar somente o X de `grip` à parede e o Y de `feet` ao piso. Na prancha, `feet` fica nas botas e `boardContact` marca a base da prancha sob o corpo. Água, aura e rastro podem ultrapassar o corpo. Esses pontos posicionam o desenho e não definem as dimensões da caixa física.
- **Ao espelhar**, operar no retângulo local de largura `W`. Um pixel na coluna `x` vai para `W − 1 − x`. Uma âncora geométrica de borda vai para `W − x` e conserva Y. Uma peça com deslocamento horizontal `dx` relativo ao centro passa a `−dx − 8 × wTiles`, com inversão horizontal dos seus pixels.

## Paletas do Mega Drive

Cada linha usa 16 entradas, com transparência no índice 0 e quinze tintas. A mesma posição mantém sua função nas três variações. A linha **normal** usa preto puro e vinco escuro no dorso e nas orelhas (0x0000 e 0x0222), branco e sombra clara no focinho, peito, patas e cauda (0x0EEE e 0x0CCC). O vermelho principal do tênis é 0x000E. O alfa distingue o preto opaco do fundo transparente. Os pixels do pelo comum usam os índices 1, 2, 6 e 7. Os acentos frios ficam no rastro, na água e na aura. A **alternativa** esfria o pelo com petróleo e ciano. A **super** mantém capuz e nariz escuros e colore os brilhos da transformação em amarelo ou azul. O manifesto guarda palavras CRAM. As três linhas são alternativas para a linha de paleta atribuída ao personagem na cena. [Pesquisa de hardware, linhas 199–202](../../../research/hardware.md#L199) · [Formato de tiles e paletas, consulta em 20/11/2026](https://www.plutiedev.com/tiles-and-palettes)

Cada célula da tabela apresenta **BGR9 compacto / palavra CRAM** em hexadecimal. Com B, G e R no intervalo 0–7, o compacto vale `(B << 6) | (G << 3) | R`. A palavra do VDP vale `(B << 9) | (G << 5) | (R << 1)`, com máscara `0x0EEE`. Para a prévia PNG, cada canal usa `arredondar(255 × canal / 7)`. A rampa de exibição medida para o console está descrita na referência de hardware.

| Índice | Função | Normal | Alternativa | Super |
|---|---|---|---|---|
| 0 | Transparente | `000 / 0000` | `000 / 0000` | `000 / 0000` |
| 1 | Contorno, nariz e pelagem preta | `000 / 0000` | `000 / 0000` | `000 / 0000` |
| 2 | Vinco no pelo escuro | `049 / 0222` | `049 / 0222` | `049 / 0222` |
| 3 | Acento frio escuro (reserva na normal) | `089 / 0422` | `091 / 0442` | `11B / 0866` |
| 4 | Reflexo frio claro (reserva na normal) | `1B5 / 0CCA` | `0D2 / 0644` | `164 / 0A88` |
| 5 | Reflexo de gelo (reserva na normal) | `1F6 / 0ECC` | `163 / 0A86` | `1AD / 0CAA` |
| 6 | Sombra do pelo branco e das luvas | `1B6 / 0CCC` | `1B4 / 0CC8` | `1F6 / 0ECC` |
| 7 | Branco do focinho, peito, patas e ponta da cauda | `1FF / 0EEE` | `1FF / 0EEE` | `1FF / 0EEE` |
| 8 | Sombra da sola | `002 / 0004` | `042 / 0204` | `042 / 0204` |
| 9 | Vermelho escuro | `004 / 0008` | `043 / 0206` | `04B / 0226` |
| A | Vermelho principal do tênis | `007 / 000E` | `045 / 020A` | `04D / 022A` |
| B | Brilho vermelho do tênis | `097 / 044E` | `057 / 024E` | `097 / 044E` |
| C | Luz quente e aura | `137 / 08CE` | `0B7 / 04CE` | `13F / 08EE` |
| D | Sombra fria do giro | `0C9 / 0622` | `111 / 0842` | `11A / 0864` |
| E | Água e rastro | `199 / 0C62` | `1A2 / 0C84` | `1AC / 0CA8` |
| F | Espuma, gelo e luz fria | `1F4 / 0EC8` | `1F4 / 0EC8` | `1FE / 0EEC` |

## Grade de exportação e carga dinâmica de padrões

O atlas usa oito colunas de slots de 64 × 56 px. Dentro de cada slot, `atlas = [x, y, largura, altura]` recorta o quadro em múltiplos de 8 px. A origem fica no canto superior esquerdo, X cresce para a direita e Y para baixo. `ink = [x, y, largura, altura]` delimita os pixels opacos em coordenadas locais ao quadro. Já `sourceBox` delimita a referência JPEG em coordenadas absolutas `[esquerda, topo, direita exclusiva, base exclusiva]`. Nos três quadros recompostos da corrida, `lowerStudyBox` e `lowerStudyOffset` indicam o recorte adicional e seu deslocamento em pixels da referência.

A equipe pode desenhar o retângulo do PNG diretamente ou compor as peças a partir do banco. Na segunda opção, cada palavra da lista **DPLC** (*Dynamic Pattern Load Cues*) seleciona uma faixa contínua do banco. O primeiro tile de origem vale `palavra & 0x0FFF`. A quantidade vale `(palavra >> 12) + 1`. Concatenar as faixas na ordem da lista, reiniciando o destino local em zero a cada quadro. O manifesto fornece a lista como números inteiros. O quadro maior exige 42 tiles, equivalentes a 1.344 bytes de arte residente. [Formato de peças e DPLC do jogador, linhas 84–121](../../player/sprites.md#L84)

Cada peça possui `x, y` relativos a `center`, largura e altura de 1 a 4 tiles e `tile` inicial relativo à carga do quadro. Dentro da peça, o tile na coluna C e linha L é `tile + C × hTiles + L`. Cada tile ocupa 32 bytes. Ler suas oito linhas de cima para baixo, quatro bytes por linha, com o primeiro pixel de cada par no nibble alto. O banco tem início no byte zero do arquivo do Ghost. [Dimensões do VDP, linhas 199–218](../../../research/hardware.md#L199)

**Exemplo de montagem.** Em `idle-01`, a carga `F000` traz os tiles 0–15 e `3010` traz os tiles 16–19. A primeira peça mede 4 × 4 tiles e começa em (−19, −21) relativo ao centro. A segunda mede 4 × 1 e começa em (−19, 11). A composição ocupa 32 × 40 px e coincide com o retângulo (16, 8, 32, 40) do atlas. Se o piso estiver no Y = 100, desenhar o topo desse quadro em Y = 60 mantém a sola no piso.

## Mapa de quadros

A coluna XY localiza o canto superior esquerdo no atlas. “Célula” mede o retângulo exportado e “tinta” mede a silhueta visível, ambas em pixels. As âncoras usam o sistema local de bordas. A última coluna lista as palavras DPLC na ordem de carga, em hexadecimal. As posições e os tamanhos individuais das peças estão em `frames[].pieces` no [manifesto](ghost.json).

| Quadro | Atlas XY | Célula px | Tinta px | Tiles L×A | Pés XY | Centro XY | Contato adicional XY | DPLC |
|---|---|---|---|---|---|---|---|---|
| idle-01 | 16, 8 | 32×40 | 27×40 | 4×5 | 19, 40 | 19, 21 | · | `F000` `3010` |
| idle-02 | 80, 0 | 32×48 | 28×41 | 4×6 | 19, 44 | 19, 25 | · | `F014` `7024` |
| idle-03 | 144, 8 | 32×40 | 26×40 | 4×5 | 20, 40 | 20, 21 | · | `F02C` `303C` |
| idle-04 | 208, 0 | 32×48 | 27×41 | 4×6 | 18, 44 | 18, 25 | · | `F040` `7050` |
| idle-05 | 272, 8 | 32×40 | 27×40 | 4×5 | 19, 40 | 19, 21 | · | `F058` `3068` |
| wait-01 | 328, 8 | 40×40 | 33×39 | 5×5 | 21, 39 | 21, 20 | · | `F06C` `307C` `3080` `0084` |
| wait-02 | 392, 8 | 40×40 | 36×38 | 5×5 | 20, 39 | 20, 20 | · | `F085` `3095` `3099` `009D` |
| wait-03 | 456, 8 | 40×40 | 37×38 | 5×5 | 19, 39 | 19, 20 | · | `F09E` `30AE` `30B2` `00B6` |
| wait-04 | 16, 64 | 32×40 | 30×40 | 4×5 | 19, 40 | 19, 21 | · | `F0B7` `30C7` |
| wait-05 | 80, 64 | 32×40 | 28×40 | 4×5 | 20, 40 | 20, 21 | · | `F0CB` `30DB` |
| wait-06 | 144, 64 | 32×40 | 28×40 | 4×5 | 20, 40 | 20, 21 | · | `F0DF` `30EF` |
| walk-01 | 208, 64 | 32×40 | 26×39 | 4×5 | 19, 39 | 19, 20 | · | `F0F3` `3103` |
| walk-02 | 272, 64 | 32×40 | 25×38 | 4×5 | 18, 39 | 18, 20 | · | `F107` `3117` |
| walk-03 | 336, 64 | 32×40 | 27×37 | 4×5 | 16, 38 | 16, 19 | · | `F11B` `312B` |
| walk-04 | 400, 64 | 32×40 | 27×38 | 4×5 | 17, 39 | 17, 20 | · | `F12F` `313F` |
| walk-05 | 464, 64 | 32×40 | 27×38 | 4×5 | 18, 39 | 18, 20 | · | `F143` `3153` |
| walk-06 | 16, 120 | 32×40 | 28×37 | 4×5 | 18, 38 | 18, 19 | · | `F157` `3167` |
| walk-07 | 80, 120 | 32×40 | 26×39 | 4×5 | 17, 39 | 17, 20 | · | `F16B` `317B` |
| walk-08 | 144, 120 | 32×40 | 29×40 | 4×5 | 16, 40 | 16, 21 | · | `F17F` `318F` |
| run-01 | 208, 120 | 32×40 | 30×37 | 4×5 | 16, 38 | 16, 19 | · | `F193` `31A3` |
| run-02 | 272, 120 | 24×40 | 22×37 | 3×5 | 13, 38 | 13, 19 | · | `B1A7` `21B3` |
| run-03 | 336, 120 | 32×40 | 32×37 | 4×5 | 16, 38 | 16, 19 | · | `F1B6` `31C6` |
| run-04 | 400, 120 | 32×40 | 30×38 | 4×5 | 17, 39 | 17, 20 | · | `F1CA` `31DA` |
| run-05 | 464, 112 | 32×48 | 28×41 | 4×6 | 15, 44 | 15, 25 | · | `F1DE` `71EE` |
| run-06 | 16, 176 | 32×40 | 28×39 | 4×5 | 18, 39 | 18, 20 | · | `F1F6` `3206` |
| spin-01 | 80, 176 | 32×32 | 27×27 | 4×4 | 15, 30 | 15, 16 | · | `F20A` |
| spin-02 | 144, 176 | 32×32 | 27×27 | 4×4 | 16, 30 | 16, 16 | · | `F21A` |
| spin-03 | 208, 176 | 32×32 | 29×26 | 4×4 | 16, 30 | 16, 16 | · | `F22A` |
| spin-04 | 272, 176 | 32×32 | 28×28 | 4×4 | 17, 30 | 17, 16 | · | `F23A` |
| spin-05 | 336, 176 | 32×32 | 29×28 | 4×4 | 16, 30 | 16, 16 | · | `F24A` |
| spin-06 | 400, 176 | 32×32 | 27×28 | 4×4 | 17, 30 | 17, 16 | · | `F25A` |
| spin-07 | 464, 176 | 32×32 | 29×27 | 4×4 | 16, 30 | 16, 16 | · | `F26A` |
| spin-08 | 16, 232 | 32×32 | 26×25 | 4×4 | 16, 29 | 16, 15 | · | `F27A` |
| spin-09 | 80, 232 | 32×32 | 25×29 | 4×4 | 16, 30 | 16, 16 | · | `F28A` |
| spin-10 | 144, 232 | 32×32 | 27×30 | 4×4 | 17, 31 | 17, 17 | · | `F29A` |
| dash-01 | 200, 232 | 40×32 | 36×28 | 5×4 | 18, 30 | 18, 16 | · | `F2AA` `32BA` |
| dash-02 | 264, 232 | 40×32 | 36×29 | 5×4 | 20, 30 | 20, 16 | · | `F2BE` `32CE` |
| dash-03 | 336, 232 | 32×32 | 27×27 | 4×4 | 16, 29 | 16, 15 | · | `F2D2` |
| dash-04 | 400, 232 | 32×32 | 27×28 | 4×4 | 16, 30 | 16, 16 | · | `F2E2` |
| balance-01 | 456, 232 | 40×40 | 35×40 | 5×5 | 18, 40 | 18, 21 | · | `F2F2` `3302` `3306` `030A` |
| balance-02 | 8, 288 | 40×40 | 38×40 | 5×5 | 18, 40 | 18, 21 | · | `F30B` `331B` `331F` `0323` |
| skid-01 | 72, 288 | 40×40 | 37×39 | 5×5 | 20, 39 | 20, 20 | · | `F324` `3334` `3338` `033C` |
| stop-01 | 136, 288 | 40×40 | 35×39 | 5×5 | 22, 39 | 22, 20 | · | `F33D` `334D` `3351` `0355` |
| push-01 | 200, 288 | 40×40 | 38×33 | 5×5 | 10, 36 | 10, 17 | Mão 39, 21 | `F356` `3366` `336A` `036E` |
| push-02 | 272, 280 | 32×48 | 29×41 | 4×6 | 18, 44 | 18, 25 | Mão 29, 23 | `F36F` `737F` |
| hurt-01 | 336, 288 | 32×32 | 28×27 | 4×4 | 18, 29 | 18, 10 | · | `F387` |
| hurt-02 | 400, 288 | 32×32 | 27×29 | 4×4 | 17, 30 | 17, 11 | · | `F397` |
| hurt-03 | 464, 288 | 32×32 | 28×28 | 4×4 | 18, 30 | 18, 11 | · | `F3A7` |
| fall-01 | 16, 344 | 32×32 | 29×30 | 4×4 | 12, 31 | 17, 20 | · | `F3B7` |
| fall-02 | 72, 344 | 40×32 | 34×26 | 5×4 | 25, 24 | 18, 17 | · | `F3C7` `33D7` |
| death-01 | 144, 352 | 32×24 | 30×23 | 4×3 | 15, 23 | 16, 12 | · | `B3DB` |
| rope-01 | 208, 336 | 32×48 | 29×42 | 4×6 | 23, 43 | 15, 24 | Mão 21, 13 | `F3E7` `73F7` |
| zipline-01 | 272, 344 | 32×40 | 30×39 | 4×5 | 22, 36 | 14, 20 | Mão 21, 10 | `F3FF` `340F` |
| hang-01 | 328, 336 | 40×56 | 35×51 | 5×7 | 32, 28 | 16, 29 | Mão 17, 6 | `F413` `3423` `B427` `2433` |
| swim-01 | 392, 344 | 48×32 | 47×27 | 6×4 | 8, 24 | 22, 16 | · | `F436` `7446` |
| swim-02 | 456, 344 | 48×40 | 42×37 | 6×5 | 10, 33 | 23, 24 | · | `F44E` `745E` `3466` `146A` |
| leap-01 | 8, 400 | 40×40 | 35×39 | 5×5 | 12, 34 | 19, 25 | · | `F46C` `347C` `3480` `0484` |
| leap-02 | 72, 400 | 40×40 | 34×39 | 5×5 | 11, 33 | 19, 21 | · | `F485` `3495` `3499` `049D` |
| cheer-01 | 136, 392 | 40×48 | 33×42 | 5×6 | 20, 45 | 20, 26 | · | `F49E` `34AE` `74B2` `14BA` |
| board-01 | 192, 392 | 56×48 | 55×45 | 7×6 | 32, 37 | 32, 18 | Prancha 33, 43 | `F4BC` `B4CC` `74D8` `54E0` |
| board-02 | 264, 392 | 48×48 | 42×46 | 6×6 | 25, 38 | 25, 19 | Prancha 25, 43 | `F4E6` `74F6` `74FE` `3506` |
| super-01 | 328, 392 | 40×56 | 34×49 | 5×7 | 24, 52 | 24, 33 | · | `F50A` `351A` `B51E` `252A` |
| super-02 | 392, 392 | 40×56 | 35×50 | 5×7 | 22, 53 | 22, 34 | · | `F52D` `353D` `B541` `254D` |

## Conferência da entrega

Na revisão de contraste, todos os 63 quadros da paleta normal contêm pixels das duas famílias de pelo. Mesmo no quadro com menor área escura, preto e vinco ocupam 26,8% dos pixels opacos. No quadro com menor área clara, branco e sombra clara ocupam 19,7%. O carregador do jogo no Chromium reproduziu os índices do banco revisado nos 63 quadros. A leitura do rosto, do dorso e dos tênis foi conferida com o Ghost selecionado em Angel Island, ato 1, ao lado da cachoeira.

Em 20/11/2026, os 63 quadros foram reconstruídos lendo as listas DPLC, o banco 4 bpp e as peças de cada quadro. A comparação com os três PNGs cobriu 189 combinações de quadro e paleta e 688.128 posições de pixel, incluindo margens transparentes. A conferência também verificou as 48 entradas CRAM, as dimensões das peças, as âncoras, os limites de tinta, o acesso aos 1.360 tiles e a presença de todos os quadros nas 21 sequências. A prancha identificada registra a revisão visual.

Para repetir a conferência, decodifique os PNGs preservando seus índices, monte cada quadro pelo procedimento de carga acima e compare os índices nas coordenadas do atlas. Os índices devem coincidir nas três versões. Ao comparar cores de saída, aplique a linha CRAM correspondente antes de conferir o RGB.
