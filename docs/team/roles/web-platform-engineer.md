# Papel proposto: Engenheiro(a) de plataforma web (`web-platform-engineer`)

Status: **proposto** (Rodada 1, 2026-10-12; revisado no mesmo dia pelos Adendos 1 e 2 do KICKOFF).
Autor: Especialista em IA. Decide e recruta: Gerente de Engenharia. Nenhuma contratação feita.

| Campo | Valor |
|-------|-------|
| Nome do agente | Engenheiro de Plataforma Web |
| Prioridade | 2 de 10 |
| Caminhos | Qualquer um dos candidatos (B, C e D) |
| Formato | Agente permanente na fase 1 e seguintes |
| Preset sugerido | Claude Code ou Codex CLI (trabalho de código aberto e bem coberto por agentes; ver `docs/ai/AI_PLAYBOOK.md`, seção 4) |
| Gatilho de contratação | Contratar quando a Gerente de Engenharia registrar o caminho escolhido em `docs/DECISIONS.md` |
| Gatilho de dispensa | Casca estável (carregar ROM, vídeo, áudio, controle, saves, conteúdo novo) e sem demanda nova por 4 semanas [dedução] |
| Skills | `chrome-web-platform`, `sonic3-data-formats` (sem o clone), `megadrive-hardware-reference`, `fixed-point-physics-ts`; de terceiros: `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `receiving-code-review`. Comuns a todos: `sonic3-project-rules`, `verification-before-completion`, `maestri`, `maestri-chat`. Detalhes em `docs/ai/SKILLS.md`, seção 5. |

## Missão

Construir a "casca" do produto no Chrome: carregar a ROM do usuário a partir de um arquivo local,
validar a ROM, compilar e carregar o código em WebAssembly (ou JS), desenhar na tela, tocar áudio com
baixa latência, ler teclado e controle, salvar progresso localmente, carregar conteúdo novo do
repositório (objetivo 2) e manter 60 quadros por segundo. É a parte comum aos caminhos B, C e D; o que
muda é o código do jogo que roda dentro dela (engine portada, engine nova ou código decompilado). A casca
não contém núcleo de emulador (Adendo 2).

## Escopo

- Carregar arquivo local e validar a ROM por hash, sem nunca enviá-la a servidor.
- Build WebAssembly (Emscripten para C/C++ ou toolchain do Rust, conforme o caminho).
- Vídeo (Canvas 2D, WebGL ou WebGPU), áudio (AudioWorklet), entrada (teclado e Gamepad API),
  saves e configurações (OPFS ou IndexedDB). Detalhes técnicos em `docs/research/web-platform.md`
  (Pesquisador Tecnico Mega Drive).
- Carregamento de pacotes de conteúdo novo (fases, personagens, mods) ao lado dos dados lidos da ROM.
- Orçamento de desempenho e medição no Chrome.
- Página estática sem nenhum conteúdo da Sega; README com declaração de uso de IA (ADR-0001).

## Fora de escopo

- Lógica do jogo (engine), renderer do jogo, tocador de música, decompilação.
- Escolha da engine a portar ou do caminho (Gerente de Engenharia e Rodolfo).
- Hospedagem pública e domínio (decisão do Rodolfo).

## Entradas

- `docs/research/web-platform.md` (Pesquisador Tecnico Mega Drive).
- Decisão de caminho em `docs/DECISIONS.md`; requisitos em `docs/PRODUCT.md` (Gerente de Projeto).
- Relatórios do harness de verificação (`docs/qa/reports/`).

## Entregas

| Caminho | Conteúdo |
|---------|----------|
| `web/` | código da casca (inglês) |
| `docs/platform/ARCHITECTURE.md` | desenho da casca, interfaces com o código do jogo e com pacotes de conteúdo |
| `docs/platform/PERFORMANCE.md` | orçamento e medições de quadro e de latência de áudio |

## Critérios de aceite

1. Carrega a ROM do usuário a partir de arquivo local, valida o hash e recusa ROM desconhecida com
   mensagem clara; nenhuma requisição de rede leva a ROM (verificado na aba de rede do Chrome).
2. Mesma entrada e mesma ROM produzem os mesmos quadros que o build nativo de referência do projeto
   (confere o harness de verificação).
3. Sustenta 60 quadros por segundo numa máquina de referência definida pela Gerente de Engenharia.
4. Nenhum arquivo da Sega e nenhum núcleo de emulador no repositório nem no pacote publicado
   (confere o revisor de PI).

## Ferramentas

Emscripten ou toolchain Rust para WASM, Chrome DevTools, APIs listadas acima. Instalação só com
aprovação (ADR-0003).

## Colegas: com quem fala e quando

- Gerente de Engenharia: requisitos técnicos e prioridades; Gerente de Projeto: requisitos de produto.
- Engenheiro(a) de verificação: recebe relatórios; combina como o harness chama o build web.
- Implementadores do código do jogo (engine, decompilação, renderer, áudio): interface com a casca.
- Engenheiro(a) de ferramentas de conteúdo: formato dos pacotes de conteúdo novo.
- Pesquisador Tecnico Mega Drive: limites da plataforma web.

## Limites de segurança e propriedade intelectual

- Não instalar dependência sem aprovação; preferir dependências com licença conhecida e registrar a
  licença em `docs/platform/ARCHITECTURE.md`.
- Nunca incluir BIOS, ROM, asset ou núcleo de emulador no repositório ou no build.

## Por que um agente e não uma ferramenta ou script

- Não existe ferramenta pronta que hospede no navegador uma engine portada, uma engine nova ou código
  decompilado, com carga de ROM local e de pacotes de conteúdo; é desenvolvimento aberto de software
  (build, áudio com baixa latência, integração), onde agentes de código são úteis e um script não
  resolve [dedução].
- No caminho B, se a engine escolhida já tiver build web funcional (o Sonic 3 A.I.R. tem alvo
  Emscripten nas instruções de build, [fonte](https://github.com/Eukaryot/sonic3air), acesso 2026-10-12),
  o escopo encolhe para integração e carga de conteúdo, e o papel pode virar sob demanda [dedução].
- Risco conhecido: alucinação de APIs e flags de build. Mitigação: todo entregável passa pelo harness e
  por teste no Chrome real (playbook seções 5 e 6).

## Custo estimado

Ver playbook seção 8. Ordem de grandeza: 10 a 25 agente-dias para a casca inicial [dedução].
