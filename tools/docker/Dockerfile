# Imagem de desenvolvimento do projeto (ADR-0020): instala pacotes, roda tsc, ESLint,
# dependency-cruiser, a checagem de propriedade intelectual e node --test.
# Base oficial fixada por tag e digest do índice multiplataforma (linux/arm64 e linux/amd64).
FROM node:24.20.0-trixie-slim@sha256:50c3b2f6988dfc307b86e5301d69611af31f4789bdf232863b07d3b02fe55ae0

# pnpm 10.33.0 pelo corepack que vem na imagem, com o sha512 do tarball publicado no registro
# (dist.integrity de pnpm@10.33.0, convertido para hexadecimal). Hash errado faz o build falhar.
ARG PNPM_SPEC=pnpm@10.33.0+sha512.10568bb4a6afb58c9eb3630da90cc9516417abebd3fabbe6739f0ae795728da1491e9db5a544c76ad8eb7570f5c4bb3d6c637b2cb41bfdcdb47fa823c8649319

ENV COREPACK_HOME=/opt/corepack \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    COREPACK_ENABLE_AUTO_PIN=0

RUN corepack enable pnpm \
 && corepack install --global "$PNPM_SPEC" \
 && chmod -R a+rX /opt/corepack \
 && mkdir -p /workspace/node_modules /workspace/dist /pnpm-store \
 && chown node:node /workspace /workspace/node_modules /workspace/dist /pnpm-store

# Depois do build o corepack não baixa mais nada: outra versão do pnpm falha em vez de baixar.
ENV COREPACK_ENABLE_NETWORK=0

COPY --chmod=0755 entrypoint.sh /usr/local/bin/sonic3-entrypoint

USER node
WORKDIR /workspace
ENTRYPOINT ["/usr/local/bin/sonic3-entrypoint"]
CMD ["sh", "tools/docker/doctor.sh"]
