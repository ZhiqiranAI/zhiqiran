# @zhiqiran/component-kit

统一教学组件宿主编排层。

提供：

- 宿主生命周期 `mount / unmount`
- 统一命令执行、重置、导入导出
- 以依赖注入方式编排 `runtime-core + gateway + auditLogger + eventBus + sessionStore`
- 交互态、聚焦态与快照状态管理
- 面向 Playground 与消费工程复用的模板工厂

## 当前边界

- `component-kit` 只负责宿主编排，不承担正式 AI 治理
- 正式审核、幂等、审计由业务层装配 `zhiqiran-shared`
- `createMemoryTeachingComponentHostDependencies()` 已迁到 `@zhiqiran/component-kit/memory`
- 主入口不再默认创建 memory 依赖，消费方必须显式注入 `dependencies` 或 `createHostDependencies`

## Host 依赖

`createHost()` 当前要求显式注入以下依赖：

- `gateway`
- `auditLogger`
- `eventBus`
- `sessionStore`

若是 demo/test 场景，可使用 `@zhiqiran/component-kit/memory` 提供的 memory helper；正式业务装配建议直接消费 `zhiqiran-shared` 契约。
