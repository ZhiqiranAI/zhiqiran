# API migrations

`apps/api/migrations` 用于承载统一后端 API 工程拥有的业务私有数据库迁移。

## 目录约定

- `apps/zhiqishu/`：目录前缀，位于 `apps/api/migrations/apps/zhiqishu/`，承载 `zhiqishu` 业务私有表、索引与约束
- `apps/zhiqiwen/`：目录前缀，位于 `apps/api/migrations/apps/zhiqiwen/`，承载 `zhiqiwen` 业务私有表、索引与约束
- `compensations/zhiqishu/`：`zhiqishu` 发布后的前向补偿 SQL
- `compensations/zhiqiwen/`：`zhiqiwen` 发布后的前向补偿 SQL

共享底座迁移仍保留在 `../zhiqiran-shared/packages/db-schema/migrations`，不迁入 `apps/api`。

## 命名建议

- 使用递增前缀，例如 `001_init_tables.sql`
- 一个迁移文件只做一类变更，方便回溯
- 优先追加变更，避免直接改写已执行过的 SQL

## 推荐命令

从 `zhiqiranai` 根目录执行：

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply -- --dry-run

pnpm db:migrations:status:api -- --scope zhiqishu
pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run
pnpm db:migrations:apply:api -- --scope zhiqishu

pnpm db:migrations:status:api -- --scope zhiqiwen
pnpm db:migrations:apply:api -- --scope zhiqiwen --dry-run

pnpm db:migrations:drill:api -- --scope all
pnpm db:migrations:compensate:api -- --scope zhiqishu --dry-run
```

## 当前状态

- `zhiqishu` 已上线 SQL 文件名保持不变
- `zhiqishu` 迁移 namespace 已收敛为 `@zhiqiran/api/zhiqishu`
- `zhiqishu` 补偿 namespace 已收敛为 `@zhiqiran/api/zhiqishu-compensation`
- `apps/zhiqishu` 不再保留本地迁移脚本，统一通过根目录命令或 `apps/api` 脚本执行
