# Mapa Completo do Jogo (`DESIGN_MAP.md`)

> Visão viva de tudo o que falta para terminar o **Sonic 3 & Knuckles no navegador** (Objetivo 1) com **arquitetura extensível** (Objetivo 2), mantida pela skill `sonic3-port-state`.
>
> **Legenda:** `VISTO` (verificado em código + testes) · `PARCIAL` (parcialmente pronto) · `SPEC` (especificado em `docs/specs/`) · `PENDENTE` (não iniciado) · `DITO` (pedido/requisito sem spec ainda)

## 1. Fluxo de telas e menus

| Tela / Fluxo | Status | Arquivos / Specs | Observações |
|---|---|---|---|
| Carregador local de ROM (4 MiB ou S3+S&K) | `VISTO` | `web/rom/load.ts`, `src/original/rom.ts`, `docs/specs/rom/` | 100% local, zero rede, validação de cabeçalho e hash |
| Seleção de personagem e fase pré-jogo | `VISTO` | `web/public/index.html`, `web/character-select.ts`, `web/stage-loader.ts`, `web/video/character-preview.ts` | Oferece Sonic, Tails, **Knuckles** e Ghost em 4 cards (desktop e `320x640`) + seletor de fase (AIZ1/AIZ2/HCZ1) com auto-load local sem caixa de upload quando `SONIC3_ROM_DIR=/rom` |
| Tela Título e menu principal / Save Select | `PENDENTE` | `docs/specs/compression/` (`Eni_Decomp` planejada) | Necessário para fluxo arcade completo e slots de save |
| HUD clássico + telemetria de debug | `VISTO` | `web/public/index.html`, `web/main.ts` | Score, Tempo, Anéis, Vidas, Escudo, Ar, Pos/G-Vel/Cam |
| Placa de Fim de Ato e contagem de pontos | `PARCIAL` | `docs/specs/objects/aiz1-miniboss.md`, `web/act-transition.ts` | Cartão de resultados pós-Fire Breath e cartão de entrada AIZ2 implementados; contagem clássica detalhada de placar pendente |
| Special Stage (Blue Spheres) | `PENDENTE` | — | Ring gigante e estágio 3D para Esmeraldas do Caos |
| Bonus Stages (Gumball / Glowing Spheres / Slot) | `PENDENTE` | — | Ativados pelos postes de checkpoint com >= 20 anéis |
| Game Over / Continue / Créditos finais | `PENDENTE` | — | Ciclo completo de progressão e término do jogo |

## 2. Personagens jogáveis

| Personagem | ID (`CoreState`) | Status | O que já existe | Pendências para fechar |
|---|---|---|---|---|
| **Sonic** (+ Super Sonic) | `0` (`CHARACTER_SONIC`) | `PARCIAL` | Física, Spin Dash, Insta-Shield, 3 escudos, sprites/DPLC da ROM, Super Sonic (carga 5s, paleta pulsante, música `0x2C`, SFX `0x9F` em `b28fc64`) | Hyper Sonic |
| **Tails** | `1` (`CHARACTER_TAILS`) | `VISTO` | Física normal fiel a `docs/specs/player/tails.md` (hitbox `15x9`/`14x7`, spawn/starpost `+4 px`, voo/nado 480 quadros + cansaço, cone `[0x20,0x5F]`, Spin Dash), extração ROM em runtime de corpo+cauda, `Status_Push` em rampa corrigido, rotação `0xFC`, SFX `0xBA`/`0xBB` e card de seleção (`975e1ee`, `def2a8d`) | Fase futura: Super Tails (`supportsSuperForm`) e `Anim_Tumble` |
| **Knuckles** (+ Super Knuckles) | `2` (`CHARACTER_KNUCKLES`) | `VISTO` | Knuckles normal jogável fiel a `docs/specs/player/knuckles.md` e `knuckles-sprites.md`: física planar, curva em 8 setores, teto, soltura `1/4`, deslizamento assimétrico + trava de 15q, escalada, subida na borda (`ClimbLedge` injetada da ROM), wall-jump, extração de 251 quadros/DPLC, 37 animações, paleta subaquática AIZ1/AIZ2 e 4º card `#character-knuckles` | Fase futura: Super Knuckles (`supportsSuperForm`) |
| **Ghost** (+ Super Ghost) | `3` (`CHARACTER_GHOST`) | `VISTO` | Atlas 4-bit `26.183 B` (v2/v4, `8ceb81c`) com 132 quadros / 42 animações e proporção de cabeça/olhos travada (`docs/specs/characters/ghost/ghost.json`), regra de queda corrigida (`1ea5645`), regras Sonic/Super (ADR-0025) | Manter compatibilidade conforme novas zonas/ações entrarem |

## 3. Zonas, Atos e Chefes (`Sonic 3 & Knuckles` completo)

| Ordem | Zona | Ato 1 | Minichefe (Ato 1) | Ato 2 | Chefe (Ato 2) | Observações / Specs |
|---:|---|---|---|---|---|---|
| 1 | **Angel Island Zone (AIZ)** | `VISTO` | `VISTO` (`aiz1-miniboss.ts` + render + áudio) | `VISTO` (`aiz2.md`, `aiz2-level.ts`, `AIZ2_STAGE`) | `SPEC` (`aiz2-boss.md`) | AIZ1 + Fire Breath + **AIZ2 jogável** integrados (`ca64a57`); spec clean-room do Chefe de AIZ2 aprovada em `docs/specs/objects/aiz2-boss.md` (`d60a155`) — Onda 9 implementa rotina, render, áudio e transição AIZ2→HCZ1 |
| 2 | **Hydrocity Zone (HCZ)** | `VISTO` | `PENDENTE` | `PENDENTE` | `PENDENTE` | **HCZ1 jogável** integrada na Onda 8 (`docs/specs/level/hcz1.md`, `hcz1-events.ts`, `hcz1-level.ts`, `HCZ1_STAGE`, música `0x03`, seletor de fase); falta minichefe `0x99` e `HCZ2` (specs na Onda 9C) |
| 3 | **Marble Garden Zone (MGZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | Inclui lutas aéreas / interação de Tails em S3&K |
| 4 | **Carnival Night Zone (CNZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | Barris, molas especiais, eletricidade |
| 5 | **IceCap Zone (ICZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | Abertura em snowboard + blocos de gelo |
| 6 | **Launch Base Zone (LBZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | Final da metade Sonic 3 (chefes em sequência) |
| 7 | **Mushroom Hill Zone (MHZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | Início da metade Sonic & Knuckles |
| 8 | **Flying Battery Zone (FBZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | |
| 9 | **Sandopolis Zone (SOZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | |
| 10 | **Lava Reef Zone (LRZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | |
| 11 | **Hidden Palace Zone (HPZ)** | `PENDENTE` | — | — | `PENDENTE` | Ato único + duelo com Knuckles / Master Emerald |
| 12 | **Sky Sanctuary Zone (SSZ)** | `PENDENTE` | `PENDENTE` | — | `PENDENTE` | Ato único + Mecha Sonic |
| 13 | **Death Egg Zone (DEZ)** | `PENDENTE` | `PENDENTE` | `PENDENTE` | `PENDENTE` | |
| 14 | **The Doomsday Zone (DDZ)** | `PENDENTE` | — | — | `PENDENTE` | Batalha final espacial (Super/Hyper) |

## 4. Sistemas centrais do motor e da plataforma Web

| Subsistema | Status | Onde mora | Lacunas conhecidas |
|---|---|---|---|
| Física e colisão em ponto fixo 32 bits | `VISTO` | `src/core/fixed/`, `src/core/player/`, `src/core/collision/` | Expandir habilidades de Tails e Knuckles e objetos das próximas zonas |
| Descompressores (Kosinski, KosM, Nemesis) | `VISTO` | `src/original/kosinski*.ts`, `src/original/nemesis.ts` | `Eni_Decomp` (`docs/specs/compression/enigma.md` planejada para menus/telas) |
| Renderizador 320x224 + Water Split | `VISTO` | `src/render/renderer.ts`, `web/video/`, `web/scene-sprites.ts` | Camada de cauda do Tails (`0x06B0..0x06BB`) e compositor Fire Breath (`miniboss-sprites.ts`, flash 32q de 4 cores) entregues; falta transição de tela/incêndio para AIZ2 |
| Áudio SMPS (BGM + SFX) | `PARCIAL` | `src/audio/`, `web/audio/bgm-player.ts`, `web/audio-bridge.ts` | BGM AIZ1/miniboss/results (`0x2E`/`0x29`/`0xE1`), voo do Tails (`0xBA`/`0xBB`), `sfx_SuperTransform` (`0x9F`) e SFX do Fire Breath (`0x4D`..`0xB8`) entregues; faltam músicas das próximas zonas |
| Entrada (Teclado + Gamepad + SOCD) | `VISTO` | `web/controls.ts`, `src/core/frame/input.ts` | Manter remapeamento acessível |
| Persistência / Saves (FRAM / IndexedDB) | `PENDENTE` | — (consultar skill `save-systems`) | Implementar formato versionado compatível com progressão por zona e seleção de personagem |
| Oráculo de paridade com emulador (ADR-0011) | `PARCIAL` | `docs/qa/EMULATOR_LIST.md`, `tools/harness/` | Genesis Plus GX escolhido; amarrar lockstep automatizado por rotina/quadro com a ROM |

## 5. Extensibilidade (Objetivo 2 — ADR-0006 / ADR-0019)

| Capacidade | Status | Evidência / Próximo passo |
|---|---|---|
| Separação estrita núcleo (`src/core/`) vs. conteúdo (`content/`, `src/original/`) | `VISTO` | Validado em toda execução de `check.sh` via `depcruise` e `eslint` |
| Primeiro personagem autoral fora da ROM (Ghost + Super Ghost) | `VISTO` | `content/characters/ghost/`, `docs/specs/characters/ghost/`, ADR-0025 |
| Kit documentado e validador de pacotes de fase/personagem novos | `PENDENTE` | Formalizar na conclusão da Fase 2 / entrada da Fase 3 |
