# Static F configuration only. Image/digest, standalone install and native runtime are I evidence.
FROM node:24.22.1-alpine AS build
WORKDIR /work
RUN corepack enable && corepack prepare pnpm@11.17.0 --activate
COPY packages/tool-contracts ./packages/tool-contracts
COPY packages/ai-execution ./packages/ai-execution
COPY packages/prompt-optimizer-adapter ./packages/prompt-optimizer-adapter
COPY apps/tool ./apps/tool
WORKDIR /work/apps/tool
RUN pnpm install --ignore-workspace --frozen-lockfile
RUN pnpm exec tsr generate && pnpm exec tsc --noEmit && pnpm exec vite build && pnpm exec vite build --config scripts/worker.config.mjs
FROM node:24.22.1-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /work/apps/tool/.output ./.output
COPY --from=build /work/apps/tool/scripts/engine-admission-policy.mjs /work/apps/tool/scripts/runtime-policy.mjs /work/apps/tool/scripts/production-policy.mjs /work/apps/tool/scripts/production.mjs /work/apps/tool/scripts/production-worker.mjs /work/apps/tool/scripts/production-retention.mjs ./scripts/
USER node
CMD ["node","scripts/production.mjs"]
