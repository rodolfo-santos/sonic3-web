# Áudio e bolhas da AIZ1

Relato de Plataforma Web e Áudio para Antigravity #2, 20/11/2026. As referências abaixo foram consultadas nessa data.

| Evento | Comportamento integrado | Evidência |
|---|---|---|
| Respiração submersa | A primeira bolha nasce no Y de Sonic, 6 px à frente da boca. As próximas saem a intervalos de 8 a 23 quadros. Sobem 1 px por quadro e mostram o estouro ao atingir a superfície. | Especificação de Antigravity #2 nesta sessão em 20/11/2026, complementando [o relógio de ar](../specs/player/water-drowning.md#3-contagem-de-oxigênio-player_air_left-alertas-e-afogamento-obj_aircountdown-e-sonic_drowned). Código em `web/video/mouth-bubbles.ts:32`. |
| Primeiro número de afogamento | O núcleo verifica 12 segundos antes de decrementar. O tocador recebe o primeiro 5 nessa atualização e inicia a faixa de ID `$31`. A recuperação do ar encerra o tema. | `docs/specs/player/water-drowning.md:144,179-181`, `web/audio/bgm-player.ts:91`. |
| Invencibilidade | A ativação das estrelas solicita a faixa `$2C` se o ar permitir. Ao fim do efeito, a faixa da fase retorna. O tocador aceita a faixa e o sinal de chefe para preservar sua prioridade. | `docs/specs/player/shields-powerups.md:127,239`, `web/audio/bgm-player.ts:91`. A integração do minichefe na fase pertence a W11, `docs/qa/BACKLOG-REFINAMENTO-AIZ1.md:37`. |
| Quebra da pedra | Um incremento do contador de quebra dispara o efeito `$59`. A casca interpreta os comandos de nota, voz, modulação, pan e repetição das quatro faixas e reproduz o resultado em estéreo. | `docs/specs/objects/aiz-breakable-rock.md:74-79`, `docs/specs/audio/sfx-list-aiz1.md:24` e especificação de voz enviada por Antigravity #2 nesta sessão. |

## Alcance da verificação

Os testes usam músicas, instrumentos e fluxos de comandos sintéticos. Comparam as frequências enviadas ao Web Audio durante as trocas, o intervalo entre bolhas, a posição na tela e as amostras estéreo geradas para o som da pedra. Ver `web/audio/bgm-player.test.ts`, `web/audio/gameplay-songs.test.ts`, `web/audio/collapse.test.ts` e `web/video/mouth-bubbles.test.ts`.

A tabela de músicas contém ponteiros de 16 bits. Como cada ponteiro identifica apenas um deslocamento na janela de 32 KiB, o leitor verifica em quais bancos há um cabeçalho compatível naquela posição. Uma faixa ambígua fica indisponível. A identificação dos dois bancos na imagem do usuário e a comparação auditiva no Chrome continuam pendentes. Ver `docs/specs/audio/smps-fm-psg-sfx-format.md:69-71`, `docs/specs/audio/smps-aiz1.md:30-39` e `web/audio/gameplay-songs.ts:48`.

A oscilação horizontal das bolhas acompanha a aproximação usada pelo emissor da fase. O estouro usa uma figura própria para o quadro `$0D`. Os envelopes FM são analíticos. A equivalência visual e sonora com o console depende de comparação de referência. Ver `web/video/mouth-bubbles.ts`, `web/video/effects.ts` e `web/audio/collapse-render.ts`.
