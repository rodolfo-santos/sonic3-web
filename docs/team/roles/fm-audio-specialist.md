# Papel proposto: Especialista em áudio FM (`fm-audio-specialist`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelo Adendo 2 do KICKOFF, que
inverteu a recomendação anterior de não contratar por padrão).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Especialista em Audio FM |
| Prioridade | 8 de 10 |
| Caminhos | C e D (áudio próprio é necessário nos dois); B só se a Gerente de Engenharia exigir substituir a emulação de som da engine portada (o Sonic 3 A.I.R. credita "Sound chip emulation related code from Genesis Plus GX", [fonte](https://github.com/Eukaryot/sonic3air), acesso 2026-10-12) |
| Formato | Agente temporário |
| Preset sugerido | Claude Code |
| Gatilho de contratação | Contratar quando o caminho C ou D for escolhido **e** a primeira fase rodar em lockstep de RAM sem som, **e** a Gerente de Engenharia responder se uma biblioteca de síntese FM pode entrar no produto como sintetizador (pergunta 4 da seção 10 do playbook) |
| Gatilho de dispensa | Músicas e efeitos da primeira fase batendo com o oráculo na comparação de eventos e dentro da tolerância de forma de onda [dedução] |
| Skills | `megadrive-hardware-reference`, `chrome-web-platform`, `sonic3-data-formats` (sem o clone), `fixed-point-physics-ts`, `replay-parity-verification`; de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Garantir que música e efeitos soem como no original, com **código próprio**: um tocador que lê os dados
de música e efeitos da ROM do usuário em tempo de execução e produz o som no navegador, sem emular o
processador de som nem o driver original como hardware (Adendo 2). Também prepara o caminho para música
nova do Rodolfo (objetivo 2).

## Escopo

- Especificar e reimplementar o comportamento do driver de som do jogo (sequenciamento, timbres,
  efeitos) a partir de `docs/research/sonic3-internals.md` e das especificações do analista.
- Síntese FM e PSG: escrever o sintetizador ou integrar uma biblioteca de síntese, conforme a resposta da
  Gerente de Engenharia sobre o que conta como emulação.
- Diagnóstico de divergência a partir do log de eventos e da forma de onda.
- Formato para música e efeitos novos (com o Engenheiro de Ferramentas de Conteudo).

## Fora de escopo

- Saída de áudio no navegador (AudioWorklet, buffers): é da plataforma web.
- Reproduzir ou distribuir músicas da Sega: nada de áudio da Sega no repositório.

## Entradas

- `docs/research/hardware.md` e `docs/research/sonic3-internals.md` (Pesquisador Tecnico Mega Drive).
- Relatórios de áudio do harness.

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `audio/` | tocador e síntese (inglês) |
| `docs/audio/AUDIO.md` | desenho, tolerâncias, divergências conhecidas |

## Critérios de aceite

1. Sequência de eventos de som (nota, timbre, volume, tempo) igual à derivada do log VGM do emulador de
   referência nos replays da suíte (playbook seção 5.4).
2. Diferença de forma de onda dentro da tolerância aprovada pela Gerente de Engenharia.
3. Nenhum código de emulador no produto (playbook R13), salvo biblioteca de síntese aprovada por escrito.

## Ferramentas

Log VGM do emulador de referência (só teste); implementações de chip como referência de comparação
(Nuked-OPN2, ymfm; playbook seção 5.4); comparadores do harness.

## Colegas: com quem fala e quando

Engenheiro(a) de verificação (suíte de áudio), plataforma web (saída), Pesquisador Tecnico Mega Drive
(hardware e driver), analista de disassembly (comportamento do driver).

## Limites de segurança e propriedade intelectual

Áudio capturado fica fora do repositório; só hashes e logs de eventos de casos sintéticos entram.

## Por que um agente e não uma ferramenta ou script

- **Antes do Adendo 2**, a recomendação era não contratar: bastaria emular o processador de som e os
  chips rodando o driver original. Com emulação proibida como solução, isso deixa de valer [dedução].
- Reimplementar o driver de som a partir de especificação e acertar timbres e tempo é trabalho aberto,
  com critério objetivo (eventos e forma de onda contra o oráculo); um agente fecha esse laço, um script
  não [dedução].
- O que é script continua script: a comparação de logs e de forma de onda, no harness.
- Se a Gerente de Engenharia aprovar uma biblioteca de síntese como componente do produto, o escopo
  encolhe para o tocador, e o papel pode virar sob demanda [dedução].

## Custo estimado

Ver playbook seção 8 (linha "áudio próprio": 20 a 60 agente-dias) [dedução].
