#!/bin/sh
# Antes de qualquer comando, garante que as dependências no volume do container batem com o
# pnpm-lock.yaml. A instalação é congelada: nunca resolve versão nova nem altera o lockfile.
set -eu

if [ -f /workspace/pnpm-lock.yaml ]; then
  log=$(mktemp)
  if ! pnpm install --frozen-lockfile --reporter=append-only >"$log" 2>&1; then
    cat "$log" >&2
    echo "entrypoint: dependency install failed (frozen lockfile)" >&2
    exit 1
  fi
  rm -f "$log"
fi

exec "$@"
