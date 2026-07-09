# @zhiqiran/api

知其然统一后端 API 工程。

## 目标

- 以 `TanStack Start + TanStack Router + Nitro + Vite` 作为运行时底座
- 以 `Server Routes` 作为统一后端 API 主体
- 统一承接 `auth`、`uploads`、`users` 等接口入口
- 复用 `@zhiqiran/*` 共享包完成鉴权、数据库、审计、上传与导出能力

## 本地开发

先在 `zhiqirancom` 根目录准备统一环境文件：

```bash
cp /Users/anray/Documents/project/zhiqiran/zhiqirancom/.env.example /Users/anray/Documents/project/zhiqiran/zhiqirancom/.env.local
```

`apps/api` 会直接读取根目录环境文件，不再维护独立 `.env.example`。

```bash
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api install
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api dev
```

## 数据库迁移

当前 `apps/api` 已移除历史业务域的应用层迁移目录，暂不承载私有业务 SQL。

共享底座迁移仍保留在 `../zhiqiran-shared/packages/db-schema/migrations`。

推荐从 `zhiqirancom` 根目录执行：

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply -- --dry-run
pnpm db:migrations:status:api
pnpm db:migrations:apply:api -- --dry-run
pnpm db:migrations:drill:api
```

## 关键文档

- `../docs/core-migrations.md`
- `../docs/database-migration-governance.md`
