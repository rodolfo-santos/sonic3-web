# Skills de terceiros

| Skill | Origem | Commit | Licença | Instalada em | Observação |
|-------|--------|--------|---------|--------------|------------|
| test-driven-development | [obra/superpowers](https://github.com/obra/superpowers/tree/bb92a77741419a4ab5f06e711a283343f1ada0c3/skills/test-driven-development) | bb92a77 | MIT | 2026-10-12 | Sem alteração |
| systematic-debugging | [obra/superpowers](https://github.com/obra/superpowers/tree/bb92a77741419a4ab5f06e711a283343f1ada0c3/skills/systematic-debugging) | bb92a77 | MIT | 2026-10-12 | Removidos CREATION-LOG.md e test-*.md (material de desenvolvimento da própria skill) |
| verification-before-completion | [obra/superpowers](https://github.com/obra/superpowers/tree/bb92a77741419a4ab5f06e711a283343f1ada0c3/skills/verification-before-completion) | bb92a77 | MIT | 2026-10-12 | Sem alteração |
| requesting-code-review | [obra/superpowers](https://github.com/obra/superpowers/tree/bb92a77741419a4ab5f06e711a283343f1ada0c3/skills/requesting-code-review) | bb92a77 | MIT | 2026-10-12 | Sem alteração |
| receiving-code-review | [obra/superpowers](https://github.com/obra/superpowers/tree/bb92a77741419a4ab5f06e711a283343f1ada0c3/skills/receiving-code-review) | bb92a77 | MIT | 2026-10-12 | Sem alteração |
| save-systems | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/save-systems) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/versioning-and-migration.md`) |
| performance-optimization | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/performance-optimization) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/profiling-and-budgets.md`) |
| game-ui-ux | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/game-ui-ux) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/layout-and-flow.md`) |
| create-game-assets | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/create-game-assets) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Omitidos `scripts/` (Python/Pillow fora do container, ADR-0020), `references/three-d-pipeline.md` (3D) e `agents/openai.yaml` |
| platformer | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/genres/platformer) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Omitido `scripts/jump_tuner.py` (Python fora do container, ADR-0020); `docs/specs/` vence em paridade do Objetivo 1 |
| game-feel | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/game-feel) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/feedback-recipes.md`) |
| camera-systems | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/camera-systems) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/follow-and-framing.md`); `docs/specs/level/camera.md` vence em paridade do Objetivo 1 |
| input-systems | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/input-systems) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/buffering-and-accessibility.md`) |
| level-design | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/level-design) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/pacing-and-flow.md`) |
| audio-design | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/audio-design) | c6ca6c4 | Apache-2.0 | 2026-11-25 | Sem alteração (`SKILL.md` + `references/adaptive-music.md`) |

Todos os arquivos das skills acima foram lidos e auditados antes da instalação. Nenhum executa chamadas de rede. Os únicos scripts mantidos no pacote anterior são `systematic-debugging/find-polluter.sh` (roda `npm test` arquivo por arquivo) e `systematic-debugging/condition-based-waiting-example.ts` (exemplo, não é importado). Das skills do `awesome-gamedev-agent-skills`, nenhum script executável foi mantido (somente Markdown e o modelo JSON `assets/asset-manifest.json`), espelhadas igualmente em `.claude/skills/` (fonte versionada no git) e `.agents/skills/` (pasta local lida pelo runtime).

Nestas skills, "your human partner" significa a gerente que delegou a tarefa ou, nas decisões do produto, o Rodolfo. Referências como `superpowers:<nome>` apontam para a skill local de mesmo nome. Avaliadas e não instaladas: `writing-plans` e `executing-plans` (conflitam com o fluxo das gerentes no Maestri), além das skills específicas de Godot/Unity/Unreal/Roblox/Three.js/Phaser do `awesome-gamedev-agent-skills` (conflitam com o motor próprio em TypeScript, ADR-0009 e ADR-0016).

## Regra explícita de precedência (Objetivo 1 vs. Objetivo 2)

- **Objetivo 1 (paridade fiel do Sonic 3 & Knuckles):** `docs/specs/` (clean-room disassembly) e `fixed-point-physics-ts` **sempre têm precedência** sobre heurísticas genéricas de `platformer`, `camera-systems`, `game-feel` ou `level-design`. Nunca altere física, câmera ou timings originais do Sonic/Tails/Knuckles para seguir valores genéricos (ex.: coyote time ou jump cut fora da spec).
- **Objetivo 2 (conteúdo autoral, novos personagens, fases, UX, menus, saves e VFX):** as skills genéricas de plataforma, UI, áudio, saves, level design e `sonic3-pixel-sprites` aplicam-se livremente, respeitando ADR-0001 (IP limpa), ADR-0016 (ponto fixo) e ADR-0019 (fronteiras de módulo).

## Atribuição Apache-2.0 (`awesome-gamedev-agent-skills`)

Conforme o arquivo `NOTICE` de `gamedev-skills/awesome-gamedev-agent-skills` (`c6ca6c41c839b68319ffc08430b99ab768debc32`):

> awesome-gamedev-agent-skills
> Copyright 2026 Abhishek Barali and the awesome-gamedev-agent-skills contributors
> Licensed under the Apache License, Version 2.0.

## Skills próprias adaptadas de metodologias de terceiros

| Skill local | Inspiração / Origem | Commit | Licença | Criada em | Escopo da adaptação |
|---|---|---|---|---|---|
| `sonic3-port-state` | [Jakeschincariol/console-skill](https://github.com/Jakeschincariol/console-skill) (`console-reverse`, templates `STATE.md` e `design.md`) e [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | a508929 / abc0de7 | MIT | 2026-11-25 | Somente metodologia em pt-BR adaptada ao `sonic3-web` (`docs/STATE.md` + `docs/DESIGN_MAP.md`); zero código, scripts ou hooks de PS2/Claude copiados |
| `sonic3-port-loop` | [Jakeschincariol/console-skill](https://github.com/Jakeschincariol/console-skill) (`guardrails.md`, `test-protocol.md`), [hkmodd/ps2-recomp-Agent-SKILL](https://github.com/hkmodd/ps2-recomp-Agent-SKILL) e [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) (`bug-triage`, `soak-test`) | a508929 / abc0de7 | MIT | 2026-11-25 | Somente metodologia em pt-BR adaptada às 5 camadas da ADR-0019, circuit breaker de 3 strikes, triagem de regressões e honestidade de testes; zero código ou scripts copiados |
| `sonic3-pixel-sprites` | [mankidev/codixel](https://github.com/mankidev/codixel), [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) e [aldegad/sprite-gen](https://github.com/aldegad/sprite-gen) | 604a9dc / 5294518 / HEAD | MIT / Apache-2.0 | 2026-11-25 | Somente disciplina e critérios de QA para pixel art 16-bit (referência real, semente 1x, dither, hue shifting, VFX determinísticos, tiles 8x8 e allowlist); zero código ou scripts copiados |
