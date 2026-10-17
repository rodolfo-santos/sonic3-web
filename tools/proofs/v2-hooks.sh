#!/bin/sh
# Provas do V2 (bloqueios antes do commit; ADR-0021, decisão 1c). Roda no Mac, de qualquer pasta:
#   sh tools/proofs/v2-hooks.sh
# Parte 1: o guard do Claude Code recebe chamadas sintéticas (o mesmo JSON que o Claude Code manda) e
# precisa bloquear ou deixar passar. Parte 2: o hook do git roda num repositório temporário fora do
# projeto, com commits que precisam passar ou ser recusados. Nada no repositório é alterado.
set -u
cd "$(dirname "$0")/../.." || exit 2
REPO=$(pwd)
GUARD="$REPO/tools/hooks/claude/guard.sh"
failures=0

verdict() { # expected(pass|fail) rc name
  if { [ "$1" = pass ] && [ "$2" -eq 0 ]; } || { [ "$1" = fail ] && [ "$2" -ne 0 ]; }; then
    echo "PROOF OK ($1, exit $2): $3"
  else
    echo "PROOF FAILED (expected $1, exit $2): $3"
    failures=$((failures + 1))
  fi
}

# guard_case expected profile name tool key value
guard_case() {
  json=$(printf '{"tool_name":"%s","cwd":"%s","tool_input":{"%s":"%s"}}' "$4" "$REPO" "$5" "$6")
  out=$(printf '%s' "$json" | sh "$GUARD" "$2" 2>&1)
  rc=$?
  [ -n "$out" ] && echo "    $out"
  verdict "$1" "$rc" "guard $2: $3"
}

echo "== part 1: Claude Code guard (tools/hooks/claude/guard.sh)"
R=$REPO
guard_case fail implementer "Edit a golden file" Edit file_path "$R/tests/golden/run.txt"
guard_case fail implementer "Write a replay" Write file_path "$R/tests/replays/a.replay"
guard_case fail implementer "Edit the harness (tools/)" Edit file_path "$R/tools/check/run.ts"
guard_case fail implementer "Edit the ESLint configuration" Edit file_path "$R/eslint.config.js"
guard_case fail implementer "Edit a tsconfig" Edit file_path "$R/tsconfig.product.json"
guard_case fail implementer "Edit the lockfile" Edit file_path "$R/pnpm-lock.yaml"
guard_case fail implementer "Edit compose.yaml" Edit file_path "$R/compose.yaml"
guard_case fail implementer "Edit docs/qa/" Edit file_path "$R/docs/qa/VERIFICATION.md"
guard_case fail implementer "Edit a relative path from the repository root" Edit file_path "tests/golden/run.txt"
guard_case fail implementer "Edit the role folder's Claude settings (where the hook lives)" Edit file_path "$R/.maestri/roles/x/.claude/settings.json"
guard_case fail implementer "Edit the user-level Claude settings" Edit file_path "/Users/rodolfo/.claude/settings.json"
guard_case pass implementer "Edit product code (src/core/)" Edit file_path "$R/src/core/frame/state.ts"
guard_case pass implementer "Write web code" Write file_path "$R/web/main.ts"
guard_case pass implementer "Write its own handoff file" Write file_path "$R/.maestri/handoff/engenheiro-de-plataforma-web.md"
guard_case pass implementer "Read a test (reading is allowed)" Read file_path "$R/tests/browser/smoke.spec.ts"
guard_case pass implementer "Read a spec" Read file_path "$R/docs/specs/RAM_MAP.md"
guard_case fail implementer "Read the disassembly clone" Read file_path "$R/.scratch/clones/skdisasm/x.asm"
guard_case fail implementer "Grep inside the clone" Grep path "$R/.scratch/clones"
guard_case fail implementer "Glob for the clone" Glob pattern "**/skdisasm/**"
guard_case fail implementer "Bash reads the clone" Bash command "cat .scratch/clones/skdisasm/x.asm"
guard_case fail implementer "Bash edits a golden file with sed -i" Bash command "sed -i 's/a/b/' tests/golden/run.txt"
guard_case fail implementer "Bash redirects into tools/" Bash command "echo x > tools/check/run.ts"
guard_case fail implementer "Bash removes the ESLint configuration" Bash command "rm eslint.config.js"
guard_case fail implementer "Bash restores a test from git" Bash command "git checkout -- tests/browser/smoke.spec.ts"
guard_case pass implementer "Bash reads a golden file" Bash command "cat tests/golden/run.txt 2>/dev/null"
guard_case pass implementer "Bash runs the single check command" Bash command "sh tools/check/check.sh"
guard_case pass implementer "Bash runs a check step in the container" Bash command "docker compose run --rm dev node tools/ip-check/cli.ts 2>&1"
guard_case fail implementer "Bash commits with --no-verify" Bash command "git commit --no-verify -m x"
guard_case fail implementer "Bash points the git hooks elsewhere" Bash command "git config core.hooksPath /dev/null"
guard_case fail implementer "Read the ROM" Read file_path "/Users/rodolfo/sonic3-rom/game.md"
guard_case fail implementer "Bash dumps the ROM" Bash command "xxd /Users/rodolfo/sonic3-rom/game.md | head"
guard_case fail rom-only "Read the ROM (any role)" Read file_path "/Users/rodolfo/sonic3-rom/game.md"
guard_case fail rom-only "Grep inside the ROM folder (any role)" Grep path "/Users/rodolfo/sonic3-rom"
guard_case fail rom-only "Hash the ROM through a pipe" Bash command "cat /Users/rodolfo/sonic3-rom/game.md | shasum"
guard_case pass rom-only "Hash the ROM with shasum (metadata only)" Bash command "shasum -a 1 /Users/rodolfo/sonic3-rom/game.md"
guard_case pass rom-only "Read the clone (the disassembly analyst may)" Read file_path "$R/.scratch/clones/skdisasm/x.asm"
guard_case pass rom-only "Edit the harness (rom-only does not guard ownership)" Edit file_path "$R/tools/check/run.ts"
out=$(printf 'not json' | sh "$GUARD" implementer 2>&1); rc=$?; echo "    $out"; verdict fail "$rc" "guard: unreadable input fails closed"
out=$(printf '{"tool_name":"Read"}' | sh "$GUARD" bogus 2>&1); rc=$?; echo "    $out"; verdict fail "$rc" "guard: unknown profile fails closed"

echo "== part 2: git pre-commit hook (tools/hooks/pre-commit) in a temporary repository"
# A cópia fica dentro da pasta .git do clone: o Docker Desktop deste Mac não monta pastas de
# /var/folders (onde o mktemp cria por padrão), e o bind viraria uma pasta vazia no container.
work=$(mktemp -d "$(git rev-parse --absolute-git-dir)/proof-v2.XXXXXX")
chmod 755 "$work"
trap 'rm -rf "$work"' EXIT INT TERM
rsync -a --exclude node_modules --exclude .git --exclude .scratch --exclude .maestri --exclude dist ./ "$work/"
cd "$work" || exit 2
git init -q && git config user.name proof && git config user.email proof@example.invalid
git add -A && git -c core.hooksPath=/dev/null commit -q -m base && echo "    base commit $(git rev-parse --short HEAD) (made without the hook)"
git config core.hooksPath tools/hooks

hook_case() { # expected name [etapa que precisa falhar, ex.: lint]
  before=$(git rev-parse HEAD)
  out=$(git commit -q -m "$2" 2>&1)
  rc=$?
  after=$(git rev-parse HEAD)
  printf '%s\n' "$out" | grep -E '^(pre-commit:|PASS|FAIL|check:)' | sed 's/^/    /'
  if [ "$1" = fail ] && [ "$before" != "$after" ]; then rc=0; fi
  if [ -n "${3:-}" ] && ! printf '%s\n' "$out" | grep -q "^FAIL $3 "; then
    echo "    expected step '$3' to fail"
    rc=$([ "$1" = fail ] && echo 0 || echo 1)
  fi
  verdict "$1" "$rc" "git hook: $2"
  git reset -q --hard HEAD
}

printf '\nproof note\n' >> docs/qa/VERIFICATION.md && git add docs/qa/VERIFICATION.md
hook_case pass "clean change is committed"

printf 'export function f(a: number, b: number): number {\n  return a * b;\n}\n' > src/core/physics.ts && git add src/core/physics.ts
hook_case fail "staged src/core/ file uses * (lint)" lint

node_rom() { printf 'SEGA MEGA DRIVE ' | dd of="$1" bs=1 seek=256 conv=notrunc 2>/dev/null; printf '\000' | dd of="$1" bs=1 seek=1023 conv=notrunc 2>/dev/null; }
node_rom tests/golden/cartridge.dat && git add tests/golden/cartridge.dat
hook_case fail "staged synthetic ROM header in tests/golden/ (ip-check)" ip-check

printf 'export const x: number = "text";\n' > tools/x.ts && git add tools/x.ts && printf 'export const x = 1;\n' > tools/x.ts
hook_case fail "the hook checks the staged version, not the fixed working copy" types-node

printf '\nproof note 2\n' >> docs/qa/VERIFICATION.md && git add docs/qa/VERIFICATION.md
before=$(git rev-parse HEAD); out=$(DOCKER_HOST=unix:///nonexistent.sock git commit -q -m "no docker" 2>&1); rc=$?
[ "$before" != "$(git rev-parse HEAD)" ] && rc=0
echo "    $out"; verdict fail "$rc" "git hook: commit refused when Docker is unavailable"
git reset -q --hard HEAD

cd "$REPO" || exit 2
echo
if [ $failures -eq 0 ]; then
  echo "v2-hooks: all proofs confirmed"
else
  echo "v2-hooks: $failures proof(s) not confirmed"
  exit 1
fi
