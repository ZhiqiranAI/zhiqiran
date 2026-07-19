# Skill Runtime 接入说明

`@zhiqiran/skill-runtime` 是 `zhiqiran-shared` 中面向后续所有 Skill 的统一执行基座，负责：

- Skill 注册、加载、初始化、执行与资源释放生命周期管理
- 请求参数自动校验与标准化错误抛出
- OpenAI 系列模型与 Claude 系列模型的统一调用入口
- 模型调用重试、流式输出处理、日志与指标埋点

## 模块位置

- 包入口：`packages/skill-runtime/index.ts`
- 运行时主体：`packages/skill-runtime/runtime.ts`
- Provider 适配层：`packages/skill-runtime/providers.ts`
- 错误定义：`packages/skill-runtime/errors.ts`
- 类型声明：`packages/skill-runtime/types.ts`

## 核心接口

### 1. SkillDefinition

```ts
import { z } from "zod";
import type { SkillDefinition } from "@zhiqiran/skill-runtime";

const skill: SkillDefinition<
  z.ZodObject<{
    prompt: z.ZodString;
  }>,
  string
> = {
  name: "summary-skill",
  inputSchema: z.object({
    prompt: z.string().min(1),
  }),
  async initialize({ logger }) {
    logger.info("skill initialized");
  },
  async execute({ input, invokeModel }) {
    const result = await invokeModel({
      model: {
        provider: "openai",
        apiKey: process.env.OPENAI_API_KEY!,
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4.1-mini",
      },
      messages: [{ role: "user", content: input.prompt }],
    });

    return result.text;
  },
  async dispose({ logger }) {
    logger.info("skill disposed");
  },
};
```

### 2. SkillExecutionContext

`execute` / `stream` 中可直接使用统一上下文：

- `input`：通过 `zod` 校验后的输入参数
- `requestId`：本次调用唯一请求 ID
- `trace`：平台 trace 上下文
- `metadata`：透传的附加元数据
- `invokeModel()`：统一同步模型调用
- `streamModel()`：统一流式模型调用
- `logger`：平台日志对象

### 3. SkillModelConfig

```ts
type SkillModelConfig = {
  provider: "openai" | "claude";
  model: string;
  apiKey: string;
  baseUrl: string;
  providerName?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  headers?: Record<string, string>;
};
```

## Provider 适配规范

### OpenAI 系列

- 接口路径：`POST /chat/completions`
- 请求体字段：`model`、`messages`、`max_tokens`、`temperature`、`stream`
- 响应解析：读取 `choices[0].message.content`
- 流式解析：按 SSE 协议处理 `choices[0].delta.content`

### Claude 系列

- 接口路径：`POST /messages`
- 请求体字段：`model`、`system`、`messages`、`max_tokens`、`temperature`、`stream`
- 响应解析：读取 `content[].text`
- 流式解析：按 SSE 协议处理 `content_block_delta.delta.text`

## 错误处理标准

运行时统一抛出 `SkillRuntimeError`，关键错误码包括：

- `SKILL_ALREADY_REGISTERED`
- `SKILL_NOT_FOUND`
- `SKILL_VALIDATION_FAILED`
- `SKILL_INITIALIZATION_FAILED`
- `SKILL_EXECUTION_FAILED`
- `SKILL_DISPOSAL_FAILED`
- `SKILL_PROVIDER_UNSUPPORTED`
- `SKILL_PROVIDER_REQUEST_FAILED`
- `SKILL_STREAM_UNAVAILABLE`

参数校验失败时，会抛出 `SkillValidationError`，并带上 `zod` 的 issue 明细。

## 接入示例

### OpenAI Skill

```ts
import { z } from "zod";
import { createSkillRuntime } from "@zhiqiran/skill-runtime";

const runtime = createSkillRuntime();

runtime.register({
  name: "openai-writing-skill",
  inputSchema: z.object({
    prompt: z.string().min(1),
  }),
  async execute({ input, invokeModel }) {
    const response = await invokeModel({
      model: {
        provider: "openai",
        providerName: "openai-prod",
        apiKey: process.env.OPENAI_API_KEY!,
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4.1-mini",
      },
      messages: [
        { role: "system", content: "你是一名中文写作助手。" },
        { role: "user", content: input.prompt },
      ],
    });

    return response.text;
  },
});
```

### Claude Skill

```ts
import { z } from "zod";
import { createSkillRuntime } from "@zhiqiran/skill-runtime";

const runtime = createSkillRuntime();

runtime.register({
  name: "claude-analysis-skill",
  inputSchema: z.object({
    prompt: z.string().min(1),
  }),
  async execute({ input, invokeModel }) {
    const response = await invokeModel({
      model: {
        provider: "claude",
        providerName: "claude-sonnet",
        apiKey: process.env.CLAUDE_API_KEY!,
        baseUrl: "https://api.anthropic.com/v1",
        model: "claude-sonnet-4",
      },
      messages: [
        { role: "system", content: "你是一名严谨的分析助手。" },
        { role: "user", content: input.prompt },
      ],
    });

    return response.text;
  },
  async stream({ input, streamModel }) {
    return streamModel({
      model: {
        provider: "claude",
        providerName: "claude-sonnet",
        apiKey: process.env.CLAUDE_API_KEY!,
        baseUrl: "https://api.anthropic.com/v1",
        model: "claude-sonnet-4",
      },
      messages: [
        { role: "system", content: "你是一名严谨的分析助手。" },
        { role: "user", content: input.prompt },
      ],
    });
  },
});
```

## 推荐使用方式

1. 业务层只关心 `register / execute / executeStream / dispose`。
2. 所有 Skill 入参都通过 `inputSchema` 明确约束。
3. 所有模型接入统一通过 `invokeModel` 或 `streamModel` 完成。
4. Provider 差异仅在 `model.provider` 与各自 API 解析层中体现。
5. 上层业务只消费统一的 `SkillTextResult` 与流式事件，不直接处理底层模型协议。
