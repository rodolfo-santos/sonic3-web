#!/bin/sh
# Relatório do ambiente (comando padrão do serviço dev): versões fixadas, dependências diretas e
# ausência de binário nativo nas dependências. Termina com erro se algo não bate.
set -eu

expect() {
  if [ "$2" != "$3" ]; then
    echo "doctor: $1 is $2, expected $3" >&2
    exit 1
  fi
  echo "doctor: $1 $2"
}

expect node "$(node --version)" v24.20.0
expect pnpm "$(pnpm --version)" 10.33.0

if [ ! -f pnpm-lock.yaml ]; then
  echo "doctor: pnpm-lock.yaml missing" >&2
  exit 1
fi

pnpm list --depth 0
node tools/deps-check/native-binaries.ts node_modules
node tools/deps-check/licenses.ts --check
echo "doctor: environment ready"
