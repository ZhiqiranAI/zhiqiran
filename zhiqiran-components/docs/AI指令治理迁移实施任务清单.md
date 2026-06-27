# AI 指令治理迁移实施任务清单

## 1. 文档用途

本文档是 [AI指令治理迁移拆分方案](file:///Users/anray/Documents/project/zhiqiran/zhiqiran-packages/docs/AI指令治理迁移拆分方案.md) 的执行版任务清单，目标是把“AI 指令审核、幂等、审计、回滚治理”从 `zhiqiran-components` 中收敛出来，下沉到 `zhiqiran-shared`，同时保持组件运行时与宿主能力可持续演进。

建议按阶段执行，每完成一个阶段就做一次阶段验收，不建议跨阶段并行推进。

## 2. 执行总目标

- `zhiqiran-shared` 成为唯一正式 AI 指令治理底座
- `zhiqiran-components` 只保留组件协议、命令元数据、执行器、宿主与 mock adapter
- 业务层统一编排 `shared gateway -> shared audit/idempotency -> components runtime`
- 本地 demo、playground、runtime 测试、业务联调测试全部通过

## 3. 执行规则

- 先抽接口，再搬实现，最后切业务接入与清理旧实现
- `components` 不再内部创建正式 `gateway / audit / session / event` 实现
- `shared` 的治理能力必须可独立完成 `validate / dispatch / dispatchBatch`
- `runtime-core` 不能依赖 `shared` 的 AI 实现细节
- playground、tests、fixtures 必须始终保留可用的 memory/mock 运行方式

## 4. 阶段总览

| 阶段 | 目标 | 完成标志 |
| --- | --- | --- |
| Phase 0 | 对齐边界与改造范围 | 包归属、接口边界、文件动作清单确认 |
| Phase 1 | 建立 `shared` 正式契约 | `AiCommandGateway`、`IdempotencyStore`、`AuditLogger` 等接口稳定导出 |
| Phase 2 | 迁移 `shared` 正式实现 | gateway、幂等、审计能力在 `shared` 可独立运行 |
| Phase 3 | 改造 `components` 依赖方式 | 宿主与 server-core 改为注入式 / memory adapter 模式 |
| Phase 4 | 完成业务层接入 | 业务层只经由 `shared gateway` 调用组件执行器 |
| Phase 5 | 回归与清理收口 | 全链路回归通过，旧正式实现降级或删除 |

## 5. 主任务清单

### Phase 0：边界确认

**执行目标**

- 明确哪些能力保留在 `components`
- 明确哪些能力下沉到 `shared`
- 锁定迁移文件、保留文件、降级文件

**任务清单**

- [ ] 确认 `shared` 承接 AI 指令治理、审计、幂等、事件与会话基础设施
- [ ] 确认 `components` 仅承接协议、组件命令元数据、执行器、宿主和 mock adapter
- [ ] 确认业务层是唯一编排入口，不允许直接绕过 `shared gateway`
- [ ] 确认本次迁移的目标包名、导出入口、依赖方向
- [ ] 确认各阶段负责人、排期和回归窗口

**阶段产出**

- 边界无争议
- 后续阶段可按清单直接执行

### Phase 1：先抽 `shared` 正式契约

**执行目标**

- 先把治理接口从实现中抽离
- 让 `components` 先依赖接口，再迁移正式实现

**待建包**

| 优先级 | 建议包名 | 目标职责 | 主要输出 |
| --- | --- | --- | --- |
| P0 | `zhiqiran-shared/packages/ai-command-gateway` | AI 指令审核、批量放行、幂等消费、失败释放、治理结果输出 | `AiCommandGateway`、`GatewayDecision`、`GatewayPolicy` |
| P0 | `zhiqiran-shared/packages/runtime-observability` 或并入 `observability` | AI 指令治理相关审计接口、事件记录接口、默认 logger adapter | `AuditLogger`、`EventRecorder`、`ExecutionTrace` |
| P1 | `zhiqiran-shared/packages/runtime-session` 或并入 `db` / `observability` | 会话存储、事件回放、课堂 timeline 查询接口 | `SessionStore`、`EventStore`、Replay API |
| P1 | `zhiqiran-shared/packages/component-command-metadata` | 组件命令元数据注册接口，供 gateway 读取 | `CommandMetadataProvider`、`BoundaryRuleProvider` |

**任务清单**

- [x] 在 `shared` 新建 `ai-command-gateway` 包
- [x] 定义 `AiCommandGateway` 正式接口
- [x] 定义 `IdempotencyStore` 正式接口
- [x] 定义 `AuditLogger` 正式接口
- [x] 定义 `SessionStore`、`EventStore` 或等价接口
- [x] 定义 `ExecutionContext`、request/session 透传上下文
- [x] 输出统一的 package export 入口
- [x] 让 `components` 宿主和 server-core 先改成依赖接口

**阶段验收**

- [x] `components` 编译期只依赖接口，不依赖 `shared` 内部实现
- [x] 接口命名、入参、出参能支撑后续迁移
- 验收记录：`pnpm --filter @zhiqiran/ai-command-gateway build`
- 验收记录：`pnpm exec turbo run build --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit --filter=@zhiqiran/course-config`
- 验收记录：`pnpm --filter @zhiqiran/ai-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/server-core test`
- 验收记录：`pnpm --filter @zhiqiran/component-kit test`
- 验收记录：`pnpm --filter @zhiqiran/course-config test`

### Phase 2：迁移 `shared` 正式实现

**执行目标**

- 将 AI 指令治理正式实现收口到 `shared`
- 保证 `shared` 可独立完成审核、幂等与审计

**待迁文件**

| 当前文件 | 迁移目标 | 动作 | 说明 |
| --- | --- | --- | --- |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/gateway.ts` | `zhiqiran-shared/packages/ai-command-gateway/src/runtime/gateway.ts` | 整体迁移并重命名 import 依赖 | 成为统一 AI 指令治理入口 |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/idempotency-store.ts` | `zhiqiran-shared/packages/ai-command-gateway/src/runtime/idempotency-store.ts` | 整体迁移 | 保留 memory 版，同时新增 DB-backed 实现 |
| `zhiqiran-components/packages/runtime/ai-gateway/src/types/public-types.ts` | `zhiqiran-shared/packages/ai-command-gateway/src/types/public-types.ts` | 整体迁移后裁剪 | 契约统一归 shared |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/audit-logger.ts` | `zhiqiran-shared/packages/observability` | 拆分迁移 | 组件仓保留 mock 版，正式版收口到 shared |
| `zhiqiran-components/packages/runtime/server-core/src/types/public-types.ts` 中审计相关类型 | `zhiqiran-shared/packages/observability` | 迁移类型定义 | 避免组件仓持有底层审计契约 |

**待新增文件**

| 建议文件 | 目标 | 备注 |
| --- | --- | --- |
| `zhiqiran-shared/packages/ai-command-gateway/src/runtime/policy-engine.ts` | 审核规则求值器 | 解耦 gateway 与具体组件规则 |
| `zhiqiran-shared/packages/ai-command-gateway/src/runtime/dispatch-batch.ts` | 批量调度与失败释放逻辑 | 避免逻辑继续堆在单文件 |
| `zhiqiran-shared/packages/ai-command-gateway/src/runtime/db-idempotency-store.ts` | 持久化幂等实现 | 依赖 `db` 或 `db-schema` |
| `zhiqiran-shared/packages/ai-command-gateway/src/runtime/audit-adapter.ts` | 审核动作审计适配器 | 对接 `observability` / `db` |
| `zhiqiran-shared/packages/observability/src/runtime-command-audit.ts` | 统一 AI 指令审计动作封装 | 对齐业务层的 request/session 维度 |

**任务清单**

- [x] 迁移 `gateway / idempotency / types` 到 `shared`
- [x] 抽出组件无关的审核流程，形成通用治理入口
- [x] 拆出 `policy-engine.ts`
- [x] 拆出 `dispatch-batch.ts`
- [x] 为幂等存储补齐 memory 版和 DB 版双实现
- [x] 接入 shared 审计链路，至少支持审计日志和失败告警
- [x] 输出稳定对外导出入口，供业务层和 `components` 调用

**阶段验收**

- [x] `shared` 能独立完成 `validate / dispatch / dispatchBatch`
- [x] `dispatch` 成功后消费幂等键
- [x] `dispatch` 失败后释放幂等键
- [x] 审核拒绝、执行失败、重复命令都能产出统一审计记录
- [x] `shared` 不依赖 `zhiqiran-components` 的宿主实现
- 验收记录：`pnpm --filter @zhiqiran/ai-command-gateway build`
- 验收记录：`pnpm --filter @zhiqiran/observability build`
- 验收记录：`pnpm --filter @zhiqiran/ai-command-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/observability test`
- 验收记录：`pnpm exec turbo run build --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit --filter=@zhiqiran/course-config`
- 验收记录：`pnpm --filter @zhiqiran/ai-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/component-kit test`

### Phase 3：改造 `components`

**执行目标**

- 让 `components` 只保留组件域逻辑
- 让宿主与 server-core 改为接口依赖和 memory/mock 适配器模式

**待删除或降级为 dev/mock 的文件**

| 当前文件 | 处理动作 | 目标状态 |
| --- | --- | --- |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/gateway.ts` | 删除正式实现，替换为 shared re-export 或兼容包装层 | 不再承载正式 gateway 逻辑 |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/idempotency-store.ts` | 删除正式实现 | 仅在测试夹具中保留 mock |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/audit-logger.ts` | 降级为 memory/mock logger | 不再承担正式审计底座 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/server-runtime.ts` | 降级为 demo/test runtime factory | 不再作为生产组合入口 |

**待改造文件**

| 当前文件 | 改造动作 | 改造结果 |
| --- | --- | --- |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/validator.ts` | 拆出组件命令元数据提供逻辑 | 组件仓只保留命令边界元数据，不保留通用审核实现 |
| `zhiqiran-components/packages/teaching/component-kit/src/runtime/component-host.ts` | 改为完全依赖外部注入的 gateway / audit / session / event | 宿主只负责编排组件执行链 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/event-bus.ts` | 改为 memory adapter | 通过 shared 接口消费，不再定义正式平台边界 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/session-store.ts` | 改为 memory adapter | 同上 |
| `zhiqiran-components/packages/runtime/server-core/src/types/public-types.ts` | 去掉底层审计主定义，保留 mock/test 所需最小接口 | 避免契约漂移 |

**保留不动的文件**

| 当前文件 | 保留原因 |
| --- | --- |
| `zhiqiran-components/packages/runtime/runtime-core/src/runtime/engine.ts` | 组件命令执行引擎，属于组件域 |
| `zhiqiran-components/packages/runtime/runtime-core/src/runtime/event-mapper.ts` | 组件执行事件映射，属于组件域 |
| `zhiqiran-components/packages/runtime/runtime-core/src/runtime/scene-store.ts` | 组件运行时状态容器 |
| `zhiqiran-components/packages/runtime/runtime-core/src/modules/*` | 具体组件运行时适配器应贴近组件仓 |
| `zhiqiran-components/packages/core/protocol/src/types/*` | 组件协议定义仍归组件仓维护 |
| `zhiqiran-components/packages/core/protocol/src/runtime/validators.ts` | 属于协议层 schema 校验，仅负责协议合法性，不承接平台审核策略 |
| `zhiqiran-components/packages/runtime/runtime-core/src/types/public-types.ts` | 属于组件运行时执行契约，面向组件状态执行、回滚结果与事件产出 |

**任务清单**

- [x] 将 `component-host.ts` 改成构造参数注入模式
- [x] 将 `validator.ts` 改造成纯组件命令元数据 provider
- [x] 删除或降级 `ai-gateway` 本地正式实现，替换为 shared 兼容层
- [x] 将 `server-core` 改为 demo/test memory adapter 层
- [x] 确保 `runtime-core` 与 `shared` AI 实现细节解耦
- [x] 保证 playground / tests / fixtures 仍可通过 memory adapter 本地运行

**阶段验收**

- [x] 组件宿主不再自己创建正式 `gateway / audit / session / event` 实现
- [x] `runtime-core` 仍能成功执行并产出执行事件
- [x] `runtime-core` 失败时仍能整批回滚
- [x] `component-host` 改为注入模式后行为不回退
- 验收记录：`pnpm exec turbo run build --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit --filter=@zhiqiran/course-config`
- 验收记录：`pnpm --filter @zhiqiran/ai-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/server-core test`
- 验收记录：`pnpm --filter @zhiqiran/component-kit test`
- 验收记录：`pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`

### Phase 4：业务层接入

**执行目标**

- 让业务层成为唯一正式装配入口
- 固化统一调用链与上下文透传方式

**推荐接入顺序**

1. 先接 `zhiqiran-shared` 的 `AiCommandGateway`
2. 再接 `zhiqiran-shared` 的审计、幂等、事件、会话接口
3. 然后注册 `zhiqiran-components` 输出的组件命令元数据
4. 最后调用 `zhiqiran-components/runtime-core` 执行命令

**推荐调用链**

1. AI 或教师端产出 `TeachingCommandEnvelope`
2. 业务层调用 `shared gateway.validate / dispatchBatch`
3. `shared gateway` 读取组件命令元数据并执行审核
4. 审核通过后，业务层调用 `components runtime-core` 执行批量命令
5. 执行结果、失败原因、回滚事件写入 shared 审计与事件链路
6. 业务层按 session / lesson / request 查询回放与课堂轨迹

**任务清单**

- [x] 建立 shared gateway 的应用层装配入口
- [x] 建立组件命令元数据注册表
- [x] 业务层切换为只调用 `shared gateway`
- [x] 接入 requestId / lessonId / userId 统一透传
- [x] 接入课堂 session / replay 查询接口
- [x] 验证业务层不再直接绕过审核调用组件运行时

**阶段验收**

- [x] 业务层只调用 `shared gateway`，不直调组件执行器
- [x] lesson / session / request 维度能串起完整日志链路
- [x] 非法指令不会进入组件执行器
- [x] 执行失败后允许安全重试
- 验收记录：`pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`
- 验收记录：`pnpm --filter @zhiqiran/ai-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/server-core test`
- 验收记录：`pnpm --filter @zhiqiran/component-kit test`

### Phase 5：回归与清理收口

**执行目标**

- 跑通所有关键回归
- 删除或降级旧正式实现
- 固化文档和接入说明

**回归任务清单**

- [x] 单元测试：gateway 审核、幂等、失败释放、policy engine
- [x] 单元测试：runtime-core 执行成功、失败回滚
- [x] 单元测试：component metadata provider 输出正确
- [x] 集成测试：shared gateway + components runtime 联调
- [x] 集成测试：business layer request -> audit -> replay 全链路
- [x] 回归测试：playground、本地 demo、题型宿主不回退

**清理任务清单**

- [x] 删除 `components` 中不再需要的正式实现
- [x] 将 `server-core` 明确降级为 demo/test runtime 组合层
- [x] 更新规划文档、README、接入说明
- [x] 将 G2 与 G3 的接口边界在文档层固定下来

**阶段验收**

- [x] 本地 demo、playground、runtime 测试、业务联调测试全部通过
- [x] `shared` 成为唯一正式 AI 指令治理底座
- [x] `components` 只保留组件域能力与 mock adapter
- 验收记录：`pnpm --filter @zhiqiran/ai-command-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/observability test`
- 验收记录：`pnpm --filter @zhiqiran/runtime-core test`
- 验收记录：`pnpm --filter @zhiqiran/ai-gateway test`
- 验收记录：`pnpm --filter @zhiqiran/server-core test`
- 验收记录：`pnpm --filter @zhiqiran/component-kit test`
- 验收记录：`pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`
- 验收记录：`pnpm --filter @zhiqiran/ai-command-gateway build`
- 验收记录：`pnpm --filter @zhiqiran/observability build`
- 验收记录：`pnpm exec turbo run build --filter=@zhiqiran/runtime-core --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit --filter=@zhiqiran/course-config`

## 6. 阶段完成判定

### Phase 1 完成判定

- `shared` 契约已稳定导出
- `components` 已改为接口依赖

### Phase 2 完成判定

- `shared gateway` 能独立审核、分发、幂等消费、失败释放、写审计

### Phase 3 完成判定

- `components` 宿主、validator、server-core 已完成职责收敛

### Phase 4 完成判定

- 业务层已切换到统一装配和统一调用链

### Phase 5 完成判定

- 所有关键回归通过
- 旧正式实现已删除、降级或兼容封装完成

## 7. 最终完成判定

当满足以下条件时，可认为迁移拆分完成：

- `shared` 成为唯一正式 AI 指令治理底座
- `components` 只保留组件命令协议、元数据、执行器、宿主与 mock adapter
- 业务层统一编排 `shared + components`
- 本地 demo、playground、runtime 测试、业务联调测试全部通过
