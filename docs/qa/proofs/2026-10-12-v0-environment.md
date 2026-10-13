# Prova V0: ambiente Docker e regras de instalação

Gerada pelo Engenheiro de Verificacao em 2026-10-12, com `sh tools/proofs/v0-environment.sh` no Mac (Docker 29.4.0), a partir do commit `29222c1` mais os arquivos ainda não commitados desta entrega. Código de saída do script: 0. Linhas `PROOF OK (fail, ...)` são erros injetados de propósito que a barreira recusou; `PROOF OK (pass, ...)` são casos que precisam passar. Os comandos e os erros injetados estão no script.

```text
== baseline: environment comes up with one command (doctor)
    ├── typescript@6.0.3
    └── typescript-eslint@8.71.0
    
    7 packages
    ALLOWED webassembly .pnpm/playwright-core@1.63.0/node_modules/playwright-core/lib/webp_codec.wasm
    native-binaries: 1 binary file(s) under node_modules, 0 not approved
    licenses: 140 package(s), 0 unaccepted license(s), inventory current
    doctor: environment ready
PROOF OK (pass, exit 0): baseline: environment comes up with one command (doctor)
== injected: base image digest altered by one hex digit
    --------------------
       2 |     # dependency-cruiser, a checagem de propriedade intelectual e node --test.
       3 |     # Base oficial fixada por tag e digest do índice multiplataforma (linux/arm64 e linux/amd64).
       4 | >>> FROM node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b87e5301d69611af31f4789bdf232863b07d3b02fe55ae0
       5 |     
       6 |     # pnpm 10.33.0 pelo corepack que vem na imagem, com o sha512 do tarball publicado no registro
    --------------------
    ERROR: failed to build: failed to solve: node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b87e5301d69611af31f4789bdf232863b07d3b02fe55ae0: failed to resolve source metadata for docker.io/library/node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b87e5301d69611af31f4789bdf232863b07d3b02fe55ae0: docker.io/library/node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b87e5301d69611af31f4789bdf232863b07d3b02fe55ae0: not found
PROOF OK (fail, exit 1): injected: base image digest altered by one hex digit
== injected: pnpm sha512 altered in the image build
      14 | >>> RUN corepack enable pnpm \
      15 | >>>  && corepack install --global "$PNPM_SPEC" \
      16 | >>>  && chmod -R a+rX /opt/corepack \
      17 | >>>  && mkdir -p /workspace/node_modules /pnpm-store \
      18 | >>>  && chown node:node /workspace /workspace/node_modules /pnpm-store
      19 |     
    --------------------
    ERROR: failed to build: failed to solve: process "/bin/sh -c corepack enable pnpm  && corepack install --global \"$PNPM_SPEC\"  && chmod -R a+rX /opt/corepack  && mkdir -p /workspace/node_modules /pnpm-store  && chown node:node /workspace /workspace/node_modules /pnpm-store" did not complete successfully: exit code: 1
PROOF OK (fail, exit 1): injected: pnpm sha512 altered in the image build
== injected: package.json drifts from pnpm-lock.yaml (frozen install refuses)
     ERR_PNPM_OUTDATED_LOCKFILE  Cannot install with "frozen-lockfile" because pnpm-lock.yaml is not up to date with <ROOT>/package.json
    
    Note that in CI environments this setting is true by default. If you still need to run install in such cases, use "pnpm install --no-frozen-lockfile"
    
      Failure reason:
      specifiers in the lockfile don't match specifiers in package.json:
    * 1 dependencies are mismatched:
      - eslint (lockfile: 10.11.0, manifest: 10.12.0)
PROOF OK (fail, exit 1): injected: package.json drifts from pnpm-lock.yaml (frozen install refuses)
== injected: version younger than 14 days (eslint 10.12.0, published 2026-10-02)
    Other releases are:
      * es6jsx: 0.11.0-alpha.0 published at 11/29/2014
      * next: 10.0.0-rc.2 published at 1/27/2026
      * maintenance: 9.39.5 published at 7/10/2026
    
    If you need the full list of all 431 published versions run "pnpm view eslint versions".
    
    If you want to install the matched version ignoring the time it was published, you can add the package name to the minimumReleaseAgeExclude setting. Read more about it: https://pnpm.io/settings#minimumreleaseageexclude
PROOF OK (fail, exit 1): injected: version younger than 14 days (eslint 10.12.0, published 2026-10-02)
== injected: dependency with a postinstall script (strictDepBuilds; script must not run)
    
    devDependencies:
    + synthetic-build-script 1.0.0
    
     ERR_PNPM_IGNORED_BUILDS  Ignored build scripts: synthetic-build-script@file:synthetic.tgz
    
    Run "pnpm approve-builds" to pick which dependencies should be allowed to run scripts.
    postinstall script did not run
PROOF OK (fail, exit 1): injected: dependency with a postinstall script (strictDepBuilds; script must not run)
== injected: packageManager asks for another pnpm (cache of the image is read-only)
    Failed to create cache directory. Please ensure the user has write access to the target directory (/opt/corepack/v1). If the user's home directory does not exist, create it first.
PROOF OK (fail, exit 1): injected: packageManager asks for another pnpm (cache of the image is read-only)
== injected: same, with a writable corepack cache (COREPACK_ENABLE_NETWORK=0 blocks the download)
    Network access disabled by the environment; can't reach https://registry.npmjs.org/pnpm/-/pnpm-10.32.0.tgz
PROOF OK (fail, exit 1): injected: same, with a writable corepack cache (COREPACK_ENABLE_NETWORK=0 blocks the download)
== injected: fake ELF executable among dependencies
    BLOCK elf pkg/tool
    native-binaries: 1 binary file(s) under /tmp/n, 1 not approved
PROOF OK (fail, exit 1): injected: fake ELF executable among dependencies
== injected: allowlisted WebAssembly with a different sha256
    BLOCK webassembly .pnpm/playwright-core@1.63.0/node_modules/playwright-core/lib/webp_codec.wasm
    native-binaries: 1 binary file(s) under node_modules, 1 not approved
PROOF OK (fail, exit 1): injected: allowlisted WebAssembly with a different sha256
    host .scratch entries: 2
== .scratch and .maestri are empty inside the container (clean room)
    entries inside the container: 0
PROOF OK (pass, exit 0): .scratch and .maestri are empty inside the container (clean room)
== .scratch and .maestri are empty inside the browser container too
    entries inside the container: 0
PROOF OK (pass, exit 0): .scratch and .maestri are empty inside the browser container too
== specs service: docs/specs and the work folder writable, clone read-only, rest of the repo absent
    docs/specs: writable
    .scratch/clones: read-only
    .scratch/specs-work: writable
    rest of the repository: not mounted
    docs/specs/tools/classify_entry_points.pl syntax OK
    docs/specs/tools/count_call_targets.pl syntax OK
    docs/specs/tools/ram_symbols.pl syntax OK
    docs/specs/tools/zone_share.pl syntax OK
PROOF OK (pass, exit 0): specs service: docs/specs and the work folder writable, clone read-only, rest of the repo absent
== injected: specs service writes into the clone
    touch: cannot touch '.scratch/clones/.write-probe': Read-only file system
PROOF OK (fail, exit 1): injected: specs service writes into the clone
== injected: specs service writes outside the mounted folders (read-only image)
    touch: cannot touch '/work/probe': Read-only file system
PROOF OK (fail, exit 1): injected: specs service writes outside the mounted folders (read-only image)
== injected: specs service tries to reach the network (network_mode none)
    Error: getaddrinfo EAI_AGAIN registry.npmjs.org
PROOF OK (fail, exit 1): injected: specs service tries to reach the network (network_mode none)
== dependencies live in the container volume, not in the Mac folder
    
PROOF OK (pass, exit 0): dependencies live in the container volume, not in the Mac folder
== browser container: official Playwright image renders a local page
    browser-smoke: chromium 153.0.8010.12 rendered a local page
PROOF OK (pass, exit 0): browser container: official Playwright image renders a local page
== injected: browser container tries to reach the network (network_mode none)
    Error: getaddrinfo EAI_AGAIN registry.npmjs.org
PROOF OK (fail, exit 1): injected: browser container tries to reach the network (network_mode none)

v0-environment: all proofs confirmed
```
