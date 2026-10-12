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

## Caminhos candidatos (B, C ou D; ainda não escolhido)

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

Só a Gerente de Engenharia faz commit (local, sem push), e só ela e o maestro contratam. Os demais apenas escrevem arquivos e
informam o que mudou.
