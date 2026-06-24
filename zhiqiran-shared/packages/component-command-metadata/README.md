# @zhiqiran/component-command-metadata

教学组件命令元数据与边界规则的默认 provider。

## 职责

- 提供教学组件默认命令元数据
- 提供关键命令的参数边界规则
- 提供可直接装配到 `@zhiqiran/ai-command-gateway` 的默认 policy

## 导出项

- `DEFAULT_TEACHING_COMPONENT_COMMAND_CATALOG`
- `DEFAULT_TEACHING_COMMAND_METADATA`
- `DEFAULT_TEACHING_BOUNDARY_RULES`
- `DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER`
- `DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER`
- `DEFAULT_TEACHING_GATEWAY_POLICY`

## 使用示例

```ts
import { createAiCommandGateway } from "@zhiqiran/ai-command-gateway";
import { DEFAULT_TEACHING_GATEWAY_POLICY } from "@zhiqiran/component-command-metadata";

const gateway = createAiCommandGateway({
  policy: DEFAULT_TEACHING_GATEWAY_POLICY,
  auditLogger,
  describeCommand,
}, validator);
```

## 边界说明

- 该包只提供静态元数据与默认规则，不负责运行时执行
- 命令校验、幂等与审计由 `@zhiqiran/ai-command-gateway` 和 `@zhiqiran/observability` 承担
- 若协议层新增 `componentType` 或 `commandType`，需要同步更新 catalog、必要的 boundary rule 与测试
