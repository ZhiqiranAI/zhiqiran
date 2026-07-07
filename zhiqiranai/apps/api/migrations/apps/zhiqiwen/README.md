# zhiqiwen migrations

`apps/api/migrations/apps/zhiqiwen` 用于承载 `zhiqiwen` 业务私有的数据库迁移。

当前目录先作为统一迁移边界占位，待 `zhiqiwen` 业务表结构冻结后再补齐正式 SQL。

## 约定

- 文件名使用递增前缀，例如 `001_zhiqiwen_sessions.sql`
- 一条迁移只处理一类 schema 变更
- 已执行过的 SQL 仅允许追加，不允许改写
