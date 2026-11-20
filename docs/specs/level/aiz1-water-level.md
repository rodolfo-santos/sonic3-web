# Fase: regra real do nível de água da AIZ1 (E6)

| Campo | Valor |
|-------|-------|
| Rotinas | `CheckLevelForWater` (`sonic3k.asm:9787@73de97c`), `Handle_Onscreen_Water_Height` (`sonic3k.asm:8506@73de97c`), `DynamicWaterHeight` (`sonic3k.asm:8617@73de97c`), `DynamicWaterHeight_AIZ1` (`sonic3k.asm:8676@73de97c`), `Sonic_Water` (`sonic3k.asm:22239@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-19 |
| Complementa | `docs/specs/player/water-drowning.md` (física subaquática, bolhas, afogamento) |
| Pedido de origem | `docs/qa/BACKLOG-REFINAMENTO-AIZ1.md`, item E6 |

## Propósito

Responder, para a AIZ1 (Angel Island Ato 1), três perguntas do backlog: existe regra de eventos ou
limites por X que muda o nível da água? O nível é dinâmico por bacia? Há transições?

## Resposta curta

1. **Não existe regra por X, por bacia nem por evento na AIZ1.** A rotina de nível dinâmico da
   AIZ1 não faz nada (`sonic3k.asm:8676-8677@73de97c`). Nenhuma outra rotina da AIZ1 (eventos de
   câmera, objetos, chefe) escreve em `Mean_water_level` ou `Target_water_level`: a busca por essas
   variáveis em `sonic3k.asm@73de97c` só acha escritas na inicialização (`:9811-9843`) e em outras
   fases (por exemplo `:8691-8844` no tratamento de AIZ2, HCZ e LBZ, `:39234`, `:53648`,
   `:105810`, `:112172`, `:134038-134129`).
2. **O nível é um único valor absoluto de Y em pixels, igual para a fase inteira**, lido da tabela
   de alturas iniciais na entrada da fase (`sonic3k.asm:9805-9812@73de97c`).
3. **A água do original é uma linha horizontal única.** Tudo que está abaixo dessa linha, em
   qualquer X, é "água". Não há contorno de bacia. O corte que o Rodolfo vê no penhasco, portanto,
   existe no original **se o valor de 1284 estiver certo**; ver "Pendências" abaixo.

## Armadilha de leitura (já causou erro de interpretação)

O tratamento de `Handle_Onscreen_Water_Height` contém um teste "se a fase é `$100` e a câmera X
está abaixo de `$900`, desliga a divisão de água" (`sonic3k.asm:8521-8524@73de97c`). Esse
identificador de fase `$100` é **Hydrocity Ato 1** (zona 1), não a AIZ1 (zona 0, identificador
`$0000`). O teste **não se aplica à AIZ1** e não pode ser usado como "limite por X" da AIZ1.
[dedução: a numeração de zona do jogo põe AIZ=0 e HCZ=1; confirmada pelo fato de
`CheckLevelForWater` tratar `$0000` como AIZ1 em `sonic3k.asm:9788-9789@73de97c` e pela tabela de
despacho de `DynamicWaterHeight` (`:8640-8676`), onde o primeiro item é AIZ1.]

## Entradas

| Variável (`RAM_MAP.md`) | Tamanho e sinal | Formato | Observação | Fonte |
|-------------------------|-----------------|---------|------------|-------|
| `Current_zone_and_act` | 16 bits | `$0000` = AIZ1 | seleciona a regra | `sonic3k.asm:9788@73de97c` |
| `Camera_Y_pos` | 16 bits | pixels | só para a divisão de tela (visual) | `sonic3k.asm:8527-8528@73de97c` |
| posição Y do jogador/objeto | 16 bits | pixels | comparada com `Water_level` | `sonic3k.asm:22248-22250@73de97c` |

## Saídas e efeitos na RAM

| Variável | O que muda | Em que condição | Fonte |
|----------|------------|-----------------|-------|
| `Water_flag` | vira 1 | na carga da AIZ1 | `sonic3k.asm:9818-9819@73de97c` |
| `Water_level`, `Mean_water_level`, `Target_water_level` | recebem o mesmo valor inicial | na carga da fase | `sonic3k.asm:9839-9843@73de97c` |
| `Water_speed` | vira 1 (px/quadro; irrelevante na AIZ1 porque alvo e média nunca divergem) | na carga da fase | `sonic3k.asm:9846@73de97c` |
| `Water_level` | recebe `Mean_water_level` todo quadro | quadro normal da fase | `sonic3k.asm:8519-8520@73de97c` |
| contador de H-INT (linha de divisão de tela) | recebe `Water_level - Camera_Y_pos`, limitado | todo quadro | `sonic3k.asm:8526-8548@73de97c` |
| `Water_full_screen_flag` | 1 quando a linha de água está no topo da tela ou acima | todo quadro | `sonic3k.asm:8526-8536@73de97c` |

## Constantes

| Nome descritivo | Valor (hex) | Valor convertido | Unidade | Fonte |
|-----------------|-------------|------------------|---------|-------|
| Altura inicial da água da AIZ1 | `$0504` | 1284 | pixels (Y absoluto) | primeira palavra da tabela de alturas iniciais; ver pendência 1 |
| Altura "sem água" (fases sem água) | `$1000` | 4096 | pixels | `sonic3k.asm:9805-9811@73de97c` |
| Velocidade de ajuste do nível | `$01` | 1 | pixel por quadro | `sonic3k.asm:9846@73de97c` |

Conversões feitas com: `printf '%d\n' 0x504 0x1000`.

## Comportamento

1. Na carga da fase, se a fase é AIZ1 (`$0000`), a fase tem água: `Water_flag = 1`
   (`sonic3k.asm:9788-9789,9818-9819@73de97c`). A água é desativada em outras fases por outra ramificação
   (`:9794-9804`), irrelevante aqui.
2. O nível é lido da tabela de alturas iniciais, indexada por (zona * 2 + ato) palavras de 16 bits;
   a AIZ1 usa o primeiro item (`sonic3k.asm:9832-9840@73de97c`). Os três níveis (corrente, médio, alvo)
   recebem o valor.
3. Todo quadro, se `Water_flag` está ligado, a rotina de atualização roda. Se a trava de deformação
   está desligada e o jogador não está morrendo/em estado de rotina >= 6, chama a rotina dinâmica da
   fase (`sonic3k.asm:8508-8516@73de97c`). Na AIZ1 ela retorna sem alterar nada. Em seguida o
   ajuste padrão compara alvo com média: como são iguais, não move (`:8621-8633`).
4. `Water_level` recebe `Mean_water_level` (`:8519-8520`). Portanto, na AIZ1, vale sempre o valor
   inicial.
5. Tela: a linha de divisão é a diferença `Water_level - Camera_Y_pos`. Se essa diferença é zero ou
   negativa (superfície no topo da tela ou acima), a tela inteira usa a paleta de água
   (`Water_full_screen_flag = 1`). Se a diferença é positiva, o contador de H-INT recebe a
   diferença, com teto de 255 quando maior que 222 (`:8526-8548`). Abaixo da linha, a paleta de água
   é aplicada.
6. Jogador: `Sonic_Water` compara `Water_level` com Y do jogador; Y maior que o nível = submerso.
   Entrar e sair da água usa as regras de `docs/specs/player/water-drowning.md` (metade da velocidade
   na entrada, dobro da vertical na saída etc.). O mesmo vale para objetos que consultam
   `Water_level` (bolhas, `Obj_Bubbler`).
7. **Transições:** não há. O nível não sobe, não desce, não muda por X, por bacia, por evento de
   câmera, por chefe nem por interruptor, em toda a AIZ1.

## Aritmética e precisão

- Todas as variáveis de nível são 16 bits em pixels inteiros (sem subpixel).
- Comparação jogador/água é com sinal sobre inteiros (`:22248-22250`).
- Contador de H-INT: 8 bits; diferença maior que 222 vira 255 (`:8542-8548`).

## Casos de borda

- Câmera acima da água por mais de uma tela: o contador fica no teto (255), sem linha visível.
- Câmera abaixo da água: tela inteira com paleta de água, mas o jogador só fica "submerso" por Y.
- Jogador morrendo (rotina >= 6) ou trava de deformação ligada: a rotina dinâmica não roda; na AIZ1
  não muda nada, pois ela é vazia.

## Bugs do original

Nenhum encontrado nesta rotina.

## Situação de jogo que exercita a rotina

AIZ1 com o Sonic caindo da parte alta para a baixa em vários X: a transição "ar para água" ocorre
sempre à mesma cota Y, independentemente de X.

## Vetores de teste sintéticos

| Caso | Entradas | Saídas esperadas | Como foi calculado |
|------|----------|------------------|--------------------|
| Y acima do nível | `Water_level=1000`, jogador Y=999 | fora da água | regra do passo 6 |
| Y igual | `Water_level=1000`, Y=1000 | fora da água (submerso só se Y maior) | passo 6 |
| Y abaixo | `Water_level=1000`, Y=1001 | submerso | passo 6 |
| Linha de tela | `Water_level=1000`, `Camera_Y=900` | contador H-INT = 100 | passo 5 |
| Linha longe | `Water_level=1500`, `Camera_Y=900` | contador 255 | passo 5 (diferença 600 maior que 222) |
| Superfície acima | `Water_level=800`, `Camera_Y=900` | tela cheia de água | passo 5 |

## Pendências e perguntas em aberto

1. **O valor 1284 não foi reconferido por mim.** A tabela de alturas iniciais é um arquivo binário
   incluído pelo montador (`sonic3k.asm:8609-8611@73de97c`), fora do clone parcial (só `.asm`, `.md`,
   `.txt`). O `water-drowning.md` registra `$0504`; a origem declarada é a ROM. Se a engine usa
   1284 e a água "corta o penhasco" onde o jogo original não corta, a causa mais provável **não é a
   regra do nível** (que é fixa) e sim uma destas, a conferir pelo Engenheiro de Verificação com
   a ROM do usuário: (a) o valor lido da ROM do usuário difere de 1284; (b) a engine desenha a água
   por cobertura de tiles em vez de por linha de tela com a paleta de água sobre **tudo** abaixo da
   linha; (c) a engine desenha a água sobre áreas onde o original mostra chão sólido/fundo opaco
   que, na ordem de camadas do VDP, fica acima da paleta de água (plano com prioridade alta). A
   decisão de "reproduzir ou ajustar" é da Gerente de Engenharia.
2. A deformação visual da superfície (ondulação do fundo e do primeiro plano perto da água,
   `AIZ1_ApplyDeformWater`, `sonic3k.asm:104594@73de97c` e tabelas de deslocamento em `:104281`) não
   foi especificada aqui. Pode virar tarefa à parte (D3) se for o caso.
