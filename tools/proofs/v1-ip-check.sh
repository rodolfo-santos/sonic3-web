#!/bin/sh
# Provas do V1 (checagem de propriedade intelectual, tools/ip-check/). Roda no Mac, de qualquer
# pasta: sh tools/proofs/v1-ip-check.sh
# (1) violações sintéticas plantadas numa cópia do repositório dentro do container: a checagem
#     tem de barrar cada uma e passar de novo quando elas saem;
# (2) mutações no detector, numa cópia: os testes têm de ficar vermelhos.
# Nada no repositório é alterado. Sai com erro se alguma prova não se confirmar.
set -u
cd "$(dirname "$0")/../.." || exit 2
failures=0

run_case() { # expected(pass|fail) name command...
  expected=$1 name=$2
  shift 2
  echo "== $name"
  out=$("$@" 2>&1)
  status=$?
  printf '%s\n' "$out" | grep -v -e ' Container ' -e ' Image ' -e ' Network ' | tail -n 12 | sed 's/^/    /'
  if { [ "$expected" = pass ] && [ $status -eq 0 ]; } || { [ "$expected" = fail ] && [ $status -ne 0 ]; }; then
    echo "PROOF OK ($expected, exit $status): $name"
  else
    echo "PROOF FAILED (expected $expected, exit $status): $name"
    failures=$((failures + 1))
  fi
}

dev() { docker compose run --rm --quiet-build dev sh -c "$1"; }

# Cópia do repositório sem node_modules em /tmp/repo, dentro do container descartável.
COPY='mkdir -p /tmp/repo && tar -C /workspace --exclude=./node_modules --exclude=./.git -cf - . | tar -C /tmp/repo -xf -'

# Gera as violações sintéticas: nenhuma vem da ROM nem da disassembly.
PLANT='node -e "
const fs = require(\"node:fs\");
const put = (p, data) => { fs.mkdirSync(require(\"node:path\").dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
const rom = new Uint8Array(0x400); rom.set(Buffer.from(\"SEGA MEGA DRIVE \"), 0x100);
put(\"/tmp/repo/tests/replays/cartridge.dat\", rom);
put(\"/tmp/repo/tests/golden/frame-0001.png\", Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]));
put(\"/tmp/repo/src/core/table.ts\", \"export const t = [\" + Array.from({ length: 64 }, (_, i) => i).join(\", \") + \"];\\n\");
put(\"/tmp/repo/content/blob.json\", JSON.stringify({ data: Buffer.from(Uint8Array.from({ length: 240 }, (_, i) => (i * 7) & 255)).toString(\"base64\") }));
put(\"/tmp/repo/docs/specs/routine.md\", [\"# Rotina\", \"\\tmove.w\\td0,d1\", \"\\tlea\\t(a0),a1\", \"\\taddq.w\\t#1,d2\", \"\\trts\"].join(\"\\n\"));
put(\"/tmp/repo/web/level.bin\", \"x\");
"'

run_case pass "baseline: unit tests of tools/ pass" dev 'pnpm run --silent test:tools 2>&1 | grep -E "^ℹ (tests|pass|fail)"; pnpm run --silent test:tools >/dev/null 2>&1'

run_case pass "baseline: the real repository passes the check" dev 'node tools/ip-check/cli.ts'

run_case fail "injected: six synthetic violations planted in a copy of the repository" \
  dev "$COPY && $PLANT && node tools/ip-check/cli.ts --root /tmp/repo"

run_case pass "same copy after removing the planted files" \
  dev "$COPY && $PLANT && rm -r /tmp/repo/tests /tmp/repo/src /tmp/repo/content /tmp/repo/docs/specs/routine.md /tmp/repo/web && node tools/ip-check/cli.ts --root /tmp/repo"

# Mutações: cada uma desliga uma parte do detector numa cópia; os testes precisam falhar.
MUTATE='mkdir -p /tmp/mut && cp tools/ip-check/*.ts /tmp/mut/'
TESTS='node --test /tmp/mut/ip-check.test.ts 2>&1 | grep -E "^✖ |^ℹ (pass|fail)"; node --test /tmp/mut/ip-check.test.ts >/dev/null 2>&1'

run_case fail "mutation: rom-header rule switched off" \
  dev "$MUTATE && sed -i 's/^function checkRomHeader(file: FileInput, binary: boolean): Finding\[\] {\$/&\n  return [];/' /tmp/mut/rules.ts && $TESTS"

run_case fail "mutation: numeric-table off by one (> instead of >=)" \
  dev "$MUTATE && sed -i 's/run >= limits.numericRun/run > limits.numericRun/' /tmp/mut/rules.ts && $TESTS"

run_case fail "mutation: media magic bytes ignored (only extensions)" \
  dev "$MUTATE && sed -i 's/^function mediaMagic(bytes: Uint8Array): boolean {\$/&\n  return false;/' /tmp/mut/rules.ts && $TESTS"

echo
if [ $failures -eq 0 ]; then
  echo "v1-ip-check: all proofs confirmed"
else
  echo "v1-ip-check: $failures proof(s) not confirmed"
  exit 1
fi
