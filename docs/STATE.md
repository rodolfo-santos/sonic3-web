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

- **Commit publicado (`origin/main`):** `622dc06` (`feat(web,art): Ghost and Super Ghost refined catalog (132 frames), hover poses and dedicated actions`)
- **Ramo ativo:** `main`
- **Data da última revisão:** 2026-11-25
- **Fase no Roadmap:** Fase 2 em andamento (Fatia Vertical AIZ1 jogável + Sonic/Super Sonic + Ghost/Super Ghost)
- **Servidor local:** `http://127.0.0.1:8080/` (container `sonic3-web-web-1`)
- **ROM do usuário (não versionada):** montagem local somente leitura em `/Users/rodolfo/sonic3-rom/`

## Comandos canônicos (nunca reconstruir de memória)

```sh
# Portão oficial completo (12 etapas Node + Playwright Chromium no Docker, sem rede)
sh tools/check/check.sh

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
| 1 | **Personagem Tails** (pedido ativo do Rodolfo) | `CHARACTER_TAILS = 1` reservado em `src/core/state/types.ts` | Spec limpa (`skdisasm@73de97c`) de física/voo/nado + sprites/caudas/SFX -> Engine -> extração ROM + card na seleção |
| 2 | **Minichefe Fire Breath (AIZ1) e transição AIZ1 → AIZ2** | Spec pronta em `docs/specs/objects/aiz1-miniboss.md` | Implementar cutscene, luta de 6 acertos, incêndio da floresta e placa de fim de ato |
| 3 | **SFX dedicado `sfx_SuperTransform` (0x9F)** | Flagado pela Engine; música `0x2C` e paleta dourada já funcionam (`4dd5a73`, `8ea8928`) | Implementar disparo do SFX `0x9F` na borda da transformação no Web Audio |
| 4 | **Angel Island Ato 2 e abertura da Fase 3** | Não iniciado | Carregamento pós-transição da AIZ1, terreno/objetos/chefe do Ato 2 e avanço pelas zonas restantes |

## Regressões ativas (precisam continuar verdes em toda entrega)

- `sh tools/check/check.sh` completo (12 etapas Node + suíte Playwright Chromium).
- Carregamento local da ROM sem vazamento de rede e invariantes de privacidade (`web/rom/` e testes de navegador).
- Física de AIZ1, colisão dupla, loops, anéis, badniks, escudos, água em `1284 px`, Spin Dash e transformação Super de 300 quadros com paleta pulsante (`src/core/player/super-sonic.test.ts`).
- Ghost e Super Ghost com catálogo de 132 quadros / 42 animações e orientação correta em queda (`web/video/ghost.spec.ts`, `web/character-select.spec.ts`).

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

## Becos Sem Saída (não repetir)

- **Instalar skills cruas de PS2 (`console-skill`) ou pacotes gigantes de Godot/Unity/Claude-Code-Game-Studios:** conflita com TypeScript puro/Mega Drive/Docker-only e infla contexto sem ajudar. Use apenas a metodologia adaptada (`sonic3-port-state`, `sonic3-port-loop`, `sonic3-pixel-sprites`) e as disciplinas agnósticas auditadas em `.claude/skills/` + `.agents/skills/`.
- **Executar Node, pnpm, Playwright ou Python no macOS fora do Docker:** viola a ADR-0020; mesmo ferramentas auxiliares das skills (como scripts Python de terceiros) foram omitidas por esse motivo.

## Registro de Sessões

| Data | Base | O que foi feito | Verificação |
|---|---|---|---|
| 2026-11-25 | `622dc06` | Integração híbrida curada de skills (`sonic3-port-state`, `sonic3-port-loop` + 4 skills agnósticas do `awesome-gamedev-agent-skills`), criação de `docs/STATE.md` e `docs/DESIGN_MAP.md`, registro em `THIRD_PARTY.md`. | `sh tools/check/check.sh` PASS (`node-checks` 539 pass / 0 fail / 18 skipped; `browser-tests` 18/18) |
| 2026-11-25 | `622dc06` | Onda A de organização para escala: adição de `platformer`, `game-feel`, `camera-systems`, `input-systems`, `level-design`, `audio-design` e `sonic3-pixel-sprites`, e sincronização total `.claude/skills/` ↔ `.agents/skills/` (28 skills). | `sh tools/check/check.sh` PASS (`node-checks` 539 pass / 0 fail / 18 skipped; `browser-tests` 18/18) |
| 2026-11-25 | `622dc06` | Onda B (refatoração do núcleo `src/core/`): decomposição de `src/core/player/modes.ts` com `CharacterProfile` (`character-profile.ts`, `camera.ts`, `water-and-damage.ts`, `terrain-collision.ts`) e de `src/core/objects/stage-objects.ts` com registro `STAGE_OBJECT_HANDLERS` (`stage-types.ts`, `solid-support.ts`, `combat-touch.ts`, `gimmicks.ts`, `breakable-rock.ts`, `aiz1-badniks.ts`), além de testes unitários de perfil e registro. | `docker compose run --rm check` PASS (`12/12` etapas, `541` pass / `0` fail / `18` skipped); portão completo `sh tools/check/check.sh` executado em seguida |
