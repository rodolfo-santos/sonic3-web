# Objetos: árvore oca da AIZ1 (`Obj_AIZHollowTree` e revelação do tronco) (W3)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_AIZHollowTree` (`sonic3k.asm:43641@73de97c`) com captura/solta (`:43709-43815`) e posição do jogador (`:43816-43861`); `Obj_AIZ1TreeRevealControl` (`:104460`); evento de tela `AIZ1_ScreenEvent` (`:104343-104420`) e rotina de reescrita de tiles `AIZ_TreeReveal` (chamada em `:104408`; corpo em `s3.asm:69914-69969@73de97c`) |
| Status | especificada |
| Autor e data | Analista de Disassembly, 2026-11-19 |
| Pedido de origem | `docs/qa/BACKLOG-REFINAMENTO-AIZ1.md`, item W3 |

## O que falta (resposta direta)

Na AIZ1 existe um tronco oco gigante. Quando o Sonic entra nele correndo, **três coisas** acontecem
juntas. Qualquer uma que falte faz a cena parecer errada:

1. **O jogador é capturado** e sobe em espiral dentro do tronco (movimento e poses do jogador,
   abaixo). O objeto da árvore é invisível; não tem arte própria.
2. **A câmera é travada** no tronco enquanto dura a subida.
3. **O revestimento externo do tronco some, faixa por faixa, de baixo para cima,** revelando o interior
   conforme o Sonic sobe. Não é objeto nem sprite: é **reescrita de tiles do plano de primeiro plano** e
   troca de blocos do layout (ver "Efeito de revelação"). É esta parte, provavelmente, que o
   Rodolfo viu faltando na captura 6 da rodada 1 [dedução: o backlog não descreve a imagem; a
   única lógica visual exclusiva desta árvore é a revelação].

## Captura (`sonic3k.asm:43709-43748@73de97c`)

Verificada todo quadro para cada jogador que ainda não está montado. Todas as condições:

- jogador no chão (não no ar);
- `x_jogador + 16 - x_árvore` no intervalo `[0, 64)` (sem sinal-ofensa: se negativo, não captura);
- `y_jogador - y_árvore` entre -90 e +160 (inclusive);
- `x_vel` (a velocidade X, não a `ground_vel`) com sinal maior ou igual a `$600` (1536 = 6,0 px/quadro, 8.8): só vale para quem corre para a direita. A manutenção, depois, usa o módulo da `ground_vel`;
- jogador não está sob controle de outro objeto.

Efeitos: marca o jogador como "sobre o objeto" (via `RideObject_SetRide`); zera a fase (contador de
posição na espiral) daquele jogador; liga os bits 6 e 1 do controle por objeto (o jogador deixa de
seguir a física normal e a animação automática); animação 0; **somente para o jogador 1**: cria o
objeto de revelação, trava `Camera_min_X_pos` e `Camera_max_X_pos` ambos em `$2C60` (11360) e põe `60`
no contador de liberação do objeto.

## Subida em espiral (`sonic3k.asm:43816-43861@73de97c`)

A cada quadro com o jogador montado e ainda com `|ground_vel| >= $600`:

1. **Fase** (32 bits, 16.16): soma `ground_vel << 8`. Se ficar negativa, o jogador cai fora. Quando a
   parte inteira chega a `$400` (1024), a trava de câmera é desfeita (min X `$1300`, max X `$4000`).
2. **X** = `x_árvore + ((seno(fase_inteira / 2) * $7000) >> 16)`; seno de 8.8, de -256 a +256, dá uma
   oscilação de cerca de +/-112 pixels em torno do eixo da árvore. A velocidade X do jogador recebe
   `(x_novo - x_antigo) * 256`.
3. **Y** = `y_árvore + $90 - (fase_inteira / 4)`; ou seja, sobe 1 pixel a cada 4 unidades de fase,
   a partir de 144 pixels abaixo do eixo da árvore. A velocidade Y recebe `(y_novo - y_antigo) * 256`.
4. **Seno:** o ângulo é o byte baixo de `fase_inteira / 2` (0 a 255, uma volta), como em `GetSineCosine` (`:43826-43829`, `sonic3k.asm:3053-3054`).
5. **Quadro do jogador** = tabela de 54 entradas indexada por `(fase_inteira / 2) / 11`, com quadros
   `$69` a `$77` (105 a 119) do mapeamento do Sonic (corrida em espiral); depois carrega os tiles
   do quadro (`Perform_Player_DPLC`). A tabela é dado do jogo; formato: 54 bytes, um por
   passo; início `$69, $6A, $6B, $77` e meio com ciclo `$6C..$77` e volta `$6B, $6A, $69`
   (`:43862-43865`) (resumo do formato, sem os bytes).
5. O jogador cai fora (regra de saída abaixo) quando, a cada quadro, antes de mover (`sonic3k.asm:43756-43800@73de97c`):
   - `|ground_vel| < $600` (1536). Se a fase inteira já chegou a `$400`, sai direto, sem novo posicionamento (as velocidades que valem são as do quadro anterior). Se a fase ainda é menor que `$400`, o jogador recebe antes **mais uma atualização de posição e de velocidade** com a `ground_vel` baixa, e só então sai;
   - a fase 32 bits fica negativa (`:43823`);
   - o jogador está **fora da faixa vertical**: com `d = y_jogador - y_árvore + $90`, sai se `d < 0` (mais de 144 pixels acima do eixo da árvore, o que acontece quando a fase inteira passa de `$480`, 1152) ou se `d > $130` (mais de 160 pixels abaixo do eixo). A verificação usa o Y que o próprio objeto gravou no quadro anterior, então só dispara no topo, ou se algo deslocar o jogador (`:43764-43768`);
   - o jogador está no ar (algum outro efeito o soltou do objeto): X é preso em `[$2C99, $2D66]` (11417 a 11622), com velocidade X de `+$400` ou `-$400` ao bater no limite, e ele sai (`:43769-43780`).
   Chegar à fase `$400` **só** solta a trava da câmera; o jogador continua subindo até uma das condições acima.
Sair da árvore (`:43781-43797`): jogador fica no ar, sem rolamento, raios vertical 19 e horizontal 9,
animação 1, solta os bits 6 e 1 do controle, `flips_remaining = 0`, `flip_speed = 4`, e as velocidades X e
Y são divididas por 2 (deslocamento aritmético).

## Câmera (`sonic3k.asm:43646-43680@73de97c`)

Enquanto ninguém está montado e o contador de liberação é maior que zero, ele decrementa por quadro:
ao chegar a zero a janela de câmera volta a `[$1300, $4000]`. Antes disso, cada quadro afrouxa a
trava em passos de 4 pixels (min X diminui, max X aumenta) para a câmera "sair" do tronco, a menos que o jogador
esteja além de X `$2D00` (11520); nesse caso o lado correspondente salta direto para o limite normal.

## Efeito de revelação (`sonic3k.asm:104343-104420@73de97c`, `:104460-104485`)

- **Objeto de controle** (criado só na captura do jogador 1): mantém o contador `Events_fg_4`
  (quantas faixas já foram reveladas). A cada quadro calcula o alvo `((1152 - y_jogador) / 8) + 3`.
  Se o contador é menor ou igual ao alvo, soma 1 por quadro; se ultrapassou, soma 1 só em quadros
  alternados. Quando o evento de tela zera o contador, o objeto some.
- **Evento de tela da AIZ1:** se o contador é zero, só desenha tiles normalmente. Se não é zero:
  - se `Camera_X_pos >= $2D30` (11568) ou contador >= 57 (`$39`), **troca todos os 4 blocos** do
    layout de uma vez (o tronco passa para a versão "aberta") e zera o contador;
  - senão, troca os blocos já cobertos conforme o contador (>= `$14`, `$24`, `$34`: 20, 36, 52) e
    reescreve linhas de tiles do plano A, da altura `1136 - 16 * passo` para cima, só nas
    células marcadas por uma tabela de flags (formato abaixo).
- **Reescrita (`AIZ_TreeReveal`):** para cada faixa de 16 tiles de largura (2 linhas de tiles de uma
  linha de blocos), para cada tile, se a flag da tabela é diferente de zero, substitui o tile
  desenhado pelo tile equivalente do bloco-alvo, respeitando espelhamento horizontal e vertical
  (`s3.asm:69914-69969`). Linhas não marcadas ficam como estão.
- **Tabela de flags `AIZ_TreeRevealArray`** (`s3.asm:69998-70005@73de97c`): **7 linhas de 16 flags (112 bytes)**, não 904. Cada linha tem uma flag por **bloco de 16 x 16 pixels**, 16 blocos, ou seja, 256 pixels a partir de X = `$2C80`: as colunas de chunk 89 e 90. O desenho forma o corte de um tronco redondo: linha 0 toda zerada; linha 1 com as 6 colunas centrais (5 a 10); linha 2 com 10 (3 a 12); linha 3 com 12 (2 a 13); linha 4 com 14 (1 a 14); linhas 5 e 6 inteiras (16). Regra de geração (simétrica em torno do centro entre as colunas 7 e 8): meia largura 0, 3, 5, 6, 7, 8, 8 para as linhas 0 a 6. Para cada faixa de 16 pixels de altura, a fileira de tiles de cima usa uma linha da tabela e a de baixo a seguinte (deslocamento de 16 bytes) (`:104371-104410`, `s3.asm:69914-69969`). Se o contador `Events_fg_4` é ímpar, a primeira faixa começa na linha 0; se é par, na linha 1.
- **Joias do efeito:** só tiles de primeiro plano e a troca de blocos. Não há sprite novo.
- **Knuckles:** `Adjust_AIZ1Chunks` altera blocos e paleta para Knuckles (`:104488-104530`); fora de
  escopo (Sonic).

## Reescrita por contador (vetores resolvidos)

A cada quadro, enquanto `Events_fg_4` (contador `c`) é diferente de zero, o evento de tela refaz o cálculo abaixo (`sonic3k.asm:104343-104416@73de97c`). Não há memória do quadro anterior.

1. Se `c >= 57` ou a câmera está em X >= `$2D30`: nenhuma reescrita; troca de uma vez as quatro linhas de chunk do layout e zera `c`.
2. Senão: `n = (c - 1) / 2` (divisão inteira); `linha_inicial` da tabela = 0 se `c` é ímpar, 1 se é par; número de faixas = `min(n, 2) + 1` (1 a 3); Y do topo da primeira faixa = `$470 - 16 * n` = `1136 - 16 * n` (`n` sem o limite de 2).
3. Cada faixa tem 16 pixels de altura e começa 16 pixels abaixo da anterior. Se o topo da faixa é menor que o Y da câmera arredondado (faixa acima da tela), a faixa é pulada e a linha da tabela avança 2; se todas as faixas forem puladas, o contador é zerado e as quatro linhas do layout são trocadas. Se a faixa é desenhada, usa as linhas `l` (fileira de tiles de cima) e `l + 1` (de baixo) da tabela, e a próxima faixa começa em `l + 1`.
4. Origem do tile novo: o bloco de 16 x 16 correspondente do chunk **aberto**, lido direto das colunas 0 e 1 da linha de layout 5 acima da faixa (o layout ainda não foi trocado), no mesmo X e Y dentro do chunk, com espelhamento horizontal e vertical do bloco aplicados. Escreve só onde a flag vale 1; as outras posições mantêm o tile fechado já desenhado (`s3.asm:69914-69969@73de97c`).
5. Nenhum índice passa de 6: o cálculo foi feito para caber nas 7 linhas (no máximo, pular duas faixas e desenhar uma usa as linhas 5 e 6).

| c | n | linha inicial | faixas desenhadas (Y do topo, linha superior, linha inferior) |
|---|---|---------------|---------------------------------------------------------------|
| 1 | 0 | 0 | (1136, 0, 1) |
| 2 | 0 | 1 | (1136, 1, 2) |
| 3 | 1 | 0 | (1120, 0, 1), (1136, 1, 2) |
| 20 | 9 | 1 | (992, 1, 2), (1008, 2, 3), (1024, 3, 4) |
| 56 | 27 | 1 | (704, 1, 2), (720, 2, 3), (736, 3, 4) |
| 57 | 28 | n/a | troca total; nada é reescrito |

Os exemplos supõem que as faixas estão na tela (Y do topo igual ou maior que o Y da câmera arredondado).

- **Quadro a quadro:** a reescrita roda **todo quadro** em que `c != 0`, e o contador sobe em quase todo quadro, então as faixas andam. O objeto de controle continua somando ao contador (1 por quadro se o alvo `((1152 - y_jogador) / 8) + 3` é maior ou igual a `c`, senão 1 a cada 2 quadros) mesmo que o jogador saia da árvore (`sonic3k.asm:104460-104485`). Por isso a revelação sempre termina, em no máximo uns 114 quadros depois da última faixa.
- **Volta ao tile antigo:** não há restauração explícita. Os tiles reescritos ficam na tela até a rolagem redesenhar a região a partir do layout; se isso ocorre antes da troca total, o tile fechado reaparece. Depois da troca total o layout já é o aberto.

## Entradas

| Variável | Tamanho | Observação | Fonte |
|----------|---------|------------|-------|
| `Player_1` posição, velocidades, `ground_vel`, `status` | 16 bits | | |
| `Camera_X_pos`, `Camera_Y_pos` | 16 bits | pixels | |
| `Camera_min_X_pos`, `Camera_max_X_pos` | 16 bits | `RAM_MAP.md` | `sonic3k.constants.asm@73de97c` |
| `Events_fg_4` | 16 bits | contador de faixas reveladas | `sonic3k.asm:104345@73de97c` |

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Largura do objeto | `$D0` | 208 | pixels | `:43642` |
| Velocidade mínima de captura/manutenção | `$600` | 1536 | 8.8 (6,0 px/quadro) | `:43736`, `:43755` |
| Janela de captura X | `0..63` | 64 | pixels | `:43727` |
| Janela de captura Y | `-90..160` | | pixels | `:43730-43733` |
| Trava de câmera ao capturar | `$2C60` | 11360 | pixels | `:43746-43747` |
| Contador de liberação | `$3C` | 60 | quadros | `:43748` |
| Limites normais da câmera | `$1300`, `$4000` | 4864, 16384 | pixels | `:43660-43662` |
| Raio do eixo | `$7000` | 28672 | escala 16.16 sobre seno 8.8 | `:43828` |
| Deslocamento Y inicial | `$90` | 144 | pixels | `:43838` |
| Fim da subida | `$400` | 1024 | unidades de fase | `:43822` |
| Limites laterais no ar | `$2C99`, `$2D66` | 11417, 11622 | pixels | `:43769-43779` |
| X para trocar tudo | `$2D30` | 11568 | pixels | `:104346` |
| Contador para trocar tudo | `$39` | 57 | faixas | `:104348` |
| Base do alvo de revelação | `$480` | 1152 | pixels | `:104471` |
| Altura-base da reescrita | `$470` | 1136 | pixels | `:104379` |

Conversões feitas com: `printf '%d\n' 0x2C60 0x2D00 0x1300 0x4000 0x2C99 0x2D66 0x7000 0x90 0x480 0x470 0x39`.

## Casos de borda

- Jogador 2: monta com sua própria fase, mas **não** cria o objeto de revelação nem trava a câmera.
- Jogador morre/leva dano no tronco: cai fora pelas regras de saída.
- Velocidade cai abaixo de `$600`: cai fora, nunca fica parado na árvore.
- Bug do original (jogador 2 pode se comportar erraticamente quando o jogador 1 montou antes, porque um
  registrador é corrompido pelo carregamento de tiles) é corrigido sob `FixBugs` (`:43695-43703`);
  reproduzir ou corrigir é decisão da Gerente de Engenharia. Pendente.

## Situação de jogo que exercita a rotina

AIZ1, trecho da árvore oca após o primeiro looping: correr para a direita a mais de 6 px/quadro
até entrar na árvore e subir, depois soltar saindo do topo; repetir devagar (cai fora) e saindo
por velocidade baixa.

## Vetores de teste sintéticos

| Caso | Entradas | Esperado | Cálculo |
|------|----------|----------|---------|
| Captura | árvore (11500, 1200), jogador (11490, 1250) no chão, x_vel 1600 | captura | dx = 11490+16-11500 = 6 (dentro de 0..63); dy = 50 (dentro de -90..160); 1600 >= 1536 |
| Sem captura | x_vel 1535 | não captura | limite 1536 |
| Posição | fase_inteira 0 | X = 11500 + 0, Y = 1200 + 144 | seno(0)=0 |
| Posição | fase_inteira 256 | seno(128)=0 em 256-escala da tabela; Y = 1200 + 144 - 64 = 1280 | fórmula do passo 3 |
| Alvo da revelação | y_jogador 1000 | (1152-1000)/8 + 3 = 22 | divisão inteira |

## Pendências

1. A tabela de flags, os 54 índices de quadro e os blocos "antes" e "depois" do tronco são dados
   do jogo, a ler da ROM do usuário.
2. Qual exatamente era a falha visual da captura 6 não está no backlog; se for outra (por exemplo, falta
   o próprio Sonic em espiral), a metade da subida acima cobre isso.
