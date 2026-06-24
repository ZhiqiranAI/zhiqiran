# 双项目数据库接入规范

## 适用范围

- `zhiqiranai`
- `ideatone`

共享层仅复用 schema、migration 和 Repository，不共享实际数据库实例。

## 连接分层

- 业务连接：`DATABASE_URL`
- 管理连接：`DIRECT_DATABASE_URL`
- 默认池大小：`CLOUDBASE_PG_POOL_MAX=5`
- 默认禁用 prepare：`CLOUDBASE_PG_PREPARE=false`

## 推荐环境变量

```bash
DATABASE_URL=postgres://user:password@host:5432/app_db
DIRECT_DATABASE_URL=postgres://user:password@host:5432/app_db
CLOUDBASE_PG_POOL_MAX=5
CLOUDBASE_PG_IDLE_TIMEOUT_MS=30000
CLOUDBASE_PG_CONNECT_TIMEOUT_MS=10000
CLOUDBASE_PG_QUERY_TIMEOUT_MS=15000
CLOUDBASE_PG_PREPARE=false
```

## 接入步骤

1. 在项目中安装并接入 `@zhiqiran/cloudbase`、`@zhiqiran/db-schema`、`@zhiqiran/db`
2. 为每个项目配置独立的 `DATABASE_URL` / `DIRECT_DATABASE_URL`
3. 执行 `pnpm --filter @zhiqiranai/core migrations:apply` 或对应项目自己的迁移命令
4. 通过共享 `RepositoryAccessContext` 接入仓储访问

## 隔离要求

- `zhiqiranai` 与 `ideatone` 必须连接不同数据库或不同实例
- migration namespace 可按项目覆盖，避免历史记录冲突
- 管理连接仅用于 migration、状态检查和修复任务
