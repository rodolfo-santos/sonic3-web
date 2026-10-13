---
name: clean-room-spec
description: Processo de sala limpa do projeto Sonic 3 para transformar a leitura da disassembly (skdisasm no clone de .scratch/clones, commit 73de97c) em especificação de comportamento em pt-BR em docs/specs/, citando arquivo:linha@73de97c, sem transcrever código, comentários ou tabelas da Sega. Traz o modelo de especificação e de RAM_MAP, a checagem antes da entrega (com script), como revisar uma especificação e como quem implementa tira dúvida sem pedir código. Use sempre que for especificar uma rotina do jogo original (física, colisão, objeto, câmera, evento, descompressor, carregador), montar docs/specs/RAM_MAP.md ou INDEX.md, responder dúvida de comportamento do original, revisar ou aprovar uma especificação, ou decidir se um texto contamina o repositório com material da Sega.
---

# Especificação em sala limpa

Quem lê o original não escreve o código final; quem escreve o código não lê o original. O que liga
os dois é a especificação em prosa (ADR-0010, `docs/DECISIONS.md:226-229` e `:259-267`). Isso reduz
o risco de transliteração (R2) mas não o elimina, porque o modelo pode ter visto a disassembly no
treino (R1) (`docs/ai/AI_PLAYBOOK.md:472-473`). Por isso a disciplina abaixo vale para todo
trecho escrito.

## Quem faz o quê

Especificações não esperam o portão "harness verde": podem ser escritas e aprovadas antes de ele
abrir (ADR-0021, decisão 4, `docs/DECISIONS.md:621`).

| Papel | Lê | Escreve |
|-------|----|---------|
| Analista de Disassembly | clone em `.scratch/clones/`, `docs/research/` | `docs/specs/` (dono, `docs/KICKOFF.md:87`) |
| Implementadores (Plataforma Web, Engine) | só `docs/specs/` e `docs/research/` | código, nunca a especificação |
| Engenheiro de Verificacao | `docs/specs/RAM_MAP.md` para o harness | testes, nunca a especificação |
| Gerente de Engenharia | especificações (forma, completude) | aprovação; 5 aprovadas destravam o Desenvolvedor de Engine (ADR-0018, regra 4, `docs/DECISIONS.md:526-529`) |

## Processo do Analista

1. Pegue a próxima rotina em `docs/specs/INDEX.md`. Ordem da rodada: identificação da ROM,
   compressão, formatos de fase, `RAM_MAP.md`, 5 primeiras rotinas de física (`docs/KICKOFF.md:166-172`).
2. Confira o clone no commit `73de97c` (skill `sonic3-data-formats`, seção "Clone local").
3. Leia a rotina e as que ela chama, na fonte. Nunca peça ao modelo para "lembrar" a rotina
   (R1, `docs/ai/AI_PLAYBOOK.md:472`).
4. Anote em prosa, com suas palavras. Escreva a especificação a partir das notas, e não com o
   assembly aberto ao lado linha por linha [dedução: é o que separa descrever de transliterar].
5. Preencha o modelo de `references/spec-template.md` e grave em
   `docs/specs/<subsistema>/<rotina>.md` (`docs/team/roles/disassembly-analyst.md:62`).
6. Constantes: uma por linha, com unidade e `arquivo:linha@73de97c`. Converta bases por ferramenta
   (`printf '%d\n' 0x680`), nunca de cabeça (R3, `docs/ai/AI_PLAYBOOK.md:474`).
7. Tabela longa do jogo (seno, alturas de colisão, paletas, layouts, mapeamentos) não entra: descreva
   o formato e onde ela fica na ROM, para a engine ler da ROM do usuário em tempo de execução
   (`docs/DECISIONS.md:264-267`).
8. Fato de hardware cita `docs/research/` ou fonte primária
   (`docs/team/roles/disassembly-analyst.md:74`).
9. Bugs do original: descreva o comportamento real, inclusive o bug, e onde a skdisasm o marca com
   `FixBugs` (`docs/research/sonic3-internals.md:84`). Reproduzir ou corrigir é decisão da Gerente de
   Engenharia; marque como pendente (`docs/research/sonic3-internals.md:200`).
10. Descreva a situação de jogo que exercita a rotina; o replay vem quando houver ROM
    (`docs/KICKOFF.md:176-177`).
11. Vetores de teste: sintéticos, calculados a partir da própria especificação, nunca copiados de
    dados do jogo (`docs/KICKOFF.md:178`).
12. Rode a checagem abaixo, atualize o status no `INDEX.md` e avise a Gerente de Engenharia.

## O que nunca entra numa especificação

- Linha de assembly, mesmo uma: mnemônico com operandos, diretiva de dados, modo de endereçamento.
- Pseudocódigo que espelha o assembly passo a passo (mesmos desvios, mesma ordem de instruções,
  registradores do 68000 como variáveis). Descreva decisões e efeitos em termos de variáveis do
  `RAM_MAP.md` [dedução a partir do risco R2].
- Comentário da disassembly copiado: o repositório da skdisasm não tem licença e avisa que o conteúdo
  é só informativo (`docs/research/sonic3-internals.md:72`). Parafraseie.
- Tabelas de dados, bytes, sprites, paletas, layouts, mapas.
- Rótulo genérico (`loc_`, `sub_` seguido de endereço) como estrutura do texto. Nome descritivo de
  rotina pode aparecer como referência, junto com `arquivo:linha@73de97c`.

Metadado de identificação (hash, série, campo de cabeçalho) pode aparecer
(`docs/research/sonic3-internals.md:53-55`).

## Checagem antes de entregar

1. Rode o script da skill sobre o arquivo:
   `sh /Users/rodolfo/sonic3-web/.claude/skills/clean-room-spec/scripts/check-spec.sh docs/specs/<...>.md`.
   Ele procura mnemônico 68000 em forma de listagem (minúsculas) ou seguido de operando, operando
   de registrador, imediato `#$`, rótulo genérico, sequência longa de números e bloco de código
   assembly. Nome de instrução citado em prosa, como no manual da Motorola, não é acusado. Saída vazia e código 0
   significam que nada foi achado; qualquer linha listada precisa ser reescrita ou justificada. É
   heurística: não substitui a checagem de propriedade intelectual do projeto em `tools/ip-check/`,
   que roda como etapa do comando único de checagem e no hook de commit quando existir (V1 e V8,
   `docs/KICKOFF.md:184-187` e `:362-367`).
2. Toda constante tem `arquivo:linha@73de97c`; todo fato de hardware tem fonte.
3. Leia como quem nunca viu o original: dá para implementar só com o texto? Uma especificação é boa
   quando um implementador que não leu o original passa no teste lockstep da rotina
   (`docs/team/roles/disassembly-analyst.md:72-73`).

## Como revisar uma especificação

Critério de aceite: entradas, saídas, efeitos na RAM, constantes com `arquivo:linha@73de97c`,
casos de borda; nenhum código colado; hardware citado de `docs/research/` ou fonte primária
(`docs/KICKOFF.md:174-178`; `docs/team/roles/disassembly-analyst.md:66-74`). Rode o script acima.
A conferência das citações contra o clone, por amostragem, só pode ser feita por quem tem permissão
de ler o clone (Analista de Disassembly ou Pesquisador Tecnico Mega Drive) [dedução a partir da
ADR-0010, regra 3].

## Lado de quem implementa

- Trabalhe só com `docs/specs/`. Não abra o clone nem os links da skdisasm (`docs/DECISIONS.md:259-263`).
- Dúvida vai ao Analista de Disassembly como pergunta de comportamento ("o que acontece com a
  velocidade Y quando o jogador solta o pulo debaixo d'água?"), nunca como pedido de trecho
  (`docs/team/roles/engine-developer.md:81`; `docs/KICKOFF.md:74`).
- Não peça ao modelo que reproduza a rotina original de memória (`docs/team/roles/engine-developer.md:90-91`).
- Lacuna ou contradição na especificação: registre e devolva ao Analista; não preencha com palpite.

## Arquivos desta skill

- `references/spec-template.md`: modelo de especificação de rotina e de entrada do `RAM_MAP.md`.
  Leia ao começar uma especificação.
- `scripts/check-spec.sh`: pré-checagem descrita acima.
