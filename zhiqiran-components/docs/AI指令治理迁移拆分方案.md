# AI 指令治理迁移拆分方案

## 1. 背景

当前阶段 G2 已在 `zhiqiran-components` 中实现了以下能力：

- AI 指令审核
- 幂等键去重
- 批量执行失败回滚
- 审计日志写入
- 组件宿主中的执行链路编排

这批能力满足了阶段性验证，但从整体架构看，已经出现了“组件仓承接 AI 底层治理逻辑”的趋势，与目标边界不一致：

- `zhiqiran-shared` 应承接 AI 底层、审计落库、幂等存储、通用校验与网关治理
- `zhiqiran-components` 应承接组件协议、组件命令元数据、运行时执行器与组件宿主
- 业务层应编排调用 `zhiqiran-shared` 与 `zhiqiran-components`

因此，G2 后续不应继续在 `zhiqiran-components` 内扩展完整 AI 治理底座，而应执行“保留组件域、下沉平台域、宿主改接口依赖”的拆分迁移。

## 2. 拆分原则

1. 组件如何执行，保留在 `zhiqiran-components`
2. AI 指令能否执行，迁到 `zhiqiran-shared`
3. 审计、幂等、持久化、告警，统一落到 `zhiqiran-shared`
4. `zhiqiran-components` 不直接创建 AI gateway、审计 logger、幂等存储，只依赖接口
5. 业务层统一编排：`shared gateway -> shared audit/idempotency -> components runtime`

## 3. 文件拆分清单

### 3.1 保留在 `zhiqiran-components`

| 当前文件 | 处理动作 | 保留原因 | 备注 |
| --- | --- | --- | --- |
| `zhiqiran-components/packages/core/protocol/src/types/teaching-command.ts` | 保留 | 属于组件命令协议定义 | 继续作为组件侧命令 envelope 基础类型 |
| `zhiqiran-components/packages/core/protocol/src/runtime/validators.ts` | 保留 | 属于协议层 schema 校验 | 仅负责协议合法性，不承接平台审核策略 |
| `zhiqiran-components/packages/runtime/runtime-core/src/types/public-types.ts` | 保留 | 属于组件运行时执行契约 | 面向组件状态执行、回滚结果与事件产出 |
| `zhiqiran-components/packages/runtime/runtime-core/src/runtime/engine.ts` | 保留 | 属于组件命令执行引擎 | 继续负责 state patch、批次回滚、执行结果输出 |
| `zhiqiran-components/packages/runtime/runtime-core/src/runtime/event-mapper.ts` | 保留 | 属于组件运行时事件映射 | 仅生成组件执行事件，不承接审计落库 |
| `zhiqiran-components/packages/runtime/runtime-core/src/runtime/scene-store.ts` | 保留 | 属于组件运行时状态容器 | 可继续保留内存状态实现 |
| `zhiqiran-components/packages/runtime/runtime-core/src/modules/basic-canvas-module.ts` | 保留 | 属于组件运行时适配器 | 组件命令执行逻辑应继续贴近组件仓 |
| `zhiqiran-components/packages/runtime/runtime-core/src/modules/function-algebra-module.ts` | 保留 | 属于组件运行时适配器 | 同上 |
| `zhiqiran-components/packages/runtime/runtime-core/src/modules/geometry-module.ts` | 保留 | 属于组件运行时适配器 | 同上 |

### 3.2 迁到 `zhiqiran-shared`

| 当前文件 | 迁移建议 | 目标归属 | 迁移原因 |
| --- | --- | --- | --- |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/gateway.ts` | 迁移为通用 AI 指令治理入口 | 建议新建 `zhiqiran-shared/packages/ai-command-gateway` | `dispatch`、批量审核、失败释放、审核审计属于平台治理逻辑，不应停留在组件仓 |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/idempotency-store.ts` | 迁移为幂等存储抽象与默认实现 | 建议落到 `zhiqiran-shared/packages/ai-command-gateway`，并接 `db` | 幂等属于通用执行治理能力，后续应接持久化存储，不应仅有组件仓内存实现 |
| `zhiqiran-components/packages/runtime/ai-gateway/src/types/public-types.ts` | 迁移为共享治理契约 | 建议落到 `zhiqiran-shared/packages/ai-command-gateway` | Gateway decision、policy、idempotency contract 属于 AI 底层治理协议 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/audit-logger.ts` | 迁移为 shared 审计 adapter / dev mock | 优先并入 `zhiqiran-shared/packages/observability` 与 `packages/db` | 审计日志最终应统一落到 shared 的告警与 DB 审计体系 |
| `zhiqiran-components/packages/runtime/server-core/src/types/public-types.ts` 中的 `AuditLogger` 相关定义 | 迁移为 shared 审计契约 | 建议落到 `zhiqiran-shared/packages/observability` | 审计接口属于通用基础设施，不应只存在组件仓 |

### 3.3 改为接口依赖，而不是直接实现

| 当前文件 | 调整方式 | 接口依赖目标 | 说明 |
| --- | --- | --- | --- |
| `zhiqiran-components/packages/teaching/component-kit/src/runtime/component-host.ts` | 改为注入 `AiCommandGateway`、`AuditLogger`、`EventBus`、`SessionStore`，不再内部创建默认实现 | 依赖 `zhiqiran-shared` 提供的治理与观测接口 | 组件宿主应只负责编排，不应自己组装 AI 治理底座 |
| `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/validator.ts` | 拆分为“组件命令策略提供者”与“通用审核器”两部分 | 组件侧保留元数据提供接口；审核实现依赖 `zhiqiran-shared` | 当前文件同时包含组件白名单、参数边界和通用审核流程，职责混合，需要拆分 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/server-runtime.ts` | 改为 dev/test 适配器，不再作为正式生产 runtime 组合入口 | 依赖 `zhiqiran-shared` 的正式 runtime context | 该文件可保留为本地演示与测试环境默认实现 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/event-bus.ts` | 保留内存版，但通过接口使用 | 依赖 `zhiqiran-shared` 的事件/回放接口 | 组件仓只保留 mock 或 playground adapter，不承接正式事件基础设施 |
| `zhiqiran-components/packages/runtime/server-core/src/runtime/session-store.ts` | 保留内存版，但通过接口使用 | 依赖 `zhiqiran-shared` 的会话存储接口 | 正式会话存储不应由组件仓维护 |

## 4. 目标分层

### 4.1 `zhiqiran-shared`

- AI model routing / llm adapters / retry / stream
- AI command gateway
- 审计落库与平台告警
- 幂等存储与去重
- 通用 validation / policy engine
- 正式 event/session/audit 适配器

### 4.2 `zhiqiran-components`

- 组件协议
- 组件命令 schema
- 组件命令元数据与边界元数据
- 组件运行时执行器
- 组件宿主与本地 mock adapter

### 4.3 业务层

- 调用 `zhiqiran-shared` 生成或接收 AI 指令
- 调用 `zhiqiran-shared` 执行审核、幂等与审计
- 调用 `zhiqiran-components` 执行组件命令
- 组合课堂态、业务态和回放查询能力

## 5. 迁移步骤建议

### 第一步：先抽接口

- 在 `zhiqiran-shared` 中定义 `AiCommandGateway`、`IdempotencyStore`、`AuditLogger`、`ExecutionContext` 的正式契约
- `zhiqiran-components` 改为依赖这些接口，而不是依赖本地默认实现

### 第二步：再搬实现

- 将 `gateway.ts`、`idempotency-store.ts`、审计相关实现迁到 `zhiqiran-shared`
- `validator.ts` 只留下组件命令矩阵和参数边界元数据

### 第三步：最后收敛宿主

- `component-host.ts` 只接受外部注入的 gateway/runtime/audit/session/event
- `server-core` 保留 memory/mock 版本，供 playground、tests、fixtures 使用

## 6. 阶段 G2 的落地口径

调整后的 G2 不再表述为“在 `zhiqiran-components` 内扩展 AI 审核与幂等底座”，而是：

- 以 `zhiqiran-shared` 为 AI 指令治理底座
- 以 `zhiqiran-components` 为组件命令执行层
- 以业务层为组合编排入口

这能避免后续继续在两个仓库中并行演化 AI 基础设施，减少重复实现和职责漂移。
