# API migrations

`apps/api/migrations` 仍保留为统一后端 API 工程的应用层迁移根目录，但当前
`zhiqirancom` 已移除历史业务域，因此这里暂时没有可执行的私有 SQL。

## 目录约定

- `apps/`：预留给未来需要重新引入的应用层私有迁移
- `compensations/`：预留给未来的前向补偿 SQL

共享底座迁移仍保留在 `../zhiqiran-shared/packages/db-schema/migrations`，不迁入 `apps/api`。

## 命名建议

- 使用递增前缀，例如 `001_init_tables.sql`
- 一个迁移文件只做一类变更，方便回溯
- 优先追加变更，避免直接改写已执行过的 SQL

## 推荐命令

从 `zhiqirancom` 根目录执行：

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply -- --dry-run

pnpm db:migrations:status:api
pnpm db:migrations:apply:api -- --dry-run
pnpm db:migrations:drill:api
```

## 当前状态

- 当前没有 `apps/api` 私有业务域迁移 scope
- 若后续重新引入新的业务域迁移，需要同步扩展 `apps/api/scripts/migrations/config.ts`
