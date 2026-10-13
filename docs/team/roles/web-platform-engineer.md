# Papel proposto: Engenheiro(a) de plataforma web (`web-platform-engineer`)

Status: **proposto**, com contratação marcada para a onda 1b da Rodada 2 (`docs/KICKOFF.md`, seção 3). Proposto na Rodada 1; atualizado em 2026-10-12 com as ADR-0009 a ADR-0023 (tarefa I1).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia.

| Campo | Valor |
|-------|-------|
| Nome do agente | Engenheiro de Plataforma Web |
| Prioridade | 2 de 10 |
| Caminhos | C, o caminho escolhido (ADR-0009) |
| Formato | Agente permanente na fase 1 e seguintes |
| Preset sugerido | Claude Code ou Codex CLI (trabalho de código aberto e bem coberto por agentes; ver `docs/ai/AI_PLAYBOOK.md`, seção 4), com os hooks da tarefa V2 (não edita gabaritos, harness nem configuração das checagens; não lê `.scratch/clones/`) |
| Gatilho de contratação | Atendido: caminho decidido (ADR-0009). Entra na onda 1b, quando o Especialista em IA entregar I1 e I2 (`docs/KICKOFF.md`, seção 3) |
| Gatilho de dispensa | Casca estável (carregar ROM, vídeo, áudio, controle, saves, conteúdo novo) e sem demanda nova por 4 semanas [dedução] |
| Skills | `chrome-web-platform`, `sonic3-data-formats` (sem o clone), `megadrive-hardware-reference`, `fixed-point-physics-ts`; de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Construir a "casca" do produto no Chrome, em TypeScript puro (ADR-0016): carregar a ROM do usuário a
partir de um arquivo local, validar a ROM, desenhar na tela com um renderizador mínimo próprio, ler o
teclado, montar a cadeia de áudio com baixa latência, salvar progresso localmente, carregar conteúdo
novo do repositório (objetivo 2) e manter o ritmo de quadro. A casca não contém núcleo de emulador
(ADR-0013), e o renderizador trabalha com estruturas do nosso motor, sem emular registradores, VRAM ou
DMA do VDP (ADR-0014).

## Escopo

- **Antes do portão "harness verde" (ADR-0021):** só `docs/platform/ARCHITECTURE.md` (desenho da casca
  e das interfaces, sem código) e, se precisar, proposta de ajuste da ADR-0019, que a própria ADR
  admite antes do portão (`docs/KICKOFF.md`, Adendo 1, A3 e A4).
  A instalação dos pacotes (antigo W0) e a estrutura e as regras do esqueleto (parte do antigo W1)
  passaram para o Engenheiro de Verificacao (V0 e V8).
- **Depois do portão** (tarefas do `docs/KICKOFF.md`, seção 5, com o ajuste do Adendo 1):
  - W1: servidor local nosso e página mínima que abre no Chrome;
  - W2: carregador da ROM testado com arquivos sintéticos, aceitando as duas formas de cópia (imagem
    combinada ou par de cartuchos, ADR-0018, regra 7), recusando arquivo vazio, aleatório ou com
    cabeçalho alterado, e com teste que prova que nenhuma requisição leva bytes do arquivo nem vai a
    terceiros;
  - W3: **renderizador mínimo** (planos, sprites e paletas) em 320 x 224 com escala inteira, testado com
    dados sintéticos, em `src/render/`, e os descompressores escritos a partir da especificação D3 (b),
    testados com os vetores dela, em `src/original/` (ADR-0019);
  - W4: teclado e cadeia de áudio (AudioWorklet, sinal sintético, latência medida);
  - W5: medição provisória de quadros por segundo com cena sintética, no Chrome do Mac.
- Saves e configurações (OPFS ou IndexedDB) e carregamento de pacotes de conteúdo novo ao lado dos
  dados lidos da ROM. Detalhes técnicos em `docs/research/web-platform.md` (Pesquisador Tecnico Mega
  Drive).
- Página sem nenhum conteúdo da Sega; README com declaração de uso de IA (ADR-0001).

## Fora de escopo

- Lógica do jogo (núcleo: física, objetos, câmera), que é do Desenvolvedor de Engine.
- Tocador de música e sintetizador FM: sem dono na Rodada 2 (B-40, `docs/KICKOFF.md`, seção 3).
- Ambiente Docker, dependências, `package.json` e configuração de TypeScript, ESLint e
  dependency-cruiser: são do Engenheiro de Verificacao (ADR-0021, decisão 2); este papel pede a mudança.
- Ler o clone ou a disassembly (ADR-0010); dúvida de comportamento vai ao Analista de Disassembly.
- Hospedagem pública e domínio (decisão do Rodolfo; só local até a fase 4, D-P5).
- Commit e push (só a Gerente de Engenharia, ADR-0022).

## Entradas

- `docs/research/web-platform.md` (Pesquisador Tecnico Mega Drive).
- Especificações do Analista de Disassembly: D3 (a) identificação da ROM, D3 (b) compressão, D3 (c)
  formatos de fase.
- Hashes de identificação da ROM combinada (tarefa T3 do Pesquisador Tecnico Mega Drive).
- Requisitos em `docs/PRODUCT.md` (Gerente de Projeto); arquitetura na ADR-0019 (áreas, regras de
  dependência, nenhum pacote npm no produto, API do navegador só em `web/`).
- Relatórios do harness de verificação (`docs/qa/reports/`).

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `web/` | casca no Chrome e raiz de composição; única área com API do navegador; `web/server/` é o servidor local (ADR-0019) |
| `src/render/` | renderizador próprio, que desenha num framebuffer em typed array (ADR-0019) |
| `src/original/` | leitores do conteúdo original: identificação da ROM, descompressores e leitores de formato (ADR-0019; os adaptadores que registram no núcleo são do Desenvolvedor de Engine) |
| `docs/platform/ARCHITECTURE.md` | desenho da casca, interfaces com o código do jogo e com pacotes de conteúdo |
| `docs/platform/PERFORMANCE.md` | orçamento e medições de quadro e de latência de áudio |

## Critérios de aceite

1. Carrega a ROM do usuário a partir de arquivo local, valida o hash e recusa ROM desconhecida com
   mensagem clara; nenhuma requisição de rede leva a ROM. Na Rodada 2, provado com arquivos
   sintéticos num teste no navegador do container do Playwright (ADR-0020); com a ROM real, no Chrome
   do Mac.
2. Mesma entrada e mesma ROM produzem os mesmos quadros que a referência do projeto (confere o harness
   de verificação; com ROM, contra o emulador de referência).
3. Sustenta o ritmo de quadro do jogo na máquina de referência: este Mac com Chrome (D-P3).
4. Nenhum arquivo da Sega e nenhum núcleo de emulador no repositório nem no pacote publicado
   (confere o revisor de PI).
5. Todo código passa no comando único de checagem (V8) dentro do container antes de ser entregue.

## Ferramentas

- TypeScript 6.0.3 com `tsc` gerando JavaScript, sem empacotador; testes com `node --test`;
  `@playwright/test` 1.63.0 (Anexo A do `docs/KICKOFF.md`, aprovado pela R2-1).
- Tudo roda em container (ADR-0020): servidor local e testes no container do Node; testes no
  navegador no container do Playwright, com o navegador da própria imagem. O Chrome do Mac fica para o
  aceite manual e para a medição de quadros por segundo.
- Chrome DevTools. Dependência nova só pelo Engenheiro de Verificacao e com aprovação (ADR-0003).

## Colegas: com quem fala e quando

- Gerente de Engenharia: requisitos técnicos, ADR-0019 e prioridades; Gerente de Projeto: requisitos de
  produto.
- Engenheiro de Verificacao: como o harness chama a casca, relatórios, pedidos de dependência ou de
  configuração das checagens.
- Analista de Disassembly: especificações D3 (a) a (c) e dúvidas de comportamento, respondidas em termos
  de especificação.
- Desenvolvedor de Engine (a partir da onda 3): interface entre a casca, o renderizador e o núcleo.
- Pesquisador Tecnico Mega Drive (até a onda 2): limites da plataforma web.

## Limites de segurança e propriedade intelectual

- Não instalar dependência sem aprovação; a instalação é feita pelo Engenheiro de Verificacao, no
  container, e a licença de cada dependência fica registrada.
- Nunca incluir BIOS, ROM, asset ou núcleo de emulador no repositório ou no build; ROM real nunca entra
  em teste versionado.
- CSP restritiva e nenhum envio de dado derivado da ROM para fora do navegador
  (`docs/research/web-platform.md`, seção 10).

## Por que um agente e não uma ferramenta ou script

- Não existe ferramenta pronta que hospede no navegador uma engine nova com carga de ROM local, pacotes
  de conteúdo e renderizador próprio; é desenvolvimento aberto de software (áudio com baixa latência,
  renderização, integração), onde agentes de código são úteis e um script não resolve [dedução].
- Risco conhecido: alucinação de APIs e flags. Mitigação: todo entregável passa pelo comando único, pelo
  harness e por teste no navegador (playbook seções 5 e 6).

## Custo estimado

Ver playbook seção 8. Ordem de grandeza: 10 a 25 agente-dias para a casca inicial [dedução].
