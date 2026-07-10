# 统一认证与多域名 SSO 设计方案

## 1. 文档目标

本文件用于冻结知其然统一认证中心的跨主域单点登录实施口径，解决以下问题：

- `zhiqiran.ai` 与 `zhiqiranai.com` 两个不同主域名之间如何实现统一登录
- 为什么原有“根域 Cookie 共享”方案不能覆盖跨主域场景
- `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 如何承载统一认证中心 `auth.zhiqiranai.com`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 如何从“认证真相源”调整为 `zhiqiran.ai` 域会话网关与业务 API
- `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai`、`www.zhiqiranai.com` 如何按 OAuth 2.0 标准接入
- 跨域 Cookie、授权码、访问令牌、刷新令牌、登出与异常处理如何设计

---

## 2. 域名与代码映射冻结

### 2.1 仓库与主域映射

| 代码根路径                                            | 对应主域名       | 说明                          |
| ----------------------------------------------------- | ---------------- | ----------------------------- |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranai`  | `zhiqiran.ai`    | AI 域业务工程与 AI 域 API     |
| `/Users/anray/Documents/project/zhiqiran/zhiqirancom` | `zhiqiranai.com` | 认证中心所在主域与 COM 域站点 |

### 2.2 工程与子域映射

| 代码路径                                                           | 对应域名              | 角色定位                                             |
| ------------------------------------------------------------------ | --------------------- | ---------------------------------------------------- |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/www`      | `www.zhiqiran.ai`     | AI 域官网入口应用                                    |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu` | `shu.zhiqiran.ai`     | AI 域数学业务应用                                    |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen` | `wen.zhiqiran.ai`     | AI 域语文业务应用                                    |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`      | `auth.zhiqiran.ai`    | AI 域会话网关、统一业务 API、跨域 OAuth 客户端代理   |
| `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`     | `auth.zhiqiranai.com` | 统一认证中心 SSO-Server，OAuth 2.0 / OIDC 授权服务器 |
| `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/www`     | `www.zhiqiranai.com`  | COM 域官网入口应用                                   |

---

## 3. 设计结论

正式采用“**统一认证中心 `auth.zhiqiranai.com` + OAuth 2.0 Authorization Code with PKCE + 各主域本地会话 Cookie + 共享认证包消费登录态**”方案。

核心结论如下：

1. 统一认证中心唯一真相源落在 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`，对外域名固定为 `auth.zhiqiranai.com`。
2. 跨主域登录状态传递不再依赖 Cookie 直接共享，而是依赖 OAuth 2.0 授权码回跳与服务端换票。
3. `auth.zhiqiranai.com` 负责统一登录、全局 SSO 会话、OAuth 2.0 / OIDC 端点、令牌签发、刷新、吊销、会话审计与单点登出。
4. `auth.zhiqiran.ai` 不再承担全局认证真相源职责，调整为 `zhiqiran.ai` 域的本地会话网关与业务 API 网关；其本地会话仍服务 `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai`。
5. `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 统一通过 `auth.zhiqiran.ai` 发起登录入口，再由 `auth.zhiqiran.ai` 跳转到 `auth.zhiqiranai.com` 完成授权。
6. `www.zhiqiranai.com` 直接作为 OAuth 客户端接入 `auth.zhiqiranai.com`，不额外绕行 AI 域网关。
7. 不允许在浏览器持久化明文访问令牌或刷新令牌；浏览器只持有 HttpOnly 本地会话 Cookie。
8. `username` 仍是统一账号的唯一登录标识，`email` 仅保留为展示或联系信息，不参与登录判定与鉴权。
9. `@zhiqiran/auth` 继续作为所有应用读取本地会话、解析统一身份、执行权限判断的事实源。

---

## 4. 为什么必须从根域 Cookie 方案升级

### 4.1 原方案边界

旧方案依赖 `.zhiqiran.ai` 根域 Cookie，仅适用于以下场景：

- `www.zhiqiran.ai`
- `shu.zhiqiran.ai`
- `wen.zhiqiran.ai`
- `auth.zhiqiran.ai`

该方案的前提是 Cookie `Domain` 必须与目标站点同属同一可注册主域名。

### 4.2 跨主域限制

浏览器不会允许 `auth.zhiqiran.ai` 为 `zhiqiranai.com` 写入 Cookie，也不会允许 `auth.zhiqiranai.com` 为 `zhiqiran.ai` 直接写入 Cookie。因此以下需求无法通过“共享一枚根域 Cookie”实现：

1. 用户先在 `shu.zhiqiran.ai` 登录，再访问 `www.zhiqiranai.com` 时自动识别登录态。
2. 用户先在 `www.zhiqiranai.com` 登录，再访问 `wen.zhiqiran.ai` 时自动识别登录态。
3. 统一认证中心需要同时管理两个主域名下的应用登录状态。

### 4.3 升级原则

跨主域 SSO 必须采用“**中心化授权服务器 + 重定向授权码 + 每个主域本地建会话**”的模式：

1. 中心认证状态保存在 `auth.zhiqiranai.com`。
2. 应用间不共享主域 Cookie，只共享由授权服务器签发的短期授权码与标准令牌语义。
3. 每个主域在自己的域内设置本地 HttpOnly 会话 Cookie。
4. 用户跨主域访问时，通过重定向到统一认证中心完成无感再授权，而不是跨主域直接读写 Cookie。

---

## 5. 总体架构

### 5.1 角色划分

| 角色                                 | 对应域名                                                                      | 说明                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 授权服务器 Authorization Server      | `auth.zhiqiranai.com`                                                         | 用户认证、授权码签发、令牌签发、刷新、吊销、登出、JWKS、UserInfo                                        |
| AI 域会话网关 Domain Session Gateway | `auth.zhiqiran.ai`                                                            | 代理 `zhiqiran.ai` 域登录入口、处理 OAuth 回调、设置 `.zhiqiran.ai` 本地会话 Cookie、提供 AI 域业务 API |
| 业务客户端 OAuth Client              | `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai`、`www.zhiqiranai.com` | 仅消费登录态，不自己实现账号体系                                                                        |
| 共享认证包                           | `@zhiqiran/auth`                                                              | 读取本地会话、构建统一身份、权限判断、刷新调用封装                                                      |
| 会话与审计存储                       | 统一数据库 / session store / audit logs                                       | 记录用户、授权码、刷新令牌、会话、审计日志                                                              |

### 5.2 逻辑架构

```mermaid
flowchart LR
  U[用户浏览器]
  WWWAI["www.zhiqiran.ai"]
  SHU["shu.zhiqiran.ai"]
  WEN["wen.zhiqiran.ai"]
  AUTHAI["auth.zhiqiran.ai\nAI 域会话网关 + 业务 API"]
  WWWCOM["www.zhiqiranai.com"]
  AUTHCOM["auth.zhiqiranai.com\n统一认证中心 SSO-Server"]
  SHARED[@zhiqiran/auth]
  DB[(user_profiles / oauth store / session store / audit_logs)]

  U --> WWWAI
  U --> SHU
  U --> WEN
  U --> WWWCOM

  WWWAI --> AUTHAI
  SHU --> AUTHAI
  WEN --> AUTHAI
  AUTHAI --> AUTHCOM
  WWWCOM --> AUTHCOM

  AUTHCOM --> DB
  AUTHAI --> DB

  WWWAI -. 本地会话消费 .-> SHARED
  SHU -. 本地会话消费 .-> SHARED
  WEN -. 本地会话消费 .-> SHARED
  WWWCOM -. 本地会话消费 .-> SHARED
  AUTHAI -. 本地会话消费 .-> SHARED
  AUTHCOM -. 令牌签发与校验 .-> SHARED
```

### 5.3 分层原则

1. `auth.zhiqiranai.com` 是唯一授权真相源，所有 OAuth 2.0 / OIDC 协议语义以此为准。
2. `auth.zhiqiran.ai` 是 `zhiqiran.ai` 域本地登录态的建立者，而不是全局身份真相源。
3. 业务应用只消费本地域会话，不直接在前端拼装授权码、访问令牌或刷新令牌。
4. 需要跨主域识别登录状态时，统一通过跳转到 `auth.zhiqiranai.com` 触发再次授权。

---

## 6. `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 承载统一认证中心的方案

### 6.1 技术选型结论

`auth.zhiqiranai.com` 采用 TanStack Start 生态内的 `@zitadel/tanstack-auth` 作为统一认证核心集成层，实现以下能力：

1. 基于标准 HTTP Handler 暴露认证入口，适配 TanStack Start 文件路由。
2. 以服务端会话管理方式收口 OAuth 2.0 / OIDC 登录、回调、登出与会话读取。
3. 为统一认证中心提供 `handlers`、`getSession()`、`auth()` 等服务端原语。
4. 在此基础上补充知其然自定义能力：
   - `username + 密码` 与 `手机号 + 密码` 登录归一到 `username`
   - OAuth 客户端注册与白名单管理
   - 授权码、访问令牌、刷新令牌、会话与审计落库
   - AI 域会话网关对接
   - 单点登出通知与令牌吊销

### 6.2 建议目录结构

建议在现有 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/src` 下补齐如下结构：

```text
src/
  lib/
    contracts/
      auth.ts
      common.ts
  routes/
    index.tsx
    login.tsx
    logout.tsx
    logged-out.tsx
    api.auth.$.tsx
    oauth2.authorize.tsx
    oauth2.token.tsx
    oauth2.jwks.tsx
    oauth2.userinfo.tsx
    oauth2.introspect.tsx
    oauth2.revoke.tsx
    oauth2.end-session.tsx
    oauth2.backchannel-logout.tsx
    api.auth.session.tsx
    api.auth.refresh.tsx
  server/
    auth/
      auth.server.ts
      clients.ts
      cookies.ts
      identity.ts
      login-service.ts
      oauth-service.ts
      token-service.ts
      transaction-store.ts
      session-store.ts
      jwks.ts
      redirect.ts
      schemas.ts
      permissions.ts
      audit.ts
```

### 6.3 路由职责

#### 6.3.1 浏览器页面路由

| Host                  | Path          | 作用                              |
| --------------------- | ------------- | --------------------------------- |
| `auth.zhiqiranai.com` | `/login`      | 统一登录页，承接用户名/手机号登录 |
| `auth.zhiqiranai.com` | `/logout`     | 退出确认页，可展示受影响应用      |
| `auth.zhiqiranai.com` | `/logged-out` | 登出完成页                        |

#### 6.3.2 TanStack Auth 集成路由

| Host                  | Path          | 方法           | 作用                                                                                          |
| --------------------- | ------------- | -------------- | --------------------------------------------------------------------------------------------- |
| `auth.zhiqiranai.com` | `/api/auth/$` | `GET` / `POST` | `@zitadel/tanstack-auth` catch-all 处理器，承接 signin、signout、callback、session 等内部路由 |

#### 6.3.3 对外标准 OAuth 2.0 / OIDC 路由

| Host                  | Path                         | 方法           | 作用                                |
| --------------------- | ---------------------------- | -------------- | ----------------------------------- |
| `auth.zhiqiranai.com` | `/oauth2/authorize`          | `GET`          | 授权端点，签发 authorization code   |
| `auth.zhiqiranai.com` | `/oauth2/token`              | `POST`         | 令牌端点，交换 code / refresh token |
| `auth.zhiqiranai.com` | `/oauth2/jwks`               | `GET`          | 公钥端点，供资源服务验证 JWT        |
| `auth.zhiqiranai.com` | `/oauth2/userinfo`           | `GET`          | 用户信息端点                        |
| `auth.zhiqiranai.com` | `/oauth2/introspect`         | `POST`         | 令牌与会话状态探测                  |
| `auth.zhiqiranai.com` | `/oauth2/revoke`             | `POST`         | 刷新令牌或访问令牌吊销              |
| `auth.zhiqiranai.com` | `/oauth2/end-session`        | `GET` / `POST` | 前端登出与统一回跳                  |
| `auth.zhiqiranai.com` | `/oauth2/backchannel-logout` | `POST`         | 可选的后端登出通知入口              |

### 6.4 OAuth 客户端注册建议

| client_id       | 对应域名             | redirect_uri                               | 说明                              |
| --------------- | -------------------- | ------------------------------------------ | --------------------------------- |
| `zr-ai-gateway` | `auth.zhiqiran.ai`   | `https://auth.zhiqiran.ai/callback`        | `zhiqiran.ai` 域统一 OAuth 客户端 |
| `zr-www-com`    | `www.zhiqiranai.com` | `https://www.zhiqiranai.com/auth/callback` | COM 域官网客户端                  |

说明：

1. `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 首期不各自注册独立 OAuth 客户端，而是统一经由 `auth.zhiqiran.ai` 完成登录入口与本地会话建立。
2. 若未来 `zhiqiran.ai` 域应用需要独立授权边界，可按业务线拆分更多 `client_id`，但首期建议收口到 `zr-ai-gateway`。
3. 每个 `client_id` 必须绑定固定 `redirect_uri` 白名单，禁止通配。

---

## 7. OAuth 2.0 授权流程设计

### 7.1 推荐协议

统一采用“**OAuth 2.0 Authorization Code with PKCE + OIDC 身份声明**”方案：

1. 前端浏览器只接触授权跳转，不直接持久化访问令牌或刷新令牌。
2. 服务端使用授权码换票，建立本地主域会话。
3. 身份识别采用 OIDC 标准声明，并继续收敛为项目内 `AppAuthSession`。
4. 禁止使用 Implicit Flow。

### 7.2 `zhiqiran.ai` 域登录流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as www/shu/wen.zhiqiran.ai
  participant AIGW as auth.zhiqiran.ai
  participant SSO as auth.zhiqiranai.com
  participant STORE as oauth/session store

  U->>APP: 访问受保护页面
  APP-->>U: 302 到 auth.zhiqiran.ai/login?returnTo=当前URL
  U->>AIGW: GET /login?returnTo=...
  AIGW->>AIGW: 生成 state / nonce / code_verifier
  AIGW-->>U: 302 到 auth.zhiqiranai.com/oauth2/authorize
  U->>SSO: GET /oauth2/authorize?client_id=zr-ai-gateway...
  alt SSO 全局会话有效
    SSO->>STORE: 直接创建 authorization code
  else 未登录
    SSO-->>U: 返回登录页
    U->>SSO: 提交 username+密码 或 手机号+密码
    SSO->>STORE: 校验并归一到 username，创建全局会话与 authorization code
  end
  SSO-->>U: 302 到 https://auth.zhiqiran.ai/callback?code=...&state=...
  U->>AIGW: GET /callback?code=...&state=...
  AIGW->>SSO: POST /oauth2/token 换取 token
  SSO-->>AIGW: 返回 access_token / refresh_token / id_token
  AIGW->>AIGW: 建立 .zhiqiran.ai 本地会话 Cookie
  AIGW-->>U: 302 到 returnTo
  U->>APP: 重新访问业务页并自动携带 .zhiqiran.ai Cookie
  APP-->>U: 以已登录态渲染
```

### 7.3 `zhiqiranai.com` 域登录流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as www.zhiqiranai.com
  participant SSO as auth.zhiqiranai.com

  U->>APP: 访问受保护页面
  APP-->>U: 302 到 auth.zhiqiranai.com/oauth2/authorize?client_id=zr-www-com
  U->>SSO: GET /oauth2/authorize
  alt SSO 全局会话有效
    SSO-->>U: 直接 302 到 www.zhiqiranai.com/auth/callback?code=...&state=...
  else 未登录
    SSO-->>U: 返回登录页并登录
    SSO-->>U: 302 到 www.zhiqiranai.com/auth/callback?code=...&state=...
  end
  U->>APP: GET /auth/callback?code=...&state=...
  APP->>SSO: POST /oauth2/token 换取 token
  APP-->>U: Set-Cookie 本地主域会话 + 302 回原页面
```

### 7.4 跨主域登录状态传递机制

跨主域 SSO 的关键不是共享 Cookie，而是共享 `auth.zhiqiranai.com` 的全局登录会话：

1. 用户先在 `shu.zhiqiran.ai` 登录后，浏览器会在 `auth.zhiqiranai.com` 持有全局 SSO Cookie。
2. 随后访问 `www.zhiqiranai.com` 时，应用再次重定向到 `auth.zhiqiranai.com/oauth2/authorize`。
3. 由于浏览器已携带 `auth.zhiqiranai.com` 的全局 SSO Cookie，认证中心无需再次输入账号密码，可直接签发新的 authorization code。
4. 新站点使用该 code 在服务端换票并建立自己的本地主域会话。

### 7.5 刷新流程

1. 各客户端本地会话接近过期时，由服务端调用 `POST /oauth2/token` 执行 `grant_type=refresh_token`。
2. 刷新令牌必须采用轮换策略，旧刷新令牌立即失效。
3. 刷新成功后：
   - 更新客户端本地会话过期时间
   - 替换存储中的 refresh token 引用
   - 记录审计事件
4. 刷新失败时，本地会话降级为未登录，并触发重新授权。

### 7.6 登出流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as 当前应用
  participant AIGW as auth.zhiqiran.ai
  participant SSO as auth.zhiqiranai.com

  U->>APP: 点击退出
  alt 当前在 zhiqiran.ai 域
    APP-->>U: 302 到 auth.zhiqiran.ai/logout?returnTo=...
    U->>AIGW: GET /logout
    AIGW->>SSO: POST /oauth2/revoke 或 /oauth2/end-session
    AIGW-->>U: 清理 .zhiqiran.ai Cookie 后跳转 logged-out
  else 当前在 zhiqiranai.com 域
    APP->>SSO: 调用 /oauth2/end-session
    SSO-->>U: 清理本地 Cookie 与全局 SSO Cookie
  end
```

---

## 8. 跨域 Cookie 配置规则

### 8.1 设计原则

1. 不存在一枚可同时覆盖 `zhiqiran.ai` 与 `zhiqiranai.com` 的合法 Cookie。
2. `auth.zhiqiranai.com` 仅保存“全局 SSO 会话 Cookie”。
3. `zhiqiran.ai` 域与 `zhiqiranai.com` 域分别保存自己的“本地应用会话 Cookie”。
4. 所有 Cookie 均必须为 `HttpOnly + Secure`。
5. 所有回跳事务 Cookie 均必须短时有效且一次性使用。

### 8.2 Cookie 矩阵

| Cookie                    | 设置域名                                      | Domain                         | Path | SameSite | 作用                                               |
| ------------------------- | --------------------------------------------- | ------------------------------ | ---- | -------- | -------------------------------------------------- |
| `__Host-zr_sso`           | `auth.zhiqiranai.com`                         | 不设置，Host-Only              | `/`  | `Lax`    | 统一认证中心全局 SSO 会话                          |
| `__Secure-zr_ai_session`  | `auth.zhiqiran.ai`                            | `.zhiqiran.ai`                 | `/`  | `Lax`    | AI 域本地登录态，供 `www/shu/wen.zhiqiran.ai` 共享 |
| `__Secure-zr_com_session` | `www.zhiqiranai.com` 或 `auth.zhiqiranai.com` | `.zhiqiranai.com` 或 Host-Only | `/`  | `Lax`    | COM 域本地登录态                                   |
| `__Host-zr_oauth_tx`      | 发起授权的一侧                                | 不设置，Host-Only              | `/`  | `Lax`    | 存放 `state`、`nonce`、`code_verifier` 引用        |

### 8.3 Cookie 落地要求

1. `__Host-zr_sso` 必须使用 Host-Only 约束，避免泄露到其他 `*.zhiqiranai.com` 子域。
2. `__Secure-zr_ai_session` 允许 `www`、`shu`、`wen` 共享 AI 域登录态，但其真实身份仍可由 `auth.zhiqiranai.com` 统一刷新或吊销。
3. `__Secure-zr_com_session` 首期仅服务 `www.zhiqiranai.com`；如后续出现更多 COM 域业务站点，可再评估是否扩展为 `.zhiqiranai.com` 根域 Cookie。
4. 不允许通过 URL、`localStorage`、`sessionStorage`、`IndexedDB` 持久化 access token 或 refresh token。

---

## 9. 令牌安全管理策略

### 9.1 令牌类型与用途

| 令牌类型             | 存续建议             | 使用方式                | 安全要求                                       |
| -------------------- | -------------------- | ----------------------- | ---------------------------------------------- |
| `authorization_code` | 60 秒以内            | 仅服务端换票一次        | 单次使用，绑定 `client_id` 与 `code_challenge` |
| `access_token`       | 5 到 10 分钟         | 服务端访问受保护资源    | 不落浏览器持久化存储，校验 `iss`、`aud`、`exp` |
| `refresh_token`      | 7 到 30 天           | 服务端刷新 access token | 必须轮换，支持撤销与重放检测                   |
| `id_token`           | 与 access token 接近 | 读取身份声明            | 校验 `nonce`、`iss`、`aud`，仅服务端消费       |

### 9.2 安全策略冻结

1. `state` 必须绑定发起站点、`returnTo`、事务 ID 与过期时间，防止 CSRF 与开放重定向。
2. `code_verifier` 只能保存在服务端事务存储或短期 HttpOnly 事务 Cookie 中，不得下发到浏览器可读存储。
3. `redirect_uri` 必须与客户端注册表完全匹配，禁止模糊匹配与通配符。
4. `access_token` 的 `audience` 必须显式区分 `zhiqiran.ai-apps`、`zhiqiranai.com-apps`、`zhiqiran-api` 等资源集合。
5. 刷新令牌一旦旋转，旧令牌立即标记为 `revoked`；若旧令牌再次出现，应触发整条会话链路失效与风控告警。
6. 所有令牌签发、刷新、吊销与异常拒绝都必须写入审计日志。
7. 管理接口除登录态外，还必须继续做 `role` 与权限声明校验。

### 9.3 本地会话载荷建议

建议各应用最终消费的统一会话继续保持如下语义：

```ts
type AppAuthSession = {
  authenticated: boolean;
  userId: string | null;
  username: string | null;
  email?: string | null;
  role: "student" | "parent" | "teacher" | "admin" | null;
  displayName: string;
  expiresAt: string | null;
  authProvider: "zhiqiran-sso" | null;
  issuer: "https://auth.zhiqiranai.com" | null;
  sessionId: string | null;
  globalSessionId: string | null;
  isAdmin: boolean;
};
```

说明：

1. `username` 是唯一登录标识。
2. `email` 仅用于展示或联系信息。
3. `sessionId` 表示本地主域会话。
4. `globalSessionId` 表示 `auth.zhiqiranai.com` 全局登录会话，可用于统一吊销与审计追踪。

---

## 10. 各业务应用接入规范

### 10.1 通用接入原则

1. 业务应用不得自行实现账号密码认证。
2. 业务应用必须通过 SSR / BFF 使用 `@zhiqiran/auth` 读取本地 HttpOnly 会话。
3. 业务应用不得在浏览器直接调用 `/oauth2/token`。
4. 业务应用鉴权失败时，应执行“重新授权”而不是提示用户手动清 Cookie。

### 10.2 `apps/www` 对应 `www.zhiqiran.ai`

职责：

- 官网入口
- 展示登录状态
- 跳转 AI 域统一登录入口

接入口径：

1. 登录按钮统一跳转 `https://auth.zhiqiran.ai/login?returnTo=https://www.zhiqiran.ai/...`。
2. SSR 启动时通过 `@zhiqiran/auth` 读取 `.zhiqiran.ai` 本地会话。
3. 会话不存在时展示匿名态；进入受保护区域时再跳转登录。

### 10.3 `apps/zhiqishu` 对应 `shu.zhiqiran.ai`

职责：

- 数学学科业务页面
- 受保护路由守卫
- 业务 API 调用

接入口径：

1. 未登录访问受保护页面时，302 到 `https://auth.zhiqiran.ai/login?returnTo=https://shu.zhiqiran.ai/...`。
2. 服务端优先读取 `.zhiqiran.ai` 本地会话；本地会话可选向 `auth.zhiqiran.ai/api/auth/session` 做二次确认。
3. 业务请求仍统一发送到 `https://auth.zhiqiran.ai/api/*`，由 AI 域 API 网关基于统一身份做鉴权。

### 10.4 `apps/zhiqiwen` 对应 `wen.zhiqiran.ai`

接入规则与 `apps/zhiqishu` 保持一致，只是消费的业务 API 为 `https://auth.zhiqiran.ai/api/zhiqiwen/*`。

### 10.5 `apps/api` 对应 `auth.zhiqiran.ai`

职责调整如下：

1. 不再承担全局 OAuth 2.0 授权服务器职责。
2. 对 `zhiqiran.ai` 域暴露统一登录入口 `/login`、回调 `/callback`、退出 `/logout`、会话 `/api/auth/session`、刷新 `/api/auth/refresh`。
3. 作为 `zr-ai-gateway` 客户端，负责与 `auth.zhiqiranai.com` 交换 code / refresh token。
4. 负责在 AI 域设置 `.zhiqiran.ai` 本地会话 Cookie。
5. 继续作为 AI 域业务 API 网关，供 `www`、`shu`、`wen` 访问。

### 10.6 `apps/www` 对应 `www.zhiqiranai.com`

职责：

- COM 域官网入口
- 直接接入统一认证中心

接入口径：

1. 未登录访问受保护区域时，直接跳转 `https://auth.zhiqiranai.com/oauth2/authorize?...client_id=zr-www-com...`。
2. 回调路由为 `https://www.zhiqiranai.com/auth/callback`。
3. 回调完成后只在 `zhiqiranai.com` 域建立本地会话，不尝试直接写入 `zhiqiran.ai` 域 Cookie。

---

## 11. 会话校验与资源访问策略

### 11.1 本地优先、中心兜底

统一采用“**本地会话优先校验，中心令牌状态兜底**”策略：

1. 业务应用优先通过 `@zhiqiran/auth` 读取本地会话。
2. 本地会话未过期且签名有效时，直接消费。
3. 本地会话即将过期、刷新失败或存在风控命中时，再向中心执行刷新或 introspection。

### 11.2 AI 域业务 API 校验

`auth.zhiqiran.ai/api/*` 的服务端鉴权规则：

1. 读取 `.zhiqiran.ai` 本地会话 Cookie。
2. 必要时使用与 `globalSessionId` 或 refresh token 关联的存储引用向 `auth.zhiqiranai.com` 探测状态。
3. 若中心会话已吊销，立即清理 AI 域本地会话并返回 `401 API_AUTH_REQUIRED`。

### 11.3 COM 域业务校验

`www.zhiqiranai.com` 同理，只是其本地会话与中心授权服务器位于同一主域，因此刷新链路可以更直接，但语义上仍视为“本地会话 + 中心会话”双层模型。

---

## 12. 异常处理机制

| 场景                         | 服务端处理                               | 用户侧表现                             |
| ---------------------------- | ---------------------------------------- | -------------------------------------- |
| `redirect_uri` 不在白名单    | 拒绝授权，请求记审计                     | 展示“应用配置异常，请联系管理员”       |
| `state` 不匹配或过期         | 拒绝回调，销毁事务状态                   | 展示“登录已失效，请重试”               |
| `code_verifier` 校验失败     | 拒绝换票，标记风险事件                   | 强制重新登录                           |
| 授权码被重复使用             | 拒绝换票并记录重放                       | 强制重新登录，必要时冻结会话           |
| refresh token 已撤销         | 清理本地会话并返回未登录                 | 跳转登录页                             |
| 中心认证服务暂不可用         | 返回 `503`，保留当前本地会话但禁止新授权 | 展示“认证服务暂不可用”                 |
| 局部登出成功、中心登出失败   | 清理本地会话并记录补偿任务               | 提示“当前站点已退出，中心退出稍后完成” |
| 本地会话存在但中心会话已失效 | 本地会话立即失效                         | 跳转到统一登录                         |

补充要求：

1. 所有异常都必须携带 `requestId`。
2. 审计日志必须记录 `requestId`、`sessionId`、`globalSessionId`、`userId`、`clientId`、`originHost`、`action`、`result`。
3. 对外错误消息保持可理解但不泄露底层校验细节。

---

## 13. 环境变量建议

### 13.1 `auth.zhiqiranai.com` 统一认证中心

```env
AUTH_PROVIDER=zhiqiran_sso
AUTH_BASE_URL=https://auth.zhiqiranai.com
AUTH_PUBLIC_ISSUER=https://auth.zhiqiranai.com
AUTH_TANSTACK_SECRET=***
AUTH_GLOBAL_COOKIE_NAME=__Host-zr_sso
AUTH_ACCESS_TOKEN_TTL_SECONDS=600
AUTH_REFRESH_TOKEN_TTL_SECONDS=2592000
AUTH_CODE_TTL_SECONDS=60
AUTH_ALLOWED_REDIRECT_URIS=https://auth.zhiqiran.ai/callback,https://www.zhiqiranai.com/auth/callback
AUTH_ALLOWED_POST_LOGOUT_REDIRECT_URIS=https://auth.zhiqiran.ai/logged-out,https://www.zhiqiran.ai,https://shu.zhiqiran.ai,https://wen.zhiqiran.ai,https://www.zhiqiranai.com
AUTH_JWT_ISSUER=https://auth.zhiqiranai.com
AUTH_JWT_AUDIENCES=zhiqiran-ai-apps,zhiqiran-com-apps,zhiqiran-api
AUTH_JWKS_KID=***
AUTH_SESSION_SECRET=***
AUTH_ALLOWED_RETURN_TO_ORIGINS=https://www.zhiqiran.ai,https://shu.zhiqiran.ai,https://wen.zhiqiran.ai,https://www.zhiqiranai.com
```

### 13.2 `auth.zhiqiran.ai` AI 域会话网关

```env
AUTH_SSO_SERVER_BASE_URL=https://auth.zhiqiranai.com
AUTH_OAUTH_CLIENT_ID=zr-ai-gateway
AUTH_OAUTH_CLIENT_SECRET=***
AUTH_COOKIE_NAME=__Secure-zr_ai_session
AUTH_COOKIE_DOMAIN=.zhiqiran.ai
AUTH_CALLBACK_URL=https://auth.zhiqiran.ai/callback
AUTH_ALLOWED_RETURN_TO_ORIGINS=https://www.zhiqiran.ai,https://shu.zhiqiran.ai,https://wen.zhiqiran.ai
AUTH_SESSION_SECRET=***
```

### 13.3 `www.zhiqiranai.com` 业务应用

```env
AUTH_SSO_SERVER_BASE_URL=https://auth.zhiqiranai.com
AUTH_OAUTH_CLIENT_ID=zr-www-com
AUTH_OAUTH_CLIENT_SECRET=***
AUTH_CALLBACK_URL=https://www.zhiqiranai.com/auth/callback
AUTH_COOKIE_NAME=__Secure-zr_com_session
AUTH_COOKIE_DOMAIN=.zhiqiranai.com
AUTH_SESSION_SECRET=***
```

预发与灰度环境需分别追加对应域名：

- `https://staging-www.zhiqiran.ai`
- `https://staging-shu.zhiqiran.ai`
- `https://staging-wen.zhiqiran.ai`
- `https://staging-auth.zhiqiran.ai`
- `https://staging-auth.zhiqiranai.com`
- `https://staging-www.zhiqiranai.com`
- `https://gray-www.zhiqiran.ai`
- `https://gray-shu.zhiqiran.ai`
- `https://gray-wen.zhiqiran.ai`
- `https://gray-auth.zhiqiran.ai`
- `https://gray-auth.zhiqiranai.com`
- `https://gray-www.zhiqiranai.com`

---

## 14. 安全与风控要求

1. 所有认证页、回调页、认证接口和业务域名统一启用 HTTPS。
2. 统一认证中心与各域本地会话 Cookie 均必须启用 `HttpOnly` 与 `Secure`。
3. 所有授权请求必须包含 `state`，所有 OIDC 登录必须包含 `nonce`，所有授权码流程必须启用 PKCE。
4. 不允许在浏览器持久化 access token、refresh token、id token。
5. `returnTo`、`redirect_uri`、`post_logout_redirect_uri` 必须服务端白名单校验。
6. 登出必须同时处理本地主域会话失效与中心会话注销，避免“局部退出、全局仍有效”的假登出。
7. 管理接口必须基于登录态 + 角色 + 权限声明三层校验。
8. 审计日志必须覆盖登录成功、登录失败、换票、刷新、吊销、登出、异常拒绝、风控命中。
9. 对 refresh token 重放、异常跨地域登录、短时间多次失败换票应具备风控告警能力。

---

## 15. 实施步骤建议

### 15.1 第一阶段：统一认证中心建模

1. 在 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 中补齐 `@zitadel/tanstack-auth` 集成与 OAuth 2.0 / OIDC 路由。
2. 实现统一登录页、客户端注册表、授权码存储、令牌签发、刷新与吊销。
3. 冻结 `username` 为唯一登录标识，确保手机号登录最终归一到 `username`。

### 15.2 第二阶段：AI 域会话网关改造

1. 将 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 调整为 AI 域会话网关。
2. 打通 `auth.zhiqiran.ai/login` -> `auth.zhiqiranai.com/oauth2/authorize` -> `auth.zhiqiran.ai/callback` 全链路。
3. 在 AI 域建立 `.zhiqiran.ai` 本地会话，并让 `www`、`shu`、`wen` 统一消费。

### 15.3 第三阶段：COM 域业务接入

1. 为 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/www` 增加 OAuth 客户端回调与本地会话处理。
2. 打通 `www.zhiqiranai.com` 与统一认证中心的登录、刷新、登出链路。
3. 验证从 `zhiqiran.ai` 域登录后访问 `zhiqiranai.com` 域的无感再授权。

### 15.4 第四阶段：增强与收尾

1. 增加 backchannel logout、多端会话管理、设备管理与风险审计。
2. 增加统一权限声明映射与管理后台支持。
3. 将跨主域认证链路纳入自动化联调与回归测试。

---

## 16. 实施结论

1. `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 是唯一统一认证中心与 OAuth 2.0 / OIDC 授权服务器承载工程。
2. `auth.zhiqiranai.com` 通过 `@zitadel/tanstack-auth` + TanStack Start 实现统一登录、令牌签发、刷新、吊销与单点登出。
3. `auth.zhiqiran.ai` 调整为 `zhiqiran.ai` 域会话网关与业务 API 网关，不再作为全局认证真相源。
4. `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 通过 AI 域会话网关接入统一认证；`www.zhiqiranai.com` 直接接入统一认证中心。
5. 跨主域登录状态传递依赖 OAuth 2.0 授权码流程与中心 SSO 会话，而不是跨主域共享 Cookie。
6. 各主域仅保存自己的本地 HttpOnly 会话 Cookie，统一身份语义、权限断言、会话读取仍以 `@zhiqiran/auth` 为事实源。
7. 统一认证协议、Cookie 策略、令牌安全策略、异常处理与实施步骤以本文件为最终真相源。
