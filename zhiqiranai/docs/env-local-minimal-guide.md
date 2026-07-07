# `.env.local` 最小可运行填写说明

本文档说明如何在 `zhiqiranai` 根目录创建一份“最小可运行”的 `.env.local`，用于本地启动和验证共享基座能力。

`apps/api`、`apps/zhiqishu`、`apps/www` 以及根目录数据库迁移命令统一读取这份根目录环境文件，不再在各自子目录维护独立环境模板。

本文已按当前统一口径更新为：

- 自主统一认证中心
- PostgreSQL 兼容数据底座
- 对象存储 / 资源分发适配层
- 可选 `Aliyun PostgreSQL` / `CloudBase PostgreSQL`

---

## 1. 复制模板

在项目根目录执行：

```bash
cp .env.example .env.local
pnpm env:check
```

开发启动统一从 `zhiqiranai` 根目录发起：

```bash
pnpm dev
pnpm dev:api
pnpm dev:zhiqishu
pnpm dev:www
```

---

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

### 2.2 统一认证

本地开发统一接入知其然认证中心能力。

```env
AUTH_PROVIDER=zhiqiran_auth
AUTH_BASE_URL=https://auth.zhiqiran.ai
AUTH_API_BASE_URL=https://auth.zhiqiran.ai
AUTH_COOKIE_NAME=zhiqiran_session
AUTH_COOKIE_DOMAIN=
AUTH_SESSION_SECRET=请填写本地开发密钥
AUTH_JWT_ISSUER=auth.zhiqiran.ai
AUTH_JWT_AUDIENCE=zhiqiran-web
AUTH_ALLOWED_RETURN_TO_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002
```

> 如果当前阶段只是本地单工程调试，可先把 `AUTH_COOKIE_DOMAIN` 留空，使用 host-only Cookie；正式环境固定为 `.zhiqiran.ai`。回跳白名单在本地可配置为开发地址集合，正式环境必须使用真实业务域名。

### 2.3 PostgreSQL

关系型数据库统一使用 PostgreSQL 兼容能力，允许按环境选择 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`。

这里的 `DATABASE_URL` / `DIRECT_DATABASE_URL` 是 PostgreSQL 兼容连接串，供仓库内共享仓储、迁移脚本和直连 PostgreSQL 工具链使用；如果当前场景采用 CloudBase PostgreSQL SDK，则需改用独立的 CloudBase / `PLATFORM_*` 配置，不把两条链路混写。

```env
DB_PROVIDER=aliyun_pg
DB_SCHEMA=public
DATABASE_URL=postgresql://postgres:password@host:5432/postgres
DIRECT_DATABASE_URL=postgresql://postgres:password@host:5432/postgres
```

> 如果当前环境暂时只有一个连接串，可以先让 `DIRECT_DATABASE_URL` 与 `DATABASE_URL` 保持一致。

### 2.4 对象存储与资源分发

最小本地运行建议至少补齐以下变量：

```env
STORAGE_PROVIDER=local
STORAGE_BUCKET=local-dev
STORAGE_PUBLIC_BASE_URL=http://localhost:3000/uploads
ASSET_PUBLIC_BASE_URL=http://localhost:3000/assets
```

如果你当前环境已接入真实对象存储或 CDN，也可替换为实际地址。

---

## 3. 可选项

以下变量不是“最小启动”必需，但建议后续尽快补齐：

### 3.1 数据库补充配置

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=postgres
DB_USER=postgres
DB_PASSWORD=password
DB_SSL_MODE=disable
```

### 3.2 分发层 / CDN

如果当前阶段不验证公开资源分发，可暂时不填。

```env
ASSET_PUBLIC_BASE_URL_STAGING=https://staging-assets.example.com
ASSET_PUBLIC_BASE_URL_GRAY=https://gray-assets.example.com
CDN_PURGE_TOKEN=你的缓存清理 Token
CDN_PURGE_DRY_RUN=true
```

### 3.3 告警

如果当前阶段只做本地开发，可以先留空：

```env
PLATFORM_ALERT_WEBHOOK_URL=
```

---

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

AUTH_PROVIDER=zhiqiran_auth
AUTH_BASE_URL=https://auth.zhiqiran.ai
AUTH_API_BASE_URL=https://auth.zhiqiran.ai
AUTH_COOKIE_NAME=zhiqiran_session
AUTH_COOKIE_DOMAIN=
AUTH_SESSION_SECRET=change-me-in-local-dev
AUTH_JWT_ISSUER=auth.zhiqiran.ai
AUTH_JWT_AUDIENCE=zhiqiran-web
AUTH_ALLOWED_RETURN_TO_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002

DB_PROVIDER=aliyun_pg
DB_SCHEMA=public
DATABASE_URL=postgresql://postgres:password@host:5432/postgres
DIRECT_DATABASE_URL=postgresql://postgres:password@host:5432/postgres

STORAGE_PROVIDER=local
STORAGE_BUCKET=local-dev
STORAGE_PUBLIC_BASE_URL=http://localhost:3000/uploads
ASSET_PUBLIC_BASE_URL=http://localhost:3000/assets

PLATFORM_ALERT_WEBHOOK_URL=
```

---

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

---

## 6. 常见问题

### 6.1 缺少 `DEEPSEEK_API_KEY`

- 现象：文本类 AI 调用启动即报错
- 处理：补齐 `DEEPSEEK_API_KEY`

### 6.2 缺少 `QWEN_API_KEY`

- 现象：视觉类 AI 调用启动即报错
- 处理：补齐 `QWEN_API_KEY`

### 6.3 缺少 `AUTH_BASE_URL` 或 `AUTH_SESSION_SECRET`

- 现象：统一认证初始化失败，登录态解析不可用
- 处理：补齐认证中心地址与会话密钥

### 6.4 缺少 `DATABASE_URL`

- 现象：共享仓储与 PostgreSQL 访问失败
- 处理：补齐 PostgreSQL 连接串，并确认 `DB_PROVIDER` 与当前实例匹配

### 6.5 缺少 `STORAGE_PUBLIC_BASE_URL` 或 `ASSET_PUBLIC_BASE_URL`

- 现象：上传后资源访问地址不可用，公开资源链接异常
- 处理：补齐对象存储公开地址与资源分发地址
