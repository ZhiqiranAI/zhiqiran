# 知其然官网 CloudBase 部署说明

官网使用 Astro 生成静态 HTML、CSS 和 JavaScript。构建产物位于 `zhiqiranai/apps/www/dist`，Nginx 直接提供首页、文档库、课程详情和各级学科页面。

## 云托管配置

在 CloudBase 云托管选择 GitHub 仓库和 Dockerfile 构建方式，使用以下配置。

| 配置项 | 值 |
| --- | --- |
| 目标目录 | `.` |
| Dockerfile | 仓库根目录的 `Dockerfile` |
| 容器服务端口 | `3000` |

构建镜像使用 Node.js 24 和仓库锁文件，执行 `pnpm --dir zhiqiranai build:www`。运行镜像使用 Nginx，从 `/usr/share/nginx/html` 提供静态文件。官网构建和运行均无需环境变量。

## 本地验证

以下命令在仓库根目录执行。

```bash
pnpm install --frozen-lockfile
pnpm --dir zhiqiranai test:www
pnpm --dir zhiqiranai/apps/www preview
```

可在仓库根目录构建并启动部署镜像。

```bash
docker build -t zhiqiran-www .
docker run --rm -p 3000:3000 zhiqiran-www
```

直接打开 `/`、`/learn/`、`/learn/triangle-angle-sum/` 和 `/learn/section/math/system/geometry/san-jiao/`，确认各路由显示对应页面。访问不存在的地址，确认服务返回 HTTP 404 并渲染站点的 404 页面。
