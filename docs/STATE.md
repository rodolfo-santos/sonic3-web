# Estado Operacional do Sonic 3 Web (`STATE.md`)

> Leia este arquivo inteiro no início de cada sessão (skill `sonic3-port-state`).
> Regras inegociáveis (`docs/DECISIONS.md` e skill `sonic3-project-rules`):
> 1. Zero assets, ROMs, tabelas ou código da Sega no repositório (ADR-0001). Disassembly só via clone em `.scratch/clones/` pelo Analista de Disassembly (ADR-0010).
> 2. Motor próprio do zero em TypeScript puro com física em ponto fixo de 32 bits em `src/core/`, sem APIs de browser nem float (ADR-0009, ADR-0016, ADR-0019).
> 3. Tudo (build, lint, testes Node, Playwright) roda dentro dos containers Docker oficiais (ADR-0020).
> 4. Nunca altere `tools/`, `eslint.config.js` ou `allowlist.json` para silenciar erro; gabaritos são oráculos (ADR-0021).
> 5. Commit e `git push origin main` seguem a governança da ADR-0022 (Gerente de Engenharia).
> 6. Três tentativas falhas no mesmo problema = PARE e escale (Circuit Breaker em `sonic3-port-loop`).

## Baseline atual

- **Commit publicado (`origin/main`):** `cb9971c` (Onda 8 integrada e publicada; Onda 9 fechada e próxima publicação desta revisão)
- **Commit local mais recente (`main`):** integração da Onda 9 (`0347199` Núcleo Chefe AIZ2 + `33690e7` Sprites/Render/Áudio/Transição Web AIZ2 + `b8ec49e` Specs Chefe/Minichefe HCZ1 e HCZ2) + ponte `web/aiz2-boss-bridge.ts` e ligação em `web/game-session.ts` / `web/main.ts`
- **Ramo ativo:** `main`
- **Data da última revisão:** 2026-12-07
- **Fase no Roadmap:** Fase 2/3 em andamento (**Chefe de AIZ2 + Bomber Ship + transição AIZ2→HCZ1 integrados**; AIZ1 + Fire Breath + AIZ2 + HCZ1 jogáveis; 4 cards de personagem; specs clean-room de HCZ1 Minichefe `0x99` e HCZ2 prontas; Onda 10 aberta)
- **Servidor local:** `http://127.0.0.1:8080/` (container `sonic3-web-web-1` com `SONIC3_ROM_DIR=/rom` para carregar a ROM automaticamente na aba; `/api/rom` segue em `204` por padrão fora desse serviço)
- **ROM do usuário (não versionada):** montagem local somente leitura em `/Users/rodolfo/sonic3-rom/`

## Comandos canônicos (nunca reconstruir de memória)

```sh
# Portão oficial completo (12 etapas Node + Playwright Chromium no Docker, sem rede)
sh tools/check/check.sh

# Iteração rápida opcional (12 etapas Node + Playwright excluindo o teste B5 de privacidade de 60s)
sh tools/check/check-fast.sh

# Verificação completa Node incluindo testes dependentes de ROM (montagem somente leitura)
docker compose run --rm -v /Users/rodolfo/sonic3-rom:/rom:ro check

# Iteração rápida: só metade Node (tipos, lint, depcruise, ip-check, ram-map, ci-policy, licenças, node --test)
docker compose run --rm check

# Iteração rápida: só metade Browser (Playwright Chromium)
docker compose run --rm browser-check

# Validador de especificação limpa (sem código/termos proibidos da disassembly)
sh .agents/skills/clean-room-spec/scripts/check-spec.sh <arquivo-spec.md>
```

## Fila imediata (ordem de ataque)

| Prioridade | Item | Estado atual | Próximo passo concreto |
|---:|---|---|---|
| 1 | **HCZ1 Minichefe (`0x99`) & HCZ2 — Núcleo (`src/core/`)** | **Specs clean-room aprovadas (`b8ec49e`):** `docs/specs/objects/hcz1-miniboss.md` e `docs/specs/level/hcz2.md` — Onda 10A | Implementar Minichefe HCZ1 (`0x99`, 6 acertos, foguetes, redemoinho, derrota e transição HCZ1→HCZ2) + eventos de HCZ2 (`hcz2-events.ts`: água dinâmica/rota alta do Knuckles, resize, parede móvel `HCZ2_WallMove`) em ponto fixo de 32 bits (`src/core/`) |
| 2 | **HCZ1 Minichefe & HCZ2 — ROM, Sprites & Transição Web (`src/original/`, `web/`)** | Pendente da entrega paralela da Onda 10B | Extração ROM de arte/mapeamentos do minichefe HCZ1, compositor/áudio, ajuste subaquático de 3 cores do Knuckles em HCZ (`0x007A50`), extrator `src/original/hcz2-level.ts`, `HCZ2_STAGE` (`0x04`) + seletor de fase e transição direta HCZ1→HCZ2 (`src/original/`, `web/`) |
| 3 | **Specs clean-room de Chefe de HCZ2 e Marble Garden Ato 1 (`docs/specs/`)** | Fila próxima — Onda 10C | Escrever `docs/specs/objects/hcz2-boss.md` (chefe final de HCZ2 + gêiseres para MGZ1) e `docs/specs/level/mgz1.md` a partir de `.scratch/clones/skdisasm` (`73de97c`) + `docs/specs/INDEX.md` |
| 4 | **Polimentos e cobertura de testes** | Observações não-bloqueantes em Ondas 3, 6, 7, 8 e 9 | Limiar `0x2900` (`Screen_shake_flag` + 4 células RAM), gabarito fixo do Tails, `Anim_Tumble`, banco de Super Flickies separado de `0x0680`, `ctrl1HeldLogical` em `hcz1-events.ts`, rolagem automática de repetição (`repeatShiftX`) no bombardeio de AIZ2 |

## Regressões ativas (precisam continuar verdes em toda entrega)

- `sh tools/check/check.sh` completo (**731 pass / 28 skipped / 0 fail** nas 12 etapas Node + **20/20** suíte Playwright Chromium incluindo 4 cards e seletor de fase; sem `/rom`).
- Suíte completa com `/rom` montada somente leitura (`docker compose run --rm -v /Users/rodolfo/sonic3-rom:/rom:ro check` — **759/759 pass / 0 fail / 0 skipped** após integração da Onda 9 e ponte `web/aiz2-boss-bridge.ts`).
- **Chefe de AIZ2 integrado (`src/core/` + `src/original/` + `web/`):** Bomber Ship (segunda câmera, balanço, hélices, bombas, fragmentos, árvores, nave pequena de fuga), Flame Boss (8 acertos, flash 32q, lançadores/bolas de fogo, detritos, cutscene Knuckles + botão de chão, transição AIZ2→HCZ1 via `ActTransition`), áudio (`0x19` final boss, `0x1F` Knuckles, `0x4B`, `0xBD`, `0xBE`) e composição 320x224 (`web/aiz2-boss-bridge.ts`).
- Carregamento automático da ROM local no `compose web` sem caixa de upload quando `SONIC3_ROM_DIR=/rom` está ativo (`242891b`) e `/api/rom` em `204` por padrão sem configuração; zero vazamento de rede (`web/rom-session.ts`, `web/server/` e testes de navegador).
- Física de AIZ1, colisão dupla, árvore oca (`playerObjectControl & 0x40`), loops, anéis, badniks, escudos, água em `1284 px`, Spin Dash, transformação Super de 300 quadros com paleta pulsante e `sfx_SuperTransform` (`0x9F`).
- **Hydrocity Zone Ato 1 jogável:** eventos/água por faixa/túneis/ventiladores/limites de arena (`src/core/state/hcz1-events.ts`, integrados a `camera.ts`, `modes.ts` e `game-session.ts`), extrator runtime (`src/original/hcz1-level.ts`), música `0x03`, `HCZ1_STAGE` (`loadable: true`), seletor de fase AIZ1/AIZ2/HCZ1 ao lado de `COMEÇAR JOGO` e spec clean-room do Chefe de AIZ2 (`docs/specs/objects/aiz2-boss.md`).
- **Knuckles normal jogável:** `CHARACTER_KNUCKLES = 2`, `KN-1..KN-7` (planeio, curva 8 setores, teto, soltura `1/4`, deslizamento assimétrico + trava 15q, escalada, subida na borda `ClimbLedge` injetada da ROM, wall-jump), 251 quadros/DPLC + 37 animações + paleta subaquática AIZ1/AIZ2 e 4º card `#character-knuckles`.
- **Angel Island Ato 2 jogável:** eventos dinâmicos (`activateAiz2`, `finishAiz2Results`, água `1320→1560 px`, limites `0..17984 X / 0..1424 Y`), extrator runtime (`LevelLoadBlock 0x091F24`), música `0x02`, `AIZ2_STAGE` carregável e transição pós-Fire Breath (`eventsFg5` → `results` → cartão Ato 2).
- **Tails normal jogável:** hitbox `15x9`/`14x7`, spawn `+4 px` (confirmado também em respawn de starpost em `docs/specs/player/tails.md:141`), voo/nado 480 quadros + cansaço, cone `[0x20,0x5F]`, extração em runtime de corpo (`0x0680..0x069B`) e cauda (`0x06B0..0x06BB`), correção `Status_Push` em rampa, 3 cards (`Sonic`/`Tails`/`Ghost`) e SFX `0xBA`/`0xBB`.
- **Minichefe Fire Breath integrado (loop + render + áudio):** cutscene/combate/derrota `MB-1..MB-21`, `core.miniboss` ligado ao laço (`hudTimerStopped`, `respawnPlayerAtCheckpoint` zerando `core.miniboss`, snapshot/restore estendido com paridade legada 256 B), composição visual com flash de 32q e os 10 cues de áudio SMPS/PSG.
- Ghost e Super Ghost com catálogo de 132 quadros / 42 animações e orientação correta em queda (`web/video/ghost.spec.ts`, `web/character-select.spec.ts`).
- Governança e paridade documental (`AGENTS.md`, `README.md`, `docs/specs/level/aiz2.md`, `docs/specs/player/knuckles*.md` e `.claude/skills/` ↔ `.agents/skills/` validados por `skills-sync.test.ts`).

## Circuit Breaker (Strikes abertos)

| Problema / Sintoma | Camada | Tentativas | Strikes | Status |
|---|---|---|---|---|
| *(nenhum strike aberto no momento)* | — | — | 0/3 | limpo |

## Padrões Aprendidos (`X causa Y -> corrija com Z`)

- **Scripts `.cjs`/`.js` em `docs/specs/`** quebram o ESLint (`no-require-imports`/`no-undef`) e a regra de clean-room -> ferramentas temporárias de geração ficam apenas em `.scratch/`, nunca em `docs/specs/` nem `.agents/skills/`.
- **Alterar `content/characters/ghost/ghost-normal.png`** sem atualizar o SHA-256 em `tools/ip-check/allowlist.json` falha o `ip-check` (`media-file`) -> recalcule o SHA-256 e solicite atualização do allowlist à Gerente de Engenharia.
- **Mapear queda aérea normal para a animação `fall` (cambalhota de dano)** deixa o personagem de ponta-cabeça -> restrinja `'fall'` a `routine === 4` (dano) e use `'leap'`/`'swim'` na descida aérea normal (`1ea5645`).
- **Trocar apenas os sprites do Super Sonic sem ciclar a paleta linha 0 (índices 2, 3, 4)** deixa o personagem azul -> execute `SuperHyper_PalCycle` lendo as tabelas base da ROM (`4dd5a73`).
- **Usar notação `$XX` entre aspas duplas no zsh (`maestri ask "..."`)** causa expansão vazia de variável -> use sempre `0xXX` ou aspas simples.
- **Assumir altura dinâmica de água em AIZ1** diverge do original -> AIZ1 usa nível fixo e único em `1284 px` (`69fda4a`).
- **Editar skills apenas em `.agents/skills/`** deixa mudanças fora do git porque `.agents/` está no `.gitignore` -> mantenha `.claude/skills/` como fonte versionada e espelhe em `.agents/skills/`.
- **Extrair helpers de dano/água que chamam `initPlayerState` para fora de `src/core/player/modes.ts`** cria ciclo de importação no `dependency-cruiser` -> mantenha `respawnPlayerAtCheckpoint` em `modes.ts` e delegue o estado inicial de aceleração/teto pelo contrato `CharacterProfile` (`src/core/player/character-profile.ts`).
- **Centralizar novos personagens ou objetos em `switch`/`if-else` gigantes** dificulta escala para Tails, Fire Breath e próximas zonas -> registre perfis em `CharacterProfile` e handlers de objeto em `STAGE_OBJECT_HANDLERS` (`src/core/objects/stage-objects.ts`) mantendo buffers `_scratch` pré-alocados fora do laço.
- **Rodar `claude-sonnet-5-5-*` dentro do `agy` para builders pesados** esgota rápido a cota third-party -> use `Factory Builder (AGY Carbon)` (`gemini-4-carbon-high`) na cota nativa Gemini ou `claude --model sonnet` direto na cota Claude (`Factory Routing`).
- **`compose.yaml` fixa `name: sonic3-web`**, compartilhando os volumes `dist`/`node_modules` entre worktrees -> execute `sh tools/check/check.sh` em série entre Floors (ou defina `COMPOSE_PROJECT_NAME` por floor) e reconstrua o container `web` no Ground após `maestri floor land`.
- **Mudanças de comportamento em refatoração (`web/game-loop.ts` e `web/stage-loader.ts`)**: `game-loop.ts` guarda `delta < 0` e `this.running` em `stop` no meio do passo, e `stage-loader.ts` inclui o stub `AIZ2_STAGE` (`loadable: false`).
- **Hardcoding de `/rom` no servidor HTTP local (`web/server/server.ts`)** quebrava `server.test.ts` com `/rom` montado e criaria risco em hospedagem pública -> mantenha `/api/rom` retornando `204` por padrão com `romDir` / `SONIC3_ROM_DIR` apenas opt-in (`faa09f5`).
- **`Fable 5.2` exigindo usage credits e cota de 5h do `Claude Pro`** bloqueia sessões `claude` no canvas -> faça failover in-place (`maestri recruit --replace`) para `agy --model gemini-4-neon-high` em Arquiteto/Spec e Revisor Read-Only sem perder contexto do Floor (`Factory Routing`).

## Becos Sem Saída (não repetir)

- **Instalar skills cruas de PS2 (`console-skill`) ou pacotes gigantes de Godot/Unity/Claude-Code-Game-Studios:** conflita com TypeScript puro/Mega Drive/Docker-only e infla contexto sem ajudar. Use apenas a metodologia adaptada (`sonic3-port-state`, `sonic3-port-loop`, `sonic3-pixel-sprites`) e as disciplinas agnósticas auditadas em `.claude/skills/` + `.agents/skills/`.
- **Executar Node, pnpm, Playwright ou Python no macOS fora do Docker:** viola a ADR-0020; mesmo ferramentas auxiliares das skills (como scripts Python de terceiros) foram omitidas por esse motivo.

## Registro de Sessões

| Data | Base | O que foi feito | Verificação |
|---|---|---|---|
| 2026-11-25 | `622dc06` | Integração híbrida curada de skills (`sonic3-port-state`, `sonic3-port-loop` + 4 skills agnósticas do `awesome-gamedev-agent-skills`), criação de `docs/STATE.md` e `docs/DESIGN_MAP.md`, registro em `THIRD_PARTY.md`. | `sh tools/check/check.sh` PASS (`node-checks` 539 pass / 0 fail / 18 skipped; `browser-tests` 18/18) |
| 2026-11-25 | `622dc06` | Onda A de organização para escala: adição de `platformer`, `game-feel`, `camera-systems`, `input-systems`, `level-design`, `audio-design` e `sonic3-pixel-sprites`, e sincronização total `.claude/skills/` ↔ `.agents/skills/` (28 skills). | `sh tools/check/check.sh` PASS (`node-checks` 539 pass / 0 fail / 18 skipped; `browser-tests` 18/18) |
| 2026-11-25 | `622dc06` | Onda B (refatoração do núcleo `src/core/`): decomposição de `src/core/player/modes.ts` com `CharacterProfile` e de `src/core/objects/stage-objects.ts` com registro `STAGE_OBJECT_HANDLERS`, além de testes unitários de perfil e registro. | `sh tools/check/check.sh` PASS (`node-checks` 541 pass / 0 fail / 18 skipped; `browser-tests` 18/18; commitada em `00403d0`) |
| 2026-11-29 | `00403d0` | Onda C (`871151a`, floor `refactor/onda-c-web` via `Loom` + review `Lens`): decomposição de `web/main.ts` (2.186 → 63 linhas) em 14 módulos focados + `web/game-loop.test.ts` e `web/stage-loader.test.ts`. | `sh tools/check/check.sh` PASS (`node-checks` 545 pass / 0 fail / 18 skipped; `browser-tests` 18/18) + portal `127.0.0.1:8080` aprovado pelo `Lens` |
| 2026-11-29 | `00403d0` | Onda D (`660e8ef` + `966c1c4`, floor `refactor/onda-d-harness` via `Anvil` + review `Lens`): `tools/check/check-fast.sh`, `tools/check/skills-sync.test.ts`, 5 novos `tests/golden/*.hashes` + `tests/harness/engine-golden.test.ts`, reconciliação de `STATUS.md`/`ROADMAP.md`/`VERIFICATION.md` §8 e `GENESIS_PLUS_GX_DOCKER.md`. | `sh tools/check/check.sh` PASS (`node-checks` 552 pass / 0 fail / 19 skipped; `browser-tests` 18/18); `aiz1-roll-slope` validado com `/rom` |
| 2026-11-29 | `033d26a` | Integração no `main` das Ondas C + D via Fábrica de Software no Maestri (`floor land`), atualização de `docs/STATE.md` e do playbook `software-factory-orchestrator` (`83114ef`). | `sh tools/check/check.sh` PASS (`node-checks` 556 pass / 0 fail / 19 skipped; `browser-tests` 18/18) + `origin/main` atualizado |
| 2026-11-30 | `83114ef` | Onda 2 (`faa09f5` fix/rom via `Vex` + `ce853e7`/`629d144` feat/tails-spec via `Quill`, ambos `APPROVED` por `Lens`, integrados em `66e819b`): correção das 5 regressões sob `/rom`, isolamento `/api/rom` (`204` default) e specs limpas `tails.md` + `tails-sprites.md` + `INDEX.md`. | `/rom` montada: `576 pass / 0 fail / 0 skipped`; `sh tools/check/check.sh` PASS (`557 pass / 19 skipped`, `18/18` Playwright); `751890d` |
| 2026-12-01 | `751890d` | Onda 3 (`fba3c95` feat/tails-engine via `Bolt` + `3f1d7a9` feat/tails-sprites-web via `Prism`, ambos `APPROVED` por `Lens`, integrados em `cb12ea1` + `975e1ee`): Tails jogável normal (`CHARACTER_TAILS = 1`, hitbox `15x9`/`14x7`, voo/nado 480q, cone `[0x20,0x5F]`, extração em runtime corpo+cauda, 3 cards na seleção e SFX `0xBA`/`0xBB`). | `/rom:ro check` pós-merge: **601 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **582 pass / 19 skipped / 0 fail**, **18/18** Playwright; `54b1c3d` |
| 2026-12-01 | `54b1c3d` | Onda 4 (`dd6eb4c` feat/aiz1-miniboss-core via `Bolt` + `def2a8d` feat/super-sfx-tails-polish via `Prism` + `7afd0f5` docs/product-factory-upgrade via `Quill`, todos `APPROVED` por `Lens`, integrados em `a481d08` + `a05d502` + `b28fc64`) + `242891b` (auto-load de ROM local no `compose web` ocultando UI de upload). | `/rom:ro check` pós-merge: **634 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **615 pass / 19 skipped / 0 fail**, **18/18** Playwright; `29d631b` / `242891b` |
| 2026-12-01 | `242891b` | Onda 5 (`107f6b8` feat/firebreath-loop-integration via `Bolt` + `fb75dfc` feat/firebreath-web-render-audio via `Prism` + `f31f5e3` feat/aiz2-clean-room-spec via `Quill`, **3/3 `APPROVED` de 1ª tentativa** por `Lens` em failover `AGY Neon RO`, integrados em `efbb481` + `64fde60` + `116ae09` + ligação `coreState.miniboss` em `web/game-session.ts`): Fire Breath integrado ao laço (`hudTimerStopped`, snapshot/restore estendido), render 320x224 + 10 cues de áudio SMPS/PSG, invariantes clean-room em `tails-integration.test.ts`, spec `docs/specs/level/aiz2.md` e confirmação do `+4 px` do Tails em starpost. | `/rom:ro check` pós-merge: **645 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **625 pass / 20 skipped / 0 fail**, **18/18** Playwright; `a515cb9` |
| 2026-12-01 | `a515cb9` | Onda 6 (`010f682` feat/aiz2-core-events via `Bolt` + `20e5e73` feat/aiz2-rom-loader via `Prism` + `9988ad1` feat/knuckles-clean-room-spec via `Quill`, **3/3 `APPROVED` de 1ª tentativa** por `Lens` `AGY Neon RO`, integrados em `f4fd12f` + `1d6c822` + `ca64a57` + ligação `aiz2Events` em `web/main.ts`): eventos dinâmicos/água AIZ2 (`1320→1560 px`), extrator runtime + `AIZ2_STAGE` (`loadable: true`, música `0x02`), transição pós-incêndio/resultados/cartão Ato 2, e specs clean-room do Knuckles (`knuckles.md` + `knuckles-sprites.md`). | `/rom:ro check` pós-merge: **663 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **642 pass / 21 skipped / 0 fail**, **19/19** Playwright; portal `127.0.0.1:8080` (`200 OK`, `/api/rom` `200 OK`) |
| 2026-12-01 | `9b65200` | Onda 7 (`0f57b6f` feat/knuckles-engine via `Bolt` + `ba11ae2` feat/knuckles-sprites-web via `Prism` + `5c13653` feat/hcz1-clean-room-spec via `Quill`, **3/3 `APPROVED` de 1ª tentativa** por `Lens` `AGY Neon RO`, integrados em `9113839` com ligação `setKnucklesClimbLedgeFrames` em `web/game-session.ts`): Knuckles normal jogável (`CHARACTER_KNUCKLES = 2`, `KN-1..KN-7`, 251 sprites/DPLC, 37 animações, paleta subaquática, 4 cards na seleção) e spec clean-room `docs/specs/level/hcz1.md`. | `/rom:ro check` pós-merge: **687 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **665 pass / 22 skipped / 0 fail**, **19/19** Playwright |
| 2026-12-02 | `9113839` | Overhaul Ghost & Super Ghost v2/v4 (`8ceb81c`): 132 quadros Nano Banana ancorados na referência, Super Ghost dourado orgânico sério, proporção de cabeça/olhos travada entre todos os estados e atlas `content/characters/ghost/ghost-normal.png` em PNG indexado 4-bit (`26.183 B`, SHA-256 em `tools/ip-check/allowlist.json`). | `/rom:ro check`: **687 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **665 pass / 22 skipped / 0 fail**, **19/19** Playwright |
| 2026-12-06 | `8ceb81c` | Onda 8 (`0d97525` feat/hcz1-core via `Bolt` + `d5d825b` feat/hcz1-rom-web via `Prism` + `d60a155` feat/aiz2-boss-clean-room-spec via `Quill`, **3/3 `APPROVED`** por `Lens`, integrados em `4b78d3b`/`f925535`/`f550d06` + ligação HCZ1 em `camera.ts`, `modes.ts`, `game-session.ts` e `main.ts`): Hydrocity Ato 1 jogável (`hcz1-events.ts`, `hcz1-level.ts`, `HCZ1_STAGE`, música `0x03`, seletor de fase) e spec clean-room `docs/specs/objects/aiz2-boss.md`. | `/rom:ro check` pós-merge: **712 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **689 pass / 23 skipped / 0 fail**, **20/20** Playwright |
| 2026-12-07 | `cb9971c` | Onda 9 (`0347199` feat/aiz2-boss-core + `33690e7` feat/aiz2-boss-web + `b8ec49e` feat/hcz-miniboss-act2-spec, **3/3 `APPROVED`** por `Lens`, integrados em `bc37401`/`63c7afb`/`439f591` + `web/aiz2-boss-bridge.ts` em `game-session.ts`/`main.ts`): Chefe de AIZ2 (Bomber Ship + Flame Boss + cutscene Knuckles + transição AIZ2→HCZ1) e specs clean-room `docs/specs/objects/hcz1-miniboss.md` + `docs/specs/level/hcz2.md`. | `/rom:ro check` pós-merge: **759 pass / 0 fail / 0 skipped**; `sh tools/check/check.sh`: **731 pass / 28 skipped / 0 fail**, **20/20** Playwright |
