# Rodada 2: fase 1 (prova de conceito do caminho C), começando sem ROM

Coordenação: Gerente de Engenharia. Preparado em 2026-10-12. Começa quando o maestro aprovar
este plano. O KICKOFF da Rodada 1 (discovery) está no histórico do git (commit `e223d1b`).

Leia antes de tudo: `docs/BRIEF.md` (decisões do Rodolfo nas linhas 50-67 e exceção da regra 1
nas linhas 93-99), `docs/DECISIONS.md` (ADR-0009 a ADR-0018), `docs/ROADMAP.md` (fase 1, coluna
"Sem ROM") e `docs/BACKLOG.md` (v0.3). Todo fato com link ou arquivo e linha, e data de acesso
(ADR-0002). Documentos em pt-BR; código, nomes de arquivo e mensagens em inglês.

## 1. Ponto de partida

- **Caminho C**, TypeScript puro, código próprio do zero, sem fork (ADR-0009, ADR-0015, ADR-0016).
- **Sem ROM.** O Rodolfo ainda não tem a cópia da ROM combinada Sonic 3 & Knuckles, e o time não
  baixa ROM (`docs/BRIEF.md:62`). Tudo o que depende dela anda com dados sintéticos feitos pelo
  time, e o aceite final espera a cópia (ADR-0018). Ninguém procura ROM em site nenhum.
- **Teto de 6 agentes** rodando em paralelo, sem contar o maestro (ADR-0017). Hoje há 6.
- **Nada se instala sem aprovação** (ADR-0003). A toolchain do Anexo A vai ao Rodolfo junto com
  este plano; o emulador de referência vai depois, numa lista própria, e só se instala com ROM.
- **Sala limpa** (ADR-0010): só o Analista de Disassembly lê a disassembly (clone parcial em
  `.scratch/clones/`); quem implementa trabalha a partir de `docs/specs/`.

## 2. Critério de saída da rodada

1. **M1.1 cumprido:** toolchain aprovada e instalada; checagem de propriedade intelectual antes de
   cada commit funcionando com arquivos sintéticos; bloqueios automáticos (hooks) de teste e de
   sala limpa propostos, testados e aplicados; lista do emulador aprovada pelo Rodolfo (a
   instalação espera a ROM).
2. **M1.7 cumprido:** ADR-0019 (arquitetura do repositório) aceita; esqueleto com núcleo,
   plataforma web, leitura do conteúdo original e conteúdo novo; teste de dependências e linter
   ativos, cada um falhando num erro injetado de propósito.
3. **Parte sintética de M1.2, M1.3 e M1.6** cumprida, nos termos da coluna "O que anda sem ROM" do
   `docs/ROADMAP.md`. M1.4 (teclado e cadeia de áudio) e M1.5 (medição provisória) entram se
   houver tempo.
4. **Especificações:** clone parcial conferido; inventário de rotinas; especificações da
   identificação da ROM combinada, dos formatos de compressão, dos formatos de fase da Angel
   Island, do mapa de RAM inicial e das 5 primeiras rotinas de física do jogador.
5. **Pesquisa da ROM** (B-34 e B-35) entregue ao Rodolfo, para ele conseguir a cópia (B-00).
6. **Desenvolvedor de Engine contratado** se o gatilho ajustado (ADR-0018, regra 4) for atingido
   dentro da rodada.

## 3. Time e ondas (teto de 6)

| Momento | Sai (dispensa) | Entra (contratação) | Time depois | Total |
|---------|----------------|---------------------|-------------|:-----:|
| Hoje | | | Gerente de Engenharia, Gerente de Projeto, Analista de Repositorios Open Source, Especialista em IA, Pesquisador de Benchmark, Pesquisador Tecnico Mega Drive | 6 |
| Onda 1a, logo após o OK do maestro | Analista de Repositorios Open Source; Pesquisador de Benchmark | Analista de Disassembly; Engenheiro de Verificacao | Gerente de Engenharia, Gerente de Projeto, Especialista em IA, Pesquisador Tecnico Mega Drive, Analista de Disassembly, Engenheiro de Verificacao | 6 |
| Onda 1b, quando a Especialista em IA entregar I1 e I2 | Especialista em IA | Engenheiro de Plataforma Web | Gerente de Engenharia, Gerente de Projeto, Pesquisador Tecnico Mega Drive, Analista de Disassembly, Engenheiro de Verificacao, Engenheiro de Plataforma Web | 6 |
| Onda 2, quando o Pesquisador Tecnico entregar T1 a T3 | Pesquisador Tecnico Mega Drive | (vaga reservada ao Desenvolvedor de Engine) | os 5 restantes | 5 |
| Onda 3, no gatilho da ADR-0018, regra 4 | | Desenvolvedor de Engine | Gerente de Engenharia, Gerente de Projeto, Analista de Disassembly, Engenheiro de Verificacao, Engenheiro de Plataforma Web, Desenvolvedor de Engine | 6 |

Por que nesta ordem:

- **Analista de Disassembly primeiro:** as especificações são o item mais longo da fase e
  destravam o Desenvolvedor de Engine (ADR-0018, regra 4). O clone parcial não precisa de
  instalação: usa o git já instalado e está autorizado pela exceção da regra 1.
- **Engenheiro de Verificacao junto:** a checagem de propriedade intelectual e os bloqueios
  automáticos são critério do M1.1, que vem antes de qualquer código no repositório, e podem ser
  feitos com o Node já instalado, sem pacote novo.
- **Engenheiro de Plataforma Web na onda 1b:** o trabalho dele começa com a instalação da
  toolchain, que depende da aprovação do Anexo A. Entrar um pouco depois evita agente ocioso.
- **Pesquisador de Benchmark e Analista de Repositorios Open Source saem já:** as entregas da
  Rodada 1 foram aprovadas e o fork foi descartado (ADR-0015). A correção pendente do benchmark
  (duas menções desatualizadas ao alvo "oracle" do S3K Recomp, `docs/CONSOLIDATED.md`, seção 10)
  vira item sob demanda, sem bloquear nada.
- **Quem sai volta sob demanda**, quando houver pergunta e vaga.
- **Sintetizador FM (B-40) fica sem dono** nesta rodada. Para ele entrar, alguém sai (ex.: o
  Engenheiro de Plataforma Web quando a casca estabilizar) ou o Rodolfo sobe o teto.

Conexões (`maestri connect`), além da ligação automática com a Gerente de Engenharia:

| Agente | Conectado a | Para quê |
|--------|-------------|----------|
| Analista de Disassembly | Pesquisador Tecnico Mega Drive, Engenheiro de Verificacao, Engenheiro de Plataforma Web (e depois o Desenvolvedor de Engine) | Dúvidas de hardware; mapa de RAM; dúvidas de comportamento respondidas em termos de especificação, nunca com código |
| Engenheiro de Verificacao | Engenheiro de Plataforma Web, Analista de Disassembly (e depois o Desenvolvedor de Engine) | Como o harness chama o código; relatórios de divergência |
| Engenheiro de Plataforma Web | Gerente de Projeto, Engenheiro de Verificacao, Analista de Disassembly | Requisitos de produto; testes; especificações |

## 4. Donos de pasta e commits

Vários agentes escrevem na mesma árvore, então cada pasta tem um dono. Quem precisa mudar a pasta
de outro pede ao dono por `maestri ask`. Nomes de pasta de código são provisórios até a ADR-0019.

| Pasta | Dono |
|-------|------|
| `docs/DECISIONS.md`, `docs/CONSOLIDATED.md`, `docs/KICKOFF.md` | Gerente de Engenharia |
| `docs/PRODUCT.md`, `docs/ROADMAP.md`, `docs/BACKLOG.md`, `docs/STATUS.md` | Gerente de Projeto |
| `docs/specs/` | Analista de Disassembly |
| `docs/qa/`, `tools/`, `tests/replays/`, `tests/golden/`, Docker e Compose, comando único de checagem, hooks, `.github/workflows/`, `package.json`, `pnpm-lock.yaml` e configuração de TypeScript, ESLint e dependency-cruiser (ADR-0021) | Engenheiro de Verificacao |
| `web/`, `docs/platform/` | Engenheiro de Plataforma Web (dependência ou configuração de checagem: pede ao Engenheiro de Verificacao, ADR-0021) |
| Núcleo do jogo (física, objetos, câmera) | Desenvolvedor de Engine, a partir da onda 3; até lá, só a estrutura vazia criada no esqueleto |
| `docs/research/` | Pesquisador Tecnico Mega Drive |
| `docs/team/`, `docs/ai/`, `.claude/skills/` | Especialista em IA (especificações, estrutura do ROSTER, playbook e skills do projeto; fora do time, a Gerente de Engenharia mantém e a chama sob demanda); Gerente de Engenharia (linhas de contratação e dispensa); maestro (skills de terceiros, registradas em `.claude/skills/THIRD_PARTY.md`) |

Só a Gerente de Engenharia faz commit, com push depois de cada commit (ADR-0022). Fluxo: o dono avisa que a entrega está
pronta; a Gerente de Engenharia revisa, roda a checagem de propriedade intelectual (quando ela
existir, M1.1) e commita a entrega aprovada, com mensagem em inglês.

## 5. Tarefas por papel

### Gerente de Engenharia

- **G1 (B-10, parte 1):** levar o Anexo A ao Rodolfo, via maestro, junto com este plano.
- **G2 (B-15):** escrever a ADR-0019, arquitetura do repositório, antes do esqueleto: pastas,
  regra de dependências (o núcleo não importa conteúdo), tipo único de ponto fixo de 32 bits
  (ADR-0016), proibição de alocar objetos no laço do quadro, onde ficam os testes protegidos e os
  gabaritos, código TypeScript que o Node roda sem compilar nos testes e `tsc` gerando JavaScript
  para o navegador, sem empacotador (Anexo A). Ouvir o Engenheiro de Plataforma Web antes de
  aceitar.
- **G3:** executar as ondas da seção 3: dispensas, papéis no Maestri, contratações, conexões,
  `docs/team/ROSTER.md` e aviso ao maestro a cada movimento.
- **G4:** revisar cada entrega contra o critério de aceite, auditar evidência por amostragem e
  commitar o que for aprovado.
- **G5 (B-10, parte 2):** levar ao Rodolfo a lista do emulador preparada pelo Engenheiro de
  Verificacao (V5).
- **G6:** fechar a rodada com o `docs/CONSOLIDATED.md` da Rodada 2 e avisar o maestro.

### Gerente de Projeto

- **P1:** manter ROADMAP, BACKLOG e STATUS a cada onda, com o aceite provisório (sem ROM) e o
  final (com ROM) de cada marco.
- **P2:** depois da aprovação da toolchain, pôr datas no ROADMAP em dois cenários: ROM chega em
  até 2 semanas, e ROM chega depois disso.
- **P3:** acompanhar com o Rodolfo a ação B-00 (cópia da ROM) a partir da pesquisa T1.

### Pesquisador Tecnico Mega Drive (até a onda 2)

Entrega: `docs/research/rom-acquisition.md` e as perguntas abertas atualizadas em
`docs/research/sonic3-internals.md`.

- **T1 (B-34):** formas legais de conseguir no Brasil, hoje, uma cópia da ROM combinada Sonic 3 &
  Knuckles. Para cada forma: o que se compra ou se usa (loja, coletânea, cartucho próprio), se
  ainda está à venda, em que forma o arquivo chega (imagem única de 4 MB, dois arquivos de
  cartucho ou arquivo dentro de um pacote), como o próprio usuário obtém o arquivo e se há hash
  público. Incluir a base legal brasileira de cópia de salvaguarda, marcada como "não é parecer
  jurídico". **Só fontes oficiais** (lojas, páginas das empresas, legislação, documentação de
  projetos); nunca abrir nem citar site de download de ROM.
- **T2 (B-35):** como as zonas do Sonic 3 se comportam dentro do jogo combinado em comparação ao
  Sonic 3 sozinho (Angel Island primeiro) e o que isso muda na referência de paridade (JOG-09,
  JOG-10).
- **T3:** identificação da imagem combinada por metadado público (tamanho, checksum do cabeçalho,
  hash) para o pré-cadastro no carregador (B-16).

Critério de aceite: fonte primária ou oficial em cada afirmação, com data de acesso;
recomendação de qual forma de cópia o carregador suporta primeiro; perguntas em aberto.

### Especialista em IA (até a onda 1b)

- **I1:** atualizar `docs/team/roles/verification-engineer.md`, `web-platform-engineer.md`,
  `disassembly-analyst.md` e `engine-developer.md` com as ADR-0009 a ADR-0018: TypeScript (sem
  Emscripten nem Rust), clone parcial e quem lê, fase sem ROM, gatilho ajustado do Desenvolvedor
  de Engine, emulador que rode no Mac de referência, pastas de cada papel (seção 4).
- **I2:** no `docs/team/ROSTER.md`, trocar a tabela de pico pelo teto de 6 e pelas ondas desta
  rodada, e marcar o Engenheiro de Recompilacao como "não se aplica (caminho C)".

Critério de aceite: mudanças só em `docs/team/`; nenhuma contradição com as ADRs.

### Analista de Disassembly (novo, onda 1a)

Entrega em `docs/specs/`. Só este papel lê o clone (ADR-0010).

- **D1:** clone parcial pela regra 1 da ADR-0010 e conferência de aceite; registrar em
  `docs/specs/SOURCES.md` o comando, o commit e a saída das verificações (sem conteúdo do clone).
- **D2:** `docs/specs/INDEX.md` com o inventário de sub-rotinas (com e sem nome, contando alvos de
  chamada, pergunta 4 da seção de rotulagem de `docs/research/sonic3-internals.md`) e o status de
  cada uma. O número substitui a premissa de custo do caminho C no `docs/CONSOLIDATED.md`.
- **D3:** especificações, nesta ordem: (a) identificação e mapa da ROM combinada (cabeçalho,
  checksum, onde ficam os dados do Sonic 3 na imagem única e no par de cartuchos), para o B-16;
  (b) formatos de compressão usados pela Angel Island, com vetores de teste escritos à mão, para o
  B-17; (c) formatos de fase da Angel Island (layout, chunks, blocos, colisão, paletas), para o
  M1.3; (d) `RAM_MAP.md` inicial (jogador, câmera, contador de quadros, gerador aleatório, estado
  do jogo), para o M1.6; (e) as 5 primeiras rotinas de física do jogador, para o gatilho do
  Desenvolvedor de Engine e o piloto.

Critério de aceite: os critérios 1, 2 e 4 de `docs/team/roles/disassembly-analyst.md` (entradas,
saídas, efeitos na RAM, constantes com `arquivo:linha@73de97c`, casos de borda; nenhum código
colado; hardware citado de `docs/research/` ou fonte primária). O replay de cada rotina fica para
quando houver ROM; até lá, a especificação descreve a situação de jogo que exercita a rotina.
Vetores sintéticos nunca são copiados de dados do jogo.

### Engenheiro de Verificacao (novo, onda 1a)

Entrega em `docs/qa/`, `tools/` e `tests/`. Não lê o clone nem a disassembly.

- **V1 (B-11):** checagem de propriedade intelectual antes de cada commit, em `tools/ip-check/`,
  com o Node já instalado: bloqueia cabeçalho de ROM de Mega Drive, imagem ou áudio em pasta de
  testes, tabela numérica longa, texto com cara de assembly 68000 e binário grande; deixa passar
  código comum. Testada com arquivos sintéticos (critério do REG-01).
- **V2:** bloqueios automáticos (hooks do Claude Code) para (a) impedir que implementadores editem
  `tests/golden/`, `tests/replays/` e `tools/harness/` e (b) impedir que quem está no lado limpo
  leia `.scratch/clones/`. Entregar proposta e teste; a Gerente de Engenharia aplica nas pastas
  de papel de cada agente.
- **V3:** `docs/qa/VERIFICATION.md`: estratégia em dois tempos (sem ROM: unidade e determinismo da
  nossa engine; com ROM: comparação quadro a quadro contra o emulador), formato de replay (só
  botões por quadro) e política de gabaritos (só hashes).
- **V4 (B-20, parte sintética):** harness de determinismo: roda um replay por N quadros e devolve
  o hash de estado por quadro; testado com uma simulação de teste nossa; uma divergência injetada
  no quadro N aparece no quadro N.
- **V5 (B-10, parte 2):** lista do emulador para aprovação: candidato principal e segundo oráculo
  (`docs/ai/AI_PLAYBOOK.md`, seção 5.2), com versão, origem oficial, hash publicado pelo projeto,
  licença, capacidades (script de RAM e de quadro, execução sem interface, determinismo) e se roda
  neste Mac (Apple M4, macOS 26.6.2, conferido com `sysctl` e `sw_vers` em 2026-10-12). Se o
  projeto não publicar hash, o download vai para um diretório novo e vazio em `.scratch/untrusted/`
  só para calcular o hash, sem executar nada.

Critério de aceite: critérios 3, 4 e 5 de `docs/team/roles/verification-engineer.md`, mais V4. Os
critérios 1 e 2 contra o emulador ficam para quando houver ROM.

### Engenheiro de Plataforma Web (novo, onda 1b)

Entrega em `web/` e `docs/platform/`. Não lê o clone nem a disassembly; dúvida de comportamento
vai ao Analista de Disassembly.

- **W0:** depois da aprovação do Anexo A, instalar só o que está nele, com as regras do anexo;
  registrar em `docs/platform/ARCHITECTURE.md` o inventário de licenças das dependências
  diretas e indiretas.
- **W1 (B-21, M1.7):** esqueleto conforme a ADR-0019: pastas, TypeScript estrito, linter com a
  regra do ponto fixo, teste de dependências que falha com uma importação proibida injetada,
  servidor local nosso e página que abre no Chrome.
- **W2 (B-16):** carregador da ROM testado com arquivos sintéticos: aceita as duas formas de cópia,
  recusa arquivo vazio, aleatório ou com cabeçalho alterado, e um teste no Chrome instalado prova
  que nenhuma requisição leva bytes do arquivo nem vai a terceiros (JOG-01, JOG-02, REG-04). Lista
  de hashes pré-cadastrada a partir de T3 e da especificação D3 (a).
- **W3 (B-17):** renderizador mínimo (planos, sprites e paletas) em 320 x 224 com escala inteira,
  testado com dados sintéticos; descompressores escritos a partir da especificação D3 (b) e
  testados com os vetores dela.
- **W4 (B-18):** teclado e cadeia de áudio (AudioWorklet, sinal sintético, latência medida).
- **W5 (B-19):** medição provisória de 60 fps com cena sintética, em `docs/platform/PERFORMANCE.md`.

Critério de aceite: o da coluna "O que anda sem ROM" do `docs/ROADMAP.md` para M1.2 a M1.5 e
M1.7, e os critérios 1 e 4 de `docs/team/roles/web-platform-engineer.md` com arquivos sintéticos.

### Desenvolvedor de Engine (onda 3, se o gatilho for atingido)

- **E1 (B-38):** piloto de física do jogador com no máximo 10 a 20 unidades, a partir das
  especificações, com testes unitários dos casos de borda e o tipo de ponto fixo da ADR-0019.
- **E2:** ligar o piloto ao harness de determinismo (V4).

Não lê o clone nem a disassembly.

## 6. Regras para todos

1. Rode `maestri list` antes de perguntar algo a alguém.
2. Nada da Sega no repositório: nem ROM, nem trecho de disassembly, nem tabela de dados do jogo.
   Dados de teste são sintéticos e feitos pelo time.
3. Nada se instala nem se executa sem aprovação, além do que o Anexo A aprovar.
4. Nunca imprimir variáveis de ambiente nem segredos.
5. Ao terminar uma tarefa, responder com: arquivos criados ou alterados, resumo em até 5 linhas,
   pendências e perguntas em aberto.

## 7. Perguntas ao Rodolfo, junto com este plano

1. Aprovar a toolchain do Anexo A.
2. Confirmar a contagem do teto (ADR-0017): a Gerente de Engenharia conta; subagente curto dentro
   de um agente não conta; terminais de outros projetos no mesmo workspace do Maestri não contam.
3. Item 8 do pacote da Rodada 1 (teto de gasto mensal com API de modelos): ele não aparece nas
   decisões do BRIEF. A Gerente de Projeto deduziu que a assinatura Claude Team (`docs/BRIEF.md:60`)
   o substitui. Confirmar.
4. ROM (B-00): é a ação dele que destrava o aceite final da fase 1. A pesquisa T1 chega nesta
   rodada.

## Anexo A: toolchain TypeScript para aprovação (B-10, parte 1)

Já instalados neste Mac, sem pedido novo (conferido com `--version` em 2026-10-12): Node.js
24.14.1, npm 11.11.0, pnpm 10.33.0, git 2.39.5 e Google Chrome.

Pacotes a instalar no projeto, como dependências de desenvolvimento (metadados do registro npm
consultados com `npm view` em 2026-10-12, sem instalar nada):

| Pacote | Versão | Licença | Publicado em | Para quê |
|--------|--------|---------|--------------|----------|
| `typescript` | 6.0.3 | Apache-2.0 | 2026-04-16 | Checagem de tipos e geração do JavaScript que o navegador carrega |
| `@types/node` | 24.19.0 | MIT | 2026-09-25 | Tipos do Node para os testes e as ferramentas |
| `eslint` | 10.11.0 | MIT | 2026-09-18 | Linter (EXT-02), inclusive a regra do ponto fixo |
| `@eslint/js` | 10.0.1 | MIT | 2026-02-06 | Regras básicas do ESLint |
| `typescript-eslint` | 8.71.0 | MIT | 2026-09-28 | Regras do linter que usam os tipos |
| `dependency-cruiser` | 18.4.0 | MIT | 2026-09-20 | Teste de dependências: o núcleo não importa conteúdo (EXT-01) |
| `@playwright/test` | 1.63.0 | Apache-2.0 | 2026-09-04 | Testes no Chrome já instalado: nenhuma requisição leva a ROM nem vai a terceiros (JOG-01, REG-04) |

Por que estas escolhas:

- **TypeScript 6.0.3, não 7.0.2.** O `typescript-eslint` 8.71.0 declara compatibilidade com
  `typescript >=4.8.4 <6.1.0`, e o pacote `typescript` 7.0.2 tem dependências opcionais com um
  pacote por plataforma, como `@typescript/typescript-darwin-x64`
  (`npm view <pacote> peerDependencies optionalDependencies`, 2026-10-12) [dedução pelo nome:
  binários nativos].
- **Sem empacotador (Vite fica fora).** O `vite` 8.3.1 depende do `rolldown` e do `lightningcss`,
  que têm dependências opcionais por plataforma, como `@rolldown/binding-darwin-arm64` e
  `lightningcss-darwin-arm64` (`npm view`, 2026-10-12) [dedução pelo nome: binários nativos]. Para a fase 1 basta o `tsc` gerar módulos JavaScript e um servidor
  local nosso, de poucas linhas, com o `node:http` embutido. Se a recarga rápida for necessária
  depois (EXT-10, M3.2), o empacotador volta como pedido separado [dedução].
- **Sem pacote de testes de unidade.** O executor embutido do Node roda testes em TypeScript sem
  compilar: um teste de ponto fixo de 32 bits passou com `node --test` no Node 24.14.1 desta
  máquina (arquivo de teste nosso, no scratchpad da Gerente de Engenharia, 2026-10-12). O Vitest
  5.0.2 ficaria fora de qualquer jeito, porque depende do Vite.
- **Playwright sem baixar navegador.** Os testes usam o Chrome já instalado (canal `chrome`); o
  `@playwright/test` 1.63.0 depende só de `playwright` e `playwright-core`, sem dependência
  opcional nativa (`npm view`, 2026-10-12).

Regras da instalação:

1. **pnpm**, que desde a versão 10.0.0 não executa scripts de instalação de dependências por padrão:
   "Lifecycle scripts of dependencies are not executed during installation by default!"
   ([release v10.0.0](https://github.com/pnpm/pnpm/releases/tag/v10.0.0), acesso 2026-10-12).
   Nenhum pacote entra na lista de exceções (`onlyBuiltDependencies`) sem aprovação.
2. **Idade mínima de 14 dias** para qualquer versão instalada, com a opção `minimumReleaseAge`
   do pnpm (em minutos; existe desde a 10.16.0,
   [release v10.16.0](https://github.com/pnpm/pnpm/releases/tag/v10.16.0), acesso 2026-10-12).
   Todas as versões da tabela foram publicadas até 2026-09-28.
3. **Versões exatas** no `package.json` e `pnpm-lock.yaml` versionado, com o hash de integridade
   de cada dependência direta e indireta.
4. **Nenhum binário nativo** sem pedido próprio ao Rodolfo. Se a instalação puxar algum, a
   instalação para e o caso volta para a Gerente de Engenharia.
5. Licenças das dependências indiretas inventariadas depois da instalação (W0) e conferidas na
   REG-02.

## Adendo 1 (2026-10-12): decisões do Rodolfo para a Rodada 2

Fonte: `docs/BRIEF.md:69-80` (R2-1 a R2-8). Onde este adendo conflita com as seções acima, vale
o adendo. As seções acima não foram renumeradas, porque as skills do projeto citam as linhas delas.

### A1. O que mudou

| Id | Decisão do Rodolfo | Efeito nesta rodada | Registro |
|----|--------------------|---------------------|----------|
| R2-1 | Anexo A aprovado | Os pacotes entram, mas dentro do container (A2) | ADR-0020 |
| R2-2 | Contagem do teto como proposta | Sem mudança no plano de ondas | ADR-0017 |
| R2-3 | Sem teto em dólar | O controle de custo é o teto de 6 agentes | ADR-0017 |
| R2-4 | Tudo em container | Ambiente Docker com imagens fixadas por digest; no Mac só Docker, git e Chrome | ADR-0020 |
| R2-5 | Harness primeiro | Portão "harness verde" antes de qualquer código de engine ou de funcionalidade (A3) | ADR-0021 |
| R2-6 | GitHub privado | Push depois de cada commit; nunca force push; nunca público | ADR-0022 |
| R2-7 | Onda 1a liberada | Seção 3, onda 1a | `docs/team/ROSTER.md` |
| R2-8 | REA não instalado | Teste diferencial por rotina vira avaliação (V6) | ADR-0023 |

### A2. Anexo A ajustado (R2-1 e R2-4)

- Os 7 pacotes da tabela do Anexo A estão aprovados como estão e se instalam dentro do container
  do Node da ADR-0020, nunca no Mac. Node, npm e pnpm do Mac não são usados no projeto.
- O Playwright roda no container da imagem oficial do Playwright 1.63.0, com o navegador que vem
  nela. O Chrome do Mac fica para o aceite manual e para a medição de quadros por segundo (W5).
- As regras 1 a 5 da instalação continuam valendo.

### A3. Ordem nova: harness primeiro (R2-5)

Até a Gerente de Engenharia abrir o portão na ADR-0021:

- **Pode:** especificações (`docs/specs/`), ADRs, pesquisa, `docs/qa/`, `docs/platform/` e o código,
  a configuração e os testes do próprio harness.
- **Não pode:** código de engine ou de funcionalidade (casca web, núcleo, leitores de formato,
  renderizador, áudio).

Sequência: G2 (ADR-0019) → V0, V8, V1, V2, V4 e V7 → a Gerente de Engenharia confere as provas e
abre o portão → W1 a W5 e, quando houver vaga e gatilho, E1.

### A4. Tarefas novas ou mudadas

**Engenheiro de Verificacao** (dono do harness e da configuração das checagens, ADR-0021, decisão 2),
nesta ordem:

- **V0 (novo):** ambiente Docker e Compose com as duas imagens fixadas por digest da ADR-0020; pnpm
  10.33.0 dentro do container; só os pacotes do Anexo A; dependências instaladas fora da pasta do
  Mac (volume do container); sobe com um comando, documentado em `docs/qa/VERIFICATION.md`.
- **V8 (novo):** comando único de checagem: tipos (`tsc`), ESLint, dependency-cruiser,
  `tools/ip-check/` e `node --test`, terminando com erro se qualquer etapa falhar. Inclui a
  estrutura vazia de pastas e as regras de dependência da ADR-0019 (o núcleo não importa conteúdo)
  e a regra do ponto fixo no linter. Cada etapa provada com um erro injetado de propósito, com a
  saída registrada em `docs/qa/`.
- **V1** (checagem de propriedade intelectual) entra como etapa do V8.
- **V2:** hook `pre-commit` do git, versionado no repositório, que roda o comando único; e hooks do
  Claude Code do item V2 original. A Gerente de Engenharia ativa o hook do git no clone dela.
- **V4:** esqueleto de replay determinístico (mesmo replay, mesmos hashes; divergência injetada no
  quadro N aparece no quadro N).
- **V7 (novo):** CI no GitHub Actions com o mesmo comando único e as mesmas imagens, nos termos da
  ADR-0021, decisão 3.
- **V3** acompanha tudo; **V5** ganha duas condições: o BizHawk está fora (ADR-0011), e a lista diz
  se o emulador roda em container (preferido pela R2-4, com imagem a aprovar) ou só no Mac.
- **V6 (novo, ADR-0023):** avaliar o teste diferencial por rotina com um núcleo 68000 usado só em
  teste: candidatos (`docs/ai/AI_PLAYBOOK.md`, seção 5.1, nível 1), licença, como montar o estado
  de entrada a partir do `RAM_MAP.md`, como respeitar a sala limpa e o custo. Só avaliação, nada
  instalado.

**Engenheiro de Plataforma Web** (onda 1b): antes do portão, só `docs/platform/ARCHITECTURE.md`
(desenho da casca e das interfaces, sem código) e contribuição para a ADR-0019. A instalação (W0)
passa para o V0, e a estrutura e as regras do esqueleto (parte do W1) passam para o V8. Depois do
portão: W1 vira servidor local e página mínima no Chrome; W2 a W5 seguem como estão, com os testes
de navegador rodando no container do Playwright.

**Analista de Disassembly:** sem mudança (D1 a D3). Especificações não esperam o portão.

**Desenvolvedor de Engine:** o gatilho ganha a condição "harness verde" (ADR-0018, regra 4).

**Especialista em IA (antes da dispensa):** além de I1 e I2, **I3:** atualizar as skills do projeto
para a R2-4, a R2-5 e a R2-6 (tudo em container, portão do harness, push depois do commit, donos da
configuração das checagens) e reconferir as citações delas.

**Gerente de Projeto:** **P4:** refletir no ROADMAP e no BACKLOG o portão do harness (antes do código
de M1.2 a M1.5), o ambiente Docker, o CI e o push.

**Gerente de Engenharia:** G2 (ADR-0019) primeiro, porque o V8 depende dela; **G7:** push depois de
cada commit (ADR-0022); **G8:** abrir o portão na ADR-0021 depois de conferir as provas.

### A5. Skills por cargo

Lista completa por cargo na linha "Skills" de cada arquivo de `docs/team/roles/` e em
`docs/ai/SKILLS.md`, seção 5. Todos usam `sonic3-project-rules` e `verification-before-completion`.

| Cargo | Skills do cargo |
|-------|-----------------|
| Analista de Disassembly | `clean-room-spec`, `sonic3-data-formats` (inclui o clone), `megadrive-hardware-reference`, `fixed-point-physics-ts` |
| Engenheiro de Verificacao | `replay-parity-verification`, `fixed-point-physics-ts`, `sonic3-data-formats` (sem o clone), `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` |
| Engenheiro de Plataforma Web | `chrome-web-platform`, `sonic3-data-formats` (sem o clone), `megadrive-hardware-reference`, `fixed-point-physics-ts`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` |
| Desenvolvedor de Engine | `fixed-point-physics-ts`, `replay-parity-verification`, `clean-room-spec` (lado de quem implementa), `sonic3-data-formats` (sem o clone), `megadrive-hardware-reference`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review` |

### A6. Ajustes depois da entrega da Especialista em IA (2026-10-12)

- **Inventário de licenças (REG-02):** acompanha a instalação. O Engenheiro de Verificacao registra
  a licença de cada dependência direta e indireta em `docs/qa/LICENSES.md`, como parte do V0, e
  o mantém a cada mudança no lockfile. O antigo W0 do Engenheiro de Plataforma Web sai.
- **Exemplo da skill `fixed-point-physics-ts`:** foi testado no Node do Mac, antes da R2-4. O
  Engenheiro de Verificacao roda os testes de `references/patterns.md` no container do Node quando
  o V0 estiver pronto e registra a saída em `docs/qa/`. A regra de ESLint da skill entra no V8.
- **Skills nos agentes já abertos:** a descrição nova das skills só aparece depois de reiniciar.
  Quem foi aberto antes da I3 reinicia quando terminar a tarefa em curso, a pedido da Gerente de
  Engenharia.

### A7. Revisão do V0, V1 e A6 (Gerente de Engenharia, 2026-10-12)

Conferido no container pela Gerente de Engenharia: `pnpm run ip-check` (100 arquivos, 0 bloqueados),
`pnpm run test:tools` (33 de 33) e `pnpm run doctor` ("environment ready", 140 licenças aceitas,
1 binário na lista de exceções). Decisões sobre as pendências do Engenheiro de Verificacao:

1. **Exceção do WebAssembly** `playwright-core/lib/webp_codec.wasm`, fixado por sha256 em
   `tools/deps-check/allowed-binaries.json`: aceita. Não é código nativo, vem de pacote aprovado
   (Anexo A) e só roda nas ferramentas de teste, fora do produto. Qualquer outro binário continua
   exigindo pedido próprio ao Rodolfo (Anexo A, regra 4).
2. **Imagem e áudio barrados em qualquer pasta**, mais estrito que a REG-01: confirmado. Arte própria
   entra pela lista de exceções, com sha256.
3. **Pasta `.scratch/specs-work/`** gravável no serviço do Analista, fora do git: confirmada; é onde
   fica a lista completa de rotinas, que não é versionada.
4. **Regra para linhas só de hexadecimal sem prefixo** e **`.gitignore` com `node_modules/` e
   `dist/`**: entram no V8.
5. Liberado o **V8**, a partir da ADR-0019; depois V2, V4 e V7, nessa ordem.

### A8. Revisão do V8 (Gerente de Engenharia, 2026-10-17)

Conferido pela Gerente de Engenharia: `sh tools/check/check.sh` passa no repositório
("check: passed"), e dois erros injetados por ela num arquivo temporário (um `*` em `src/core/` e
um import de `web/` a partir de `src/core/`) derrubaram o comando pelos motivos certos (regra 4 do
linter; regras `product-not-to-web-tools-tests` e `core-only-core` do dependency-cruiser). As pastas
de produto só têm o esqueleto vazio. Decisões:

1. Confirmadas as escolhas do Engenheiro de Verificacao onde a ADR-0019 não diz nada (`docs/qa/VERIFICATION.md`, 5.2):
   `content/` pode importar `content/`; `src/core/fixed/` pode importar a própria pasta; `console`
   permitido nos testes ao lado do código.
2. `tools/team/` é do maestro (vigia de troca de CLI, `tools/team/agent-failover.py`); o resto de
   `tools/` continua com o Engenheiro de Verificacao.
3. A ROM do Rodolfo chegou (`/Users/rodolfo/sonic3-rom/`, fora do repositório, somente leitura,
   SHA-1 `cfbf98c36c776677290a872547ac47c53d2761d6`). Ela só entra em container montada somente
   leitura e só no serviço que precisar (ADR-0020, regra 4). A ordem continua V2, V4, V7 e depois V5.

### A9. Portão H aberto (Gerente de Engenharia, 2026-10-17)

- **Portão "harness verde" aberto** na ADR-0021: ambiente Docker (V0), comando único (V8), bloqueios
  antes do commit (V2, hook ativo no clone da Gerente de Engenharia) e replay determinístico (V4),
  cada um provado com erro injetado (`docs/qa/proofs/`). Conferências independentes da Gerente de
  Engenharia nos itens A7 e A8 e no V4 (gabarito adulterado no quadro 200, apontado no quadro 200).
  A partir de agora, W1 a W5 podem ter código, sempre passando pelo comando único.
- **M1.7 aceito:** pastas da ADR-0019, teste de dependências e linter ativos, cada regra provada.
- **Gatilho do Desenvolvedor de Engine** (ADR-0018, regra 4): (a) M1.7 aceito, (c) vaga e (d) portão
  atendidos; (b) 4 de 5 especificações aprovadas (identificação da ROM, mapa da imagem combinada,
  RAM_MAP e parâmetros de física). A contratação sai quando a especificação de compressão (D3 b) for aprovada.
- **Respostas ao Analista de Disassembly:** (1) registradores de controle no reset e campos não padronizados do
  cabeçalho ficam como pergunta aberta, sem bloquear; o Pesquisador volta sob demanda se precisar;
  (2) reset a quente não está no escopo da fase 1; (3) a conferência de checksum do jogo original
  não é reproduzida no produto, porque o carregador valida por SHA-1 (JOG-02), e o efeito dela na
  RAM fica documentado para a paridade; (4) modos de ROM: só o S3&K combinado (D-P2), como imagem
  única ou como a dupla de cartuchos; cartucho sozinho é recusado.
- **Respostas ao Engenheiro de Plataforma Web** (`docs/platform/TEST_PLAN.md`, seção 5): (1) L3: só a
  dupla, cartucho sozinho é recusado; (2) B4: limiar de 1 s aceito como provisório, a rever com o
  W5; (3) R11: a rampa de cores pode entrar no código, porque é medida do hardware e não dado do
  jogo, com a fonte citada (`docs/research/hardware.md`); (4) gabaritos do W3: só hashes de cena
  em `tests/golden/`, combinados com o Engenheiro de Verificacao, que é o dono.

### A10. Retomada da orquestração pelo Codex (2026-10-17)

O Rodolfo pediu ao Codex continuar o projeto do ponto de passagem do Claude. Esta sessão está fora
 dos terminais do Maestri; a retomada usa uma equipe temporária de Plataforma Web, Verificacao e
Gerente de Projeto, coordenada pelo orquestrador no papel de Gerente de Engenharia. Os arquivos de
passagem em `.maestri/handoff/` e as decisões registradas continuam orientando o trabalho.

- **V7 revisado:** o workflow do GitHub Actions e a política de CI entram nesta entrega. A revisão
  corrigiu a validação dos filtros de push e o vínculo de `persist-credentials: false` à etapa de
  checkout. A tag oficial de `actions/checkout` foi conferida por metadados do GitHub e corresponde
  ao SHA fixado. Provas locais e limitações em `docs/qa/proofs/2026-10-17-v7-ci.md`.
- **W1 implementado:** servidor local, página mínima e módulo JavaScript compilado, com os testes
  do Node e do Chromium integrados ao comando único. O acesso pelo Mac foi conferido por HTTP;
  o aceite visual manual no Chrome continua separado. Instruções em `README.md` e
  `docs/platform/W1.md`; prova em `docs/qa/proofs/2026-10-17-w1-web.md`.
- **Rede do servidor local:** neste Docker, a rede `internal: true` impediu a publicação da porta.
  O serviço `web` usa a bridge padrão, publicando somente `127.0.0.1:8080`; os containers de
  verificação e navegador continuam sem rede. A bridge do servidor permite saída de rede;
  o servidor atende somente arquivos publicados por GET/HEAD e a página mantém a CSP decidida.
- **Continuidade:** W2 (carregador local da ROM) é o próximo trabalho da Plataforma Web. D3 (b)
  e (c), compressão e formatos de fase, continuam necessários para W3; a aprovação da quinta
  especificação continua sendo o gatilho pendente da Engine. V5 ainda prepara a escolha do
  emulador de testes para aprovação do Rodolfo, conforme a ADR-0011.

### A11. Retomada no Antigravity (Gemini 4) no canvas do Maestri e Onda 3 (2026-10-17)

Com o workflow de CI corrigido e verde no GitHub Actions (commit `a28279a`, execução
`39039594711`), a coordenação voltou a operar conectada ao canvas do Maestri em Gemini 4 Argon
(Antigravity).

- **Fechamento e publicação de W2 e D3 (b) (`2e4ab08`, CI verde na execução `39047595712`):**
  1. `Analista de Disassembly #2` validou os 67 casos de vetores sintéticos de
     `docs/specs/compression/*.md` (`check_compression_vectors.pl` no container `specs`), passou
     `check-spec.sh` (0 erros) e `ip-check` (0 bloqueios) e atualizou `docs/specs/INDEX.md` e
     `docs/specs/SOURCES.md`. A `Gerente de Engenharia` **aprovou D3 (b)** (`README.md`,
     `kosinski.md`, `kosinski-moduled.md`, `nemesis.md`), completando **5 de 5 especificações
     aprovadas** do gatilho do `Desenvolvedor de Engine` (ADR-0018, regra 4: (a) M1.7 aceito,
     (b) 5/5 especificações aprovadas, (c) vaga no teto de 6 e (d) portão H aberto).
  2. `Engenheiro de Verificacao #2` e `Engenheiro de Plataforma Web #2` registraram o vermelho do
     teste de `pagehide` em `tests/browser/rom.spec.ts`, aplicaram a correção da mensagem de status
     em `web/main.ts:83-87`, rodaram `sh tools/check/check.sh` completo (65/65 Node + 12/12
     Chromium incluindo 60 s reais de privacidade) e registraram `docs/qa/proofs/2026-10-17-w2-rom.md`
     e `docs/platform/W2.md`. A `Gerente de Engenharia` concedeu o **aceite provisório de M1.2 (W2 / B-16)**.
  3. `Gerente de Projeto` reconciliou `docs/STATUS.md`, `docs/BACKLOG.md` e `docs/ROADMAP.md`; a
     `Gerente de Engenharia` publicou o commit `2e4ab08` em `origin/main` após o hook `pre-commit`
     e confirmou a execução remota verde no GitHub Actions (`39047595712`).
- **Onda 3 executada (6 de 6 agentes ativos no teto da ADR-0017, fora o maestro `Antigravity #2`):**
  o `Desenvolvedor de Engine` foi recrutado e ativado no canvas do Maestri em Gemini 4
  (`docs/team/ROSTER.md`, `docs/team/roles/engine-developer.md`), juntando-se a
  `Gerente de Engenharia`, `Gerente de Projeto`, `Analista de Disassembly #2`,
  `Engenheiro de Verificacao #2` e `Engenheiro de Plataforma Web #2` (terminais antigos sem `#2`
  permanecem inativos/ignorados por cota esgotada do Claude Code).
- **Conclusão e aceite técnico da Onda 3 (2026-10-24):**
  1. `Analista de Disassembly #2`: entregou as especificações de física do jogador D3 (e) (`docs/specs/player/`: `modes.md`, `sonic-move.md`, `jump.md`, `slope-resist.md`, `move-sprite.md`, `physics-parameters.md`) e de formatos de fase da Angel Island D3 (c) (`docs/specs/level/`: `layout.md`, `collision.md`, `load-block.md`, `objects.md`, `palettes-plc.md`, `README.md`). Todas as 12 especificações foram revisadas e formalmente aprovadas pela `Gerente de Engenharia` em `docs/specs/INDEX.md:289-301`.
  2. `Engenheiro de Verificacao #2`: entregou a lista de emuladores para teste V5 (`docs/qa/EMULATOR_LIST.md`, recomendando BlastEm 1.0.0 em container como oráculo principal e Genesis Plus GX como secundário, submetidos para aprovação do Rodolfo) e a avaliação técnica de teste diferencial por rotina V6 (`docs/qa/DIFFERENTIAL_TESTING_EVAL.md`, avaliando Musashi, Moira e clown68000).
  3. `Desenvolvedor de Engine`: entregou o piloto de física E1 e E2 em TypeScript puro com ponto fixo estrito (ADR-0019) em `src/core/fixed/`, `src/core/player/` e `src/core/state/`, integrado com o harness determinístico V4 com testes unitários e de replay.
  4. `Engenheiro de Plataforma Web #2`: entregou os descompressores de W3 (`src/original/kosinski.ts`, `src/original/kosinski-moduled.ts`, `src/original/nemesis.ts`, `src/original/compression.ts`) e o leitor de entrada (`src/core/frame/input.ts`), com vetores de teste cobrindo casos nominais e corrompidos.
  5. `Gerente de Engenharia`: auditou conformidade de IP, sala limpa e critérios de aceite, conferiu 12/12 passos do harness (127 testes unitários Node + 12 testes Playwright/Chromium), realizou o aceite técnico de Onda 3 e executou o commit (`2b96bbe`) e push para `origin/main` (CI run `40108989003` verde).
- **Entrega de W3 parte 2 (Renderizador 320x224), Colisão de Terreno (E3) e Experiência Zero-Fricção (2026-11-01):**
  1. `Engenheiro de Plataforma Web #2`: entregou o renderizador de software 320x224 sem alocações no laço (`src/render/renderer.ts`, `src/render/color.ts`, `src/render/synthetic-scene.ts`), o apresentador `CanvasPresenter` com escala inteira nítida (`web/video/canvas.ts`, `web/video/canvas.test.ts`, `web/video/canvas.spec.ts` com V1, V2 e V3 verdes), o endpoint `GET /api/rom` (`web/server/server.ts`) com montagem somente leitura de `/Users/rodolfo/sonic3-rom` em `/rom` no serviço `web` (`compose.yaml`) e a UX de zero-fricção com detecção automática, botão arcade e loop interativo a 60 fps (`web/main.ts`, `docs/platform/W3.md`).
  2. `Desenvolvedor de Engine`: entregou o subsistema de colisão de terreno E3 (`src/core/collision/find-floor.ts`, `src/core/collision/find-wall.ts`, `src/core/collision/types.ts`, `src/core/collision/collision.test.ts`), o contrato de cena (`src/core/frame/scene.ts`) e a documentação da engine (`docs/engine/DESIGN.md`, `docs/engine/STATUS.md`).
  3. `Gerente de Projeto` e `Gerente de Engenharia`: atualizaram `docs/BACKLOG.md` e `docs/STATUS.md`, validaram 152 testes Node e 15 testes Playwright/Chromium em `sh tools/check/check.sh` e realizaram o commit (`340b066`) e push para `origin/main` (CI run `41340413689` verde).
- **Extração e Integração da Angel Island Zone Ato 1 a partir da ROM de 4 MiB (2026-11-01):**
  1. `src/original/level.ts` e `src/original/level.test.ts`: implementação de `unpackTiles`, `loadAngelIslandAct1` (tiles KosM primários/secundários, blocos Kosinski 16x16, chunks 128x128, layout FG/BG, paletas `Pal_SonicTails` e `Pal_AIZIntro`, `Solid_AIZ1`, `HeightMaps`, `HeightMapsRot`, `AngleArray`, posição inicial e limites de câmera), `populatePlaneWindow` sem alocação de heap (ADR-0016) e `findFloor`.
  2. `web/main.ts`: integração do loop a 60 fps com o terreno real da Angel Island Ato 1 (`updateController`, `sonicMove`, `playerSlopeResist`, pulo com gravidade, controle aéreo, pouso e aderência ao relevo e rampas naturais, além de câmera com paralaxe nos Planos A e B).
  3. `docs/specs/level/*.md`: especificações de sala limpa atualizadas com os deslocamentos exatos da ROM combinada de 4 MiB verificados em `73de97c`.
- **Reformulação Visual e Física de Angel Island Act 1 e Marcos M1.5, M1.6, M1.7 (2026-11-06):**
  1. `Desenvolvedor de Engine`: implementou a física de pulo completa M1.5 (`src/core/player/jump.ts`: `Sonic_Jump`, `Sonic_JumpHeight`, `Sonic_ChgJumpDir`), despacho de modos de jogo M1.7 (`src/core/player/modes.ts`: `Sonic_MdNormal`, `Sonic_MdAir`, `stepPlayerFrame`) e colisão com terreno M1.6 (`src/core/collision/find-floor.ts`, `find-wall.ts`) com verificação em 2 blocos verticais/horizontais e suporte a rotação em 4 quadrantes (modos 0..3).
  2. `Engenheiro de Plataforma Web #2`: entregou a decodificação dos sprites reais do Sonic (`src/original/sonic-sprites.ts`: `ArtUnc_Sonic`, `Map_Sonic`, `PLC_Sonic`), paleta e blocos da selva principal (`src/original/level.ts`: `Pal_AIZ`, CRAM[47] = `$020E`), deformação correta do Plano B (módulo 512, backdrop 32) e relógio de quadro com acumulador de 59,922743 Hz (`FRAME_DURATION_MS = 1000 / 59.922743`) em `web/main.ts`.
  3. `Analista de Disassembly #2`: especificou arte, mapeamentos, DPLC e animação do Sonic em `docs/specs/player/sprites.md` (aprovada pela Gerente de Engenharia em `docs/specs/INDEX.md:302`) e atualizou especificações de fase em `docs/specs/level/`.
  4. `Gerente de Engenharia`: conferiu 187 testes Node e 15 testes Chromium verdes em `sh tools/check/check.sh`, 0 achados de IP em 276 arquivos e realizou o commit e push para `origin/main`.

