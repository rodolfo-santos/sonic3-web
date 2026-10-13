# Brief do projeto: Sonic 3 no navegador

Dono: Rodolfo. Maestro (orquestrador no Maestri): terminal "Engenharia reversa".
Criado em 2026-10-12.

## Objetivo (definido pelo Rodolfo em 2026-10-12)

1. **Rodar o Sonic 3 (Mega Drive) no Google Chrome.**
2. **Ter um repositório extensível:** uma base sobre a qual o Rodolfo consiga depois
   construir novas fases, novos personagens e novas mecânicas, quando quiser.

Os dois objetivos têm o mesmo peso. Toda recomendação de caminho técnico precisa dizer
como atende a cada um.

Requisitos que decorrem do objetivo 2 (a detalhar pela Gerente de Projeto em
`docs/PRODUCT.md`): código-fonte legível e organizado por módulos; fases, personagens
e objetos descritos em dados ou em módulos isolados, não espalhados pelo núcleo;
documentação de como adicionar cada um; testes que protegem o comportamento original.

**O projeto NÃO é um emulador (decisão do Rodolfo, 2026-10-12).** Queremos recriar o
jogo como a comunidade tem feito: decompilações (inclusive com agentes de IA),
reimplementações e ports de engine que rodam nativamente no navegador, com código-fonte
próprio. Um emulador existente só pode aparecer como **ferramenta de referência para
testes** (comparar quadros, posições e estado com o jogo original), nunca como o
produto nem como a camada que roda o jogo no Chrome.

Conteúdo novo criado pelo Rodolfo pode ficar no repositório; o conteúdo original
continua vindo da ROM do usuário, em tempo de execução (regra 1).

**Fase atual (fase 0, discovery):** consolidar o máximo de informação possível
para decidir, com evidência, qual caminho técnico seguir. Ninguém escreve código do
jogo nesta fase.

## Caminhos candidatos (decidido em 2026-10-12: C)

| Id | Caminho | Ideia |
|----|---------|-------|
| ~~A~~ | ~~Emulação~~ | **Descartado pelo Rodolfo em 2026-10-12: não queremos um emulador.** Não avaliar como solução. |
| B | Port de engine existente | Levar para o navegador (WebAssembly ou JS) uma reimplementação já existente feita pela comunidade |
| C | Reimplementação própria | Engine nova (ex.: TypeScript ou Rust para WASM) guiada pela disassembly, com ajuda de agentes de IA |
| D | Decompilação | Converter o código 68000 para C legível (matching decomp, como os projetos da comunidade) e compilar para WASM |

Atenção no caminho D: recompilação estática que só traduz o 68000 e mantém o hardware
do Mega Drive emulado por baixo (VDP, som) fica perto demais de um emulador. Ela só é
aceitável se a camada de hardware também for reescrita como código próprio do jogo.
Cada recomendação de D precisa explicitar isso.

A escolha entre B, C e D é do Rodolfo, com base no benchmark e na pesquisa técnica.

## Decisões do Rodolfo (pacote da Rodada 1, 2026-10-12)

| # | Decisão | Escolha |
|---|---------|---------|
| 1 | Caminho | **C: reimplementação própria, do zero, sem fork** (ADR-0009, ADR-0015) |
| 1b | Linguagem | **TypeScript puro**; física em ponto fixo; WebAssembly só se a medição pedir (ADR-0016) |
| 2 | Fork do Sonic 3 A.I.R. | Fora (decorre da escolha de C) |
| 3 | Leitura da disassembly | **Pode clonar localmente**, com sala limpa (ver regra 1, exceção) (ADR-0010) |
| 4 | O que é emulação proibida | Só rodar o driver de som original (Z80) emulado; sintetizador e renderizador próprios são permitidos (ADR-0014) |
| 5 | Emulador para testes | Sim, só como ferramenta de teste, com versão, origem e hash aprovados pelo Rodolfo antes de instalar (ADR-0011) |
| 6 | Paralelismo e gasto | **Até 6 agentes rodando em paralelo**, sem contar o maestro. Os agentes usam a assinatura Claude Team, não API paga, então este teto substitui o "teto de gasto com API" (item 8 do pacote) |
| D-P1 | Jogo-alvo | Sonic 3 primeiro; combinação com Sonic & Knuckles como marco opcional |
| D-P2 | ROM | Rodolfo indicou a combinada Sonic 3 & Knuckles, mas **ainda não tem uma cópia**. Sem ROM, o que depende dela fica bloqueado; o time não baixa ROM |
| D-P3 | Ambiente de referência | Este Mac (macOS) com Chrome, jogando por **teclado** |
| D-P4 | Primeira entrega | Angel Island ato 1, som desejável (M2.1); zona completa com som no M2.2 |
| D-P5 | Publicação | Só local até a fase 4 |
| D-P6 | Criação de conteúdo | Arquivos de texto com guia; editor visual no futuro |
| 9 | Arte e música por IA | Decidir depois (até o M2.3) |

### Decisões do Rodolfo para a Rodada 2 (2026-10-12)

| # | Decisão | Escolha |
|---|---------|---------|
| R2-1 | Toolchain do Anexo A do KICKOFF | **Aprovada como está** (sem Vite; testes com o executor do Node; Playwright) |
| R2-2 | Contagem do teto de 6 | Como a Gerente de Engenharia propôs (ADR-0017): ela conta, o maestro não; subagente curto e terminal de outro projeto não contam |
| R2-3 | Gasto | Sem teto em dólar: os agentes usam a assinatura Claude Team; o controle é o teto de 6 |
| R2-4 | **Docker** | **Tudo roda em container**: instalação de pacotes, build, testes, linter e Playwright. No Mac ficam só Docker, git e o Chrome. Imagens oficiais (Node e Playwright da Microsoft) aprovadas em princípio, com versão e digest fixados e registrados em ADR; qualquer outra imagem precisa de aprovação |
| R2-5 | **Harness primeiro** | Nenhum código de engine ou de funcionalidade antes de o harness estar verde: ambiente Docker, um comando único de checagem (tipos, linter, dependências, propriedade intelectual, testes), bloqueios automáticos antes do commit e esqueleto de replay determinístico, cada checagem provada com um erro injetado de propósito |
| R2-6 | **GitHub** | Repositório privado [rodolfo-santos/sonic3-web](https://github.com/rodolfo-santos/sonic3-web). A Gerente de Engenharia faz push depois de cada commit; nunca force push; nunca tornar público (D-P5) |
| R2-7 | Onda 1a | Liberada |
| R2-8 | REA ([morluto/rea](https://github.com/morluto/rea)) | Lido pelo maestro e **não instalado**: não há menção a 68000 no repositório (busca de 2026-10-12); o setup altera a configuração global do Claude Code de todos os projetos; a análise nativa exige Hopper, Ghidra ou IDA. Aproveitamos o método do showcase DX-Ball: teste diferencial por função, executando a rotina original e comparando a saída com a nossa (3.205 casos numa função) |

## Regras inegociáveis

1. **Propriedade intelectual.** Nunca baixar, commitar, hospedar ou distribuir ROM,
   assets (sprites, músicas, mapas de fase) ou código proprietário da Sega. O produto
   final deve carregar, localmente no navegador, a ROM fornecida pelo próprio usuário.
   Projeto não comercial; o uso de IA deve ser declarado no README.
   Motivo: projetos de reconstrução feitos com IA já sofreram takedown em 2026
   ([Kotaku](https://kotaku.com/activision-and-bethesda-crackdown-on-genai-mw2-and-fallout-projects-2000739580),
   [TheGamer](https://www.thegamer.com/ai-vibecoded-decompilations-takedown-fallout-mw2-dmca/)),
   e a comunidade recomenda publicar só código, exigir a cópia do próprio usuário e
   não comercializar ([AI Signal](https://aisignal.day/en/ai-game-decompile-howto-2026/)).
   **Exceção (Rodolfo, 2026-10-12, ADR-0010):** a disassembly (ex.: skdisasm) e scripts
   derivados podem ser **clonados localmente para leitura**, só dentro de
   `/Users/rodolfo/sonic3-web/.scratch/` (ignorado pelo git), nunca commitados, nunca
   executados (a skdisasm traz arquivos `.exe`) e sempre com **sala limpa**: o que se
   aprende vira especificação em pt-BR antes de virar código nosso. Baixar ROM continua
   proibido para o time. Pesquisa sobre como o Rodolfo pode obter a ROM considera só vias legais
   (compra, cópia de salvaguarda do próprio cartucho); nunca indicar ou visitar fontes piratas.
2. **Evidência.** Todo fato registrado precisa de link (ou arquivo/linha) e data de
   acesso. Separe "a fonte diz" de "eu deduzi". Fonte com mais de 12 meses ou de
   terceiros deve ser sinalizada.
3. **Segurança.** Não instalar nada nem rodar binário baixado sem aprovação do Rodolfo.
   Arquivo baixado vai num diretório novo e vazio, tratado como não confiável.
   Exemplo real de risco: um port de jogo popular distribui binário num zip com senha
   divulgada no Telegram ([iw4L](https://github.com/vladtrc/iw4L)).
4. **Idioma.** Documentos em pt-BR. Código, nomes de arquivo, identificadores e
   mensagens em inglês.
5. **Nada de dado da Quero Educação** (código, nomes, URLs internas) neste projeto ou
   em buscas.

## Estrutura do repositório

```
docs/
  BRIEF.md            este arquivo (dono: maestro)
  KICKOFF.md          tarefas da rodada atual (dono: maestro / Gerente de Engenharia)
  PRODUCT.md          visão, requisitos e critérios de aceite do produto (dono: Gerente de Projeto)
  ROADMAP.md          fases, marcos e critérios (dono: Gerente de Projeto)
  BACKLOG.md          itens priorizados de trabalho (dono: Gerente de Projeto)
  STATUS.md           andamento, riscos e próximos passos (dono: Gerente de Projeto)
  DECISIONS.md        registro de decisões no formato ADR (dono: Gerente de Engenharia)
  CONSOLIDATED.md     sumário executivo para o Rodolfo (dono: Gerente de Engenharia)
  benchmark/          projetos parecidos e comparativos (dono: Pesquisador de Benchmark)
  research/           base de conhecimento técnico (dono: Pesquisador Tecnico Mega Drive)
  ai/                 playbook de IA: modelos, ferramentas, loops, custos (dono: Especialista em IA)
  team/ROSTER.md      quem está no time e o que faz (dono: Especialista em IA)
  team/roles/         especificação de cada papel, atual ou proposto (dono: Especialista em IA)
```

## Time e comunicação

Veja `docs/team/ROSTER.md`. Todo agente roda `maestri list` antes de perguntar algo a
alguém. Para falar com um colega: `maestri ask "<Nome>" "<mensagem>"`.
Para escalar ao Rodolfo: `maestri ask "Engenharia reversa" "<pergunta objetiva>"`.

Só a Gerente de Engenharia faz commit e push para o repositório privado (R2-6; nunca force push, nunca público), e só ela e o maestro contratam. Os demais apenas escrevem arquivos e
informam o que mudou.
