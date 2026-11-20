# Backlog de refinamento AIZ1 (rodada 2026-11-18 / 2026-11-19)

Dono da organização: Gerente de Engenharia. 
Capturas do Rodolfo em:
- Rodada 1: `/Users/rodolfo/.gemini/antigravity-cli/brain/976da58a-09de-43c5-9bab-39dcc2254f11/.user_uploaded/uploaded_media_N_1795042028057.(png|jpg)` (N = 0..11).
- Rodada 2: `/Users/rodolfo/.gemini/antigravity-cli/brain/976da58a-09de-43c5-9bab-39dcc2254f11/.user_uploaded/uploaded_media_N_*.png` (Img 0..6: looping flutuando, cipó sem animação HANG, água contínua cortando penhasco, glitch de cortina de cachoeira repetida).

Regra: tudo fiel ao original, sala limpa (só o Analista lê a disassembly), ADR-0019 em `src/core/`,
cada item com teste e `sh tools/check/check.sh` verde. Commit/push pela Gerente de Engenharia.

## P0 — física e estado (Desenvolvedor de Engine)

| ID | Sintoma | Causa já diagnosticada pelo maestro | Onde |
|----|---------|--------------------------------------|------|
| E1 | Sonic flutua no ar / anda no vazio (imgs 0, 1 da rodada 2 e img 11 da rodada 1; X=7644,Y=1006 e Y=1149 dentro do looping) | `STATUS_ON_OBJECT` órfão: `sonicJump` não limpa o bit (`jump.ts:97`); `updateStandingSupport` (`stage-objects.ts:417`) só zera `entry.standing`; pouso no terreno (`modes.ts:635`, `:763`) não limpa; mola horizontal `dir===1` (`stage-objects.ts:673`) dispara com Sonic em cima dela sem limpar. Com o bit preso, `playerAnglePos` (`modes.ts:431`) retorna sem procurar chão. Além disso, `checkGroundWallCollision` não rotaciona o sensor pelo ângulo do jogador e trava no looping. Corrigir todos os pontos + invariante no fim de `stepStageObjects` (bit ligado sem nenhum objeto `standing` → limpar e pôr no ar) + não cortar objeto `standing` pela janela de câmera. | jump.ts, modes.ts, stage-objects.ts |
| E2 | Trava ao empurrar parede/objeto e a animação de empurrar não termina ao soltar (img 9 da rodada 1 e img 6 da rodada 2) | `resolveSolidBox` usa `absDx > totalW` (entra com overlap 0) e reescreve `playerXPos` com `pixelToPosition` zerando subpixel e religando `STATUS_PUSHING` todo quadro (reproduzido na pedra X=8320: 10+ quadros presos). `checkGroundWallCollision` dispara com `dist===0` (`modes.ts:292`) e usa `(d & 0x38)` em vez de `(angle & 0x38)` (`:269,:272`, spec `collision.md:286`). Exigir penetração estrita, não empurrar quem está se afastando, limpar PUSHING quando não há direção pressionada contra o obstáculo. | stage-objects.ts, modes.ts |
| E3 | Rhinobot atravessa espinhos | `stepRhinobot` só consulta terreno; checar objetos sólidos (espinho, pedra, monitor, mola) à frente e virar. | stage-objects.ts |
| E4 | Câmera vai para baixo ao olhar para cima (img 5 da rodada 1) | Conferir sinal de `distanceFromTop` em `ground-movement.ts:147-168` e no consumo pela câmera (olhar para cima deve reduzir distância e subir a câmera). | ground-movement.ts, câmera em modes.ts |
| E5 | Cipó/tirolesa não leva a lugar nenhum e Sonic fica em pé (img 0, 8 da rodada 1 e img 2 da rodada 2) | `stepRideVine` não segue o percurso do original e Sonic fica em pose de pé em vez de `HANG` (`0x90..0x92`). Pedir ao Analista spec de `Obj_AIZRideVine`/`Obj_AIZGiantRideVine` (trajeto, velocidade, soltura) e reimplementar na engine e no renderizador. | stage-objects.ts, web/main.ts |
| E6 | Água ocupa áreas onde não deveria (img 1, 2 da rodada 1 e img 3 da rodada 2: "a água deveria terminar aqui") | Nível de água fixo 1284 para a fase inteira corta horizontalmente o penhasco. Pedir ao Analista a regra real de água da AIZ1 (eventos/limites por X, `Water_level` dinâmico por bacia) e implementar. | estado/eventos de água |
| E7 | Estrela (invencibilidade) deve trocar a música | Ao pegar monitor 8: música de invencibilidade e voltar à da fase ao acabar. | stage-objects.ts + web/audio |

## P1 — visual e áudio (Engenheiro de Plataforma Web)

| ID | Sintoma | Onde |
|----|---------|------|
| W1 | Cachoeira parada (img 3 da rodada 1) — ciclo de paleta `AnPal_AIZ1` + tiles animados | web/main.ts, src/original/animated-tiles.ts |
| W2 | Spin dash sem poeira e sem som fiel (img 4 da rodada 1) — sprite de poeira do spin dash e sfx | web/main.ts, web/audio |
| W3 | Efeito ausente na árvore oca (img 6 da rodada 1) — conferir com o Analista qual objeto/efeito falta ali | web/main.ts |
| W4 | Estrelas da invencibilidade feias (img 7 da rodada 1) — usar a arte e o padrão de órbita do original | web/video/effects.ts |
| W5 | HUD fora do canvas; tem de ser o HUD do original (SCORE/TIME/RINGS no canto superior esquerdo, vidas no canto inferior) desenhado com a arte da ROM | web/main.ts |
| W6 | Efeitos sonoros mais altos que a música | web/audio/bgm-player.ts |
| W7 | Animação do Rhinobot errada (img 5 da rodada 1) | web/main.ts |
| W8 | Pose do Sonic na mola: usar quadro `$8E` (AniSonic[$10]); afogamento é `$A9` (AniSonic[$17]) — conferido na ROM | src/original/sonic-sprites.ts, web/main.ts |
| W9 | Monitor: ícone para todo subtype 0..9 é subtype+1 (docs/specs/objects/monitor-icon.md:39-40; quadro 8 = Bubble Shield, quadro 9 = Invencibilidade); ícone sobe 49,5 px após quebra | web/video/object-visuals.ts, web/main.ts | Resolvido (corrigido bug do monitor de bolha exibindo estrelas) |
| W10 | Glitch massivo de cortina de cachoeira repetida na horizontal (img 5 da rodada 2) | Investigar renderização de tiles animados de cachoeira e chunks do plano de fundo onde colunas de cachoeira estão se multiplicando por dezenas de tiles | web/main.ts, animated-tiles | Em andamento |
| W11 | Chefe da Fase: Minichefe Fire Breath (Flame Mobile) do Ato 1 (`Obj_AIZMiniboss`, `sonic3k.asm:64383@73de97c`) | Bloqueio de câmera em X > $2D80, `Boss_flag`, nave do minichefe disparando chamas, colisão e 8 acertos (`boss_hitcount2`), música `mus_MinibossK`, explosões e transição de fim do ato | docs/specs/objects/aiz1-boss.md, src/core/objects/, web/main.ts | Na fila (solicitado pelo Rodolfo) |

## Observações do maestro

- `stepTwistedRamp` (X=9152) não joga o Sonic no abismo; ele cruza o vão e cai no piso submerso. Não mexer sem spec.
- Velocidades 0x0400..0x0700 completam o primeiro looping na simulação com a ROM.
