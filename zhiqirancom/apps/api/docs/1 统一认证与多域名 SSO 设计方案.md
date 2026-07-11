# 统一认证与多域名 SSO 设计方案

## 1. 文档目标

本文件用于冻结知其然统一认证中心的跨主域单点登录实施口径，解决以下问题：

- `zhiqiran.ai` 与 `zhiqiranai.com` 两个不同主域名之间如何实现统一登录
- 为什么原有“根域 Cookie 共享”方案不能覆盖跨主域场景
- `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 如何承载统一认证中心 `auth.zhiqiranai.com`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 如何从“认证真相源”调整为 `zhiqiran.ai` 域会话网关与业务 API
- `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai`、`www.zhiqiranai.com` 如何按 OAuth 2.0 标准接入
- 手动注册、微信扫码注册、账号密码登录、微信扫码登录如何统一收口到认证中心
- 阿里云短信服务与微信开放平台在统一认证链路中的接入边界与配置要求是什么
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
    register.tsx
    logout.tsx
    logged-out.tsx
    api.auth.$.tsx
    api.auth.register.tsx
    api.auth.sms.send-code.tsx
    api.auth.wechat.start.tsx
    api.auth.wechat.callback.tsx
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
      password.ts
      login-service.ts
      registration-service.ts
      oauth-service.ts
      token-service.ts
      sms-service.ts
      verification-code-store.ts
      wechat-service.ts
      binding-service.ts
      risk-control.ts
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

| Host                  | Path          | 作用                                   |
| --------------------- | ------------- | -------------------------------------- |
| `auth.zhiqiranai.com` | `/login`      | 统一登录页，承接用户名/手机号登录      |
| `auth.zhiqiranai.com` | `/register`   | 统一注册页，承接手动注册与微信补全注册 |
| `auth.zhiqiranai.com` | `/logout`     | 退出确认页，可展示受影响应用           |
| `auth.zhiqiranai.com` | `/logged-out` | 登出完成页                             |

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

#### 6.3.4 注册与登录增强路由

| Host                  | Path                        | 方法   | 作用                                                  |
| --------------------- | --------------------------- | ------ | ----------------------------------------------------- |
| `auth.zhiqiranai.com` | `/api/auth/register`        | `POST` | 创建手动注册账号或完成微信补全注册                    |
| `auth.zhiqiranai.com` | `/api/auth/login/password`  | `POST` | 承接 `username + password` 与 `phone + password` 登录 |
| `auth.zhiqiranai.com` | `/api/auth/sms/send-code`   | `POST` | 发送注册验证码或高风险校验验证码                      |
| `auth.zhiqiranai.com` | `/api/auth/wechat/start`    | `GET`  | 生成微信扫码授权地址并发起跳转                        |
| `auth.zhiqiranai.com` | `/api/auth/wechat/callback` | `GET`  | 接收微信授权 `code`，进入登录或注册分支               |
| `auth.zhiqiranai.com` | `/api/auth/wechat/bind`     | `POST` | 已登录用户绑定微信身份，或补全注册中的微信绑定        |
| `auth.zhiqiranai.com` | `/api/auth/wechat/unbind`   | `POST` | 管理端或账户中心解绑微信身份                          |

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

## 7. 统一注册与登录双渠道流程设计

### 7.1 总体设计原则

统一认证中心必须同时支持以下四条身份入口：

1. 手动注册
2. 微信扫码注册
3. 账号密码登录
4. 微信扫码登录

统一约束如下：

1. 所有入口最终都必须归一到统一用户主键 `userId` 与唯一账号标识 `username`。
2. 手机号是重要实名联络标识，但不是唯一主键；账号体系仍以 `username` 为唯一登录标识。
3. 微信身份必须优先以 `unionid` 作为跨应用稳定外部身份键；`openid` 仅作为当前微信网站应用下的辅助身份标识。
4. 所有注册和登录行为都必须在 `auth.zhiqiranai.com` 完成，业务应用不自行收集账号密码或直接对接微信开放平台。
5. 风控策略必须覆盖验证码发送、登录失败、扫码回调异常、账号绑定异常与令牌重放。

### 7.2 用户身份存储模型与物理存储拆分

#### 7.2.1 逻辑用户模型

统一认证中心在领域层最少维护以下逻辑字段：

| 字段              | 说明                 | 约束                                                  |
| ----------------- | -------------------- | ----------------------------------------------------- |
| `id`              | 用户主键             | 全局唯一                                              |
| `username`        | 统一登录账号         | 全局唯一，大小写归一                                  |
| `phone`           | 手机号               | 全局唯一，注册完成后必填                              |
| `phoneVerifiedAt` | 手机验证时间         | 手动注册必填，微信注册补全手机号后必填                |
| `passwordHash`    | 密码哈希             | 手动注册必填，微信纯扫码账号可为空直到用户补设密码    |
| `passwordAlgo`    | 密码算法版本         | 例如 `argon2id-v1`                                    |
| `status`          | 账号状态             | `active` / `locked` / `disabled` / `pending_register` |
| `displayName`     | 展示昵称             | 可来自用户名或微信昵称                                |
| `email`           | 联系邮箱             | 可选，不参与鉴权                                      |
| `wechatUnionId`   | 微信开放平台统一身份 | 唯一，可为空                                          |
| `wechatOpenId`    | 当前网站应用微信身份 | 可为空，不作为跨应用唯一键                            |
| `wechatNickname`  | 微信昵称快照         | 可为空                                                |
| `wechatAvatarUrl` | 微信头像快照         | 可为空                                                |
| `registerSource`  | 注册来源             | `manual` / `wechat`                                   |
| `lastLoginAt`     | 最近登录时间         | 可为空                                                |
| `createdAt`       | 创建时间             | 必填                                                  |
| `updatedAt`       | 更新时间             | 必填                                                  |

逻辑模型原则：

1. `username`、`phone`、`wechatUnionId` 都必须具备唯一约束，但 `wechatUnionId` 允许为空。
2. 如果微信授权回包不含 `unionid`，不得直接与历史账号自动合并；应进入待补全或待人工核验状态。
3. `email` 只做资料补充，不参与登录判定。
4. 审计表必须记录注册路径、绑定路径、登录路径、来源 IP、设备信息与风控判定结果。

#### 7.2.2 当前物理表对齐结论

现有共享层物理结构以以下迁移为准：

1. `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared/packages/db-schema/migrations/0002_core_user_profiles.sql`
2. `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared/packages/db-schema/migrations/0014_core_user_profiles_identity_snapshot.sql`

当前 `public.user_profiles` 已实际具备字段如下：

| 物理字段           | 类型          | 当前约束 / 现状                        | 对应逻辑字段                      |
| ------------------ | ------------- | -------------------------------------- | --------------------------------- |
| `id`               | `uuid`        | 主键，引用 `auth.users(id)`            | `id`                              |
| `username`         | `text`        | 已由 `0014` 增加，当前可空，未声明唯一 | `username`                        |
| `email`            | `text`        | 已由 `0014` 增加，当前可空，未声明唯一 | `email`                           |
| `display_name`     | `text`        | `not null default ''`                  | `displayName`                     |
| `avatar_url`       | `text`        | 可空                                   | 头像展示快照                      |
| `phone`            | `text`        | 可空，未声明唯一                       | `phone`                           |
| `locale`           | `text`        | `not null default 'zh-CN'`             | 资料配置                          |
| `default_language` | `text`        | `not null default 'zh'`                | 资料配置                          |
| `source`           | `text`        | `not null default 'auth'`              | 资料来源，不等于 `registerSource` |
| `created_at`       | `timestamptz` | `not null default now()`               | `createdAt`                       |
| `updated_at`       | `timestamptz` | `not null default now()` + trigger     | `updatedAt`                       |

#### 7.2.3 差异矩阵

| 类别             | 字段 / 约束                          | 当前现状              | 结论                                   |
| ---------------- | ------------------------------------ | --------------------- | -------------------------------------- |
| 已存在但约束不足 | `username`                           | 可空，未唯一          | 无法直接支撑统一账号唯一登录标识       |
| 已存在但约束不足 | `phone`                              | 可空，未唯一          | 无法直接支撑手机号注册与手机号密码登录 |
| 语义不一致       | `source`                             | 表示资料来源          | 不能替代 `registerSource`              |
| 字段缺失         | `phoneVerifiedAt`                    | 不存在                | 无法证明手机号已校验                   |
| 字段缺失         | `passwordHash` / `passwordAlgo`      | 不存在                | 无法承接本地密码凭据                   |
| 字段缺失         | `status`                             | 不存在                | 无法表达锁定、禁用、待补全注册         |
| 字段缺失         | `wechatUnionId` / `wechatOpenId`     | 不存在                | 无法承接微信扫码登录与注册绑定         |
| 字段缺失         | `wechatNickname` / `wechatAvatarUrl` | 仅有通用 `avatar_url` | 无法表达微信来源快照                   |
| 字段缺失         | `registerSource`                     | 不存在                | 无法区分手动注册与微信注册             |
| 字段缺失         | `lastLoginAt`                        | 不存在                | 无法支撑安全审计与异常检测             |
| 安全风险         | 将认证敏感字段放入 `user_profiles`   | 当前尚未发生          | 不建议把密码与验证码事务直接塞进资料表 |

结论：

1. 当前文档中的“完整用户认证模型”并不是一张现有 `user_profiles` 表可以直接承载的模型。
2. `public.user_profiles` 更适合作为“用户资料快照表”，不应直接演化成“认证凭据总表”。
3. 认证敏感数据应拆分到专门的认证域表中，以保证安全性与兼容性。

#### 7.2.4 推荐物理落库方案

推荐采用“**资料快照表 + 认证域主表 + 外部身份表 + 凭据表 + 验证码事务表**”的拆分方案：

| 表名                                  | 作用                     | 关键字段                                                                                           |
| ------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------- |
| `public.user_profiles`                | 用户资料快照与展示层资料 | `id`、`username`、`email`、`display_name`、`avatar_url`、`phone`                                   |
| `public.auth_accounts`                | 统一认证账号主表         | `user_id`、`username`、`phone`、`phone_verified_at`、`status`、`register_source`、`last_login_at`  |
| `public.auth_password_credentials`    | 密码凭据表               | `user_id`、`password_hash`、`password_algo`、`password_updated_at`                                 |
| `public.auth_wechat_identities`       | 微信外部身份绑定表       | `user_id`、`wechat_union_id`、`wechat_open_id`、`wechat_nickname`、`wechat_avatar_url`、`bound_at` |
| `public.auth_verification_challenges` | 短信验证码事务表         | `id`、`scene`、`phone`、`code_hash`、`expires_at`、`attempt_count`、`consumed_at`                  |

推荐原因：

1. `user_profiles` 已被 `packages/types/auth.ts` 与 `packages/db/repositories/user-profiles-repository.ts` 作为资料模型消费，直接重构为认证总表会放大改造面。
2. 密码哈希、验证码事务、微信身份绑定都属于认证敏感数据，应具备更严格的权限和生命周期控制。
3. `auth_accounts` 可统一承接 `username`、`phone`、状态、注册来源与登录时间等“认证主语义”。

#### 7.2.5 数据库迁移脚本调整建议

建议在 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared/packages/db-schema/migrations` 中新增以下迁移：

1. `0015_core_auth_accounts.sql`
   - 创建 `public.auth_accounts`
   - 对 `username`、`phone` 建唯一索引
   - 增加 `phone_verified_at`、`status`、`register_source`、`last_login_at`
2. `0016_core_auth_password_credentials.sql`
   - 创建 `public.auth_password_credentials`
   - 存储 `password_hash`、`password_algo`、`password_updated_at`
   - 仅允许服务端安全角色访问
3. `0017_core_auth_wechat_identities.sql`
   - 创建 `public.auth_wechat_identities`
   - 对 `wechat_union_id` 建唯一索引
   - 保留 `wechat_open_id` 与微信资料快照
4. `0018_core_auth_verification_challenges.sql`
   - 创建短信验证码事务表
   - 支持场景、有效期、错误次数、消费状态
5. `0019_core_user_profiles_constraints.sql`
   - 为 `user_profiles.username`、`user_profiles.phone` 增加与 `auth_accounts` 一致的回填和约束策略
   - 明确 `source` 继续保留为资料来源，不作为 `register_source` 的替代字段

同步修改建议：

1. 更新 `packages/types/auth.ts`，区分 `UserProfile` 与 `AuthAccount` / `WechatIdentity` / `PasswordCredential`。
2. 在 `packages/db/repositories` 中新增：
   - `auth-accounts-repository.ts`
   - `auth-password-credentials-repository.ts`
   - `auth-wechat-identities-repository.ts`
   - `auth-verification-challenges-repository.ts`
3. 保持 `user-profiles-repository.ts` 只负责资料快照，不负责密码凭据与验证码事务。

#### 7.2.6 兼容性说明

该改造方案兼容现有业务数据，原因如下：

1. `user_profiles` 不做破坏性重建，仅保留现有资料语义并增量收敛约束。
2. 新认证域表可通过灰度方式逐步接入，不会阻断现有资料读取逻辑。
3. `0014` 已为 `username` / `email` 提供身份快照回填基础，可作为后续迁移锚点继续扩展统一认证域。

### 7.3 手动注册流程

#### 7.3.1 采集字段与校验规则

手动注册必须采集：

1. `username`
2. `phone`
3. `password`
4. `smsCode`

建议校验规则如下：

| 字段       | 规则                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| `username` | 4 到 24 位，仅允许小写字母、数字、下划线；必须以字母开头；禁止纯数字；服务端统一转小写并做保留词校验   |
| `phone`    | 首期仅支持中国大陆手机号，格式必须符合 `^1\\d{10}$`                                                    |
| `password` | 8 到 32 位，至少满足大写字母、小写字母、数字、特殊字符中的 3 类；不得与 `username` 或手机号后 6 位相同 |
| `smsCode`  | 6 位纯数字，一次性使用，与手机号、场景、事务 ID 强绑定                                                 |

#### 7.3.2 阿里云短信验证码流程

统一认证中心通过阿里云短信服务完成验证码下发，推荐链路如下：

1. 用户输入手机号并请求验证码。
2. 服务端执行手机号格式校验、图形挑战或风控校验。
3. 服务端生成验证码事务，写入 `verification-code-store`。
4. 服务端调用阿里云短信服务发送验证码。
5. 用户提交验证码后，服务端核验验证码状态，成功后才允许创建账号。

验证码与发送策略建议冻结如下：

| 项目               | 建议值                   |
| ------------------ | ------------------------ |
| 验证码长度         | 6 位纯数字               |
| 单次有效期         | 5 分钟                   |
| 发送冷却时间       | 同手机号 60 秒           |
| 单手机号小时上限   | 5 次                     |
| 单手机号自然日上限 | 10 次                    |
| 单 IP 小时上限     | 20 次                    |
| 验证码错误上限     | 同事务 5 次后失效        |
| 验证码使用规则     | 单次成功即作废，不可复用 |

异常处理要求：

1. 阿里云接口超时或失败时，不得创建账号，前端提示“验证码发送失败，请稍后重试”。
2. 如果发送成功但本地事务未落库，必须执行补偿清理，避免出现“用户收到短信但系统无法验证”。
3. 验证码错误次数超限后，必须使当前事务失效，并要求重新获取验证码。
4. 同手机号、同设备、同 IP 短时频繁触发发送时，应直接命中风控拦截。

#### 7.3.3 手动注册账号创建逻辑

1. 验证 `username` 唯一性。
2. 验证 `phone` 唯一性。
3. 核验验证码成功且未过期。
4. 使用强密码算法生成 `passwordHash`。
5. 创建统一用户记录，写入：
   - `username`
   - `phone`
   - `phoneVerifiedAt`
   - `passwordHash`
   - `passwordAlgo`
   - `registerSource=manual`
6. 创建全局 SSO 会话，并按当前客户端上下文继续发放本地主域会话。

### 7.4 微信扫码注册流程

#### 7.4.1 微信开放平台接入要求

微信扫码注册和登录统一基于微信开放平台“网站应用微信登录”能力实现，技术要求如下：

1. 必须拥有已审核通过的网站应用，并获取 `AppID` 与 `AppSecret`。
2. 必须在微信开放平台配置与实际回调一致的授权回调域名。
3. 授权地址必须采用 `https://open.weixin.qq.com/connect/qrconnect`。
4. 授权请求参数至少包含：
   - `appid`
   - `redirect_uri`
   - `response_type=code`
   - `scope=snsapi_login`
   - `state`
5. 服务端在回调后必须使用 `code` 换取微信 `access_token`，随后获取微信用户资料。

#### 7.4.2 微信名获取与字段使用规则

微信扫码授权成功后，服务端按以下顺序处理用户资料：

1. 优先从微信用户资料接口获取 `nickname` 作为 `wechatNickname`。
2. `nickname` 只作为展示昵称候选值，不直接作为 `username`。
3. 若 `displayName` 为空，可用 `nickname` 初始化 `displayName`。
4. 若 `nickname` 含有非法字符、超长或 Emoji，仅做展示层清洗，不得影响统一主身份字段。

#### 7.4.3 微信扫码注册链路

推荐流程如下：

1. 用户在认证中心点击“微信注册”。
2. 服务端生成 `state`、事务 ID、回跳上下文，跳转微信扫码授权。
3. 微信回调 `code` 与 `state` 到 `auth.zhiqiranai.com/api/auth/wechat/callback`。
4. 服务端校验 `state`，使用 `code` 调微信接口换取微信令牌和身份资料。
5. 若命中已存在的 `wechatUnionId`，则不走注册，直接进入登录流程。
6. 若未命中现有账号，则进入“补全注册”页，要求用户至少补充：
   - `username`
   - `phone`
   - `smsCode`
7. 验证手机号与验证码后，创建账号并绑定微信身份。

#### 7.4.4 微信账号绑定与持久化规则

1. 微信身份绑定主键必须优先使用 `wechatUnionId`。
2. `wechatOpenId` 作为当前网站应用凭据快照保存，供问题排查与扩展能力使用。
3. 若系统中已存在相同手机号但未绑定微信，不允许静默合并，必须要求用户先通过账号密码登录后再执行绑定确认。
4. 若系统中已存在相同 `wechatUnionId`，扫码注册直接降级为扫码登录。
5. 注册成功后必须持久化：
   - `wechatUnionId`
   - `wechatOpenId`
   - `wechatNickname`
   - `wechatAvatarUrl`
   - `registerSource=wechat`

### 7.5 账号密码登录总则

#### 7.5.1 支持凭证组合与统一校验规则

账号密码登录支持两种凭证：

1. `username + password`
2. `phone + password`

统一要求：

1. 服务端必须先将输入账号归一化，如果是手机号则先解析并映射到唯一 `username`。
2. 密码校验只能基于服务端存储的 `passwordHash` 执行。
3. 若账号为微信注册但尚未设置密码，必须返回“请使用微信登录或先补设密码”。

#### 7.5.2 密码传输与存储安全要求

1. 所有密码提交只允许经 HTTPS/TLS 传输。
2. 前端不得在 URL、日志、埋点事件中记录明文密码。
3. 服务端必须使用 `argon2id` 进行密码哈希，并为每个用户使用独立盐值。
4. 可选增加服务端 Pepper，存放于独立安全环境变量中。
5. 禁止可逆加密存储密码，禁止将密码回写到审计日志或错误日志。

#### 7.5.3 统一接口定义

推荐统一使用单一密码登录接口：

```http
POST /api/auth/login/password
Content-Type: application/json
```

请求体建议：

```json
{
  "credentialType": "username" | "phone",
  "credential": "alice_01 | 13800138000",
  "password": "********",
  "clientId": "zr-ai-gateway | zr-www-com",
  "returnTo": "https://www.zhiqiran.ai/app",
  "deviceFingerprint": "optional"
}
```

响应体建议：

```json
{
  "requestId": "req_xxx",
  "authenticated": true,
  "authMethod": "password",
  "credentialType": "phone",
  "userId": "uuid",
  "username": "alice_01",
  "nextAction": "redirect"
}
```

设计原则：

1. 不再为 `username` 与 `phone` 拆两套 HTTP 路由，避免接口膨胀。
2. 服务端通过 `credentialType` 决定归一策略、日志字段与错误处理分支。
3. 所有密码登录成功后都统一进入同一套 SSO 会话与本地主域会话生成流程。

#### 7.5.4 登录态生成与下发逻辑

1. 校验账号状态必须为 `active`。
2. 密码校验成功后，创建全局 SSO 会话。
3. 根据当前客户端：
   - 若来自 `zhiqiran.ai` 域，则继续走 OAuth 2.0 code 交换并建立 `.zhiqiran.ai` 本地会话。
   - 若来自 `www.zhiqiranai.com`，则直接建立 COM 域本地会话。
4. 更新 `lastLoginAt`、设备快照和审计日志。

### 7.6 手机号密码登录专项设计

#### 7.6.1 手机号格式校验规则

手机号密码登录在账号密码总则基础上，增加以下专项约束：

1. 手机号只接受中国大陆手机号，格式固定为 `^1\\d{10}$`。
2. 前端允许输入空格或连字符时，服务端必须先做清洗归一。
3. 归一后的手机号必须在 `auth_accounts.phone` 中命中唯一记录，才允许进入密码校验。
4. 未完成 `phoneVerifiedAt` 的账号不得使用手机号密码登录。

#### 7.6.2 密码复杂度要求

手机号密码登录复用统一密码规则，但在设计上单独冻结如下：

1. 密码长度 8 到 32 位。
2. 至少满足大写字母、小写字母、数字、特殊字符中的 3 类。
3. 不得与手机号后 6 位相同。
4. 不得与用户名完全相同。
5. 如账号来自微信注册且尚未设置密码，必须先通过注册补全或账户中心设置密码。

#### 7.6.3 认证流程时序

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as 业务应用
  participant SSO as auth.zhiqiranai.com
  participant ACC as auth_accounts
  participant PWD as auth_password_credentials

  U->>APP: 输入手机号与密码
  APP->>SSO: POST /api/auth/login/password
  SSO->>SSO: 校验手机号格式并归一化
  SSO->>ACC: 根据 phone 查询唯一账号
  alt 未找到账号或手机号未验证
    ACC-->>SSO: 返回未命中 / 未验证
    SSO-->>APP: 返回手机号登录错误
  else 命中账号
    SSO->>PWD: 读取密码哈希
    SSO->>SSO: 校验密码与账号状态
    alt 校验失败
      SSO->>SSO: 递增失败计数并评估风控
      SSO-->>APP: 返回认证失败
    else 校验成功
      SSO->>SSO: 创建全局 SSO 会话
      SSO-->>APP: 返回跳转 / 会话下发结果
    end
  end
```

#### 7.6.4 接口定义

手机号密码登录复用统一接口，请求体固定为：

```json
{
  "credentialType": "phone",
  "credential": "13800138000",
  "password": "********",
  "clientId": "zr-ai-gateway",
  "returnTo": "https://shu.zhiqiran.ai/app"
}
```

服务端处理步骤：

1. 清洗并校验手机号格式。
2. 查询 `auth_accounts.phone`。
3. 检查 `phoneVerifiedAt is not null`。
4. 读取 `auth_password_credentials` 校验密码。
5. 成功后按现有统一认证体系继续下发会话。

#### 7.6.5 错误处理逻辑

| 错误码                    | 场景                   | 处理方式                               |
| ------------------------- | ---------------------- | -------------------------------------- |
| `AUTH_PHONE_INVALID`      | 手机号格式错误         | 直接拒绝，前端提示修正手机号           |
| `AUTH_PHONE_NOT_FOUND`    | 手机号未命中账号       | 返回通用认证失败文案，避免枚举账号     |
| `AUTH_PHONE_NOT_VERIFIED` | 手机号未完成校验       | 提示先完成手机号验证或改用其他登录方式 |
| `AUTH_PASSWORD_NOT_SET`   | 微信注册账号未设置密码 | 引导使用微信登录或设置密码             |
| `AUTH_PASSWORD_INVALID`   | 密码错误               | 计入失败次数并返回认证失败             |
| `AUTH_ACCOUNT_LOCKED`     | 账号锁定               | 返回锁定信息并禁止继续重试             |
| `AUTH_RISK_BLOCKED`       | 风控阻断               | 要求稍后重试或进入二次验证             |

#### 7.6.6 与现有统一认证体系的兼容对接

1. 手机号密码登录只新增“凭证归一入口”，不新增第二套会话协议。
2. 登录成功后仍统一创建 `auth.zhiqiranai.com` 全局会话，并沿用现有 OAuth 2.0 / OIDC SSO 下发链路。
3. `zhiqiran.ai` 域与 `zhiqiranai.com` 域的本地会话建立逻辑保持不变。
4. 共享认证包 `@zhiqiran/auth` 继续只消费归一后的统一会话，不感知用户最初是手机号登录还是用户名登录。

### 7.7 微信扫码登录流程

#### 7.7.1 交互流程

1. 用户在认证中心点击“微信登录”。
2. 服务端发起微信扫码授权。
3. 微信回调后，服务端校验 `state` 并换取微信资料。
4. 服务端按 `wechatUnionId` 优先匹配本地账号。
5. 若匹配成功，则直接创建登录态并继续 OAuth / 本地会话下发。
6. 若未匹配成功，则跳转到统一注册补全流程，并保留微信事务上下文实现一键注册。

#### 7.7.2 身份匹配规则

1. 第一优先级：`wechatUnionId`
2. 第二优先级：当前系统中已登录用户主动发起绑定确认
3. 禁止仅依据微信昵称、头像或手机号模糊匹配现有账号

#### 7.7.3 未注册用户的一键跳转规则

未命中已注册微信账号时，必须支持一键进入注册补全页，并自动带出以下上下文：

1. 微信昵称建议值
2. 微信头像快照
3. 已校验通过的微信事务 ID
4. 原始 `returnTo`

### 7.8 注册与登录风控规则

#### 7.8.1 验证码防刷

1. 同手机号发送频率必须受冷却时间限制。
2. 同 IP、同设备、同 UA 的发送行为必须纳入速率限制。
3. 高频失败手机号或疑似黑产 IP 必须触发临时封禁。
4. 验证码发送前建议增加图形挑战或行为校验开关。

#### 7.8.2 登录异常检测

1. 同账号 15 分钟内密码连续失败 5 次，锁定登录 15 分钟。
2. 同 IP 对多个账号爆破尝试时，触发 IP 级限流。
3. 异常地区、异常设备、极短时间跨城市登录时，标记风险等级并可要求二次验证。
4. 微信回调中出现 `state` 不匹配、重复 `code`、来源异常时，应直接阻断登录。

#### 7.8.3 审计要求

注册与登录链路必须额外记录：

1. `authMethod`：`manual_password` / `wechat_qr`
2. `registerMethod`：`manual` / `wechat`
3. `phoneHash`
4. `riskDecision`
5. `smsProviderRequestId`
6. `wechatRequestId` 或微信错误码

### 7.9 外部服务配置参数要求

#### 7.9.1 阿里云短信服务

建议在文档与配置层冻结以下参数：

| 参数                                | 说明                           |
| ----------------------------------- | ------------------------------ |
| `ALIYUN_SMS_ACCESS_KEY_ID`          | RAM 子账号 AccessKey ID        |
| `ALIYUN_SMS_ACCESS_KEY_SECRET`      | RAM 子账号 AccessKey Secret    |
| `ALIYUN_SMS_REGION`                 | 短信服务区域，如 `cn-hangzhou` |
| `ALIYUN_SMS_ENDPOINT`               | 短信服务 SDK / OpenAPI 终端    |
| `ALIYUN_SMS_SIGN_NAME`              | 已审核通过的短信签名           |
| `ALIYUN_SMS_TEMPLATE_CODE_REGISTER` | 注册验证码模板                 |
| `ALIYUN_SMS_TEMPLATE_CODE_RISK`     | 风控或二次验证模板             |
| `ALIYUN_SMS_CODE_LENGTH`            | 验证码长度                     |
| `ALIYUN_SMS_CODE_TTL_SECONDS`       | 验证码有效期                   |

补充要求：

1. 必须优先使用 RAM 子账号，不得直接使用主账号长期密钥。
2. 生产环境必须完成资质、签名、模板审核。
3. 必须预留短信回执、发送量预警、防盗刷监控配置。

#### 7.9.2 微信开放平台

建议冻结以下配置参数：

| 参数                       | 说明                                                  |
| -------------------------- | ----------------------------------------------------- |
| `WECHAT_OPEN_APP_ID`       | 微信开放平台网站应用 `AppID`                          |
| `WECHAT_OPEN_APP_SECRET`   | 微信开放平台网站应用 `AppSecret`                      |
| `WECHAT_OPEN_REDIRECT_URI` | 微信扫码回调地址                                      |
| `WECHAT_OPEN_SCOPE`        | 固定为 `snsapi_login`                                 |
| `WECHAT_OPEN_AUTH_URL`     | 固定为 `https://open.weixin.qq.com/connect/qrconnect` |
| `WECHAT_OPEN_TOKEN_URL`    | 微信 `code` 换取令牌接口                              |
| `WECHAT_OPEN_USERINFO_URL` | 获取微信资料接口                                      |

补充要求：

1. 回调域名必须与开放平台审核配置一致。
2. `AppSecret` 只允许保存在服务端环境变量中。
3. 若需多应用统一微信身份，必须确保微信开放平台账号绑定关系正确，以稳定获取 `unionid`。

### 7.10 登录注册通用能力下沉到 `zhiqiran-shared` 的方案

#### 7.10.1 下沉原则

短信发送与校验、微信扫码授权交互、手机号密码认证归一，都属于跨业务复用的认证基础能力，不应继续散落在各应用私有目录中。统一原则如下：

1. 提供方 SDK 适配、数据模型、校验规则、仓储访问、风控基建统一沉淀到 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`。
2. `auth.zhiqiranai.com` 只保留业务编排与路由装配，不直接保存提供方细节实现。
3. 业务应用只通过 `@zhiqiran/auth` 暴露的高层能力或统一认证 API 访问，不直接依赖阿里云短信 SDK 或微信开放平台接口。

#### 7.10.2 模块划分建议

建议按现有共享层目录演进如下：

```text
zhiqiran-shared/
  packages/
    auth/
      index.ts
      session.ts
      identity.ts
      password-login.ts
      phone-password-login.ts
      wechat-login.ts
      sms-verification.ts
      risk-control.ts
      provider-clients/
        aliyun-sms.ts
        wechat-open.ts
    db/
      repositories/
        auth-accounts-repository.ts
        auth-password-credentials-repository.ts
        auth-wechat-identities-repository.ts
        auth-verification-challenges-repository.ts
    db-schema/
      migrations/
        0015_core_auth_accounts.sql
        0016_core_auth_password_credentials.sql
        0017_core_auth_wechat_identities.sql
        0018_core_auth_verification_challenges.sql
    types/
      auth.ts
    validation/
      auth.ts
```

职责约束：

1. `packages/auth` 负责高层认证用例与对外接口。
2. `packages/db` 负责统一仓储。
3. `packages/db-schema` 负责物理表与索引迁移。
4. `packages/types` 与 `packages/validation` 负责跨应用共享契约。

#### 7.10.3 对外接口规范

建议对外暴露以下 server-only 公共接口：

```ts
issueSmsVerification(input);
verifySmsChallenge(input);
authenticateWithPassword(input);
authenticateWithPhonePassword(input);
buildWechatAuthorizeUrl(input);
exchangeWechatCode(input);
resolveWechatIdentity(input);
bindWechatIdentity(input);
createUnifiedAuthSession(input);
```

接口规范要求：

1. 所有 provider 访问类函数必须为 server-only。
2. 所有接口入参与出参都通过 `packages/validation/auth.ts` 与 `packages/types/auth.ts` 统一约束。
3. 所有公共接口都必须返回标准化错误码，而不是透传三方错误原文。

#### 7.10.4 权限管控规则

1. 阿里云短信 AccessKey 与微信 `AppSecret` 仅允许 `auth.zhiqiranai.com` 服务端运行时访问。
2. 业务应用与 AI 域网关不得直接调用提供方 SDK，只能访问共享层高阶能力或认证中心 HTTP API。
3. 密码凭据仓储、验证码事务仓储、微信身份仓储必须限制为服务端安全角色访问。
4. 审计日志与风控事件通过共享层统一写入，不允许各应用各自定义字段口径。

#### 7.10.5 与原有认证业务逻辑的解耦方案

1. 将 `apps/api/src/server/auth` 中与 provider 强绑定的逻辑逐步迁移为共享层实现。
2. 应用侧仅保留：
   - Route Handler
   - 页面跳转编排
   - `returnTo` / `clientId` / Host 语义装配
3. 共享层统一输出：
   - 校验规则
   - provider 调用
   - 数据库存取
   - 错误码与审计字段

解耦后的收益如下：

1. `auth.zhiqiranai.com` 更聚焦“统一认证中心编排”。
2. `zhiqiran.ai` 域与未来其他应用域可以复用同一套认证基础能力。
3. 新增第三方登录方式时，只需扩展共享层，不需要在每个业务工程重复开发。

---

## 8. OAuth 2.0 授权流程设计

### 8.1 推荐协议

统一采用“**OAuth 2.0 Authorization Code with PKCE + OIDC 身份声明**”方案：

1. 前端浏览器只接触授权跳转，不直接持久化访问令牌或刷新令牌。
2. 服务端使用授权码换票，建立本地主域会话。
3. 身份识别采用 OIDC 标准声明，并继续收敛为项目内 `AppAuthSession`。
4. 禁止使用 Implicit Flow。

### 8.2 `zhiqiran.ai` 域登录流程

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

### 8.3 `zhiqiranai.com` 域登录流程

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

### 8.4 跨主域登录状态传递机制

跨主域 SSO 的关键不是共享 Cookie，而是共享 `auth.zhiqiranai.com` 的全局登录会话：

1. 用户先在 `shu.zhiqiran.ai` 登录后，浏览器会在 `auth.zhiqiranai.com` 持有全局 SSO Cookie。
2. 随后访问 `www.zhiqiranai.com` 时，应用再次重定向到 `auth.zhiqiranai.com/oauth2/authorize`。
3. 由于浏览器已携带 `auth.zhiqiranai.com` 的全局 SSO Cookie，认证中心无需再次输入账号密码，可直接签发新的 authorization code。
4. 新站点使用该 code 在服务端换票并建立自己的本地主域会话。

### 8.5 刷新流程

1. 各客户端本地会话接近过期时，由服务端调用 `POST /oauth2/token` 执行 `grant_type=refresh_token`。
2. 刷新令牌必须采用轮换策略，旧刷新令牌立即失效。
3. 刷新成功后：
   - 更新客户端本地会话过期时间
   - 替换存储中的 refresh token 引用
   - 记录审计事件
4. 刷新失败时，本地会话降级为未登录，并触发重新授权。

### 8.6 登出流程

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

## 9. 跨域 Cookie 配置规则

### 9.1 设计原则

1. 不存在一枚可同时覆盖 `zhiqiran.ai` 与 `zhiqiranai.com` 的合法 Cookie。
2. `auth.zhiqiranai.com` 仅保存“全局 SSO 会话 Cookie”。
3. `zhiqiran.ai` 域与 `zhiqiranai.com` 域分别保存自己的“本地应用会话 Cookie”。
4. 所有 Cookie 均必须为 `HttpOnly + Secure`。
5. 所有回跳事务 Cookie 均必须短时有效且一次性使用。

### 9.2 Cookie 矩阵

| Cookie                    | 设置域名                                      | Domain                         | Path | SameSite | 作用                                               |
| ------------------------- | --------------------------------------------- | ------------------------------ | ---- | -------- | -------------------------------------------------- |
| `__Host-zr_sso`           | `auth.zhiqiranai.com`                         | 不设置，Host-Only              | `/`  | `Lax`    | 统一认证中心全局 SSO 会话                          |
| `__Secure-zr_ai_session`  | `auth.zhiqiran.ai`                            | `.zhiqiran.ai`                 | `/`  | `Lax`    | AI 域本地登录态，供 `www/shu/wen.zhiqiran.ai` 共享 |
| `__Secure-zr_com_session` | `www.zhiqiranai.com` 或 `auth.zhiqiranai.com` | `.zhiqiranai.com` 或 Host-Only | `/`  | `Lax`    | COM 域本地登录态                                   |
| `__Host-zr_oauth_tx`      | 发起授权的一侧                                | 不设置，Host-Only              | `/`  | `Lax`    | 存放 `state`、`nonce`、`code_verifier` 引用        |

### 9.3 Cookie 落地要求

1. `__Host-zr_sso` 必须使用 Host-Only 约束，避免泄露到其他 `*.zhiqiranai.com` 子域。
2. `__Secure-zr_ai_session` 允许 `www`、`shu`、`wen` 共享 AI 域登录态，但其真实身份仍可由 `auth.zhiqiranai.com` 统一刷新或吊销。
3. `__Secure-zr_com_session` 首期仅服务 `www.zhiqiranai.com`；如后续出现更多 COM 域业务站点，可再评估是否扩展为 `.zhiqiranai.com` 根域 Cookie。
4. 不允许通过 URL、`localStorage`、`sessionStorage`、`IndexedDB` 持久化 access token 或 refresh token。

---

## 10. 令牌安全管理策略

### 10.1 令牌类型与用途

| 令牌类型             | 存续建议             | 使用方式                | 安全要求                                       |
| -------------------- | -------------------- | ----------------------- | ---------------------------------------------- |
| `authorization_code` | 60 秒以内            | 仅服务端换票一次        | 单次使用，绑定 `client_id` 与 `code_challenge` |
| `access_token`       | 5 到 10 分钟         | 服务端访问受保护资源    | 不落浏览器持久化存储，校验 `iss`、`aud`、`exp` |
| `refresh_token`      | 7 到 30 天           | 服务端刷新 access token | 必须轮换，支持撤销与重放检测                   |
| `id_token`           | 与 access token 接近 | 读取身份声明            | 校验 `nonce`、`iss`、`aud`，仅服务端消费       |

### 10.2 安全策略冻结

1. `state` 必须绑定发起站点、`returnTo`、事务 ID 与过期时间，防止 CSRF 与开放重定向。
2. `code_verifier` 只能保存在服务端事务存储或短期 HttpOnly 事务 Cookie 中，不得下发到浏览器可读存储。
3. `redirect_uri` 必须与客户端注册表完全匹配，禁止模糊匹配与通配符。
4. `access_token` 的 `audience` 必须显式区分 `zhiqiran.ai-apps`、`zhiqiranai.com-apps`、`zhiqiran-api` 等资源集合。
5. 刷新令牌一旦旋转，旧令牌立即标记为 `revoked`；若旧令牌再次出现，应触发整条会话链路失效与风控告警。
6. 所有令牌签发、刷新、吊销与异常拒绝都必须写入审计日志。
7. 管理接口除登录态外，还必须继续做 `role` 与权限声明校验。

### 10.3 本地会话载荷建议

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

## 11. 各业务应用接入规范

### 11.1 通用接入原则

1. 业务应用不得自行实现账号密码认证。
2. 业务应用必须通过 SSR / BFF 使用 `@zhiqiran/auth` 读取本地 HttpOnly 会话。
3. 业务应用不得在浏览器直接调用 `/oauth2/token`。
4. 业务应用鉴权失败时，应执行“重新授权”而不是提示用户手动清 Cookie。

### 11.2 `apps/www` 对应 `www.zhiqiran.ai`

职责：

- 官网入口
- 展示登录状态
- 跳转 AI 域统一登录入口

接入口径：

1. 登录按钮统一跳转 `https://auth.zhiqiran.ai/login?returnTo=https://www.zhiqiran.ai/...`。
2. SSR 启动时通过 `@zhiqiran/auth` 读取 `.zhiqiran.ai` 本地会话。
3. 会话不存在时展示匿名态；进入受保护区域时再跳转登录。

### 11.3 `apps/zhiqishu` 对应 `shu.zhiqiran.ai`

职责：

- 数学学科业务页面
- 受保护路由守卫
- 业务 API 调用

接入口径：

1. 未登录访问受保护页面时，302 到 `https://auth.zhiqiran.ai/login?returnTo=https://shu.zhiqiran.ai/...`。
2. 服务端优先读取 `.zhiqiran.ai` 本地会话；本地会话可选向 `auth.zhiqiran.ai/api/auth/session` 做二次确认。
3. 业务请求仍统一发送到 `https://auth.zhiqiran.ai/api/*`，由 AI 域 API 网关基于统一身份做鉴权。

### 11.4 `apps/zhiqiwen` 对应 `wen.zhiqiran.ai`

接入规则与 `apps/zhiqishu` 保持一致，只是消费的业务 API 为 `https://auth.zhiqiran.ai/api/zhiqiwen/*`。

### 11.5 `apps/api` 对应 `auth.zhiqiran.ai`

职责调整如下：

1. 不再承担全局 OAuth 2.0 授权服务器职责。
2. 对 `zhiqiran.ai` 域暴露统一登录入口 `/login`、回调 `/callback`、退出 `/logout`、会话 `/api/auth/session`、刷新 `/api/auth/refresh`。
3. 作为 `zr-ai-gateway` 客户端，负责与 `auth.zhiqiranai.com` 交换 code / refresh token。
4. 负责在 AI 域设置 `.zhiqiran.ai` 本地会话 Cookie。
5. 继续作为 AI 域业务 API 网关，供 `www`、`shu`、`wen` 访问。

### 11.6 `apps/www` 对应 `www.zhiqiranai.com`

职责：

- COM 域官网入口
- 直接接入统一认证中心

接入口径：

1. 未登录访问受保护区域时，直接跳转 `https://auth.zhiqiranai.com/oauth2/authorize?...client_id=zr-www-com...`。
2. 回调路由为 `https://www.zhiqiranai.com/auth/callback`。
3. 回调完成后只在 `zhiqiranai.com` 域建立本地会话，不尝试直接写入 `zhiqiran.ai` 域 Cookie。

---

## 12. 会话校验与资源访问策略

### 12.1 本地优先、中心兜底

统一采用“**本地会话优先校验，中心令牌状态兜底**”策略：

1. 业务应用优先通过 `@zhiqiran/auth` 读取本地会话。
2. 本地会话未过期且签名有效时，直接消费。
3. 本地会话即将过期、刷新失败或存在风控命中时，再向中心执行刷新或 introspection。

### 12.2 AI 域业务 API 校验

`auth.zhiqiran.ai/api/*` 的服务端鉴权规则：

1. 读取 `.zhiqiran.ai` 本地会话 Cookie。
2. 必要时使用与 `globalSessionId` 或 refresh token 关联的存储引用向 `auth.zhiqiranai.com` 探测状态。
3. 若中心会话已吊销，立即清理 AI 域本地会话并返回 `401 API_AUTH_REQUIRED`。

### 12.3 COM 域业务校验

`www.zhiqiranai.com` 同理，只是其本地会话与中心授权服务器位于同一主域，因此刷新链路可以更直接，但语义上仍视为“本地会话 + 中心会话”双层模型。

---

## 13. 异常处理机制

| 场景                         | 服务端处理                               | 用户侧表现                                     |
| ---------------------------- | ---------------------------------------- | ---------------------------------------------- |
| `redirect_uri` 不在白名单    | 拒绝授权，请求记审计                     | 展示“应用配置异常，请联系管理员”               |
| `state` 不匹配或过期         | 拒绝回调，销毁事务状态                   | 展示“登录已失效，请重试”                       |
| `code_verifier` 校验失败     | 拒绝换票，标记风险事件                   | 强制重新登录                                   |
| 授权码被重复使用             | 拒绝换票并记录重放                       | 强制重新登录，必要时冻结会话                   |
| 短信验证码发送过频           | 拒绝发送并返回限流信息                   | 提示“操作过于频繁，请稍后再试”                 |
| 短信验证码校验失败或过期     | 拒绝注册或高风险操作                     | 提示“验证码错误或已过期”                       |
| 微信授权回调缺少 `code`      | 拒绝登录或注册，记录回调异常             | 提示“微信授权未完成，请重试”                   |
| 微信 `unionid` 缺失          | 进入待补全或待核验流程                   | 提示“微信身份信息不完整，请改用手机号完成注册” |
| 同账号密码连续失败超限       | 临时锁定账号或触发二次校验               | 提示“登录失败次数过多，请稍后再试”             |
| refresh token 已撤销         | 清理本地会话并返回未登录                 | 跳转登录页                                     |
| 中心认证服务暂不可用         | 返回 `503`，保留当前本地会话但禁止新授权 | 展示“认证服务暂不可用”                         |
| 局部登出成功、中心登出失败   | 清理本地会话并记录补偿任务               | 提示“当前站点已退出，中心退出稍后完成”         |
| 本地会话存在但中心会话已失效 | 本地会话立即失效                         | 跳转到统一登录                                 |

补充要求：

1. 所有异常都必须携带 `requestId`。
2. 审计日志必须记录 `requestId`、`sessionId`、`globalSessionId`、`userId`、`clientId`、`originHost`、`action`、`result`。
3. 对外错误消息保持可理解但不泄露底层校验细节。

---

## 14. 环境变量建议

### 14.1 `auth.zhiqiranai.com` 统一认证中心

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
AUTH_PASSWORD_HASH_ALGO=argon2id
AUTH_PASSWORD_PEPPER=***
AUTH_LOGIN_FAILURE_WINDOW_MINUTES=15
AUTH_LOGIN_FAILURE_MAX_ATTEMPTS=5
AUTH_SMS_PER_PHONE_HOURLY_LIMIT=5
AUTH_SMS_PER_PHONE_DAILY_LIMIT=10
AUTH_SMS_PER_IP_HOURLY_LIMIT=20
ALIYUN_SMS_ACCESS_KEY_ID=***
ALIYUN_SMS_ACCESS_KEY_SECRET=***
ALIYUN_SMS_REGION=cn-hangzhou
ALIYUN_SMS_ENDPOINT=dysmsapi.aliyuncs.com
ALIYUN_SMS_SIGN_NAME=***
ALIYUN_SMS_TEMPLATE_CODE_REGISTER=***
ALIYUN_SMS_TEMPLATE_CODE_RISK=***
ALIYUN_SMS_CODE_LENGTH=6
ALIYUN_SMS_CODE_TTL_SECONDS=300
WECHAT_OPEN_APP_ID=***
WECHAT_OPEN_APP_SECRET=***
WECHAT_OPEN_REDIRECT_URI=https://auth.zhiqiranai.com/api/auth/wechat/callback
WECHAT_OPEN_SCOPE=snsapi_login
WECHAT_OPEN_AUTH_URL=https://open.weixin.qq.com/connect/qrconnect
WECHAT_OPEN_TOKEN_URL=https://api.weixin.qq.com/sns/oauth2/access_token
WECHAT_OPEN_USERINFO_URL=https://api.weixin.qq.com/sns/userinfo
WECHAT_OPEN_REQUIRE_UNIONID=true
```

### 14.2 `auth.zhiqiran.ai` AI 域会话网关

```env
AUTH_SSO_SERVER_BASE_URL=https://auth.zhiqiranai.com
AUTH_OAUTH_CLIENT_ID=zr-ai-gateway
AUTH_OAUTH_CLIENT_SECRET=***
AUTH_COOKIE_NAME=__Secure-zr_ai_session
AUTH_COOKIE_DOMAIN=.zhiqiran.ai
AUTH_CALLBACK_URL=https://auth.zhiqiran.ai/callback
AUTH_ALLOWED_RETURN_TO_ORIGINS=https://www.zhiqiran.ai,https://shu.zhiqiran.ai,https://wen.zhiqiran.ai
AUTH_SESSION_SECRET=***
AUTH_LOGIN_ENTRY_URL=https://auth.zhiqiran.ai/login
```

### 14.3 `www.zhiqiranai.com` 业务应用

```env
AUTH_SSO_SERVER_BASE_URL=https://auth.zhiqiranai.com
AUTH_OAUTH_CLIENT_ID=zr-www-com
AUTH_OAUTH_CLIENT_SECRET=***
AUTH_CALLBACK_URL=https://www.zhiqiranai.com/auth/callback
AUTH_COOKIE_NAME=__Secure-zr_com_session
AUTH_COOKIE_DOMAIN=.zhiqiranai.com
AUTH_SESSION_SECRET=***
AUTH_LOGIN_ENTRY_URL=https://auth.zhiqiranai.com/login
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

## 15. 安全与风控要求

1. 所有认证页、回调页、认证接口和业务域名统一启用 HTTPS。
2. 统一认证中心与各域本地会话 Cookie 均必须启用 `HttpOnly` 与 `Secure`。
3. 所有授权请求必须包含 `state`，所有 OIDC 登录必须包含 `nonce`，所有授权码流程必须启用 PKCE。
4. 不允许在浏览器持久化 access token、refresh token、id token。
5. `returnTo`、`redirect_uri`、`post_logout_redirect_uri` 必须服务端白名单校验。
6. 登出必须同时处理本地主域会话失效与中心会话注销，避免“局部退出、全局仍有效”的假登出。
7. 管理接口必须基于登录态 + 角色 + 权限声明三层校验。
8. 审计日志必须覆盖登录成功、登录失败、换票、刷新、吊销、登出、异常拒绝、风控命中。
9. 对 refresh token 重放、异常跨地域登录、短时间多次失败换票应具备风控告警能力。
10. 验证码、手机号、微信授权 `code`、`AppSecret`、AccessKey 等敏感信息不得进入前端可读存储与普通业务日志。
11. 微信扫码登录与注册必须使用服务端生成的 `state`，并绑定事务、来源域与 `returnTo`。
12. 同手机号、同账号、同 IP 的注册和登录操作必须纳入限流与黑名单体系。

---

## 16. 实施步骤建议

### 16.1 第一阶段：统一认证中心建模

1. 在 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 中补齐 `@zitadel/tanstack-auth` 集成与 OAuth 2.0 / OIDC 路由。
2. 实现统一登录页、统一注册页、客户端注册表、授权码存储、令牌签发、刷新与吊销。
3. 接入阿里云短信服务，完成验证码事务、发送、校验、限流与审计能力。
4. 冻结 `username` 为唯一登录标识，确保手机号登录最终归一到 `username`。
5. 在 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 中落地 `auth_accounts`、密码凭据、微信身份、验证码事务等共享认证基础设施。

### 16.2 第二阶段：AI 域会话网关改造

1. 将 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 调整为 AI 域会话网关。
2. 打通 `auth.zhiqiran.ai/login` -> `auth.zhiqiranai.com/oauth2/authorize` -> `auth.zhiqiran.ai/callback` 全链路。
3. 在 AI 域建立 `.zhiqiran.ai` 本地会话，并让 `www`、`shu`、`wen` 统一消费。

### 16.3 第三阶段：微信扫码与 COM 域接入

1. 接入微信开放平台扫码授权、回调换票、微信资料获取与统一账号绑定。
2. 为 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/www` 增加 OAuth 客户端回调与本地会话处理。
3. 打通 `www.zhiqiranai.com` 与统一认证中心的登录、刷新、登出链路。
4. 验证从 `zhiqiran.ai` 域登录后访问 `zhiqiranai.com` 域的无感再授权。

### 16.4 第四阶段：增强与收尾

1. 增加 backchannel logout、多端会话管理、设备管理与风险审计。
2. 增加统一权限声明映射、账户中心的微信绑定管理与管理后台支持。
3. 将跨主域认证链路、短信验证码链路、微信扫码链路纳入自动化联调与回归测试。

---

## 17. 联调检查清单

### 17.1 本地联调检查清单

本地联调目标是验证以下四条关键链路：

1. `auth.zhiqiranai.com` 统一认证中心可正常签发授权码、access token、refresh token 与统一 SSO 会话。
2. `auth.zhiqiran.ai` AI 域会话网关可正常完成 OAuth 2.0 换票、建立 `.zhiqiran.ai` 本地主域会话并回跳业务站点。
3. `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 可共享 `.zhiqiran.ai` 本地会话并消费统一登录态。
4. `www.zhiqiranai.com` 可作为独立主域客户端完成接入，验证跨主域无感再授权能力。

#### 17.1.1 本地环境准备

1. 在本机 `hosts` 中增加以下映射，统一指向 `127.0.0.1`：
   - `auth.zhiqiran.ai`
   - `www.zhiqiran.ai`
   - `shu.zhiqiran.ai`
   - `wen.zhiqiran.ai`
   - `auth.zhiqiranai.com`
   - `www.zhiqiranai.com`
2. 在 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/.env.local` 与 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/.env.local` 中分别配置本地联调环境变量。
3. `zhiqirancom` 与 `zhiqiranai` 两侧必须对齐以下密钥与客户端信息：
   - `AUTH_SESSION_SECRET`
   - `AUTH_OAUTH_CLIENT_SECRET`
   - `AUTH_OAUTH_CLIENT_ID`
   - `AUTH_CALLBACK_URL`
4. 本地若使用 `http` 联调，`zhiqiranai` 侧必须避免使用 `__Host-` 前缀事务 Cookie，建议设置 `AUTH_TRANSACTION_COOKIE_NAME=zr_oauth_tx`。
5. 本地默认端口建议冻结如下，避免两个 `apps/api` 均占用 `3010`：
   - `auth.zhiqiranai.com` -> `3020`
   - `auth.zhiqiran.ai` -> `3010`
   - `www.zhiqiran.ai` -> `3001`
   - `shu.zhiqiran.ai` -> `3000`
   - `wen.zhiqiran.ai` -> `3002`

#### 17.1.2 本地数据库与共享表准备

1. 按项目规则，运行态数据库优先使用 CloudBase PostgreSQL，不回退到本地 PostgreSQL 直连。
2. 在统一认证中心联调前，必须确认以下共享认证基础设施已存在：
   - `auth_accounts`
   - `auth_password_credentials`
   - `auth_wechat_identities`
   - `auth_verification_challenges`
   - `sso_oauth_clients`
   - `sso_authorization_codes`
   - `sso_refresh_tokens`
3. 统一认证中心应先执行认证基础设施迁移与客户端初始化脚本：
   - `pnpm auth:migrate:cloudbase:sso-foundation`
   - `pnpm auth:seed:oauth-clients`
4. 若联调仅验证 OAuth 跳转与 AI 域会话建立，可先使用演示账号完成最小闭环；若验证注册、手机号密码登录、短信验证码、微信扫码，则必须先确保 CloudBase 表结构与初始化数据齐备。

#### 17.1.3 本地服务启动顺序

建议按以下顺序启动：

1. 启动统一认证中心：

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api
pnpm exec vite dev --port 3020
```

2. 启动 AI 域会话网关：

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api
pnpm dev
```

3. 启动业务前端：

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/www
pnpm dev

cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu
pnpm dev

cd /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen
pnpm dev
```

4. 启动完成后，先手工访问以下地址确认页面与接口可达：
   - `http://auth.zhiqiranai.com:3020`
   - `http://auth.zhiqiran.ai:3010`
   - `http://www.zhiqiran.ai:3001`
   - `http://shu.zhiqiran.ai:3000`
   - `http://wen.zhiqiran.ai:3002`

#### 17.1.4 本地联调主流程检查项

本地联调建议按以下顺序逐步验证：

1. 清理浏览器中 `zhiqiran.ai` 与 `zhiqiranai.com` 两个主域下的 Cookie。
2. 打开无痕窗口访问 `http://www.zhiqiran.ai:3001`。
3. 点击登录，确认网络链路依次经过：
   - `auth.zhiqiran.ai/api/auth/login`
   - `auth.zhiqiranai.com/oauth2/authorize`
   - `auth.zhiqiran.ai/callback`
   - `auth.zhiqiran.ai/api/auth/callback`
   - 回跳 `www.zhiqiran.ai`
4. 在浏览器开发者工具中检查：
   - `auth.zhiqiranai.com` 是否存在统一认证中心会话 Cookie
   - `auth.zhiqiran.ai` 是否下发 `.zhiqiran.ai` 域会话 Cookie
   - `www.zhiqiran.ai` 是否能自动携带 `.zhiqiran.ai` Cookie 访问业务页面
5. 登录成功后直接访问 `http://shu.zhiqiran.ai:3000` 与 `http://wen.zhiqiran.ai:3002`，确认无需重复登录。
6. 访问 `http://auth.zhiqiran.ai:3010/api/auth/session`，确认 AI 域网关返回已登录会话摘要。
7. 若需要验证跨主域无感再授权，继续访问 `http://www.zhiqiranai.com:3001`，确认主链路为：
   - `www.zhiqiranai.com`
   - `auth.zhiqiranai.com/oauth2/authorize`
   - `www.zhiqiranai.com` 本地主域会话建立
8. 在任一业务站点执行退出登录，确认链路依次完成：
   - 当前业务端发起退出
   - `auth.zhiqiran.ai/api/auth/logout`
   - AI 域 Cookie 清理
   - 业务页回跳
9. 退出后重新访问 `www`、`shu`、`wen`，确认都恢复为未登录状态。

#### 17.1.5 本地注册与多渠道登录专项检查

1. 手动注册：
   - 调用短信验证码发送接口
   - 提交 `username + phone + password + smsCode`
   - 确认注册成功后自动建立统一认证会话
2. 账号密码登录：
   - 使用 `username + password`
   - 确认统一认证中心成功签发授权码
   - 确认 AI 域网关完成回调换票
3. 手机号密码登录：
   - 使用 `phone + password`
   - 确认服务端最终归一到唯一 `username`
   - 确认会话摘要中身份核心字段仍以 `username` 为准
4. 微信扫码注册与登录：
   - 服务端生成 `state`
   - 微信回调后完成 `code` 换票与资料拉取
   - 使用 `unionid` 做统一身份绑定
   - 未注册用户支持跳转注册绑定流程
5. 短信风控：
   - 确认短信验证码有效期、生效冷却与尝试次数上限生效
   - 确认错误验证码与超限场景返回统一错误码与审计日志

#### 17.1.6 本地联调判定标准

以下条件全部满足，方可判定本地联调通过：

1. 统一认证中心、AI 域网关、`www`、`shu`、`wen` 均能正常启动。
2. 登录从业务端进入后，不再需要手动点击中间回调页即可自动完成换票。
3. `.zhiqiran.ai` 会话在 `www`、`shu`、`wen` 间可稳定共享。
4. `zhiqiran.ai` 与 `zhiqiranai.com` 之间不依赖跨主域 Cookie，共享登录状态仅通过 OAuth 2.0/OIDC 再授权完成。
5. 注册、账号密码登录、手机号密码登录、短信验证码与退出登录链路均可复现且无明显异常。

#### 17.1.7 本地联调常见故障排查

1. `transaction missing`：
   - 检查 `AUTH_TRANSACTION_COOKIE_NAME`
   - 检查浏览器是否实际收到了事务 Cookie
   - 检查本地是否仍使用 `__Host-` 前缀且走 `http`
2. `redirect_uri mismatch`：
   - 检查统一认证中心中客户端注册表与 `AUTH_CALLBACK_URL` 是否完全一致
   - 注意协议、主机、端口、路径必须逐字匹配
3. 登录成功但 `www`、`shu`、`wen` 未登录：
   - 检查 AI 域下发的 Cookie 是否为 `Domain=.zhiqiran.ai`
   - 检查 `AUTH_COOKIE_DOMAIN` 是否误配为 `.zhiqiranai.com`
4. 回跳被拒绝：
   - 检查 `AUTH_ALLOWED_RETURN_TO_ORIGINS` 是否包含本地带端口地址
5. 注册或短信接口异常：
   - 检查 CloudBase 表结构是否已补齐
   - 检查短信配置是否为空或被限流

### 17.2 线上联调检查清单

线上联调目标是验证真实 HTTPS、真实域名、真实风控策略、真实外部服务与多环境网关配置均已闭环。

#### 17.2.1 线上联调前置检查

1. 域名与证书：
   - `auth.zhiqiranai.com`
   - `www.zhiqiranai.com`
   - `auth.zhiqiran.ai`
   - `www.zhiqiran.ai`
   - `shu.zhiqiran.ai`
   - `wen.zhiqiran.ai`
     均已完成 DNS 指向与 HTTPS 证书部署。
2. 统一认证中心客户端注册表中必须预先登记所有正式环境、预发环境、灰度环境 `redirect_uri` 与 `post_logout_redirect_uri`。
3. CloudBase PostgreSQL 中认证域表结构、索引、初始化客户端记录、权限策略均已完成部署。
4. 阿里云短信服务与微信开放平台正式配置已在服务端环境变量中注入，且密钥不暴露给前端。
5. 日志、审计、告警、回滚方案已准备完毕。

#### 17.2.2 线上认证主链路检查

1. 从 `www.zhiqiran.ai` 触发登录，确认链路为：
   - `auth.zhiqiran.ai/api/auth/login`
   - `auth.zhiqiranai.com/oauth2/authorize`
   - `auth.zhiqiran.ai/callback`
   - `auth.zhiqiran.ai/api/auth/callback`
   - 回跳业务页
2. 登录成功后，确认 `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 三端均自动识别已登录状态。
3. 从 `zhiqiran.ai` 域登录后访问 `www.zhiqiranai.com`，确认无需再次输入凭证，仅通过中心 SSO 会话完成无感再授权。
4. 从 `www.zhiqiranai.com` 反向访问 `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai`，确认可经 AI 域网关建立本地主域会话。
5. 执行退出登录，确认两侧本地主域会话与中心会话均按预期失效。

#### 17.2.3 线上安全策略检查

1. 所有认证相关 Cookie 均满足：
   - `HttpOnly=true`
   - `Secure=true`
   - `SameSite` 符合设计要求
   - 域作用域符合各自主域边界
2. 所有授权请求均包含 `state`，OIDC 登录均包含 `nonce`，授权码交换均启用 PKCE。
3. 浏览器中不落明文 access token、refresh token、id token。
4. `redirect_uri`、`returnTo`、`post_logout_redirect_uri` 均经过服务端白名单校验。
5. 审计日志中必须能检索到：
   - 登录成功
   - 登录失败
   - 授权码签发
   - 令牌刷新
   - 令牌吊销
   - 单点登出
   - 风控命中

#### 17.2.4 线上注册与外部服务检查

1. 手动注册：
   - 阿里云短信发送成功率正常
   - 短信验证码时效、冷却与次数限制生效
   - 重复手机号、重复用户名、错误验证码场景返回正确错误码
2. 账号密码登录：
   - 密码加密传输正常
   - 服务端哈希比对与异常审计正常
3. 手机号密码登录：
   - 手机号格式校验正确
   - 归一到账户唯一 `username`
4. 微信扫码注册与登录：
   - 微信扫码授权页可正常拉起
   - 微信 `code` 可正常换票
   - `unionid` 绑定逻辑正确
   - 未注册用户的补绑定/注册流程可用

#### 17.2.5 线上异常场景回归检查

1. 授权码过期、重复使用、PKCE 校验失败。
2. refresh token 过期、吊销、旋转后旧 token 重放。
3. 无效 `state`、无效 `nonce`、伪造 `redirect_uri`。
4. 同一 IP、同一手机号、同一用户名的短时间高频注册/登录请求。
5. 微信扫码回调超时、短信通道失败、统一认证中心短时不可用、AI 域网关短时不可用。
6. 灰度环境与正式环境配置串用、回调域错配、Cookie 域错配。

#### 17.2.6 线上放行判定标准

以下条件全部满足，方可进入正式放量或全量：

1. 本地联调、预发联调、灰度联调结果一致。
2. 所有关键域名均可在 HTTPS 下完成完整登录、刷新与登出闭环。
3. 跨主域无感再授权稳定，无重定向环与回调卡死。
4. 安全策略、审计日志、短信与微信外部服务均达到上线标准。
5. 出现异常时可快速回滚到“仅中心登录、关闭扫码或关闭灰度入口”的降级策略。

---

## 18. 实施结论

1. `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 是唯一统一认证中心与 OAuth 2.0 / OIDC 授权服务器承载工程。
2. `auth.zhiqiranai.com` 通过 `@zitadel/tanstack-auth` + TanStack Start 实现统一登录、令牌签发、刷新、吊销与单点登出。
3. `auth.zhiqiran.ai` 调整为 `zhiqiran.ai` 域会话网关与业务 API 网关，不再作为全局认证真相源。
4. `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 通过 AI 域会话网关接入统一认证；`www.zhiqiranai.com` 直接接入统一认证中心。
5. 跨主域登录状态传递依赖 OAuth 2.0 授权码流程与中心 SSO 会话，而不是跨主域共享 Cookie。
6. 各主域仅保存自己的本地 HttpOnly 会话 Cookie，统一身份语义、权限断言、会话读取仍以 `@zhiqiran/auth` 为事实源。
7. 手动注册、微信扫码注册、账号密码登录、微信扫码登录统一收口在认证中心，并通过阿里云短信服务与微信开放平台完成外部能力集成。
8. `public.user_profiles` 保持资料快照表定位，认证敏感数据通过新增认证域表拆分落库，以兼容现有业务数据与共享层仓储结构。
9. 统一认证协议、Cookie 策略、令牌安全策略、异常处理与实施步骤以本文件为最终真相源。
