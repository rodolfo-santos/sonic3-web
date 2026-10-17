# Sonic 3 no navegador

Reimplementação própria de Sonic 3 em TypeScript, em desenvolvimento, para rodar no Chrome e permitir a criação de fases, personagens e mecânicas novas. O projeto segue o [brief](docs/BRIEF.md) e as [decisões registradas](docs/DECISIONS.md).

O desenvolvimento usa agentes de inteligência artificial, incluindo Claude e Codex, com revisão e testes. Projeto não comercial. O repositório não inclui ROM, imagens, músicas ou código da Sega. O carregamento do conteúdo original usará a ROM fornecida pelo próprio usuário, localmente no navegador.

## Rodar localmente

Requisitos no Mac: Docker em execução e Chrome. Instalação de dependências, compilação, servidor e testes rodam em containers; não é necessário instalar Node ou pnpm no Mac.

Na raiz do repositório:

```sh
docker compose run --rm dev true
docker compose run --rm check pnpm run build:web
docker compose up -d web
```

Abra [http://127.0.0.1:8080/](http://127.0.0.1:8080/). A entrega W1 é uma página mínima que confirma a inicialização da plataforma. O carregador da ROM, a renderização da fase e o jogo ainda serão implementados.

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

- [Status e próximos passos](docs/STATUS.md)
- [Backlog](docs/BACKLOG.md)
- [Arquitetura da plataforma web](docs/platform/ARCHITECTURE.md)
- [Rodada atual e regras de trabalho](docs/KICKOFF.md)
