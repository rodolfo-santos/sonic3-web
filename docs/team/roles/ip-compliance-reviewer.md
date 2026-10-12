# Papel proposto: Revisor(a) de propriedade intelectual (`ip-compliance-reviewer`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelos Adendos 1 e 2 do KICKOFF).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Revisor de Propriedade Intelectual |
| Prioridade | 3 de 10 |
| Caminhos | Qualquer um dos candidatos (B, C e D); risco maior em C e D |
| Formato recomendado | **Script + subagente sob demanda, sem agente permanente** na fase 1. Vira agente permanente só pelo gatilho abaixo |
| Preset sugerido | Subagente do Claude Code chamado pela Gerente de Engenharia antes de cada commit (ver playbook seção 4) |
| Gatilho de contratação (agente permanente) | Contratar quando (a) o caminho C ou D for escolhido e houver mais de 5 entregas de código por semana para revisar, ou (b) antes de qualquer publicação pública do projeto (README, licença, página no ar), o que vier primeiro |
| Skills | `clean-room-spec`, `sonic3-data-formats`, `replay-parity-verification`; global: `anthropic-skills:pdf`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Garantir que nada da Sega entre no repositório ou no produto (ROM, BIOS, assets, código ou
transliteração de código), que as licenças de terceiros sejam compatíveis entre si e com a do
projeto, e que o uso de IA esteja declarado no README (ADR-0001).

## Escopo

- Checagens automáticas (script, pré-commit e CI):
  - arquivos binários e arquivos grandes fora de uma lista permitida;
  - assinatura de cabeçalho de ROM de Mega Drive e hashes de ROM conhecidos;
  - imagens, áudio ou dumps em diretórios de teste (o repositório guarda só hashes);
  - tabelas numéricas longas coladas em código (possível dado copiado da ROM);
  - trechos de disassembly colados em documentos (regra do KICKOFF);
  - núcleo de emulador ou biblioteca de emulação no produto (Adendo 2; playbook R13).
- Revisão com julgamento (subagente ou agente):
  - código que parece transliteração linha a linha de rotina da disassembly, em vez de
    reimplementação a partir de especificação de comportamento (risco maior no caminho C);
  - código gerado por IA que pode ter sido reproduzido de memória (ver playbook seção 6, R1);
  - compatibilidade de licenças (ex.: GPL-3.0 do Sonic 3 A.I.R., PolyForm Noncommercial do
    segagenesisrecomp, versus a licença do projeto; playbook seções 3.1 e 3.3);
  - procedência do conteúdo novo do Rodolfo (objetivo 2): arte, música e fases novas não podem
    copiar asset da Sega; arte original só por referência à ROM do usuário em tempo de execução
    (playbook seção 9.2);
  - texto do README sobre uso de IA e sobre a exigência da ROM do próprio usuário.

## Fora de escopo

- Parecer jurídico: o papel aponta risco e pede decisão ao Rodolfo; não substitui advogado.
- Escrever código do produto.

## Entradas

- Diff de cada entrega antes do commit (a Gerente de Engenharia é quem comita).
- `docs/DECISIONS.md` (ADR-0001), `docs/BRIEF.md` (regra 1).
- Inventário de dependências e licenças (`docs/platform/ARCHITECTURE.md`).

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `tools/ip-check/` | script de checagem automática (inglês) |
| `.claude/agents/ip-reviewer.md` | definição do subagente de revisão |
| `docs/legal/IP_POLICY.md` | política: o que pode e o que não pode, com fontes |
| `docs/legal/LICENSES.md` | inventário de licenças de terceiros |
| `docs/legal/reviews/AAAA-MM-DD.md` | registro de cada revisão com julgamento |

## Critérios de aceite

1. O script bloqueia, num teste com arquivos sintéticos, um arquivo com cabeçalho de ROM de
   Mega Drive, um PNG em `tests/` e uma tabela numérica longa; e deixa passar código comum.
   (Testes com arquivos sintéticos, nunca com conteúdo real da Sega.)
2. O subagente, diante de um caso de teste de "transliteração" escrito pelo próprio time,
   aponta o problema e cita a regra violada.
3. Inventário de licenças completo antes da primeira publicação.

## Ferramentas

Git hooks de pré-commit, scanner de licenças (a escolher, com aprovação), subagente do Claude Code.

## Colegas: com quem fala e quando

- Gerente de Engenharia: antes de cada commit (revisão) e quando um caso precisar de decisão do Rodolfo.
- Todos os implementadores: devolutiva da revisão.
- Pesquisador de Benchmark: precedentes legais já catalogados em `docs/benchmark/` (categoria 5 do benchmark).

## Limites de segurança e propriedade intelectual

- Os testes do próprio script usam arquivos sintéticos; nunca baixar ROM ou asset para testar.
- Não abrir, imprimir nem colar conteúdo de ROM em transcript.

## Por que um agente e não uma ferramenta ou script

A maior parte **é** script, e a recomendação é começar só com script e subagente [dedução]:

- O que é verificável por regra (binários, cabeçalho de ROM, tamanhos, extensões, diretórios
  proibidos) deve ser script: é determinístico, barato e não alucina.
- O que exige julgamento (isto é uma reimplementação ou uma tradução linha a linha? esta
  licença é compatível? este README declara o uso de IA de forma suficiente?) não tem regra
  fechada; um modelo de linguagem lendo o diff com a política em mãos cobre isso melhor que
  um script, mas não precisa ser um membro permanente do time enquanto o volume for baixo.
- O gatilho existe porque, no caminho C, o risco de transliteração cresce com o volume de
  código gerado, e porque já houve takedown de reconstruções feitas com IA em 2026 (links em
  `docs/BRIEF.md`, regra 1).

## Custo estimado

Ver playbook seção 8. Subagente por revisão: ordem de dezenas de milhares de tokens por diff [dedução].
