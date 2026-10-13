# Verificação: estratégia, ambiente e checagens

Dono: Engenheiro de Verificacao. Status: **rascunho do V3** (2026-10-12), mantido a cada entrega do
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
| `docker compose run --rm dev <comando>` | Roda qualquer comando no container, por exemplo `pnpm run test:tools` ou `pnpm run ip-check` |
| `docker compose run --rm browser` | Confere o container do Playwright: o Chromium da imagem abre uma página local |
| `docker compose run --rm specs perl docs/specs/tools/<script>.pl ...` | Scripts do Analista de Disassembly (seção 2.3) |

Antes de qualquer comando, o ponto de entrada do serviço `dev` (`tools/docker/entrypoint.sh`) roda
`pnpm install --frozen-lockfile`: se o `package.json` não bater com o `pnpm-lock.yaml`, o comando
nem começa.

### 2.2 Imagens e serviços

Imagens fixadas por tag e digest (ADR-0020), sempre na forma `imagem:tag@sha256:digest`:

| Uso | Imagem | Onde está fixada |
|-----|--------|------------------|
| `dev` e `specs` | `node:24.20.0-trixie-slim@sha256:50c3b2f6...5ae0` | `tools/docker/Dockerfile`, linha `FROM` |
| `browser` | `mcr.microsoft.com/playwright:v1.63.0-noble@sha256:eff16c30...4a27` | `compose.yaml`, serviço `browser` |

Conferido no container em 2026-10-12: Node v24.20.0 nas duas imagens, corepack 0.35.0 e npm 11.19.0
na do Node, Chromium 153.0.8010.12 na do Playwright, arquitetura aarch64 (prova V0, seção 9).

| Serviço | Rede | Montagens | Usuário | Para quê |
|---------|------|-----------|---------|----------|
| `dev` | sim (só para instalar pacotes) | repositório com escrita; `node_modules` e loja do pnpm em volumes; `.scratch/` e `.maestri/` cobertas por `tmpfs` vazio | `node` | Instalação, testes, checagens, futuro comando único |
| `browser` | **nenhuma** (`network_mode: none`) | repositório com escrita; `node_modules` do `dev` só leitura; `.scratch/` e `.maestri/` cobertas por `tmpfs` vazio | `pwuser` | Testes no navegador (REG-04) |
| `specs` | **nenhuma** | só `docs/specs/` (escrita), `.scratch/clones/` (**só leitura**) e `.scratch/specs-work/` (escrita, fora do git); sistema de arquivos da imagem só leitura | `node` | Scripts do Analista de Disassembly |

Em todos: `cap_drop: [ALL]`, `no-new-privileges` e processo `init`. O serviço de checagem do V8 nasce
com as mesmas montagens do `dev` e sem rede [plano].

### 2.3 Sala limpa e downloads dentro do container

- `.scratch/` (clone da disassembly e downloads não confiáveis) e `.maestri/` ficam invisíveis em
  `dev` e `browser`: cada uma recebe por cima uma montagem `tmpfs` vazia, que vive só na memória e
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

| Regra | Como está implementada | Prova (seção 9, V0) |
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
| `game-data-file` | extensões `.bin`, `.kos`, `.kosm`, `.nem`, `.eni`, `.unc`, `.sep`, `.smd`, `.gen`, `.32x`, `.rom`, `.srm`, `.state` | - | extensões dos dados da skdisasm (ADR-0010, `docs/DECISIONS.md:244-245`) e extensões usuais de imagem de ROM e de save [dedução] |
| `large-binary` | arquivo binário maior que o limite | 32 KiB | binário é tudo que tem byte NUL nos primeiros 8000 bytes, a mesma heurística do git ([xdiff-interface.c](https://github.com/git/git/blob/6de20f6092dcf9bdb1c8efe03db4b70c82b423dd/xdiff-interface.c#L196-L202), acesso 2026-10-12) |
| `numeric-table` | sequência de literais numéricos (decimal, `0x`, `$`, `%`, entre aspas ou não) separados só por pontuação, espaço, quebra de linha ou diretiva de dados (`dc.b`, `.byte`...) | 64 | tabela de dados do jogo é proibida no repositório (`docs/KICKOFF.md:243`) |
| `hex-dump` | linhas no formato de xxd ou `hexdump -C` | 8 linhas | dump é derivado da ROM (`docs/team/roles/verification-engineer.md:96-97`) |
| `encoded-blob` | sequência em base64 ou hexadecimal sem espaço, com ao menos duas classes de caractere | 256 caracteres | binário embutido em texto; o maior hash do lockfile (`sha512-` + 88) fica abaixo |
| `asm-68k` | extensão `.asm`, `.68k`, `.s68` ou `.x68`; ou linhas com cara de 68000 (mnemônico com operandos que citam registrador, imediato ou endereço; `rts` e afins; `dc.b`; rótulo automático como `loc_1A2B:`) | 4 linhas | nada de trecho de disassembly (ADR-0010, regra 4 de aplicação) |

### 3.3 Lista de exceções

`tools/ip-check/allowlist.json`, hoje vazia. Cada entrada tem caminho, sha256 do conteúdo, regras
cobertas, motivo, quem aprovou e data. Ela só vale enquanto o sha256 bater: se o arquivo mudar, o
achado volta e a entrada aparece como `WARN ... not used`. Só o Engenheiro de Verificacao edita, com
revisão da Gerente de Engenharia; o hook do V2 protege o arquivo. Caso típico: vetor de teste sintético
escrito à mão na especificação, com mais de 64 bytes.

### 3.4 O que a checagem não pega (limitações conhecidas)

- Tabela com palavra entre os números (comentário por linha, por exemplo) quebra a sequência.
- Dados redesenhados em formato próprio de texto, como tiles escritos em linhas só de hexadecimal sem
  prefixo e com menos de 256 caracteres. Proposta para o V8: regra para "muitas linhas só de
  hexadecimal" [pendência].
- Paráfrase de código em prosa: é tarefa da revisão de sala limpa (skill `clean-room-spec`) e da
  Gerente de Engenharia, não de expressão regular.
- Imagem de ROM intercalada (formato de copiadora) sem extensão conhecida: não tem o texto do
  cabeçalho contínuo, mas passa de 32 KiB e cai em `large-binary` [dedução: ROMs de 2 e 4 MB,
  `docs/DECISIONS.md:240-241`].

## 4. Checagens de dependências (V0)

- `node tools/deps-check/native-binaries.ts [pasta] [--allowlist arquivo]`: regra 4 do Anexo A (seção 2.4).
- `node tools/deps-check/licenses.ts --write | --check`: inventário de `docs/qa/LICENSES.md` (item A6 do
  `docs/KICKOFF.md`). `--check` falha se a tabela não bate com o que está instalado ou se aparece
  licença fora da lista aceita. As duas checagens rodam no `doctor` e entram no comando único (V8).

## 5. Estratégia em dois tempos

1. **Sem ROM (agora, ADR-0018):** testes unitários de quem implementa, ao lado do código
   (ADR-0019, regra 7); determinismo da nossa engine: mesmo replay, mesmos hashes de estado por quadro,
   e uma divergência injetada no quadro N aparece no quadro N (V4). Dados de teste sintéticos, feitos
   pelo time (ADR-0018, regra 2). O exemplo de ponto fixo e determinismo da skill
   `fixed-point-physics-ts` já roda no container (seção 9).
2. **Com ROM:** comparação quadro a quadro contra o emulador de referência, que é só ferramenta de teste
   (ADR-0011), nos níveis de `docs/ai/AI_PLAYBOOK.md:360-370`: RAM por quadro (lockstep, critério
   principal de cada rotina), hash de quadro de vídeo, eventos de áudio, replay longo e o Rodolfo
   jogando. A ROM entra no container só como arquivo montado em modo somente leitura, a partir de um
   caminho fora do repositório (ADR-0020, regra 4); o caminho vem de configuração local, nunca do
   repositório. Quadros, áudio e dumps ficam em cache fora do repositório
   (`docs/team/roles/verification-engineer.md:96-97`). Emulador: lista do V5, instalação só com ROM.

## 6. Formato de replay (proposta; fecha no V4)

- Só botões por quadro, sem nada da Sega (`docs/KICKOFF.md:193-194`). Arquivo de texto em
  `tests/replays/`.
- Cabeçalho com versão do formato, tipo de controle (3 ou 6 botões, `docs/research/hardware.md:366-369`),
  ponto de partida (ligar o console, ou cena sintética enquanto não houver ROM) e número de quadros.
- Corpo em linhas "quantidade de quadros, botões apertados", com letras `U D L R A B C S` (S = Start) e
  `X Y Z M` no controle de 6 botões, e `.` para nenhum. Número e palavra se alternam, então o arquivo
  não dispara `numeric-table` [dedução].
- Alinhamento por quadro de vídeo, não por leitura de entrada (`docs/ai/AI_PLAYBOOK.md`, seção 5.3).

## 7. Gabaritos (só hashes)

- O repositório guarda só hashes de quadros e de estados, nunca imagem, áudio ou dump
  (`docs/team/roles/verification-engineer.md:32-33`). Arquivos em `tests/golden/`.
- Hash de estado: SHA-256 do estado serializado em little-endian (ADR-0019, regra 4) [proposta; o
  algoritmo fecha no V4].
- Só o Engenheiro de Verificacao altera gabarito, com o motivo registrado no commit e neste documento
  (`docs/team/roles/verification-engineer.md:36-38`); tolerância só com aprovação da Gerente de
  Engenharia.

## 8. Mapa de RAM: formato combinado com o Analista de Disassembly

Proposta enviada ao Analista em 2026-10-12, a partir da seção 2 do modelo da skill `clean-room-spec`.
A fonte única é a tabela de `docs/specs/RAM_MAP.md`. O harness lê essa tabela direto, com um leitor e
validador em `tools/harness/` que entra no comando único, sem cópia em JSON.

- Um título `###` e uma tabela por grupo. Cabeçalho exato:
  `| nome | endereço | bits | sinal | formato | faixa | significado | lockstep | fonte |`.
- Endereço absoluto com 6 dígitos (`$FFxxxx`); a RAM de trabalho fica em $FF0000-$FFFFFF
  (`docs/research/hardware.md:179`), e o harness converte para deslocamento no bloco de 64 KB.
  Campo de objeto: `+$xx` dentro do slot, com base, tamanho e número de slots em linhas próprias.
- `formato`: `int`, `8.8`, `16.16` ou `flags` (subtabela de bits). `faixa`: valores válidos, ou `-`,
  para o teste diferencial (V6) gerar entradas. `lockstep`: `sim` ou `não: motivo`.
- Primeiras variáveis pedidas: contador de quadros, modo do jogo, semente do gerador aleatório;
  posição, velocidade, velocidade no chão, ângulo e status do jogador; câmera X e Y.

## 9. Provas registradas

Cada prova é um script versionado que roda no Mac (só chama o Docker) e não altera o repositório: os
erros são injetados em cópias dentro de containers descartáveis.

| Item | Script | Saída registrada |
|------|--------|------------------|
| V0, ambiente e regras de instalação | `sh tools/proofs/v0-environment.sh` | `docs/qa/proofs/2026-10-12-v0-environment.md` |
| V1, checagem de propriedade intelectual | `sh tools/proofs/v1-ip-check.sh` | `docs/qa/proofs/2026-10-12-v1-ip-check.md` |
| A6, exemplo da skill `fixed-point-physics-ts` | `sh tools/proofs/skill-fixed-point.sh` | `docs/qa/proofs/2026-10-12-skill-fixed-point.md` |

## 10. Defesa do oráculo e relatório de divergência

- Donos: `tools/`, `tests/replays/`, `tests/golden/`, `docs/qa/`, Docker, Compose, configuração das
  checagens e CI são do Engenheiro de Verificacao (`docs/KICKOFF.md:88`; ADR-0021, decisão 2).
- Bloqueios automáticos (V2, a fazer): hook `pre-commit` do git que roda o comando único; hooks do
  Claude Code que impedem quem implementa de editar essas pastas e de ler `.scratch/clones/`.
- Revisão de diff contra trapaça: skill `replay-parity-verification`, seção "Revisão de diff contra
  trapaça".
- Relatório de divergência em `docs/qa/reports/AAAA-MM-DD-<tema>.md`, com primeiro quadro divergente,
  variáveis do `RAM_MAP.md` com valor esperado e obtido, replay e commit, passo a passo para reproduzir
  e hipótese marcada como `[dedução]` (`docs/team/roles/verification-engineer.md:64` e `:77`).

## 11. Pendências deste documento

- V8 (comando único, estrutura de pastas e regras da ADR-0019), V2 (hooks), V4 (replay), V7 (CI), V5
  (lista do emulador) e V6 (teste diferencial): cada um atualiza a seção correspondente.
- `.gitignore`: falta `node_modules/` e `dist/` (ADR-0019, regra 8). Hoje o Compose cria em
  `node_modules/` só uma pasta vazia, que o git não versiona; a linha entra no V8.
