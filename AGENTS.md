# AGENTS.md

Ponto de entrada único para qualquer agente (Claude, Codex, Antigravity) neste repositório. Leia este arquivo, depois `docs/STATE.md`, antes de editar qualquer coisa.

## Objetivo atual

Reimplementação própria de Sonic 3 em TypeScript puro, jogável no Chrome. Execução e publicação são só locais até a fase 4 (D-P5, `docs/BRIEF.md:65`; reforçado em `docs/BRIEF.md:78` e na ADR-0022): nenhum agente publica, hospeda ou torna público o repositório sem aprovação do Rodolfo. O servidor já fica pronto para uma futura hospedagem pública, caso o Rodolfo a aprove na fase 4: a ROM nunca sai do navegador de quem joga, o servidor não guarda, não recebe nem repassa ROM, e `/api/rom` responde `204` por padrão (`web/server/server.ts`; `SONIC3_ROM_DIR` é opt-in só para uso local).

Personagens jogáveis hoje: Sonic (com Super Sonic), Tails normal e Ghost (com Super Ghost), escolhidos na tela de seleção com 3 cards. Fatia vertical atual: Angel Island Ato 1. Fila de trabalho e baseline: `docs/STATE.md`.

## Regras inegociáveis

- ADR-0001: zero ROM, imagem, música, tabela ou código da Sega no repositório. O conteúdo original vem da ROM que o usuário carrega localmente, lida em runtime.
- ADR-0019: áreas e dependências do repositório (tabela abaixo). Física em `src/core/` usa ponto fixo de 32 bits, sem float e sem API de browser.
- ADR-0020: build, lint, testes Node e Playwright rodam só em container Docker. Não rode Node, pnpm, Playwright ou Python no macOS.
- ADR-0021: o comando único de checagem é um oráculo. Nunca altere `tools/`, `eslint.config.js`, `tools/ip-check/allowlist.json`, gabaritos ou testes para silenciar erro. Não use `--no-verify`.
- ADR-0022 (`docs/DECISIONS.md:629-641`): o push em `origin/main` é feito pela Gerente de Engenharia depois de cada commit; nunca force push, nunca reescrever histórico publicado, nunca mudar a visibilidade do repositório. O fluxo da Fábrica em Floor isolado é separado: o Builder faz commit local limpo para revisão read-only, sem push (`.claude/skills/software-factory-orchestrator/SKILL.md`).
- Três tentativas falhas no mesmo problema: pare e escale (Circuit Breaker, `docs/STATE.md`).
- Segredos nunca entram em transcript, arquivo, commit ou log.
- Código, nomes de arquivo e mensagens de commit em inglês. Documentação e comentários em pt-BR.

## Precedência documental

Quando dois documentos divergirem, vale a ordem abaixo:

1. `docs/BRIEF.md` (decisões registradas do Rodolfo; a mais recente vale) e `docs/DECISIONS.md` (ADRs).
2. `docs/STATE.md` e `docs/specs/**` (especificações limpas, citam a disassembly por arquivo e linha, sem colar código).
3. `README.md` e demais documentos.

Todo fato afirmado em documento ou decisão leva evidência: arquivo e linha, link com data de acesso, ou saída de comando (ADR-0002).

## Mapa de pastas

| Pasta | Conteúdo |
|---|---|
| `src/core/` | Núcleo determinístico: física, colisão, objetos, câmera, perfis de personagem |
| `src/original/` | Leitores da ROM do usuário e extração de arte e dados em runtime |
| `src/render/`, `src/audio/` | Renderizador 320x224 e sequenciador SMPS com síntese Web Audio |
| `web/` | Casca do navegador, seleção de personagem, HUD, controles e servidor local (`web/server/`) |
| `content/` | Conteúdo autoral (Ghost); nada da Sega |
| `tests/` | Replays, gabaritos de hash, harness e testes de navegador |
| `tools/` | Ambiente Docker, comando único, configuração das checagens, hooks, ip-check e CI (dono: Engenheiro de Verificação, ADR-0021 decisão 2, `docs/DECISIONS.md:609-611`) |
| `docs/` | Decisões, estado vivo, mapa de cobertura (`DESIGN_MAP.md`) e `specs/` |
| `.claude/skills/` | Skills versionadas; `.agents/skills/` é o espelho local (ignorado pelo git) |

## Comandos canônicos (Docker)

```sh
docker ps --filter name=sonic3-web          # serialize: não rode o portão com outro check em andamento
sh tools/check/check.sh                     # portão oficial: Node + Playwright Chromium, sem rede
sh tools/check/check-fast.sh                # iteração rápida, sem o teste de privacidade de 60 s
docker compose run --rm check               # só a metade Node
docker compose run --rm browser-check       # só a metade Playwright
docker compose up -d web                    # servidor em http://127.0.0.1:8080/
docker compose run --rm -v /Users/rodolfo/sonic3-rom:/rom:ro check   # testes que dependem de ROM
```

`compose.yaml` fixa `name: sonic3-web`, então os volumes são compartilhados entre worktrees. Rode o portão em série entre Floors.

## Fábrica de software (Maestri)

Orquestração, floors, contratos e revisão cruzada seguem `.claude/skills/software-factory-orchestrator/SKILL.md`. Builder edita só o que o contrato autoriza, roda o portão depois da última edição e reporta com a saída real.

Skills em `.claude/skills/` e `.agents/skills/` precisam ficar idênticas byte a byte (`tools/check/skills-sync.test.ts`).
