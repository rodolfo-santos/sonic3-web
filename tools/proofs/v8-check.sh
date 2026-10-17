#!/bin/sh
# Provas do V8 (comando único de checagem e regras da ADR-0019). Roda no Mac, de qualquer pasta:
#   sh tools/proofs/v8-check.sh
# Os erros injetados ficam em cópias dentro do container (tools/proofs/v8-cases.ts); nada no
# repositório é alterado. Sai com erro se alguma prova não se confirmar.
set -u
cd "$(dirname "$0")/../.." || exit 2
failures=0

run_case() { # expected(pass|fail) name command...
  expected=$1 name=$2
  shift 2
  echo "== $name"
  out=$("$@" 2>&1)
  rc=$?
  printf '%s\n' "$out" | grep -v -e ' Container ' -e ' Image ' -e ' Network ' | tail -n 12 | sed 's/^/    /'
  if { [ "$expected" = pass ] && [ $rc -eq 0 ]; } || { [ "$expected" = fail ] && [ $rc -ne 0 ]; }; then
    echo "PROOF OK ($expected, exit $rc): $name"
  else
    echo "PROOF FAILED (expected $expected, exit $rc): $name"
    failures=$((failures + 1))
  fi
}

run_case pass "the single command passes on the repository (sh tools/check/check.sh, ADR-0024)" \
  sh tools/check/check.sh

echo "== injected errors, one per rule and per step (tools/proofs/v8-cases.ts, in the check container)"
log=$(mktemp)
docker compose run --rm --quiet-build check node tools/proofs/v8-cases.ts >"$log" 2>&1
cases_rc=$?
grep -v -e ' Container ' -e ' Image ' "$log"
rm -f "$log"
[ $cases_rc -eq 0 ] || failures=$((failures + 1))

run_case fail "injected: check container tries to reach the network (network_mode none)" \
  docker compose run --rm --quiet-build check node -e 'fetch("https://registry.npmjs.org/").then(() => process.exit(0), (error) => { console.error(String(error.cause ?? error)); process.exit(1); })'

# Metade de navegador: cópia do repositório dentro do container do Playwright.
BROWSER_COPY='mkdir -p /tmp/repo && tar -C /workspace --exclude=./node_modules --exclude=./.git -cf - . | tar -C /tmp/repo -xf - && ln -s /workspace/node_modules /tmp/repo/node_modules && cd /tmp/repo'
PW='node node_modules/@playwright/test/cli.js test --config playwright.config.ts'

run_case fail "injected: failing *.spec.ts in a copy (browser half)" \
  docker compose run --rm --quiet-build browser sh -c "$BROWSER_COPY && printf '%s\n' 'import { expect, test } from \"@playwright/test\";' 'test(\"injected failure\", async ({ page }) => {' '  await page.setContent(\"<p>a</p>\");' '  await expect(page.locator(\"p\")).toHaveText(\"b\", { timeout: 500 });' '});' > tests/browser/injected.spec.ts && $PW"

run_case fail "injected: test.only in a *.spec.ts (forbidOnly)" \
  docker compose run --rm --quiet-build browser sh -c "$BROWSER_COPY && printf '%s\n' 'import { test } from \"@playwright/test\";' 'test.only(\"focused\", () => undefined);' > tests/browser/only.spec.ts && $PW"

run_case pass "no container gets the Docker socket (check and browser-check)" \
  sh -c 'docker compose run --rm --quiet-build check sh -c "test ! -e /var/run/docker.sock && echo check: no docker socket" && docker compose run --rm --quiet-build browser-check sh -c "test ! -e /var/run/docker.sock && echo browser-check: no docker socket"'

# Script do host numa cópia do repositório no Mac, fora do repositório, com um erro em cada metade.
host_copy() {
  # A cópia fica dentro da pasta .git do clone: o Docker Desktop deste Mac não monta pastas de
  # /var/folders (onde o mktemp cria por padrão), e o bind viraria uma pasta vazia no container.
  copy=$(mktemp -d "$(git rev-parse --absolute-git-dir)/proof-copy.XXXXXX")
  # mktemp cria a pasta com 0700; o container do Playwright roda como outro usuário e precisa ler.
  chmod 755 "$copy"
  rsync -a --exclude node_modules --exclude .git --exclude .scratch --exclude .maestri --exclude dist ./ "$copy/"
  mkdir -p "$copy/.scratch/clones" "$copy/.maestri"
  echo "$copy"
}
copy=$(host_copy)
printf 'export function f(a: number, b: number): number {\n  return a * b;\n}\n' > "$copy/src/core/physics.ts"
# Além de falhar, a metade certa precisa falhar e a outra passar.
run_case pass "injected: host script with an error in the node half (src/core/ uses *): FAIL node-checks, PASS browser-tests" \
  sh -c "out=\$(sh '$copy/tools/check/check.sh' 2>&1); rc=\$?; printf '%s\n' \"\$out\" | grep -E '^(PASS|FAIL) (node-checks|browser-tests)|^check: (passed|failed)'; [ \$rc -ne 0 ] && printf '%s' \"\$out\" | grep -q '^FAIL node-checks' && printf '%s' \"\$out\" | grep -q '^PASS browser-tests'"
rm -rf "$copy"
copy=$(host_copy)
printf '%s\n' 'import { expect, test } from "@playwright/test";' 'test("injected failure", async ({ page }) => {' '  await page.setContent("<p>a</p>");' '  await expect(page.locator("p")).toHaveText("b", { timeout: 500 });' '});' > "$copy/tests/browser/injected.spec.ts"
run_case pass "injected: host script with an error in the browser half (failing spec): PASS node-checks, FAIL browser-tests" \
  sh -c "out=\$(sh '$copy/tools/check/check.sh' 2>&1); rc=\$?; printf '%s\n' \"\$out\" | grep -E '^(PASS|FAIL) (node-checks|browser-tests)|^check: (passed|failed)'; [ \$rc -ne 0 ] && printf '%s' \"\$out\" | grep -q '^PASS node-checks' && printf '%s' \"\$out\" | grep -q '^FAIL browser-tests'"
rm -rf "$copy"

run_case pass ".gitignore keeps node_modules/, dist/, .scratch/, .maestri/ and ROM files out of git (ADR-0019, rule 8)" \
  sh -c 'for p in node_modules/x dist/x .scratch/x .maestri/x cartridge.bin game.smd game.gen game.32x game.rom save.srm tools/team/__pycache__/x.pyc; do git check-ignore -q "$p" || { echo "not ignored: $p"; exit 1; }; echo "ignored: $p"; done; git check-ignore -q src/core/api/index.ts && { echo "wrongly ignored: src/core/api/index.ts"; exit 1; }; echo "tracked: src/core/api/index.ts"'

run_case pass "empty folder structure of ADR-0019 exists" \
  sh -c 'for d in src/core/fixed src/core/api src/core/frame src/original src/render src/audio content web web/server tests/replays tests/golden; do test -d "$d" || { echo "missing: $d"; exit 1; }; echo "present: $d"; done'

for script in v0-environment v1-ip-check skill-fixed-point; do
  run_case pass "regression: tools/proofs/$script.sh still confirms all its proofs" sh "tools/proofs/$script.sh"
done

echo
if [ $failures -eq 0 ]; then
  echo "v8-check: all proofs confirmed"
else
  echo "v8-check: $failures proof(s) not confirmed"
  exit 1
fi
