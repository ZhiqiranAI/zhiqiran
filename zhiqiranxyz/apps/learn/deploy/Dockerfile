# Repository-root context. Static foundation only; actual image validation is I01.
FROM node:22-bookworm-slim AS builder
WORKDIR /workspace
RUN corepack enable
COPY . .
RUN pnpm --filter @zhiqiranxyz/learn... install --frozen-lockfile
RUN node zhiqiranxyz/apps/learn/scripts/run.mjs build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3020
WORKDIR /app
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/.output ./.output
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production.mjs ./scripts/production.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-policy.mjs ./scripts/production-policy.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-worker.mjs ./scripts/production-worker.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-collector.mjs ./scripts/production-collector.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-preview-worker.mjs ./scripts/production-preview-worker.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/production-document-generator.mjs ./scripts/production-document-generator.mjs
COPY --from=builder --chown=node:node /workspace/zhiqiranxyz/apps/learn/scripts/render-course-document.py ./scripts/render-course-document.py
USER node
EXPOSE 3020
CMD ["node", "scripts/production.mjs"]
