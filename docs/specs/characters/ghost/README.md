# Ghost e Super Ghost

O atlas de **512 × 528 px** contém **132 quadros em 42 animações**. Ghost tem orelhas triangulares, dorso preto, focinho e peito brancos, cauda curva e tênis vermelhos. Super Ghost conserva esses marcos e ganha sobrancelhas baixas, pelos eriçados, punhos afastados e descargas douradas. Em repouso, os dois corpos medem **40 px** das orelhas às solas. Em quatro poses de flutuação, o Super abre um vão de 2 a 3 px até o chão. [Prancha de proporções em AIZ1](../../../../.scratch/ghost-art/qa/final-proporcoes.png)

| Material | Uso |
|---|---|
| [Atlas publicado](../../../../content/characters/ghost/ghost-normal.png) · [manifesto](ghost.json) | O PNG fornece os índices de pixel do atlas completo. O manifesto descreve as paletas, poses, pontos de contato, peças, sequências e tempos. |
| [Atlas normal](../../../../.scratch/ghost-art/refinement/output/ghost-normal.png) · [alternativo](../../../../.scratch/ghost-art/refinement/output/ghost-alternate.png) · [Super](../../../../.scratch/ghost-art/refinement/output/ghost-super.png) | Prévias de autoria. Os três mostram todos os mesmos retângulos e índices. Os desenhos Super devem ser vistos com a linha de paleta Super. |
| [Banco 4 bpp](../../../../.scratch/ghost-art/refinement/output/ghost.4bpp) · [máscaras dos corpos](../../../../.scratch/ghost-art/refinement/output/body-masks.json) | Os 2.531 tiles de origem ocupam 80.992 bytes. Cada máscara Super delimita a anatomia antes da composição da energia e dos acessórios. |
| [Antes e depois do Ghost](../../../../.scratch/ghost-art/refine-normal/normal-studies.png) · [ciclos em 1× e 3×](../../../../.scratch/ghost-art/refine-normal/normal-motion.png) · [estudos do Super](../../../../.scratch/ghost-art/refine-super/studies.png) | Comparação dos 27 desenhos normais refinados, exame da cadência e estudo dos 71 desenhos Super. |

Os materiais de autoria e de QA ficam localmente em `.scratch/`. A direção de arte, a seleção dos contatos e os desenhos desta revisão foram preparados com auxílio de IA a partir das fichas fornecidas por Rodolfo. A ficha do Ghost mede 765 × 1.024 px. A de Sonic/Super Sonic mede 1.174 × 681 px e serviu como referência de proporção e de ação. O recorte de Sonic e a plataforma das pranchas de QA vêm da renderização local da ROM do usuário. [Ficha do Ghost](../../../../.scratch/characters/ghost/ghost-spritesheet.jpg) · [Ficha de proporções](../../../../.scratch/characters/ghost/sonic-supersonic-reference.jpg)

## Catálogo e direção de movimento

São **61 quadros normais em 20 ações**, **61 quadros Super próprios para essas mesmas 20 ações**, **quatro quadros do ciclo de flutuação** e **seis para a transformação**. Os 27 desenhos normais de respiração, espera, caminhada, corrida, frenagem e parada receberam rostos, braços, caudas e tênis trabalhados em grupos de pixels. No Super, a cabeça, o tronco, os punhos, as pernas, as botas e a forma enrolada têm desenhos dedicados. A propriedade `referenceFrame` identifica o quadro normal que fornece a referência de registro. [Estudo de locomoção](../../../../.scratch/ghost-art/refine-normal/NOTES.md) · [Estudo do Super](../../../../.scratch/ghost-art/refine-super/README.md)

| Faixa ou motivo original | Animações normais e correspondentes Super | Direção de desenho |
|---|---|---|
| Respiração e espera, Y 124–212 | `idle`, `wait`, `super-idle`, `super-wait` | Sustentar as solas do normal no chão. Elevar o peito em um pixel e reservar três ticks à piscada. Na espera, o focinho avança e a pupila desvia antes do recolhimento. A guarda do Super abre os punhos e mantém a testa iluminada. |
| Caminhada e corrida, Y 233–367 | `walk`, `run`, `super-walk`, `super-run` | Alternar contato, compressão, passagem e elevação. A perna distante recebe vermelho escuro. Na corrida, separar punho, cauda e tênis em extensão. No Super, a inclinação e os tufos da nuca reforçam a direção de avanço. |
| Giro e Spin Dash, Y 389–544 | `spin`, `dash`, `super-spin`, `super-dash` | No giro, alternar manchas de focinho e de sola em torno do eixo. No Spin Dash, começar agachado e passar para a bola. Nos ciclos Super, a energia dourada acompanha a forma compacta. |
| Beirada, frenagem e parede, Y 567–653 | `balance`, `skid`, `stop`, `push` e suas quatro variantes `super-*` | Separar as mãos na beirada. Na frenagem, flexionar o joelho e levantar a ponta do tênis. Na parada, assentar as duas solas. Ao empurrar, manter a palma na parede durante a troca de postura. |
| Dano, queda e derrota, Y 677–741 | `hurt`, `fall`, `death` e suas três variantes `super-*` | Encolher os ombros no dano, projetar as solas na queda e baixar o focinho na derrota. No Super, o ângulo da testa e a posição do tronco se ajustam a cada ação. |
| Apoios, água e salto estendido, Y 750–880 | `rope`, `zipline`, `hang`, `swim`, `leap`, `cheer` e suas seis variantes `super-*` | Fixar a mão na corda, no puxador ou na barra. No nado, alongar o corpo junto à linha d’água. Em `leap` estender a silhueta. Em `cheer` abrir os braços. |
| Prancha, Y 846–942 | `board`, `super-board` | Desenhar a inclinação da prancha e conservar a posição das botas sobre ela. No Super, medir corpo e prancha separadamente. |
| Especial Super Ghost | `transform`, `super` | Em seis desenhos, aproximar os punhos, concentrar a carga, comprimir o corpo, abrir o clarão, sustentar a energia e entrar na flutuação. Em quatro desenhos de repouso aéreo, variar cauda e faíscas ao redor do corpo suspenso. |

### Cadência

Cada passo do manifesto carrega um ID de quadro e uma duração inteira em ticks da simulação. Na tabela, cada número antes de “×” é o sufixo do quadro e o número seguinte é sua exposição em ticks. A linha de uma ação normal também descreve sua homóloga Super. `loop` volta ao primeiro passo, `hold` sustenta uma pose, `once` percorre a sequência e conserva a última pose até a mudança de estado. Em `introLoop`, `loopFrom` é contado a partir de zero. No Spin Dash, a repetição começa no terceiro desenho.

| Ações | Reprodução | Quadro × ticks |
|---|---|---|
| `idle` · `super-idle` | `loop` | 01×15 · 02×9 · 03×12 · 04×6 · 05×3 · 03×7 · 02×9 |
| `wait` · `super-wait` | `once` | 01×12 · 02×9 · 03×24 · 04×8 · 05×3 · 06×14 |
| `walk` · `super-walk` | `loop` | 01×5 · 02×4 · 03×4 · 04×5 · 05×5 · 06×4 · 07×4 · 08×5 |
| `run` · `super-run` | `loop` | 01×3 · 02×2 · 03×3 · 04×2 · 05×3 · 06×2 |
| `spin` · `super-spin` | `loop` | 01×3 · 02×3 · 03×3 · 04×3 · 05×3 · 06×3 · 07×3 · 08×3 · 09×3 · 10×3 |
| `dash` · `super-dash` | `introLoop` | 01×4 · 02×4 · 03×2 · 04×2 |
| `balance` · `super-balance` | `loop` | 01×8 · 02×10 |
| `skid` · `super-skid` | `hold` | 01×1 |
| `stop` · `super-stop` | `hold` | 01×1 |
| `push` · `super-push` | `loop` | 01×7 · 02×7 |
| `hurt` · `super-hurt` | `once` | 01×4 · 02×4 · 03×7 |
| `fall` · `super-fall` | `once` | 01×6 · 02×8 |
| `death` · `super-death` | `hold` | 01×1 |
| `rope` · `super-rope` | `hold` | 01×1 |
| `zipline` · `super-zipline` | `hold` | 01×1 |
| `hang` · `super-hang` | `hold` | 01×1 |
| `swim` · `super-swim` | `loop` | 01×8 · 02×8 |
| `leap` · `super-leap` | `once` | 01×5 · 02×7 |
| `cheer` · `super-cheer` | `hold` | 01×1 |
| `board` · `super-board` | `loop` | 01×8 · 02×8 |
| `super` | `loop` | 01×8 · 02×8 · 03×8 · 04×8 |
| `transform` | `once` | 01×5 · 02×5 · 03×5 · 04×5 · 05×6 · 06×6 |

A transformação dura 32 ticks (5, 5, 5, 5, 6 e 6). A flutuação dura 32 ticks por volta, com oito ticks por pose. Para a apresentação no jogo, tocar `transform` na entrada da forma, usar `super` para a flutuação e trocar para a sequência Super correspondente à ação. O banco também inclui `super-idle`, a variação Super da respiração. [Manifesto](ghost.json)

## Aprovação de arte em AIZ1

As comparações utilizam a mesma escala de origem, a mesma linha de apoio e ampliações inteiras por vizinho mais próximo. A plataforma flutuante de AIZ1 usada como régua tem 64 × 39 px visíveis. A borda de grama avança 9 px acima da linha de contato físico. [Prancha comparativa](../../../../.scratch/ghost-art/qa/final-proporcoes.png) · [Medições](../../../../.scratch/ghost-art/qa/final-medidas.json)

| Marco de revisão | Critério e resultado registrado |
|---|---|
| Proporção | Medir do topo das orelhas à borda inferior das solas. Sonic mede 29 × 39 px, Ghost mede 28 × 40 px e o corpo do Super em flutuação mede 32 × 40 px. A distância do olho à sola é de 27, 29 e 30 px, respectivamente. |
| Flutuação | A máscara do corpo mede 32 × 40 px nos quatro desenhos. A distância das solas ao apoio é de 2, 3, 3 e 2 px. A abertura dos braços e da cauda aumenta a largura da silhueta. |
| Transformação | Conferir a compressão e a abertura mesmo com a energia escondida. As alturas corporais sucessivas são 39, 35, 33, 40, 40 e 40 px. No clarão, 124 pixels de energia ficam fora do corpo. |
| Silhueta | Reduzir a figura a uma mancha no tamanho nativo e localizar as duas orelhas, a projeção do focinho, a cauda e a direção do corpo. Inspecionar se mãos, tênis e cauda se distinguem na passada. |
| Contraste | Conferir rosto, tênis e descarga em água, rocha e vegetação da fase. Alguns pontos de luz coincidem com o brilho da cachoeira. A borda escura da máscara e da cauda sustenta a leitura nesse fundo. |
| Pixels e registro | Conferir transparência binária, apoio das solas no normal e contorno corporal dentro dos pixels opacos do composto nos 71 quadros Super. Medir a caixa de tinta e a do corpo separadamente. |

As funções da equipe neste ciclo foram desenho do normal, desenho dedicado do Super, revisão comparativa e empacotamento. Na próxima revisão, confrontar a prancha de poses com o atlas em 1×, revisar o ciclo em movimento e auditar os tiles antes da troca do PNG distribuído. [Critérios e procedimento de reprodução](../../../../.scratch/ghost-art/qa/LEIA-ME.md) · [Transformação e flutuação](../../../../.scratch/ghost-art/qa/transformacao-flutuacao.png) · [Auditoria das 71 máscaras](../../../../.scratch/ghost-art/qa/auditoria-corpos.json)

## Paletas CRAM

Há 16 índices por linha. O índice 0 é transparente. O preto opaco de índice 1 usa a mesma palavra CRAM e se distingue pelo alfa. No normal, os índices 1 e 2 definem o dorso e o contorno. Os índices 6 e 7 iluminam focinho, peito, patas e ponta da cauda. Na linha alternativa, as cores frias acompanham a água. No Super, a rampa de âmbar e ouro destaca testa, mechas e descargas. O vermelho das botas conserva a identidade do personagem. [Pesquisa de hardware, linhas 199–202](../../../research/hardware.md#L199)

A tabela apresenta **BGR9 compacto / palavra CRAM** em hexadecimal. Para B, G e R inteiros entre 0 e 7, o compacto vale `(B << 6) | (G << 3) | R` e a palavra CRAM vale `(B << 9) | (G << 5) | (R << 1)`. Para decodificar os PNGs, cada canal usa `arredondar(255 × canal / 7)`. O jogo pode exibir essas mesmas palavras pela rampa de luminância do console.

| Índice | Papel na arte | Normal | Alternativa | Super |
|---|---|---|---|---|
| 0 | Transparência | `000 / 0000` | `000 / 0000` | `000 / 0000` |
| 1 | Contorno e nariz | `000 / 0000` | `000 / 0000` | `000 / 0000` |
| 2 | Vinco da pelagem escura | `049 / 0222` | `049 / 0222` | `049 / 0222` |
| 3 | Cinza grafite ou âmbar escuro | `092 / 0444` | `091 / 0442` | `014 / 0048` |
| 4 | Ardósia média ou ouro médio | `0DB / 0666` | `0D2 / 0644` | `027 / 008E` |
| 5 | Prata média ou ouro iluminado | `124 / 0888` | `113 / 0866` | `077 / 02CE` |
| 6 | Sombra das áreas brancas | `1B6 / 0CCC` | `1B4 / 0CC8` | `1B6 / 0CCC` |
| 7 | Branco do focinho, peito e patas | `1FF / 0EEE` | `1FF / 0EEE` | `1FF / 0EEE` |
| 8 | Sombra da sola | `002 / 0004` | `042 / 0204` | `042 / 0204` |
| 9 | Vermelho escuro | `004 / 0008` | `043 / 0206` | `04B / 0226` |
| A | Vermelho principal do tênis | `007 / 000E` | `045 / 020A` | `007 / 000E` |
| B | Brilho do tênis | `097 / 044E` | `057 / 024E` | `097 / 044E` |
| C | Rosa da língua / luz quente | `0DF / 086E` | `0B7 / 04CE` | `13F / 08EE` |
| D | Azul profundo ou bronze dourado | `091 / 0642` | `111 / 0842` | `05D / 026A` |
| E | Azul dos olhos / descarga | `199 / 0C62` | `1A2 / 0C84` | `130 / 08C0` |
| F | Ciano claro / centelha clara | `1F4 / 0EC8` | `1F4 / 0EC8` | `17F / 0AEE` |

*Atualizado em 2026-12-02: o catálogo completo de 132 quadros (`ghost-normal.png` + rampa CRAM em `ghost.json`) foi reconstruído em Docker a partir das pranchas Nano Banana aprovadas pelo Rodolfo (Ghost Normal v2 + Super Ghost v4).*

## Integração e pontos de registro

O atlas usa coordenadas em pixels a partir do canto superior esquerdo, com X crescente para a direita e Y crescente para baixo. Use `atlas = [x, y, largura, altura]` para recortar a pose. Todas as células se alinham à grade de tiles de 8 × 8 px. `ink` delimita os pixels opacos nas coordenadas locais da célula. Nos quadros Super, `bodyInk` delimita apenas a máscara corporal e exclui energia, água e prancha. Nos quadros normais, os `sourceBox` registram a área de referência no pôster original. O redesenho dos 27 quadros de locomoção e expressão usa esses marcos de estudo.

- **Apoio.** `feet` registra o eixo dos pés. No normal ereto de papel `ground`, Y é a borda imediatamente abaixo da sola. Em `free`, o ponto acompanha os calçados. Em `virtual`, ele marca o apoio de referência da esfera ou da pose suspensa. A sola da pose `super-01` termina dois pixels acima desse apoio.
- **Centro.** `center` alinha o desenho ao centro lógico do jogador, inclusive em voo. As dimensões do efeito, da célula e da tinta servem ao desenho. A física define sua própria caixa de colisão.
- **Contato de cenário.** `grip` registra a mão para corda, puxador e barra. Ao empurrar, alinhar X da palma à parede e Y dos pés ao piso. Na prancha, `feetRole = bootsOnBoard` posiciona as botas sobre a tábua e `boardContact` registra a referência inferior da prancha.
- **Espelhamento.** Para largura W, a coluna de pixel x se torna `W − 1 − x` e a coordenada geométrica de borda se torna `W − x`. O deslocamento horizontal de uma peça relativa ao centro se torna `−dx − 8 × wTiles`.

### Tiles, peças e DPLC

Cada tile de 8 × 8 px ocupa 32 bytes em 4 bpp. Na leitura das suas oito linhas, cada byte traz o primeiro pixel no nibble alto e o segundo no baixo. O banco começa no byte zero de `ghost.4bpp`. Quadros diferentes podem requisitar o mesmo tile de origem. Por isso o número de tiles do banco difere da soma das cargas de todos os quadros. A maior carga de um quadro é de 49 tiles, ou 1.568 bytes. [Banco de autoria](../../../../.scratch/ghost-art/refinement/output/ghost.4bpp) · [Formato de peças e DPLC do jogador, linhas 84–121](../../player/sprites.md#L84)

Para montar um quadro, percorra suas palavras `dplc` (*Dynamic Pattern Load Cues*) na ordem. Em cada palavra, `palavra & 0x0FFF` dá o primeiro tile de origem, e `(palavra >> 12) + 1` dá a quantidade. Copie os tiles para uma lista local inicialmente vazia. A palavra `0000` carrega uma cópia do tile 0 e pode ocorrer mais de uma vez. Depois leia `pieces`. Cada peça mede 1 a 4 tiles por eixo, tem posição X/Y relativa a `center` e começa no índice local `tile`. O tile na coluna C e na linha L da peça ocupa o índice `tile + C × hTiles + L`. [Manifesto](ghost.json) · [Referência do VDP, linhas 199–218](../../../research/hardware.md#L199)

Em `idle-01`, a carga `F000` traz os tiles 0–15 e `3010` traz os tiles 16–19. A peça de 4 × 4 tiles começa em (−19, −21) relativo ao centro. A peça de 4 × 1 começa em (−19, 11). A composição ocupa 32 × 40 px no retângulo (16, 8, 32, 40) do atlas.

## Mapa completo de quadros

“Atlas” indica X e Y do recorte no PNG. “Célula” traz sua largura e altura em pixels e em tiles. “Tinta” mede toda a arte visível em pixels. “Corpo” dá a medida da máscara anatômica separada quando disponível. Pés, centro e contato adicional estão em coordenadas locais à célula. As palavras DPLC estão em hexadecimal e na ordem de carga, incluindo repetições. Os deslocamentos das caixas de tinta e corpo e a posição de cada peça constam do [manifesto](ghost.json).


### Ghost normal

| Quadro | Atlas XY | Célula px (tiles) | Tinta px | Corpo px | Pés XY | Centro XY | Contato XY | DPLC |
|---|---|---|---|---|---|---|---|---|
| idle-01 | 16, 8 | 32×40 (4×5) | 28×40 | · | 19, 40 | 19, 21 | · | `F000 3010` |
| idle-02 | 80, 0 | 32×48 (4×6) | 28×40 | · | 19, 44 | 19, 25 | · | `F014 7024` |
| idle-03 | 144, 8 | 32×40 (4×5) | 28×40 | · | 20, 40 | 20, 21 | · | `F02C 303C` |
| idle-04 | 208, 0 | 32×48 (4×6) | 28×41 | · | 18, 44 | 18, 25 | · | `F040 7050` |
| idle-05 | 272, 8 | 32×40 (4×5) | 28×39 | · | 19, 40 | 19, 21 | · | `F058 3068` |
| wait-01 | 328, 8 | 40×40 (5×5) | 30×39 | · | 21, 39 | 21, 20 | · | `F06C 307C 3080 0084` |
| wait-02 | 392, 8 | 40×40 (5×5) | 34×38 | · | 20, 39 | 20, 20 | · | `F085 3095 3099 009D` |
| wait-03 | 456, 8 | 40×40 (5×5) | 37×38 | · | 19, 39 | 19, 20 | · | `F09E 30AE 30B2 00B6` |
| wait-04 | 16, 64 | 32×40 (4×5) | 31×39 | · | 19, 40 | 19, 21 | · | `F0B7 30C7` |
| wait-05 | 80, 64 | 32×40 (4×5) | 29×40 | · | 20, 40 | 20, 21 | · | `F0CB 30DB` |
| wait-06 | 144, 64 | 32×40 (4×5) | 28×40 | · | 20, 40 | 20, 21 | · | `F0DF 30EF` |
| walk-01 | 208, 64 | 32×40 (4×5) | 28×39 | · | 19, 39 | 19, 20 | · | `F0F3 3103` |
| walk-02 | 272, 64 | 32×40 (4×5) | 29×37 | · | 18, 39 | 18, 20 | · | `F107 3117` |
| walk-03 | 336, 64 | 32×40 (4×5) | 28×38 | · | 16, 38 | 16, 19 | · | `F11B 312B` |
| walk-04 | 400, 64 | 32×40 (4×5) | 29×39 | · | 17, 39 | 17, 20 | · | `F12F 313F` |
| walk-05 | 464, 64 | 32×40 (4×5) | 28×38 | · | 18, 39 | 18, 20 | · | `F143 3153` |
| walk-06 | 16, 120 | 32×40 (4×5) | 29×37 | · | 18, 38 | 18, 19 | · | `F157 3167` |
| walk-07 | 80, 120 | 32×40 (4×5) | 29×39 | · | 17, 39 | 17, 20 | · | `F16B 317B` |
| walk-08 | 144, 120 | 32×40 (4×5) | 28×40 | · | 16, 40 | 16, 21 | · | `F17F 318F` |
| run-01 | 208, 120 | 32×40 (4×5) | 32×37 | · | 16, 38 | 16, 19 | · | `F193 31A3` |
| run-02 | 272, 120 | 24×40 (3×5) | 24×36 | · | 13, 38 | 13, 19 | · | `B1A7 21B3` |
| run-03 | 336, 120 | 32×40 (4×5) | 32×38 | · | 16, 38 | 16, 19 | · | `F1B6 31C6` |
| run-04 | 400, 120 | 32×40 (4×5) | 30×36 | · | 17, 39 | 17, 20 | · | `F1CA 31DA` |
| run-05 | 464, 112 | 32×48 (4×6) | 31×38 | · | 15, 44 | 15, 25 | · | `F1DE 71EE` |
| run-06 | 16, 176 | 32×40 (4×5) | 30×37 | · | 18, 39 | 18, 20 | · | `F1F6 3206` |
| spin-01 | 80, 176 | 32×32 (4×4) | 27×27 | · | 15, 30 | 15, 16 | · | `F20A` |
| spin-02 | 144, 176 | 32×32 (4×4) | 27×27 | · | 16, 30 | 16, 16 | · | `F21A` |
| spin-03 | 208, 176 | 32×32 (4×4) | 29×26 | · | 16, 30 | 16, 16 | · | `F22A` |
| spin-04 | 272, 176 | 32×32 (4×4) | 28×28 | · | 17, 30 | 17, 16 | · | `F23A` |
| spin-05 | 336, 176 | 32×32 (4×4) | 29×28 | · | 16, 30 | 16, 16 | · | `F24A` |
| spin-06 | 400, 176 | 32×32 (4×4) | 27×28 | · | 17, 30 | 17, 16 | · | `F25A` |
| spin-07 | 464, 176 | 32×32 (4×4) | 29×27 | · | 16, 30 | 16, 16 | · | `F26A` |
| spin-08 | 16, 232 | 32×32 (4×4) | 26×25 | · | 16, 29 | 16, 15 | · | `F27A` |
| spin-09 | 80, 232 | 32×32 (4×4) | 25×29 | · | 16, 30 | 16, 16 | · | `F28A` |
| spin-10 | 144, 232 | 32×32 (4×4) | 27×30 | · | 17, 31 | 17, 17 | · | `F29A` |
| dash-01 | 200, 232 | 40×32 (5×4) | 36×28 | · | 18, 30 | 18, 16 | · | `F2AA 32BA` |
| dash-02 | 264, 232 | 40×32 (5×4) | 36×29 | · | 20, 30 | 20, 16 | · | `F2BE 32CE` |
| dash-03 | 336, 232 | 32×32 (4×4) | 27×27 | · | 16, 29 | 16, 15 | · | `F2D2` |
| dash-04 | 400, 232 | 32×32 (4×4) | 27×28 | · | 16, 30 | 16, 16 | · | `F2E2` |
| balance-01 | 456, 232 | 40×40 (5×5) | 35×40 | · | 18, 40 | 18, 21 | · | `F2F2 3302 3306 030A` |
| balance-02 | 8, 288 | 40×40 (5×5) | 38×40 | · | 18, 40 | 18, 21 | · | `F30B 331B 331F 0323` |
| skid-01 | 72, 288 | 40×40 (5×5) | 31×39 | · | 20, 39 | 20, 20 | · | `F324 3334 3338 033C` |
| stop-01 | 136, 288 | 40×40 (5×5) | 29×39 | · | 22, 39 | 22, 20 | · | `F33D 334D 3351 0355` |
| push-01 | 200, 288 | 40×40 (5×5) | 38×33 | · | 10, 36 | 10, 17 | Mão 39, 21 | `F356 3366 336A 036E` |
| push-02 | 272, 280 | 32×48 (4×6) | 29×41 | · | 18, 44 | 18, 25 | Mão 29, 23 | `F36F 737F` |
| hurt-01 | 336, 288 | 32×32 (4×4) | 28×27 | · | 18, 29 | 18, 10 | · | `F387` |
| hurt-02 | 400, 288 | 32×32 (4×4) | 27×29 | · | 17, 30 | 17, 11 | · | `F397` |
| hurt-03 | 464, 288 | 32×32 (4×4) | 28×28 | · | 18, 30 | 18, 11 | · | `F3A7` |
| fall-01 | 16, 344 | 32×32 (4×4) | 29×30 | · | 12, 31 | 17, 20 | · | `F3B7` |
| fall-02 | 72, 344 | 40×32 (5×4) | 34×26 | · | 25, 24 | 18, 17 | · | `F3C7 33D7` |
| death-01 | 144, 352 | 32×24 (4×3) | 30×23 | · | 15, 23 | 16, 12 | · | `B3DB` |
| rope-01 | 208, 336 | 32×48 (4×6) | 29×42 | · | 23, 43 | 15, 24 | Mão 21, 13 | `F3E7 73F7` |
| zipline-01 | 272, 344 | 32×40 (4×5) | 30×39 | · | 22, 36 | 14, 20 | Mão 21, 10 | `F3FF 340F` |
| hang-01 | 328, 336 | 40×56 (5×7) | 35×51 | · | 32, 28 | 16, 29 | Mão 17, 6 | `F413 3423 B427 2433` |
| swim-01 | 392, 344 | 48×32 (6×4) | 47×27 | · | 8, 24 | 22, 16 | · | `F436 7446` |
| swim-02 | 456, 344 | 48×40 (6×5) | 42×37 | · | 10, 33 | 23, 24 | · | `F44E 745E 3466 146A` |
| leap-01 | 8, 400 | 40×40 (5×5) | 35×39 | · | 12, 34 | 19, 25 | · | `F46C 347C 3480 0484` |
| leap-02 | 72, 400 | 40×40 (5×5) | 34×39 | · | 11, 33 | 19, 21 | · | `F485 3495 3499 049D` |
| cheer-01 | 136, 392 | 40×48 (5×6) | 33×42 | · | 20, 45 | 20, 26 | · | `F49E 34AE 74B2 14BA` |
| board-01 | 192, 392 | 56×48 (7×6) | 55×45 | · | 32, 37 | 32, 18 | Prancha 33, 43 | `F4BC B4CC 74D8 54E0` |
| board-02 | 264, 392 | 48×48 (6×6) | 42×46 | · | 25, 38 | 25, 19 | Prancha 25, 43 | `F4E6 74F6 74FE 3506` |

### Super Ghost em flutuação

| Quadro | Atlas XY | Célula px (tiles) | Tinta px | Corpo px | Pés XY | Centro XY | Contato XY | DPLC |
|---|---|---|---|---|---|---|---|---|
| super-01 | 0, 448 | 40×48 (5×6) | 38×41 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 D50A 3518 051C 0000 051D 0000 051E 0167 151F 1521` |
| super-02 | 40, 448 | 40×48 (5×6) | 36×43 | 32×40 | 22, 47 | 22, 28 | · | `0000 2523 0000 A526 0531 002A 1532 0000 0000 0534 0000 3535 0000 0539` |
| super-03 | 80, 448 | 40×48 (5×6) | 36×41 | 32×40 | 24, 46 | 24, 27 | · | `0000 0000 153A 0000 A53C 3547 054B 0000 0000 0000 054C 0000 154D 154F` |
| super-04 | 120, 448 | 40×48 (5×6) | 38×41 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 7551 0512 0559 1514 155A 055C 0519 155D 0000 0000 055F 0000 0560 0167 0561 0520 0562 0522` |

### Transformação

| Quadro | Atlas XY | Célula px (tiles) | Tinta px | Corpo px | Pés XY | Centro XY | Contato XY | DPLC |
|---|---|---|---|---|---|---|---|---|
| transform-01 | 160, 448 | 32×40 (4×5) | 32×39 | 32×39 | 18, 40 | 18, 21 | · | `0000 E563 0000 2572` |
| transform-02 | 192, 448 | 40×40 (5×5) | 39×35 | 33×35 | 20, 38 | 20, 19 | · | `0000 2575 0000 A578 0000 0519 0583 0056 0000 2584 0587` |
| transform-03 | 232, 448 | 48×40 (6×5) | 41×34 | 33×33 | 25, 38 | 25, 19 | · | `0000 2588 0000 A58B 3596 0000 159A 0000 0000 0000 159C 059E 0000` |
| transform-04 | 280, 448 | 56×56 (7×7) | 51×50 | 36×40 | 27, 50 | 27, 31 | · | `0000 A59F 0000 25AA 0000 95AD 0000 75B7 0000 15BF 0000 15C1 0000 35C3 0000 0000` |
| transform-05 | 336, 448 | 40×48 (5×6) | 40×41 | 34×40 | 21, 46 | 21, 27 | · | `0000 0000 D5C7 055C 0056 15D5 05D7 0000 05D8 0000 05D9 0167 151F 1521` |
| transform-06 | 376, 448 | 40×48 (5×6) | 36×43 | 32×40 | 22, 46 | 22, 27 | · | `0000 0523 05DA 0525 0000 0526 15DB 2529 05DD 152D 15DE 0531 002A 0532 05E0 0000 0000 05E1 0000 25E2 0538 0000 0539` |

### Super Ghost nas ações de jogo

| Quadro | Atlas XY | Célula px (tiles) | Tinta px | Corpo px | Pés XY | Centro XY | Contato XY | DPLC |
|---|---|---|---|---|---|---|---|---|
| super-idle-01 | 416, 448 | 40×48 (5×6) | 38×41 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 D50A 3518 051C 0000 051D 0000 051E 0167 151F 1521` |
| super-idle-02 | 456, 448 | 40×48 (5×6) | 36×43 | 32×40 | 22, 47 | 22, 28 | · | `0000 2523 0000 A526 0531 002A 1532 0000 0000 0534 0000 3535 0000 0539` |
| super-idle-03 | 0, 504 | 40×48 (5×6) | 36×41 | 32×40 | 24, 46 | 24, 27 | · | `0000 0000 153A 0000 A53C 3547 054B 0000 0000 0000 054C 0000 154D 154F` |
| super-idle-04 | 40, 504 | 40×48 (5×6) | 38×41 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 7551 0512 0559 1514 155A 055C 0519 155D 0000 0000 055F 0000 0560 0167 0561 0520 0562 0522` |
| super-idle-05 | 80, 504 | 40×48 (5×6) | 38×41 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 05E5 250B 05E6 850F 3518 051C 0000 051D 0000 051E 0167 151F 1521` |
| super-wait-01 | 120, 504 | 40×48 (5×6) | 38×41 | 32×40 | 22, 44 | 22, 25 | · | `0000 0000 15E7 0000 25E9 1529 15EC 152D 15EE 05F0 002A 15F1 05F3 0000 05F4 0000 05F5 0536 05F6 0538 05F7 0539` |
| super-wait-02 | 160, 504 | 40×48 (5×6) | 36×42 | 32×39 | 22, 45 | 22, 26 | · | `0000 0000 15F8 0000 A5FA 0605 0056 1606 0000 0000 5608 0000 060E` |
| super-wait-03 | 200, 504 | 40×40 (5×5) | 37×39 | 33×38 | 23, 39 | 23, 20 | · | `0000 260F 0000 A612 261D 0000 0620 05E3 1621 0623` |
| super-wait-04 | 240, 504 | 40×40 (5×5) | 39×39 | 33×38 | 21, 39 | 21, 20 | · | `0000 E624 3633 0000 2637 063A` |
| super-wait-05 | 280, 504 | 40×40 (5×5) | 38×40 | 32×39 | 22, 40 | 22, 21 | · | `0000 A63B 162F 1646 0648 0634 1649 264B 05C2 064E` |
| super-wait-06 | 320, 504 | 40×48 (5×6) | 36×43 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 164F 0000 A651 065C 0056 065D 0607 0000 0000 5608 0000 060E` |
| super-walk-01 | 360, 504 | 40×48 (5×6) | 39×41 | 33×40 | 21, 44 | 21, 25 | · | `0000 0000 165E 0000 05E9 1660 1529 1662 152D 1664 05F0 002A 1666 0668 0000 0669 0584 066A 0585 166B 166D` |
| super-walk-02 | 400, 504 | 40×48 (5×6) | 36×43 | 32×40 | 22, 45 | 22, 26 | · | `0000 0000 166F 0000 A671 065C 267C 0000 0000 067F 01A3 3680 0000 0684` |
| super-walk-03 | 440, 504 | 40×40 (5×5) | 36×40 | 32×39 | 24, 40 | 24, 21 | · | `0000 2685 0000 2688 0615 268B 1619 168E 161D 1690 0692 0000 1693 0695` |
| super-walk-04 | 0, 552 | 48×48 (6×6) | 41×41 | 35×40 | 24, 44 | 24, 25 | · | `0000 0000 1696 0000 A698 36A3 0000 0000 16A7 0000 0000 0000 0000 36A9 06AD 0000 0000 0000` |
| super-walk-05 | 48, 552 | 40×48 (5×6) | 38×41 | 32×40 | 22, 44 | 22, 25 | · | `0000 0000 16AE 0000 A6B0 05F0 26BB 05F3 0000 56BE 16C4` |
| super-walk-06 | 88, 552 | 40×48 (5×6) | 36×42 | 32×39 | 22, 45 | 22, 26 | · | `0000 0000 16C6 0000 05FA 16C8 15FD 16CA 1601 16CC 0605 0056 06CE 067E 0000 0000 06CF 059D 06D0 059E 06D1 0572 0000 06D2` |
| super-walk-07 | 128, 552 | 40×40 (5×5) | 36×39 | 32×38 | 24, 39 | 24, 20 | · | `0000 2685 0000 0688 06D3 068A 0615 068B 16D4 1619 16D6 161D 06D8 0000 06D9 0000 16DA 0000` |
| super-walk-08 | 168, 552 | 40×40 (5×5) | 38×40 | 32×39 | 22, 40 | 22, 21 | · | `0000 26DC 0627 26DF 162B 16E2 162F 16E4 1633 16E6 0000 0000 16E8 0000` |
| super-run-01 | 208, 552 | 48×40 (6×5) | 47×40 | 41×39 | 27, 40 | 27, 21 | · | `0000 26EA 0000 0000 16ED 0000 66EF 66F6 064A 055C 0000 0000 0000 16FD` |
| super-run-02 | 256, 552 | 48×48 (6×6) | 45×44 | 41×41 | 27, 46 | 27, 27 | · | `0000 0000 16FF 0000 0000 1701 0000 6703 0000 270A 065C 170D 067E 0000 0000 0167 0000 070F 0000 1710 1712 0000 0714` |
| super-run-03 | 304, 552 | 48×40 (6×5) | 45×39 | 41×38 | 29, 39 | 29, 20 | · | `0000 063B 1715 0000 0000 1717 0000 6719 7720 0620 0000 1728 0000 0000` |
| super-run-04 | 352, 552 | 48×40 (6×5) | 47×39 | 41×38 | 27, 39 | 27, 20 | · | `0000 272A 0000 0000 172D 0000 672F 16F6 2736 06FB 0739 0636 0000 0000 0000 0000 173A` |
| super-run-05 | 400, 552 | 48×48 (6×6) | 47×41 | 41×40 | 27, 44 | 27, 25 | · | `0000 0000 173C 0000 0000 173E 0000 6740 7747 0668 0000 0167 0000 0520 0000 174F 1751 05F7 0000` |
| super-run-06 | 448, 552 | 48×48 (6×6) | 45×43 | 41×40 | 27, 45 | 27, 26 | · | `0000 0000 1753 0000 0000 1755 0000 1703 0757 3706 0000 170A 0758 065C 170D 067E 0000 0000 0000 0000 3759 075D 0000 0000 0000` |
| super-spin-01 | 0, 600 | 32×32 (4×4) | 31×25 | 25×24 | 15, 29 | 15, 15 | · | `275E 0000 A761 0000` |
| super-spin-02 | 32, 600 | 32×32 (4×4) | 29×24 | 25×23 | 15, 29 | 15, 15 | · | `276C 0167 A76F 0000` |
| super-spin-03 | 64, 600 | 32×32 (4×4) | 29×25 | 25×24 | 17, 29 | 17, 15 | · | `0000 177A 0000 B77C` |
| super-spin-04 | 96, 600 | 32×32 (4×4) | 29×26 | 23×25 | 15, 29 | 15, 15 | · | `043E 1788 0000 A78A 0000` |
| super-spin-05 | 128, 600 | 32×32 (4×4) | 29×27 | 23×26 | 14, 29 | 14, 15 | · | `E795 0633` |
| super-spin-06 | 160, 600 | 32×32 (4×4) | 29×25 | 25×24 | 15, 29 | 15, 15 | · | `06DC D7A4 0000` |
| super-spin-07 | 192, 600 | 32×32 (4×4) | 29×24 | 25×23 | 17, 28 | 17, 14 | · | `0000 17B2 0000 A7B4 0000` |
| super-spin-08 | 224, 600 | 32×32 (4×4) | 31×25 | 25×24 | 15, 29 | 15, 15 | · | `027A 17BF 0000 77C1 07AF 17C9 0000` |
| super-spin-09 | 256, 600 | 32×32 (4×4) | 29×26 | 23×25 | 15, 29 | 15, 15 | · | `27CB 0167 77CE 07A1 27D6` |
| super-spin-10 | 288, 600 | 32×32 (4×4) | 27×27 | 23×26 | 16, 30 | 16, 16 | · | `0523 17D9 0167 B7DB` |
| super-dash-01 | 320, 600 | 48×40 (6×5) | 44×33 | 38×32 | 23, 36 | 23, 22 | · | `0000 27E7 0000 27EA 0000 67ED 0056 67F4 0000 17FB 06AA 07FD 0000` |
| super-dash-02 | 368, 600 | 48×40 (6×5) | 48×33 | 44×32 | 26, 36 | 26, 22 | · | `0000 17FE 0000 0000 0000 1800 0000 0000 5802 7808 0000 0167 070F 0810 0811 01F4` |
| super-dash-03 | 416, 600 | 32×32 (4×4) | 29×24 | 25×23 | 17, 29 | 17, 15 | · | `0000 1812 0000 A814 0000` |
| super-dash-04 | 448, 600 | 32×32 (4×4) | 29×27 | 23×26 | 14, 29 | 14, 15 | · | `281F 6798 1822 0518 1824 0000` |
| super-balance-01 | 0, 640 | 48×48 (6×6) | 41×41 | 35×40 | 24, 44 | 24, 25 | · | `0000 0000 1826 0000 05E9 1828 1529 182A 152D 182C 082E 002A 082F 003B 0000 0000 1830 0832 0000 5833 2839 01F4` |
| super-balance-02 | 48, 640 | 40×48 (5×6) | 39×42 | 35×39 | 20, 45 | 20, 26 | · | `0000 0000 183C 0000 A83E 0849 0236 184A 0000 0000 084C 06C3 084D 06C5 184E 002A 0850` |
| super-skid-01 | 88, 640 | 48×48 (6×6) | 41×42 | 35×41 | 24, 45 | 24, 26 | · | `0000 0627 9851 018E 285B 082E 0000 185E 0000 0000 0000 0860 0861 0000 5862 1868 083B 086A` |
| super-stop-01 | 136, 640 | 48×48 (6×6) | 41×41 | 35×40 | 24, 44 | 24, 25 | · | `0000 0000 1826 0000 186B 0829 286D 082B 1870 182C 082E 2872 0000 0000 0056 0875 0832 0000 5833 2839 01F4` |
| super-push-01 | 184, 640 | 48×40 (6×5) | 43×38 | 37×37 | 23, 39 | 23, 20 | Mão 40, 18 | `0000 1876 0716 0000 A878 2883 0000 01ED 0056 1886 0620 2888 088B 0000` |
| super-push-02 | 232, 640 | 48×48 (6×6) | 41×43 | 37×40 | 23, 45 | 23, 26 | Mão 40, 24 | `0000 0000 188C 0000 A88E 4899 0000 189E 0000 0000 48A0 0683 0000 0684 0000 0000` |
| super-hurt-01 | 280, 640 | 40×40 (5×5) | 37×36 | 31×35 | 22, 38 | 22, 19 | · | `0000 18A5 063D B8A7 07A1 0056 08B3 07FA 05F7 28B4 08B7` |
| super-hurt-02 | 320, 640 | 40×40 (5×5) | 35×33 | 31×32 | 22, 36 | 22, 17 | · | `0000 28B8 0000 28BB 086D 28BE 0870 28C1 05F0 28C4 0000 18C7 0586 0587` |
| super-hurt-03 | 360, 640 | 40×32 (5×4) | 36×31 | 32×30 | 24, 31 | 24, 12 | · | `0000 18C9 06D9 0000 78CB 061A 18D3 38D5` |
| super-fall-01 | 400, 640 | 48×32 (6×4) | 42×31 | 36×30 | 36, 27 | 24, 16 | · | `0000 18D9 06D9 B8DB 38E7 0000 0000 18EB` |
| super-fall-02 | 448, 640 | 40×32 (5×4) | 40×30 | 36×29 | 32, 23 | 20, 16 | · | `072A A8ED 0000 28F8 0620 28FB` |
| super-death-01 | 0, 688 | 56×32 (7×4) | 52×26 | 46×25 | 21, 27 | 29, 16 | · | `28FE 0000 2901 0609 0000 1904 0683 0000 2906 2909 0167 690C 0633` |
| super-rope-01 | 56, 688 | 48×40 (6×5) | 41×36 | 35×35 | 35, 31 | 24, 20 | Mão 31, 12 | `0000 1913 0167 B915 3921 0000 0000 1925 0927 0000 1928 092A 0000` |
| super-zipline-01 | 104, 688 | 48×32 (6×4) | 47×31 | 41×30 | 38, 29 | 27, 16 | Mão 34, 10 | `0000 292B 0000 A92E 3939 0648 0000 0667 093D` |
| super-hang-01 | 152, 688 | 48×48 (6×6) | 41×44 | 35×43 | 35, 39 | 24, 24 | Mão 28, 5 | `0000 0000 193E 0000 0915 0940 0917 0000 0941 191A 3942 0946 067C 1947 0000 0000 0000 0831 0167 0927 0918 0000 091C 0928 0920 0929 0924 092A 0949 0000` |
| super-swim-01 | 200, 688 | 48×32 (6×4) | 48×31 | 42×30 | 16, 29 | 26, 16 | · | `0000 294A 0000 294D 0000 6950 7957` |
| super-swim-02 | 248, 688 | 48×32 (6×4) | 46×31 | 42×30 | 16, 29 | 26, 16 | · | `06DC 295F 0000 2962 0000 0965 1951 1966 1955 1957 0968 095A 2969 095E` |
| super-leap-01 | 296, 688 | 48×40 (6×5) | 48×38 | 42×37 | 21, 37 | 26, 20 | · | `0000 06EA 196C 0000 0000 196E 0000 6970 7977 092D 297F 0000 0000` |
| super-leap-02 | 344, 688 | 48×40 (6×5) | 46×40 | 42×37 | 21, 38 | 26, 21 | · | `0000 2982 0000 0000 1985 0000 6987 798E 0000 2996 0000 0000` |
| super-cheer-01 | 392, 688 | 40×48 (5×6) | 40×41 | 34×40 | 21, 44 | 21, 25 | · | `0000 1999 065F 0000 199B 0661 086D 299D 0870 29A0 07AF 29A3 0668 0000 09A6 0167 29A7 083A 09AA 01F4` |
| super-board-01 | 432, 688 | 48×48 (6×6) | 46×45 | 40×39 | 27, 39 | 27, 22 | Prancha 27, 42 | `0000 29AB 0000 0000 99AE 79B8 09C0 0000 09C1 077F 39C2 39C6` |
| super-board-02 | 0, 736 | 48×48 (6×6) | 44×48 | 40×39 | 27, 40 | 27, 23 | Prancha 27, 43 | `0000 29CA 0000 0000 19CD 0553 29CF 0510 29D2 0514 39D5 0519 19D9 0000 0000 0000 49DB 29E0 003B` |

## Conferência do pacote

A auditoria de 20/11/2026 reconstruiu os quadros pelo banco 4 bpp, pelas listas DPLC e pelas peças. Conferiu 132 quadros, 42 sequências, 2.531 tiles de origem e 396 combinações de quadro e paleta. Para repetir a comparação, leia os índices publicados, aplique a linha CRAM correspondente e compare os pixels nas mesmas coordenadas da célula. A inspeção de anatomia compara separadamente a máscara de cada quadro Super, suas dimensões e seus pontos de contato. [Auditoria do pacote](../../../../.scratch/ghost-art/refinement/output/audit.json) · [Auditoria corporal](../../../../.scratch/ghost-art/qa/auditoria-corpos.json)
