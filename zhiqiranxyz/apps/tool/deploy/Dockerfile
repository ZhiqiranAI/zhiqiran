# Context is zhiqiranxyz. Pass the repository root as the workspace build context.
ARG TOOL_NODE_BASE
FROM ${TOOL_NODE_BASE} AS build
WORKDIR /work
RUN node -e 'if (process.versions.node !== "24.22.1") process.exit(1)'
RUN npm install --global pnpm@11.17.0
COPY --from=workspace tsconfig.base.json /tsconfig.base.json
COPY tsconfig.base.json ./tsconfig.base.json
COPY packages/tool-contracts ./packages/tool-contracts
COPY packages/ai-execution ./packages/ai-execution
COPY packages/prompt-optimizer-adapter ./packages/prompt-optimizer-adapter
COPY apps/tool ./apps/tool
WORKDIR /work/apps/tool
RUN pnpm install --ignore-workspace --frozen-lockfile --ignore-scripts
RUN pnpm exec tsr generate && pnpm exec tsc --noEmit && pnpm exec vite build && pnpm exec vite build --config scripts/worker.config.mjs
FROM ${TOOL_NODE_BASE} AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /work/apps/tool/scripts/runtime-policy.mjs /work/apps/tool/scripts/production-policy.mjs ./scripts/
USER node

FROM runtime AS tool-web
ENV HOST=0.0.0.0 PORT=3040
COPY --from=build /work/apps/tool/.output/public ./.output/public
COPY --from=build /work/apps/tool/.output/server ./.output/server
COPY --from=build /work/apps/tool/scripts/production.mjs ./scripts/production.mjs
EXPOSE 3040
CMD ["node","scripts/production.mjs"]

FROM runtime AS tool-worker
COPY --from=build /work/apps/tool/.output/worker ./.output/worker
COPY --from=build /work/apps/tool/scripts/engine-admission-policy.mjs /work/apps/tool/scripts/production-worker.mjs /work/apps/tool/scripts/production-retention.mjs ./scripts/
CMD ["node","scripts/production-worker.mjs"]
