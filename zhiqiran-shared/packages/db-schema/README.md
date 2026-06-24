# @zhiqiran/db-schema

shared 层数据库 schema、迁移与种子数据入口。

## 常用命令

```bash
pnpm --filter @zhiqiran/db-schema migrations:status -- --dry-run
pnpm --filter @zhiqiran/db-schema migrations:apply -- --database-url "$DATABASE_URL"
```

也可以直接通过 `DATABASE_URL` 配合包脚本执行默认迁移目录中的 SQL 文件。

## AI Command Idempotency Scope Migration

`0012_ai_command_idempotency_scope_pk.sql` 将 `public.ai_command_idempotency_keys` 的唯一性语义从单列 `idempotency_key` 升级为复合主键 `(scope, idempotency_key)`：

- 删除旧的单列主键约束
- 新增 `(scope, idempotency_key)` 主键
- 新增 `idx_ai_command_idempotency_keys_scope_expires_at`

应用这条 migration 后：

- 相同 `idempotencyKey` 可以在不同 `scope` 下并存
- `scope` 成为真正的幂等隔离维度
- 上层 `@zhiqiran/db` repository 与 `@zhiqiran/ai-command-gateway` 的 DB-backed store 才能与 schema 语义保持一致

## 上线注意事项

- 先执行 `migrations:status` 确认 `0012_ai_command_idempotency_scope_pk.sql` 处于 pending
- 再执行 `migrations:apply` 把新主键语义落库
- 若线上已经存在依赖“全局唯一 idempotencyKey”假设的调用方，需要在切换前确认其 `scope` 传递策略
