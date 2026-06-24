# @zhiqiran/protocol

AI 教学系统统一协议与命令校验包。

## 安装

```bash
pnpm add @zhiqiran/protocol
```

## 导出项

- `TeachingComponentType`
- `TeachingCommandType`
- `TeachingCommandEnvelope`
- `TeachingCommandFixture`
- `parseTeachingCommandEnvelope`
- `isTeachingCommandEnvelope`

## 依赖说明

- 运行时依赖 `zod`，用于远端输入校验

## 配置示例

```ts
import { parseTeachingCommandEnvelope } from "@zhiqiran/protocol";

const command = parseTeachingCommandEnvelope({
  commandId: "cmd-1",
  targetComponentId: "plotter-1",
  componentType: "function_plotter_lite",
  type: "set_function",
  params: {
    expression: "y=x^2",
  },
  idempotencyKey: "lesson-1:cmd-1",
});
```

## 命令样例

- `tests/fixtures/protocol/valid-function-plotter.command.json`
- `tests/fixtures/protocol/invalid-function-plotter.command.json`

## 联调方法

- 运行 `pnpm test` 验证 fixture 回归
