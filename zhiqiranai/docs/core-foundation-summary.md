# zhiqiranai 核心业务基座总结

## 1. 建设目标

本次已将历史 `core` 目录中具备跨业务复用价值的通用能力迁移至 `@zhiqiran/*` 共享仓库，并完成该兼容层退场。

当前收口目标包括：

- 统一由 `@zhiqiran/*` 承载可共享底层能力
- 让业务层直接依赖共享包，减少 `core` 中转
- 将数据库迁移入口收敛到 `@zhiqiran/db-schema`
- 降低历史兼容层维护成本

## 2. 当前包结构

```text
apps/zhiqishu/
  src/
    routes/
packages/ui/
  src/
```

## 3. 已实现能力

### 3.1 AI 统一工厂

- 文本类任务统一路由到 `DeepSeek v4 Pro`
- 视觉类任务统一路由到 `Qwen3.7-Max Vision`
- 支持统一模型工厂入口 `createAiModelFactory()`
- 支持统一任务执行入口 `runAiTask()`
- 集成失败重试、请求级日志、Token 统计、请求耗时指标
- 输出统一的标准化流式事件，支持 `ndjson / sse`

### 3.2 统一认证与基础设施适配

- 统一封装认证中心地址、服务端配置读取与会话解析入口
- 统一浏览器端、服务端、管理端的身份上下文消费方式
- 统一文件上传票据结构、资产归属字段和对象存储适配入口
- 统一资源分发 URL、缓存刷新目标和可选 CDN / 分发层接入点

### 3.3 PostgreSQL 兼容数据底座

- 统一 PostgreSQL 连接池与事务入口
- 沉淀共享仓储：
  - `user_profiles`
  - `file_assets`
  - `resource_attachments`
  - `export_products`
  - `credit_accounts`
  - `credit_transactions`
  - `audit_logs`
  - `background_jobs`
- 已同步迁移共享迁移脚本与共享 seed 数据

> 基座侧统一通过 `DATABASE_URL / DIRECT_DATABASE_URL` 和共享迁移脚本接入，以保证各业务线数据库结构与权限口径一致。这里的 `DATABASE_URL / DIRECT_DATABASE_URL` 指向 PostgreSQL 兼容连接串，用于共享仓储与迁移 CLI；底层数据库可按环境使用 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`，但这不等同于 CloudBase PostgreSQL SDK 的 `cloudbase.init(...).rdb()` 访问参数体系，业务层只依赖 PostgreSQL 通用能力。

## 4. 统一观测能力

基座已补齐原包中空缺的观测实现：

- `logger`：结构化日志记录，支持默认字段注入
- `metrics`：统一计数器、耗时采样与指标缓冲
- `tracing`：统一请求追踪上下文与 Span 包装
- `audit`：统一异常告警与 webhook 通知入口

当前 AI 调用链已优先接入上述观测能力，后续业务模块可以直接复用同一套日志与告警接口。

## 5. 推荐环境变量

### AI

- `DEEPSEEK_API_KEY`
- `DEEPSEEK_BASE_URL`
- `DEEPSEEK_MODEL`
- `QWEN_API_KEY`
- `QWEN_BASE_URL`
- `QWEN_VISION_MODEL`
- `AI_MAX_RETRIES`
- `AI_STREAM_TIMEOUT_MS`
- `AI_TASK_TIMEOUT_MS`

### Auth / PostgreSQL / Storage

- `DATABASE_URL` / `DIRECT_DATABASE_URL` 仅表示 PostgreSQL 兼容连接串，主要供共享仓储与迁移脚本使用；如走 CloudBase PostgreSQL SDK，则另有独立的 `PLATFORM_*` 配置口径
- `AUTH_PROVIDER`
- `AUTH_BASE_URL`
- `AUTH_API_BASE_URL`
- `AUTH_COOKIE_NAME`
- `AUTH_COOKIE_DOMAIN`
- `AUTH_SESSION_SECRET`
- `AUTH_JWT_ISSUER`
- `AUTH_JWT_AUDIENCE`
- `AUTH_ALLOWED_RETURN_TO_ORIGINS`
- `STORAGE_PROVIDER`
- `STORAGE_PUBLIC_BASE_URL`
- `STORAGE_BUCKET`
- `DATABASE_URL`
- `DIRECT_DATABASE_URL`
- `DB_PROVIDER`
- `DB_SCHEMA`

### 观测

- `PLATFORM_ALERT_WEBHOOK_URL`
- `ASSET_PUBLIC_BASE_URL`
- `ASSET_PUBLIC_BASE_URL_STAGING`
- `ASSET_PUBLIC_BASE_URL_GRAY`

## 6. 验证结果

本次迁移完成后，已通过以下校验：

- `pnpm check`
- `pnpm test`
- `pnpm build`

## 7. 根仓库统一入口

为降低多业务工程使用门槛，根仓库已补充以下统一命令：

- `pnpm db-schema:migrations:status`
- `pnpm db-schema:migrations:apply -- --dry-run`

同时已新增根目录 `.env.example`，用于统一提供 AI、统一认证、PostgreSQL、对象存储 / 分发层与告警相关环境变量模板，并作为 `apps/api`、`apps/zhiqishu`、`apps/www` 的统一环境真相源。

## 8. 后续建议

- 如业务需要私有迁移，可直接按应用维度放在 `apps/zhiqishu` 等业务目录
- 后续如接入真实监控平台，可将 `observability` 的 sink 对接到日志平台与告警平台
