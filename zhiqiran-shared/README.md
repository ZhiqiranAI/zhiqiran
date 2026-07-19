# zhiqiran-shared

zhiqiran 的 shared foundational packages。

当前与 AI 指令治理迁移直接相关的正式底座包括：

- `@zhiqiran/skill-runtime`
  - 负责统一 Skill 抽象、生命周期管理、参数校验、模型调用重试与流式执行
  - 原生支持 OpenAI 系列与 Claude 系列模型 Skill 的统一接入
- `@zhiqiran/ai-command-gateway`
  - 负责 `validate / dispatch / dispatchBatch`
  - 负责 policy engine、幂等消费与失败释放
  - 负责统一 gateway audit 事件适配
- `@zhiqiran/component-command-metadata`
  - 负责教学组件命令元数据、边界规则与默认 gateway policy provider
- `@zhiqiran/observability`
  - 负责 logger、metrics、tracing、memory audit logger 与 runtime command audit sink
- `@zhiqiran/runtime-session`
  - 负责 session / event / replay 共享类型、memory 实现与 replay 查询聚合

推荐边界：

- `zhiqiran-shared`：正式治理、审计、幂等、观测、session/event/replay 底座与元数据 provider
- `zhiqiran-components`：组件协议、组件执行、宿主编排、teaching 兼容层与 memory/mock facade
- business layer：唯一正式装配入口，负责上下文透传、shared 能力组合、查询回放与业务存储
