# API 统一后端工程开发方案

## 1. 文档目标

本文件用于冻结知其然统一后端 API 工程 `@zhiqiran/api` 的实施口径，明确：

- 工程定位与技术栈
- 目录结构规范
- 依赖配置要求
- 核心实现方案
- 迁移步骤与注意事项

该工程位于：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`

配套业务接口文档位于：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/2 Zhiqiwen 接口与流式协议.md`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/3 Zhiqishu 接口与流式协议.md`

关联统一认证真相源：

- `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/docs/1 统一认证与多域名 SSO 设计方案.md`

## 2. 选型结论

统一后端 API 工程采用以下技术底座：

- `TanStack Start`
- `TanStack Router`
- `Nitro`
- `Vite`

### 2.1 选型原因

- `TanStack Start` 原生支持 `Server Routes`，适合在同一工程内直接承载 `/api/*` 路由。
- `Nitro` 负责 SSR 与服务端产物构建，可输出 `.output/server`，符合当前仓库既有部署方式。
- `TanStack Router` 继续负责文件路由体系，便于与现有 `zhiqishu`、`zhiqiwen` 的组织方式保持一致。
- `Vite` 提供与现有工程一致的构建链路和开发体验。

### 2.2 使用原则

- 对外 HTTP API 一律优先使用 `Server Routes`。
- `Server Functions` 仅保留给同源内部 RPC 场景，不作为统一后端公共 API 主实现。
- 长任务、重型导出、渲染任务不放在 API 实例内执行，仍应交给独立 Worker 或后台任务系统。

## 3. 工程定位

`@zhiqiran/api` 是 `zhiqiran.ai` 主域下的 **AI 域会话网关 + 统一业务 API 服务载体**，负责：

- 统一承载 `auth.zhiqiran.ai/login`、`/callback`、`/logout`、`/logged-out`
- 统一承载 `/api/auth/*`
- 统一承载 `/api/users/*`
- 统一承载 `/api/uploads/*`
- 统一承载 `/api/zhiqishu/*`
- 统一承载 `/api/zhiqiwen/*`
- 统一承载 `/api/admin/*`

并额外承担：

- 作为 `zr-ai-gateway` OAuth 客户端对接 `auth.zhiqiranai.com`
- 为 `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 建立 `.zhiqiran.ai` 本地主域会话
- 在服务端读取本地会话，并在必要时向统一认证中心探测中心会话状态

不负责：

- 全局统一认证中心账号体系真相源
- OAuth 2.0 / OIDC 授权服务器本体
- 阿里云短信服务与微信开放平台的直接业务编排真相源
- 页面 UI 渲染
- 学科产品前端交互实现
- 长时任务实际执行

## 4. 目录结构

建议目录结构如下：

```text
apps/api/
  docs/
    1 API 统一后端工程开发方案.md
  src/
    lib/
      contracts/
        auth.ts
        common.ts
        zhiqishu.ts
        zhiqiwen.ts
    routes/
      __root.tsx
      index.tsx
      login.tsx
      callback.tsx
      logout.tsx
      logged-out.tsx
      api.health.tsx
      api.auth.callback.tsx
      api.auth.session.tsx
      api.auth.login.tsx
      api.auth.refresh.tsx
      api.auth.logout.tsx
      api.users.me.tsx
      api.uploads.image.tsx
      api.zhiqishu.sessions.tsx
      api.zhiqishu.sessions.$id.tsx
      api.zhiqishu.ask.stream.tsx
      api.zhiqishu.followup.tsx
      api.zhiqishu.exports.tsx
      api.zhiqishu.share.$id.tsx
      api.zhiqishu.animations.jobs.tsx
      api.zhiqishu.animations.jobs.$id.tsx
      api.zhiqiwen.sessions.tsx
      api.zhiqiwen.sessions.$id.tsx
      api.zhiqiwen.ask.stream.tsx
      api.zhiqiwen.ask.tsx
      api.zhiqiwen.followup.tsx
      api.zhiqiwen.exports.tsx
      api.zhiqiwen.share.$id.tsx
      api.admin.zhiqishu.audit-logs.tsx
      api.admin.zhiqishu.jobs.tsx
      api.admin.zhiqishu.templates.tsx
      api.admin.zhiqiwen.templates.tsx
      api.admin.zhiqiwen.review-cases.tsx
      api.admin.zhiqiwen.audit-logs.tsx
    server/
      auth/
        cookies.ts
        identity.ts
        permissions.ts
        redirect.ts
        schemas.ts
        service.ts
        session-store.ts
        session-token.ts
      core/
        audit.ts
        env.ts
        errors.ts
        request-id.ts
        response.ts
        sse.ts
      modules/
        zhiqishu/
          repository.ts
          schemas.ts
          service.ts
        zhiqiwen/
          repository.ts
          schemas.ts
          service.ts
        uploads/
          schemas.ts
          service.ts
        exports/
          service.ts
        share/
          service.ts
    shims/
      server-only.ts
    router.tsx
  eslint.config.js
  package.json
  tsconfig.json
  vite.config.ts
  vitest.config.ts
```

该工程统一读取 `zhiqiranai` 根目录环境文件，不再在 `apps/api` 下维护独立 `.env.example` 模板。

补充说明：

1. `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 才是全局统一认证中心与 OAuth 2.0 / OIDC 授权服务器。
2. `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 只负责 AI 域登录入口、本地会话建立、会话校验与统一业务 API。

## 5. 依赖配置要求

### 5.1 核心运行时依赖

- `@tanstack/react-start`
- `@tanstack/react-router`
- `@tanstack/router-plugin`
- `nitro`
- `react`
- `react-dom`

### 5.2 共享能力依赖

- `@zhiqiran/auth`
- `@zhiqiran/db`
- `@zhiqiran/db-schema`
- `@zhiqiran/export`
- `@zhiqiran/observability`
- `@zhiqiran/types`
- `@zhiqiran/upload`
- `@zhiqiran/utils`
- `@zhiqiran/validation`

说明：

1. 认证统一接入知其然自主认证体系，不依赖厂商专属用户体系 SDK。
2. 数据层统一依赖 PostgreSQL 兼容能力，通过配置切换 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`。
3. 对象存储能力通过上传与导出模块的统一适配层接入，不在 API 工程文档中写死单一云厂商依赖。

共享层职责进一步冻结如下：

1. `@zhiqiran/auth`
   - 负责本地会话读取、统一身份构建、权限判断、登录跳转辅助与中心会话探测封装。
   - 不负责在业务应用内直接持有阿里云短信或微信开放平台 SDK。
2. `@zhiqiran/db` / `@zhiqiran/db-schema`
   - 负责 `user_profiles`、认证域表、业务表与迁移治理。
   - 认证敏感数据如 `auth_accounts`、密码凭据、微信身份、验证码事务统一落在共享数据层定义中。
3. `@zhiqiran/validation` / `@zhiqiran/types`
   - 负责认证、业务接口、错误码与共享 DTO 的契约冻结。
4. `@zhiqiran/observability`
   - 负责登录失败、越权、中心会话探测失败、刷新失败与业务写操作的统一审计口径。
5. `@zhiqiran/upload` / `@zhiqiran/export`
   - 继续负责文件上传、导出与资产编排，不与认证提供方实现耦合。

### 5.3 协议与校验依赖

- `zod`

### 5.4 工程依赖

- `typescript`
- `vite`
- `@vitejs/plugin-react`
- `eslint`
- `prettier`
- `vitest`

## 6. 核心实现方案

### 6.1 路由层

路由层位于 `src/routes`，职责如下：

- 解析 HTTP 请求
- 调用鉴权逻辑
- 调用参数校验逻辑
- 分发到具体业务模块
- 统一返回 JSON 或 SSE
- `src/routes/api.*.tsx` 只做协议转换、鉴权入口、状态码返回和 SSE 建链
- `src/routes/login.tsx`、`callback.tsx`、`logout.tsx`、`logged-out.tsx` 只负责 AI 域会话网关页面入口与跳转编排
- 路由处理器不写业务编排细节，不直接拼接 SQL，不直接处理审计规则

路由层不应承担：

- 业务编排细节
- SQL 细节
- 审计规则拼装
- 直接实现 OAuth 2.0 / OIDC 授权服务器语义

### 6.2 基础能力层

基础能力统一位于 `src/server/core`：

- `env.ts`：环境变量读取和能力开关判断
- `request-id.ts`：统一请求 ID 注入
- `errors.ts`：统一业务异常模型
- `response.ts`：统一 JSON 响应包络
- `sse.ts`：统一 SSE 响应封装
- `audit.ts`：统一审计入口

### 6.3 鉴权层

鉴权层统一位于 `src/server/auth`：

- `cookies.ts`：AI 域本地会话 Cookie 读写
- `identity.ts`：读取当前会话、构造请求身份、登录态校验
- `redirect.ts`：统一登录跳转、`returnTo` 白名单校验与回跳组装
- `service.ts`：AI 域登录入口、回调换票、本地会话建立、刷新与登出编排
- `session-store.ts` / `session-token.ts`：本地会话载荷与存储抽象
- `permissions.ts`：角色权限映射
- `schemas.ts`：认证相关请求契约校验

统一要求：

- 所有私有接口必须在服务端执行身份校验
- 管理接口必须做额外权限判断
- 不允许仅依赖前端路由守卫作为安全边界
- 鉴权能力统一抽到 `src/server/auth/*`
- 浏览器侧鉴权优先读取 `.zhiqiran.ai` HttpOnly 本地会话，不依赖前端持久化 Bearer Token
- 当本地会话缺失、会话过期或中心会话失效时，统一返回标准 `401` 与登录跳转信息
- `/api/auth/login` 在本工程内是“登录入口或会话网关登录”语义，不直接承载账号密码校验真相；账号密码、手机号密码、微信扫码认证真相源位于 `auth.zhiqiranai.com`

### 6.4 参数校验层

参数校验统一位于各业务模块的 `schemas.ts`：

- 每个业务模块维护独立 `schemas.ts`
- 统一校验 `params`、`query`、`body`
- 路由层只负责把原始请求数据交给 `schemas.ts` 做解析和校验
- 不再把请求解析逻辑散落在各个 route handler 中

### 6.5 业务模块层

按产品模块拆分到 `src/server/modules/*`：

- `schemas.ts`：请求参数与协议校验
- `service.ts`：业务编排、流式输出组织、审计调用
- `repository.ts`：数据库访问与仓储封装

统一要求：

- `service` 不直接拼接 SQL
- `repository` 不直接处理 HTTP 细节
- `schemas` 作为接口协议唯一校验入口

进一步约束如下：

- `service.ts` 负责业务编排，例如问答主链路、追问链路、导出链路、分享链路、动画任务链路
- 仓储层优先复用 `@zhiqiran/db` 的仓储与事务封装
- 业务特有 SQL 再放到本模块 `repository.ts`
- 禁止 web app 直接访问数据库，核心数据库访问统一收口到 `apps/api`
- 认证提供方能力、验证码事务、微信身份绑定与密码凭据仓储优先沉淀到 `zhiqiran-shared`，AI 域网关仅做编排和消费

### 6.6 响应层

响应层统一放在 `src/server/core/response.ts` 与 `src/server/core/sse.ts`：

- 统一提供 `ok(data, requestId)`、`fail(error, requestId, status)`、`createSseStream()` 这类工具
- JSON 接口统一走响应包络，不允许各路由自行拼装错误结构
- SSE 接口统一走流式封装，不允许每个模块重复实现底层事件写入细节
- JSON 错误包络和 SSE 错误事件都在响应层统一收口

### 6.7 审计层

审计层统一放在 `src/server/core/audit.ts`：

- 所有写操作统一注入 `requestId`、`userId`、`bizModule`、`action`
- 审计调用由服务层集中触发，不在路由层分散拼接
- 延续当前 `recordZhiqishuAudit` 这类模式，保证审计字段口径一致

### 6.8 错误层

错误层统一放在 `src/server/core/errors.ts`：

- 定义标准业务异常类型：`AuthError`、`ValidationError`、`ForbiddenError`、`NotFoundError`、`DomainError`
- 由 route wrapper 或统一响应工具负责把异常映射为 HTTP 状态码和业务错误码
- 不允许在业务代码中随意返回格式不一致的裸错误对象
- 路由层和服务层都应优先抛出标准异常，而不是散落使用字符串错误

### 6.9 流式层

流式层统一放在 `src/server/core/sse.ts` 及对应模块服务层中：

- 把 `zhiqishu` 现有 SSE 写法沉淀为通用 helper
- 支持标准事件集合：`meta`、`block_start`、`block_delta`、`block_complete`、`done`、`error`
- 每个事件都应携带可追踪标识，便于排查与审计对齐
- 流式协议格式由统一 helper 控制，业务模块只负责产出事件语义和载荷

### 6.10 响应规范

非 SSE 接口统一返回：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {},
  "error": null
}
```

失败响应统一返回：

```json
{
  "success": false,
  "requestId": "req_xxx",
  "data": null,
  "error": {
    "code": "API_XXXX",
    "message": "错误说明",
    "details": {}
  }
}
```

SSE 接口统一要求：

- 固定事件名集合
- 每个事件均携带可追踪标识
- 发生异常时输出标准错误事件

认证相关 JSON 错误补充要求：

- 未登录或未建立 AI 域本地会话时返回 `401`
- 中心会话失效时返回 `401`
- 错误包络 `error.details` 中应携带 `loginUrl`、`returnTo`、`authProvider`

## 7. 当前已初始化内容

当前骨架已包含：

- `health` 健康检查接口
- `auth/session` 会话读取接口
- `login`、`callback`、`logout`、`logged-out` 页面路由骨架
- `auth/login`、`auth/callback`、`auth/refresh`、`auth/logout` 预留接口
- `users/me` 当前用户接口
- `uploads/image` 上传接口预留入口
- `zhiqishu/sessions` 与 `zhiqishu/ask/stream` 骨架
- `zhiqiwen/sessions` 与 `zhiqiwen/ask/stream` 骨架

说明：

- 现阶段 `ask/stream` 为示例流式输出，用于证明统一后端工程已具备承载 SSE 的运行能力。
- `login/callback/logout` 相关路由仍需继续接入统一认证中心、共享认证包与真实中心会话探测逻辑。
- 业务 API 骨架已可承接学科接口，但仍需统一到新的跨主域鉴权错误码与登录跳转约束。

### 7.1 与 `src/routes` 实际结构对齐清单

基于当前代码目录 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/src/routes` 的实扫结果，对齐状态如下：

#### 7.1.1 已存在且与文档主方向一致

- `__root.tsx`
- `index.tsx`
- `login.tsx`
- `callback.tsx`
- `logout.tsx`
- `logged-out.tsx`
- `api.health.tsx`
- `api.auth.callback.tsx`
- `api.auth.session.tsx`
- `api.auth.login.tsx`
- `api.auth.refresh.tsx`
- `api.auth.logout.tsx`
- `api.users.me.tsx`
- `api.uploads.image.tsx`
- `api.zhiqishu.sessions.tsx`
- `api.zhiqishu.ask.stream.tsx`
- `api.zhiqiwen.sessions.tsx`
- `api.zhiqiwen.ask.stream.tsx`

#### 7.1.2 文档已声明但当前代码尚未落地

- `api.zhiqishu.sessions.$id.tsx`
- `api.zhiqishu.followup.tsx`
- `api.zhiqishu.exports.tsx`
- `api.zhiqishu.share.$id.tsx`
- `api.zhiqishu.animations.jobs.tsx`
- `api.zhiqishu.animations.jobs.$id.tsx`
- `api.zhiqiwen.sessions.$id.tsx`
- `api.zhiqiwen.ask.tsx`
- `api.zhiqiwen.followup.tsx`
- `api.zhiqiwen.exports.tsx`
- `api.zhiqiwen.share.$id.tsx`
- `api.admin.zhiqishu.audit-logs.tsx`
- `api.admin.zhiqishu.jobs.tsx`
- `api.admin.zhiqishu.templates.tsx`
- `api.admin.zhiqiwen.templates.tsx`
- `api.admin.zhiqiwen.review-cases.tsx`
- `api.admin.zhiqiwen.audit-logs.tsx`

#### 7.1.3 对齐结论

1. AI 域会话网关核心路由已经具备基础骨架。
2. 学科业务 API 目前只落了 `sessions` 与 `ask/stream` 的最小入口，尚未达到文档中“统一后端工程完整接口面”。
3. 管理接口、导出接口、分享接口、追问接口、动画接口仍属于待补齐项。

### 7.2 与 `src/server/auth` 实际结构对齐清单

基于当前代码目录 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/src/server/auth` 的实扫结果，对齐状态如下：

#### 7.2.1 已存在文件

- `cookies.ts`
- `identity.ts`
- `permissions.ts`
- `redirect.ts`
- `schemas.ts`
- `service.ts`
- `session-store.ts`
- `session-token.ts`

#### 7.2.2 结构对齐结论

1. `src/server/auth` 的文件结构已与当前文档声明基本一致。
2. 文档中当前未再声明但旧版本曾出现的 `middleware.ts` 已被移除，现状与新版文档一致。
3. 认证相关的 Cookie、身份读取、回跳校验、会话存储与令牌封装已经具备独立文件边界。

### 7.3 结构已对齐但实现语义仍未对齐的项

以下问题不是“缺文件”，而是“已有文件但实现仍停留在演示态或旧语义”：

1. `src/server/auth/service.ts`
   - 当前仍使用 `AUTH_DEMO_USER_*` 演示账号做本地密码校验。
   - 尚未对接 `auth.zhiqiranai.com/oauth2/authorize` 与 `/oauth2/token`。
   - `loginWithPassword()` 仍是本地建会话逻辑，不是 AI 域网关跳转到统一认证中心的真实实现。
2. `src/server/auth/session-store.ts`
   - 当前使用进程内 `Map` 作为会话存储。
   - 尚未对接共享会话存储或中心会话引用模型，无法满足多实例、重启恢复与中心吊销同步要求。
3. `src/server/auth/identity.ts`
   - 已支持本地会话读取和上游会话探测入口。
   - 但当前探测能力仍依赖 `getUpstreamAuthSessionEndpoint()`，尚未明确落到新方案中的统一认证中心状态探测契约。
4. `src/server/auth/schemas.ts`
   - 当前 `parseLoginInput()` 仅支持 `username + password`。
   - 尚未对齐文档中的“登录入口 / 会话网关登录”语义，也未覆盖手机号密码登录、统一回调换票参数校验等新契约。
5. `src/routes/api.auth.callback.tsx`
   - 当前只做本地回跳解析与重定向。
   - 尚未真正完成 `code`、`state`、`PKCE` 等 OAuth 回调换票逻辑。
6. `src/routes/api.auth.login.tsx`
   - 当前仍直接调用本地 `loginWithPassword()`。
   - 与文档中“AI 域会话网关登录入口”语义相比，仍缺少跳转统一认证中心与区分 HTML / API 登录入口的完整 OAuth 编排。

### 7.4 建议的直接对齐动作清单

#### 7.4.1 第一批：先对齐认证网关语义

- 将 `src/routes/api.auth.login.tsx` 改造成 AI 域登录入口处理器：
  - 浏览器请求优先 302 到 `auth.zhiqiranai.com/oauth2/authorize`
  - 非浏览器请求返回标准化 `loginUrl`
- 将 `src/routes/api.auth.callback.tsx` 改造成真实 OAuth 回调处理器：
  - 校验 `code`、`state`
  - 服务端换取 token
  - 建立 `.zhiqiran.ai` 本地主域会话
- 将 `src/server/auth/service.ts` 从“演示密码登录服务”重构为：
  - `beginLoginRedirect`
  - `exchangeAuthorizationCode`
  - `refreshLocalSession`
  - `logoutLocalSession`

#### 7.4.2 第二批：对齐共享层职责

- 将本地演示会话模型替换为共享层统一抽象：
  - 优先接入 `@zhiqiran/auth`
  - 会话引用、统一身份、错误码与回跳校验统一由共享层输出
- 将 `session-store.ts` 的进程内 `Map` 方案替换为可持久化存储或共享会话引用模型。
- 将手机号密码登录、微信扫码、验证码事务的真相源继续留在 `auth.zhiqiranai.com` 与 `zhiqiran-shared`，避免在 AI 域网关重复实现。

#### 7.4.3 第三批：补齐缺失业务路由

- 补齐 `zhiqishu`：
  - `sessions.$id`
  - `followup`
  - `exports`
  - `share.$id`
  - `animations.jobs`
  - `animations.jobs.$id`
  - `admin/*`
- 补齐 `zhiqiwen`：
  - `sessions.$id`
  - `ask`
  - `followup`
  - `exports`
  - `share.$id`
  - `admin/*`

### 7.5 当前总评

1. `src/server/auth` 已基本完成“文件级结构对齐”。
2. `src/routes` 已完成 AI 域会话网关最小骨架，但距离文档中的完整 API 面仍有明显缺口。
3. 当前最大不一致点不再是目录命名，而是认证实现语义仍偏“本地演示登录”，尚未真正切换到 `auth.zhiqiranai.com` 主导的跨主域 SSO 网关模式。

## 8. 迁移实施步骤

### 8.1 第一阶段：工程基础设施完成

- 新建 `apps/api`
- 完成 `TanStack Start + Nitro + Vite` 基础配置
- 固化统一响应、异常、SSE、请求 ID 与 AI 域鉴权骨架

### 8.2 第二阶段：AI 域会话网关落地

- 落地 `login`、`callback`、`logout`、`logged-out` 页面路由
- 落地 `/api/auth/session`、`/api/auth/login`、`/api/auth/callback`、`/api/auth/refresh`、`/api/auth/logout`
- 打通 `auth.zhiqiran.ai/login -> auth.zhiqiranai.com/oauth2/authorize -> auth.zhiqiran.ai/callback` 全链路
- 建立 `.zhiqiran.ai` 本地主域会话，并统一向 `www`、`shu`、`wen` 暴露登录入口

### 8.3 第三阶段：共享认证基础设施对齐

- 在 `zhiqiran-shared` 中对齐 `@zhiqiran/auth`、`@zhiqiran/db`、`@zhiqiran/db-schema`、`@zhiqiran/validation` 的认证职责
- 接入共享认证域表：`auth_accounts`、密码凭据、微信身份、验证码事务
- 统一本地会话读取、中心会话探测、错误码与登录跳转契约

### 8.4 第四阶段：公共接口迁移

- 迁移 `/api/users/me`
- 迁移 `/api/uploads/image`
- 把所有公共接口对齐到新的认证前置条件、`401` 错误包络与登录跳转约束

### 8.5 第五阶段：知其数接口迁移

- 先迁移 `/api/zhiqishu/sessions`
- 再迁移 `/api/zhiqishu/ask/stream`
- 继续迁移 followup、exports、share、animations、admin
- 保持与 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/3 Zhiqishu 接口与流式协议.md` 一致

### 8.6 第六阶段：知其文接口迁移

- 按既有文档冻结口径迁移 `/api/zhiqiwen/*`
- 保持与 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/2 Zhiqiwen 接口与流式协议.md` 一致

### 8.7 第七阶段：网关切流与联调

- 保持前端请求路径仍为 `/api/*`
- 在站点网关、CDN 回源层或反向代理层将 `/api/*` 反代至 `apps/api`
- 避免前端直接跨域请求 API 服务
- 验证未登录跳转、中心会话失效、刷新续期、统一登出与跨主域再授权链路

## 9. 需要特别注意的坑

### 9.1 不要把 Server Functions 当公共 API

- `Server Functions` 更适合同源内部 RPC
- 对外统一 API 必须优先使用 `Server Routes`

### 9.2 不要只靠前端路由守卫做安全保护

- 路由守卫只解决页面访问体验问题
- 数据访问权限必须在后端处理器内再次校验

### 9.3 不要让数据库读写散落在各业务前端工程

- 统一后端工程建立后，核心数据库访问应收口到 `apps/api`
- 各业务前端逐步移除本地 API/BFF 路由

### 9.4 不要让错误格式继续分散

- 所有 JSON 接口统一返回包络
- 所有 SSE 接口统一输出错误事件
- 所有写操作统一携带 `requestId`

### 9.5 不要把长任务塞进 API 实例

- 动画渲染、重型导出、批量处理继续交给 Worker
- API 工程只负责任务创建、状态查询与结果编排

### 9.6 不要急着引入跨域直连

- 现阶段优先保持 `/api/*` 同路径访问
- 通过反向代理收口，减少 Cookie、CORS、CSRF 复杂度

### 9.7 不要把 AI 域网关误当成全局认证中心

- `auth.zhiqiran.ai` 只负责 AI 域本地会话与业务 API 网关
- 账号密码、手机号密码、微信扫码、授权码与令牌真相源都在 `auth.zhiqiranai.com`
- 新增认证方式时优先扩展统一认证中心与共享层，而不是在 `apps/api` 私自实现

## 10. 后续待办

- 对接 `auth.zhiqiranai.com` 统一认证中心
- 对齐 `@zhiqiran/auth` 与共享认证域表职责
- 接入 `@zhiqiran/upload` 完成图片上传与 `file_assets` 落库
- 将知其数现有 API 路由迁移到 `apps/api`
- 按 `Zhiqiwen` 协议补齐知其文接口
- 加入集成测试、越权测试、SSE 协议测试与跨主域认证回归测试

## 11. 验收标准

- `apps/api` 可以独立 `dev/build/start`
- 能输出 `.output/server`
- 至少存在可运行的 `Server Routes`
- 已具备统一 JSON 响应与 SSE 响应能力
- 已具备统一请求 ID、AI 域本地会话鉴权与角色权限骨架
- 已有可承接 `zhiqishu`、`zhiqiwen` 的业务模块结构
- 已能按新方案完成 `401 -> loginUrl -> auth.zhiqiran.ai -> auth.zhiqiranai.com` 的登录跳转闭环
