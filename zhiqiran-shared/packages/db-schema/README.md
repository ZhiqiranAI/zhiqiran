# @zhiqiran/db-schema

维护阿里云 RDS PostgreSQL 的开发阶段初始化 SQL 和种子数据。当前没有已上线数据，不读取旧环境，不创建迁移历史表。

```bash
pnpm --filter @zhiqiran/db-schema db:init --plan
# 从仓库根目录提供绝对 env 路径；只有显式 execute 才连接
pnpm --filter @zhiqiran/db-schema db:init --env-file /absolute/path/to/.env.local --execute
```

`initialization/` 按文件名排序，单次事务执行。工具不登记文件历史，也不自动跳过已执行文件；只适用于新建开发数据库。文件中的 IF NOT EXISTS 不代表升级现有数据结构的保证。不提供隐式清空命令。

业务 SQL 由各域 API 追加；xyz API 额外初始化认证审计表。幂等键最终主键为 `(scope, idempotency_key)`。

后续连接和配置见[环境指南](../../../docs/阿里云RDS-PostgreSQL环境配置指南.md)。真实 RDS 初始化、连接、业务和权限验证均未执行。
