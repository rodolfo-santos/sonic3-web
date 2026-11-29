# Desenho do Serviço Docker Opcional de Lockstep com Genesis Plus GX (`oracle-gx`)

| Campo | Valor |
|-------|-------|
| Dono | Engenheiro de Verificacao (`docs/KICKOFF.md:88`; ADR-0021, decisão 2) |
| Tarefa | Onda D / preparação operacional do V5 (`docs/qa/EMULATOR_LIST.md:77-107`, `:133-147`) |
| Data | 2026-11-29 |
| Status | Desenho pronto para ativação sob `profiles: [oracle]`; nenhum binário proprietário ou emulador instalado nesta onda |
| Decisões de base | ADR-0001 (ROM do usuário, zero conteúdo Sega), ADR-0003 (cadeia de suprimentos), ADR-0010 (sala limpa), ADR-0011 (emulador só para teste), ADR-0013 e ADR-0014 (não é o produto), ADR-0019 (estado little-endian), ADR-0020 (tudo em container fixado por digest), ADR-0021 (isolamento do portão e CI sem ROM) |

Este documento especifica a arquitetura pronta do serviço Docker **opcional** `oracle-gx` para
verificação de paridade quadro a quadro (lockstep de RAM e hash de framebuffer) contra o core
**Genesis Plus GX (libretro)** rodando a ROM local do próprio usuário. Nenhum binário nativo ou
código de terceiros é adicionado ao repositório nesta entrega, e o `compose.yaml` atual permanece
intocado até a ativação formal pela Gerente de Engenharia.

---

## 1. Fronteira Arquitetural e Conformidade de Licença

1. **Oráculo externo somente leitura (ADR-0011, ADR-0013, REG-06):** o Genesis Plus GX roda
   exclusivamente dentro de um container descartável de teste no Mac de desenvolvimento, nunca no
   navegador, nunca em `src/`, `content/`, `web/` ou `dist/`, e nunca como dependência em
   `package.json`.
2. **Isolamento da cláusula não comercial (`docs/qa/EMULATOR_LIST.md:86-91`):** o Genesis Plus GX
   possui licença personalizada com restrição não comercial (*"Redistributions may not be sold, nor
   may they be used in a commercial product or activity"*). Mantê-lo fora do código-fonte do
   repositório e compilá-lo apenas localmente em imagem Docker dedicada de verificação preserva a
   pureza de licença do nosso motor próprio em TypeScript (ADR-0015, `docs/DECISIONS.md:29`).
3. **Proteção de propriedade intelectual (ADR-0001, ADR-0020 regra 4):**
   - A ROM combinada de 4.194.304 bytes (`docs/STATUS.md:42-46`) entra no container **apenas** por
     bind mount somente leitura (`read_only: true`) a partir de pasta externa ao repositório.
   - O oráculo **nunca** grava dumps brutos de RAM, capturas PNG de quadros da ROM ou amostras de
     áudio dentro do repositório (`docs/qa/VERIFICATION.md:291-292`). A saída permitida no
     repositório limita-se a hashes SHA-256 (`tests/golden/*.hashes`) e relatórios textuais de
     divergência contendo apenas nomes de campos do `docs/specs/RAM_MAP.md` e valores inteiros
     pontuais (`docs/qa/VERIFICATION.md:386-388`).

---

## 2. Cadeia de Suprimentos e Build Multi-Stage (`tools/docker/oracle-gx/`)

Para cumprir a ADR-0003 e a ADR-0020 (`docs/DECISIONS.md:557-579`), o container do oráculo reutiliza
a mesma imagem base multiplataforma (`linux/arm64` no Mac Apple M4 e `linux/amd64`) já fixada por
tag e digest em `tools/docker/Dockerfile:4`, compilando o core a partir do commit SHA verificado
(ou de espelho fixo do tarball auditado em `docs/qa/EMULATOR_LIST.md:79-85`):

- **Imagem base fixada:**
  `node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b86e5301d69611af31f4789bdf232863b07d3b02fe55ae0`
  (`tools/docker/Dockerfile:4`).
- **Commit fixado do Genesis Plus GX:** `49c584764893b0505ac7f768a754f97330fa4392` (de 2026-10-06,
  `docs/qa/EMULATOR_LIST.md:79`).
- **SHA-256 do tarball auditado em `2026-10-19` (caso usado via espelho local fixo, sem depender do `/archive/<commit>.tar.gz` dinâmico do GitHub):**
  `cb6e0d92619853a82d2aadd779da791548e2043f5fc48778b77cccee6250849d`
  (`docs/qa/EMULATOR_LIST.md:84`).

### Estrutura prevista de arquivos (quando ativado)

```text
tools/docker/oracle-gx/
  Dockerfile          # Build multi-stage: verifica commit SHA do fonte, compila .so e runner C
  gx_runner.c         # Frontend headless mínimo (~160 linhas C11, sem código da Sega)
tools/harness/
  gx-oracle.ts        # Adaptador Node: lê JSONL do runner, aplica RAM_MAP e chama compareRuns
```

### Esqueleto do `tools/docker/oracle-gx/Dockerfile`

```dockerfile
# Estágio 1: compilação verificada por commit SHA (rede usada apenas no docker compose build).
FROM node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b86e5301d69611af31f4789bdf232863b07d3b02fe55ae0 AS builder

ARG GX_COMMIT=49c584764893b0505ac7f768a754f97330fa4392

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates gcc git libc6-dev make \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /build
# Evita archive/${GX_COMMIT}.tar.gz dinâmico do GitHub (cujo gzip/cabeçalho tar pode mudar no servidor):
# faz fetch raso e confere o SHA completo do commit antes de compilar. Alternativa offline: espelho local
# do tarball auditado (SHA-256 cb6e0d92619853a82d2aadd779da791548e2043f5fc48778b77cccee6250849d).
RUN git init \
 && git remote add origin https://github.com/ekeeke/Genesis-Plus-GX.git \
 && git fetch --depth 1 origin "${GX_COMMIT}" \
 && test "$(git rev-parse FETCH_HEAD)" = "${GX_COMMIT}" \
 && git checkout --detach FETCH_HEAD \
 && make -f Makefile.libretro platform=unix -j"$(nproc)"

COPY gx_runner.c /build/gx_runner.c
RUN gcc -O2 -Wall -Wextra -Werror -std=c11 /build/gx_runner.c -ldl -o /build/gx-runner

# Estágio 2: runtime enxuto sem compilador, sem rede em execução e com usuário não-root.
FROM node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b86e5301d69611af31f4789bdf232863b07d3b02fe55ae0

COPY --from=builder --chmod=0555 /build/genesis_plus_gx_libretro.so /opt/oracle-gx/genesis_plus_gx_libretro.so
COPY --from=builder --chmod=0555 /build/gx-runner /opt/oracle-gx/gx-runner

USER node
WORKDIR /workspace
ENTRYPOINT ["node", "tools/harness/gx-oracle.ts"]
```

> **Nota sobre `native-binaries.ts` (`docs/qa/VERIFICATION.md:80`):** os artefatos compilados
> (`/opt/oracle-gx/genesis_plus_gx_libretro.so` e `/opt/oracle-gx/gx-runner`) residem em
> `/opt/oracle-gx/` dentro da imagem `sonic3-web-oracle-gx:local`, **fora** de `/workspace` e de
> `/workspace/node_modules`. Assim, `tools/deps-check/native-binaries.ts` e `tools/ip-check/`
> continuam sem precisar de exceções em `allowed-binaries.json` ou `allowlist.json` [dedução].

---

## 3. Integração Opcional no `compose.yaml` sem Afetar `check.sh` nem o CI

O serviço deve entrar sob `profiles: [oracle]`, seguindo o mesmo padrão de isolamento já usado por
`specs` (`profiles: [specs]`, `compose.yaml:118`) e `web` (`profiles: [web]`, `compose.yaml:143`):

```yaml
  # Oráculo opcional de lockstep com ROM local (ADR-0011, ADR-0020 regra 4).
  # Nunca é invocado por check.sh, check-fast.sh nem pelo GitHub Actions (CI sem ROM).
  oracle-gx:
    <<: *hardening
    build:
      context: tools/docker/oracle-gx
    image: sonic3-web-oracle-gx:local
    pull_policy: build
    profiles: [oracle]
    network_mode: none
    read_only: true
    user: node
    working_dir: /workspace
    tmpfs:
      - /tmp
      - /workspace/.scratch
      - /workspace/.maestri
    environment:
      GX_CORE_PATH: /opt/oracle-gx/genesis_plus_gx_libretro.so
      GX_RUNNER_PATH: /opt/oracle-gx/gx-runner
    volumes:
      - type: bind
        source: .
        target: /workspace
        read_only: true
      - type: volume
        source: node_modules
        target: /workspace/node_modules
        read_only: true
      - type: bind
        source: ${SONIC3_ROM_DIR:-/Users/rodolfo/sonic3-rom}
        target: /rom
        read_only: true
```

### Garantias operacionais desse desenho

- **Zero impacto no CI e em máquinas sem ROM:** como `oracle-gx` pertence ao profile `oracle`,
  `docker compose run --rm dev`, `docker compose run --rm check` e `docker compose run --rm browser-check`
  ignoram completamente o serviço e seu `Dockerfile` [dedução a partir da semântica de `profiles` do
  Docker Compose, já aplicada em `compose.yaml:76,105,118,143`].
- **Imutabilidade em tempo de execução:** `network_mode: none`, `read_only: true` no sistema de
  arquivos raiz, `/workspace` montado `read_only: true` e `/rom` montado `read_only: true`.
- **Sala limpa preservada (ADR-0010):** `.scratch/` e `.maestri/` recebem `tmpfs` vazio por cima,
  impedindo leitura acidental do clone da disassembly.

---

## 4. Contrato do Runner Headless (`gx-runner`) e Alinhamento de Quadro

O executável `gx-runner` carrega `genesis_plus_gx_libretro.so` via `dlopen` e opera de modo 100%
determinístico, sem janela gráfica, sem driver de áudio e sem relógio de parede:

1. **Validação silenciosa da ROM:** lê `/rom/...` em memória, confere tamanho exato de `4194304`
   bytes (`4 MiB`) e calcula o SHA-1 para confirmar a imagem combinada esperada
   (`cfbf98c36c776677290a872547ac47c53d2761d6`, `docs/STATUS.md:45`), abortando com erro caso
   divirja — sem nunca imprimir bytes ou strings internas da ROM (`sonic3-project-rules` §4.6).
2. **Mapeamento de botões (`sonic3-web-replay/1`):** converte a máscara de 12 bits por quadro de
   `tools/harness/replay.ts:18` (`U D L R A B C S X Y Z M`, bits `0..11`) para os IDs de
   `RETRO_DEVICE_JOYPAD`, configurando controle de 3 botões (`pad: 3button`) ou 6 botões
   (`pad: 6button`) via `retro_set_controller_port_device`.
3. **Passo por quadro de vídeo (`docs/qa/VERIFICATION.md:286-287`):** cada índice `frame` do replay
   alimenta `inputs[frame]` nos callbacks `retro_input_state_t` durante uma chamada exata a
   `retro_run()`.
4. **Leitura da RAM de trabalho (`$FF0000-$FFFFFF`):** ao fim de cada `retro_run()`, obtém o buffer
   de `65536` bytes (`64 KiB`) retornado por `retro_get_memory_data(RETRO_MEMORY_SYSTEM_RAM)`
   (`docs/qa/EMULATOR_LIST.md:96-97`; `docs/specs/RAM_MAP.md:15`) e calcula também o SHA-256 do
   framebuffer bruto entregue ao callback `retro_video_refresh_t` (nível 3 de verificação,
   `docs/ai/AI_PLAYBOOK.md:360-370`).

---

## 5. Ponte `RAM_MAP.md` (Big-Endian 68000) ↔ `CoreState` (Little-Endian)

Este é o ponto técnico mais sensível do lockstep e deve ser obedecido sem atalhos:

- No Mega Drive (68000), a RAM de trabalho `$FF0000-$FFFFFF` armazena palavras de 16 bits e longos
  de 32 bits em **big-endian** (`docs/specs/RAM_MAP.md:15`).
- No nosso motor (`src/core/state/core-state.ts:1-3`, `src/core/state/schema.ts:1-8`), o buffer
  canônico de `256` bytes (`CoreState`) serializa os campos em **little-endian** (ADR-0019, regra 4).

O adaptador `tools/harness/gx-oracle.ts` executa a tradução guiada exclusivamente pela tabela
versionada em `docs/specs/RAM_MAP.md`:

```mermaid
flowchart LR
  Replay["Replay (.replay)"] --> Runner["gx-runner (C + libretro)"]
  Replay --> Engine["Simulação CoreState (TS)"]
  ROM["/rom (somente leitura)"] --> Runner
  Runner -->|"SYSTEM_RAM 64 KiB (big-endian)"| Mapper["Projeção RAM_MAP (lockstep=sim)"]
  RAMMap["docs/specs/RAM_MAP.md"] --> Mapper
  Mapper -->|"Snapshot canônico 256 B (little-endian)"| Diff["compareRuns / differentFields"]
  Engine -->|"CoreState.snapshot() (little-endian)"| Diff
  Diff --> Report["PASS ou FIRST DIVERGENCE at frame N"]
```

1. **Seleção estrita de campos:** `tools/harness/ram-map.ts` lê os grupos de `docs/specs/RAM_MAP.md`
   e filtra apenas entradas com `lockstep = sim` (ignorando contadores dependentes de ciclos de
   vídeo como `v_int_run_count` e `lag_frame_count`, `docs/specs/RAM_MAP.md:36-37`).
2. **Conversão de endianness por largura:** para cada campo em `STATE_FIELDS`
   (`src/core/state/schema.ts:127-230`) com correspondente `workRamOffset` em `0x0000..0xFFFF`:
   - `1 byte`: leitura direta (`getUint8` / `getInt8`);
   - `2 bytes`: leitura `DataView.getUint16(ramOffset, false)` (big-endian) e escrita
     `DataView.setUint16(stateOffset, val, true)` (little-endian);
   - `4 bytes`: leitura `DataView.getUint32(ramOffset, false)` (big-endian) e escrita
     `DataView.setUint32(stateOffset, val, true)` (little-endian).
3. **Sincronização do quadro 0 (boot até início jogável da fase):**
   - No hardware original, entre o reset do console e o primeiro quadro ativo de Angel Island Ato 1
     transcorrem quadros de inicialização de TMSS, Sega screen, tela título e descompressão da fase.
   - Para replays de fase (`start: aiz1:start` ou coordenadas específicas), o runner avança o
     emulador com uma sequência determinística de abertura até o predicado de ancoragem do quadro 0
     (por exemplo, `level_started_flag != 0` e `level_frame_counter == 1` em AIZ1) ou carrega um
     estado inicial preparado em `/tmp` dentro da mesma execução — **sem** commitar arquivos `.state`
     no repositório (bloqueados pela regra `game-data-file` do `ip-check`,
     `docs/qa/VERIFICATION.md:121`).
   - Variantes declaradas de produto (como o Super Sonic com 5 anéis e 300 quadros de pulo segurado
     e o personagem Ghost da ADR-0025, `docs/DECISIONS.md:787-815`) ficam desligadas no modo de
     lockstep com o emulador.

---

## 6. Protocolo de Ativação e Provas Obrigatórias (Antes de Declarar Operacional)

Quando a Gerente de Engenharia autorizar a materialização do `oracle-gx` em código:

1. **Aprovação da cadeia de build e reprodutibilidade do código-fonte:**
   - **Risco de `archive/<commit>.tar.gz` no GitHub:** URLs do tipo
     `https://github.com/<org>/<repo>/archive/<commit>.tar.gz` são geradas dinamicamente pelo
     `git archive` dos servidores do GitHub e **não garantem bytes idênticos ao longo do tempo**
     (mudanças de versão do Git ou de nível de compressão gzip invalidam `sha256sum` mesmo para o
     mesmo commit). Por isso, a ativação deve usar `git fetch --depth 1` validando o SHA completo
     do commit/árvore (`49c584764893b0505ac7f768a754f97330fa4392`, como no `Dockerfile` da seção 2)
     ou um tarball fixo espelhado fora do repositório com o SHA-256 auditado
     (`cb6e0d92619853a82d2aadd779da791548e2043f5fc48778b77cccee6250849d`).
   - Confirmar também com a Gerente de Engenharia se os pacotes Debian (`gcc`, `git`, `make`,
     `libc6-dev`, `ca-certificates`) do estágio `builder` exigem fixação adicional de snapshot
     Debian além do digest da imagem base `node:24.20.0-trixie-slim` (ADR-0003, ADR-0020).
2. **Prova de autodeterminismo do emulador (`replay-parity-verification`):** rodar o mesmo replay de
   300+ quadros duas vezes seguidas em containers `oracle-gx` novos e exigir 100% de igualdade nos
   hashes SHA-256 tanto da projeção `RAM_MAP` quanto do framebuffer.
3. **Prova com erro injetado (ADR-0021, decisão 1):** injetar `+1` subpixel em `player_x_pos` no
   quadro `N` do adaptador do motor e registrar em `docs/qa/proofs/` que `gx-oracle.ts` acusa
   `FIRST DIVERGENCE at frame N` citando `player_x_pos`.
4. **Prova de não interferência no portão oficial:** executar `sh tools/check/check.sh` sem
   variáveis de ROM e confirmar que todas as 12 etapas Node e os 18 testes Playwright permanecem
   100% verdes sem invocar `oracle-gx`.
