# Minichefe de Hydrocity, Ato 1

**Status** · Especificada para a ROM combinada Sonic 3 & Knuckles. Leitura da skdisasm no commit `73de97c`, em 2026-12-06, pelo Analista de Disassembly. Os endereços abaixo são deslocamentos em bytes na imagem combinada de 4 MiB.

No fim da HCZ1, uma máquina com quatro foguetes giratórios desce sobre uma arena alagada. Ela mergulha, varre o fundo de um lado a outro, sobe, salta até o centro e liga um redemoinho que puxa quem estiver submerso. São **seis acertos** para destruí-la. Depois dos resultados, o redemoinho final arrasta o jogador para baixo, até o Ato 2. Referências em `sonic3k.asm:139289-139350@73de97c`, `sonic3k.asm:139379-139386@73de97c`, `sonic3k.asm:139536-139581@73de97c`, `sonic3k.asm:140063-140144@73de97c`, `sonic3k.asm:62649-62656@73de97c`, [Hydrocity, Ato 1](../level/hcz1.md) e [Hydrocity, Ato 2](../level/hcz2.md).

| Campo | Valor |
|---|---|
| Rotina | `Obj_HCZMiniboss` em `sonic3k.asm:139289@73de97c`, laço `Obj_HCZ_MinibossLoop` em `sonic3k.asm:139356@73de97c`. Cartucho Sonic 3 em `s3.asm:84794@73de97c`. |
| Endereço de entrada | `$069EA0` (ativação) e `$069F7A` (laço). Foguetes em `$06A2BA`, motor em `$06A4A8`, redemoinho em `$06A51E`. [dedução] Os rótulos genéricos da metade Sonic & Knuckles codificam o endereço. Conferi na imagem local que cada um começa no início de uma rotina. |
| Chamada por | Gerenciador de objetos, pelo registro de tipo `$99` na lista da HCZ1. O catálogo do conjunto 1 aponta esse tipo para a rotina. `Levels/Misc/Object pointers - SK Set 1.asm:154@73de97c`, [objetos](../level/objects.md) |
| Chama | Teste de câmera (`sonic3k.asm:180519@73de97c`), criação de filhos (`sonic3k.asm:177010@73de97c`, `sonic3k.asm:177205@73de97c`), espera (`sonic3k.asm:178035@73de97c`), contato com o piso (`sonic3k.asm:178050@73de97c`), resposta ao toque (`sonic3k.asm:20913@73de97c`), emissor de explosões (`sonic3k.asm:176745@73de97c`), fim de ato (`sonic3k.asm:180463@73de97c`). |

## Entradas, estado e pontos de observação

| Responsável | Entrada ou efeito por quadro | Fonte |
|---|---|---|
| Registro na lista da HCZ1 | O 382º registro (índice 381, em `$1E697E`) da lista em `$1E6090` traz tipo `$99`, subtipo 0 e posição (14112, 1408) px. [dedução] Contagem feita na imagem local, a partir do início da lista. | `Split/sk.txt:658@73de97c`, [objetos](../level/objects.md) |
| Corpo | Posição em 16.16, velocidades com sinal de 16 bits em 8.8. A vida usa o byte de propriedade de colisão. O campo privado de sinais tem oito bits com papéis próprios (abaixo). A altura de repouso fica numa palavra privada, gravada na trava da arena. | `sonic3k.asm:139333-139335@73de97c`, `sonic3k.asm:139382@73de97c`, `sonic3k.constants.asm:36@73de97c` |
| Sinais do corpo | Bit 0: eixo Y travado. Bit 1: eixo X travado. Bit 2: redemoinho ligado. Bit 3: foguetes ligados. Bit 4: fim de ato em curso. Bit 6: motor oculto durante o mergulho. Bit 7: respingo já emitido no trecho atual. | `sonic3k.asm:139305-139342@73de97c`, `sonic3k.asm:139427-139441@73de97c`, `sonic3k.asm:139525-139566@73de97c`, `sonic3k.asm:180466@73de97c` |
| Estado compartilhado | Câmera e seus limites, `Boss_flag`, `Water_level`, `Events_bg+$16`, `_unkFAA2`, `_unkFAA8`, `End_of_level_flag`, travas dos controles e `object_control` dos dois jogadores. O gerador aleatório distribui explosões e bolhas. | `sonic3k.asm:139292-139297@73de97c`, `sonic3k.asm:139595-139625@73de97c`, `sonic3k.asm:140063-140092@73de97c`, [mapa de RAM](../RAM_MAP.md) |

**Convenção de tempo.** Um contador de espera carregado com N vence na atualização N+1. Se a rotina desloca antes de verificar a espera, esse último quadro também desloca. Os tempos abaixo contam atualizações do objeto. `sonic3k.asm:178035@73de97c`.

## Ativação e trava da arena

1. O objeto só segue enquanto a câmera está em Y de 768 a 1024 px e em X de 13568 a 14080 px, extremos incluídos. Fora desse retângulo, é apagado quando sai da janela de objetos. A tabela de limites fica em `$069ED2`. `sonic3k.asm:139290-139291@73de97c`, `sonic3k.asm:139301-139302@73de97c`, `sonic3k.asm:180519-180549@73de97c`.
2. No quadro de ativação, `Boss_flag` vale 1 e o byte `Events_bg+$16` é marcado. Esse byte suspende a animação de tiles da HCZ1. O jogo também pede a lista de arte `$5B`, que traz a arte do minichefe e as explosões de chefe. O teto da câmera passa a 768 px. Nasce o redemoinho, 328 px abaixo do ponto de criação, em (14112, 1736) px. `sonic3k.asm:139292-139298@73de97c`, `sonic3k.asm:54010@73de97c`, `sonic3k.asm:200039-200042@73de97c`, `sonic3k.asm:139860-139864@73de97c`.
3. A cada quadro, até o eixo travar, o limite esquerdo da câmera copia o X da câmera. Assim o jogador não recua. Quando o X da câmera chega a 13952 px, os limites esquerdo e direito coincidem nesse valor. Separadamente, quando o Y da câmera chega a 1592 px, o teto, o piso e o piso-alvo coincidem nessa altura. Os dois eixos travam em quadros independentes. `sonic3k.asm:139305-139325@73de97c`.
4. Com os dois eixos travados, e só com eles, o jogo guarda o limite direito, registra a altura atual como altura de repouso e pede o fade da música. Depois marca os foguetes como ligados e carrega a paleta do chefe na segunda linha (cores 16 a 31). Após 121 atualizações, começa a música de minichefe, que também é gravada como música corrente. `sonic3k.asm:139327-139350@73de97c`, `sonic3k.asm:180123@73de97c`.

| Parâmetro | Valor | Fonte |
|---|---|---|
| Janela de ativação da câmera | X 13568 a 14080, Y 768 a 1024 px | `sonic3k.asm:139301-139302@73de97c` |
| Trava horizontal | X = 13952 px | `sonic3k.asm:139318@73de97c` |
| Trava vertical | Y = 1592 px | `sonic3k.asm:139308@73de97c` |
| Espera entre trava e música | 121 atualizações | `sonic3k.asm:139336-139338@73de97c` |
| Altura de repouso, na entrada direta | 1408 px, o Y do registro, porque o corpo ainda não se moveu | `sonic3k.asm:139335@73de97c` |

## Entrada e ciclo de ataque

A partir da música, o corpo executa uma máquina de doze estados. A cada atualização roda o estado, depois a reação ao dano, depois o desenho e o registro de contato. `sonic3k.asm:139356-139376@73de97c`.

1. **Descida.** Vida 6, raio vertical de 40 px para o teste de piso, foguetes ligados. O corpo desce a 1 px/quadro por 224 atualizações, de 1408 a 1632 px. No primeiro quadro desse estado nascem os quatro foguetes e o motor. `sonic3k.asm:139379-139390@73de97c`.
2. **Pausa e subida.** Para por 60 atualizações e sobe a 4 px/quadro por 56 atualizações, voltando à altura de repouso. Para mais 60 atualizações. `sonic3k.asm:139392-139422@73de97c`.
3. **Escolha da coluna.** O corpo é **reposicionado** de uma vez em X, ainda acima da tela, no X da câmera mais um deslocamento. A tabela em `$06AB0A` tem oito pares de bytes: deslocamento e número de passadas extras. Deslocamento zero vale 256 px. Um índice próprio avança um par por escolha e volta ao início depois do oitavo. Se o deslocamento for menor que 160 px, a varredura será para a direita, senão para a esquerda. `sonic3k.asm:139424@73de97c`, `sonic3k.asm:140415-140440@73de97c`.
4. **Mergulho.** Toca `sfx_Roll`, oculta o motor, rearma o respingo e desce a 4 px/quadro. No primeiro quadro em que o Y inteiro alcança `Water_level`, emite o respingo (abaixo). Ao tocar o piso, com o raio de 40 px, ajusta Y à superfície. A espera de 72 atualizações carregada nesse estado nunca é consultada, porque o contato com o piso decide a transição. `sonic3k.asm:139427-139450@73de97c`, `sonic3k.asm:178050@73de97c`.
5. **Varredura.** Velocidade horizontal de 4 px/quadro no sentido escolhido, por 48 atualizações (192 px). A cada quadro, o corpo se cola ao piso pela distância medida. O sentido guardado é invertido para a próxima varredura. `sonic3k.asm:139452-139468@73de97c`.
6. **Depois da varredura.** O corpo sobe a 4 px/quadro. O contador de passadas extras é decrementado. Se ainda não ficou negativo, o corpo sobe até a altura de repouso mantendo o X onde terminou a varredura e mergulha de novo sem nova escolha de coluna, varrendo de volta. Se ficou negativo, sobe até 264 px abaixo da altura de repouso. Nas duas subidas, o respingo é verificado de novo. `sonic3k.asm:139470-139501@73de97c`, `sonic3k.asm:140390-140396@73de97c`.
7. **Salto ao centro.** Ao chegar à altura-limite, Y é fixado nela e a velocidade vertical permanece em −4 px/quadro da subida. A velocidade horizontal passa a 1,5 px/quadro no sentido guardado, isto é, contrário à última varredura. Por 64 atualizações, a gravidade de 32/256 px/quadro² é somada **antes** de cada deslocamento. O arco sobe 62 px, desce e termina 4 px abaixo do início, depois de 96 px na horizontal. `sonic3k.asm:139503-139523@73de97c`.
8. **Redemoinho.** Toca `sfx_DoorClose`, desliga os foguetes e zera a velocidade horizontal. Espera 160 atualizações, liga o redemoinho por 384, desliga-o e espera mais 128. Durante essas fases o corpo fica parado. `sonic3k.asm:139525-139548@73de97c`.
9. **Retomada.** Religa os foguetes e espera 64 atualizações. Sobe a 32/256 px/quadro por 128 atualizações (16 px). Depois mostra o motor, toca `sfx_LavaBall` e sobe a 4 px/quadro até a altura de repouso. Ao alcançá-la, escolhe a próxima coluna e mergulha no mesmo quadro. O ciclo volta ao passo 3. `sonic3k.asm:139550-139581@73de97c`.

Com a câmera travada em X 13952, as colunas possíveis ficam em 64 ou 256 px da borda da tela. Uma varredura de 192 px leva de uma à outra. O salto de 96 px no sentido oposto termina no centro da tela, em X = 14112, sobre o redemoinho. [dedução] A conta vale porque a tabela só usa os dois deslocamentos descritos no passo 3, conferidos na imagem local. `sonic3k.asm:140415-140440@73de97c`, `sonic3k.asm:139503-139523@73de97c`.

## Foguetes, chama e motor

**Foguetes.** São quatro filhos, de subtipos 0, 2, 4 e 6, criados nos cantos de um quadrado de 48 px em torno do centro. Cada um tem um ângulo X e um ângulo Y de 8 bits e uma velocidade de giro. A cada giro, soma a velocidade ao ângulo X e calcula X = X inteiro do corpo + T(dobra(ângulo X)). Faz o mesmo para Y. A dobra mantém o ângulo abaixo de 128 e reflete os demais para 255 − ângulo. T é uma tabela de bytes com sinal em `$3628A0`, da qual a dobra só alcança os 128 primeiros. O quadro de desenho vem do ângulo Y dividido por 16, numa tabela de 16 bytes em `$06AB50`. A prioridade vale `$200` na primeira metade da volta e `$280` na segunda. `sonic3k.asm:140454-140533@73de97c`, `Lockon S3/LockOn Pointers.asm:465@73de97c`.

| Fase do foguete | Duração | Fonte |
|---|---|---|
| Espera pelo sinal dos foguetes. O contato fica desligado. | Até o sinal | `sonic3k.asm:139653-139658@73de97c` |
| Recarrega os ângulos iniciais do subtipo na tabela de quatro pares em `$06A344`. Subtipos 0 e 2 giram à velocidade 1. Os subtipos 4 e 6 ficam espelhados e **não giram nem acompanham o corpo** nessa fase. | 64 atualizações | `sonic3k.asm:139659-139675@73de97c`, `sonic3k.asm:139677-139691@73de97c` |
| Todos giram à velocidade 1. | 64 atualizações | `sonic3k.asm:139682-139686@73de97c`, `sonic3k.asm:139698-139700@73de97c` |
| Velocidade 2 com contato perigoso ligado. | 32 atualizações | `sonic3k.asm:139703-139708@73de97c` |
| Velocidade 4, chama visível, `sfx_LevelProjectile`. | Até o corpo desligar os foguetes | `sonic3k.asm:139711-139719@73de97c`, `sonic3k.asm:139741-139745@73de97c` |
| Velocidade 4 até o ângulo X igualar o ângulo de repouso do subtipo, lido na tabela de quatro bytes em `$06A45C`. Então desliga o contato e oculta a chama. | Até 64 atualizações | `sonic3k.asm:139747-139770@73de97c` |
| Velocidade 2. | 32 + 32 atualizações | `sonic3k.asm:139763-139768@73de97c`, `sonic3k.asm:139721-139726@73de97c` |
| Velocidade 1. Só os subtipos 4 e 6 giram e acompanham o corpo. Depois, volta à espera. | 64 atualizações | `sonic3k.asm:139728-139739@73de97c`, `sonic3k.asm:139693-139696@73de97c` |

**Chama.** Cada foguete cria uma chama filha, decorativa e sem classe de contato. Ela só é desenhada em quadros pares do contador de interrupções e enquanto a chama do foguete está ligada. Três tabelas indexadas pelo ângulo Y do foguete dividido por 16 dão a prioridade (palavras em `$06ABF8`), o deslocamento X/Y (pares de bytes com sinal em `$06AC18`) e o quadro (bytes em `$06AC38`). Se o foguete estiver espelhado, o deslocamento X troca de sinal. A chama some quando o foguete vira detrito. `sonic3k.asm:139776-139800@73de97c`, `sonic3k.asm:140543-140614@73de97c`.

**Motor.** Filho perigoso preso 36 px abaixo do centro do corpo. Tem a mesma regra de quadros pares e só é desenhado e tocado enquanto o motor não está oculto. É apagado na derrota. `sonic3k.asm:139802-139813@73de97c`, `sonic3k.asm:139787-139800@73de97c`.

## Redemoinho, bolhas e respingos

**Redemoinho.** Usa o mapeamento do chefe, quadro `$16`, com meias dimensões de desenho 16 × 40 px. Na primeira atualização em que aparece na tela, copia as 16 cores de `Pal_HCZMinibossWater` para a segunda linha da paleta de água. Ao ver o redemoinho ligado no corpo, toca `sfx_FanBig`, cria 30 bolhas e acelera a animação. Em seguida fica ativo: captura e puxa os jogadores, toca `sfx_BossRotate` de forma contínua e gira com três quadros. Quando o corpo o desliga, marca o próprio bit 3, solta os jogadores, desacelera a animação e volta a esperar no quadro `$16`. `sonic3k.asm:139843-139938@73de97c`.

**Captura.** A cada atualização ativa, as duas inscrições são apagadas e refeitas. Um jogador é inscrito quando seu Y inteiro é maior ou igual a 1704 px, isto é, 32 px acima do centro do redemoinho. Não há teste horizontal. O segundo jogador também precisa estar vivo, com rotina menor que 6. O inscrito recebe a atração no mesmo quadro. Se seu `object_control` era zero, ele fica preso: no ar, com `object_control` 1, animação `$F`, sem spin dash e com as três velocidades zeradas. Com o bit 0 de `object_control`, o próprio código do personagem deixa de movê-lo. `sonic3k.asm:140276-140315@73de97c`, `sonic3k.asm:22009-22010@73de97c`.

**Atração.** Calcula a distância horizontal entre o X inteiro do objeto puxado e o do redemoinho. Até 3 px, a aceleração de 64/256 px/quadro² segue o sentido da velocidade atual. Acima de 112 px, a velocidade é zerada antes. Nos outros casos, e depois desse zeramento, acelera para o centro. A prioridade de desenho do puxado vira `$100` com velocidade não negativa e `$300` com velocidade negativa. Isso dá a ilusão de órbita. O X em 16.16 soma a velocidade deslocada 8 bits. No eixo Y, se o puxado estiver mais de 16 px acima do centro, desce 0,5 px. Se estiver mais de 16 px abaixo, sobe 0,5 px. `sonic3k.asm:140330-140384@73de97c`.

**Soltura.** Liga o estado no ar, zera `object_control` e devolve a prioridade `$100`. A velocidade horizontal da órbita é mantida. `sonic3k.asm:140249-140256@73de97c`.

**Bolhas do redemoinho.** São 30, com o mapeamento do gerador de bolhas e a arte em tile `$45C`. Cada uma soma ao X do redemoinho um byte aleatório com sinal, e ao Y um valor de 0 a 63 menos 8. Os dois bits baixos desse valor escolhem o quadro inicial e um de quatro roteiros de animação, em `$06AE46` a `$06AE52`. A bolha sofre a mesma atração. Anima por 32 atualizações e para no quadro inicial do roteiro. Quando o redemoinho marca o bit 3, anima mais 32 e é apagada. `sonic3k.asm:139953-140008@73de97c`, `sonic3k.constants.asm:1418@73de97c`.

**Respingo.** Ao cruzar a superfície, o corpo toca `sfx_Splash`, **zera `Slotted_object_bits`** e cria três respingos na altura `Water_level`, em X do corpo, −16 e +16 px. O segundo e o terceiro esperam 8 atualizações. Cada um anima um roteiro em `$06AE3B` e se apaga ao fim. A arte vem de `ArtUnc_DashDust` por DPLC em `$362C7E`, e o mapeamento de nove quadros está em `$362C24`. Os três ocupam vagas de 16 tiles a partir do tile `$3FC`. `sonic3k.asm:139815-139841@73de97c`, `sonic3k.asm:140402-140412@73de97c`, `sonic3k.asm:140773@73de97c`, `sonic3k.constants.asm:1222@73de97c`, `Lockon S3/LockOn Pointers.asm:468-469@73de97c`.

## Colisões e dano

As caixas dão **semilargura × semialtura** em torno do centro. A classe decide entre aceitar ataque e ferir o jogador. `sonic3k.asm:20749@73de97c`, `sonic3k.asm:20913@73de97c`.

| Alvo | Meias dimensões | Resultado e fonte |
|---|---|---|
| Corpo | 24 × 24 px | Aceita ataques. Classe de inimigo, índice `$0F`. `sonic3k.asm:140669-140673@73de97c`, `sonic3k.asm:20765@73de97c` |
| Foguete | 8 × 8 px | Fere, só nas fases com contato ligado. Índice `$0B`. Sem imunidade de escudo. `sonic3k.asm:139705@73de97c`, `sonic3k.asm:20761@73de97c` |
| Motor | 8 × 16 px | Fere em quadros pares, enquanto visível. O escudo de fogo protege. Índice `$12`. `sonic3k.asm:140683-140686@73de97c`, `sonic3k.asm:139806@73de97c`, `sonic3k.asm:20768@73de97c`, `sonic3k.constants.asm:37@73de97c` |
| Redemoinho, bolhas, chama, respingos | sem contato | Não ferem. O redemoinho age pela captura descrita acima. `sonic3k.asm:140679-140682@73de97c`, `sonic3k.asm:140687-140703@73de97c` |

Um ataque válido ao corpo desconta um ponto, desliga a caixa do corpo e inverte as velocidades do atacante. Contam a invencibilidade, a rolagem, o spin dash, o planeio ou deslizamento de Knuckles e, para Tails voando fora da água, o setor das caudas. A proteção do escudo de fogo vem do bit 4 da reação do objeto. `sonic3k.asm:20913-20960@73de97c`, `sonic3k.asm:21039@73de97c`, `sonic3k.constants.asm:188@73de97c`.

**Reação ao acerto.** No primeiro quadro com a caixa desligada e vida restante, o temporizador vale 32 e soa `sfx_BossHit`. Enquanto ele corre, o status recebe o bit 6. Sete cores da segunda linha da paleta normal, as de índice 4, 7, 9, 10, 11, 13 e 14, alternam a cada atualização. A lista de endereços está em `$06ACC6`. As duas fileiras de sete cores ficam em `$06ACD4`, a normal primeiro e a de clarão depois. O primeiro quadro usa o clarão e o último usa a normal. Depois de 32 atualizações, o bit 6 é limpo e, se o quadro de desenho for 0, a caixa salva volta ao corpo. Com vida zero, a mesma verificação leva à derrota. `sonic3k.asm:140621-140652@73de97c`, `sonic3k.asm:140663-140668@73de97c`.

## Derrota, placa e descida ao Ato 2

1. **Derrota.** O sexto acerto zera a vida. O corpo passa a esperar 64 atualizações ainda desenhado, cria o emissor de explosões e para o cronômetro. São 31 explosões, uma a cada 3 atualizações, entre −32 e +31 px em cada eixo. O jogo soma 1000 pontos. O motor some. Na atualização seguinte, o redemoinho fica passivo e sem contato. Se estava desacelerando, solta os jogadores na hora. `sonic3k.asm:140654-140660@73de97c`, `sonic3k.asm:179742-179755@73de97c`, `sonic3k.asm:180900-180915@73de97c`, `sonic3k.asm:176745@73de97c`, `sonic3k.asm:17681@73de97c`, `sonic3k.asm:140225-140240@73de97c`.
2. **Detritos.** Os foguetes viram detritos com as entradas 8 a 11 do índice de velocidades compartilhado. O X troca de sinal no foguete espelhado. Caem com gravidade, piscando, até sair da tela. `sonic3k.asm:178222-178228@73de97c`, `sonic3k.asm:179266@73de97c`.
3. **Fim da espera.** O corpo deixa de ser desenhado e cria o retorno gradual da música. O fade dura 121 atualizações, depois volta a música da fase pelo ato aparente ou a invencibilidade. O corpo marca `_unkFAA2`, vira o controle da placa, aloca o objeto pós-resultados e solta quatro peças do casco. São os quadros `$1B` a `$1E`, que caem piscando com as entradas 8 a 11. `sonic3k.asm:179748-179755@73de97c`, `sonic3k.asm:180396-180445@73de97c`, `sonic3k.asm:139583-139593@73de97c`, `sonic3k.asm:140145-140157@73de97c`.
4. **Controle da placa.** Marca `_unkFAA8` e o bit 4 do corpo e espera 120 atualizações. Então limpa `Boss_flag` e cria a placa. Ao ver o bit 4, o redemoinho cria cinco destroços, quadros `$1F` a `$23`, com as entradas 7 a 11 e sem gravidade. Solta os jogadores registrados na última captura e se apaga. `sonic3k.asm:180463-180490@73de97c`, `sonic3k.asm:139940-139951@73de97c`, `sonic3k.asm:140158-140172@73de97c`.
5. **Resultados.** A montagem dos resultados do Ato 1 em Hydrocity envia `Events_fg_5`, que dispara a troca do terreno para a HCZ2. Faltando 289 quadros, o ar dos dois jogadores volta a 30 e toca `mus_GotThroughAct`. No fim, o ato aparente passa a 2, o checkpoint é limpo, `_unkFAA8` é zerado e entra o cartão do ato. Esse cartão, dentro da fase, zera tempo e anéis e chama a música do Ato 2. Ao terminar, marca `End_of_level_flag`. `sonic3k.asm:62649-62656@73de97c`, `sonic3k.asm:62662-62671@73de97c`, `sonic3k.asm:62748-62760@73de97c`, `sonic3k.asm:62262-62276@73de97c`, `sonic3k.asm:62318@73de97c`.
6. **Objeto pós-resultados.** Quando `_unkFAA8` zera, limpa os controles lógicos, trava os dois controles e põe `object_control` do jogador 1 em `$80`. No mesmo valor de `_unkFAA8`, o controle da placa devolve o controle aos dois jogadores. Com `End_of_level_flag`, cria dois carregadores no modo Sonic e Tails, ou um nos outros modos. Depois de o carregador marcar o bit 0, conta 48 atualizações, criando uma bolha de vórtice em cada uma, e se apaga. `sonic3k.asm:139595-139625@73de97c`, `sonic3k.asm:180497-180503@73de97c`.
7. **Carregador.** É invisível. Espera o jogador 1 ficar submerso. Então zera `_unkFAA2`, o que libera a água dinâmica da HCZ2, e marca o bit 0 do pai. Destrava o controle do seu jogador: o 1 no subtipo 0, o 2 no subtipo 2. Se o jogador 2 não estiver submerso, o segundo carregador se apaga antes de destravá-lo. O carregador prende o jogador do mesmo modo que o redemoinho, parte da posição dele e desce a 2 px/quadro. A cada quadro copia sua posição inteira para o jogador. `sonic3k.asm:140063-140112@73de97c`.
8. **Pêndulo.** O centro é o X da câmera mais 160, fixado na captura. A velocidade horizontal inicial é sinal(d) × máx(0, 256 − 2·|d|) × 16 em 8.8, com d = X − centro. Depois, a cada quadro, soma 1 px/quadro² na direção do centro. No quadro em que o lado muda, essa soma acontece duas vezes. `sonic3k.asm:140173-140217@73de97c`.
9. **Chegada.** Com Y maior ou igual a 2088 px, o carregador do jogador 1 restaura o controle do jogador, zera o teto guardado da câmera e cria os objetos que abrem os limites aos poucos até os do Ato 2. O do jogador 2 só restaura o controle. Os dois se apagam. Os limites do Ato 2 já tinham sido guardados ao fim do cartão. `sonic3k.asm:140114-140143@73de97c`, `sonic3k.asm:180447@73de97c`, `sonic3k.asm:180506-180510@73de97c`, `sonic3k.asm:180666-180700@73de97c`.
10. **Bolhas de vórtice.** Nascem em X = câmera + 160 + byte aleatório com sinal e Y = `Water_level` + 8 + (0 a 31). Descem a 2 px/quadro, sofrem a mesma mola do carregador e vivem 192 atualizações. Fora da tela, são apagadas. A velocidade horizontal calculada pela regra do pêndulo é **sobrescrita** por 32 × |deslocamento sorteado|, sempre para a direita. `sonic3k.asm:140010-140061@73de97c`.

## Arte, paletas e recursos na ROM

| Recurso na ROM do usuário | Início na imagem combinada | Fonte |
|---|---|---|
| Paleta do chefe, 16 cores para a segunda linha normal | `$06AE56` | `Split/sk.txt:116@73de97c`, `sonic3k.asm:140828@73de97c` |
| Paleta do redemoinho, 16 cores para a segunda linha de água | `$06AE76` | `Split/sk.txt:117@73de97c`, `sonic3k.asm:140831@73de97c` |
| Arte Nemesis do chefe, 248 tiles a partir do tile `$304` | `$368400` | `Split/s3.txt:162@73de97c`, `Lockon S3/LockOn Pointers.asm:494@73de97c`, `sonic3k.constants.asm:1212@73de97c` |
| Mapeamento do chefe e filhos, 36 quadros | `$3629E0` | `Lockon S3/LockOn Pointers.asm:467@73de97c` |
| Mapeamento do respingo, 9 quadros | `$362C24` | `Lockon S3/LockOn Pointers.asm:468@73de97c` |
| DPLC do respingo | `$362C7E` | `Lockon S3/LockOn Pointers.asm:469@73de97c` |
| Tabela de giro dos foguetes | `$3628A0` | `Lockon S3/LockOn Pointers.asm:465@73de97c` |
| Colunas do mergulho, oito pares | `$06AB0A` | `sonic3k.asm:140440-140448@73de97c` |
| Ângulos iniciais e de repouso dos foguetes | `$06A344` e `$06A45C` | `sonic3k.asm:139673@73de97c`, `sonic3k.asm:139772@73de97c` |
| Quadros dos foguetes e posição da chama | `$06AB50`, `$06ABF8`, `$06AC18`, `$06AC38` | `sonic3k.asm:140454-140600@73de97c` |
| Cores do acerto | Endereços em `$06ACC6`, cores em `$06ACD4` | `sonic3k.asm:140663-140668@73de97c` |

[dedução] Os endereços da metade Sonic 3 saem da soma dos tamanhos em `Lockon S3/LockOn Pointers.asm` a partir de `$200000`. Os de `Split/s3.txt` recebem o mesmo acréscimo. Na imagem local, conferi a contagem de quadros pelo primeiro deslocamento de cada mapeamento e o cabeçalho Nemesis de 248 tiles, que preenche os tiles `$304` a `$3FB`. As conversões de base foram feitas com `printf`. Os descritores de objeto ficam em `sonic3k.asm:140669-140707@73de97c` e as listas de filhos em `sonic3k.asm:140710-140760@73de97c`. Ver também [descompressão Nemesis](../compression/nemesis.md).

## Áudio

| Quando | Pedido | Fonte |
|---|---|---|
| Arena travada | `cmd_FadeOut` (`$E1`) | `sonic3k.asm:139339-139340@73de97c`, `sonic3k.constants.asm:1447@73de97c` |
| 121 atualizações depois | `mus_Miniboss` (`$2E`), gravado como música corrente | `sonic3k.asm:139346-139350@73de97c`, `sonic3k.constants.asm:1508@73de97c` |
| Início de cada mergulho | `sfx_Roll` (`$3C`) | `sonic3k.asm:139429-139430@73de97c`, `sonic3k.constants.asm:1530@73de97c` |
| Respingo na superfície | `sfx_Splash` (`$39`) | `sonic3k.asm:140404-140405@73de97c`, `sonic3k.constants.asm:1527@73de97c` |
| Fim do salto ao centro | `sfx_DoorClose` (`$91`) | `sonic3k.asm:139527-139528@73de97c`, `sonic3k.constants.asm:1615@73de97c` |
| Redemoinho ligado | `sfx_FanBig` (`$C0`) uma vez, depois `sfx_BossRotate` (`$BF`) contínuo | `sonic3k.asm:139890-139891@73de97c`, `sonic3k.asm:139914-139915@73de97c`, `sonic3k.constants.asm:1662-1663@73de97c` |
| Chama dos foguetes acesa | `sfx_LevelProjectile` (`$67`), uma vez por foguete | `sonic3k.asm:139716-139717@73de97c`, `sonic3k.constants.asm:1573@73de97c` |
| Subida rápida | `sfx_LavaBall` (`$70`) | `sonic3k.asm:139570-139571@73de97c`, `sonic3k.constants.asm:1582@73de97c` |
| Acerto com vida restante | `sfx_BossHit` (`$6E`) | `sonic3k.asm:140629-140630@73de97c`, `sonic3k.constants.asm:1580@73de97c` |
| Explosões da derrota | `sfx_Explode` (`$B4`) | `sonic3k.asm:176931@73de97c`, `sonic3k.constants.asm:1650@73de97c` |
| Fim da espera da derrota | `cmd_FadeOut`, depois a música da fase pelo ato aparente | `sonic3k.asm:180396-180445@73de97c` |
| Resultados e cartão | `mus_GotThroughAct` (`$29`), depois a música do Ato 2 | `sonic3k.asm:62670-62671@73de97c`, `sonic3k.asm:62276@73de97c`, `sonic3k.constants.asm:1503@73de97c` |

## Aritmética e precisão

- Posições em 16.16 e velocidades em 8.8 com sinal. O deslocamento comum soma a velocidade estendida e deslocada 8 bits. A gravidade do salto é somada à velocidade antes do deslocamento. `sonic3k.asm:139519-139523@73de97c`.
- O índice de coluna é um byte que avança de 2 em 2, mascarado a 14. Os ângulos dos foguetes são bytes que transbordam módulo 256. `sonic3k.asm:140415-140420@73de97c`, `sonic3k.asm:140454-140460@73de97c`.
- Os foguetes leem só a parte inteira do corpo e gravam só a parte inteira de sua posição. `sonic3k.asm:140496-140541@73de97c`.
- A atração usa a diferença inteira de 16 bits e compara a magnitude sem sinal. O deslocamento vertical de 0,5 px soma `$8000` à posição 16.16. `sonic3k.asm:140330-140384@73de97c`.
- O pêndulo dobra a distância em 16 bits e satura em zero antes de multiplicar por 16. `sonic3k.asm:140198-140218@73de97c`.

## Peculiaridades do original

| Comportamento | Onde | Efeito visível | Reproduzir? |
|---|---|---|---|
| Nos 64 primeiros quadros após o sinal, os foguetes 4 e 6 não atualizam a posição. Na descida inicial, o corpo anda 64 px enquanto eles ficam parados. | `sonic3k.asm:139665-139668@73de97c`, `sonic3k.asm:139689-139690@73de97c` | Dois foguetes ficam para trás e depois saltam ao lugar | pendente: decisão da Gerente de Engenharia |
| O respingo da subida é verificado com o corpo ainda no fundo, então sai no primeiro quadro da subida, não ao cruzar a superfície. | `sonic3k.asm:139484-139501@73de97c`, `sonic3k.asm:140390-140396@73de97c` | Respingo antecipado | pendente: decisão da Gerente de Engenharia |
| Cada respingo zera `Slotted_object_bits`, liberando as vagas de qualquer outro objeto que as use. | `sonic3k.asm:140406@73de97c` | [dedução] Sem efeito visível na arena, onde só o respingo usa vagas | pendente: decisão da Gerente de Engenharia |
| Derrota com o redemoinho ativo não solta os jogadores até o bit 4, cerca de 64 atualizações depois. | `sonic3k.asm:140225-140240@73de97c`, `sonic3k.asm:139940-139951@73de97c` | Jogador congelado durante as explosões | pendente: decisão da Gerente de Engenharia |
| A velocidade inicial das bolhas de vórtice é sobrescrita e fica sempre positiva. | `sonic3k.asm:140031-140032@73de97c` | Bolhas partem para a direita | pendente: decisão da Gerente de Engenharia |
| A espera de 72 atualizações do mergulho e um bloco de seis palavras após a captura nunca são lidos. | `sonic3k.asm:139434@73de97c`, `sonic3k.asm:140319-140325@73de97c` | Nenhum | pendente: decisão da Gerente de Engenharia |

## Diferenças no cartucho Sonic 3

- Sem a correção `FixBugs`, o cartucho Sonic 3 pede `mus_EndBoss` (`$19`) em vez da música de minichefe e não grava a música corrente. A combinada sempre usa `mus_Miniboss`. `s3.asm:84852-84861@73de97c`, `sonic3k.asm:139346-139350@73de97c`, `sonic3k.constants.asm:1487@73de97c`.
- A chama e o motor não declaram a imunidade do escudo de fogo no cartucho Sonic 3. `s3.asm:85285-85289@73de97c`, `s3.asm:85310-85314@73de97c`, `sonic3k.asm:139780@73de97c`, `sonic3k.asm:139806@73de97c`.
- Na derrota, o cartucho Sonic 3 usa uma espera com desenho e sem o retorno gradual da música. `s3.asm:86161-86166@73de97c`.

## Verificação e casos de borda

Casos sintéticos com entradas inventadas e saídas calculadas pelas regras acima.

| Situação | Resultado esperado |
|---|---|
| Altura de repouso 1000 px, descida a 1 px/quadro por 224 atualizações, depois subida a 4 px/quadro por 56 | Y = 1224 ao fim da descida e de volta a 1000 ao fim da subida. |
| Câmera em X 5000. O par da tabela tem deslocamento zero e uma passada extra | X do corpo = 5256. Varredura para a esquerda. Duas varreduras, a segunda para a direita, antes do salto. |
| Salto a partir de Y = 2000 px com velocidade vertical −4 px/quadro e gravidade de 32/256 | Menor Y = 1938 entre a 31ª e a 32ª atualização. Y final = 2004 após 64 atualizações. |
| Foguete com velocidade 4 e ângulo X 126 | Próximo ângulo 130, dobrado para 125. O X usa T(125). |
| Jogador em X = centro + 2 px, velocidade horizontal −1 px/quadro, redemoinho ativo | Velocidade passa a −1,25 px/quadro e a prioridade fica `$300`. |
| Jogador em X = centro − 150 px, velocidade horizontal −2 px/quadro | Velocidade zerada e depois +0,25 px/quadro. Prioridade `$100`. |
| Jogador em Y = centro − 17 px | Desce 0,5 px no quadro. Em Y = centro − 16 px, não muda. |
| Carregador com d = +40 px | Velocidade inicial (256 − 80) × 16 = 2816/256 = 11 px/quadro para a direita. |
| Dois jogadores atacam o corpo com 2 de vida na mesma janela | O primeiro tira um ponto. O segundo encontra a caixa desligada até o fim das 32 atualizações de reação. |

**Replay pendente.** Com Sonic e Tails, entrar na arena, ficar submerso durante um redemoinho e saltar para fora dele. Depois derrotar o chefe durante um mergulho e seguir até o carregador soltar os jogadores em Y 2088. Registrar posição fracionária, vida, sinais do corpo, ângulos dos foguetes, inscrições do redemoinho, `object_control`, `_unkFAA2`, `_unkFAA8` e pedidos de áudio. A comparação com a ROM e a aprovação da Gerente de Engenharia estão pendentes.

## Perguntas em aberto

1. A profundidade do piso sob a arena depende do layout da HCZ1, não decodificado aqui. [dedução] O limiar de captura em 1704 px fica abaixo da superfície de 1696 px, então o piso deve estar submerso. Confirmar no replay.
2. No quadro em que `_unkFAA8` zera, o objeto pós-resultados trava os controles e o controle da placa os devolve. O efeito final depende da ordem dos dois na lista de objetos.
3. As inscrições do redemoinho não são apagadas na soltura. No bit 4, a última inscrição recebe de novo o estado no ar, mesmo que o jogador já esteja livre. Medir no replay se isso altera algum quadro.
4. Se o jogador 2 não estiver submerso, o segundo carregador se apaga sem destravar o controle 2. Verificar o efeito com Tails controlado pelo computador.
5. O padrão de ataque do chefe final da HCZ2 fica para uma especificação própria.

## Fontes

Lidos em 2026-12-06, no clone da skdisasm no commit `73de97c`: `sonic3k.asm:139289-140842@73de97c`, `sonic3k.asm:176745-176960@73de97c`, `sonic3k.asm:177010@73de97c`, `sonic3k.asm:178035-178060@73de97c`, `sonic3k.asm:178222-178228@73de97c`, `sonic3k.asm:179742-179755@73de97c`, `sonic3k.asm:180396-180549@73de97c`, `sonic3k.asm:180666-180700@73de97c`, `sonic3k.asm:180900-180915@73de97c`, `sonic3k.asm:20749-21060@73de97c`, `sonic3k.asm:62262-62760@73de97c`, `sonic3k.constants.asm:1212-1222@73de97c`, `sonic3k.constants.asm:1447-1663@73de97c`, `Lockon S3/LockOn Pointers.asm:465-494@73de97c`, `Split/sk.txt:116-117@73de97c`, `Split/s3.txt:162@73de97c`, `Levels/Misc/Object pointers - SK Set 1.asm:154@73de97c`, `s3.asm:84794-86342@73de97c`. Endereços conferidos na imagem combinada local do usuário, sem copiar bytes para o repositório.
