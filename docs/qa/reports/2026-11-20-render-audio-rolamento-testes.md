# Rodada 2026-11-20: rolamento em encosta, renderização e áudio

Dono: Engenheiro de Verificacao. Regra do Rodolfo: nenhum hash é trocado ou gravado sem aprovação por
escrito. Nesta rodada nenhum arquivo de `tests/golden/` foi criado ou alterado.

## Arquivos

| Arquivo | O que é |
|---------|---------|
| `tests/harness/aiz1-roll-slope.test.ts` | 7 testes de rolamento em encosta com oráculo por quadro (RollRepel, atrito, projeção, deslocamento). Terreno real só com ROM em `/rom` |
| `tests/replays/aiz1-roll-slope.replay` | Correr 110 quadros e rolar 170 a partir de X=5500 (terreno real; só entradas de botão) |
| `tests/harness/animated-tiles-cycle.test.ts` | 3 testes sem ROM: ciclo da cachoeira e das palmeiras (W1) |
| `web/video/accept-water-palette.test.ts` | 3 testes sem ROM: água como troca de paleta por linha (E6), ppela spec `aiz1-water-palette-split.md` |
| `web/audio/accept-sfx-mix.test.ts` | 2 testes sem ROM: SFX de anel estéreo alternado, nível SFX contra BGM (W6) |
| `tests/harness/aiz1-rock-spring.test.ts` | 2 testes com ROM: pedra id 5 sobre mola id 7 em X=6528 e X=9792; Sonic andando pela direita (verde) |

Os testes de E6 e W6 ficam em `web/` porque a regra `tests-not-to-web` (ADR-0019, `.dependency-cruiser.mjs:63`)
proíbe `tests/` de importar `web/`. Não mudei a regra. **Decisão da Gerente de Engenharia:** manter esses dois
arquivos em `web/` (donos: Verificação, sem edição por quem implementa) ou abrir uma exceção na regra.

## Resultado com a saída real

Rolamento (com ROM, container `web`): 7 de 7 passam. **Não há vermelho.** Em nenhum dos cinco cenários
(descida e subida da encosta X=5934..6152, encosta de ângulo 0xF8, rampa curva X=6286..6344, replay) há quadro
fora do oráculo. O defeito relatado, se existe, não está na lei de velocidade. Observações de traço sem
referência do original, não viraram teste: a rampa curva a +0x600 lança Sonic ao ar por 45 quadros e a
descida a +0x200 o deixa no ar a partir do quadro 86. Falta saber onde fica a "encosta sob a palmeira".
Um erro meu no meio do caminho: o primeiro cenário não somava 5 px a `y_pos` ao ligar o rolamento, o que
descolava Sonic do chão. Corrigido conforme `sonic-move.md` MV-9.

Renderização e áudio (`docker compose ... node --test tests/harness/render-audio.test.ts`):

```
✖ W1: waterfall steps last 8,4,4,4,8,4,4,4 frames, 40 per cycle
     step durations observed: 9,5,5,5,9,5,5,5,9,5,5,5,9,5,5,5
✖ W1: palm script 2 cycle is 74 frames and script 1 cycle is 181 frames
     script1: cycle 190 frames, expected 181
✔ W1: waterfall visual frame sequence follows 0,1,2,3,4,3,2,1
✖ E6: high-priority plane pixels below the water line keep their colour
     2000 high-priority pixels were tinted by the water
✔ E6: effects output is deterministic (two runs, same hash)
✔ W6: consecutive ring SFX alternate sides
✔ W6: ring SFX peak level through the output chain is above the BGM voice peak level
```

- **W1 (vermelho real):** cada passo da animação dura 1 quadro a mais que na spec (`animated-tiles.md` 4.1 a 4.3).
  O contador começa em "duração" e o passo muda quando fica abaixo de zero, o que dá duração + 1. A cachoeira
  gira a 48 quadros por volta em vez de 40, a palmeira esquerda a 190 em vez de 181. Causa provável em
  `src/original/animated-tiles.ts` (timer = `durationFrames` com `--` até `< 0`).
- **E6 (vermelho por contrato):** `renderWaterOverlay` tinge tudo abaixo da linha, inclusive pixels de plano com
  prioridade alta. O teste exige um campo `highPriorityMask` em `FrameEffectsState` (nome proposto por mim; o
  Engenheiro de Plataforma Web pode propor outro, com aviso) e que pixels marcados fiquem sem tom. Hoje o campo é ignorado.
- **W6 (verde com o código atual da árvore de trabalho, ainda não commitado):** alternância esquerda/direita
  (pan -0.6 e +0.6) e nível do SFX de anel (pico do caminho até o destino) acima do da BGM. O limite de voz
  da BGM, `BGM_VOICE_PEAK_CAP = 0.5`, é um número meu: **peço aprovação do Rodolfo**. Além disso, o item W6 do
  backlog diz "Efeitos sonoros mais altos que a música" na coluna de sintoma; implementei o que o Rodolfo pediu
  agora (SFX acima da BGM). Se o backlog queria o contrário, inverto o teste.
- O teste de alternância cobre `playRingSfx(stereoLeft)`; que `main.ts` passe `sfxRingChannel & 1` e que o
  canal alterne a cada anel está em `rings.ts:415` e não tem teste meu ainda.

## O que não foi feito e por quê

| Item | Situação |
|------|----------|
| Poeira do spin dash | Sem teste vermelho. Não existe no código estado nem função de poeira (`Dust_anim`, desenho). Preciso do nome da interface que o Engine e o Web vão criar. Critério já fixo pela spec `dash-dust.md`: quadros 10 a 16 a cada 2 ticks, volta no 14, espelho pela direção, some com ar < 12 |
| Quadro `$8E` da mola | Já coberto por `src/original/sonic-sprites.test.ts` (quadro `$8E`). Conflito de documentação: `sprites.md` diz que a animação `$10` (Drown) usa `$8E`; o backlog W8 diz que `$8E` é a mola (`AniSonic[$10]`) e o afogamento é `$A9`. Um dos dois está errado; o Analista decide |
| Sprites do Bubble Shield | O desenho atual é procedural (`renderShieldAura`, círculos). Sem arte da ROM não há o que comparar por hash. Depende dos offsets abaixo e de um desenhista que leia o mapeamento |
| Prioridade do Bubble Shield, ordem de camadas | Pendência 2 da spec: precisa de replay com ROM |

## Offsets medidos na ROM (pedido do Engenheiro de Plataforma Web #2)

Só números, sem byte da ROM. Uma cópia na metade S&K e outra na metade S3; a arte da spec está na metade S&K.

| Dado | S&K | Cópia S3 |
|------|-----|----------|
| Dash Dust, tabela de scripts (5 animações) | `$18DC0` | `$217B0C` |
| Map_DashDust (30 quadros) | `$18DF4` a `$18EE2` | `$217B40` |
| DPLC_DashDust (30 listas) | `$18EE2` a `$18F86` | `$217C2E` |
| Bubble Shield, tabela de scripts (3 animações) | `$19A7A` | `$218600` |
| Map_BubbleShield (13 quadros) | `$19F82` a `$1A076` | `$218B08` |
| DPLC_BubbleShield (13 listas) | `$1A076` a `$1A0D0` | `$218BFC` |

Critérios: primeira palavra da tabela = 2 x itens; pecas por quadro e entradas de DPLC iguais às da spec;
maior índice + tiles = 138 (bubble) e 186 (dust), o tamanho da arte; quadros 5, 6, 7 do bubble iguais aos 3, 2, 1;
quadros 10 a 12 do dust com 8 tiles e 13 a 16 com 12; bytes dos scripts como na spec e tabela de ponteiros
apontando para todos. Duas diferenças da spec: DPLC do bubble, quadro 12, tem 3 entradas (spec diz 2); fumaça do
dust, quadros 17 a 20, tem DPLC vazia (a arte vem de outro lugar). Ambas passadas ao Analista via Web #2.

## Hashes: nada a aprovar nesta rodada

Nenhum gabarito novo. Os testes de determinismo comparam duas execuções. Se o Rodolfo quiser gabarito de
renderização depois das correções, listo replay por replay (hash antigo, novo, causa) e espero a aprovação por escrito.

## Estado do comando único

`sh tools/check/check.sh` falha de propósito enquanto os 3 testes vermelhos de `render-audio.test.ts`
existirem (W1 x2 e E6), como no lote 1. Antes de eu criar este arquivo, o comando passava.

## Correções posteriores (2026-11-20)

- **E6 substituído.** O aceite de "prioridade de plano" partia da hipótese (c) de `aiz1-water-level.md`. A spec
  `aiz1-water-palette-split.md` (Analista, da disassembly) a refuta: a água é troca de CRAM por linha, vale para
  todos os planos e sprites; ficam iguais 16 cores (0, 16, 32, 45 a 48, 55 a 63). Apaguei
  `web/video/accept-water-priority.test.ts` a pedido do Web #2 depois de conferir a spec e escrevi
  `accept-water-palette.test.ts`: oráculo escrito da tabela da spec, 48 cores trocadas, linha = (nível - câmera Y) + 1
  (esse "+1" é dedução da própria spec, pendente), sem troca a partir do contador 223, tela cheia com contador <= 0.
  Passa com `water-palette.ts`. O erro da hipótese era meu: eu a tomei de uma pendência sem spec.
- **Pedra e mola.** O Engine corrigiu a mola (só dispara com os pés no topo) e a pedra (spec `aiz-breakable-rock.md`:
  caixa sólida = meia largura + 11; quadro 2 = 24 x 15). Conferi a spec antes de mudar meus testes: o fixture sintético
  de `aiz1-e1-e2.test.ts` passa de 16 x 16 para meia largura 35 e meia altura 15, e `aiz1-rock-spring.test.ts` inverte
  a expectativa (andando pela direita contra a pedra inteira a mola não dispara e a pedra não quebra). Não mudei
  nenhum hash, e nenhuma exigência de E1/E2 foi afrouxada: só a geometria do fixture.
- **W1 corrigido pela spec.** O Analista conferiu `sonic3k.asm:55539-55590@73de97c`: cada passo dura valor cru + 1.
  Ciclos reais: palmeira esquerda 190, direita 82, cachoeira 40. Meus números 181 e 74 vinham da tabela antiga da
  spec e estavam errados; ajustei `animated-tiles-cycle.test.ts` (190 e 82, passo 1 nos quadros 80 e 6): passa.
  Continua vermelho só a cachoeira: a engine dá 9,5,5,5,9,5,5,5 (48 quadros) e o certo é 8,4,4,4,8,4,4,4 (40), com o
  passo 1 no quadro 8. Provável causa: `SCRIPT_3_STEPS` guarda 8 e 4 onde o valor cru é 7 e 3.

## Decisões da Gerente de Engenharia (2026-11-20)

1. Os testes de E6 e W6 ficam em `web/` ao lado do código (`web/video/accept-water-palette.test.ts`,
   `web/audio/accept-sfx-mix.test.ts`). Confirmado: `sh tools/check/check.sh` os executa (a etapa `tests` lista
   os 3 testes "water:" e os 2 "W6:").
2. Teto de volume da voz da BGM, `BGM_VOICE_PEAK_CAP = 0.5`: **ajuste provisório de mixagem** (SFX acima da BGM),
   **não verificado contra o original**. É um número meu, sem fonte na spec; não há emulador de referência para
   medir o nível relativo (ADR-0018). Se o original tiver outra relação de volume, o teste muda.
3. Serviço `rom-check` do Compose: continua com o Rodolfo; configuração das checagens não alterada.

## W1: o que mudou, por escrito

- `tests/harness/animated-tiles-cycle.test.ts`: a expectativa das palmeiras MUDOU (181 para 190 e 74 para 82),
  porque o Analista corrigiu `animated-tiles.md` (passo = valor da tabela + 1, `sonic3k.asm:55539-55590@73de97c`).
  A expectativa da cachoeira (8,4,4,4,8,4,4,4 = 40) NÃO mudou.
- `src/original/animated-tiles.ts`: o código da cachoeira mudou (`durationFrames` 8,4 para 7,3). O das palmeiras não.
- `tests/golden/`: sem nenhuma alteração.
