# @zhiqiran/ai-gateway

Teaching command 兼容层。

`@zhiqiran/ai-gateway` 在 `zhiqiran-components` 中仅保留两类职责：

- teaching command schema 解析与 teaching-specific descriptor 适配
- teaching command gateway 的兼容封装，供 demo、fixtures、playground 复用

正式的 AI 指令治理底座已经迁移到 `zhiqiran-shared`：

- 审核、幂等、失败释放、批量分发：`@zhiqiran/ai-command-gateway`
- 审计与观测：`@zhiqiran/observability`
- 教学组件命令元数据：`@zhiqiran/component-command-metadata`

## 安装

```bash
pnpm add @zhiqiran/ai-gateway
```

## 导出项

- `createAiCommandValidator()`
- `createAiCommandGateway()`
- `createMemoryAiCommandGateway()`
- `AiCommandGateway`
- `AiCommandValidator`
- `GatewayDecision`
- `AiGatewayInternalState`
- `AiGatewayFixtureRecord`
- `createAiGatewayDescriptor()`

## 使用建议

- 业务层正式接入优先直接装配 `@zhiqiran/ai-command-gateway`
- 内存版幂等存储请直接从 `@zhiqiran/ai-command-gateway` 引入
- 默认命令元数据、边界规则和 policy 请直接从 `@zhiqiran/component-command-metadata` 引入
- `@zhiqiran/ai-gateway` 仅用于 teaching envelope 兼容和 demo/test 适配
- 不建议在业务层直接依赖这里的 DB 幂等或通用审计能力

## 开发命令

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```
