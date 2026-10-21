# @zhiqiran/ai-command-gateway

shared 层的 AI 指令治理入口，负责校验、分发、幂等消费与审计适配。

## 当前职责

- 提供 `validate / dispatch / dispatchBatch`
- 提供 memory / DB-backed idempotency store
- 统一接入 `auditLogger` 与 `gatewayAuditSink`

## DB-backed Idempotency Scope

`createDbIdempotencyStore()` 的 `scope` 现在对应数据库中的真正隔离维度，而不是仅用于查询过滤：

```ts
import { createDbIdempotencyStore } from "@zhiqiran/ai-command-gateway";

const lessonScopedStore = createDbIdempotencyStore({
  scope: "lesson-42",
});
```

- `scope=lesson-42, idempotencyKey=same-key` 与 `scope=lesson-99, idempotencyKey=same-key` 可以同时存在
- `forget()`、`hydrate()`、`purgeExpired()` 都只作用于当前 store 配置的 `scope`
- 未传 `scope` 时默认使用 `default`

如果业务需要按 lesson、session、tenant 或应用实例隔离幂等键，应在装配 store 时显式提供稳定的 `scope`。

## 注意事项

- 该语义由 `@zhiqiran/db-schema/initialization/0011_ai_command_idempotency.sql` 在新库直接定义，不依赖增量迁移或执行历史表
- 若线上数据库尚未执行这条 migration，不能假设不同 `scope` 下的同名幂等键可并存
