# Lista de emuladores de referência para aprovação (V5 / B-10, parte 2)

| Campo | Valor |
|-------|-------|
| Dono | Engenheiro de Verificacao (`docs/KICKOFF.md:88`, `:198-203`) |
| Tarefa | V5 / B-10, parte 2 (`docs/KICKOFF.md:198-203`, `:374-375`) |
| Data | 2026-10-19 |
| Status | Proposta técnica aguardando aprovação do Rodolfo |
| Decisões de base | ADR-0003 (aprovação prévia), ADR-0011 (emulador só como teste), ADR-0018 (instalação só com ROM), ADR-0020 (container preferido) |

Este documento apresenta a seleção e caracterização técnica dos emuladores de referência para
aprovação do Rodolfo. O emulador atua estritamente como **ferramenta de teste e oráculo externo**
na máquina de desenvolvimento e no CI; **nunca é o produto, nunca é distribuído e nunca roda no
navegador** (ADR-0011, ADR-0013 e REG-06).

Conforme a ADR-0003 e a ADR-0018 (regra 5), **nenhum emulador é instalado ou executado nesta fase**;
a instalação aguarda a disponibilidade da ROM do próprio usuário e a aprovação formal do Rodolfo.
Os hashes abaixo foram extraídos dos repositórios oficiais e calculados em diretório isolado
`.scratch/untrusted/` sem executar nenhum binário (`docs/KICKOFF.md:202-203`).

---

## 1. Emulador descartado: BizHawk (ADR-0011)

O BizHawk (com o core Genesis Plus GX) era o candidato inicial do playbook (`docs/ai/AI_PLAYBOOK.md:381`),
mas foi formalmente descartado pela ADR-0011:

- O README oficial do BizHawk afirma expressamente:
  *"EmuHawk depends on certain libraries for graphics, and these don't work on macOS"* e
  *"this probably won't work on Apple silicon without a lot more effort"*
  ([BizHawk README](https://github.com/TASEmulators/BizHawk), acesso 2026-10-12).
- Para Linux em container, o suporte oficial é restrito a processadores `x86_64` (*"EmuHawk is for
  x86_64 CPUs only"*).
- Como a máquina de referência é um Apple M4 rodando macOS 26.6.2 e o ambiente Docker local roda em
  arquitetura `linux/arm64`, o BizHawk não possui viabilidade técnica sem emulação lenta de arquitetura
  ou virtualização externa [dedução].

---

## 2. Candidatos avaliados

### 2.1 Candidato Principal: BlastEm 1.0.0

- **Versão exata:** `1.0.0` (changeset Mercurial `2b2a182f4522`, lançado em 11 de setembro de 2026).
- **Origem oficial:** [RetroDev BlastEm](https://www.retrodev.com/blastem/) e repositório oficial
  Mercurial [repos/blastem](https://www.retrodev.com/repos/blastem) (acesso 2026-10-19).
- **Arquivo de origem:** `https://www.retrodev.com/repos/blastem/archive/2b2a182f4522.tar.gz`.
- **Hash SHA-256 (código-fonte):**
  `1be96cecf7dc6ae09632b4dbfb89508d2045347cdcc5e831e16da7058d3c083a`
  (calculado em `.scratch/untrusted/` a partir do tarball do changeset oficial `2b2a182f4522`).
- **Licença:** GNU GPLv3+ (código C artesanal aberto, sem uso de IA declarado pelo autor).
- **Capacidades técnicas:**
  - **Execução headless (sem interface):** opção de linha de comando nativa `-b <quadros>` (batch mode),
    que executa exatamente N quadros sem inicializar subsistema de vídeo OpenGL/Nuklear nem áudio
    SDL2 (`blastem.c:1270`).
  - **Acesso e script de RAM:** depurador interno interativo e scriptável com suporte a watchpoints em
    endereços de memória de trabalho (`$FF0000-$FFFFFF`), leitura e escrita de registradores do 68000
    e comandos de passo (`step`, `advance`).
  - **Quadro de vídeo:** captura direta de framebuffers com flag `-s` e gravação de eventos de hardware
    com a opção `-e`.
  - **Log de áudio:** gravação de eventos de sintetizador (YM2612 e PSG) diretamente no formato de
    amostragem precisa VGM através da flag `-v` (`docs/ai/AI_PLAYBOOK.md:428`).
  - **Determinismo:** projeto concebido com sincronização estrita de ciclos (cycle-accurate) entre
    processadores e coprocessadores. A versão 1.0.0 introduziu núcleos de 68000 e Z80 baseados em DSL
    que compilam para interpretadores puros em C, tornando o emulador CPU-independente e determinístico
    em arquiteturas ARM64.
- **Ambiente de execução:**
  - **Container Docker (preferido por R2-4 e ADR-0020):** compilação direta a partir do código-fonte em
    imagem Linux `linux/arm64`. Imagem base oficial recomendada: `debian:trixie-slim` (ou a própria
    imagem `node:24.20.0-trixie-slim@sha256:50c3b2f6...` já aprovada na ADR-0020, instalando `build-essential`,
    `libglew-dev` e `libsdl2-dev` na camada de build de ferramentas).
  - **No Mac (Apple M4, macOS 26.6.2):** compilação via Homebrew (`brew install blastem`) ou código-fonte;
    o binário oficial pré-compilado para macOS no site é legado para x86_64 e não notarizado.

---

### 2.2 Segundo Oráculo: Genesis Plus GX (via libretro core)

- **Versão exata:** commit git `49c584764893b0505ac7f768a754f97330fa4392` (de 2026-10-06).
- **Origem oficial:** [ekeeke/Genesis-Plus-GX](https://github.com/ekeeke/Genesis-Plus-GX) e
  [libretro/Genesis-Plus-GX](https://github.com/libretro/Genesis-Plus-GX) (acesso 2026-10-19).
- **Arquivo de origem:** tarball do commit oficial do GitHub.
- **Hash SHA-256 (código-fonte):**
  `cb6e0d92619853a82d2aadd779da791548e2043f5fc48778b77cccee6250849d`
  (calculado em `.scratch/untrusted/`).
- **Licença:** Licença permissiva personalizada com **cláusula não comercial** (*"Redistributions may
  not be sold, nor may they be used in a commercial product or activity"*), acompanhada de Nuked-OPN2
  (LGPL-2.1+) e Tremor (BSD-3-Clause).
  *Importante:* pela cláusula não comercial, é terminantemente proibido reaproveitar partes do Genesis
  Plus GX no código do jogo ou no build do produto web (REG-06, ADR-0014). Como ferramenta externa de teste
  e verificação na máquina do desenvolvedor, seu uso é plenamente permitido [dedução].
- **Capacidades técnicas:**
  - **Precisão e maturidade:** considerado o padrão ouro em precisão lógica e temporização de barramento
    do Mega Drive, servindo de oráculo de referência nos projetos de recompilação mais rigorosos.
  - **Acesso à RAM:** a API do libretro expõe diretamente a RAM de trabalho de 64 KB através de
    `retro_get_memory_data(RETRO_MEMORY_SYSTEM_RAM)` e o espaço de registradores.
  - **Execução headless e script de quadro:** através de um pequeno runner C/C++ (~150 linhas) que
    implementa os callbacks mínimos do libretro (`retro_init`, `retro_load_game`, `retro_run`), é
    possível rodar o core sem janela, sem driver gráfico e sem áudio, extraindo o estado da RAM e o
    framebuffer a cada quadro executado.
  - **Determinismo:** altíssimo determinismo em modo síncrono quadro a quadro alimentado por replay de
    entradas fixas.
- **Ambiente de execução:**
  - **Container Docker (preferido):** compilação direta do alvo `make -f Makefile.libretro` gerando
    `genesis_plus_gx_libretro.so` em segundos dentro da imagem Debian/Node Linux `arm64`.
  - **No Mac:** compilação nativa como dylib para macOS Apple Silicon.

---

### 2.3 Outros candidatos analisados (e por que são secundários)

| Candidato | Versão / Commit | Hash SHA-256 (código) | Licença | Avaliação técnica |
|-----------|-----------------|-----------------------|---------|-------------------|
| **clownmdemu** | commit `88ef45a6585556e2247dd26b6c937d6b9fb4a12d` (2026-10-02) | `8ec821d99e98ec21920b0a8734bd0304b703206f0eed7f03dfc18e27152cf116` | AGPLv3+ | Usado como oráculo pelo Sonic3AndKnucklesRecomp (`docs/ai/AI_PLAYBOOK.md:384`), mas possui nível de abstração mais alto e omite certos comportamentos de temporização fina do VDP. |
| **ares** | `v148` (2026-05-30) | `06b053d0f407d33272222efd55446d46bfd61859eea46b6ae16c0cc4fa1e51e5` | ISC | Foco extremo em precisão de múltiplos consoles, mas possui interface gráfica pesada e automação headless documentada apenas como trace logging. |

---

## 3. Matriz comparativa de capacidades

| Requisito do projeto | BlastEm 1.0.0 (Principal) | Genesis Plus GX (Segundo Oráculo) | clownmdemu | ares v148 |
|----------------------|---------------------------|-----------------------------------|------------|-----------|
| **Modo Headless / CLI** | Nativo (`-b <N>`) | Via runner libretro mínimo em C | Via harness próprio em C | Complexo / Não oficial |
| **Leitura de RAM lockstep** | Nativa via depurador/watchpoint | Direta via buffer `SYSTEM_RAM` | Direta via struct interna | Trace log |
| **Hash de quadro de vídeo** | Nativo (`-s`) | Framebuffer do callback de vídeo | Framebuffer interno | Framebuffer de saída |
| **Log de eventos de áudio** | Nativo VGM (`-v`) | Exige interceptação de driver | Não exposto | Não exposto |
| **Determinismo comprovado** | Sim (núcleos C por DSL na v1.0) | Sim (referência de TAS) | Sim | Sim |
| **Roda em Container (arm64)**| Sim (Linux arm64 nativo) | Sim (Linux arm64 nativo) | Sim | Sim |
| **Licença como ferramenta** | GNU GPLv3+ | Não comercial (ferramenta) | GNU AGPLv3+ | ISC |

---

## 4. Recomendação e proposta de aprovação para o Rodolfo

O Engenheiro de Verificacao recomenda a aprovação da seguinte configuração de oráculo duplo:

1. **Oráculo Principal: BlastEm 1.0.0**
   - Utilizado para verificação automatizada contínua de replays de jogabilidade, comparando o hash
     de RAM do `docs/specs/RAM_MAP.md` e a geração de traces de áudio VGM em modo headless (`-b`).
2. **Segundo Oráculo: Genesis Plus GX (commit `49c5847`)**
   - Utilizado em co-simulação para desempate de divergências sutis de barramento e validação de
     quadros de vídeo.
3. **Ambiente de execução:**
   - **Exclusivamente em container Docker** (`docker compose run --rm oracle-blastem ...`), atendendo
     à R2-4 e à ADR-0020. A ROM do usuário entrará apenas montada como volume somente leitura a partir
     de diretório local externo ao repositório (ADR-0020, regra 4).
   - Nenhuma dependência é instalada no host macOS e nenhum código de emulador entra no produto web.
