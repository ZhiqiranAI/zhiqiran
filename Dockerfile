FROM node:22-bookworm-slim AS builder

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY zhiqiranai ./zhiqiranai
COPY zhiqiran-shared ./zhiqiran-shared

# CloudBase 注入环境变量，但当前 zhiqiranai 构建链路还要求实体 .env.local 存在。
RUN cp zhiqiranai/.env.example zhiqiranai/.env.local \
  && pnpm install --frozen-lockfile \
  && pnpm --dir zhiqiranai build:www \
  && test -f zhiqiranai/apps/www/.output/server/index.mjs

FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

COPY --from=builder /app/zhiqiranai/apps/www/.output /app/zhiqiranai/apps/www/.output

EXPOSE 3000

CMD ["node", "zhiqiranai/apps/www/.output/server/index.mjs"]
