#!/bin/sh
# Provas do V7 (CI; ADR-0021, decisão 3). Roda no Mac: sh tools/proofs/v7-ci.sh
# A execução real no GitHub Actions só acontece depois do push da Gerente de Engenharia; aqui se prova
# que a política do workflow é conferida no comando único e barra cada desvio, numa cópia dentro do
# container check (sem rede). Nada no repositório é alterado.
set -u
cd "$(dirname "$0")/../.." || exit 2
failures=0

run_case() { # expected(pass|fail) name reason(regex) shell
  echo "== $2"
  out=$(docker compose run --rm check sh -c "$4" 2>&1 | grep -v -e ' Container ' -e ' Image ' -e '^#[0-9]' -e '^ *$')
  rc=$(printf '%s\n' "$out" | tail -n 1)
  out=$(printf '%s\n' "$out" | sed '$d')
  printf '%s\n' "$out" | grep -E '^(BLOCK|workflow-policy:|✖|ℹ (pass|fail))' | head -n 6 | sed 's/^/    /'
  ok=1
  { [ "$1" = pass ] && [ "$rc" != 0 ]; } && ok=0
  { [ "$1" = fail ] && [ "$rc" = 0 ]; } && ok=0
  printf '%s\n' "$out" | grep -Eq "$3" || { ok=0; echo "    expected output matching: $3"; }
  if [ $ok -eq 1 ]; then echo "PROOF OK ($1, exit $rc): $2"; else echo "PROOF FAILED (expected $1, exit $rc): $2"; failures=$((failures + 1)); fi
}

COPY='mkdir -p /tmp/repo && tar -C /workspace --exclude=./node_modules --exclude=./.git -cf - . | tar -C /tmp/repo -xf - && ln -s /workspace/node_modules /tmp/repo/node_modules && cd /tmp/repo'
POLICY='node tools/ci/workflow-policy.ts; echo $?'
WF=.github/workflows/check.yml

run_case pass "baseline: the project workflow passes the policy" '1 workflow\(s\), 0 problem\(s\)' "$POLICY"
run_case pass "baseline: policy unit tests (13 injected breaks) pass" 'ℹ fail 0' 'node --test tools/ci/workflow-policy.test.ts; echo $?'
run_case fail "injected: action pinned by tag (@v7) instead of commit SHA" 'pinned to a 40-character commit SHA' "$COPY && sed -i -E 's/checkout@[0-9a-f]{40}/checkout@v7/' $WF && $POLICY"
run_case fail "injected: contents: write" 'write or blanket permission' "$COPY && sed -i 's/contents: read/contents: write/' $WF && $POLICY"
run_case fail "injected: a secret in a step" 'secrets are not allowed' "$COPY && sed -i 's#run: sh tools/check/check.sh#run: sh tools/check/check.sh \${{ secrets.TOKEN }}#' $WF && $POLICY"
run_case fail "injected: pull_request_target trigger" 'trigger \"pull_request_target\" is not allowed' "$COPY && sed -i 's/^  workflow_dispatch:\$/  workflow_dispatch:\n  pull_request_target:/' $WF && $POLICY"
run_case fail "injected: job without timeout-minutes" 'needs timeout-minutes' "$COPY && sed -i '/timeout-minutes/d' $WF && $POLICY"
run_case fail "mutation: the pin rule accepts any ref" '✖ each policy break is reported' "$COPY && sed -i 's/@\[0-9a-f\]{40}\\\$/@\\\\S+\$/' tools/ci/workflow-policy.ts && grep -q 'S+\\\$/' tools/ci/workflow-policy.ts && node --test tools/ci/workflow-policy.test.ts; echo \$?"

run_case fail "injected: push tags alongside main" 'push must be limited' "$COPY && sed -i '/branches: \[main\]/a\    tags: [\"*\"]' $WF && $POLICY"
run_case fail "injected: branch filter moved outside push" 'push must be limited' "$COPY && sed -i '/branches: \[main\]/d; /workflow_dispatch:/a\    branches: [main]' $WF && $POLICY"
run_case fail "injected: credential setting attached to another step" 'persist-credentials: false on its checkout step' "$COPY && sed -i '/persist-credentials:/d; /run: sh tools\/check\/check.sh/i\        with:\n          persist-credentials: false' $WF && $POLICY"
echo
if [ $failures -eq 0 ]; then echo "v7-ci: all proofs confirmed"; else echo "v7-ci: $failures proof(s) not confirmed"; exit 1; fi
