#!/bin/sh
# Comando único de checagem (ADR-0021, decisão 1b; ADR-0024): roda no host, a partir de qualquer
# pasta, e só passa se as duas metades passarem:
#   1. checagens no container do Node, sem rede (tools/check/run.ts: tipos, linter, dependências,
#      propriedade intelectual, binários, licenças e node --test);
#   2. testes *.spec.ts no container do Playwright, sem rede.
# O hook de commit (V2) e o CI (V7) chamam este mesmo script. Nenhum container recebe o socket do
# Docker. Uso: sh tools/check/check.sh
set -u
cd "$(dirname "$0")/../.." || exit 2

# Garante as dependências do lockfile no volume (o serviço dev é o único com rede, para instalar).
if ! docker compose run --rm --quiet-build dev true; then
  echo "check: dependency install failed (docker compose run --rm dev)" >&2
  exit 1
fi

echo "=== check: node half (docker compose run --rm check)"
docker compose run --rm --quiet-build check
node_rc=$?

echo "=== check: browser half (docker compose run --rm browser-check)"
docker compose run --rm --quiet-build browser-check
browser_rc=$?

echo "=== check: overall"
[ $node_rc -eq 0 ] && echo "PASS node-checks" || echo "FAIL node-checks (exit $node_rc)"
[ $browser_rc -eq 0 ] && echo "PASS browser-tests" || echo "FAIL browser-tests (exit $browser_rc)"
if [ $node_rc -eq 0 ] && [ $browser_rc -eq 0 ]; then
  echo "check: passed"
  exit 0
fi
echo "check: failed"
exit 1
