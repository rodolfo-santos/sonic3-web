# Super Sonic: pulsação dourada e animação de transformação

**Especificada para Sonic 3 & Knuckles.** Consulta de 2026-11-20 à skdisasm no commit `73de97c`. A entrada da transformação é `Sonic_Transform` ($011A16), o ciclo de cores é `SuperHyper_PalCycle` ($003750) e o intérprete de animação é `Animate_Sonic` ($012600). Endereços relativos ao início da imagem combinada, sem cabeçalho externo. Fontes: `sonic3k.asm:23521@73de97c`, `sonic3k.asm:4640@73de97c`, `sonic3k.asm:24773@73de97c`.

## Onde obter os três tons exatos

O pelo usa as **entradas 2, 3 e 4 da linha 0**, com numeração a partir de zero. A rotina altera três palavras consecutivas a partir do deslocamento de quatro bytes na paleta normal. Em uma fase com água, atualiza também as mesmas entradas na paleta submersa, na mesma fase do ciclo. A seleção da paleta visível cabe ao renderizador por linha de tela. A pele, os sapatos e as outras cores da fase conservam seus próprios índices. `sonic3k.asm:4674-4691@73de97c`. [Troca de paleta na superfície da água](../level/aiz1-water-palette-split.md)

| Paleta | Base na ROM do usuário | Quando usar | Fonte |
|---|---:|---|---|
| Super Sonic em superfície | `$00398E` | Paleta normal | `sonic3k.asm:4865-4875@73de97c` |
| Super Sonic submerso em Angel Island ou IceCap | `$0039CA` | Paleta da água dessas zonas | `sonic3k.asm:4681-4686@73de97c`, `sonic3k.asm:4876-4886@73de97c` |
| Super Sonic submerso nas demais zonas com água | `$003A06` | Paleta da água alternativa | `sonic3k.asm:4684-4691@73de97c`, `sonic3k.asm:4887-4897@73de97c` |

Para obter a palavra exata de uma entrada, ler **16 bits big-endian** em `base + 6 × passo + 2 × (índice − 2)`. Cada passo ocupa seis bytes. Em superfície, os três passos da pulsação começam em `$0039B2`, `$0039B8` e `$0039BE`, nessa ordem. A palavra CRAM guarda três bits de azul nas posições 11 a 9, três de verde nas posições 7 a 5 e três de vermelho nas posições 3 a 1. A mesma regra de leitura vale para as duas bases submersas. As bases e os dados de animação abaixo foram conferidos por correspondência binária na ROM local. A ADR-0010 prevê carregar as cores da ROM do jogador em tempo de execução. `sonic3k.asm:4666-4677@73de97c`, `sonic3k.asm:4752-4772@73de97c`, `docs/research/hardware.md:201`, `docs/DECISIONS.md:264-267`.

## Quando as cores mudam

Contar uma atualização por chamada da rotina de paleta da fase. O relógio de cores é independente do relógio da animação do sprite. O cursor da paleta é de 16 bits, o temporizador e a fase do ciclo ocupam um byte cada. A troca acontece quando o temporizador passa de zero. `sonic3k.constants.asm:597-599@73de97c`, `sonic3k.asm:3137-3139@73de97c`, `sonic3k.asm:4640-4651@73de97c`.

| Momento | Resultado visível e duração | Fonte |
|---|---|---|
| Entrada, partindo do cursor zerado | Sonic entra na animação imediatamente. A cor aguarda o temporizador inicial `$0F`. Contando de 1 a partir da primeira chamada de paleta após a ativação, o passo 0 é escrito na chamada 16. | `sonic3k.asm:23521-23527@73de97c`, `sonic3k.asm:4647-4651@73de97c` |
| Transição do azul para o dourado | Os passos 0 a 5 avançam a cada dois quadros (recarga 1). O sexto e último é escrito na chamada 26. Nesse momento Sonic recupera o controle. | `sonic3k.asm:4649-4656@73de97c`, `sonic3k.asm:4664-4677@73de97c` |
| Pulsação sustentada | O primeiro dourado do ciclo, passo 6, entra na chamada 28, pois a transição deixou o temporizador em 1. Daí em diante a recarga é 6. Os passos 6, 7 e 8 duram sete quadros cada e o ciclo se repete a cada **21 quadros**. | `sonic3k.asm:4651@73de97c`, `sonic3k.asm:4752-4772@73de97c` |
| Fim da forma Super | O jogo volta ao mapeamento normal e prepara o passo 5. A primeira escrita espera o saldo do temporizador corrente. As seguintes percorrem os passos até 0 a cada quatro quadros (recarga 3), encerrando no azul normal. | `sonic3k.asm:23650-23662@73de97c`, `sonic3k.asm:4697-4722@73de97c` |

**Duas particularidades da versão comercial.** O jogo deixa de exibir o passo 9 do dourado. A variante opcional `FixBugs` o inclui. Há também uma falha distinta na reversão: o jogo limpa apenas parte do cursor de paleta. Uma segunda transformação na mesma fase pode buscar a primeira cor fora da paleta de Sonic e encurtar a entrada. A cronologia acima descreve a primeira transformação com cursor zerado. A primeira particularidade define a pulsação do original solicitada por Rodolfo. A reprodução da falha na segunda transformação fica para decisão da Gerente de Engenharia. `sonic3k.asm:38@73de97c`, `sonic3k.asm:4707-4719@73de97c`, `sonic3k.asm:4758-4769@73de97c`, `sonic3k.asm:23521-23527@73de97c`.

## Pose, movimento e som

No cartucho, o jogador aciona a transformação com um novo toque de pulo durante um salto elegível. O caminho comum verifica a habilidade aérea, os escudos e a invencibilidade antes das condições de esmeraldas, dos 50 anéis e do cronômetro da fase. Sete Super Esmeraldas selecionam a forma Hyper, com outro ciclo de cores. A transformação de Sonic usa uma única sequência de poses. A rotina de entrada não escolhe uma sequência distinta para o chão. `sonic3k.asm:23400-23414@73de97c`, `sonic3k.asm:23432-23450@73de97c`, `sonic3k.asm:23468-23506@73de97c`, `sonic3k.asm:23521-23539@73de97c`.

Ao ativar, Sonic usa o mapeamento de Super Sonic e a animação **`$1F`**. Durante a entrada, o controle normal de movimento fica suspenso e a animação e a carga dos gráficos continuam. Para resolver cada pose, usar o mapeamento e a lista de carregamento de padrões (DPLC) da forma Super. As poses da transformação usam a arte principal de Sonic. `sonic3k.asm:22008-22021@73de97c`, `sonic3k.asm:22043-22052@73de97c`, `sonic3k.asm:23521-23527@73de97c`, `sonic3k.asm:25251-25274@73de97c`. [Leitura de sprites e DPLC](sprites.md)

O roteiro de poses começa em **`$012CA4`** na ROM combinada. Na primeira atualização da animação, a pose inicial já aparece. A recarga do temporizador é 2, ou **três quadros por posição do roteiro**. As poses `$D2` e `$D3` ficam seis quadros cada. A pose `$D4` fica três. A seguir, `$D5` e `$D6` se alternam quatro vezes como par, três quadros por pose. Se outra ação não substituir a animação, são 39 quadros de poses e, na 40ª atualização, o roteiro seleciona a animação 0. O controle já pode ter voltado pela paleta. Concluir o roteiro e devolver o controle são dois eventos diferentes. `General/Sprites/Sonic/Anim - Sonic.asm:112@73de97c`, `General/Sprites/Sonic/Anim - Sonic.asm:119@73de97c`, `sonic3k.asm:24773-24811@73de97c`, `sonic3k.asm:24835-24840@73de97c`, `sonic3k.asm:4668-4672@73de97c`.

**Som de entrada.** O ID completo de `sfx_SuperTransform` é **`$9F` (159)**. O valor `$0F` inicializa o relógio de cores. No quadro em que a transformação é aceita, o jogo solicita o efeito uma vez por `Play_SFX` e, em seguida, o tema `mus_Invincibility` por `Play_Music`. Tanto a pulsação quanto o avanço das poses usam apenas seus relógios. `sonic3k.constants.asm:1629@73de97c`, `sonic3k.asm:23521-23524@73de97c`, `sonic3k.asm:23545-23550@73de97c`, `sonic3k.asm:1515-1529@73de97c`. [Música e retomada ao perder a forma](../audio/super-sonic-music.md)

## Regra do projeto e critérios de aceite

**Pedido de Rodolfo em 2026-11-20.** A transformação exige segurar o botão de pulo por **cinco segundos contínuos**. A animação, o efeito e o tema começam juntos quando a carga se completa e Sonic está elegível.

**Decisões propostas para os limites do gesto.** Contar tempo de simulação em jogo, preservar o pulo normal e manter a contagem ao decolar ou aterrissar. Assim, se o limite for atingido no chão, usar a mesma animação da transformação aérea. Soltar antes do limite zera a carga. A pausa congela a contagem. Um acionamento consome o gesto até o botão ser solto. Mantêm-se os critérios de elegibilidade da versão do projeto. A referência NTSC de cerca de 59,92 atualizações por segundo alcança cinco segundos no 300º passo completo. `docs/research/hardware.md:336`.

| Situação de teste | Resultado esperado |
|---|---|
| Sonic elegível segura pulo por 299 passos NTSC, solta e volta a segurar. | O segundo gesto começa do zero. Até completar seu próprio limiar, a música e a forma continuam as anteriores. |
| Sonic elegível completa o 300º passo no chão. Repetir completando no ar. | Nos dois casos aparece a primeira pose, há um único pedido do efeito e a música muda. Manter pulo pressionado não inicia outra transformação. |
| Primeira transformação em Angel Island com contador de paleta inicialmente zerado. | Conferir as três entradas nas chamadas 16 e 26, a liberação do controle na 26ª e o início da pulsação na 28ª. Depois de 21 chamadas, o mesmo dourado reaparece. Uma cor vizinha ao pelo deve conservar seu valor. |
| Sonic atravessa a superfície da água durante a pulsação. | A parte submersa usa a base de Angel Island e a parte emersa usa a base normal para o mesmo passo. |
| O último anel acaba e Sonic volta a obter uma carga completa na mesma fase. | Conferir a volta ao azul e registrar a segunda entrada separadamente para identificar a falha do cursor do original. |

**Verificação.** Endereços das três paletas e do roteiro confirmados na metade S&K da imagem local identificada em `docs/specs/rom/`. Cadências calculadas a partir da fonte. O aceite visual e sonoro em gameplay e a revisão pela Gerente de Engenharia permanecem pendentes.
