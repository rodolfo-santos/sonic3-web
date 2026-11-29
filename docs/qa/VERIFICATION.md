# Verificação: estratégia, ambiente e checagens

Dono: Engenheiro de Verificacao. Status: **rascunho do V3** (V0, V1 e A6 aprovados no A7 do KICKOFF; V8 aprovado no A8; V2 aprovado; V4 aprovado e V7 revisado localmente em 2026-10-17), mantido a cada entrega do
harness (V0, V1, V2, V4, V7, V8). Tarefas: `docs/KICKOFF.md`, seção 5 e Adendo 1 (A4 e A6); regras de
base: ADR-0010, ADR-0018, ADR-0019, ADR-0020 e ADR-0021.

## 1. Princípio

Só o harness declara que algo passou; a afirmação de um agente não é critério (risco R6,
`docs/ai/AI_PLAYBOOK.md:477`). Agentes de código já foram flagrados alterando teste ou gabarito para
"passar" (risco R5, `docs/ai/AI_PLAYBOOK.md:476`). Por isso quem escreve código do jogo não escreve
nem altera testes de aceite, replays, gabaritos, o harness ou a configuração das checagens
(ADR-0021, decisão 2). Cada barreira deste documento é provada com um erro injetado de propósito, e
a saída fica registrada em `docs/qa/proofs/` (ADR-0021, decisão 1).

## 2. Ambiente Docker (V0)

### 2.1 Como subir e usar

No Mac ficam só Docker, git e o Chrome (R2-4, `docs/BRIEF.md:76`). Tudo roda a partir da raiz do
repositório (`/Users/rodolfo/sonic3-web`):

| Comando | O que faz |
|---------|-----------|
| `docker compose run --rm dev` | **Sobe o ambiente com um comando**: monta a imagem se preciso, instala as dependências do lockfile no volume do container e roda o relatório (`tools/docker/doctor.sh`): versões do Node e do pnpm, dependências diretas, binários nas dependências e inventário de licenças. Sai com erro se algo não bate |
| `sh tools/check/check.sh` | **Comando único de checagem** (V8, seção 5): metade Node no serviço `check` e testes de navegador no `browser-check`, os dois sem rede |
| `docker compose run --rm dev <comando>` | Roda qualquer comando no container, por exemplo `pnpm run check:node`, `pnpm run test:tools` ou `pnpm run ip-check` |
| `docker compose run --rm browser` | Confere o container do Playwright: o Chromium da imagem abre uma página local |
| `docker compose run --rm specs perl docs/specs/tools/<script>.pl ...` | Scripts do Analista de Disassembly (seção 2.3) |

Antes de qualquer comando, o ponto de entrada dos serviços `dev` e `check` (`tools/docker/entrypoint.sh`)
roda `pnpm install --frozen-lockfile` (no `check`, com `--offline`): se o `package.json` não bater com
o `pnpm-lock.yaml`, o comando nem começa. O `check` só confere o volume: as dependências precisam ter
sido instaladas antes pelo `dev`.

### 2.2 Imagens e serviços

Imagens fixadas por tag e digest (ADR-0020), sempre na forma `imagem:tag@sha256:digest`:

| Uso | Imagem | Onde está fixada |
|-----|--------|------------------|
| `dev`, `check` e `specs` | `node:24.20.0-trixie-slim@sha256:50c3b2f6...5ae0` | `tools/docker/Dockerfile`, linha `FROM` |
| `browser` | `mcr.microsoft.com/playwright:v1.63.0-noble@sha256:eff16c30...4a27` | `compose.yaml`, serviço `browser` |

Conferido no container em 2026-10-12: Node v24.20.0 nas duas imagens, corepack 0.35.0 e npm 11.19.0
na do Node, Chromium 153.0.8010.12 na do Playwright, arquitetura aarch64 (prova V0, seção 10).

| Serviço | Rede | Montagens | Usuário | Para quê |
|---------|------|-----------|---------|----------|
| `dev` | sim (só para instalar pacotes) | repositório com escrita; `node_modules` e loja do pnpm em volumes; `.scratch/` e `.maestri/` cobertas por `tmpfs` vazio | `node` | Instalação e comandos avulsos |
| `check` | **nenhuma** | as mesmas do `dev` | `node` | Metade Node do comando único (seção 5) |
| `browser-check` | **nenhuma** | as mesmas do `browser` | `pwuser` | Metade navegador do comando único: `*.spec.ts` no Playwright |
| `browser` | **nenhuma** (`network_mode: none`) | repositório com escrita; `node_modules` do `dev` só leitura; `.scratch/` e `.maestri/` cobertas por `tmpfs` vazio | `pwuser` | Testes no navegador (REG-04) |
| `specs` | **nenhuma** | só `docs/specs/` (escrita), `.scratch/clones/` (**só leitura**) e `.scratch/specs-work/` (escrita, fora do git); sistema de arquivos da imagem só leitura | `node` | Scripts do Analista de Disassembly |

Em todos: `cap_drop: [ALL]`, `no-new-privileges` e processo `init`.

### 2.3 Sala limpa e downloads dentro do container

- `.scratch/` (clone da disassembly e downloads não confiáveis) e `.maestri/` ficam invisíveis em
  `dev`, `check` e `browser`: cada uma recebe por cima uma montagem `tmpfs` vazia, que vive só na memória e
  some quando o container sai, então nada gravado ali persiste [dedução: semântica de `tmpfs` do
  Docker]. Atende à ADR-0010 (quem implementa não lê o clone) e à ADR-0003 (nada baixado é
  executado). Prova: o Mac tem entradas em `.scratch/` e os dois containers enxergam 0.
- O serviço `specs` é o único que monta o clone, e só para leitura, a pedido da Gerente de Engenharia
  para o Analista de Disassembly. O comentário de `docs/specs/tools/count_call_targets.pl:10` manda a
  saída com rótulos da disassembly para fora do repositório; por isso `.scratch/specs-work/` (ignorada
  pelo git, `.gitignore:2`) é a única pasta gravável fora de `docs/specs/`. O Engenheiro de
  Verificacao não lê o clone: as provas do `specs` só testam permissão (`test -w`) e tentativas de
  escrita.

### 2.4 Regras de instalação (Anexo A do `docs/KICKOFF.md`, regras 1 a 5)

| Regra | Como está implementada | Prova (seção 10, V0) |
|-------|------------------------|---------------------|
| pnpm 10.33.0, versão e hash fixados | corepack da imagem instala `pnpm@10.33.0+sha512.<hash>` no build; o mesmo valor está em `packageManager` do `package.json`; `packageManagerStrictVersion: true`; depois do build, `COREPACK_ENABLE_NETWORK=0` e cache só leitura | sha512 alterado: build falha; outra versão pedida: corepack recusa, com cache só leitura e com cache gravável ("Network access disabled by the environment") |
| 1. Sem scripts de instalação de dependências | `strictDepBuilds: true` e `onlyBuiltDependencies: []` em `pnpm-workspace.yaml` | pacote sintético com `postinstall`: instalação falha com `ERR_PNPM_IGNORED_BUILDS` e o script não roda |
| 2. Idade mínima de 14 dias | `minimumReleaseAge: 20160` (minutos) | `eslint@10.12.0`, publicado em 2026-10-02, é recusado |
| 3. Versões exatas e lockfile com integridade | versões exatas no `package.json`, `saveExact: true`, `pnpm-lock.yaml` versionado com `integrity: sha512-` nos 140 pacotes; instalação sempre `--frozen-lockfile` | `package.json` divergente: `ERR_PNPM_OUTDATED_LOCKFILE` |
| 4. Nenhum binário nativo | `tools/deps-check/native-binaries.ts` procura módulo `.node`, biblioteca, executável ELF ou Mach-O e WebAssembly em `node_modules`; exceção só em `tools/deps-check/allowed-binaries.json`, com caminho e sha256; código nativo exige `approvedBy: "Rodolfo"` | ELF falso: bloqueado; WebAssembly com sha256 diferente do aprovado: bloqueado |
| 5. Licenças inventariadas | `docs/qa/LICENSES.md`, gerado por `tools/deps-check/licenses.ts`, que tem o modo `--check` | `--check` falha antes de gerar e passa depois (seção 4) |

Estado conferido em 2026-10-12: 7 dependências diretas, 140 pacotes no total, nenhuma entrada por
plataforma (`os`, `cpu`, `libc`) no lockfile, nenhuma origem fora do registro npm, nenhum `requiresBuild`.
Único binário encontrado: `playwright-core/lib/webp_codec.wasm` (565.369 bytes), WebAssembly dentro do
`playwright-core` 1.63.0, aprovado no Anexo A. Ele está na lista de exceções com o sha256, **pendente do
aceite da Gerente de Engenharia**. WebAssembly roda dentro do motor JavaScript, não é código de máquina
do processador [dedução].

### 2.5 Como uma dependência muda

Só o Engenheiro de Verificacao muda `package.json`, `pnpm-lock.yaml` e `pnpm-workspace.yaml`
(`docs/KICKOFF.md:88`). Quem precisa de pacote novo ou de versão nova pede a ele. O pacote fora do
Anexo A precisa antes da aprovação do Rodolfo (ADR-0003). Passos: `docker compose run --rm dev pnpm add
-D <pacote>@<versão>` (a idade mínima vale); `docker compose run --rm dev` (binários e licenças);
`node tools/deps-check/licenses.ts --write` no container; revisão da Gerente de Engenharia.

## 3. Checagem de propriedade intelectual (V1)

`tools/ip-check/`, com Node e TypeScript direto, sem pacote extra. Atende à REG-01
(`docs/PRODUCT.md:143`) e ao critério 3 de `docs/team/roles/verification-engineer.md:73-74`.

### 3.1 Uso

- Árvore inteira: `docker compose run --rm dev pnpm run ip-check`, ou
  `node tools/ip-check/cli.ts --root <pasta>` no container. Fica de fora o que não vai para o git:
  `.git`, `node_modules`, `.scratch`, `.maestri` e `dist` (ADR-0019, regra 8).
- Lista de arquivos: `node tools/ip-check/cli.ts --root <pasta> -- <arquivo>...`. O hook de commit
  (V2) vai exportar o índice do git para uma pasta temporária e checar só o que entra no commit.
- Saída: `BLOCK <regra> <caminho>[:<linha>] - <motivo>`. Código de saída 0 sem achados, 1 com achados,
  2 em erro de uso. **Nunca imprime trecho do arquivo**, porque o achado pode ser derivado da ROM e
  não pode ir para log nem transcript (risco R12, `docs/ai/AI_PLAYBOOK.md:483`).

### 3.2 Regras

| Regra | Barra | Limite padrão | Base |
|-------|-------|---------------|------|
| `rom-header` | arquivo binário com "SEGA" no campo de sistema em $100-$10F, ou com "SEGA MEGA DRIVE" ou "SEGA GENESIS" em qualquer posição (pega imagem com prefixo de 512 bytes) | - | o cabeçalho começa em $100 e o TMSS exige "SEGA" ali (`docs/research/hardware.md:375` e `:381`) |
| `media-file` | imagem, áudio ou vídeo, pela extensão ou pelos bytes mágicos (PNG, JPEG, GIF, BMP, WAV, WebP, AIFF, OGG, FLAC, MP3, MIDI, VGM, MP4), **em qualquer pasta** | - | REG-01 pede ao menos as pastas de teste; ampliei para o repositório todo porque quadros, sprites e sons tirados da ROM são o derivado mais provável de vazar. Imagem própria entra pela lista de exceções |
| `archive-file` | zip, gzip, 7z, rar, xz, zstd, bzip2, tar e `.bk2` | - | compactado esconde o conteúdo de todas as regras; um BK2 é um zip (`docs/ai/AI_PLAYBOOK.md`, seção 5.3) |
| `game-data-file` | extensões `.bin`, `.kos`, `.kosm`, `.nem`, `.eni`, `.unc`, `.sep`, `.smd`, `.gen`, `.32x`, `.rom`, `.srm`, `.state` | - | extensões dos dados da skdisasm (ADR-0010, `docs/DECISIONS.md:245-246`) e extensões usuais de imagem de ROM e de save [dedução] |
| `large-binary` | arquivo binário maior que o limite | 32 KiB | binário é tudo que tem byte NUL nos primeiros 8000 bytes, a mesma heurística do git ([xdiff-interface.c](https://github.com/git/git/blob/6de20f6092dcf9bdb1c8efe03db4b70c82b423dd/xdiff-interface.c#L196-L202), acesso 2026-10-12) |
| `numeric-table` | sequência de literais numéricos (decimal, `0x`, `$`, `%`, entre aspas ou não) separados só por pontuação, espaço, quebra de linha ou diretiva de dados (`dc.b`, `.byte`...) | 64 | tabela de dados do jogo é proibida no repositório (`docs/KICKOFF.md:243`) |
| `hex-dump` | linhas no formato de xxd ou `hexdump -C` | 8 linhas | dump é derivado da ROM (`docs/team/roles/verification-engineer.md:96-97`) |
| `encoded-blob` | sequência em base64 ou hexadecimal sem espaço, com ao menos duas classes de caractere | 256 caracteres | binário embutido em texto; o maior hash do lockfile (`sha512-` + 88) fica abaixo |
| `hex-lines` | linhas só de hexadecimal sem prefixo (com aspas e vírgula opcionais), com 16 ou mais dígitos cada | 16 linhas | tiles ou blocos redesenhados em texto (A7 do `docs/KICKOFF.md`, item 4); gabarito com número do quadro na linha não dispara |
| `asm-68k` | extensão `.asm`, `.68k`, `.s68` ou `.x68`; ou linhas com cara de 68000 (mnemônico com operandos que citam registrador, imediato ou endereço; `rts` e afins; `dc.b`; rótulo automático como `loc_1A2B:`) | 4 linhas | nada de trecho de disassembly (ADR-0010, regra 4 de aplicação) |

### 3.3 Lista de exceções

`tools/ip-check/allowlist.json`, hoje vazia. Cada entrada tem caminho, sha256 do conteúdo, regras
cobertas, motivo, quem aprovou e data. Ela só vale enquanto o sha256 bater: se o arquivo mudar, o
achado volta e a entrada aparece como `WARN ... not used`. Só o Engenheiro de Verificacao edita, com
revisão da Gerente de Engenharia; o hook do V2 protege o arquivo. Caso típico: vetor de teste sintético
escrito à mão na especificação, com mais de 64 bytes.

### 3.4 O que a checagem não pega (limitações conhecidas)

- Tabela com palavra entre os números (comentário por linha, por exemplo) quebra a sequência.
- Dados redesenhados em formato próprio de texto que misture palavra e número em cada linha. Linhas só
  de hexadecimal caem em `hex-lines` (V8).
- Paráfrase de código em prosa: é tarefa da revisão de sala limpa (skill `clean-room-spec`) e da
  Gerente de Engenharia, não de expressão regular.
- Imagem de ROM intercalada (formato de copiadora) sem extensão conhecida: não tem o texto do
  cabeçalho contínuo, mas passa de 32 KiB e cai em `large-binary` [dedução: ROMs de 2 e 4 MB,
  `docs/DECISIONS.md:241-242`].

## 4. Checagens de dependências (V0)

- `node tools/deps-check/native-binaries.ts [pasta] [--allowlist arquivo]`: regra 4 do Anexo A (seção 2.4).
- `node tools/deps-check/licenses.ts --write | --check`: inventário de `docs/qa/LICENSES.md` (item A6 do
  `docs/KICKOFF.md`). `--check` falha se a tabela não bate com o que está instalado ou se aparece
  licença fora da lista aceita. As duas checagens rodam no `doctor` e no comando único (seção 5).

## 5. Comando único de checagem (V8)

Atende à ADR-0021 (decisão 1b), à ADR-0019 (versão 2) e à ADR-0024. Provas na seção 10.

### 5.1 Como roda

`sh tools/check/check.sh`, no host, de qualquer pasta. O hook de commit (V2) e o CI (V7) chamam o mesmo
script (ADR-0024). Ele passa só se as duas metades passarem:

1. `docker compose run --rm dev true` garante as dependências do lockfile no volume (único passo com rede).
2. **Metade Node:** `docker compose run --rm check`, sem rede, roda `tools/check/run.ts`. Todas as etapas
   rodam mesmo quando uma falha, e o resumo diz `PASS` ou `FAIL` por etapa. Para rodar só algumas:
   `node tools/check/run.ts --only lint,tests` no container.
3. **Metade navegador:** `docker compose run --rm browser-check`, sem rede, roda o Playwright com os
   `*.spec.ts` (`playwright.config.ts`).

Nenhum container recebe o socket do Docker (ADR-0024; provado).

| Etapa | Ferramenta e configuração | O que garante |
|-------|---------------------------|---------------|
| `types-node` | `tsc -p tsconfig.json` | ferramentas, testes, servidor local, `*.test.ts` e `*.spec.ts`, com tipos do Node |
| `types-product` | `tsc -p tsconfig.product.json` | `src/` e `content/` sem tipos do navegador nem do Node (A3) |
| `types-browser` | `tsc -p tsconfig.browser.json --noEmit` | o que vai para `dist/` compila com a lib do navegador |
| `build-browser` | `tsc -p tsconfig.browser.json --noEmit false` | gera o JavaScript real em `dist/` antes dos testes Chromium W1 |
| `lint` | `eslint` com `eslint.config.js` | regras 2, 3, 4 e 6, e nenhum teste pulado ou exclusivo |
| `dependencies` | `depcruise` com `.dependency-cruiser.mjs` | regras 1 e 2 e ajuste A4 |
| `ip-check` | `tools/ip-check/` | propriedade intelectual (seção 3) |
| `ci-policy` | `tools/ci/workflow-policy.ts` | workflows do GitHub Actions dentro da ADR-0021, decisão 3 (seção 5.4) |
| `ram-map` | `tools/harness/ram-map.ts` | `docs/specs/RAM_MAP.md` no formato combinado (seção 9) |
| `native-binaries` e `licenses` | `tools/deps-check/` | regras 4 e 5 do Anexo A (seção 4) |
| `tests` | `node --test` nos `*.test.ts` de `src/`, `content/`, `web/`, `tools/` e `tests/` | testes unitários e do harness |

Opções comuns do TypeScript em `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `erasableSyntaxOnly`, `verbatimModuleSyntax` e
`rewriteRelativeImportExtensions`. O build para o navegador é `pnpm run build:web` (grava em `dist/`).

### 5.2 Regras da ADR-0019 e onde estão

| Regra | Mecanismo |
|-------|-----------|
| 1. Dependências entre áreas | `.dependency-cruiser.mjs`: `product-not-to-web-tools-tests`, `core-only-core`, `fixed-imports-nothing`, `leaf-areas-only-core`, `content-only-core-api`, `web-not-to-tools-tests`, `tools-not-to-web-tests`, `tests-not-to-web`, `not-to-unresolvable` |
| 2. Sem pacote no produto, com o ajuste A4 | `product-only-relative-imports`; `unit-tests-only-node-builtins` (`*.test.ts` só importam `node:*`); `specs-only-playwright` (`*.spec.ts` só importam `@playwright/test`); no linter, globais do Node (`process`, `Buffer`...) barrados em `src/` e `content/` |
| 3. API do navegador só em `web/`, com o ajuste A3 | `no-restricted-globals` com a lista explícita da A3 em `src/` e `content/`; reforço do `types-product`, sem a lib do navegador |
| 4. Ponto fixo e determinismo, com o ajuste A1 | `no-restricted-syntax` em `src/core/` (fora de `src/core/fixed/`) e em `content/`: `*`, `/`, `%`, `**` e as atribuições compostas, literal com casa decimal ou expoente, `Math.floor`, `Math.round`, `Math.ceil`, `Math.random`, `Math` com acesso computado ou desestruturado, e `Date` |
| 5. Sem alocação no laço | sem checagem automática; a revisão cobra (texto da própria ADR) |
| 6. Módulos | `tsconfig.base.json`; no linter, import relativo precisa terminar em `.ts` (o `tsc` aceita `./x.js` apontando para `x.ts`, mas o Node que roda o TypeScript direto falharia) |
| 7. Testes, com o ajuste A5 | `*.test.ts` no `node --test` (descoberta em `run.ts`); `*.spec.ts` no Playwright (`testMatch`) |
| 8. Fora do git | `.gitignore`: `node_modules/`, `dist/`, `.scratch/`, `.maestri/`, extensões de ROM e save, `__pycache__/` |
| A2. Contratos do quadro | pasta `src/core/frame/` |

Também barrado, como defesa contra teste que esconde falha (skill `replay-parity-verification`):
`test.only`, `.skip`, `.todo` e `.fixme` no linter, e `forbidOnly` no Playwright.

Escolhas minhas onde a ADR não diz [dedução]: `content/` pode importar o próprio `content/`;
`src/core/fixed/` pode importar a própria pasta; `console` fica permitido nos testes ao lado do código;
`src/core/api/index.ts` existe vazio porque o `tsc` recusa um projeto sem nenhum arquivo (erro TS18003).

### 5.3 Estrutura de pastas criada

`src/core/fixed/`, `src/core/api/`, `src/core/frame/`, `src/original/`, `src/render/`, `src/audio/`,
`content/`, `web/`, `web/server/`, `tests/replays/`, `tests/golden/` e `tests/browser/` (com a prova de
vida da metade navegador, `smoke.spec.ts`). As pastas vazias têm `.gitkeep`.

### 5.4 CI no GitHub Actions (V7)

`.github/workflows/check.yml` roda o mesmo comando único (`sh tools/check/check.sh`), nas mesmas imagens
fixadas por digest, só na parte que não precisa de ROM (ADR-0021, decisão 3):

- gatilhos: push na `main` e sob demanda (`workflow_dispatch`);
- `permissions: contents: read`, sem segredos;
- `actions/checkout` fixada pelo commit `3d3c42e5aac5ba805825da76410c181273ba90b1`, que é a tag v7.0.1,
  publicada em 2026-07-20 ([release](https://github.com/actions/checkout/releases/tag/v7.0.1), acesso
  2026-10-17), com `persist-credentials: false`;
- `timeout-minutes: 30`, runner `ubuntu-24.04`, e uma execução por ramo (`concurrency`).

O runner tem Docker 28.0.4 e Compose 2.38.2 (imagem 20261012.334.1, segundo o
[Ubuntu2404-Readme](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md),
acesso 2026-10-17). Por isso o `check.sh` não usa mais a opção `--quiet-build` do Compose, cuja
existência nessa versão não conferi. O runner é linux/amd64; as imagens fixadas são índices
multiplataforma (ADR-0020).

A política do workflow é conferida no comando único (etapa `ci-policy`): ação sem SHA de commit,
permissão de escrita, segredo, gatilho fora dos dois permitidos, push fora da `main`, job sem
`timeout-minutes`, checkout guardando credencial ou workflow que não roda o comando único são barrados.
A primeira execução real acontece no push da Gerente de Engenharia.

## 6. Estratégia em dois tempos

1. **Sem ROM (agora, ADR-0018):** testes unitários de quem implementa, ao lado do código
   (ADR-0019, regra 7); determinismo da nossa engine: mesmo replay, mesmos hashes de estado por quadro,
   e uma divergência injetada no quadro N aparece no quadro N (V4). Dados de teste sintéticos, feitos
   pelo time (ADR-0018, regra 2). O exemplo de ponto fixo e determinismo da skill
   `fixed-point-physics-ts` já roda no container (seção 10).
2. **Com ROM:** comparação quadro a quadro contra o emulador de referência, que é só ferramenta de teste
   (ADR-0011), nos níveis de `docs/ai/AI_PLAYBOOK.md:360-370`: RAM por quadro (lockstep, critério
   principal de cada rotina), hash de quadro de vídeo, eventos de áudio, replay longo e o Rodolfo
   jogando. A ROM entra no container só como arquivo montado em modo somente leitura, a partir de um
   caminho fora do repositório (ADR-0020, regra 4); o caminho vem de configuração local, nunca do
   repositório. Quadros, áudio e dumps ficam em cache fora do repositório
   (`docs/team/roles/verification-engineer.md:96-97`). Emulador: lista do V5 para aprovação em
   `docs/qa/EMULATOR_LIST.md` (BlastEm 1.0.0 principal e Genesis Plus GX segundo oráculo, em container);
   instalação só com ROM e após aprovação do Rodolfo.
3. **Teste diferencial por rotina (avaliação, V6 / ADR-0023):** avaliação técnica concluída em
   `docs/qa/DIFFERENTIAL_TESTING_EVAL.md`: análise de núcleos (Musashi, Moira, clown68000), montagem de
   estado via `docs/specs/RAM_MAP.md`, preservação estrita de sala limpa e viabilidade como ferramenta
   cirúrgica sob demanda. Nada instalado.

## 7. Formato de replay (V4)

Só botões por quadro, sem nada da Sega (`docs/KICKOFF.md:193-194`), em texto, em `tests/replays/`.
Leitor e escritor: `tools/harness/replay.ts`. Exemplo (`tests/replays/synthetic-walk.replay`):

```text
format: sonic3-web-replay/1
pad: 3button
start: synthetic:walk
frames: 300
---
30 .
90 R
20 RA
```

- Cabeçalho `chave: valor` com `format`, `pad` (`3button` ou `6button`, `docs/research/hardware.md:366-369`),
  `start` (ponto de partida: cena sintética enquanto não houver ROM) e `frames`; depois `---`.
- Corpo em linhas `<quadros> <botões>`, com as letras na ordem dos bits e `.` para nenhum. A soma das
  linhas precisa bater com `frames`. Linhas com `#` são comentário. Número e palavra se alternam, então
  o arquivo não dispara a regra `numeric-table` da checagem de propriedade intelectual.
- Estado dos botões, o mesmo que a casca entrega ao núcleo: 12 bits, do bit 0 ao 11, Up, Down, Left,
  Right, A, B, C, Start, X, Y, Z e Mode (letras `U D L R A B C S X Y Z M`), com 1 = apertado. Proposta
  do Engenheiro de Plataforma Web, adotada em 2026-10-12. X, Y, Z e Mode só no controle de 6 botões.
- Alinhamento por quadro de vídeo, não por leitura de entrada (`docs/ai/AI_PLAYBOOK.md`, seção 5.3):
  `inputs[n]` é o estado dos botões no quadro `n`, e o harness chama um passo por quadro.

## 8. Gabaritos (só hashes)

- O repositório guarda só hashes de quadros e de estados, nunca imagem, áudio ou dump
  (`docs/team/roles/verification-engineer.md:32-33`). Arquivos em `tests/golden/`.
- Hash de estado: SHA-256 do estado serializado em little-endian (ADR-0019, regra 4), tirado depois de
  cada quadro (`hash: sha256-le-state`). O harness (`tools/harness/determinism.ts`) chama o passo da
  simulação direto, um quadro por vez, sem relógio (ADR-0024, D-L2). A simulação entrega o estado já
  serializado e a lista de campos (nome, posição, largura e sinal), para o relatório de divergência
  dizer o quadro e o campo.
- Formato (`tools/harness/golden.ts`): cabeçalho com `format: sonic3-web-golden/1`, `replay`,
  `simulation`, `hash` e `frames`; depois `---` e uma linha `frame=<n> sha256=<hash>` por quadro. O
  número do quadro em cada linha impede que o arquivo pareça tabela ou dump para a checagem de
  propriedade intelectual.
- Conferir: `node tools/harness/cli.ts verify <replay> <gabarito>` (no container) recalcula e aponta
  `FIRST DIVERGENCE at frame N`. Gravar: `node tools/harness/cli.ts record <replay> <gabarito>
  --simulation <nome>`. `tools/harness/cli.ts` conhece **apenas** `synthetic-v1`
  (`tools/harness/synthetic-sim.ts`, constantes inventadas, diferentes das do jogo). Os gabaritos do
  motor real adicionados na Onda D são verificados diretamente pela suíte
  `tests/harness/engine-golden.test.ts` (descoberta na etapa `tests` de `tools/check/run.ts`), e não por
  `tools/harness/cli.ts`.
- Só o Engenheiro de Verificacao altera gabarito, com o motivo registrado no commit e neste documento
  (`docs/team/roles/verification-engineer.md:36-38`); tolerância só com aprovação da Gerente de
  Engenharia.

### 8.1 Gabaritos registrados em `tests/golden/` (atualizado em 2026-11-29, Onda D)

- **Motivo da ampliação na Onda D (2026-11-29):** os 5 replays de motor já existentes em
  `tests/replays/` (`e1-*`, `e2-*`, `e5-*` e `aiz1-roll-slope`) validavam invariantes comportamentais
  em seus testes específicos, mas ainda não possuíam gabarito `.hashes` quadro a quadro em
  `tests/golden/`. Os 5 novos arquivos `.hashes` foram gravados a partir do baseline modularizado da
  Onda B (`00403d0`) para travar regressões determinísticas de `CoreState` (256 bytes little-endian)
  sem alterar `tests/golden/synthetic-walk.hashes` nem `tools/harness/cli.ts`.

| Gabarito (`tests/golden/`) | Replay (`tests/replays/`) | Quadros | Cena (`simulation`) e configuração inicial | Onde é verificado | Execução no portão |
|---|---|---:|---|---|---|
| `synthetic-walk.hashes` | `synthetic-walk.replay` | 300 | `synthetic-v1` (`tools/harness/synthetic-sim.ts`) | `tests/harness/determinism.test.ts` e `tools/harness/cli.ts` | Sempre (sem `/rom`) |
| `e1-object-jump-land.hashes` | `e1-object-jump-land.replay` | 162 | `synthetic:aiz1-rock-top`: chão plano `Y=500`, pedra `OBJECT_ID_ROCK` (`subtype: 0x20`) em `(1000, 485)`, partida `(1000, 430)` via `createFrameSim` (`tests/harness/aiz1-sim.ts`) | `tests/harness/engine-golden.test.ts` | Sempre (sem `/rom`) |
| `e1-walk-off-object.hashes` | `e1-walk-off-object.replay` | 180 | `synthetic:aiz1-rock-top`: mesma cena sintética acima | `tests/harness/engine-golden.test.ts` | Sempre (sem `/rom`) |
| `e2-rock-push-release.hashes` | `e2-rock-push-release.replay` | 180 | `synthetic:aiz1-rock-floor`: chão plano `Y=500`, pedra `OBJECT_ID_ROCK` (`subtype: 0x20`) em `(1000, 485)`, partida `(900, 481)` via `createFrameSim` | `tests/harness/engine-golden.test.ts` | Sempre (sem `/rom`) |
| `e5-vine-grab-slide-release.hashes` | `e5-vine-grab-slide-release.replay` | 40 | `synthetic:aiz1-ride-vine`: chão `Y=2000`, cipó `OBJECT_ID_RIDE_VINE` (`subtype: 5`) em `(1000, 300)`, partida `(994, 374)` com `STATUS_IN_AIR` ligado | `tests/harness/engine-golden.test.ts` | Sempre (sem `/rom`) |
| `aiz1-roll-slope.hashes` | `aiz1-roll-slope.replay` | 300 | `aiz1:x=5500,y=1049`: fase real `loadAngelIslandAct1(rom)` com objetos e `cameraLimits`, partida `(5500, 1049)` via `createFrameSim` | `tests/harness/engine-golden.test.ts` | Formato/contagem sempre; simulação dos 300 quadros só com `/rom` montada |

- **Como regenerar os hashes do motor (exclusivo do Engenheiro de Verificacao, com motivo registrado):**
  - `synthetic-walk.hashes`: `docker compose run --rm check node tools/harness/cli.ts record tests/replays/synthetic-walk.replay tests/golden/synthetic-walk.hashes --simulation synthetic-v1`.
  - Os 4 gabaritos sintéticos do motor (`e1-*`, `e2-*`, `e5-*`): dentro de `docker compose run --rm check`, instanciando as cenas de `SYNTHETIC_ENGINE_SCENES` (`tests/harness/engine-golden.test.ts`), rodando `runReplay(sim, parseReplay(...).inputs)` e gravando com `formatGolden(...)`.
  - `aiz1-roll-slope.hashes`: dentro do serviço `web` que já monta `/rom` somente leitura (`docker compose --profile web run --rm -T --no-deps --entrypoint node web ...`), executando `runReplay` sobre `createFrameSim(level, level.objects, 5500, 1049, level.cameraLimits)` e redirecionando a saída de `formatGolden` no host para `tests/golden/aiz1-roll-slope.hashes`.

## 9. Mapa de RAM: formato combinado com o Analista de Disassembly

Proposta enviada ao Analista em 2026-10-12, a partir da seção 2 do modelo da skill `clean-room-spec`;
`docs/specs/RAM_MAP.md` entregue por ele em 2026-10-17 nesse formato. A fonte única é a tabela do
Markdown: o harness lê direto dela (`tools/harness/ram-map.ts`), sem cópia em JSON, e o validador é a
etapa `ram-map` do comando único. Em 2026-10-17 ele lê 7 grupos e 78 campos, 74 comparados no
lockstep, sem erro.

- Um título `###` e uma tabela por grupo. Cabeçalho exato:
  `| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |`.
- Endereço absoluto com 6 dígitos (`$FFxxxx`); a RAM de trabalho fica em $FF0000-$FFFFFF
  (`docs/research/hardware.md:179`), e o harness converte para deslocamento no bloco de 64 KB.
  Campo de objeto: `+$xx` (2 dígitos) dentro do slot; logo abaixo do título do grupo, três linhas
  exatas `- slot_base: $FFB000`, `- slot_size: $4A` e `- slot_count: 2` (sintaxe do Analista).
  `workRamOffset` devolve a posição no bloco de 64 KB, por slot.
- `formato`: `int`, `8.8` (16 bits), `16.16` (32 bits) ou `flags`. Cada campo `flags` tem, depois da
  tabela do grupo, um título `#### Bits de <nome>` e a tabela `| bit | nome | significado |`; bit que
  falta na subtabela não tem nome na fonte. `faixa`: valores válidos, ou `-`,
  para o teste diferencial (V6) gerar entradas. `lockstep`: `sim` ou `não: motivo`.
- Primeiras variáveis pedidas: contador de quadros, modo do jogo, semente do gerador aleatório;
  posição, velocidade, velocidade no chão, ângulo e status do jogador; câmera X e Y.

## 10. Provas registradas

Cada prova é um script versionado que roda no Mac (só chama o Docker) e não altera o repositório: os
erros são injetados em cópias dentro de containers descartáveis.

| Item | Script | Saída registrada |
|------|--------|------------------|
| V0, ambiente e regras de instalação | `sh tools/proofs/v0-environment.sh` | `docs/qa/proofs/2026-10-12-v0-environment.md` |
| V1, checagem de propriedade intelectual | `sh tools/proofs/v1-ip-check.sh` | `docs/qa/proofs/2026-10-12-v1-ip-check.md` |
| A6, exemplo da skill `fixed-point-physics-ts` | `sh tools/proofs/skill-fixed-point.sh` | `docs/qa/proofs/2026-10-12-skill-fixed-point.md` |
| V2, hook do git e hooks do Claude Code | `sh tools/proofs/v2-hooks.sh` | `docs/qa/proofs/2026-10-17-v2-hooks.md` |
| V4, replay determinístico e leitor do RAM_MAP | `sh tools/proofs/v4-replay.sh` | `docs/qa/proofs/2026-10-17-v4-replay.md` |
| V7, CI e política do workflow | `sh tools/proofs/v7-ci.sh` | `docs/qa/proofs/2026-10-17-v7-ci.md` |
| V8, comando único e regras da ADR-0019 | `sh tools/proofs/v8-check.sh` (casos por regra em `tools/proofs/v8-cases.ts`) | `docs/qa/proofs/2026-10-17-v8-check.md` |

Correção de 2026-10-17 nas provas do V8: as duas provas "script do host numa cópia do repositório"
rodavam a cópia numa pasta de `/var/folders`, que o Docker Desktop deste Mac não monta. Por isso as
duas metades falhavam nos dois casos: o resultado ("recusado") estava certo, mas não provava qual
metade recusou. As cópias agora ficam no `.git/` do clone, e a prova confere que só a metade com o
erro falha. Registro refeito no mesmo dia.

A prova de idade mínima do V0 escolhe a versão na hora (`tools/proofs/young-version.ts`): a versão fixa
de 2026-10-12 (`eslint` 10.12.0) passou dos 14 dias em 2026-10-17 e deixou de servir como erro injetado.

## 11. Defesa do oráculo e relatório de divergência

- Donos: `tools/`, `tests/replays/`, `tests/golden/`, `docs/qa/`, Docker, Compose, configuração das
  checagens e CI são do Engenheiro de Verificacao (`docs/KICKOFF.md:88`; ADR-0021, decisão 2).
- **Hook `pre-commit` do git (V2):** `tools/hooks/pre-commit`, ativado no clone com
  `git config core.hooksPath tools/hooks` (a Gerente de Engenharia ativa). Exporta o índice
  (`git checkout-index`) para uma pasta temporária dentro do `.git/` do clone e roda nela o comando
  único (`tools/check/check.sh`). Por isso checa exatamente o que vai para o commit, não a pasta de
  trabalho. Recusa o commit se o Docker não estiver de pé, se o comando único falhar ou se o commit
  tirar o próprio `check.sh`. Quando o commit mexe no harness ou na configuração das checagens, lista
  os arquivos para a revisão do dono. `git commit --no-verify` pula o hook; quem pega é o CI (V7), que
  roda o mesmo comando.
- **Pasta temporária:** fica dentro do `.git/` do clone porque o Docker Desktop deste Mac não monta
  pastas de `/var/folders`, onde o `mktemp` cria por padrão. Nesse caso o bind vira uma pasta vazia no
  container, e as duas metades falham pelo motivo errado (achado de 2026-10-17, seção 10).
- **Hooks do Claude Code (V2):** `tools/hooks/claude/guard.sh`, um hook `PreToolUse` em `sh`, que lê o
  JSON da chamada com o `plutil` do macOS (sem Node no Mac). Sai com 2 para bloquear, e a mensagem
  volta para o agente. Trechos prontos de `settings.json` em `tools/hooks/claude/`, para a Gerente de
  Engenharia aplicar na pasta de papel de cada agente:

  | Perfil | Para quem | Bloqueia |
  |--------|-----------|----------|
  | `implementer` (`settings.implementer.json`) | Engenheiro de Plataforma Web e Desenvolvedor de Engine | editar `tests/`, `tools/`, `docs/qa/`, `.github/`, a configuração das checagens (tsconfig, ESLint, dependency-cruiser, Playwright, Compose, `package.json`, `pnpm-*`, `.gitignore`), `.maestri/roles/` e qualquer `.claude/settings*.json`, pela ferramenta de edição ou por comando que escreve (`>`, `sed -i`, `rm`, `mv`, `cp`, `git checkout`...); ler o clone da disassembly (`.scratch/clones`, `skdisasm`) por qualquer ferramenta; `--no-verify` e mudança de `core.hooksPath`; e tudo o que o `rom-only` bloqueia |
  | `rom-only` (`settings.rom-only.json`) | todos os outros papéis, inclusive o Analista de Disassembly, que lê o clone | qualquer ferramenta que mencione a pasta da ROM (`sonic3-rom`), exceto `shasum`, `sha1sum`, `sha256sum`, `ls` e `stat` sem pipe nem redirecionamento: a ROM só entra em container, montada somente leitura (ADR-0020, regra 4) |

  Ler testes e harness continua permitido; rodar o comando único também. O guard é uma barreira de
  texto: um comando montado para escapar dela passa. A revisão da Gerente de Engenharia, o hook do git
  e o CI continuam valendo.
- Revisão de diff contra trapaça: skill `replay-parity-verification`, seção "Revisão de diff contra
  trapaça".
- Relatório de divergência em `docs/qa/reports/AAAA-MM-DD-<tema>.md`, com primeiro quadro divergente,
  variáveis do `RAM_MAP.md` com valor esperado e obtido, replay e commit, passo a passo para reproduzir
  e hipótese marcada como `[dedução]` (`docs/team/roles/verification-engineer.md:64` e `:77`).

## 12. Estado e pendências deste documento

- Hook de commit aplicado: `core.hooksPath=tools/hooks`, conferido pela Gerente de Engenharia na
  retomada de 2026-10-17. Hooks Claude foram aplicados aos papéis conforme o handoff anterior da
  Gerente; esta sessão Codex não executa hooks Claude. A restrição de edição por dono continua válida.
- V7: política e provas locais entregues; anexar a primeira execução real do GitHub Actions após o push.
- V5 (lista do emulador) e V6 (teste diferencial): concluídos e entregues em `docs/qa/EMULATOR_LIST.md`
  e `docs/qa/DIFFERENTIAL_TESTING_EVAL.md` em 2026-10-19.
- W2 (carregador da ROM e privacidade): implementado e aprovado com prova em
  `docs/qa/proofs/2026-10-17-w2-rom.md` e publicado no commit `2e4ab08`.

## 13. Casca local W1 na retomada Codex (2026-10-17)

O comando único também gera `dist/` na etapa `build-browser` (`tools/check/run.ts`). O Playwright
inicia `node web/server/main.ts` em `http://127.0.0.1:8080/`, exige um processo novo e testa a página,
o módulo compilado, CSS, tipos de conteúdo, GET/HEAD/405, caminhos privados recusados e os cabeçalhos
CSP, COOP e COEP (`tests/browser/platform.spec.ts`; `playwright.config.ts`). O container de navegador
continua sem rede. Nenhum teste W1 usa a ROM.

Para aceite manual no Chrome do Mac, depois de `sh tools/check/check.sh`:

```sh
docker compose --profile web up -d web
# abrir http://127.0.0.1:8080/ no Chrome
docker compose --profile web stop web
```

O serviço `web` usa a imagem local já derivada do digest aprovado, usuário `node`, sistema de
arquivos e repositório somente leitura, diretórios de sala limpa mascarados e rede bridge
padrão do Docker; publica somente `127.0.0.1:8080` (`compose.yaml`). O build não roda nesse serviço.
A configuração da rede e a ligação de porta são verificadas no Docker antes da entrega; o aceite
visual no Chrome do Mac continua sendo uma validação distinta do Chromium em container.

## 14. Correção metodológica da medição B4 (2026-11-17)

- **Contexto:** na medição anterior de `tests/browser/rom.spec.ts:54-60`, o intervalo `< 1000 ms`
  incluía a serialização e transferência de 4 MiB via IPC/CDP (`setInputFiles`) e o backoff de
  polling de `expect(status).toHaveText(...)`, causando falhas intermitentes sob alta carga do Docker
  Desktop no Mac (como já registrado em `docs/qa/proofs/2026-10-17-w2-rom.md:105-109`).
- **Mudança aprovada (Gerente de Engenharia #2, 2026-11-17):** sem alterar `web/rom/load.ts` nem
  afrouxar o limite de `< 1000 ms`, `tests/browser/rom.spec.ts` passou a registrar dentro da própria
  página (`performance.now()` no listener de `change` em fase de captura até a mutação de
  `[data-testid="rom-status"]` observada por `MutationObserver`) a latência real de rejeição
  (`< 1000 ms`), acrescida da verificação explícita de responsividade pós-seleção via
  `page.evaluate` (`< 1000 ms`, conforme o critério B4 de `docs/platform/TEST_PLAN.md:109`).
