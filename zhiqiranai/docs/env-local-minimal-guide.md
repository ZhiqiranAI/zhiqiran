# `.env.local` 最小可运行填写说明

本文档说明如何在 `zhiqiranai` 根目录创建一份“最小可运行”的 `.env.local`，用于本地启动和验证共享基座能力。

## 1. 复制模板

在项目根目录执行：

```bash
cp .env.example .env.local
```

## 2. 最小必填项

如果你的目标是先把项目跑起来，并验证共享基座能力，至少需要填写以下变量。

### 2.1 AI

文本类任务统一走 `DeepSeek v4 Pro`，视觉类任务统一走 `Qwen3.7-Max Vision`。

```env
DEEPSEEK_API_KEY=你的 DeepSeek Key
QWEN_API_KEY=你的 Qwen Key
```

其余 AI 配置可以先保持默认值：

```env
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-pro
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_VISION_MODEL=qwen3.7-max-vision
AI_MAX_RETRIES=2
AI_STREAM_TIMEOUT_MS=60000
AI_TASK_TIMEOUT_MS=120000
```

### 2.2 CloudBase 前端接入

```env
NEXT_PUBLIC_CLOUDBASE_ENV_ID=你的 CloudBase 环境 ID
NEXT_PUBLIC_CLOUDBASE_REGION=ap-shanghai
NEXT_PUBLIC_CLOUDBASE_URL=你的 CloudBase 项目 URL
NEXT_PUBLIC_CLOUDBASE_ANON_KEY=你的 CloudBase Anon Key
NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET=readabook-source-files
```

### 2.3 CloudBase 服务端接入

```env
CLOUDBASE_ENV_ID=你的 CloudBase 环境 ID
CLOUDBASE_REGION=ap-shanghai
CLOUDBASE_URL=你的 CloudBase 项目 URL
CLOUDBASE_ANON_KEY=你的 CloudBase Anon Key
CLOUDBASE_SERVICE_ROLE_KEY=你的 CloudBase Service Role Key
CLOUDBASE_STORAGE_BUCKET=readabook-source-files
```

### 2.4 PostgreSQL

共享底层能力统一使用 CloudBase PostgreSQL。

```env
DATABASE_URL=postgresql://postgres:password@host:5432/postgres
DIRECT_DATABASE_URL=postgresql://postgres:password@host:5432/postgres
```

> 如果当前环境暂时只有一个连接串，可以先让 `DIRECT_DATABASE_URL` 与 `DATABASE_URL` 保持一致。

## 3. 可选项

以下变量不是“最小启动”必需，但建议后续尽快补齐：

### 3.1 Auth Session 路径

```env
PLATFORM_CORE_AUTH_SESSION_ENDPOINT=/api/auth/session
```

### 3.2 EdgeOne 资源分发

如果当前阶段不验证公开资源分发，可暂时不填。

```env
EDGEONE_PRIMARY_DOMAIN_NOTEBOOK=https://notebook.example.com
EDGEONE_PRIMARY_DOMAIN_ZHIQISHU=https://zhiqishu.example.com
EDGEONE_ASSET_DOMAIN=https://assets.example.com
EDGEONE_ASSET_DOMAIN_STAGING=https://staging-assets.example.com
EDGEONE_ASSET_DOMAIN_GRAY=https://gray-assets.example.com
EDGEONE_PURGE_TOKEN=你的 EdgeOne 清理 Token
EDGEONE_PURGE_DRY_RUN=true
```

### 3.3 告警

如果当前阶段只做本地开发，可以先留空：

```env
PLATFORM_ALERT_WEBHOOK_URL=
```

## 4. 一份最小可运行示例

下面是一份可以直接参考填写的最小版本：

```env
DEEPSEEK_API_KEY=your-deepseek-key
QWEN_API_KEY=your-qwen-key

DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-pro
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_VISION_MODEL=qwen3.7-max-vision
AI_MAX_RETRIES=2
AI_STREAM_TIMEOUT_MS=60000
AI_TASK_TIMEOUT_MS=120000

NEXT_PUBLIC_CLOUDBASE_ENV_ID=env-xxxxx
NEXT_PUBLIC_CLOUDBASE_REGION=ap-shanghai
NEXT_PUBLIC_CLOUDBASE_URL=https://your-cloudbase-project.example.com
NEXT_PUBLIC_CLOUDBASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET=readabook-source-files

CLOUDBASE_ENV_ID=env-xxxxx
CLOUDBASE_REGION=ap-shanghai
CLOUDBASE_URL=https://your-cloudbase-project.example.com
CLOUDBASE_ANON_KEY=your-anon-key
CLOUDBASE_SERVICE_ROLE_KEY=your-service-role-key
CLOUDBASE_STORAGE_BUCKET=readabook-source-files

DATABASE_URL=postgresql://postgres:password@host:5432/postgres
DIRECT_DATABASE_URL=postgresql://postgres:password@host:5432/postgres

PLATFORM_CORE_AUTH_SESSION_ENDPOINT=/api/auth/session
PLATFORM_ALERT_WEBHOOK_URL=
```

## 5. 启动前检查

填写完成后，建议至少执行：

```bash
pnpm check
pnpm test
pnpm build
```

如果你只想先验证当前工程健康度，可以执行：

```bash
pnpm check
pnpm test
```

## 6. 常见问题

### 6.1 缺少 `DEEPSEEK_API_KEY`

- 现象：文本类 AI 调用启动即报错
- 处理：补齐 `DEEPSEEK_API_KEY`

### 6.2 缺少 `QWEN_API_KEY`

- 现象：视觉类 AI 调用启动即报错
- 处理：补齐 `QWEN_API_KEY`

### 6.3 缺少 `NEXT_PUBLIC_CLOUDBASE_URL` 或 `NEXT_PUBLIC_CLOUDBASE_ANON_KEY`

- 现象：CloudBase Auth 初始化失败
- 处理：补齐前端公共配置

### 6.4 缺少 `CLOUDBASE_SERVICE_ROLE_KEY`

- 现象：服务端能力、上传票据或数据库辅助能力不可用
- 处理：补齐服务端角色 Key

### 6.5 缺少 `DATABASE_URL`

- 现象：共享仓储与 PostgreSQL 访问失败
- 处理：补齐 CloudBase PostgreSQL 连接串
