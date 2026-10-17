#!/bin/sh
# Provas do V4 (esqueleto de replay determinístico e leitor do RAM_MAP). Roda no Mac, de qualquer
# pasta: sh tools/proofs/v4-replay.sh. Os erros são injetados em cópias dentro do container check
# (sem rede); nada no repositório é alterado. Sai com erro se alguma prova não se confirmar.
set -u
cd "$(dirname "$0")/../.." || exit 2
failures=0

run_case() { # expected(pass|fail) name reason(regex, pode ser vazio) shell
  expected=$1 name=$2 reason=$3
  echo "== $name"
  out=$(docker compose run --rm --quiet-build check sh -c "$4" 2>&1)
  rc=$?
  out=$(printf '%s\n' "$out" | grep -v -e ' Container ' -e ' Image ')
  printf '%s\n' "$out" | grep -E '^(harness|ram-map|BLOCK|✖|ℹ (pass|fail))' | awk '!seen[$0]++' | head -n 8 | sed 's/^/    /'
  ok=1
  { [ "$expected" = pass ] && [ $rc -ne 0 ]; } && ok=0
  { [ "$expected" = fail ] && [ $rc -eq 0 ]; } && ok=0
  if [ -n "$reason" ] && ! printf '%s\n' "$out" | grep -Eq "$reason"; then ok=0; echo "    expected output matching: $reason"; fi
  if [ $ok -eq 1 ]; then echo "PROOF OK ($expected, exit $rc): $name"; else echo "PROOF FAILED (expected $expected, exit $rc): $name"; failures=$((failures + 1)); fi
}

COPY='mkdir -p /tmp/repo && tar -C /workspace --exclude=./node_modules --exclude=./.git -cf - . | tar -C /tmp/repo -xf - && ln -s /workspace/node_modules /tmp/repo/node_modules && cd /tmp/repo'
VERIFY='node tools/harness/cli.ts verify tests/replays/synthetic-walk.replay tests/golden/synthetic-walk.hashes'
TESTS='node --test tests/harness/replay.test.ts tests/harness/determinism.test.ts tests/harness/ram-map.test.ts'

run_case pass "baseline: harness tests pass (same replay, same hashes; divergence at frame N)" 'ℹ fail 0' "$TESTS"
run_case pass "baseline: the replay matches its golden hashes" 'frame\(s\) match' "$VERIFY"
run_case pass "baseline: docs/specs/RAM_MAP.md is valid" '0 error\(s\)' 'node tools/harness/ram-map.ts'

run_case fail "injected: golden hash of frame 57 altered" 'FIRST DIVERGENCE at frame 57 ' \
  "$COPY && sed -i -E 's/^(frame=57 sha256=)./\\10/; t; s/^(frame=57 sha256=)./\\11/' tests/golden/synthetic-walk.hashes && $VERIFY"

run_case fail "injected: one input changed at frame 250 (L released for one frame)" 'FIRST DIVERGENCE at frame 250 ' \
  "$COPY && sed -i 's/^40 L\$/10 L\\n1 .\\n29 L/' tests/replays/synthetic-walk.replay && $VERIFY"

run_case fail "injected: physics constant changed (gravity 50 -> 51), the EXT-07 suite test" 'FIRST DIVERGENCE at frame [0-9]+ ' \
  "$COPY && sed -i 's/^const GRAVITY = 50;/const GRAVITY = 51;/' tools/harness/synthetic-sim.ts && grep -q 'GRAVITY = 51' tools/harness/synthetic-sim.ts && $VERIFY"

run_case fail "injected: nondeterministic simulation (Math.random in the step)" '✖ the same replay gives the same hash' \
  "$COPY && sed -i 's/^    s\\[FRAME\\] = (s\\[FRAME\\] ?? 0) + 1;/    s[FRAME] = (s[FRAME] ?? 0) + 1 + (Math.random() < 0.5 ? 0 : 1);/' tools/harness/synthetic-sim.ts && grep -q Math.random tools/harness/synthetic-sim.ts && $TESTS"

run_case fail "injected: RAM_MAP with a 5-digit address" 'BLOCK ram-map .*address must be' \
  "$COPY && sed -i '0,/| \\\$FF[0-9A-F]\\{4\\} |/s/| \\\$FF\\([0-9A-F]\\{3\\}\\)[0-9A-F] |/| \\\$FF\\1 |/' docs/specs/RAM_MAP.md && node tools/harness/ram-map.ts"

run_case fail "injected: RAM_MAP row without the commit in fonte" 'BLOCK ram-map .*fonte needs' \
  "$COPY && sed -i '0,/^| [a-z0-9_]* | \\\$FF.*@73de97c\`/s/@73de97c\` |\$/\` |/' docs/specs/RAM_MAP.md && node tools/harness/ram-map.ts"

run_case fail "injected: RAM_MAP flags field without its bits table" 'BLOCK ram-map .*has no "#### Bits de' \
  "$COPY && sed -i '0,/^#### Bits de /s/^#### Bits de /#### Notas de /' docs/specs/RAM_MAP.md && node tools/harness/ram-map.ts"

run_case fail "mutation: firstDivergence reports one frame late" '✖ a divergence injected at frame N' \
  "$COPY && sed -i 's/if (expected\\[frame\\] !== actual\\[frame\\]) return frame;/if (expected[frame] !== actual[frame]) return frame + 1;/' tools/harness/determinism.ts && grep -q 'return frame + 1' tools/harness/determinism.ts && $TESTS"

run_case fail "mutation: field comparison ignores differences" '✖ a divergence injected at frame N' \
  "$COPY && sed -i 's/\\.filter((difference) => difference.expected !== difference.actual);/.filter(() => false);/' tools/harness/determinism.ts && grep -q 'filter(() => false)' tools/harness/determinism.ts && $TESTS"

run_case fail "mutation: state serialized big-endian" '✖ the state is serialized little-endian' \
  "$COPY && sed -i 's/this.view.setInt32(index \\* 4, value, true)/this.view.setInt32(index * 4, value, false)/' tools/harness/synthetic-sim.ts && grep -q 'value, false' tools/harness/synthetic-sim.ts && $TESTS"

echo
if [ $failures -eq 0 ]; then
  echo "v4-replay: all proofs confirmed"
else
  echo "v4-replay: $failures proof(s) not confirmed"
  exit 1
fi
