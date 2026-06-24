# 双项目 AI 环境变量矩阵

## 共享变量

| 配置项 | 说明 |
| --- | --- |
| `AI_ROUTE_STRATEGY` | `cloudbase-first` 或 `direct-first` |
| `AI_MAX_RETRIES` | 最大重试次数 |
| `AI_TASK_TIMEOUT_MS` | 普通任务超时 |
| `AI_STREAM_TIMEOUT_MS` | 流式任务超时 |
| `CLOUDBASE_AI_ENABLED` | 是否启用 CloudBase 原生 AI 优先路由 |
| `CLOUDBASE_AI_ENV_ID` | CloudBase AI 环境 ID |
| `CLOUDBASE_AI_ACCESS_TOKEN` | CloudBase AI 凭证 |
| `CLOUDBASE_AI_BASE_URL` | CloudBase AI 网关地址 |

## OpenAI-compatible

| 配置项 | 说明 |
| --- | --- |
| `OPENAI_TEXT_BASE_URL` | 文本模型 Base URL |
| `OPENAI_TEXT_API_KEY` | 文本模型 API Key |
| `OPENAI_TEXT_MODEL` | 文本模型名 |
| `OPENAI_VISION_BASE_URL` | 多模态模型 Base URL |
| `OPENAI_VISION_API_KEY` | 多模态模型 API Key |
| `OPENAI_VISION_MODEL` | 多模态模型名 |

## Anthropic-compatible

| 配置项 | 说明 |
| --- | --- |
| `ANTHROPIC_BASE_URL` | Anthropic-compatible 网关地址 |
| `ANTHROPIC_API_KEY` | Anthropic-compatible API Key |
| `ANTHROPIC_MODEL` | Anthropic-compatible 模型名 |

## zhiqiranai 推荐值

```env
AI_ROUTE_STRATEGY=cloudbase-first
CLOUDBASE_AI_ENABLED=true
OPENAI_TEXT_BASE_URL=https://api.deepseek.com
OPENAI_TEXT_API_KEY=your-deepseek-api-key
OPENAI_TEXT_MODEL=deepseek-v4-pro
OPENAI_VISION_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_VISION_API_KEY=your-qwen-api-key
OPENAI_VISION_MODEL=qwen3.7-max-vision
```

## ideatone 推荐值

```env
AI_ROUTE_STRATEGY=direct-first
CLOUDBASE_AI_ENABLED=true
OPENAI_TEXT_BASE_URL=https://api.openai.com/v1
OPENAI_TEXT_API_KEY=your-openai-key
OPENAI_TEXT_MODEL=gpt-4.1
OPENAI_VISION_BASE_URL=https://api.openai.com/v1
OPENAI_VISION_API_KEY=your-openai-key
OPENAI_VISION_MODEL=gpt-4.1-mini
ANTHROPIC_BASE_URL=https://api.anthropic.com/v1
ANTHROPIC_API_KEY=your-anthropic-key
ANTHROPIC_MODEL=claude-sonnet-4
```
