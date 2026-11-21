FROM node:24-bookworm-slim AS builder

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY zhiqiranai/package.json ./zhiqiranai/package.json
COPY zhiqiranai/scripts ./zhiqiranai/scripts
COPY zhiqiranai/apps/www ./zhiqiranai/apps/www

RUN pnpm --filter './zhiqiranai/apps/www' install --frozen-lockfile \
  && pnpm --dir zhiqiranai build:www \
  && test -f zhiqiranai/apps/www/dist/index.html

FROM nginx:1.27-alpine AS runner

COPY --from=builder /app/zhiqiranai/apps/www/dist /usr/share/nginx/html

# 直接提供 Astro 生成的各级静态页面，并为不存在的地址返回站点的 404 页面。
RUN printf 'server {\n  listen 3000;\n  server_name _;\n  root /usr/share/nginx/html;\n  index index.html;\n  error_page 404 /404.html;\n  location / {\n    try_files $uri $uri/ =404;\n  }\n}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
