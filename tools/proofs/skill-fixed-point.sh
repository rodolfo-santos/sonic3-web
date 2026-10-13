#!/bin/sh
# Item A6 do docs/KICKOFF.md: roda no container do Node os testes do exemplo da skill
# fixed-point-physics-ts (references/patterns.md, blocos ts 1 a 3) e repete as três mutações que
# a skill descreve, uma por vez. O exemplo é extraído para /tmp do container descartável; nada é
# copiado para o repositório. Roda no Mac: sh tools/proofs/skill-fixed-point.sh
set -u
cd "$(dirname "$0")/../.." || exit 2
failures=0

run_case() { # expected(pass|fail) name command
  expected=$1 name=$2
  echo "== $name"
  out=$(docker compose run --rm --quiet-build dev sh -c "$3" 2>&1)
  status=$?
  printf '%s\n' "$out" | grep -v -e ' Container ' -e ' Image ' | tail -n 14 | sed 's/^/    /'
  if { [ "$expected" = pass ] && [ $status -eq 0 ]; } || { [ "$expected" = fail ] && [ $status -ne 0 ]; }; then
    echo "PROOF OK ($expected, exit $status): $name"
  else
    echo "PROOF FAILED (expected $expected, exit $status): $name"
    failures=$((failures + 1))
  fi
}

EXTRACT='node tools/proofs/extract-code-blocks.ts .claude/skills/fixed-point-physics-ts/references/patterns.md /tmp/fp fixed.ts fixed.test.ts determinism.test.ts && cd /tmp/fp'
TESTS='node --test fixed.test.ts determinism.test.ts 2>&1 | grep -E "^(✔|✖) |^ℹ (tests|pass|fail)" | awk "!seen[\$0]++"; node --test fixed.test.ts determinism.test.ts >/dev/null 2>&1'

run_case pass "skill example: fixed.test.ts and determinism.test.ts in the Node 24.20.0 container" \
  "node --version && $EXTRACT && $TESTS"

run_case fail "mutation: mul32 with (a * b) | 0 instead of Math.imul" \
  "$EXTRACT && sed -i '/^export function mul32(/,/^}/ s/return Math.imul(a, b);/return (a * b) | 0;/' fixed.ts && grep -q '(a \* b) | 0' fixed.ts && $TESTS"

run_case fail "mutation: arithmetic shift count without & 63" \
  "$EXTRACT && sed -i '/^export function shiftRightArithmetic(/,/^}/ s/const effective = count & 63;/const effective = count;/' fixed.ts && grep -q 'const effective = count;' fixed.ts && $TESTS"

run_case fail "mutation: DIVS.W remainder without sign" \
  "$EXTRACT && sed -i '/^export function divSigned16(/,/^}/ s/const remainder = (dividend | 0) - Math.imul(quotient, d);/const remainder = Math.abs((dividend | 0) - Math.imul(quotient, d));/' fixed.ts && grep -q 'Math.abs((dividend' fixed.ts && $TESTS"

echo
if [ $failures -eq 0 ]; then
  echo "skill-fixed-point: all proofs confirmed"
else
  echo "skill-fixed-point: $failures proof(s) not confirmed"
  exit 1
fi
