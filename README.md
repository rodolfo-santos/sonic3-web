# Sonic 3 no navegador

Reimplementação própria de Sonic 3 em TypeScript, em desenvolvimento, para rodar no Chrome e permitir a criação de fases, personagens e mecânicas novas. O projeto segue o [brief](docs/BRIEF.md) e as [decisões registradas](docs/DECISIONS.md). Agentes de código começam pelo [AGENTS.md](AGENTS.md).

O desenvolvimento usa agentes de inteligência artificial, incluindo Claude e Codex, com revisão e testes. Projeto não comercial. O repositório não inclui ROM, imagens, músicas ou código da Sega. O conteúdo original é lido da ROM fornecida pelo próprio usuário, localmente no navegador.

## Estado atual

A fatia jogável cobre Angel Island Ato 1 e três personagens, escolhidos na tela de seleção:

- Sonic, com a transformação em Super Sonic.
- Tails normal, com voo e nado limitados por cansaço, ataque de hélice e Spin Dash.
- Ghost, personagem autoral do projeto (arte própria em `content/characters/ghost/`), com a variante Super Ghost.

O minichefe de Angel Island, a transição para o Ato 2 e as demais zonas ainda estão por fazer. A fila de trabalho fica em [docs/STATE.md](docs/STATE.md).

## Hospedagem pública e ROM

Por decisão do Rodolfo, a execução e a publicação são só locais até a fase 4 (D-P5, [docs/BRIEF.md](docs/BRIEF.md)). Nada é hospedado publicamente hoje, e o repositório continua privado.

O servidor já fica pronto para uma futura hospedagem pública, caso o Rodolfo a aprove na fase 4. Para isso a ROM nunca chega ao servidor: quem joga escolhe ou arrasta o arquivo da própria ROM na página, e ele é processado só na memória daquela aba. Nada é enviado nem salvo, e recarregar a página apaga tudo.

O servidor estático (`web/server/`) responde `204` em `/api/rom` por padrão, o comportamento que uma hospedagem pública precisaria ter. Para desenvolvimento local, `SONIC3_ROM_DIR` (ou `SONIC3_ROM_PATH`) aponta uma pasta ou arquivo de ROM, e esse uso continua opcional.

## Rodar localmente

Requisitos no Mac: Docker em execução e Chrome. Instalação de dependências, compilação, servidor e testes rodam em containers; não é necessário instalar Node ou pnpm no Mac.

Na raiz do repositório:

```sh
docker compose run --rm dev true
docker compose run --rm check pnpm run build:web
docker compose up -d web
```

Abra [http://127.0.0.1:8080/](http://127.0.0.1:8080/), escolha ou arraste a sua ROM e depois o personagem. Teclado: setas ou WASD para mover, `Space` ou `Z` (botão A), `X` (botão B) e `C` (botão C). Gamepad também funciona.

Para parar o servidor:

```sh
docker compose stop web
```

## Verificar

```sh
sh tools/check/check.sh
```

O mesmo comando verifica tipos, estilo, dependências, propriedade intelectual, replay determinístico, política de integração contínua e testes no Node e no Chromium. O hook de commit também verifica o conteúdo preparado para o commit. Os detalhes e as provas ficam em [docs/qa/VERIFICATION.md](docs/qa/VERIFICATION.md).

## Acompanhar o trabalho

- [AGENTS.md](AGENTS.md): regras, mapa de pastas e comandos para agentes
- [Estado operacional](docs/STATE.md)
- [Status e próximos passos](docs/STATUS.md)
- [Backlog](docs/BACKLOG.md)
- [Arquitetura da plataforma web](docs/platform/ARCHITECTURE.md)
- [Rodada atual e regras de trabalho](docs/KICKOFF.md)
