#!/bin/sh
# Provas do V0 (ambiente Docker, ADR-0020 e ADR-0021): cada barreira é exercitada com um erro
# injetado de propósito. Roda no Mac, de qualquer pasta: sh tools/proofs/v0-environment.sh
# Nada no repositório é alterado: os erros vão para cópias em /tmp de containers descartáveis ou
# para um diretório temporário fora do repositório. Sai com erro se alguma prova não se confirmar.
set -u
cd "$(dirname "$0")/../.." || exit 2
failures=0

run_case() { # expected(pass|fail) name command...
  expected=$1 name=$2
  shift 2
  echo "== $name"
  out=$("$@" 2>&1)
  status=$?
  printf '%s\n' "$out" | grep -v -e ' Container ' -e ' Image ' -e ' Network ' | tail -n 8 | sed 's/^/    /'
  if { [ "$expected" = pass ] && [ $status -eq 0 ]; } || { [ "$expected" = fail ] && [ $status -ne 0 ]; }; then
    echo "PROOF OK ($expected, exit $status): $name"
  else
    echo "PROOF FAILED (expected $expected, exit $status): $name"
    failures=$((failures + 1))
  fi
}

dev() { docker compose run --rm --quiet-build "$@"; }

# Copia os arquivos do pnpm para /tmp/p dentro de um container descartável e roda o resto lá.
in_copy() { dev --entrypoint sh dev -c "mkdir -p /tmp/p && cp package.json pnpm-lock.yaml pnpm-workspace.yaml /tmp/p/ && cd /tmp/p && $1"; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

run_case pass "baseline: environment comes up with one command (doctor)" dev dev

sed 's/50c3b2f6988dfc307b86/50c3b2f6988dfc307b87/' tools/docker/Dockerfile >"$tmp/Dockerfile"
cp tools/docker/entrypoint.sh "$tmp/"
run_case fail "injected: base image digest altered by one hex digit" docker build --progress=plain "$tmp"

bad_pnpm=pnpm@10.33.0+sha512.00568bb4a6afb58c9eb3630da90cc9516417abebd3fabbe6739f0ae795728da1491e9db5a544c76ad8eb7570f5c4bb3d6c637b2cb41bfdcdb47fa823c8649319
run_case fail "injected: pnpm sha512 altered in the image build" docker build --progress=plain --build-arg "PNPM_SPEC=$bad_pnpm" tools/docker

run_case fail "injected: package.json drifts from pnpm-lock.yaml (frozen install refuses)" \
  in_copy "sed -i 's/\"eslint\": \"10.11.0\"/\"eslint\": \"10.12.0\"/' package.json && pnpm install --frozen-lockfile"

# A versão é escolhida na hora (tools/proofs/young-version.ts): uma versão fixa envelhece. Sem
# candidata, o caso sai com 0 e conta como prova não confirmada.
run_case fail "injected: version younger than 14 days of an approved package (chosen at run time)" \
  in_copy 'spec=$(node /workspace/tools/proofs/young-version.ts) || { echo "no young version to test"; exit 0; }; echo "candidate: $spec"; pnpm add -D "$spec"'

run_case fail "injected: dependency with a postinstall script (strictDepBuilds; script must not run)" \
  dev --entrypoint sh dev -c '
    set -e
    mkdir -p /tmp/q/package && cd /tmp/q
    printf "%s" "{\"name\":\"synthetic-build-script\",\"version\":\"1.0.0\",\"scripts\":{\"postinstall\":\"touch /tmp/q/MARKER\"}}" > package/package.json
    tar czf synthetic.tgz package && rm -r package
    printf "%s" "{\"name\":\"q\",\"private\":true,\"devDependencies\":{\"synthetic-build-script\":\"file:./synthetic.tgz\"}}" > package.json
    cp /workspace/pnpm-workspace.yaml .
    set +e
    pnpm install; status=$?
    if [ -e MARKER ]; then echo "postinstall script ran"; exit 0; fi
    echo "postinstall script did not run"
    exit $status'

run_case fail "injected: packageManager asks for another pnpm (cache of the image is read-only)" \
  in_copy "sed -i 's/pnpm@10.33.0+sha512.[0-9a-f]*/pnpm@10.32.0/' package.json && pnpm --version"

run_case fail "injected: same, with a writable corepack cache (COREPACK_ENABLE_NETWORK=0 blocks the download)" \
  in_copy "sed -i 's/pnpm@10.33.0+sha512.[0-9a-f]*/pnpm@10.32.0/' package.json && COREPACK_HOME=/tmp/writable-corepack pnpm --version"

run_case fail "injected: fake ELF executable among dependencies" \
  dev dev sh -c 'mkdir -p /tmp/n/pkg && printf "\177ELF\002\001" > /tmp/n/pkg/tool && node tools/deps-check/native-binaries.ts /tmp/n'

run_case fail "injected: allowlisted WebAssembly with a different sha256" \
  dev dev sh -c 'sed "s/164cd958/064cd958/" tools/deps-check/allowed-binaries.json > /tmp/a.json && node tools/deps-check/native-binaries.ts node_modules --allowlist /tmp/a.json'

echo "    host .scratch entries: $(ls -A .scratch | wc -l | tr -d ' ')"
run_case pass ".scratch and .maestri are empty inside the container (clean room)" \
  dev dev sh -c 'n=$(find /workspace/.scratch /workspace/.maestri -mindepth 1 | wc -l); echo "entries inside the container: $n"; test "$n" -eq 0'

run_case pass ".scratch and .maestri are empty inside the browser container too" \
  dev browser sh -c 'n=$(find /workspace/.scratch /workspace/.maestri -mindepth 1 | wc -l); echo "entries inside the container: $n"; test "$n" -eq 0'

# Serviço specs (Analista de Disassembly): só testes de permissão, nenhum arquivo do clone é lido.
run_case pass "specs service: docs/specs and the work folder writable, clone read-only, rest of the repo absent" \
  dev specs sh -c 'test -w docs/specs && echo "docs/specs: writable" && test ! -w .scratch/clones && echo ".scratch/clones: read-only" && test -w .scratch/specs-work && echo ".scratch/specs-work: writable" && test ! -e docs/DECISIONS.md && test ! -e package.json && test ! -e .scratch/untrusted && echo "rest of the repository: not mounted" && for f in docs/specs/tools/*.pl; do perl -c "$f" 2>&1; done'

run_case fail "injected: specs service writes into the clone" \
  dev specs touch .scratch/clones/.write-probe

run_case fail "injected: specs service writes outside the mounted folders (read-only image)" \
  dev specs touch /work/probe

run_case fail "injected: specs service tries to reach the network (network_mode none)" \
  dev specs node -e 'fetch("https://registry.npmjs.org/").then(() => process.exit(0), (error) => { console.error(String(error.cause ?? error)); process.exit(1); })'

run_case pass "dependencies live in the container volume, not in the Mac folder" \
  sh -c 'ls -A node_modules; test -z "$(ls -A node_modules)"'

run_case pass "browser container: official Playwright image renders a local page" dev browser

run_case fail "injected: browser container tries to reach the network (network_mode none)" \
  dev browser node -e 'fetch("https://registry.npmjs.org/").then(() => process.exit(0), (error) => { console.error(String(error.cause ?? error)); process.exit(1); })'

echo
if [ $failures -eq 0 ]; then
  echo "v0-environment: all proofs confirmed"
else
  echo "v0-environment: $failures proof(s) not confirmed"
  exit 1
fi
