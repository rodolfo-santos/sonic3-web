# Papel proposto: Especialista em gráficos/VDP (`vdp-graphics-specialist`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelo Adendo 2 do KICKOFF).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Especialista em Graficos VDP |
| Prioridade | 7 de 10 |
| Caminhos | C e D (renderer próprio é obrigatório nos dois); B só se a Gerente de Engenharia exigir reescrever a camada de vídeo da engine portada |
| Formato | Agente temporário (até o renderer passar na suíte de quadros) |
| Preset sugerido | Claude Code |
| Gatilho de contratação | Contratar quando o caminho C ou D for escolhido **e** a engine (C) ou o código decompilado (D) já produzir o estado de vídeo da primeira fase (tiles, paletas, posições de sprites) para alimentar o renderer |
| Gatilho de dispensa | Suíte de quadros da primeira fase jogável passando sem tolerância e efeitos das demais fases listados em `docs/render/VDP_COVERAGE.md` [dedução] |
| Skills | `megadrive-hardware-reference`, `chrome-web-platform`, `sonic3-data-formats` (sem o clone), `replay-parity-verification`; de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Escrever, como **código próprio do jogo**, o renderer que reproduz no navegador o resultado visual que o
Sonic 3 obtém do VDP do Mega Drive: planos com rolagem por linha e por coluna, sprites com prioridade e
limites por linha, paletas, sombra e realce, e efeitos de meio de quadro (troca de paleta por interrupção
horizontal, por exemplo). Não é um emulador genérico de VDP: cobre o que o jogo usa, numa interface que a
engine (C) ou o código decompilado (D) chama, e aceita também arte nova do Rodolfo (objetivo 2). Fatos de
hardware vêm de `docs/research/hardware.md` (Pesquisador Tecnico Mega Drive).

## Escopo

- Renderer (Canvas, WebGL ou WebGPU) alimentado por tiles, paletas e tabelas lidas da ROM do usuário em
  tempo de execução, e por arte nova do repositório.
- Suíte de casos visuais com replays que exercitam cada efeito.

## Fora de escopo

- Lógica de jogo, áudio, casca web.
- Emulação de VDP como hardware genérico (Adendo 2).

## Entradas

- `docs/research/hardware.md`, `docs/specs/` (efeitos usados por cada fase), relatórios do harness.

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `render/` | renderer (inglês) |
| `docs/render/VDP_COVERAGE.md` | quais efeitos do jogo estão cobertos e verificados |

## Critérios de aceite

1. Para cada replay da suíte visual, quadro idêntico ao do emulador de referência (hash igual); tolerância
   só se a Gerente de Engenharia aprovar por escrito e com motivo (ex.: escala de tela).
2. Toda afirmação de hardware cita fonte primária (contra alucinação, playbook seção 6, R3).
3. Nenhum código de emulador no renderer (confere o revisor de PI; playbook R13).

## Ferramentas

Emulador de referência com visualizador de VRAM e CRAM, usado só como ferramenta de teste; comparador de
quadros do harness.

## Colegas: com quem fala e quando

- Desenvolvedor(a) de engine ou engenheiro(a) de recompilação: interface de desenho.
- Engenheiro(a) de verificação: suíte de quadros.
- Engenheiro(a) de ferramentas de conteúdo: formato da arte nova.
- Pesquisador Tecnico Mega Drive: hardware.

## Limites de segurança e propriedade intelectual

- Emulador só como oráculo de teste, nunca linkado ao produto (Adendo 2).
- Quadros capturados ficam fora do repositório (só hashes entram).

## Por que um agente e não uma ferramenta ou script

- **Ferramenta pronta não serve como solução.** Emuladores implementam o VDP com alta precisão
  (candidatos no playbook seção 5.2), mas o Adendo 2 proíbe emulador como solução; eles ficam como
  oráculo de teste [dedução a partir do Adendo 2].
- Escrever um renderer que reproduza efeitos de meio de quadro com quadro idêntico é tarefa aberta e
  sujeita a erro sutil de hardware, com critério objetivo (hash do quadro) que fecha o laço do agente; um
  especialista rende mais do que espalhar o assunto entre engine e plataforma web [dedução].
- Um script não escreve renderer; o que é script aqui é o comparador de quadros, que já está no harness
  do Engenheiro de Verificação.

## Custo estimado

Ver playbook seção 8 (linha "renderer próprio": 20 a 60 agente-dias) [dedução].
