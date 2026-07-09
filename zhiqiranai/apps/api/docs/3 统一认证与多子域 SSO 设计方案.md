# 统一认证与多子域 SSO 设计方案

## 1. 文档目标

本文件用于冻结知其然统一认证中心与多子域单点登录（SSO）的详细实施口径，明确以下问题：

- `apps/api` 如何承载 `auth.zhiqiran.ai`
- `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 如何接入统一登录
- 统一 Cookie、回跳、登出、会话校验如何设计
- 业务工程、统一 API 工程与共享认证包的职责边界如何划分

本文件适用于以下工程：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/www`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`

---

## 2. 设计结论

正式采用“**统一认证中心 + 根域会话 Cookie + 多子域 SSR/BFF 消费登录态**”方案。

核心结论如下：

1. 统一认证中心代码落在 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`，不额外新建独立仓库。
2. 统一认证中心与统一业务 API 对外统一收口到 `auth.zhiqiran.ai`。
3. 登录成功后由认证中心签发作用域为 `.zhiqiran.ai` 的会话 Cookie，使 `www`、`shu`、`wen` 三个子域天然可共享登录态。
4. `www`、`shu`、`wen` 三个业务工程不再各自实现完整登录逻辑，只负责登录跳转、登录态消费、路由守卫与权限断言。
5. 统一认证协议、Cookie 策略、回跳白名单、会话校验和单点登出逻辑统一沉淀在 `apps/api` 与 `@zhiqiran/auth` 中。
6. 业务工程之间不直接共享应用代码，但通过共享认证包和统一认证中心实现一致的身份语义。

---

## 3. 总体架构

### 3.1 逻辑架构

```mermaid
flowchart LR
  U[用户浏览器]
  WWW["www.zhiqiran.ai"]
  SHU["shu.zhiqiran.ai"]
  WEN["wen.zhiqiran.ai"]
  AUTH["auth.zhiqiran.ai\napps/api 统一认证中心"]
  API["auth.zhiqiran.ai/api/*\napps/api 统一业务 API"]
  SHARED[@zhiqiran/auth]
  DB[(user_profiles / session store / audit_logs)]

  U --> WWW
  U --> SHU
  U --> WEN
  WWW --> AUTH
  SHU --> AUTH
  WEN --> AUTH
  WWW --> API
  SHU --> API
  WEN --> API
  AUTH --> DB
  API --> DB
  WWW -. 共享认证协议 .-> SHARED
  SHU -. 共享认证协议 .-> SHARED
  WEN -. 共享认证协议 .-> SHARED
  AUTH -. 会话签发与校验 .-> SHARED
  API -. 身份读取与权限断言 .-> SHARED
```

### 3.2 部署与域名边界

| 域名               | 主要职责                                                     | 代码落点        |
| ------------------ | ------------------------------------------------------------ | --------------- |
| `www.zhiqiran.ai`  | 官网主站、品牌入口、登录按钮与登录回跳起点                   | `apps/www`      |
| `shu.zhiqiran.ai`  | 知其数独立业务站点                                           | `apps/zhiqishu` |
| `wen.zhiqiran.ai`  | 知其文独立业务站点                                           | `apps/zhiqiwen` |
| `auth.zhiqiran.ai` | 统一认证中心、登录页、回调、会话签发、单点登出、统一业务 API | `apps/api`      |

说明：

1. `apps/api` 统一通过 `auth.zhiqiran.ai/*` 暴露浏览器认证页，通过 `auth.zhiqiran.ai/api/*` 暴露认证接口与业务接口。
2. 首期不再拆分 `api.zhiqiran.ai`，避免多域名入口带来的网关与运维复杂度。
3. 后续如确有需要，可以在不改动核心代码结构的前提下再拆分独立 API 域名。

---

## 4. `apps/api` 承载 `auth.zhiqiran.ai` 的目录与路由方案

### 4.1 目录结构建议

建议在现有 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/src` 下补齐以下结构：

```text
src/
  lib/
    contracts/
      auth.ts
  routes/
    index.tsx
    login.tsx
    callback.tsx
    logout.tsx
    logged-out.tsx
    api.auth.login.tsx
    api.auth.logout.tsx
    api.auth.session.tsx
    api.auth.refresh.tsx
    api.auth.callback.tsx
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
```

职责说明：

- `routes/login.tsx`：认证中心登录页，仅在 `auth.zhiqiran.ai` 使用。
- `routes/callback.tsx`：认证中心浏览器回调页，用于处理登录成功后的继续跳转。
- `routes/logout.tsx`：认证中心退出页，可提供退出确认或退出后的跳转承接。
- `routes/logged-out.tsx`：统一退出成功后的静态承接页。
- `routes/api.auth.*.tsx`：面向业务工程与浏览器的认证接口。
- `server/auth/*`：统一认证领域服务、Cookie 生成、会话校验、回跳校验与权限断言。

### 4.2 路由设计

建议采用“浏览器页面路由 + API 路由”双层设计。

#### 4.2.1 浏览器页面路由

| Host               | Path          | 作用                                                                       |
| ------------------ | ------------- | -------------------------------------------------------------------------- |
| `auth.zhiqiran.ai` | `/login`      | 登录页，统一支持 `username + 密码` 与 `手机号 + 密码` 登录，并承接注册入口 |
| `auth.zhiqiran.ai` | `/callback`   | 浏览器回跳承接页，完成 `returnTo` 验签与跳转                               |
| `auth.zhiqiran.ai` | `/logout`     | 统一退出页                                                                 |
| `auth.zhiqiran.ai` | `/logged-out` | 退出完成页                                                                 |

#### 4.2.2 认证 API 路由

| Host               | Path                 | 方法           | 作用                                                                                           |
| ------------------ | -------------------- | -------------- | ---------------------------------------------------------------------------------------------- |
| `auth.zhiqiran.ai` | `/api/auth/login`    | `POST`         | 校验 `username + 密码` 或 `手机号 + 密码`，并在服务端归一到 `username` 后创建会话、签发 Cookie |
| `auth.zhiqiran.ai` | `/api/auth/callback` | `GET` / `POST` | 承接未来手机号、机构账号、校园账号或外部 IdP 回调                                              |
| `auth.zhiqiran.ai` | `/api/auth/session`  | `GET`          | 返回当前会话摘要                                                                               |
| `auth.zhiqiran.ai` | `/api/auth/refresh`  | `POST`         | 静默续期或刷新短期令牌                                                                         |
| `auth.zhiqiran.ai` | `/api/auth/logout`   | `POST`         | 销毁服务端会话并清理根域 Cookie                                                                |

#### 4.2.3 业务 API 路由

| Host               | Path 前缀         | 作用         |
| ------------------ | ----------------- | ------------ |
| `auth.zhiqiran.ai` | `/api/users/*`    | 用户信息接口 |
| `auth.zhiqiran.ai` | `/api/uploads/*`  | 上传接口     |
| `auth.zhiqiran.ai` | `/api/zhiqishu/*` | 知其数接口   |
| `auth.zhiqiran.ai` | `/api/zhiqiwen/*` | 知其文接口   |
| `auth.zhiqiran.ai` | `/api/admin/*`    | 管理接口     |

统一要求：

1. 认证页、认证接口和业务接口统一由 `apps/api` 提供，不再下放到业务工程。
2. 学科业务接口统一收口在 `auth.zhiqiran.ai/api/*`，不再额外拆出独立 API 域名。
3. 各业务工程的 SSR/BFF 可以保留少量本地 server route，但只做 UI 就近编排，不重复建设认证中心。

#### 4.2.4 注册与登录业务规则

统一认证中心的注册登录要求冻结如下：

1. 注册时用户必须填写手机号与密码，且必须先完成手机验证码校验，验证码校验通过后方可创建统一认证账号。
2. 登录统一支持 `username + 密码` 与 `手机号 + 密码` 两类凭证组合。
3. 无论用户以哪类凭证登录，服务端都必须解析并确认唯一 `username`，并将 `username` 纳入最终登录身份校验。
4. `email` 可保留在资料或会话摘要中作为展示信息，但不参与注册主流程、登录判定或鉴权决策。

### 4.3 Host 与路由匹配原则

`apps/api` 本身是单一工程，但可以通过反向代理、网关或站点层配置实现基于 Host 的入口区分：

1. 当 Host 为 `auth.zhiqiran.ai` 时，统一开放浏览器认证页与 `/api/*` 接口。
2. 页面路由使用 `auth.zhiqiran.ai/*`，接口路由统一使用 `auth.zhiqiran.ai/api/*`。
3. 通过路径前缀而不是额外子域划分“认证页面入口”和“业务 API 入口”，降低域名治理复杂度。

---

## 5. 统一认证会话与 Cookie 设计

### 5.1 Cookie 设计结论

统一采用服务端签发的根域 Cookie，Cookie 由 `auth.zhiqiran.ai` 设置，作用域覆盖所有 `*.zhiqiran.ai` 子域。

推荐配置如下：

| 配置项        | 建议值             | 说明                              |
| ------------- | ------------------ | --------------------------------- |
| `Cookie Name` | `zhiqiran_session` | 统一会话 Cookie 名称              |
| `Domain`      | `.zhiqiran.ai`     | 允许 `www`、`shu`、`wen` 自动携带 |
| `Path`        | `/`                | 全站点可用                        |
| `HttpOnly`    | `true`             | 禁止前端脚本直接读取              |
| `Secure`      | `true`             | 仅允许 HTTPS 传输                 |
| `SameSite`    | `Lax`              | 适配站内跳转与登录回跳场景        |
| `Max-Age`     | 按会话策略配置     | 支持短会话 + 续期策略             |

### 5.2 会话载荷建议

建议统一会话至少具备以下语义：

```ts
type AppAuthSession = {
  authenticated: boolean;
  userId: string | null;
  username: string | null;
  email?: string | null;
  role: "student" | "parent" | "teacher" | "admin" | null;
  displayName: string;
  expiresAt: string | null;
  authProvider: string | null;
  isAdmin: boolean;
};
```

说明：

1. `username` 是统一账号的核心身份标识；登录统一支持 `username + 密码` 与 `手机号 + 密码`，且服务端在会话创建前必须完成 `username` 归一与校验。
2. `email` 允许在用户信息或会话摘要中保留，但仅作为展示信息或联系信息使用，不参与登录、鉴权或会话主键生成。

### 5.3 会话存储策略

建议采用“**服务端会话记录 + 浏览器持有会话令牌**”的混合模式：

1. 浏览器仅保存会话标识或签名令牌，不保存可直接伪造身份的明文用户信息。
2. 服务端会话存储中记录 `sessionId`、`userId`、`username`、`role`、`expiresAt`、`revokedAt`、`lastSeenAt`，可选保留 `email` 仅用于展示。
3. `@zhiqiran/auth` 统一提供会话创建、解析、续期、失效与权限判断工具。
4. 业务工程和统一 API 工程统一依赖 `@zhiqiran/auth`，不允许自行拼 Cookie 或解析裸 token。

### 5.4 回跳参数约束

统一采用 `returnTo` 参数完成登录后跳回，但必须做白名单校验。

建议约束如下：

1. `returnTo` 只能指向 `https://www.zhiqiran.ai/*`、`https://shu.zhiqiran.ai/*`、`https://wen.zhiqiran.ai/*` 及其预发/灰度域名。
2. 不允许跳转到任意第三方域名，防止开放重定向风险。
3. `returnTo` 在进入认证中心后应先归一化，再在服务端进行白名单校验。

---

## 6. 三个应用接入统一登录的落地架构

### 6.1 统一接入原则

`www`、`shu`、`wen` 统一遵循以下接入口径：

1. 不在业务工程内提供主登录实现。
2. 未登录访问受保护页面时，统一跳转到 `https://auth.zhiqiran.ai/login?returnTo=当前URL`。
3. SSR、Server Functions、Server Routes、BFF 统一通过 `@zhiqiran/auth` 读取根域 Cookie。
4. 业务接口对身份的最终判定只在服务端完成，不依赖客户端缓存。
5. 若本地校验失败或会话即将过期，可由服务端向 `auth.zhiqiran.ai/api/auth/session` 或 `/api/auth/refresh` 做后置确认。

### 6.2 `apps/www` 接入方式

`apps/www` 主要职责：

- 展示官网页面
- 提供“登录 / 进入知其数 / 进入知其文”入口
- 根据当前会话决定按钮文案与跳转目标

建议实现：

1. 首页或导航栏中的“登录”按钮统一跳转 `auth.zhiqiran.ai/login`。
2. 官网 SSR 启动时读取根域 Cookie，若已登录可直接展示“进入控制台 / 进入学科产品”。
3. 官网不保存独立用户体系，不再单独维护会话协议。

### 6.3 `apps/zhiqishu` 接入方式

`apps/zhiqishu` 主要职责：

- 负责数学学科页面渲染与交互
- 在受保护页面执行登录态断言
- 调用统一业务 API 处理会话、问答、导出、动画等能力

建议实现：

1. 访问 `shu.zhiqiran.ai` 受保护路由时，SSR 先调用 `@zhiqiran/auth` 读取身份。
2. 若未登录，则 302 跳转到 `https://auth.zhiqiran.ai/login?returnTo=https://shu.zhiqiran.ai/...`。
3. 问答、导出、动画等业务请求统一打到 `auth.zhiqiran.ai/api/*`，并自动携带根域 Cookie。
4. 服务端仓储与业务接口只读取统一身份，不感知用户最初从哪个站点登录。

### 6.4 `apps/zhiqiwen` 接入方式

`apps/zhiqiwen` 与 `apps/zhiqishu` 保持一致，只是承载语文业务能力。

建议实现：

1. 访问 `wen.zhiqiran.ai` 受保护路由时，SSR 读取统一会话。
2. 未登录则跳转到 `auth.zhiqiran.ai/login`。
3. 问答、追问、导出、分享等接口统一请求 `auth.zhiqiran.ai/api/zhiqiwen/*`。
4. 语文业务只关心 `userId`、`role`、`sessionId`，不自行维护认证状态机。

### 6.5 业务工程与认证中心的接口流转图

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant WWW as www.zhiqiran.ai
  participant SHU as shu.zhiqiran.ai
  participant WEN as wen.zhiqiran.ai
  participant AUTH as auth.zhiqiran.ai
  participant API as auth.zhiqiran.ai/api/*

  B->>WWW: 访问官网
  WWW-->>B: 渲染页面与登录入口
  B->>AUTH: 点击登录并跳转 /login?returnTo=...
  AUTH-->>B: 登录页
  B->>AUTH: 提交登录表单 /api/auth/login
  AUTH-->>B: Set-Cookie Domain=.zhiqiran.ai + 302 returnTo
  B->>SHU: 访问 shu.zhiqiran.ai
  SHU->>AUTH: 服务端必要时校验 /api/auth/session
  SHU-->>B: 以已登录态渲染
  B->>API: 请求 /api/zhiqishu/*
  API-->>B: 返回数学业务数据
  B->>WEN: 访问 wen.zhiqiran.ai
  WEN->>AUTH: 服务端必要时校验 /api/auth/session
  WEN-->>B: 以已登录态渲染
  B->>API: 请求 /api/zhiqiwen/*
  API-->>B: 返回语文业务数据
```

---

## 7. 完整时序图

### 7.1 登录与回跳时序

```mermaid
sequenceDiagram
  participant U as 用户
  participant B as 浏览器
  participant APP as www / shu / wen
  participant AUTH as auth.zhiqiran.ai
  participant STORE as 会话存储

  U->>B: 打开业务站点
  B->>APP: 请求受保护页面
  APP-->>B: 302 到 auth.zhiqiran.ai/login?returnTo=当前URL
  B->>AUTH: GET /login?returnTo=当前URL
  AUTH-->>B: 返回登录页
  U->>B: 输入 username/密码 或 手机号/密码
  B->>AUTH: POST /api/auth/login
  AUTH->>STORE: 校验登录凭证并归一到 username 后创建会话
  STORE-->>AUTH: 返回 sessionId / expiresAt
  AUTH-->>B: Set-Cookie zhiqiran_session; Domain=.zhiqiran.ai; HttpOnly; Secure; SameSite=Lax
  AUTH-->>B: 302 到 returnTo
  B->>APP: 携带根域 Cookie 重新访问
  APP-->>B: 以已登录态渲染页面
```

### 7.2 会话校验时序

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant APP as shu / wen / www SSR
  participant SHARED as @zhiqiran/auth
  participant AUTH as auth.zhiqiran.ai

  B->>APP: 请求页面或业务接口
  APP->>SHARED: 读取并校验 zhiqiran_session Cookie
  alt 本地校验成功且未过期
    SHARED-->>APP: 返回 userId / role / sessionId
    APP-->>B: 返回页面或业务结果
  else 本地校验失败或接近过期
    APP->>AUTH: GET /api/auth/session 或 POST /api/auth/refresh
    AUTH-->>APP: 返回最新会话状态
    APP-->>B: 返回登录页跳转或刷新后的业务结果
  end
```

### 7.3 单点登出时序

```mermaid
sequenceDiagram
  participant U as 用户
  participant B as 浏览器
  participant APP as 当前业务站点
  participant AUTH as auth.zhiqiran.ai
  participant STORE as 会话存储

  U->>B: 点击退出登录
  B->>APP: 提交退出动作
  APP-->>B: 302 到 auth.zhiqiran.ai/logout?returnTo=当前站点
  B->>AUTH: GET /logout
  AUTH->>STORE: 标记当前 session 已失效
  AUTH-->>B: Set-Cookie zhiqiran_session=; Max-Age=0; Domain=.zhiqiran.ai
  AUTH-->>B: 302 到 returnTo 或 /logged-out
  B->>APP: 再次访问业务站点
  APP-->>B: 识别为未登录并要求重新登录
```

### 7.4 业务接口鉴权时序

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant APP as shu / wen 前端
  participant API as auth.zhiqiran.ai/api/*
  participant SHARED as @zhiqiran/auth

  B->>APP: 发起业务操作
  APP->>API: 请求 /api/zhiqishu/* 或 /api/zhiqiwen/*
  API->>SHARED: 从 Cookie / Header 读取请求身份
  alt 已登录
    SHARED-->>API: 返回 userId / role
    API-->>APP: 返回业务结果
  else 未登录或会话失效
    SHARED-->>API: 返回匿名身份
    API-->>APP: 401 API_AUTH_REQUIRED
    APP-->>B: 跳转 auth.zhiqiran.ai/login?returnTo=当前URL
  end
```

---

## 8. 环境变量建议

建议在统一认证中心与业务工程中增加以下环境变量：

```env
AUTH_PROVIDER=zhiqiran_auth
AUTH_BASE_URL=https://auth.zhiqiran.ai
AUTH_API_BASE_URL=https://auth.zhiqiran.ai
AUTH_COOKIE_NAME=zhiqiran_session
AUTH_COOKIE_DOMAIN=.zhiqiran.ai
AUTH_SESSION_SECRET=***
AUTH_JWT_ISSUER=zhiqiran-auth
AUTH_JWT_AUDIENCE=zhiqiran-apps
AUTH_ALLOWED_RETURN_TO_ORIGINS=https://www.zhiqiran.ai,https://shu.zhiqiran.ai,https://wen.zhiqiran.ai
```

预发和灰度环境需要分别补充：

- `https://staging-www.zhiqiran.ai`
- `https://staging-shu.zhiqiran.ai`
- `https://staging-wen.zhiqiran.ai`
- `https://gray-www.zhiqiran.ai`
- `https://gray-shu.zhiqiran.ai`
- `https://gray-wen.zhiqiran.ai`

---

## 9. 安全与风控要求

1. 所有认证页、认证接口和业务域名统一启用 HTTPS。
2. 统一会话 Cookie 必须启用 `HttpOnly` 与 `Secure`。
3. `returnTo` 必须做服务端白名单校验，禁止开放重定向。
4. 业务工程不得在前端持久化明文访问令牌。
5. 管理接口除登录态外还必须额外校验 `role` 与权限声明。
6. 登出必须同时完成服务端会话失效与浏览器 Cookie 清理，避免“前端退出但服务端仍有效”。
7. 审计日志中必须记录 `requestId`、`sessionId`、`userId`、`originHost`、`bizModule`、`action`。

---

## 10. 实施步骤建议

### 10.1 第一阶段

1. 在 `apps/api` 中补齐认证中心目录与路由。
2. 在 `@zhiqiran/auth` 中冻结会话创建、解析、续期与权限判断能力。
3. 打通 `auth.zhiqiran.ai/login`、`/api/auth/login`、`/api/auth/session`、`/api/auth/logout`。

### 10.2 第二阶段

1. `apps/www` 接入登录入口与会话感知。
2. `apps/zhiqishu` 移除业务内独立登录实现，改为统一跳转认证中心并请求 `auth.zhiqiran.ai/api/*`。
3. `apps/zhiqiwen` 直接按统一认证协议落地。

### 10.3 第三阶段

1. 增加 `refresh`、多端会话管理与单点登出增强能力。
2. 强化手机号验证码能力，用于注册校验、账号安全校验与未来身份增强场景。
3. 增加统一账号安全策略，如设备管理、风控审计与异常登录告警。

---

## 11. 实施结论

1. `apps/api` 是统一认证中心与统一后端 API 的推荐承载工程。
2. `auth.zhiqiran.ai/*` 承载认证页面入口，`auth.zhiqiran.ai/api/*` 承载认证接口与业务接口。
3. `www`、`shu`、`wen` 通过根域 Cookie 和统一认证包实现多子域 SSO。
4. 业务工程只消费登录态，不再重复建设登录页、会话解析与登出逻辑。
5. 统一认证协议、接口时序和安全策略以本文件为实施真相源。
