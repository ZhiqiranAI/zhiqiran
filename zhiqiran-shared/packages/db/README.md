# @zhiqiran/db

shared 层的数据库访问与 repository 集合。

## 当前职责

- 提供共享查询、schema 片段与 RLS policy 辅助
- 提供业务 repository，包括 `audit_logs` 与 `ai_command_idempotency_keys`
- 为上层治理能力提供持久化访问入口

## AI Command Idempotency

`ai_command_idempotency_keys` 当前已升级为以 `scope + idempotencyKey` 作为真正唯一键的语义：

- 同一个 `idempotencyKey` 可以在不同 `scope` 下并存
- `upsertAiCommandIdempotencyRecord()` 的冲突目标是 `(scope, idempotency_key)`
- `deleteAiCommandIdempotencyRecord()` 也必须按 `scope + idempotencyKey` 删除
- 未显式传入 `scope` 时，repository 仍回落到 `default`

这意味着 `scope` 不再只是查询标签，而是正式的隔离维度。业务层若希望在 lesson、session、tenant 等维度隔离幂等键，必须在写入和删除时保持同一 `scope`。

## 相关导出

- `@zhiqiran/db/repositories/ai-command-idempotency-repository`
- `@zhiqiran/db/repositories/audit-logs-repository`
- `@zhiqiran/db/repositories`

## 迁移要求

启用复合主键语义前，需要先应用 `@zhiqiran/db-schema` 中的 `0012_ai_command_idempotency_scope_pk.sql`。
