#!/bin/sh
# Reproduz o checkout Linux com dono diferente do usuário node, sem executar como root.
# A mesma entrada falha ao emitir dentro do checkout e passa no volume dist preparado pela imagem.
set -eu
cd "$(dirname "$0")/../.."
name="sonic3-dist-proof-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT HUP INT TERM

docker compose run --rm dev true
# UID 65534 cria a cópia sintética; o compilador será executado pelo usuário node (UID 1000).
docker compose run -d --name "$name" --user 65534:65534 --entrypoint sh check -c '
  mkdir -p /tmp/foreign-checkout
  printf "%s\n" "export const probe = 1;" > /tmp/foreign-checkout/probe.ts
  printf "%s\n" '\''{"compilerOptions":{"target":"ES2024","types":[],"skipLibCheck":true,"outDir":"dist"},"files":["probe.ts"]}'\'' > /tmp/foreign-checkout/tsconfig.json
  sleep 300
' >/dev/null

set +e
before=$(docker exec --user 1000:1000 "$name" node /workspace/node_modules/typescript/bin/tsc -p /tmp/foreign-checkout/tsconfig.json 2>&1)
rc=$?
set -e
printf '%s\n' "$before"
[ "$rc" -ne 0 ]
printf '%s\n' "$before" | grep -q 'TS5033.*EACCES'
echo "PROOF OK: emit into UID 65534 checkout is rejected for UID 1000 (exit $rc)"

docker exec --user 1000:1000 "$name" node /workspace/node_modules/typescript/bin/tsc -p /tmp/foreign-checkout/tsconfig.json --outDir /workspace/dist/permission-proof
docker exec --user 1000:1000 "$name" node --input-type=module -e 'import {readFileSync,rmSync,statSync} from "node:fs"; const root="/workspace/dist"; if(statSync(root).uid!==1000)throw Error("dist is not owned by node"); if(!readFileSync(root+"/permission-proof/probe.js","utf8").includes("export const probe = 1"))throw Error("compiled output missing"); rmSync(root+"/permission-proof",{recursive:true}); console.log("PROOF OK: UID 1000 emits into node-owned dist volume");'
echo 'ci-dist-permissions: all proofs confirmed'
