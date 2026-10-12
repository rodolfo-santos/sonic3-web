# Papel proposto: Engenheiro(a) de ferramentas de conteúdo (`content-tools-engineer`)

Status: **proposto** (Rodada 1, 2026-10-12, criado pelo Adendo 1 do KICKOFF: objetivo 2, repositório extensível).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Engenheiro de Ferramentas de Conteudo |
| Prioridade | 9 de 10 |
| Caminhos | C e D (essencial para o objetivo 2); B só se o sistema de mods da engine portada não cobrir fases, personagens e mecânicas novas |
| Formato | Agente permanente enquanto formatos, conversores e editor estiverem em construção; depois, sob demanda |
| Preset sugerido | Claude Code ou Codex CLI (software de aplicação comum; ver `docs/ai/AI_PLAYBOOK.md`, seção 4) |
| Gatilho de contratação | Contratar quando o caminho estiver decidido **e** `docs/PRODUCT.md` tiver os critérios de aceite de extensibilidade **e** existir o primeiro ponto de extensão funcionando (C: uma fase carregada de dados pela engine; D: a primeira API de mods ou hook no código decompilado). No caminho B: quando a avaliação do sistema de mods da engine mostrar uma lacuna registrada pela Gerente de Projeto |
| Gatilho de dispensa | Fase de exemplo criada só com a ferramenta, sem editar o núcleo, e sem pedido novo de formato por 4 semanas [dedução] |
| Skills | `sonic3-data-formats` (sem o clone), `chrome-web-platform`; de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Dar ao Rodolfo o caminho prático para criar conteúdo novo: formatos abertos e documentados para fases,
personagens e objetos; conversores que leem os dados originais da ROM do usuário em tempo de execução
(sem gravá-los no repositório); um editor de fases que roda no Chrome ou reaproveita um editor da
comunidade; e a validação dos pacotes de conteúdo antes de entrarem no jogo.

## Escopo

- Especificar os formatos de conteúdo novo (com a arquitetura decidida pela Gerente de Engenharia).
- Conversores e leitores dos dados originais (layout, chunks e blocos, colisão, objetos, paletas,
  arte), com base em `docs/research/extensibility.md` (Pesquisador Tecnico Mega Drive).
- Editor de fases: avaliar primeiro o reaproveitamento (abaixo); escrever editor próprio só se nenhum
  atender.
- Validador de pacote de conteúdo: formato, referências, manifesto de procedência (playbook seção 9.2).
- Fase de exemplo com arte provisória própria (sem nada da Sega), usada como teste de ponta a ponta.

## Fora de escopo

- Lógica de jogo (engine ou código decompilado), renderer, tocador.
- Criar o conteúdo novo de verdade: é do Rodolfo.
- Arte ou música geradas por IA no repositório sem decisão do Rodolfo (playbook seção 10, pergunta 5).

## Entradas

- `docs/PRODUCT.md` (Gerente de Projeto), `docs/research/extensibility.md`, decisões de arquitetura em
  `docs/DECISIONS.md`, interfaces da engine ou da API de mods.

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `tools/content/` | conversores, validador e editor (inglês) |
| `content/examples/` | fase de exemplo com arte provisória própria |
| `docs/content/FORMATS.md` | especificação dos formatos de conteúdo novo |

## Critérios de aceite

1. Teste de ida e volta em memória: ler dados originais da ROM do usuário, converter, reconverter e obter
   os mesmos bytes, sem salvar nada em disco (playbook seção 9.2).
2. A fase de exemplo entra no jogo só criando arquivos na pasta de conteúdo, sem editar o núcleo
   (critério a confirmar em `docs/PRODUCT.md`).
3. O validador recusa um pacote sem manifesto de procedência ou com arquivo de hash igual a asset
   conhecido da ROM (teste com arquivos sintéticos).
4. Com o conteúdo de exemplo desativado, a suíte original do Engenheiro de Verificação dá o mesmo
   resultado (playbook seção 9.2).

## Ferramentas

Linguagem e toolchain do projeto; referências de compressão da comunidade para teste bit a bit
(clownnemesis, 0BSD, [fonte](https://github.com/Clownacy/clownnemesis), acesso 2026-10-12; mdcomp, 0BSD e
LGPL-3.0, [fonte](https://github.com/flamewing/mdcomp), acesso 2026-10-12). Instalação só com aprovação
(ADR-0003).

## Colegas: com quem fala e quando

- Gerente de Projeto: critérios de extensibilidade; Gerente de Engenharia: arquitetura de conteúdo.
- Desenvolvedor(a) de engine ou engenheiro(a) de recompilação: pontos de extensão.
- Especialistas de VDP e de áudio: formato de arte e de música novas.
- Redator(a) técnico(a) para criadores: exemplos e tutoriais.
- Revisor de PI: manifesto de procedência; Engenheiro(a) de verificação: suíte com e sem conteúdo.

## Limites de segurança e propriedade intelectual

- Dados originais lidos da ROM do usuário só em memória ou em cache fora do repositório.
- Nenhum asset da Sega em `content/`; arte original só por referência à ROM em tempo de execução.

## Por que um agente e não uma ferramenta ou script

- **Avaliar a ferramenta primeiro.** O SonLVL é o editor de fases da comunidade Sonic, em C#/.NET; a API
  do GitHub não mostra licença ([fonte](https://api.github.com/repos/sonicretro/sonlvl), acesso 2026-10-12),
  e um guia de fórum o descreve como "source-available (not quite open-source)" [terceiros, trecho de
  busca]. Ele edita o formato do jogo original para ROM hacking, não o formato de uma engine nova; serve
  de referência de formato e de fluxo, não de solução, salvo se o formato do projeto for o mesmo e a
  licença permitir [dedução].
- **No caminho B**, o Sonic 3 A.I.R. já tem sistema de mods com `mod.json`, `Modding.pdf` e "Oxygen
  Handbook" ([fonte](https://flathub.org/apps/org.sonic3air.Sonic3AIR), acesso 2026-10-12, [terceiros]). Se
  ele cobrir fases, personagens e mecânicas, **não contratar**: a ferramenta resolve, e sobra só
  documentação (papel `creator-docs-writer`, sob demanda) [dedução].
- **Em C e D**, nenhuma ferramenta conhece os formatos da engine do projeto. Desenhar formatos,
  conversores e editor é desenvolvimento aberto, com critério objetivo (ida e volta, fase de exemplo,
  suíte original intacta) que fecha o laço do agente. As partes determinísticas (conversão, validação)
  viram scripts que o próprio agente entrega [dedução].

## Custo estimado

Ver playbook seção 8 (linha "ferramentas de conteúdo": 20 a 60 agente-dias em C e D) [dedução].
