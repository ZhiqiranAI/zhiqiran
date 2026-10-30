# Repository-root context. Supply a reviewed immutable Node 22 image in I01.
ARG NODE_BASE
FROM ${NODE_BASE} AS builder
WORKDIR /workspace
RUN corepack enable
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
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-worker.mjs ./scripts/production-worker.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-collector.mjs ./scripts/production-collector.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-preview-worker.mjs ./scripts/production-preview-worker.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-document-generator.mjs ./scripts/production-document-generator.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/render-course-document.py ./scripts/render-course-document.py
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-operations.mjs ./scripts/production-operations.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/db/initialization/permissions.sql ./db/initialization/permissions.sql
USER node
EXPOSE 3020
CMD ["node", "scripts/production.mjs"]
