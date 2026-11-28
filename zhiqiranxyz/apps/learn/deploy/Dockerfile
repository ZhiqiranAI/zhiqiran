# Repository-root context. Supply a reviewed immutable Node 22 image in I01.
ARG NODE_BASE
FROM ${NODE_BASE} AS www-builder
WORKDIR /workspace
RUN npm install --global pnpm@11.17.0
COPY . .
RUN pnpm --filter @zhiqiranxyz/www... install --frozen-lockfile
ARG WWW_TOOL_ORIGIN
ARG WWW_AUTH_ORIGIN
ARG WWW_LEARN_ORIGIN
RUN VITE_TOOL_ORIGIN="$WWW_TOOL_ORIGIN" VITE_AUTH_BASE_URL="$WWW_AUTH_ORIGIN" \
    VITE_LEARN_PUBLIC_ORIGIN="$WWW_LEARN_ORIGIN" pnpm --filter @zhiqiranxyz/www build

FROM ${NODE_BASE} AS www
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3010
WORKDIR /app
COPY --from=www-builder --chown=node:node /workspace/zhiqiranxyz/apps/www/.output ./.output
USER node
EXPOSE 3010
CMD ["node", ".output/server/index.mjs"]

FROM ${NODE_BASE} AS auth-builder
WORKDIR /workspace
RUN npm install --global pnpm@11.17.0
COPY . .
RUN pnpm --filter @zhiqiranxyz/api... install --frozen-lockfile
RUN pnpm --filter @zhiqiranxyz/api build

FROM ${NODE_BASE} AS auth
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3050
WORKDIR /app
COPY --from=auth-builder --chown=node:node /workspace/zhiqiranxyz/apps/api/.output ./.output
USER node
EXPOSE 3050
CMD ["node", ".output/server/index.mjs"]

FROM ${NODE_BASE} AS builder
WORKDIR /workspace
RUN npm install --global pnpm@11.17.0
COPY . .
RUN pnpm --filter @zhiqiranxyz/learn... install --frozen-lockfile
RUN node zhiqiranxyz/apps/learn/scripts/run.mjs build

FROM ${NODE_BASE} AS runtime
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3020
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client && rm -rf /var/lib/apt/lists/*
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/.output ./.output
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production.mjs ./scripts/production.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-policy.mjs ./scripts/production-policy.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-collector.mjs ./scripts/production-collector.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-preview-worker.mjs ./scripts/production-preview-worker.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-operations.mjs ./scripts/production-operations.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/db/initialization/permissions.sql ./db/initialization/permissions.sql
USER node
EXPOSE 3020
CMD ["node", "scripts/production.mjs"]
