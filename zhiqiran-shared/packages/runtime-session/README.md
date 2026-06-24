# @zhiqiran/runtime-session

shared 层的教学 runtime session、event 与 replay 底座。

## 当前职责

- 提供 `SessionStore` / `EventBus` / `AuditLogger` 相关共享类型
- 提供 memory 版 `sessionStore`、`eventBus` 与组合 runtime
- 提供 `queryTeachingReplayRecord()` 与 `replayTeachingRecord()`
- 负责 timeline 与 learning summary 聚合

## 核心导出

- `createMemorySessionStore()`
- `createMemoryEventBus()`
- `createMemoryTeachingRuntime()`
- `queryTeachingReplayRecord()`
- `replayTeachingRecord()`

## 使用建议

- 业务层可直接基于该包装配 session/event/replay 查询能力
- `@zhiqiran/server-core` 当前仅作为 `runtime-session` 的兼容 facade 与 memory adapter 入口
- 若需要持久化版 store，可在业务层保留相同契约后替换 memory 实现

## 边界说明

- 该包负责 session/event/replay 底座，不负责 teaching command 校验
- 命令治理仍由 `@zhiqiran/ai-command-gateway` 与 `@zhiqiran/component-command-metadata` 负责
- 审计 sink 与平台观测能力仍由 `@zhiqiran/observability` 负责
