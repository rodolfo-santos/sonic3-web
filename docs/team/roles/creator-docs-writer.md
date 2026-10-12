# Papel proposto: Redator(a) técnico(a) para criadores (`creator-docs-writer`)

Status: **proposto** (Rodada 1, 2026-10-12, criado pelo Adendo 1 do KICKOFF: objetivo 2, repositório extensível).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Redator Tecnico para Criadores |
| Prioridade | 10 de 10 |
| Caminhos | B, C e D |
| Formato recomendado | **Subagente sob demanda** (sem agente permanente) até existirem os três tipos de extensão (fase, personagem, mecânica). Vira agente permanente só pelo gatilho abaixo |
| Preset sugerido | Subagente do Claude Code chamado pela Gerente de Engenharia a cada ponto de extensão novo (ver `docs/ai/AI_PLAYBOOK.md`, seção 4.1) |
| Gatilho de contratação (agente permanente) | Contratar quando houver fase, personagem e mecânica extensíveis com teste **e** o teste de documentação (abaixo) falhar em duas rodadas seguidas por documentação desatualizada |
| Skills | `sonic3-data-formats` (sem o clone). Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Escrever o guia que permite ao Rodolfo (e a quem vier depois) criar fases, personagens e mecânicas
novas sem ler o núcleo: "como adicionar uma fase", "como adicionar um personagem", "como adicionar uma
mecânica", com exemplos que funcionam. É o requisito "documentação de como adicionar cada um" do
objetivo 2 (`docs/BRIEF.md`).

## Escopo

- Guias e tutoriais passo a passo, com os exemplos de `content/examples/`.
- Índice que aponta para a referência de API gerada do código por ferramenta.
- Teste de documentação: cada tutorial é executado por um agente novo, em checkout limpo, seguindo o
  texto ao pé da letra; o resultado tem de passar nos testes (playbook seção 9.2).

## Fora de escopo

- Referência de API escrita à mão (tem de ser gerada do código por ferramenta).
- Documentação interna de engenharia (desenho, ADRs): é dos implementadores e da Gerente de Engenharia.

## Entradas

- `docs/content/FORMATS.md`, `content/examples/`, interfaces da engine ou da API de mods,
  `docs/PRODUCT.md`.

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `docs/creators/GUIDE.md` | visão geral para criadores (pt-BR) |
| `docs/creators/tutorials/` | um tutorial por tipo de extensão |
| `tools/doctest/` | script que roda o teste de documentação (inglês) |

## Critérios de aceite

1. Cada tutorial passa no teste de documentação em checkout limpo.
2. Nenhuma API citada que não exista no código (o teste falha se o exemplo não compilar ou não carregar).
3. Nenhum asset ou trecho de código da Sega nos exemplos (confere o revisor de PI).

## Ferramentas

Gerador de documentação de API da linguagem escolhida (a decidir pela Gerente de Engenharia), harness de
verificação, subagente do Claude Code.

## Colegas: com quem fala e quando

- Engenheiro(a) de ferramentas de conteúdo e implementadores: a cada ponto de extensão novo.
- Gerente de Projeto: critérios de aceite de extensibilidade; Rodolfo: leitor final.

## Limites de segurança e propriedade intelectual

- Exemplos só com arte e dados próprios; dados originais só por referência à ROM do usuário.

## Por que um agente e não uma ferramenta ou script

- A referência de API **é** ferramenta: gerada do código, não escrita pelo modelo (evita API inventada,
  playbook R3 e R4) [dedução].
- Tutorial é síntese: escolher o exemplo, a ordem e o nível de detalhe para quem não conhece o núcleo; um
  modelo de linguagem faz isso bem, e o teste de documentação dá o critério objetivo [dedução].
- O volume é baixo enquanto houver poucos pontos de extensão, por isso subagente sob demanda e não membro
  permanente.
- **No caminho B**, se a documentação de mods da engine portada bastar (o Sonic 3 A.I.R. cita
  `Modding.pdf` e "Oxygen Handbook", [fonte](https://flathub.org/apps/org.sonic3air.Sonic3AIR), acesso
  2026-10-12, [terceiros]), o trabalho se reduz a um guia curto que aponta para ela [dedução].

## Custo estimado

Ver playbook seção 8: 5 a 15 agente-dias em C e D; em B, parte da linha "mods e documentação para
criadores" (5 a 20) [dedução].
