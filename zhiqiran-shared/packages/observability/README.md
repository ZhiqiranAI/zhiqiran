# @zhiqiran/observability

shared 层的观测与审计能力集合。

## 当前职责

- `logger`：通用日志接口与默认 logger 适配
- `metrics`：轻量指标接口
- `tracing`：链路追踪上下文工具
- `audit`：平台告警与审计辅助能力
- `memory-audit-logger`：demo/test 场景的内存审计实现
- `runtime-command-audit`：把 gateway audit 事件落到 DB 并触发平台告警

## 导出入口

- 根入口 `@zhiqiran/observability` 已统一导出全部正式能力
- 旧子路径如 `@zhiqiran/observability/runtime-command-audit` 继续保留兼容

## 使用建议

- 浏览器或 demo/test 场景优先使用 `createMemoryAuditLogger()`
- 服务端持久化审计链路使用 `createRuntimeCommandAuditSink()`
- 业务层应在装配 `@zhiqiran/ai-command-gateway` 时明确选择审计实现

## 边界说明

- 该包负责观测与审计，不负责命令校验与幂等决策
- `runtime-command-audit` 依赖 DB repository，属于 server-side 能力
- 组件域宿主不应直接把该包当作 runtime/session 底座使用
