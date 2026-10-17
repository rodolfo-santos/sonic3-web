# Correção CI: saída compilada independente do dono do checkout

Em 2026-10-17, a Gerente de Engenharia informou a falha da primeira execução remota:
[GitHub Actions 39038726990](https://github.com/rodolfo-santos/sonic3-web/actions/runs/39038726990).
A etapa build-browser encontrou TS5033/EACCES ao criar `/workspace/dist` no checkout Linux; os
57 testes Node passaram, mas o navegador recebeu 404 no JavaScript que não foi compilado.

O checkout do runner pertence a outro usuário. A correção coloca compilados em volume Docker
`dist`, preparado pela imagem com dono `node` (UID 1000), como já ocorre com as dependências.
`dev` e `check` montam com escrita; `browser`, `browser-check` e `web` somente leitura.
Não há root em runtime, chmod amplo, novo pacote nem alteração dos digests aprovados.
Fontes: `tools/docker/Dockerfile`, `compose.yaml`.

## Reprodução antes e depois

Comando executado em 2026-10-17 pelo Engenheiro de Verificacao (Codex):
`sh tools/proofs/ci-dist-permissions.sh`, saída 0. A fixture é um módulo TypeScript sintético criado
por UID 65534 dentro do container; o compilador roda como UID 1000 nos dois casos.

```text
error TS5033: Could not write file '/tmp/foreign-checkout/dist/probe.js': EACCES: permission denied, mkdir '/tmp/foreign-checkout/dist'.
PROOF OK: emit into UID 65534 checkout is rejected for UID 1000 (exit 2)
PROOF OK: UID 1000 emits into node-owned dist volume
ci-dist-permissions: all proofs confirmed
```

O script confere que o volume pertence a UID 1000, confere o JavaScript produzido e remove a saída
sintética. O container temporário é removido ao sair.

## Integração local

`docker compose run --rm check node tools/check/run.ts --only build-browser`, saída 0:

```text
PASS build-browser
check: all steps passed
```

`docker compose run --rm browser-check node node_modules/@playwright/test/cli.js test tests/browser/platform.spec.ts tests/browser/smoke.spec.ts`, saída 0:

```text
5 passed
```

Essas execuções comprovam escrita no volume e leitura pelo navegador. A execução hospedada da
correção só pode ser confirmada após o próximo push; não se declara CI remoto verde nesta prova.
