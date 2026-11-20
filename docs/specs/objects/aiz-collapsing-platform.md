# Terra que desmorona em Angel Island, Ato 1

**Status** · Especificada para Sonic 3 & Knuckles. Analista de Disassembly, 2026-11-20. Fontes lidas no commit `73de97c`.

Sonic ou Tails arma o desmoronamento ao ficar de pé sobre a terra. Depois de uma espera curta, a plataforma se divide com um único estrondo. As peças se soltam em cascata. Durante parte da queda, o jogador ainda pode correr sobre o perfil original. `sonic3k.asm:44854@73de97c`, `sonic3k.asm:44890@73de97c`, `sonic3k.asm:45434@73de97c`, `sonic3k.asm:45481@73de97c`.

## Identificação da cena

O ID `$04` da lista de objetos de AIZ1 corresponde a `Obj_CollapsingPlatform`. A entrada da combinada está em `sonic3k.asm:44824@73de97c` e a do cartucho Sonic 3 em `s3.asm:36914@73de97c`. A inicialização escolhe o mapeamento segundo o ato interno. Aqui interessa o da floresta verde. `Levels/Misc/Object pointers - S3 Set.asm:5@73de97c`, `sonic3k.asm:44825@73de97c`, `Lockon S3/LockOn Data.asm:101@73de97c`.

**Coordenada da captura.** A consulta pontual à lista de AIZ1 na ROM combinada local, montada somente para leitura em 2026-11-20, confirmou que nenhum registro de plataforma tem centro em X = 7459, Y = 957. Se esse par for o canto superior esquerdo da câmera, a janela de 320 × 224 px contém o centro de uma plataforma desse ID. [dedução] Essa interpretação é compatível com o enquadramento. A coordenada informada serve como referência de reprodução. Formato e origem da consulta em `sonic3k.asm:37477@73de97c`, `sonic3k.asm:37785@73de97c` e `Split/sk.txt:656@73de97c`. [Formato de objetos da fase](../level/objects.md)

## Do pouso à separação

1. **Superfície inteira.** Cada jogador testa o topo inclinado. Na subida o jogador atravessa por baixo. Para pousar, os pés precisam alcançar o perfil de altura dentro do intervalo horizontal da plataforma. O perfil é lido da ROM, amostrado a cada dois pixels e espelhado horizontalmente quando o objeto está invertido. `sonic3k.asm:44832@73de97c`, `sonic3k.asm:44870@73de97c`, `sonic3k.asm:41866@73de97c`, `sonic3k.asm:42111@73de97c`, `sonic3k.asm:41767@73de97c`, `sonic3k.asm:45540@73de97c`.
2. **Disparo da espera.** O objeto consulta o estado de apoio dos dois jogadores antes de atualizar a colisão do quadro. No primeiro quadro em que encontra ao menos um apoiado, arma a espera. A partir daí, sair de cima ou pular preserva a contagem. São sete atualizações de desconto. Na seguinte o desmoronamento começa. [dedução] Chamando de P o quadro em que a colisão registra o primeiro pouso, P+1 arma e P+9 divide, no fluxo normal de atualização. `sonic3k.asm:44849@73de97c`, `sonic3k.asm:44854@73de97c`, `sonic3k.asm:44861@73de97c`, `sonic3k.asm:44875@73de97c`.
3. **Separação e som.** O quadro de mapeamento avança duas posições, do desenho inteiro para a versão recortada com a mesma silhueta. Cada entrada de peça desse quadro ganha um movimento independente. Todas compartilham a origem da plataforma e mantêm o deslocamento gráfico local de sua peça. O primeiro registro reaproveita o próprio objeto e os demais ocupam vagas posteriores. Se a alocação falhar, ficam as peças já criadas. O jogo desenha a primeira, libera o registro de carregamento da fase se houver e pede **uma vez** `sfx_Collapse` (`$59`), inclusive com criação parcial. `sonic3k.asm:45434@73de97c`, `sonic3k.asm:45440@73de97c`, `sonic3k.asm:45454@73de97c`, `sonic3k.asm:45460@73de97c`, `sonic3k.asm:45472@73de97c`, `sonic3k.constants.asm:1559@73de97c`.
4. **Cascata.** No mapeamento de AIZ1 são 24 fragmentos em quatro fileiras de seis. Cada peça recebe o atraso associado à sua ordem no quadro. [dedução] Sem espelhamento, a extremidade inferior direita se solta primeiro e a superior esquerda por último. Na mesma fileira, a peça à esquerda espera quatro atualizações a mais. Na mesma coluna, a fileira de cima espera duas a mais. Peças de fileiras e colunas distintas podem começar juntas. Espelhar o objeto inverte o efeito na tela. Para reproduzir a cascata, ler os atrasos da ROM na ordem das peças. `Levels/AIZ/Misc Object Data/Map - Collapsing Platform.asm:19@73de97c`, `Levels/AIZ/Misc Object Data/Map - Collapsing Platform.asm:38@73de97c`, `sonic3k.asm:44833@73de97c`, `sonic3k.asm:45449@73de97c`, `sonic3k.asm:45469@73de97c`, `sonic3k.asm:45484@73de97c`.
5. **Perda de apoio.** Os fragmentos novos apenas desenham enquanto esperam. O fragmento que reaproveitou a plataforma mantém a colisão do topo inteiro durante a própria espera. No quadro em que esse contador chega a zero, solta cada jogador ainda apoiado, limpa os estados de apoio e empurrão e o coloca no ar. Quem já saltou segue sua trajetória. A queda desse fragmento começa na próxima atualização. `sonic3k.asm:44881@73de97c`, `sonic3k.asm:44890@73de97c`, `sonic3k.asm:44904@73de97c`, `sonic3k.asm:45434@73de97c`.
6. **Queda livre.** Cada fragmento começa em repouso e cai verticalmente. A posição acumula a velocidade do início do quadro, com a fração preservada. A gravidade aumenta a velocidade que valerá no próximo quadro. O primeiro passo de queda muda a velocidade e deixa Y onde estava. O fragmento continua atravessando o cenário e é removido quando a marca de visibilidade está desligada. `sonic3k.asm:44919@73de97c`, `sonic3k.asm:36072@73de97c`, `sonic3k.asm:45460@73de97c`, `sonic3k.asm:5446@73de97c`, `sonic3k.asm:36156@73de97c`.

## Valores de referência

| Medida | Valor e unidade | Fonte |
|---|---|---|
| Meia largura do topo sólido | 60 px | `sonic3k.asm:44835@73de97c`, `sonic3k.asm:44872@73de97c` |
| Espera armada | 7 descontos antes do quadro da divisão | `sonic3k.asm:44849@73de97c`, `sonic3k.asm:44857@73de97c` |
| Fragmentos com todas as vagas disponíveis | 24 peças | `Levels/AIZ/Misc Object Data/Map - Collapsing Platform.asm:19@73de97c` |
| Menor atraso usado pela AIZ1 | 22 atualizações da peça | `sonic3k.asm:45486@73de97c`, `Levels/AIZ/Misc Object Data/Map - Collapsing Platform.asm:19@73de97c` |
| Atraso da peça que sustenta o jogador | 48 atualizações da peça | `sonic3k.asm:45485@73de97c`, `sonic3k.asm:44890@73de97c` |
| Aceleração para baixo | `$38` em 8.8, ou 0,21875 px/quadro² | `sonic3k.asm:36078@73de97c` |
| Início dos atrasos na ROM combinada | `$020CB6`, um byte por peça em ordem de mapeamento. AIZ1 usa apenas a quantidade indicada pelo quadro fragmentado. | `sonic3k.asm:44833@73de97c`, `sonic3k.asm:45446@73de97c`, `sonic3k.asm:45484@73de97c` |

**Ordem no quadro.** A rotina de objetos visita as vagas em ordem crescente. Na divisão, os filhos em vagas posteriores já podem descontar a primeira unidade naquele mesmo quadro. A vaga reaproveitada só inicia a própria espera na visita seguinte. Para comparar com um replay, use o quadro do som como origem e registre o contador de cada peça. `sonic3k.asm:36024@73de97c`, `sonic3k.asm:37952@73de97c`, `sonic3k.asm:45450@73de97c`, `sonic3k.asm:45472@73de97c`.

## Casos sintéticos e replay

| Estímulo | Resultado esperado |
|---|---|
| Pousar e saltar logo depois de a espera armar | A plataforma se divide e soa uma vez no mesmo quadro previsto para quem permaneceu em cima. |
| Atribuir a um filho sintético um atraso de 3 | Na terceira atualização de espera ele muda para queda. Na quarta aplica a primeira aceleração. |
| Começar a queda em Y = 100 px com velocidade nula | Ao fim de quatro atualizações de queda, Y = 101,3125 px e a velocidade é +0,875 px/quadro. |
| Impedir todas as alocações adicionais e permanecer no topo | O objeto original continua a sustentar o jogador até vencer seu atraso. Só uma peça fica visível, e o som toca uma vez. |

Para o replay de AIZ1, comparar uma passagem saltando logo após o pouso com outra permanecendo imóvel. Marcar o estrondo, a primeira peça a cair, a perda de apoio e o descarte fora da tela. A verificação acima cobre a fonte e a consulta de localização. O replay quadro a quadro permanece pendente.
