# AI 指令治理迁移整改执行方案

> 2026-10-21 数据库口径更新：以下历史整改记录保留原始文件名和当时结果。当前平台处于开发阶段，统一使用阿里云 RDS PostgreSQL 新库；幂等复合主键由 `zhiqiran-shared/packages/db-schema/initialization/0011_ai_command_idempotency.sql` 直接定义，不执行旧库增量迁移，不登记迁移历史。本次未购买或验证 RDS。

## 1. 文档目的

本文档基于以下两项输入形成：

- [AI 指令治理迁移实施任务清单](file:///Users/anray/Documents/project/zhiqiran/zhiqiran-packages/docs/AI指令治理迁移实施任务清单.md)
- 对 `zhiqiran-components` 与 `zhiqiran-shared` 的迁移合规性核查结论

当前迁移结果可判定为“主体已完成、收口未完成”。因此本文档目标不是重复迁移方案，而是将核查中发现的未完成项整理为一份可执行、可验收、可关闭的整改清单，用于推动以下目标落地：

- 补齐 `shared` 作为唯一正式 AI 指令治理底座的缺口
- 彻底收敛 `components` 与 `shared` 的职责边界
- 形成可支持旧仓 `zhiqiran-packages` 移除的最终整改路径

## 2. 当前整改结论

### 2.1 总体判断

- `zhiqiran-components` 与 `zhiqiran-shared` 已承接大部分非 UI 业务能力
- AI 指令治理主干链路已可运行，关键 build/test 已具备通过条件
- 但仍存在影响最终收口的关键缺口，暂不满足“100% 完成落地”
- 因此 `zhiqiran-packages` 目前不具备完全移除条件

### 2.2 本次整改范围

本次整改仅覆盖与“AI 指令治理迁移完成判定”直接相关的问题，不包含以下内容：

- 纯 UI、渲染、图形编辑相关能力迁移
- 非本轮迁移范围内的命名优化和目录美化
- 对业务产品流程本身的新增能力扩展

## 3. 整改优先级说明

| 优先级 | 定义 | 处理要求 |
| --- | --- | --- |
| P0 | 会直接影响治理链路正确性、审计关联、最终收口判定 | 必须优先整改并单独验收 |
| P1 | 会影响职责边界、可维护性、替换旧仓能力 | 紧随 P0 处理 |
| P2 | 不阻断主流程，但会影响统一导出、覆盖率和长期维护 | 可在主链路修复后收口 |

## 4. 整改清单

### 4.1 P0：修复 `sessionId` 错绑为 `commandId`

**问题说明**

当前多处 `describeTeachingCommand()` 将 `sessionId` 填写为 `command.commandId`。这会造成：

- 审计日志中的 `sessionId` 被错误污染
- runtime command audit 关联链路错误
- 按 session 聚合的 replay / trace / audit 查询结果不可靠

**整改目标**

- `sessionId` 只能来自真实会话上下文
- 禁止任何兼容层用 `commandId` 冒充 `sessionId`
- shared 审计链路只消费真实上下文中的 `sessionId`

**对应修改文件**

- `zhiqiran-components/packages/runtime/ai-gateway/src/runtime/gateway.ts`
- `zhiqiran-components/packages/teaching/component-kit/src/memory.ts`
- `zhiqiran-components/demos/playground/src/application-runtime.ts`
- `zhiqiran-shared/packages/ai-command-gateway/runtime/audit-adapter.ts`
- `zhiqiran-shared/packages/observability/runtime-command-audit.ts`

**执行动作**

1. 统一梳理所有 `describeTeachingCommand()` 的来源与调用点
2. 删除 `sessionId: command.commandId` 这类伪造映射
3. 为 command descriptor 增加显式的会话字段传入策略
4. 审计适配器中禁止把 `descriptor.commandId` 回退成 `sessionId`
5. playground 示例中同步改为真实 session 装配方式，避免 demo 持续输出错误示例

**验收标准**

- 审计记录中的 `sessionId` 与真实 session 一致
- 同一 session 下多条命令具备统一 session 关联键
- 不再存在任何 `sessionId = commandId` 的代码
- 相关单元测试覆盖成功、失败、重复命令三类治理路径

### 4.2 P0：补齐 request / lesson / user 上下文透传

**问题说明**

当前 replay 查询接口虽然支持 `requestId / lessonId / userId` 维度过滤，但默认 host/runtime 链路并未稳定透传这些字段，导致：

- 查询接口“能查”，但基础数据“未必有”
- lesson / session / request 全链路追踪不稳定
- Phase 4 中要求的统一上下文串联没有完全闭环

**整改目标**

- 在默认运行链路中统一透传 `requestId / lessonId / userId`
- 统一写入 session metadata、runtime event payload、audit context
- 保证 replay、audit、teaching records 查询使用同一套上下文来源

**对应修改文件**

- `zhiqiran-components/packages/teaching/component-kit/src/types/public-types.ts`
- `zhiqiran-components/packages/teaching/component-kit/src/runtime/component-host.ts`
- `zhiqiran-components/packages/runtime/runtime-core/src/types/public-types.ts`
- `zhiqiran-components/packages/runtime/runtime-core/src/runtime/event-mapper.ts`
- `zhiqiran-components/packages/runtime/server-core/src/runtime/teaching-records.ts`
- `zhiqiran-components/demos/playground/src/application-runtime.ts`

**执行动作**

1. 在 host 依赖与执行上下文中补齐 `requestId / lessonId / userId`
2. 扩展 runtime event context 与 event mapper，保证事件天然带有业务上下文
3. teaching records 查询统一改为读取规范化字段，不依赖业务层额外手工补值
4. playground / fixtures / tests 同步调整为标准透传样式

**验收标准**

- replay 可稳定按 `requestId / lessonId / userId` 查询
- 审计与事件记录中的业务上下文字段一致
- 非 playground 业务装配场景下也能拿到完整链路数据
- 集成测试覆盖 request -> gateway -> runtime -> audit -> replay 全链路

### 4.3 P1：将 `component-host` 从 `ServerRuntime` 聚合对象中解耦

**问题说明**

当前 `component-host` 仍显式依赖 `ServerRuntime` 聚合对象，并暴露 `getServerRuntime()`。这与任务清单中“宿主改为完全依赖外部注入的 gateway / audit / session / event”不一致，问题包括：

- 宿主边界仍耦合 `server-core` 的具体形态
- 影响 `components` 与 `shared` 的职责收敛
- 不利于后续业务层直接装配 shared 正式实现

**整改目标**

- `component-host` 只依赖抽象接口，不依赖 `ServerRuntime` 聚合对象
- host 自身不感知 `server-core` 的组合结构
- memory/demo 装配能力下沉到工厂或 helper，不暴露到正式 host 契约

**对应修改文件**

- `zhiqiran-components/packages/teaching/component-kit/src/types/public-types.ts`
- `zhiqiran-components/packages/teaching/component-kit/src/runtime/component-host.ts`
- `zhiqiran-components/packages/teaching/component-kit/src/memory.ts`
- `zhiqiran-components/packages/runtime/server-core/src/types/public-types.ts`

**执行动作**

1. 将 `TeachingComponentHostDependencies` 拆解为独立的 `gateway / auditLogger / eventStore / sessionStore / eventBus` 依赖
2. 移除 `getServerRuntime()` 这类聚合对象暴露
3. `memory.ts` 改为单独的 demo/test 装配 helper，不影响正式宿主类型
4. 校正 README 与注释，防止后续接入继续按旧结构使用

**验收标准**

- `component-host` 对外类型中不再出现 `ServerRuntime`
- host 可直接消费 shared 契约对象完成装配
- `server-core` 仅作为 memory/mock 组合层存在
- 相关单元测试继续通过，行为不回退

### 4.4 P1：补齐 `shared` 中 `session / event / replay` 正式实现

**问题说明**

任务清单要求 `shared` 承接 AI 指令治理、审计、幂等、事件与会话基础设施。但当前 shared 侧仅定义了 `SessionStore / EventStore / EventReplayResult` 契约，未见正式实现，导致：

- `shared` 尚不能独立承担完整治理底座职责
- `components/server-core` 仍承担 session/event memory 实现
- 与“shared 成为唯一正式 AI 指令治理底座”的目标存在缺口

**整改目标**

- 在 `zhiqiran-shared` 内补齐 session / event / replay 正式实现
- shared 侧至少同时具备 memory 版与正式版中的一种落地形态
- 查询与回放能力在 shared 中可独立使用

**建议承接位置**

- `zhiqiran-shared/packages/runtime-session`
- 或并入 `zhiqiran-shared/packages/observability`
- 或并入 `zhiqiran-shared/packages/db` + `zhiqiran-shared/packages/ai-command-gateway`

**建议新增文件**

- `zhiqiran-shared/packages/runtime-session/src/session-store.ts`
- `zhiqiran-shared/packages/runtime-session/src/event-store.ts`
- `zhiqiran-shared/packages/runtime-session/src/replay.ts`
- `zhiqiran-shared/packages/runtime-session/src/index.ts`

**执行动作**

1. 明确 `SessionStore / EventStore / Replay API` 的正式包归属
2. 实现 memory 版与正式版的最小闭环
3. 将 replay 查询逻辑迁入 shared
4. 校正 components 侧对 session/event 的依赖方式，仅保留 demo/test adapter

**验收标准**

- shared 可独立完成 session 创建、事件记录、回放查询
- 不依赖 `zhiqiran-components/server-core` 也可运行完整链路
- 对外导出稳定可用，业务层可直接接入
- 对应 build/test 全部通过

### 4.5 P2：统一 `observability` 的导出入口

**问题说明**

当前 `@zhiqiran/observability` 根入口未统一导出 `runtime-command-audit`，需要通过子路径访问。这虽然不阻断运行，但会造成：

- 对外暴露面不一致
- shared 包接入方式分叉
- 与“统一 package export 入口”目标存在偏差

**整改目标**

- `runtime-command-audit` 纳入根入口 barrel
- 统一 shared 对外导出风格

**对应修改文件**

- `zhiqiran-shared/packages/observability/index.ts`
- `zhiqiran-shared/packages/observability/package.json`
- `zhiqiran-shared/packages/observability/runtime-command-audit.test.ts`

**执行动作**

1. 在根 `index.ts` 中导出 `runtime-command-audit`
2. 保留子路径兼容导出，避免破坏现有依赖
3. 补充导出相关测试或 snapshot 校验

**验收标准**

- 根入口可直接导入 runtime command audit 相关对象
- 旧子路径方式保持兼容
- build/test 无回退

### 4.6 P2：补齐测试覆盖与文档收口

**问题说明**

当前迁移主干虽有测试，但仍存在覆盖空洞：

- `component-command-metadata` 未见明确源测试
- `db` 中治理相关 repository 测试证据不足
- 一些整改点若只修代码不补回归，后续易再次漂移

**整改目标**

- 为关键治理能力补齐最小但有效的测试
- 补齐整改后的 README / 接入说明 / 边界说明

**对应修改文件**

- `zhiqiran-shared/packages/component-command-metadata/*`
- `zhiqiran-shared/packages/db/repositories/*`
- `zhiqiran-shared/packages/db/test/*`
- `zhiqiran-components/packages/teaching/component-kit/src/__tests__/*`
- `zhiqiran-components/packages/runtime/ai-gateway/src/__tests__/*`
- `zhiqiran-components/packages/runtime/server-core/src/__tests__/*`
- `zhiqiran-shared/packages/observability/*`
- `zhiqiran-components/docs/consuming-packages.md`
- `zhiqiran-components/packages/teaching/component-kit/README.md`
- `zhiqiran-components/packages/runtime/ai-gateway/README.md`
- `zhiqiran-components/packages/runtime/server-core/README.md`
- `zhiqiran-shared/README.md`
- `zhiqiran-shared/packages/runtime-session/README.md`

**执行动作**

1. 为 metadata provider 增加注册与读取测试
2. 为 DB-backed idempotency / audit repository 增加回归测试
3. 增加 sessionId、上下文透传、host 注入边界相关测试
4. 更新 README、迁移说明、接入示例

**验收标准**

- 关键整改项均有测试保护
- 文档与代码边界一致
- 不再依赖口头约定解释职责边界

**补充变更记录（2026-06-22）**

- 已将 `DB idempotency scope` 从“查询标签”升级为真正的隔离维度
- `public.ai_command_idempotency_keys` 已新增增量 migration：`0012_ai_command_idempotency_scope_pk.sql`
- 表唯一性语义已由单列 `idempotency_key` 升级为复合主键 `(scope, idempotency_key)`
- `@zhiqiran/db` repository 的 `upsert / delete / list / purge` 已与复合主键语义对齐
- `@zhiqiran/ai-command-gateway` 的 `createDbIdempotencyStore({ scope })` 已按作用域执行 `remember / forget / hydrate / purgeExpired`
- 已补充 repository 与 store 的 scope 隔离回归测试，确保相同 `idempotencyKey` 可在不同 `scope` 下并存
- 已补充 `@zhiqiran/db`、`@zhiqiran/ai-command-gateway`、`@zhiqiran/db-schema` 的 README / 迁移说明
- 后续购买RDS后，在新库按当前初始化定义创建复合主键；旧增量文件不再作为执行入口

## 5. 推荐执行顺序

建议按以下顺序推进，不建议打乱：

1. 先修复 `sessionId` 错绑问题
2. 再补齐 `requestId / lessonId / userId` 的统一透传
3. 然后拆除 `component-host -> ServerRuntime` 聚合耦合
4. 再补齐 `shared` 的 `session / event / replay` 正式实现
5. 最后统一导出入口、补齐测试与文档

原因如下：

- 第 1、2 步先修正链路数据正确性，避免继续在错误数据模型上演进
- 第 3 步再收敛宿主边界，避免重构后仍旧把错误上下文继续透传
- 第 4 步补齐 shared 底座，才能为旧仓删除提供结构性依据
- 第 5 步用于最终收口和防回退

## 6. 分阶段验收方案

### Phase A：链路数据修正

- [x] `sessionId` 不再使用 `commandId`
- [x] `requestId / lessonId / userId` 完整透传
- [x] 审计、事件、replay 查询字段一致

**建议验收命令**

- `pnpm --filter @zhiqiran/ai-gateway test`
- `pnpm --filter @zhiqiran/component-kit test`
- `pnpm --filter @zhiqiran/server-core test`
- `pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`

**本轮验收结果**

- [x] `pnpm --filter @zhiqiran/ai-gateway test`
- [x] `pnpm --filter @zhiqiran/component-kit test`
- [x] `pnpm --filter @zhiqiran/server-core test`
- [x] `pnpm exec vitest run --config vitest.config.ts demos/playground/__tests__/PlaygroundBase.test.ts`

### Phase B：职责边界收敛

- [x] `component-host` 不再依赖 `ServerRuntime`
- [x] `server-core` 仅保留 memory/mock adapter 职责
- [x] shared 契约可被业务层直接装配

**建议验收命令**

- `pnpm --filter @zhiqiran/component-kit build`
- `pnpm --filter @zhiqiran/component-kit test`
- `pnpm --filter @zhiqiran/server-core build`
- `pnpm --filter @zhiqiran/server-core test`

**本轮验收结果**

- [x] `pnpm --filter @zhiqiran/server-core build`
- [x] `pnpm --filter @zhiqiran/component-kit build`
- [x] `pnpm --filter @zhiqiran/component-kit test`
- [x] `pnpm --filter @zhiqiran/server-core test`

### Phase C：shared 底座补齐

- [x] shared 具备 session / event / replay 正式实现
- [x] 不依赖 components 也能跑通治理基础链路
- [x] 对外导出完整一致

**建议验收命令**

- `pnpm --filter @zhiqiran/ai-command-gateway build`
- `pnpm --filter @zhiqiran/ai-command-gateway test`
- `pnpm --filter @zhiqiran/observability build`
- `pnpm --filter @zhiqiran/observability test`
- `pnpm --filter @zhiqiran/db test`

**本轮验收结果**

- [x] `pnpm --filter @zhiqiran/runtime-session build`
- [x] `pnpm --filter @zhiqiran/runtime-session test`
- [x] `pnpm --filter @zhiqiran/ai-command-gateway build`
- [x] `pnpm --filter @zhiqiran/ai-command-gateway test`
- [x] `pnpm --filter @zhiqiran/observability build`
- [x] `pnpm --filter @zhiqiran/observability test`
- [x] `pnpm --filter @zhiqiran/db test`

### Phase D：测试与文档收口

- [x] 治理关键路径测试补齐
- [x] README、接入说明、迁移说明更新完成
- [x] 最终回归通过

**建议验收命令**

- `pnpm exec turbo run build --filter=@zhiqiran/runtime-core --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit`
- `pnpm exec turbo run test --filter=@zhiqiran/ai-command-gateway --filter=@zhiqiran/observability --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit`

**本轮验收结果**

- [x] `pnpm --filter @zhiqiran/component-command-metadata test`
- [x] `pnpm --filter @zhiqiran/db test`
- [x] `pnpm exec turbo run build --filter=@zhiqiran/runtime-core --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit`
- [x] `pnpm exec turbo run test --filter=@zhiqiran/ai-command-gateway --filter=@zhiqiran/observability --filter=@zhiqiran/ai-gateway --filter=@zhiqiran/server-core --filter=@zhiqiran/component-kit`

**附注**

- 本阶段收口期间，已额外完成 `DB idempotency scope` 语义升级：将 `scope` 从查询标签升级为真正隔离维度
- 对应 schema 变更为 `public.ai_command_idempotency_keys` 使用复合主键 `(scope, idempotency_key)`，增量 migration 为 `0012_ai_command_idempotency_scope_pk.sql`
- `@zhiqiran/db` repository、`@zhiqiran/ai-command-gateway` 的 `createDbIdempotencyStore({ scope })`、相关 README 与回归测试均已同步对齐
- 当前无线上数据库；后续在RDS新库使用当前初始化定义，真实数据库效果尚未验证

## 7. 旧仓移除前置条件

在满足以下条件前，不建议移除 `zhiqiran-packages`：

- `shared` 已补齐 `session / event / replay` 正式实现
- `component-host` 已彻底改为抽象依赖注入模式
- lesson / session / request 维度可稳定串起完整链路
- 审计与回放链路中的 `sessionId` 已修复为真实会话标识
- 关键 build/test/联调回归全部通过
- README、迁移说明、包导出边界已与代码一致

## 8. 最终完成判定

当以下条件全部满足时，可重新评估 `zhiqiran-packages` 是否具备完全移除条件：

- `zhiqiran-shared` 成为唯一正式 AI 指令治理底座
- `zhiqiran-components` 只保留组件域能力、宿主编排与 mock adapter
- 业务层统一经由 `shared gateway` 编排组件执行链
- `session / audit / replay / request tracing` 链路全部闭环
- 所有与迁移相关的测试、构建、playground 联调全部通过
- 本文档中的整改项全部关闭

**附注**

- 若后续启用 DB-backed 幂等链路，需确认RDS新库具有 `(scope, idempotency_key)` 复合主键；该验证不属于本次静态调整
- 只有在数据库主键语义、repository、store 与文档说明全部一致后，`scope` 维度隔离才视为真正完成闭环
