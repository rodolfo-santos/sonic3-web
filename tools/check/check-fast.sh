#!/bin/sh
# Modo rápido OPCIONAL de iteração local (Onda D): roda no host, a partir de qualquer pasta,
# executando integralmente a metade Node (docker compose run --rm check) e a suíte do Playwright
# no container sem rede excluindo APENAS a janela real de 60 s do teste de privacidade B5
# (tests/browser/rom.spec.ts).
#
# ATENÇÃO (ADR-0021 / ADR-0024): este script NÃO substitui o portão oficial tools/check/check.sh
# exigido antes de declarar entrega pronta, no hook pre-commit (V2) e no CI (V7).
# Uso: sh tools/check/check-fast.sh
set -u
cd "$(dirname "$0")/../.." || exit 2

PRIVACY_60S_GREP='selection sends no file metadata or content and writes no persistent storage for 60 real seconds'

# Garante as dependências do lockfile no volume (o serviço dev é o único com rede, para instalar).
if ! docker compose run --rm dev true; then
  echo "check-fast: dependency install failed (docker compose run --rm dev)" >&2
  exit 1
fi

echo "=== check-fast: node half (docker compose run --rm check)"
docker compose run --rm check
node_rc=$?

echo "=== check-fast: browser half without 60s B5 window (docker compose run --rm browser-check)"
docker compose run --rm browser-check \
  node node_modules/@playwright/test/cli.js test --config playwright.config.ts \
  --grep-invert "$PRIVACY_60S_GREP"
browser_rc=$?

echo "=== check-fast: overall (optional fast mode; run sh tools/check/check.sh before commit/delivery)"
[ $node_rc -eq 0 ] && echo "PASS node-checks" || echo "FAIL node-checks (exit $node_rc)"
[ $browser_rc -eq 0 ] && echo "PASS browser-tests-fast" || echo "FAIL browser-tests-fast (exit $browser_rc)"
if [ $node_rc -eq 0 ] && [ $browser_rc -eq 0 ]; then
  echo "check-fast: passed"
  exit 0
fi
echo "check-fast: failed"
exit 1
