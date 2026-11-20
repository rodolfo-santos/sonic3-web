# Objetos: pedra quebrável da AIZ (`Obj_AIZLRZEMZRock`)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_AIZLRZEMZRock` (`sonic3k.asm:43878-43945@73de97c`), variantes de quebra `:43946-44000` (parada), `:44153-44240` (lateral), `:44243-44318` (vertical), geradores de fragmentos `:44580-44660` e tabelas em `:44683-44800`, fragmentos em voo `:44040-44100` |
| Dados | `Levels/AIZ/Misc Object Data/Map - Rock.asm` (`@73de97c`), arte `Misc Art 1.nem` (`Split/s3.txt:183@73de97c`), SFX `Sound/SFX/59 - Collapse.asm` |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-20 |
| Complementa | `docs/specs/objects/aiz1-objects.md`, seção 3.4 |
| Pedido de origem | Rodolfo, Desenvolvedor de Engine e Plataforma Web #2 |

## Resumo

A pedra é sólida em todas as faces. O subtipo determina se ela pode ser empurrada, quebrada ou servir de apoio. A variante móvel só se desloca para a esquerda. `sonic3k.asm:43919@73de97c`, `sonic3k.asm:43970@73de97c`, `sonic3k.asm:44511@73de97c`.

## Subtype

- Bits 4 a 6: quadro de mapeamento e tamanho (0 a 2 na AIZ1; 3 a 7 são usados por outras fases).
- Nibble baixo, escolhe a regra (`sonic3k.asm:43925-43945@73de97c`):
  - valor `$F`: variante do Knuckles (fora de escopo; só quebra com Knuckles em cima);
  - bit 2 (`$04`): **quebra lateral**, por corrida contra a pedra;
  - bit 3 (`$08`): **quebra vertical**, por contato em cima ou embaixo;
  - nos demais subtipos, o bit 0 habilita a quebra por pouso rolando e o bit 1 habilita o deslocamento por empurrão. As duas permissões são independentes (`sonic3k.asm:43971@73de97c`, `sonic3k.asm:43976@73de97c`).
- Bit 7 do `subtype` na regra lateral: se ligado, só o Knuckles quebra.
- A lista de depuração da AIZ1 oferece três variantes: subtypes `$04` (quadro 0), `$13` (quadro 1) e `$23` (quadro 2) (`Levels/AIZ/Debug/Act 1.asm:10-12@73de97c`). Quais delas existem no layout da fase está no arquivo de objetos da ROM, que não está no clone; ver Pendências.

## Tamanhos

| Quadro | Meia largura (px) | Meia altura (px) | Fonte |
|--------|------------------|------------------|-------|
| 0 | 24 (`$18`) | 39 (`$27`) | `sonic3k.asm:43868-43875@73de97c` |
| 1 | 24 | 23 (`$17`) | idem |
| 2 | 24 | 15 (`$0F`) | idem |

Caixa sólida: largura da meia largura mais 11, altura da meia altura, centro em `x_pos` (`sonic3k.asm:44004-44011@73de97c`). A arte (Nemesis) vai para o tile `$0333`, paleta linha 1, prioridade `$200`. Na AIZ2 o objeto usa outro mapeamento e outra arte.

## 1. Condições de quebra

### Lateral (`subtype` com bit 2, caso `$04`)

A velocidade horizontal do jogador é guardada **antes** da colisão sólida (que a zera ao encostar). Quebra quando o jogador está empurrando a pedra pelo lado e:
- é Super ou Hyper, ou é o Knuckles (qualquer velocidade, rolando ou não); ou
- está **rolando** (animação 2) com módulo da velocidade guardada maior ou igual a `$480` (1152 = 4,5 pixels por quadro); ou
- tem o Fire Shield: dispensa o "empurrando", mas ainda exige rolando e velocidade de módulo >= `$480`.

(`sonic3k.asm:44190-44225@73de97c`.) Spin dash solto vira rolamento (animação 2), então vale se a velocidade passar de `$480`. Cada jogador (1 e 2) é testado com a própria velocidade. Se não cumpre, a pedra continua sólida e o contato lateral pode pôr o jogador na pose de empurrão, mas esta variante conserva seu X (`sonic3k.asm:43929@73de97c`, `sonic3k.asm:44173@73de97c`).

### Por pouso rolando (`$13`, `$23`)

Quebra no primeiro quadro em que um jogador está **em pé em cima** da pedra e a animação dele, guardada no quadro anterior, era a de rolamento (2), isto é, ele **pousou rolando** (pulo ou queda em bola). Se pousou andando ou parado, a pedra continua inteira e funciona como plataforma. O teste vale para o jogador 1 e para o 2 em separado (`sonic3k.asm:43975-44015@73de97c`). Sem exigência de velocidade mínima.

### Vertical (`subtype` com bit 3)

Quebra quando o jogador encosta na pedra por cima ou por baixo (resultado da colisão sólida); a velocidade Y guardada antes do contato é devolvida ao jogador (`sonic3k.asm:44243-44318@73de97c`).

### O que acontece com o jogador

- **Lateral:** o jogador mantém a velocidade que trazia (`x_vel` e `ground_vel` recebem o valor guardado), sai do estado de empurrar, e leva 4 pixels de empurrão para longe do centro da pedra (4 para a direita se estava à direita; 4 para a esquerda se estava à esquerda). Tails em voo (flag de voo 1) passa à flag 2 e à animação `$21` (`sonic3k.asm:44245-44290@73de97c`). O contador de combo de inimigos é restaurado ao valor anterior (quebrar não soma).
- **Pouso rolando:** o jogador **quica**: fica rolando (raios 14 e 7), `y_vel = -$300` (-3 pixels por quadro), no ar, sem estar mais sobre o objeto (`sonic3k.asm:44040-44065@73de97c`).
- **Vertical:** nenhum quique extra; o jogador continua com a velocidade Y de antes do contato.
- Os dois jogadores que estavam em pé sobre a pedra caem (ficam no ar).

### Empurrão da pedra inteira

Na variante móvel, Sonic precisa estar **à direita** da pedra e pressioná-la pelo lado. A pedra anda **para a esquerda, um pixel por passo**, levando junto quem a empurrou. Com um só jogador mantendo contato, os passos se repetem a cada **17 atualizações elegíveis**, até **64 px** no total. `sonic3k.asm:43895@73de97c`, `sonic3k.asm:43956@73de97c`, `sonic3k.asm:44486@73de97c`, `sonic3k.asm:44508@73de97c`.

**Qual pedra se move.** O bit de valor `$02` habilita o empurrão no caminho comum do objeto. As variantes especial de Knuckles, de quebra lateral e de quebra vertical já receberam outros comportamentos antes desse teste. O bit de valor `$01` habilita, separadamente, a quebra por pouso rolando. Assim, uma pedra pode ser empurrável sem quebrar por pouso. A consulta à lista da floresta verde na ROM combinada local, em 2026-11-20, confirmou pedras empurráveis. Nessa lista, todas as pedras que seguem a rotina de deslocamento têm o bit de quebra por pouso desligado. `sonic3k.asm:43919@73de97c`, `sonic3k.asm:43927@73de97c`, `sonic3k.asm:43935@73de97c`, `sonic3k.asm:43971@73de97c`, `sonic3k.asm:43975@73de97c`, `Split/sk.txt:656@73de97c`.

| Estado observado | Regra por atualização |
|---|---|
| Contato lateral | Antes de resolver a colisão, a pedra guarda o estado de cada jogador. A resolução de contato lateral no chão marca o empurrão no jogador e no registro da pedra. O passo exige **ambas** as evidências para o mesmo jogador: o bit atual na pedra e o bit de empurrão que o jogador já trazia ao entrar na colisão. O centro do jogador após a colisão deve estar estritamente à direita do centro inicial da pedra naquele quadro. `sonic3k.asm:43960@73de97c`, `sonic3k.asm:43970@73de97c`, `sonic3k.asm:41528@73de97c`, `sonic3k.asm:44486@73de97c`, `sonic3k.asm:44508@73de97c`, `sonic3k.constants.asm:179@73de97c`. |
| Primeiro passo e repetição | Há dois contadores diferentes. O temporizador começa zerado em uma vaga limpa. Em cada avaliação elegível, diminui uma unidade. Quando passa de zero para negativo, recarrega e autoriza um passo se ainda houver curso. Assim, um primeiro contato que apenas liga a marca prepara o próximo quadro. Se o jogador já vier marcado e satisfizer o contato, pode deslocar imediatamente. `sonic3k.asm:5446@73de97c`, `sonic3k.asm:36156@73de97c`, `sonic3k.asm:44513@73de97c`. |
| Deslocamento e piso | A cada passo, pedra e jogador perdem um pixel de X inteiro. A consulta de piso parte do centro horizontal da pedra, à altura da sua base, já no novo X. A distância assinada corrige o Y da pedra para acompanhar o terreno. O movimento não tem inércia nem depende do módulo da velocidade de corrida. `sonic3k.asm:43886@73de97c`, `sonic3k.asm:44518@73de97c`, `sonic3k.asm:20087@73de97c`. |
| Interrupção e fim de curso | Ao perder o contato elegível, a pedra fica onde está e o temporizador conserva seu valor. Empurrar pelo outro lado tampouco consome o temporizador ou recupera curso. Retomar pelo lado direito continua a contagem. Esgotado o curso, a pedra continua sólida. O passo de empurrar é silencioso. O estrondo pertence à quebra. `sonic3k.asm:43969@73de97c`, `sonic3k.asm:44487@73de97c`, `sonic3k.asm:44509@73de97c`, `sonic3k.asm:44518@73de97c`. |
| Dois jogadores | A pedra avalia primeiro o jogador principal e depois o parceiro, com o mesmo X de referência da pedra. Os dois consomem o mesmo temporizador quando elegíveis. O passo leva somente o jogador cuja avaliação venceu a espera. `sonic3k.asm:44490@73de97c`, `sonic3k.asm:44515@73de97c`, `sonic3k.asm:44521@73de97c`. |
| Saída e retorno à área | Se houver registro de reaparecimento, cada passo salva a distância total já percorrida e marca a instância ativa. Ao recriar a pedra pelo layout, o jogo recua X em relação à origem, desconta o trecho percorrido do curso inicial e volta a ajustar Y ao piso. O temporizador entre passos pertence à instância, enquanto o registro conserva o deslocamento. `sonic3k.asm:43894@73de97c`, `sonic3k.asm:43942@73de97c`, `sonic3k.asm:44523@73de97c`. |

| Campo ou medida | Valor e unidade | Fonte |
|---|---|---|
| Estado de empurrão do jogador | Bit 5 de `status`, chamado `Status_Push` | `sonic3k.constants.asm:179@73de97c` |
| Temporizador entre passos | Palavra em `+$40`, recarga de 16 avaliações elegíveis | `sonic3k.asm:44515@73de97c` |
| Curso restante, `child_dx` | Palavra em `+$42`, inicializada com 64 px. Para esta pedra o campo ocupa dois bytes. | `sonic3k.constants.asm:44@73de97c`, `sonic3k.asm:43895@73de97c`, `sonic3k.asm:44518@73de97c` |
| Velocidade média, um jogador em contato contínuo | −1/17 px por quadro após o primeiro passo. Entre passos, X fica fixo. | `sonic3k.asm:44515@73de97c`, `sonic3k.asm:44521@73de97c` |

**Casos sintéticos.** Em piso plano, com temporizador zero, curso de 2 px e contato elegível contínuo pela direita, a pedra anda na primeira e na 18ª avaliações. Uma 35ª avaliação encontra o curso esgotado. Se o jogador se afastar com o temporizador em 3 e voltar já elegível, o próximo passo acontece na quarta avaliação elegível. Ao recriar uma pedra que percorreu 9 px, espera-se X inicial menos 9 px e curso restante de 55 px. [dedução] Resultados calculados a partir de `sonic3k.asm:43946@73de97c` e `sonic3k.asm:44515@73de97c`.

**Replay pendente.** Encostar pela esquerda, repetir pela direita, interromper entre dois passos e voltar depois de tirar a pedra de seu intervalo de carga. Registrar X de ambos, Y da pedra, as duas marcas de empurrão, o temporizador e o curso restante.

## 2. Fragmentos

- Número de fragmentos por quadro da pedra: 8 (quadro 0), 5 (quadro 1), 4 (quadro 2); 6 para o quadro 3, 6 para os quadros 4 a 6 e 2 para o quadro 7 (`sonic3k.asm:44683-44745@73de97c`). O primeiro fragmento é a própria pedra, que se transforma; os outros são objetos novos. Se faltar espaço de objeto, os restantes não nascem, mas o som toca.
- Posição inicial de cada fragmento: o centro da pedra mais um deslocamento fixo por fragmento, em pixels. Quadro 0: (-8,-24), (11,-28), (-4,-12), (12,-4), (-12,4), (4,12), (-12,28), (12,28). Quadro 1: (-4,-12), (11,-12), (-4,-4), (-12,12), (12,12). Quadro 2: (-4,-4), (12,-4), (-12,4), (12,4). Os deslocamentos são sinais de bytes: negativo = para a esquerda ou para cima.
- Velocidades iniciais (8.8, pixels por quadro vezes 256):
  - **Quebra lateral:** os fragmentos voam **no sentido em que o jogador corria**. Para o jogador à direita da pedra (correndo para a esquerda), as velocidades X são negativas; à esquerda, as mesmas com sinal positivo. Quadro 0: X = -`$300`, -`$2C0`, -`$2C0`, -`$280`, -`$280`, -`$240`, -`$240`, -`$200` e Y = -`$300`, -`$280`, -`$280`, -`$200`, -`$180`, -`$180`, -`$100`, -`$100` Para o jogador à esquerda (correndo para a direita): X = +`$2C0`, +`$300`, +`$280`, +`$2C0`, +`$240`, +`$280`, +`$200`, +`$240` e Y = -`$280`, -`$300`, -`$200`, -`$280`, -`$180`, -`$180`, -`$100`, -`$100`. Os quadros 1 e 2 usam os primeiros 5 e 4 pares dessa mesma tabela (`sonic3k.asm:44752-44776@73de97c`).
  - **Quebra vertical e por pouso:** velocidades próprias por quadro, simétricas. Quadro 1: (-`$200`,-`$200`), (`$200`,-`$200`), (-`$100`,-`$1E0`), (-`$1B0`,-`$1C0`), (`$1C0`,-`$1C0`). Quadro 2: (-`$100`,-`$200`), (`$100`,-`$1E0`), (-`$1B0`,-`$1C0`), (`$1C0`,-`$1C0`). O quadro 0 usa a tabela lateral à esquerda (`sonic3k.asm:44743-44790@73de97c`).
- Gravidade: `y_vel` soma `$18` (24 em 8.8, 0,09375 pixel por quadro ao quadrado) a cada quadro, **depois** de mover o fragmento com a velocidade corrente (`sonic3k.asm:44058-44062`).
- Visual: cada fragmento usa um dos quadros 3 a 6 do mapeamento (peças de 24 x 24; 5 e 6 são as versões espelhadas na horizontal dos quadros 3 e 4). O quadro inicial é 3, 4, 5, 6, 3, ... conforme a ordem; depois, a cada 3 quadros de jogo, avança 3, 4, 5, 6, 3 (giro). Prioridade `$80`, bit de prioridade alta ligado, paleta linha 1, largura de corte 24 (`sonic3k.asm:44093-44115`).
- Desaparece quando sai da tela (renderização desligada): não há contador de vida (`sonic3k.asm:44043-44050`). Não colide com o chão.

## 3. Som da quebra

- ID `$59`, nome real `sfx_Collapse` (`sonic3k.constants.asm:1559@73de97c`; arquivo `Sound/SFX/59 - Collapse.asm`). Toca uma vez por quebra, no fim da geração de fragmentos (`sonic3k.asm:44609@73de97c`).
- O efeito tem 4 faixas: FM3 com pan direito (transposição +16), FM4 sem comando de pan, ou seja, centro (nota grave de 16 ticks com modulação), FM5 com pan esquerdo (+16) e PSG3 em ruído (transposição +12, nota repetida 6 vezes com queda de volume). É um som **estéreo aberto**, não de um lado só.
- `sfx_Break` (`$3D`) é o som dos badniks e dos monitores, não o desta pedra.

## 4. A mola amarela do lado da pedra (resposta ao item B)

- **Não existe regra** no objeto da pedra nem no da mola (`Obj_Spring`) que desative, esconda ou adie a mola até a pedra quebrar. A pedra não lê nem escreve em outros objetos além dos jogadores e de si mesma (a única escrita fora é no registro de respawn da própria pedra, `sonic3k.asm:44521-44525@73de97c`). A mola não testa a pedra.
- A pedra é sólida em **todas as faces** (`SolidObjectFull`), inclusive a que cobre a mola. A mola só fica inacessível enquanto a pedra está de pé se a caixa sólida da pedra a cobre ou bloqueia o caminho até ela, o que depende das posições dos dois objetos no layout.
- Quais objetos ficam nessa área, e se a mola está de fato encoberta pelo desenho da pedra ou só atrás dela: a lista de objetos da AIZ1 é um arquivo binário da fase, que não está no clone (`docs/specs/INDEX.md`, decisão 3 de 2026-10-12). Não consigo confirmar posições. Se a mola aparece acessível do lado direito na web, a causa provável é caixa sólida menor que a do original, tamanho de pedra diferente (quadro errado) ou X da mola diferente; comparar com os valores da tabela de tamanhos acima e com as posições lidas da ROM pelo carregador de objetos.
- Ordem de objetos: o jogo cria os objetos da lista em ordem de X conforme a câmera se aproxima; não há dependência entre pedra e mola.

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Velocidade mínima da quebra lateral | `$480` | 1152 (4,5) | 8.8 (px/quadro) | `sonic3k.asm:44219@73de97c` |
| Velocidade Y do quique no pouso | `-$300` | -768 (-3,0) | 8.8 | `sonic3k.asm:44073@73de97c` |
| Gravidade dos fragmentos | `$18` | 24 | 8.8 por quadro | `sonic3k.asm:44058@73de97c` |
| Empurrão lateral do jogador | `4` | 4 | pixels | `sonic3k.asm:44250@73de97c` |
| Intervalo de giro dos fragmentos | `2` | 3 quadros por passo | quadros | `sonic3k.asm:44046@73de97c` |
| ID do som | `$59` | 89 | id de som | `sonic3k.constants.asm:1559@73de97c` |
| Prioridade da pedra | `$200` | 512 | índice | `sonic3k.asm:43893@73de97c` |
| Prioridade dos fragmentos | `$80` | 128 | índice | `sonic3k.asm:44100@73de97c` |
| Tile base da arte | `$0333` | 819 | tile | `sonic3k.constants.asm:1191@73de97c` |

Conversões: `printf '%d\n' 0x480 0x300 0x18 0x59 0x200 0x333`.

## Vetores de teste sintéticos

| Caso | Entrada | Esperado |
|------|---------|----------|
| Quebra lateral rolando | subtype `$04`, Sonic rolando, velocidade guardada +1200 contra a pedra, empurrando | quebra; 8 fragmentos para a direita; Sonic mantém +1200 |
| Lento demais | idem com 1100 | não quebra |
| Em pé, não rolando | idem, andando a 1500 | não quebra (precisa estar rolando) |
| Knuckles | idem, andando a 200 | quebra |
| Pouso rolando | subtype `$13`, Sonic cai rolando em cima | quebra; `y_vel = -768`; 5 fragmentos |
| Pouso andando | subtype `$13`, Sonic cai em pé | não quebra |
| Gravidade | fragmento com `y_vel = -768` | zera após 32 quadros |

## Situação de jogo que exercita a rotina

AIZ1, trecho das pedras na selva: correr rolando contra a pedra alta (lateral), cair rolando sobre a pedra baixa (pouso) e andar contra a pedra sem rolar (não quebra).

## Pendências

1. Subtypes e posições reais das pedras e da mola na AIZ1: só no arquivo de objetos da fase, na ROM.
2. Confirmar na ROM qual das três variantes (`$04`, `$13`, `$23`) existe sobre a mola.
