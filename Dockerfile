FROM node:22-bookworm-slim AS builder

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY zhiqiranai ./zhiqiranai
COPY zhiqiran-shared ./zhiqiran-shared

# CloudBase 注入环境变量，但当前 zhiqiranai 构建链路还要求实体 .env.local 存在。
RUN cp zhiqiranai/.env.example zhiqiranai/.env.local \
  && pnpm install --frozen-lockfile \
  && pnpm --dir zhiqiranai build:www \
  && test -f zhiqiranai/apps/www/dist/index.html

FROM nginx:1.27-alpine AS runner

COPY --from=builder /app/zhiqiranai/apps/www/dist /usr/share/nginx/html

# SPA 路由回退到 index.html，监听 3000 与 CloudBase 服务端口对齐。
RUN printf 'server {\n  listen 3000;\n  server_name _;\n  root /usr/share/nginx/html;\n  index index.html;\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
