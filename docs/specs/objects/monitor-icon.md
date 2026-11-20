# Objetos: quadros do monitor e ícone que sobe após a quebra (W9)

| Campo | Valor |
|-------|-------|
| Rotinas | `Obj_Monitor` (`sonic3k.asm:40482@73de97c`), quebra e criação do ícone (`:40672-40711`), `Obj_MonitorContents` (ícone, `:40713-40880`), animação do monitor (`General/Sprites/Monitors/Anim - Monitor.asm@73de97c`), mapeamento (`General/Sprites/Monitors/Map - Monitor.asm@73de97c`) |
| Status | especificada (resposta a pergunta de comportamento do W9) |
| Autor e data | Analista de Disassembly, 2026-11-19 |
| Complementa | `docs/specs/objects/aiz1-objects.md` |

## Quadros do mapeamento do monitor

Há 12 quadros (0 a 11), arquivo de mapeamento `:1-8@73de97c` (cabeçalho com 12 deslocamentos).

- **Quadro 0**: só o corpo do monitor (1 peça, 4 x 4 tiles, a tela apagada).
- **Quadros 1 a 10**: cada um tem **2 peças**: primeiro a **peça do ícone** (2 x 2 tiles, posicionada
  3 pixels acima do centro da tela do monitor e centrada em X), depois a **peça do corpo**, igual à
  do quadro 0. Portanto o corpo vem em todos os quadros 1..10; o ícone é a primeira peça. O quadro
  1 é o ícone de "estática" (usado também como piscada do quadro 0 alternando) e os quadros 2 a
  10 são os ícones dos tipos de monitor.
- **Quadro 11 (`$0B`)**: monitor quebrado (1 peça, 4 x 2 tiles, só a base). Quando o monitor já
  estava quebrado ao carregar a fase, ele nasce direto neste quadro (`sonic3k.asm:40506-40510`).

A ordem das peças (ícone primeiro) é fato importante: o ícone que sobe usa só a primeira peça.

## Animação do monitor parado

O índice da animação é o subtype. Cada animação do tipo `n` (0 a 9) alterna quadro 0 (corpo
apagado), `n + 1` duas vezes, quadro 1 (estática), `n + 1` duas vezes, repetindo; a velocidade é 1
(cada quadro de animação dura 2 quadros de jogo) [dedução: convenção do `Animate_Sprite`, ver
`aiz1-objects.md`]. A animação do tipo 0 alterna só 0 e 1. A animação `$0A` (quebrado) mostra 0, 1 e
`$0B` e para em `$0B`.

## Ícone (`Obj_MonitorContents`)

Criado na quebra, na mesma posição do monitor, com mesma orientação vertical (espelhamento do
monitor) e o mesmo subtype (`:40672-40694`). Prioridade de desenho `$180`, linha de paleta 0, com o
bit de prioridade alta do tile ligado (fica na frente dos sprites normais), largura 8 (`:40735-40741`).

1. **Quadro do ícone = subtype + 1**, para qualquer subtype de 0 a 9, sem exceção (`:40750-40755`).
   Não existe "subtype + 2" a partir de 5 neste código.
2. **Como só a peça do ícone é desenhada:** o ícone usa o modo de mapeamento estático (bit 5 das
   flags de render ligado, `:40739`; leitura em `:36415`) apontando para a primeira peça do quadro
   escolhido (pula a contagem de peças, `:40756-40762`). No modo estático o renderizador desenha uma
   única peça. Por isso o ícone filho **mostra só o ícone, não o corpo**.
3. **Movimento:** velocidade vertical inicial `-$300` (`-768`, 8.8 = -3,0 pixels por quadro);
   a cada quadro a posição soma a velocidade (subpixel incluído) e depois a velocidade sobe `$18`
   (`24`, 0,09375 px/quadro por quadro) (`:40742-40744`, `:40768-40776`). Se o monitor está de cabeça
   para baixo, os sinais invertem (sobe para baixo; `:40743-40745`, `:40780-40786`).
4. **Fim da subida:** quando a velocidade deixa de ser negativa, o efeito do monitor é aplicado
   (anéis, escudos, tênis, etc.; despacho por subtype em `:40789-40800`) e o ícone fica parado
   (`:40790-40792`).
5. **Duração parada:** contador inicia em `30 - 1` e o ícone é apagado quando ele fica negativo
   (`:40800`, `:41007-41009`): o ícone aparece no quadro do efeito e por mais 29 quadros.

## Números calculados

| Grandeza | Valor |
|----------|-------|
| Quadros de movimento (inclui o quadro em que o ícone nasce, pois a criação já move) | 32 |
| Deslocamento total em Y | 12672/256 = **49,5 pixels** para cima (Y exato cai 49,5; a parte inteira de Y cai 50, pois o subpixel inicial é zero) |
| Quadro em que o efeito é aplicado | 33º quadro de vida |
| Quadros desenhados parado | 1 (o do efeito) + 29 = 30 |
| Vida total | 62 quadros desenhados; apagado no 63º |

Calculado por: laço sobre `v = -768; enquanto v < 0: pos += v; v += 24` (32 iterações, `pos = -12672`).

## Constantes

| Nome | Hex | Decimal | Unidade | Fonte |
|------|-----|---------|---------|-------|
| Velocidade inicial do ícone | `-$300` | -768 | 8.8 px/quadro | `sonic3k.asm:40742@73de97c` |
| Aceleração por quadro | `$18` | 24 | 8.8 px/quadro | `:40775@73de97c` |
| Tempo parado | `30-1` | 29 | quadros | `:40795@73de97c` |
| Prioridade | `$180` | 384 | ordem | `:40739@73de97c` |

## Vetores de teste sintéticos

| Caso | Entradas | Esperado | Cálculo |
|------|----------|----------|---------|
| Subida total | y inicial 1000, monitor normal | y exato 950,5; parte inteira 950 | -12672/256 |
| Frame do ícone | subtype 5 | quadro 6, só 1a peça | subtype + 1 |
| Monitor invertido | idem com espelhamento vertical | sobe no sentido oposto, 49,5 px | sinais invertidos |

## Pendência para o W9

O "quadro 6 é escudo antigo / subtype + 2" do backlog não aparece neste commit. Se a arte da ROM
do usuário diferir, reconferir a ordem dos 10 ícones na ROM, não no código.
