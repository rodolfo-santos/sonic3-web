# Angel Island, Ato 2: nave bombardeira, Flame Boss, cutscene do Knuckles e queda para Hydrocity

**Status** · Especificada para a ROM combinada Sonic 3 & Knuckles. Leitura da skdisasm no commit `73de97c`, em 2026-12-02, pelo Analista de Disassembly. Os endereços são deslocamentos em bytes na imagem combinada de 4 MiB (4.194.304 bytes). Coordenadas em pixels do mundo, salvo aviso. Esta especificação complementa [Angel Island, Ato 2](../level/aiz2.md), que já cobre o terreno, a água, os limites de câmera e a rolagem automática do bombardeio, e a [Fire Breath](aiz1-miniboss.md), que traz a convenção de espera e o balanço vertical reaproveitados aqui.

O trecho final do Ato 2 tem quatro peças encadeadas. Primeiro a nave de guerra do Dr. Eggman cruza o fundo e despeja bombas no campo, e uma nave pequena de fuga fecha a cena. Depois vem a luta contra o Eggman na nave de chamas (Flame Boss), com oito acertos. Derrotado o chefe, a cápsula e os resultados encerram a luta. Por fim o Knuckles aparece, aperta um botão no chão (ou, quando ele é o personagem, salta e cai pelo vão), a câmera abre para baixo e a fase seguinte, Hydrocity Ato 1, é carregada quando o jogador cai o bastante. `sonic3k.asm:104937-104976@73de97c`, `sonic3k.asm:105303-105381@73de97c`, `sonic3k.asm:138062-138099@73de97c`, `sonic3k.asm:138345-138401@73de97c`, `sonic3k.asm:128831-128951@73de97c`.

## Convenções

- **Espera.** Um contador carregado com N vence na atualização N+1 (a rotina decrementa e só age quando o resultado fica negativo). Os tempos abaixo contam atualizações do objeto, e valem para as esperas do chefe e das cenas. `sonic3k.asm:178035@73de97c`, `sonic3k.asm:105369-105372@73de97c`.
- **Velocidades de 16.16.** Os objetos desta especificação marcados "16.16" guardam a velocidade em 32 bits, parte inteira na palavra alta e fração na baixa, e somam o valor inteiro de 32 bits à posição de 32 bits. Os demais usam velocidade 8.8 comum. `sonic3k.asm:105652-105666@73de97c`, `sonic3k.asm:105453-105458@73de97c`.
- **Variáveis sem nome.** O jogo guarda em RAM duas palavras e três sinais de chefe sem nome descritivo (`sonic3k.constants.asm:724-744@73de97c`). Aqui: *arena_x* é o X de trava, *base_x* e *base_y* são as origens das posições do chefe, *sinal_1* e *sinal_2* são bytes ligados pelo chefe e lidos por objetos da fase, *aguarda_resultados* é o byte que o chefe liga na derrota e o placar baixa, e *knuckles_cena* guarda o endereço do Knuckles da cutscene. Entram no [mapa de RAM](../RAM_MAP.md) quando o implementador pedir.

## 1. Nave bombardeira (Bomber Ship)

### Visão de jogo

Quando o redesenho do fundo termina e o evento de tela chega ao estado de navio, o evento cria o objeto da nave. Ela não é um objeto do mundo: é um segundo plano de fundo grande que desliza para a esquerda e sobe e desce devagar, desenhado por uma segunda câmera (X e Y próprios). As bombas, as hélices e depois a nave de fuga são sprites posicionados em relação a essa segunda câmera, e se movem junto com a rolagem do jogador. `sonic3k.asm:104954-104972@73de97c`, `sonic3k.asm:105494-105510@73de97c`.

### Estado e ordem de atualização

| Campo observável | Valor inicial | Observação | Fonte |
|---|---|---|---|
| X da segunda câmera | 16416 px (`$4020`), fração 0, formato 16.16 | Diminui por atualização | `sonic3k.asm:104957-104961@73de97c` |
| Y de base da segunda câmera | Y da câmera copiada + 2288 px (`$8F0`), alinhado pela máscara de Y | Também é o Y de reposição da nave | `sonic3k.asm:104962-104966@73de97c` |
| Espera até a primeira bomba | 420 (`$1A4`) | A primeira bomba nasce na atualização 421 | `sonic3k.asm:105306@73de97c`, `sonic3k.asm:105369-105372@73de97c` |
| Ponteiro do roteiro de bombas | Início da lista | Avança 4 bytes por bomba | `sonic3k.asm:105305@73de97c`, `sonic3k.asm:105372-105379@73de97c` |
| Filhos criados | Duas hélices | Uma na frente, uma atrás | `sonic3k.asm:105307-105316@73de97c` |
| Paleta | Linha 2 inteira (32 bytes) | Carrega a paleta da nave | `sonic3k.asm:105318-105325@73de97c` |

Cada atualização da nave faz, nesta ordem: (1) subtrai 34816 (`$8800`, 0,53125 px) do X da segunda câmera; (2) se o X inteiro ficou abaixo de 15580 px (`$3CDC`), encerra (item abaixo); (3) calcula o Y da segunda câmera, (4) toca o som da nave a cada 16 atualizações e (5) avança o roteiro de bombas. `sonic3k.asm:105327-105381@73de97c`.

| Parâmetro | Valor | Conversão e unidade | Fonte |
|---|---|---|---|
| Passo de X | 34816 | 0,53125 px por atualização | `sonic3k.asm:105328@73de97c` |
| Limite de saída | X inteiro abaixo de 15580 (`$3CDC`) | Dispara na atualização 1574 (cálculo abaixo) | `sonic3k.asm:105329-105333@73de97c` |
| Limiar entre balanço e subida | X inteiro 15708 (`$3D5C`) | Balanço enquanto X inteiro ≥ 15708 | `sonic3k.asm:105342-105346@73de97c` |
| Balanço | Índice = (X inteiro dividido por 4) com máscara 15 | Soma um deslocamento da tabela de 16 bytes ao Y base | `sonic3k.asm:105353-105359@73de97c` |
| Subida de saída | Y = Y base + (15708 menos X inteiro) dividido por 2 | Soma positiva; o texto do jogo diz "para cima" porque a segunda câmera sobe | `sonic3k.asm:105346-105351@73de97c` |
| Som da nave | Som `$BD`, a cada 16 atualizações | Segundo a contagem global de quadros menos 1 | `sonic3k.asm:105361-105367@73de97c`, `sonic3k.constants.asm:1660@73de97c` |

Conversões feitas com: `printf '%d\n' 0x4020 0x3CDC 0x3D5C 0x8800 0x1A4`. O instante de saída vem da conta 16416 menos 0,53125 vezes N: o X inteiro cai abaixo de 15708 na atualização 1333 (começa a subida) e abaixo de 15580 na atualização 1574. Simulação em aritmética inteira de 32 bits: balanço nas atualizações 1 a 1332, subida de 1333 a 1573, e na 1574 o objeto se transforma na nave pequena.

### Tabelas que ficam na ROM

O implementador lê estas tabelas da ROM do usuário, sem copiá-las para o repositório. Todas ficam dentro da metade Sonic 3 da imagem (o código do Sonic & Knuckles as alcança pela tabela de ponteiros do lock-on). `Lockon S3/LockOn Pointers.asm@73de97c`, [mapa da ROM combinada](../rom/combined-map.md).

| Tabela | Offset | Formato | Conferência |
|---|---:|---|---|
| Deslocamento de balanço | `$23C096` | 16 bytes sem sinal, um por índice de balanço | `Split/s3.txt@73de97c`, bytes lidos na imagem em 2026-12-02 |
| Roteiro de bombas | `$23C0A6` | Registros de 4 bytes: espera em 16 bits, X em 16 bits (coordenada da segunda câmera, big-endian). Encerrado por palavra `$FFFF`. São 21 registros (86 bytes com o terminador) | `$23C0FA` contém o terminador, conferido |
| Posições dos fragmentos de explosão | `$23C0FC` | 8 registros de 8 bytes: X relativo, Y relativo, número da animação, atraso em 16 bits cada | `sonic3k.asm:105469-105483@73de97c`, conferido |
| Roteiro das árvores de fundo | `$23C13C` | Pares: limiar de rolagem do primeiro plano em 16 bits e prioridade de desenho da árvore em 16 bits, encerrado por `$FFFF` | `s3.asm:71518-71536@73de97c`, conferido |
| Paleta da nave | `$23C05A` | 32 bytes (linha 2 inteira) | conferido |
| Paleta da nave pequena | `$23C07A` | 28 bytes, aplicados da segunda cor em diante da linha 2 | conferido |

O roteiro de bombas segue um padrão que o implementador confere ao ler a tabela: três grupos de seis bombas, cada um alternando duas colunas separadas por 48 px, com os grupos espaçados de 128 px entre si (a primeira coluna de cada grupo fica 128 px à esquerda da primeira coluna do anterior), e depois três bombas numa única coluna, 64 px à esquerda da segunda coluna do terceiro grupo. A espera depois da sexta bomba de cada grupo é maior que as dentro do grupo, e as três últimas têm a maior de todas. O tempo de criação de cada bomba é a soma das esperas anteriores mais 1 por registro: com as esperas da ROM de 2026-12-02, a primeira bomba nasce na atualização 421, a décima oitava na 1030 e a última na 1217. Todas nascem antes da saída em 1574. `sonic3k.asm:105369-105381@73de97c`, `s3.asm:71486-71508@73de97c`.

### Hélices

Duas hélices animadas acompanham a nave. A hélice usa a posição Y fixa 2673 (`$A71`) na segunda câmera e um X de base por hélice (16316 e 15820, `$3FBC` e `$3DCC`), com prioridade 128, caixa de 8 × 32 px e animação de quatro quadros com atraso 2. Elas somem quando o evento de tela chega ao estado final (valor 12 do estado do primeiro plano). `sonic3k.asm:105307-105316@73de97c`, `sonic3k.asm:105385-105406@73de97c`, `Levels/AIZ/Misc Object Data/Anim - Act 2 Ship Propeller.asm@73de97c`.

### Bomba

Cada bomba segue três fases. O Y da segunda câmera vale 2656 (`$A60`) no começo. `sonic3k.asm:105408-105510@73de97c`.

1. **Posicionamento.** O Y de base sobe de 2656 a 2688 (`$A80`), 2 px por atualização, em 16 atualizações. A posição do mundo vem da conversão de segunda câmera (abaixo). O sprite aparece nesse trecho.
2. **Espera.** Seis atualizações (contador 6 consumido em 6 atualizações). No fim toca o som de lançamento (`$51`).
3. **Queda.** A velocidade vertical é 16.16 e começa em 0, ganhando 8192 (`$2000`, 0,125 px por atualização ao quadrado) por atualização. A posição soma a velocidade antes de ela aumentar. A cada atualização o jogo mede a distância ao piso. Se a distância é −8 px ou menos (a bomba enterrou 8 px), a bomba explode.

A conversão de segunda câmera para o mundo, usada nas fases de posicionamento e espera, e só para X na queda, é: Y do mundo = Y de base menos o Y da segunda câmera, mais o Y da câmera da tela (já com o deslocamento do tremor aplicado); X do mundo = X da bomba menos o X da segunda câmera, mais o X da câmera. Com isso a bomba avança para a esquerda de acordo com a rolagem do fundo enquanto cai. `sonic3k.asm:105494-105510@73de97c`.

Na explosão a bomba: liga o tremor de tela por 16 quadros (`$10`), toca o som de explosão (`$4E`) e cria 8 sprites de explosão ao redor do ponto de impacto (se houver vaga para o primeiro, cria os demais um a um e para na primeira falha). Cada sprite tem deslocamento, animação (0 ou 1) e atraso próprio vindos da tabela de fragmentos; depois remove a própria bomba. Os 8 atrasos decrescem do primeiro ao último registro, e o último é zero; o implementador lê os valores, os deslocamentos e os números de animação da tabela na ROM do usuário, sem copiá-los para o repositório. `sonic3k.asm:105460-105488@73de97c`, `sonic3k.constants.asm:1548@73de97c`.

### Fragmento de explosão

Cada fragmento espera seu atraso (contador próprio, vence quando fica negativo) e então roda uma de duas animações: a de 5 quadros de mapeamento a partir do 1º (animação 0, 10 passos) ou a de 6 quadros (animação 1, 12 passos), ambas com atraso irregular por passo. O fragmento só causa dano durante o início da animação: ele entra na lista de colisão enquanto o quadro de mapeamento atual é menor que 4 mais o número da animação. A colisão é a de dano `$8B` e a caixa de 64 px de largura. Ao fim da animação o fragmento some. Durante a espera e a animação, se a rolagem de repetição está ativa, o X é recuado pelo mesmo deslocamento da repetição. `sonic3k.asm:105512-105551@73de97c`, `Levels/AIZ/Misc Object Data/Anim - Act 2 Bomb Explosion.asm@73de97c`.

### Árvores de fundo

Depois que a nave sai, o evento de tela de fim de passagem cria um gerador de árvores. Ele só passa a agir quando o X da câmera chega a 17616 (`$44D0`). A partir daí compara o quanto o primeiro plano rolou (desde a criação) com os limiares do roteiro de árvores e cria uma árvore de fundo por registro; ao chegar no terminador, some. Cada árvore usa o Y 233 e parte de um X fixo de 448 (`$1C0`), que diminui com a rolagem: o deslocamento é 3/4 do quanto o primeiro plano rolou desde o nascimento da árvore (a conta é rolagem menos a rolagem dividida por 4, com deslocamento aritmético). A árvore só é desenhada enquanto o X dela está abaixo de 448 e some quando a câmera chega a 18560 (`$4880`). O segundo campo de cada par do roteiro não é X: o gerador o grava na prioridade de desenho da árvore, e os valores alternam entre dois níveis (640 e 896, `$280` e `$380`). `sonic3k.asm:105553-105614@73de97c`, `s3.asm:71518-71536@73de97c`.

### Nave pequena de fuga

Em vez de remover a nave, o objeto vira a nave pequena do Eggman. Ela copia a paleta pequena sobre a linha 2 (da segunda cor em diante), nasce em X 48 e Y 216 (coordenadas usadas diretamente pelo desenho), com velocidade X 16.16 de 5 px por atualização, e espera a câmera chegar a X 18032 (`$4670`). Depois movimenta-se em duas fases: na primeira, a velocidade perde 3712 (`$E80`) por atualização até chegar a −1 px por atualização (−65536); na segunda, a velocidade volta a ganhar 3712 por atualização, até a nave passar de X 576 (`$240`). Cada atualização soma a velocidade e só depois a altera. A cada 16 atualizações a sirene (`$BE`) toca. `sonic3k.asm:105618-105678@73de97c`, `sonic3k.constants.asm:1661@73de97c`.

Ao passar de 576, o objeto: libera a trava de rolagem, zera o estado do evento especial, zera o deslocamento de repetição, passa o limite direito da câmera para 24576 (`$6000`) e se apaga. Simulação com a regra acima, a partir do primeiro quadro depois do portão de câmera: 231 atualizações de movimento. `sonic3k.asm:105642-105650@73de97c`.

## 2. Chefe final: Flame Boss

### Entradas, posição e lado

O objeto 146 (`$92`) de cada rota fica na lista de objetos da fase. O registro de Sonic e Tails fica em (18592, 448) e o de Knuckles em (16672, 1600) (conferidos na imagem; lista de objetos da AIZ2 em `$1E4876`, registro de Sonic e Tails em `$1E59F2` e registro de Knuckles em `$1E59B6`). `Levels/Misc/Object pointers - SK Set 1.asm:147@73de97c`, `sonic3k.asm:138062-138074@73de97c`.

Na criação, o objeto copia três palavras de uma tabela de duas linhas escolhida pelo personagem principal (Knuckles usa a segunda). Elas passam a ser as constantes da luta:

| Constante | Sonic e Tails | Knuckles | Significado | Fonte |
|---|---:|---:|---|---|
| X de trava | 18560 (`$4880`) | 16640 (`$4100`) | Câmera X que arma a luta | `sonic3k.asm:138056-138059@73de97c` |
| X base | 18656 (`$48E0`) | 16736 (`$4160`) | Origem X das posições do chefe | idem |
| Y base | 346 (`$15A`) | 1498 (`$5DA`) | Origem Y das posições do chefe e do limiar da queda | idem |

Conversões: `printf '%d\n' 0x4880 0x4100 0x48E0 0x4160 0x15A 0x5DA`.

### Armamento da luta

O objeto espera sem fazer nada até o X da câmera alcançar o X de trava. Então: fixa os dois limites X da câmera nesse valor, vira um contador de 120 atualizações (`2*60`, vence na 121ª), baixa o volume da música, marca `Boss_flag`, zera os dois sinais do chefe, pede a lista de arte do chefe e das explosões, enfileira a arte do navio de chamas e carrega a paleta do chefe na linha 1. Passadas as esperas, toca a música de chefe final (`$19`), grava-a como música atual e inicia o ciclo. `sonic3k.asm:138075-138107@73de97c`, `sonic3k.constants.asm:1487@73de97c`.

### Vida, dano e piscada

| Item | Valor | Fonte |
|---|---|---|
| Acertos para derrotar | 8 | `sonic3k.asm:138133@73de97c` |
| Colisão enquanto vulnerável | `$16` (tipo chefe, tamanho 6) | `sonic3k.asm:138178@73de97c` |
| Caixa do corpo | 40 de largura × 32 de altura, prioridade 640 | `sonic3k.asm:139064-139068@73de97c` |
| Invencibilidade após dano | 32 atualizações (`$20`) | `sonic3k.asm:138981@73de97c` |
| Som de dano | `$6E` (`sfx_BossHit`), no início da invencibilidade | `sonic3k.asm:138982-138983@73de97c`, `sonic3k.constants.asm:1580@73de97c` |

A rotina de dano roda nos estados em que o chefe é visível e corpo a corpo (estados 4, 6 e 8). Enquanto a colisão está ativa, nada acontece. Quando o toque zera a colisão (acerto recebido): se ainda há vida, inicia o temporizador de 32 atualizações e o som, marca o objeto como "em flash" e, a cada atualização, troca sete cores da linha 2 entre o conjunto normal e um conjunto claro, pela paridade do temporizador. Ao fim, volta ao conjunto normal e, só se o quadro de mapeamento atual for o 0, devolve a colisão original. Se o quadro não for 0 quando o temporizador acaba, a colisão continua desligada e, na atualização seguinte, o temporizador é recarregado com 32 e o som toca de novo, sem perder vida (ver "Comportamentos do original" abaixo). Se a vida é 0, o chefe é derrotado. `sonic3k.asm:138974-139041@73de97c`, `sonic3k.asm:139047-139061@73de97c`.

As sete posições de cor trocadas ficam na linha 2 em deslocamentos 8, 14, 18, 20, 22, 26 e 28 bytes; os valores do conjunto normal e do conjunto claro ficam em duas linhas de sete palavras no código e são lidos de lá. `sonic3k.asm:139018-139030@73de97c`.

### Ciclo de ataque

O ciclo repete quatro posições de tela sorteadas, e em cada uma o chefe pisca, aparece, ataca e some.

1. **Aparecer.** Toca o som de respingo (`$4B`), marca o objeto como oculto e "em transição", zera a colisão, restaura o conjunto normal de cores, define o lado de olhar pelo índice de posição atual (lado direito se o índice é menor que 8) e cria um efeito de respingo no centro. Uma animação de 13 passos pisca o sprite: o quadro `$2B` liga a marca de oculto e o quadro 0 a limpa, então o corpo só fica visível nos passos de quadro 0 (atraso 0 por passo). No fim, torna o corpo visível, ativa a colisão `$16`, e cria um filho animado 48 px acima do corpo. `sonic3k.asm:138130-138181@73de97c`, `sonic3k.asm:139154-139168@73de97c`.
2. **Entrada.** Uma animação curta de 5 passos com atraso por passo roda e, no fim, define o balanço vertical: velocidade Y 192/256 px por atualização, limite 192, aceleração 16/256 e contador de 31 atualizações (vence na 32ª). O corpo oscila (mesma mecânica de balanço da [Fire Breath](aiz1-miniboss.md)) por 32 atualizações. `sonic3k.asm:138184-138208@73de97c`, `sonic3k.asm:138191-138198@73de97c`.
3. **Armar.** No fim do contador, liga o sinal de "atirar" nos filhos. Na primeira passagem do chefe (antes de ter sumido uma vez), o índice de posição passa a 4 e a espera é de 47 atualizações (48), com o sinal de fase 1 ligado depois; segue uma espera de 143 (144). Nas passagens seguintes a espera é de 191 (192) para Sonic e Tails ou 255 (256) para Knuckles. `sonic3k.asm:138211-138245@73de97c`.
4. **Pausa.** Depois, o chefe fica parado por 63 atualizações (64) sem balanço, ainda vulnerável, e desliga o sinal de atirar e outro bit de controle. `sonic3k.asm:138233-138251@73de97c`.
5. **Sumir.** Toca o som de respingo, zera a colisão, restaura as cores, cria o respingo de saída e roda a mesma animação de piscar. No fim, torna o sprite invisível, tira a prioridade alta e escolhe uma nova posição. `sonic3k.asm:138253-138276@73de97c`.
6. **Voo.** O chefe sorteia um índice de posição (0, 4, 8 ou 12) diferente do atual e voa até ele em 128 atualizações (contador 127), com velocidade em 8.8 igual a duas vezes a distância em pixels, em cada eixo, truncada para 16 bits (a conta usa 16.16 e dobra). A orientação do sprite segue o sinal do deslocamento X. Ao chegar, zera as velocidades e volta ao passo 1. `sonic3k.asm:138813-138846@73de97c`, `sonic3k.asm:138279-138297@73de97c`.

As quatro posições de pouso, em pixels relativos ao X e ao Y base:

| Índice | Deslocamento X | Deslocamento Y | Sonic e Tails (mundo) | Knuckles (mundo) | Fonte |
|---:|---:|---:|---|---|---|
| 0 | 88 (`$58`) | 118 (`$76`) | (18744, 464) | (16824, 1616) | `sonic3k.asm:138848-138852@73de97c` |
| 4 | 160 (`$A0`) | 70 (`$46`) | (18816, 416) | (16896, 1568) | idem |
| 8 | 352 (`$160`) | 70 | (19008, 416) | (17088, 1568) | idem |
| 12 | 424 (`$1A8`) | 118 | (19080, 464) | (17160, 1616) | idem |

Conversões: `printf '%d\n' $((0x48E0+0x58)) $((0x15A+0x76)) $((0x48E0+0x160)) $((0x4160+0x1A8))`.

Nos primeiros voos a câmera se abre para o lado da luta. No primeiro voo depois da primeira aparição (estado 12), o limite esquerdo da câmera anda 2 px por atualização até chegar ao X base e o direito anda 2 px por atualização sem teto; nos voos seguintes (estado 14) não se mexem. Com 128 atualizações, o limite direito avança 256 px no primeiro voo. `sonic3k.asm:138279-138291@73de97c`, `sonic3k.asm:138264-138277@73de97c`.

### Lança-chamas e bolas de fogo

O corpo tem dois filhos laterais, a ±20 px do centro e 4 px acima, que seguram as armas. Cada um tem um braço animado e um lançador. Quando o corpo liga o sinal de atirar, o lançador faz uma subida de dois passos (um a cada 4 atualizações, deslocando o bocal conforme o índice de posição) e dispara. O lançador do segundo filho espera 80 atualizações (`$4F`, vence na 80ª) antes de começar. Qual lado é qual fica pendente de replay. `sonic3k.asm:139096-139105@73de97c`, `sonic3k.asm:138427-138480@73de97c`, `sonic3k.asm:138563-138628@73de97c`.

O número de rajadas depende do personagem: Sonic e Tails soltam uma rajada por armamento; Knuckles solta duas, separadas por 48 atualizações (espera 47). Depois da última, o lançador espera 96 atualizações (95) antes de aceitar novo sinal e o corpo continua a pausa. `sonic3k.asm:138600-138636@73de97c`.

Cada rajada cria um bocal de fogo no ponto de saída, deslocado pelo índice de posição: (+3, +5) para a posição 0, (0, +7) para 4 e 8, e (−3, +5) para 12. O bocal anima por 20 passos de atraso 0 (pisca entre o quadro de chama e o quadro vazio), tem colisão `$97` (dano de fogo, anulado por escudo de fogo) e some se o chefe for derrotado. Ao fim da animação, ele solta a bola de fogo e se apaga. `sonic3k.asm:138639-138681@73de97c`, `sonic3k.asm:138922-138934@73de97c`.

| Item da bola de fogo | Valor | Fonte |
|---|---|---|
| Colisão | `$9A` (dano de fogo) | `sonic3k.asm:139078-139080@73de97c` |
| Raio vertical | 12 px | `sonic3k.asm:138690@73de97c` |
| Vida | contador 159 (`$9F`), some na atualização 160 | `sonic3k.asm:138691@73de97c`, `sonic3k.asm:138705-138706@73de97c` |
| Som de criação | `$4D` (projétil) | `sonic3k.asm:138688-138689@73de97c` |
| Velocidade inicial, posições 0 e 12 | 3 px por atualização em X (para fora) e 3 em Y (para baixo) | `sonic3k.asm:138960-138969@73de97c` |
| Velocidade inicial, posições 4 e 8 | 0 em X e 4 px por atualização em Y | idem |
| Deslocamento inicial da bola | (+20, +20), (0, +24), (0, +24), (−20, +20) | idem |
| Rastro | Cria um sprite de chama sem colisão a cada 4 atualizações | `sonic3k.asm:138707-138711@73de97c`, `sonic3k.asm:138728-138739@73de97c` |

Enquanto a velocidade X não é zero, a bola testa o piso a cada atualização e, ao tocá-lo, passa a rastejar sobre o piso (a velocidade Y vira 0 e a animação muda). As bolas verticais (posições 4 e 8, velocidade X zero) não testam o piso e atravessam o terreno até acabar a vida. O movimento usa velocidade 8.8 comum, sem gravidade. `sonic3k.asm:138697-138725@73de97c`.

### Derrota

Zerados os acertos, o chefe: pede o fade da música de nível, congela o cronômetro do HUD (a rotina compartilhada de fim de chefe), esconde o corpo e marca o fim. Segue o roteiro: sinal de derrota 2 ligado, criação de seis detritos de explosão (X de ±16 px nos quatro primeiros e ±12 px nos dois últimos; Y de −16 px nos dois primeiros, +8 px nos dois seguintes e +24 px nos dois últimos; cada um com quadro por subtipo e velocidade indexada), `Boss_flag` zerado, carga da lista de arte da cápsula (e do jogo de animais e explosão) e criação da cápsula de Eggman. Depois o objeto fica esperando o sinal "aguarda resultados" ser baixado pelo placar de resultados. `sonic3k.asm:139005-139011@73de97c`, `sonic3k.asm:138300-138343@73de97c`, `sonic3k.asm:139134-139151@73de97c`.

O sinal de aguarde só é baixado pela rotina de resultados do ato 2 (ato aparente já em 1, ou atos em que o jogo não troca o ato), que também liga o fim de fase e some. `sonic3k.asm:62735-62745@73de97c`, [Fire Breath](aiz1-miniboss.md).

Quando o sinal cai, o objeto: devolve o controle ao jogador 1 e ao 2, restaura a música da fase, trava o controle do jogador 1 com entrada lógica zerada, cria um auxiliar que prende o jogador 2 (se existir), fixa o teto direito da câmera em X base + 344 (`$158`) e cria o objeto que alarga o limite direito aos poucos (aceleração de 0,25 px por atualização ao quadrado). `sonic3k.asm:138323-138343@73de97c`, `sonic3k.asm:178245-178262@73de97c`, `sonic3k.asm:181440-181458@73de97c`.

| Valor | Sonic e Tails | Knuckles | Fonte |
|---|---:|---:|---|
| Teto direito da câmera (X base + 344) | 19000 | 17080 | `sonic3k.asm:138338-138340@73de97c` |
| X de corrida do jogador 1 (X base + 504) | 19160 | 17240 | `sonic3k.asm:138347-138351@73de97c` |
| Y limiar da queda (Y base + 486) | 832 | 1984 | `sonic3k.asm:138395-138398@73de97c` |

Conversões: `printf '%d\n' $((0x48E0+0x158)) $((0x4160+0x158)) $((0x48E0+0x1F8)) $((0x4160+0x1F8)) $((0x15A+0x1E6)) $((0x5DA+0x1E6))`.

### Comportamentos do original

| Caso | Onde | Efeito visível | Reproduzir? |
|---|---|---|---|
| Quadro de colisão exige o quadro 0 | `sonic3k.asm:138997-138999@73de97c` | Se a invencibilidade acaba num quadro de mapeamento diferente de 0, o chefe repete 32 atualizações de piscada e som sem perder vida | pendente: decisão da Gerente de Engenharia |
| Bola vertical sem teste de piso | `sonic3k.asm:138697-138700@73de97c` | A bola das posições 4 e 8 atravessa o chão | pendente: confirmar em replay se a trajetória visível termina antes |
| Sinais 1 e 2 compartilhados | `sonic3k.asm:138242@73de97c`, `sonic3k.asm:138302@73de97c`, `sonic3k.asm:59372@73de97c`, `sonic3k.asm:59612@73de97c` | Dois objetos de fase leem estes sinais (a identidade deles não foi confirmada aqui) | pendente: especificar os consumidores |

## 3. Cutscene do Knuckles e botão (Sonic e Tails)

Se o personagem principal não é o Knuckles, o objeto do chefe, depois de correr até o X de corrida, para o jogador, cria o Knuckles da cutscene (subtipo 4) e carrega a lista de explosões. O Knuckles aparece depois do último resultado e pressiona um botão do chão. `sonic3k.asm:138345-138369@73de97c`, `sonic3k.asm:128641-128651@73de97c`.

### Jogador 1 durante a cena

Enquanto o controle do jogador 1 está travado, o objeto mantém o botão "cima" pressionado, limpa o controle do jogador 2 e renova um temporizador de 5 de apoio de voo do Tails a cada atualização. Quando o controle é destravado (pelo botão), passa a só renovar esse temporizador e espera o Y do jogador 1 chegar ao Y limiar da queda (832). Nesse instante carrega a próxima fase e se apaga. `sonic3k.asm:138377-138401@73de97c`.

### Knuckles da cutscene (subtipo 4)

| Etapa | Comportamento | Fonte |
|---|---|---|
| Criação | Posição (19342, 381) (`$4B8E`, `$17D`) olhando para a esquerda. Começa a música do Knuckles (`$1F`) com transição de fade, carrega a paleta dele na linha 1 e cria um bloco sólido filho em (19208, 376) (`$4B08`, `$178`) | `sonic3k.asm:128849-128866@73de97c`, `sonic3k.asm:134143-134150@73de97c`, `sonic3k.asm:128953-128962@73de97c` |
| Espera | 119 atualizações (`2*60-1`, vence na 120ª) | `sonic3k.asm:128856@73de97c` |
| Caminhada | Anda 2 px por atualização para a esquerda, em animação de corrida, enquanto o X-2 ainda é ≥ 19260 (`$4B3C`) | `sonic3k.asm:128879-128887@73de97c` |
| Parada | Vira para a direita, pose parada (quadro `$1C`) e espera 95 atualizações (`$5F`, 96) | `sonic3k.asm:128889-128899@73de97c` |
| Salto | Velocidade X −1 px por atualização, Y −4 px por atualização (`-$100`, `-$400` em 8.8), gravidade comum, animação de giro, raio vertical 19 | `sonic3k.asm:128910-128923@73de97c` |
| Pouso | Na descida, quando o piso o alcança, o primeiro toque inverte as duas velocidades (um ricochete); o segundo toque corrige o Y pelo piso e o deixa em pose parada | `sonic3k.asm:128926-128946@73de97c` |

O bloco sólido filho tem 8 de largura e é sólido para o jogador (largura 19, alturas 32 e 64). Ele não some enquanto o Knuckles existe porque o estado de remoção nunca é ligado nessa rota. O papel visual dele (apoio ou parede da cena) fica pendente de replay. `sonic3k.asm:128953-128962@73de97c`.

O Knuckles também guarda o próprio endereço numa variável usada pelo botão, que testa a proximidade dele. `sonic3k.asm:128642@73de97c`, `sonic3k.asm:133989-133993@73de97c`.

### Botão (interruptor)

O botão é o objeto 131 (`$83`), de subtipo 0, em (19224, 393) (`$4B18`, `$0189`) na lista de objetos da AIZ2 (registro em `$1E5A04`, conferido). Se o personagem principal é o Knuckles, o botão se apaga. Senão, desloca-se 4 px para baixo, pede a arte do botão cinza e, a cada atualização, testa se o Knuckles da cutscene está dentro da janela de −24 a +23 px (nos dois eixos, relativo ao botão; largura 48 px, limite inferior inclusivo e superior exclusivo). Ao estar, o botão afunda (quadro 1), liga um sinal de botão pressionado e executa a ação pelo subtipo. `sonic3k.asm:133973-134005@73de97c`, `sonic3k.asm:134012-134013@73de97c`.

A ação do subtipo 0 (a da AIZ2):

1. Destrava o controle do jogador 1.
2. Fixa 4096 (`$1000`) como limite inferior de câmera pedido e alvo e cria o objeto que desce esse limite aos poucos (aceleração de 0,5 px por atualização ao quadrado). Isso abre a câmera para baixo para o jogador cair. `sonic3k.asm:134020-134026@73de97c`, `sonic3k.asm:178301-178316@73de97c`.

Os outros subtipos (1, 2 e 3) do mesmo objeto servem a outras fases (gatilho de nível, tremor com água e edição do layout) e ficam fora desta especificação. `sonic3k.asm:134029-134060@73de97c`.

## 4. Knuckles como personagem principal

Com o Knuckles, o chefe usa a segunda linha das constantes (arena inferior), o corpo usa 255 em vez de 191 de espera e o lança-chamas solta duas rajadas. A cutscene e o botão não existem. Depois da corrida até o X de corrida, o chefe mantém o botão de pulo C pressionado até o Knuckles começar a cair (velocidade Y ≥ 0), então: trava o jogador numa pose de queda (quadro `$CB`, controle do objeto `$83`), pede a carga de arte do personagem, fixa 4096 como limite inferior de câmera (pedido e alvo) e cria o objeto que desce o limite aos poucos. Aplica a gravidade comum ao jogador, e, quando o Y passa do limiar (1984), carrega a fase seguinte. `sonic3k.asm:138371-138424@73de97c`.

## 5. Transição AIZ2 para HCZ1

Quando o Y do jogador 1 passa o Y limiar da queda (832 para Sonic e Tails, 1984 para Knuckles), o objeto grava o valor `$0100` no par zona-ato (byte alto zona 1, byte baixo ato 0, Hydrocity Ato 1), copia o mesmo valor para o par aparente, liga a marca de reinício de fase, zera o último starpost e o marcador de entrada em bônus, e apaga a si. O reinício usa o carregador normal da fase. O restante (arte, posição inicial e eventos de Hydrocity) está em [Hydrocity, Ato 1](../level/hcz1.md). `sonic3k.asm:138397-138401@73de97c`, `sonic3k.asm:180728-180734@73de97c`.

O que passa para a fase seguinte é o estado normal de continuidade do jogo (anéis, vidas, placar, personagem). Esta especificação não altera isso. [dedução: o carregador não zera esses valores nesta rota, conforme `sonic3k.asm:180728-180734@73de97c`.]

## Recursos na ROM combinada

| Recurso | Offset | Tamanho | Fonte | Conferência |
|---|---:|---:|---|---|
| Paleta do chefe final | `$069E80` | 32 bytes | `Split/sk.txt:115@73de97c` | Lida na imagem |
| Arte do chefe final (Kosinski modular) | `$365260` | 8002 bytes (`$365260` a `$3671A2`) | `Split/s3.txt:233@73de97c` | Início lido na imagem |
| Paleta do Knuckles da cutscene | `$066912` | 32 bytes | `Split/sk.txt:108@73de97c` | Lida na imagem |
| Blocos e tiles do navio, arte do bombardeio | `$3B1372`, `$3B48C6`, `$399CC4` | | [Angel Island, Ato 2](../level/aiz2.md) | Início do tile e da arte lidos |
| Paleta da nave e da nave pequena | `$23C05A`, `$23C07A` | 32 e 28 bytes | `Split/s3.txt:40-41@73de97c` | Lidas |
| Balanço, roteiro de bombas, fragmentos, árvores | `$23C096`, `$23C0A6`, `$23C0FC`, `$23C13C` | 16, 86, 64 bytes e roteiro de pares | `s3.asm:71483-71536@73de97c` | Conferidos |
| Registro do chefe (Sonic e Tails) | `$1E59F2` | 6 bytes | lista de objetos da AIZ2 | Conferido |
| Registro do chefe (Knuckles) | `$1E59B6` | 6 bytes | lista de objetos da AIZ2 | Conferido |
| Registro do botão | `$1E5A04` | 6 bytes | lista de objetos da AIZ2 | Conferido |

Os endereços de entrada das rotinas de objeto não estão fixados nesta especificação: a imagem não traz mapa de símbolos e o teste diferencial deve localizá-las pela lista de objetos (identificadores 146 e 131) e pela rotina de evento de tela. [dedução: endereços de código exigem montar a skdisasm, fora do escopo de sala limpa.] Conferência da ROM em 2026-12-02 contra a imagem combinada local de 4.194.304 bytes. A conferência de bytes foi feita com `xxd` nessa imagem, e a busca por sequências nos dados do roteiro de bombas, balanço e árvores achou uma única ocorrência de cada.

## Situação de jogo que exercita a rotina

Com Sonic: atravesse o Ato 2 até o X 16000 (câmera) e deixe a nave bombardear até a nave pequena sair pela direita, depois lute com o chefe em X 18560, deixando-o fazer quatro voos, derrote-o (8 acertos), espere os resultados e a corrida até X 19160, e fique no chão até o Knuckles apertar o botão. Repita com Tails e depois com Knuckles (arena inferior, rota de salto e queda). Os replays vêm quando houver ROM.

## Vetores de teste sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|---|---|---|---|
| Saída da nave | Passo 34816 por atualização a partir de 16416 | Balanço nas atualizações 1 a 1332, subida de 1333 a 1573, transformação na 1574 | Simulação inteira de 32 bits em `awk`, 2026-12-02 |
| Bomba nasce | Esperas da ROM, primeira espera 420 | Bomba 1 na atualização 421, bomba 2 na 454, bomba 18 na 1030 | Soma das esperas mais 1 por registro |
| Queda de bomba | Velocidade 0, aceleração 8192 | 33 atualizações para descer 64 px | Simulação inteira, 2026-12-02 |
| Nave pequena | Velocidade inicial 5 px, perda de 3712, parada em −1 px | 231 atualizações até passar de X 576 | Simulação inteira, 2026-12-02 |
| Voo do chefe | Posição (18656+88, 346+118) para (18656+160, 346+70) | Velocidade X = 2 × 72 = 144 (8.8), Y = 2 × (−48) = −96, em 128 atualizações | Regra de dobrar a distância |
| Dano e piscada | Acerto com quadro 0 na expiração | Colisão volta após 32 atualizações; sem repetição | Regra de re-armamento |
| Y de queda | Y base 346, Sonic | Carrega HCZ1 quando Y do jogador ≥ 832 | Soma 346 + 486 |

## Pendências

- Identidade do lado de cada lançador (esquerdo ou direito) e do apoio sólido do Knuckles da cutscene: confirmar em replay.
- Consumidores dos dois sinais compartilhados do chefe (linhas 59372 e 59612).
- Cadência e hit-boxes exatas do bocal de fogo: dependem dos mapeamentos, lidos da ROM em tempo de execução.
- Fontes de arte dos sprites do chefe, da nave pequena e da explosão: o implementador lê da ROM; esta especificação só fixa a ordem dos quadros.
