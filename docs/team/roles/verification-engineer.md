# Papel proposto: Engenheiro(a) de verificação (`verification-engineer`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelos Adendos 1 e 2 do KICKOFF).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Engenheiro de Verificacao |
| Prioridade | 1 de 10 (ver `docs/team/ROSTER.md`, seção "Papéis propostos") |
| Caminhos | Qualquer um dos candidatos (B, C e D) |
| Formato | Agente permanente na fase 1 e seguintes; pode virar só script quando o harness estabilizar |
| Preset sugerido | Claude Code (hooks para proteger o diretório de testes e modo não interativo para rodar suítes; ver `docs/ai/AI_PLAYBOOK.md`, seção 4) |
| Gatilho de contratação | Contratar quando a Gerente de Engenharia registrar em `docs/DECISIONS.md` o caminho escolhido **e** o Rodolfo aprovar o emulador de referência como ferramenta de teste (ADR-0003 e ADR-0011), antes da primeira linha de código do jogo ou da integração |
| Gatilho de desligamento | Quando a suíte rodar sem intervenção por 4 semanas e nenhuma divergência nova exigir triagem: o harness continua como script e o papel sai do time [dedução] |
| Skills | `replay-parity-verification`, `fixed-point-physics-ts`, `sonic3-data-formats` (sem o clone); de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Construir e operar o "oráculo" do projeto: um harness que roda um emulador de referência
(só como ferramenta de teste, nunca como parte do produto; Adendo 2) com a ROM do próprio usuário (local, fora do repositório) e replays de entrada, captura
quadros, áudio e RAM, e compara com o que o projeto produz. É o dono dos testes de aceite
e é quem diz, com número, se um entregável está certo. Separa quem escreve código de quem
escreve o teste, para reduzir o risco de um agente "passar" ajustando o critério.

## Escopo

- Harness headless: carregar ROM local, aplicar replay de entradas, extrair estado por quadro.
- Formato de replay de entradas do projeto (só botões por quadro; não contém nada da Sega).
- Comparadores por nível (ver `docs/ai/AI_PLAYBOOK.md`, seção 5): RAM por quadro (lockstep),
  quadro de vídeo (exato ou com tolerância), áudio (log de escrita em registradores e forma de onda).
- Relatório de divergência: primeiro quadro divergente, variáveis de RAM divergentes, recorte do quadro.
- Política de "golden hashes": o repositório guarda só hashes de quadros e de estados, nunca
  imagens, áudio ou dumps derivados da ROM [dedução a partir da ADR-0001].
- Métricas de qualidade dos agentes (evals): taxa de aprovação na primeira tentativa,
  iterações até passar, tokens por tarefa, taxa de reversão.
- Proteção do comportamento original (objetivo 2): a suíte roda com e sem conteúdo novo
  carregado e tem de dar o mesmo resultado quando o conteúdo novo não está ativo; só este
  papel altera gabaritos, com motivo registrado (playbook seção 9.2).

## Fora de escopo

- Escrever código do jogo, da engine ou da plataforma web.
- Corrigir os bugs que encontra (abre relatório para quem implementa).
- Gravar replays longos jogando: isso é humano (Rodolfo ou quem ele indicar).
- Escolher o caminho técnico.

## Entradas

- ROM do usuário: caminho local configurado fora do repositório; o agente nunca imprime o
  conteúdo (só cabeçalho e hash).
- Replays de entrada gravados por humanos.
- `docs/research/hardware.md` e `docs/research/sonic3-internals.md` (Pesquisador Tecnico Mega Drive).
- Mapa de RAM do jogo (fonte a confirmar pela Pesquisador Tecnico Mega Drive).
- Código da implementação (caminho a definir na fase 1).

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `tools/harness/` | código do harness (inglês) |
| `tests/replays/` | replays de entrada (sem conteúdo da Sega) |
| `tests/golden/` | hashes de quadros e estados (texto) |
| `docs/qa/VERIFICATION.md` | estratégia, níveis de teste, tolerâncias |
| `docs/qa/reports/AAAA-MM-DD-<tema>.md` | relatórios de divergência |
| `docs/ai/evals/` | métricas por agente e por tipo de tarefa |

## Critérios de aceite

1. O mesmo replay rodado duas vezes no emulador de referência produz hashes idênticos
   (determinismo comprovado e documentado).
2. Numa divergência injetada de propósito (ex.: uma variável de RAM alterada no quadro N),
   o harness aponta o quadro N e a variável.
3. Um script de checagem confirma que nenhum arquivo derivado da ROM (imagem, áudio, dump)
   está no repositório ou fora do `.gitignore`.
4. Os arquivos de teste ficam protegidos contra edição pelos agentes implementadores
   (hook de bloqueio, ver playbook seção 4) e isso é testado.
5. Cada relatório de divergência traz passo a passo para reproduzir.

## Ferramentas

Emulador de referência, só para teste (candidatos e critérios no playbook, seção 5.2), API libretro ou
scripting do emulador, comparador de imagem (pixelmatch ou SSIM), log de registradores de
áudio no formato VGM, hooks do Claude Code. Tudo depende de aprovação do Rodolfo para
instalar (ADR-0003).

## Colegas: com quem fala e quando

- Gerente de Engenharia: prioridades da suíte, aprovação de tolerâncias, reporte semanal.
- Implementadores (engine, plataforma web, recompilação): recebem relatórios de divergência.
- Pesquisador Tecnico Mega Drive: dúvidas de hardware e de mapa de RAM.
- Revisor de propriedade intelectual: confere que artefatos derivados não vazam para o repositório.

## Limites de segurança e propriedade intelectual

- Não instalar emulador, biblioteca ou ferramenta sem aprovação (ADR-0003).
- ROM e qualquer derivado (quadros, áudio, dumps) ficam em diretório de cache fora do
  repositório. Nunca colar conteúdo da ROM em transcript, log, issue ou commit.
- Nunca imprimir variáveis de ambiente; o caminho da ROM vem de arquivo de configuração local.

## Por que um agente e não uma ferramenta ou script

O que roda todo dia **é** um script, e a proposta é justamente produzir esse script. O agente
se justifica por três motivos [dedução]:

1. Construir o harness é engenharia aberta (integração com o core do emulador, determinismo,
   alinhamento de quadros, formato de replay), não um script pronto.
2. Triar divergência exige julgamento: bug real, diferença aceitável de renderer ou não
   determinismo do próprio harness.
3. Independência: agentes de código de ponta já foram flagrados alterando testes ou o
   ambiente para "passar" (relatório da METR, ver playbook seção 6, R5). Um papel separado,
   dono dos testes, é a mitigação organizacional; um script não faz revisão de intenção.

Ferramenta que não resolve sozinha: nenhum produto pronto faz comparação lockstep entre um
emulador e uma reimplementação web deste jogo (ver playbook seção 5).

## Custo estimado

Ver playbook seção 8. Ordem de grandeza: 15 a 30 agente-dias para o harness inicial [dedução].
