# zhiqishu migrations

`apps/zhiqishu/migrations` 用于承载 `zhiqishu` 业务私有的数据库迁移。

## 命名建议

- 使用递增前缀，例如 `0001_init_tables.sql`
- 一个迁移文件只做一类变更，方便回溯
- 优先追加变更，避免直接改写已执行过的 SQL

## 执行命令

推荐从根目录执行：

```bash
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai migrations:status:zhiqishu
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai migrations:apply:zhiqishu -- --dry-run
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai migrations:apply:zhiqishu
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai migrations:drill:zhiqishu
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai migrations:compensate:zhiqishu -- --dry-run
```

在 `apps/zhiqishu` 子目录中也可继续使用本地命令：

```bash
pnpm migrations:status
pnpm migrations:apply -- --dry-run
pnpm migrations:apply
pnpm migrations:drill
pnpm migrations:compensate -- --dry-run
```

说明：

- `migrations:status` 与 `migrations:drill` 可在未连库时查看迁移文件清单
- `migrations:apply -- --dry-run` 与 `migrations:compensate -- --dry-run` 仍会连接数据库读取迁移状态，但不会真正写入数据库

## 默认行为

- 默认目录：`apps/zhiqishu/migrations`
- 默认命名空间：`@zhiqiranai/zhiqishu`
- 默认读取：`DATABASE_URL`
- 补偿目录：`apps/zhiqishu/migrations/compensations`
- 补偿命名空间：`@zhiqiranai/zhiqishu-compensation`

如果需要覆盖默认值，可追加以下参数：

```bash
pnpm migrations:status -- --database-url postgresql://...
pnpm migrations:apply -- --dir ./migrations --namespace @zhiqiranai/zhiqishu
```
