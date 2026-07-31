# 统一认证与单域名 SSO 设计方案

## 1. 文档目标

本文件用于冻结 `zhiqiran.xyz` 体系的统一认证与单域名 SSO 方案，解决以下问题：

- `zhiqiran.xyz` 根域名下多个二级子域名如何实现一次登录、全站通行
- 为什么当前方案只覆盖同根域名场景，而不覆盖跨独立顶级域名 SSO
- `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz` 如何在现有 Monorepo 结构内承载统一认证中心
- `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/www` 如何从当前演示态认证过渡到正式统一认证体系
- `www.zhiqiran.xyz` 以及未来 `a.zhiqiran.xyz`、`b.zhiqiran.xyz` 等业务子域如何接入统一登录、会话校验与注销
- 共享 Cookie、登录跳转、会话校验、统一登出、安全控制与部署方案如何设计

---

## 2. 业务边界与代码映射冻结

### 2.1 业务边界冻结

本方案只服务于 `zhiqiran.xyz` 体系，必须严格遵守以下边界：

1. `zhiqiran.xyz` 是 AI 能力展示与 Skill 统一入口平台，目标是在同一根域名下实现统一认证与统一访问入口。
2. 本方案只覆盖 `*.zhiqiran.xyz` 二级子域名之间的单点登录，不覆盖跨独立顶级域名的身份联动。
3. `zhiqiranai.com` 属于独立并行的学生学习辅助平台，其用户体系、认证链路、Cookie、会话、数据库与本方案完全无关。
4. 本文档不得引入 `zhiqiranai.com` 的跨主域 OAuth 中心化设计作为当前实现前提；即使未来该平台存在认证系统，也不属于本工程范围。

### 2.2 当前仓库映射

| 代码路径                                                          | 当前角色 | 说明 |
| ----------------------------------------------------------------- | -------- | ---- |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz`             | 工程根目录 | `zhiqiran.xyz` 专属 Monorepo |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/api`    | 认证中心工程 | 规划新增，专门承载 `auth.zhiqiran.xyz` 的统一认证能力，框架参考 `zhiqirancom/apps/api` |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/www`    | 主站应用 | 当前 TanStack Start 主站，已具备前端入口与基础会话消费能力 |
| `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/packages/core` | 基础包 | 可承接共享类型、认证契约与底层工具 |

### 2.3 域名角色冻结

| 域名 | 角色定位 | 说明 |
| ---- | -------- | ---- |
| `auth.zhiqiran.xyz` | 统一认证中心 | 负责登录、会话签发、会话续期、登出、态校验与审计 |
| `www.zhiqiran.xyz` | 主站入口 | 展示 AI 能力、Skill 入口、登录状态与工作台入口 |
| `a.zhiqiran.xyz` / `b.zhiqiran.xyz` / 其他二级域 | 业务子站 | 消费统一认证能力，不自行维护独立账号体系 |

冻结结论：

1. `auth.zhiqiran.xyz` 是 `zhiqiran.xyz` 体系内唯一认证真相源。
2. 所有业务子域统一消费 `auth.zhiqiran.xyz` 下发的合法认证凭证。
3. 本体系不新增任何针对 `zhiqiranai.com` 的兼容逻辑。

---

## 3. 设计结论

正式采用“**统一认证中心 `auth.zhiqiran.xyz` + 根域共享会话 Cookie + 子域统一跳转登录 + 中心化登出同步**”方案。

核心结论如下：

1. 认证中心固定为 `auth.zhiqiran.xyz`，是唯一的身份校验与会话签发入口。
2. 浏览器认证凭证采用根域 Cookie，`Domain=.zhiqiran.xyz`，从而让所有二级子域都能合法携带同一会话凭证。
3. 认证 Cookie 只保存不可预测的会话引用或签名后的最小会话载荷，不在浏览器持久化明文 access token、refresh token。
4. 所有业务子域在检测到未登录时，统一 302 跳转到 `https://auth.zhiqiran.xyz/login?returnTo=当前地址`。
5. 登录成功后，认证中心设置根域共享 Cookie，并回跳原业务子域完成无感登录。
6. 统一登出时，认证中心既清理根域认证 Cookie，也负责向已登录子域发出前端登出通知，清理本地内存态、缓存态与页面态。
7. 当前 `apps/www` 已具备 `/api/auth/session` 消费模型与演示身份切换逻辑，正式认证方案应以统一认证中心替换演示态实现。

---

## 4. 为什么本方案不采用跨独立主域 SSO

### 4.1 当前需求边界

当前需求只涉及以下同根域场景：

- `www.zhiqiran.xyz`
- `auth.zhiqiran.xyz`
- 未来 `a.zhiqiran.xyz`
- 未来 `b.zhiqiran.xyz`

这些站点都属于同一可注册根域 `zhiqiran.xyz`。

### 4.2 单域名场景的最优解

在同根域前提下，浏览器允许认证中心设置 `Domain=.zhiqiran.xyz` 的 Cookie，因此：

1. 用户登录一次后，所有二级子域都能自动携带同一认证 Cookie。
2. 业务子域无需通过跨主域授权码换票来建立本地会话。
3. 登录态同步的成本明显低于跨顶级域名 SSO。

### 4.3 为什么不能引入 `zhiqiranai.com` 逻辑

`zhiqiranai.com` 与 `zhiqiran.xyz` 不同根域，浏览器不允许共享同一根域 Cookie。把跨域 OAuth 方案带入当前设计会带来以下问题：

1. 引入不必要的复杂度，偏离当前单域需求。
2. 混淆两个业务体系的边界，造成后续用户体系误耦合风险。
3. 让 `zhiqiran.xyz` 的认证链路失去“根域共享 Cookie 即可闭环”的天然优势。

结论：

`zhiqiran.xyz` 应优先采用单根域统一 Cookie 的最简闭环方案，而不是照搬多顶级域 SSO 体系。

---

## 5. 总体架构

### 5.1 角色划分

| 角色 | 对应域名 / 路径 | 说明 |
| ---- | ---------------- | ---- |
| 统一认证中心 | `auth.zhiqiran.xyz` / `apps/api` | 登录、登出、会话校验、Cookie 签发、风控、审计 |
| 主站客户端 | `www.zhiqiran.xyz` / `apps/www` | 展示主站内容、发起登录、消费统一会话 |
| 业务子域客户端 | `*.zhiqiran.xyz` | 受保护页面、业务 API、依赖统一认证 |
| 会话存储 | CloudBase PostgreSQL | 存储会话、注销事件、审计与子域注册信息 |
| 共享认证契约 | `packages/core` 或后续共享认证包 | 承接类型、校验规则、服务端工具 |

### 5.2 逻辑架构

```mermaid
flowchart LR
  U[用户浏览器]
  AUTH["auth.zhiqiran.xyz\n统一认证中心"]
  WWW["www.zhiqiran.xyz\n主站客户端"]
  SUBA["a.zhiqiran.xyz\n业务子域"]
  SUBB["b.zhiqiran.xyz\n业务子域"]
  STORE[(session store / audit logs)]

  U --> WWW
  U --> SUBA
  U --> SUBB
  WWW --> AUTH
  SUBA --> AUTH
  SUBB --> AUTH
  AUTH --> STORE
```

### 5.3 分层原则

1. 认证中心负责“身份真相”和“会话真相”，业务子域只消费会话结果。
2. 业务子域不自行保存可长期使用的认证令牌，只依赖根域 Cookie 与中心校验结果。
3. SSR / BFF 优先读取 HttpOnly Cookie，并通过服务端方式向认证中心确认会话。
4. 前端页面只处理登录入口、状态展示和登出交互，不在浏览器拼装敏感认证协议。

---

## 6. 统一认证中心承载方案

### 6.1 与当前工程现状的对齐结论

当前 `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/www` 已具备以下基础：

1. `src/core/auth/auth-service.ts` 已通过 `credentials: "include"` 的方式读取 `/api/auth/session`。
2. `src/core/auth/demo-session.ts` 当前仍保留演示角色切换，说明正式认证尚未接入。
3. `src/core/config/runtime-env.ts` 已预留面向浏览器侧的运行时配置入口，但正式认证方案不应继续把服务端认证核心参数统一放在 `VITE_*` 下。

这意味着当前主站已经有“消费统一会话”的薄接入层，正式方案无需推翻前端结构，但认证中心应从 `apps/www` 中独立出去，由专门的 `apps/api` 承载。

### 6.2 认证中心落位建议

基于“根基座 + 子工程最小差异”的工程约束，认证中心落位建议调整为：

1. 在 `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps` 下新增独立工程 `api`，专门对应 `auth.zhiqiran.xyz`。
2. `apps/api` 的框架、目录组织、脚本口径、TanStack Start Server Routes 形态可直接参考 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`。
3. `apps/api` 只承载统一认证中心与相关服务端 API，不混入 `www` 的主站展示页面。
4. `apps/www` 保持为 `www.zhiqiran.xyz` 的 SSR 主站客户端，只负责页面渲染、路由守卫、登录跳转与会话消费。
5. 两个应用共享 Monorepo 根基座、Vitest、TypeScript 与可复用认证契约，避免重复建设底层基础设施。

这样做的原因是：

1. 认证中心本质是独立后端 / BFF 能力，职责边界与主站展示层不同。
2. 独立 `apps/api` 后，部署、环境变量、安全策略与审计链路更清晰。
3. 这也更贴近参考工程 `zhiqirancom/apps/api` 的成熟结构，后续复用成本更低。

### 6.3 建议目录结构

建议新增 `/Users/anray/Documents/project/zhiqiran/zhiqiranxyz/apps/api`，并参考 `zhiqirancom/apps/api` 形成如下结构：

```text
apps/
  api/
    src/
      routes/
        __root.tsx
        index.tsx
        login.tsx
        logout.tsx
        logged-out.tsx
        api.auth.login.tsx
        api.auth.logout.tsx
        api.auth.refresh.tsx
        api.auth.session.tsx
        api.auth.frontchannel-logout.tsx
      server/
        auth/
          cookies.ts
          redirect.ts
          schemas.ts
          service.ts
          session-store.ts
          session-token.ts
          permissions.ts
        core/
          audit.ts
          env.ts
          errors.ts
          request-id.ts
          response.ts
    package.json
    tsconfig.json
    vite.config.ts
    vitest.config.ts
  www/
    src/
      core/
        auth/
          auth-service.ts
          demo-session.ts
          permissions.ts
        config/
          runtime-env.ts
      routes/
        __root.tsx
        index.tsx
        skills.tsx
        workspace.tsx
```

### 6.4 路由职责

| Host | Path | 方法 | 作用 |
| ---- | ---- | ---- | ---- |
| `auth.zhiqiran.xyz` / `apps/api` | `/login` | `GET` / `POST` | 统一登录页与登录提交流程 |
| `auth.zhiqiran.xyz` / `apps/api` | `/register` | `GET` / `POST` | 统一注册页，支持手机号 + 密码 + 验证码注册 |
| `auth.zhiqiran.xyz` / `apps/api` | `/forgot-password` | `GET` / `POST` | 找回密码页，支持手机号 + 验证码重置密码 |
| `auth.zhiqiran.xyz` / `apps/api` | `/logout` | `POST` | 统一注销入口 |
| `auth.zhiqiran.xyz` / `apps/api` | `/logged-out` | `GET` | 登出完成页 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/sms/send-code` | `POST` | 通过阿里云短信服务发送注册/找回密码验证码 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/register` | `POST` | 创建手机号注册账号并建立登录态 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/login/password` | `POST` | 使用手机号 + 密码登录 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/password/reset` | `POST` | 校验手机号验证码并重置密码 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/session` | `GET` | 返回当前认证摘要 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/refresh` | `POST` | 续期共享会话 |
| `auth.zhiqiran.xyz` / `apps/api` | `/api/auth/frontchannel-logout` | `POST` | 接收子域前端登出同步 |
| `www.zhiqiran.xyz` / `apps/www` | 页面 SSR 路由 | `GET` | 读取共享 Cookie，展示主站内容或触发跳转登录 |
| `www.zhiqiran.xyz` / `apps/www` | 本地 `/api/*` BFF | `GET` / `POST` | 面向主站页面的聚合接口，不承载统一认证中心真相源 |

---

## 7. 认证 Cookie 与会话设计

### 7.1 设计原则

1. 共享认证凭证必须使用 Cookie，且 `Domain=.zhiqiran.xyz`。
2. Cookie 必须启用 `Secure`、`HttpOnly`、`SameSite` 等安全属性。
3. 共享 Cookie 建议只保存会话引用 `sessionId` 或签名最小载荷，不直接暴露用户完整信息。
4. 会话真相保存在服务端存储中，由认证中心负责签发、续期、吊销与审计。

### 7.2 Cookie 矩阵

| Cookie | 设置域名 | Domain | Path | SameSite | HttpOnly | Secure | 作用 |
| ------ | -------- | ------ | ---- | -------- | -------- | ------ | ---- |
| `__Secure-zr_xyz_session` | `auth.zhiqiran.xyz` | `.zhiqiran.xyz` | `/` | `Lax` | 是 | 是 | 根域共享认证会话 |
| `__Host-zr_xyz_csrf` | `auth.zhiqiran.xyz` | Host-Only | `/` | `Strict` | 是 | 是 | 登录表单 / 注销防 CSRF |
| `__Host-zr_xyz_tx` | `auth.zhiqiran.xyz` | Host-Only | `/` | `Lax` | 是 | 是 | `returnTo`、事务 ID、一次性跳转状态 |

### 7.3 共享会话载荷建议

建议统一会话在服务端保持如下语义：

```ts
type ZhiqiranXyzSession = {
  sessionId: string;
  userId: string;
  username: string;
  displayName: string;
  role: "guest" | "member" | "operator" | "admin";
  authProvider: "zhiqiran-xyz-auth";
  issuedAt: string;
  expiresAt: string;
  lastActiveAt: string;
  deviceId?: string | null;
  revokedAt?: string | null;
};
```

说明：

1. 浏览器 Cookie 中只放 `sessionId` 或其签名封装值。
2. `role` 用于后续工作台、管理端和 Skill 访问控制。
3. `revokedAt` 一旦存在，所有子域请求都必须视为未登录。

### 7.4 过期与续期策略

建议冻结如下默认策略：

| 项目 | 建议值 |
| ---- | ------ |
| 空闲超时 | 2 小时 |
| 绝对过期 | 7 天 |
| 滚动续期阈值 | 剩余 30 分钟内触发续期 |
| 续期方式 | 服务端刷新会话并重签 Cookie |

---

## 8. 核心流程设计

### 8.1 登录流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as www/a/b.zhiqiran.xyz
  participant AUTH as auth.zhiqiran.xyz
  participant STORE as session store

  U->>APP: 访问受保护页面
  APP->>APP: 检查 .zhiqiran.xyz 共享 Cookie
  alt 存在且有效
    APP-->>U: 直接渲染已登录页面
  else 未登录或失效
    APP-->>U: 302 到 auth.zhiqiran.xyz/login?returnTo=当前URL
    U->>AUTH: 打开统一登录页
    U->>AUTH: 提交登录凭证
    AUTH->>STORE: 校验身份并创建会话
    AUTH-->>U: Set-Cookie __Secure-zr_xyz_session; Domain=.zhiqiran.xyz
    AUTH-->>U: 302 回 returnTo
    U->>APP: 重新访问原页面并自动携带共享 Cookie
    APP->>AUTH: 服务端校验会话摘要
    AUTH-->>APP: 返回已登录身份
    APP-->>U: 渲染已登录页面
  end
```

流程要点：

1. 所有业务子域都使用统一登录入口。
2. 登录完成后不建立各子域独立长期令牌，只消费同一根域 Cookie。
3. 子域对用户身份的最终确认由服务端完成，而不是前端自行解码可读凭证。

### 8.2 登录成功后的跳转规则

1. `returnTo` 必须由服务端白名单校验，只允许 `https://*.zhiqiran.xyz` 的合法业务地址。
2. 未提供 `returnTo` 时，默认回到 `https://www.zhiqiran.xyz/`。
3. 若 `returnTo` 指向高权限页面而用户权限不足，回跳后由业务子域展示受限页，不在认证中心内处理业务授权。

### 8.3 注册流程

当前方案冻结的注册方式为：**手机号 + 密码 + 短信验证码**。

注册规则如下：

1. 用户在 `auth.zhiqiran.xyz/register` 输入手机号、密码、短信验证码。
2. 验证码统一由 `apps/api` 通过阿里云短信服务发送，不允许业务子域自行直连短信服务。
3. 手机号必须具备唯一约束，且验证码必须与手机号、场景、过期时间绑定。
4. 密码必须使用强哈希算法存储，禁止明文或可逆加密。
5. 注册成功后，认证中心立即创建共享登录会话，并下发 `.zhiqiran.xyz` 根域 Cookie。

建议注册字段与校验规则：

| 字段 | 规则 |
| ---- | ---- |
| `phone` | 首期仅支持中国大陆手机号，格式必须符合 `^1\\d{10}$` |
| `password` | 8 到 32 位，至少满足大写字母、小写字母、数字、特殊字符中的 3 类 |
| `smsCode` | 6 位纯数字，一次性使用，与手机号和场景强绑定 |

阿里云短信验证码链路要求：

1. 发送入口统一为 `POST /api/auth/sms/send-code`。
2. `scene` 至少支持 `register` 与 `reset_password`。
3. 服务端先落验证码事务，再调用阿里云短信发送接口。
4. 验证码默认有效期 5 分钟，同手机号 60 秒内不得重复发送。
5. 同手机号、同 IP、同设备的高频请求必须受限流与审计保护。

### 8.4 登录流程补充

当前方案冻结的登录方式为：**手机号 + 密码**。

登录规则如下：

1. 登录页统一位于 `auth.zhiqiran.xyz/login`。
2. 登录接口统一位于 `POST /api/auth/login/password`。
3. 服务端先按手机号查询唯一账号，再校验密码哈希。
4. 登录成功后，由认证中心创建共享会话并设置根域 Cookie。
5. 登录失败必须返回统一错误语义，避免通过报错文案枚举手机号是否存在。

说明：

1. 当前方案不要求用户名登录，不引入邮箱登录。
2. 业务子域只消费认证结果，不自行收集手机号密码。

### 8.5 找回密码流程

当前方案冻结的找回密码方式为：**手机号 + 短信验证码，验证成功后重置密码**。

流程要求如下：

1. 用户访问 `auth.zhiqiran.xyz/forgot-password`。
2. 输入手机号并请求验证码，验证码通过阿里云短信服务发送。
3. 用户提交手机号、验证码、新密码。
4. 服务端校验验证码有效、未过期、未使用后，更新密码哈希。
5. 密码重置成功后，认证中心应撤销该用户历史敏感会话，并引导重新登录，或直接建立新会话后跳转。

建议优先采用以下安全口径：

1. 找回密码成功后，吊销该用户现存刷新态 / 敏感登录态，防止旧设备继续使用旧会话。
2. 新密码不得与最近一次密码相同。
3. 重置密码事件必须进入审计日志。

### 8.6 会话校验流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as 子域 SSR/BFF
  participant AUTH as auth.zhiqiran.xyz
  participant STORE as session store

  U->>APP: 带 Cookie 访问页面 / API
  APP->>APP: 读取 __Secure-zr_xyz_session
  APP->>AUTH: 调用 /api/auth/session 校验
  AUTH->>STORE: 查询 sessionId 状态
  alt 会话有效
    AUTH-->>APP: 返回用户身份摘要
    APP-->>U: 返回业务内容
  else 会话失效
    AUTH-->>APP: 返回未登录
    APP-->>U: 302 到统一登录页或返回 401
  end
```

### 8.7 登出流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant APP as 当前子域
  participant AUTH as auth.zhiqiran.xyz
  participant STORE as session store

  U->>APP: 点击退出登录
  APP-->>U: 提交到 auth.zhiqiran.xyz/logout
  U->>AUTH: POST /logout
  AUTH->>STORE: 标记 session revoked
  AUTH-->>U: 清理 .zhiqiran.xyz 共享 Cookie
  AUTH-->>U: 跳转前端登出通知页
  AUTH-->>APP: 通知已登记子域执行 front-channel logout
  APP-->>U: 清理本地内存态与缓存态
  AUTH-->>U: 跳转 /logged-out 或 returnTo
```

### 8.8 全站登出同步机制

为满足“任意子域登出，全站同步失效”的要求，方案冻结如下：

1. **强一致真相**：认证中心先撤销服务端会话，并清理 `Domain=.zhiqiran.xyz` 共享 Cookie。
2. **被动同步**：所有子域在下一次 SSR / API 请求时，因共享 Cookie 已失效而自动恢复未登录态。
3. **主动同步**：认证中心维护“最近活跃子域列表”，登出后渲染一个前端扇出页，向这些子域的 `/api/auth/frontchannel-logout` 发起前端登出通知。
4. **客户端清理范围**：包括内存态、Zustand 状态、页面缓存、演示态残留标记以及任何非敏感 UI 辅助状态。

说明：

根域共享 Cookie 已能保证认证语义闭环；前端登出通知的作用，是让已打开但暂未发请求的标签页也尽快更新 UI。

---

## 9. 子域接入规范

### 9.1 通用接入原则

1. 子域应用不得自行实现独立账号密码体系。
2. 子域必须优先在服务端读取根域 Cookie，再向认证中心确认会话。
3. 子域不得在浏览器 `localStorage`、`sessionStorage` 中保存真实登录令牌。
4. 除 `apps/api` 外，所有前端工程都必须接入统一的“登录访问控制开关”，用于控制是否强制执行登录校验。
5. 当登录访问控制开关开启时，核心功能必须先登录后访问；当开关关闭时，所有功能都应跳过登录校验直接可用。

### 9.2 `www.zhiqiran.xyz` 接入口径

当前主站职责：

1. 展示统一登录状态。
2. 作为 Skill 入口与工作台入口。
3. 消费统一认证中心返回的会话摘要。

建议改造点：

1. 将 `src/core/auth/demo-session.ts` 的演示分支降级为仅开发态可用。
2. 让 `src/core/auth/auth-service.ts` 通过 SSR / BFF 调用真实 `apps/api` 暴露的认证接口。
3. 在受保护路由中统一接入登录访问控制开关：开关开启时未登录用户跳转 `auth.zhiqiran.xyz/login`，开关关闭时直接放行。
4. `apps/www` 不再承载统一认证中心自身的真相源路由。

### 9.3 未来 `a.zhiqiran.xyz` / `b.zhiqiran.xyz` 接入口径

1. 复用与 `www` 相同的 SSR 会话读取逻辑。
2. 对受保护路由执行统一跳转。
3. 不再重复开发独立登录页面，只保留“前往统一登录”的交互入口。

### 9.4 子域本地状态约束

子域可以保留以下非敏感本地状态：

1. 当前 UI 选项卡
2. 页内筛选条件
3. 演示模式开关

但不得保留以下敏感状态：

1. 可独立代表身份的长期 Token
2. 明文用户凭证
3. 可绕过认证中心直接恢复登录的浏览器缓存数据

---

## 10. 安全设计

### 10.1 Cookie 安全要求

1. 生产环境所有认证相关 Cookie 必须启用 `Secure`。
2. 共享认证 Cookie 必须启用 `HttpOnly`，避免前端脚本读取。
3. 共享登录态默认 `SameSite=Lax`，既支持站内导航，又降低 CSRF 风险。
4. CSRF 事务 Cookie 使用 Host-Only + `SameSite=Strict`。

### 10.2 CSRF 防护

1. 登录提交、登出提交、续期接口均要求 CSRF Token 双重校验。
2. 所有跨站敏感写操作必须校验 `Origin` / `Referer`。
3. `returnTo` 必须服务端白名单验证，禁止开放重定向。

### 10.3 XSS 防护

1. 认证页模板不回显未清洗的用户输入。
2. Cookie 使用 `HttpOnly`，防止脚本直接窃取会话值。
3. 关键页面启用 CSP，限制脚本来源。

### 10.4 会话安全

1. 会话 ID 必须使用高熵随机值。
2. 服务端存储中必须记录创建时间、最近活跃时间、来源 IP、UA 摘要与撤销状态。
3. 会话续期必须重写 Cookie 过期时间，并记录审计日志。
4. 检测到会话重放、异常频繁切换 UA 或高风险 IP 时，应立即吊销会话。

### 10.5 审计要求

认证中心至少记录以下事件：

1. 注册成功 / 注册失败
2. 短信验证码发送成功 / 发送失败 / 校验失败
3. 找回密码成功 / 失败
4. 登录成功
5. 登录失败
6. 会话续期
7. 会话撤销
8. 子域会话校验失败
9. 统一登出
10. 前端登出通知失败

---

## 11. 部署方案

### 11.1 部署形态

首期推荐采用双应用部署：

1. `apps/api` 独立部署到 `auth.zhiqiran.xyz`。
2. `apps/www` 独立部署到 `www.zhiqiran.xyz`。
3. 未来其他业务子域可继续接入同一认证中心，但不与 `apps/api` 混合构建。

这种方式的优势：

1. 认证中心与主站职责边界清晰。
2. 更贴近 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api` 的成熟工程组织。
3. 服务端环境变量、Cookie 策略、审计能力与部署权限可以独立管理。
4. 仍然符合 Workspace 的“根基座 + 子工程最小差异”原则。

### 11.2 网络与证书要求

1. `www.zhiqiran.xyz` 与 `auth.zhiqiran.xyz` 都必须启用 HTTPS。
2. TLS 证书可采用覆盖 `*.zhiqiran.xyz` 的通配证书。
3. CDN / 反向代理不得篡改 `Set-Cookie` 的 `Domain`、`Secure`、`HttpOnly` 属性。

### 11.3 存储组件建议

| 组件 | 建议 |
| ---- | ---- |
| 用户表 / 账号表 | CloudBase PostgreSQL |
| 密码凭据表 | CloudBase PostgreSQL |
| 验证码事务表 | CloudBase PostgreSQL |
| 会话表 | CloudBase PostgreSQL |
| 审计日志 | PostgreSQL + 日志平台 |

### 11.4 灰度策略

1. 先在 `staging-auth.zhiqiran.xyz` 与 `staging-www.zhiqiran.xyz` 完成闭环验证。
2. 逐步将 `www` 从演示态认证切换到真实会话校验。
3. 再开放其他业务子域接入。

### 11.5 登录访问控制开关

除 `apps/api` 外，所有前端工程必须统一引入环境开关 `VITE_LOGIN_ACCESS_CONTROL_ENABLED`。

开关规则如下：

1. 当 `VITE_LOGIN_ACCESS_CONTROL_ENABLED=true` 时，所有核心功能必须在登录后才可访问。
2. 当 `VITE_LOGIN_ACCESS_CONTROL_ENABLED=false` 时，所有功能跳过身份校验直接可用。
3. 该参数必须进入各前端工程的环境配置文件，并可按环境分别设置，例如生产开启、演示环境关闭。
4. 该参数必须同步接入路由守卫、权限校验模块、Skill 启动权限判断与工作台页面访问控制。

建议部署口径：

| 环境 | 建议值 | 说明 |
| ---- | ------ | ---- |
| 生产环境 | `true` | 默认强制登录，保护正式能力入口 |
| 预发环境 | `true` | 复现正式鉴权行为 |
| 演示 / 样例环境 | `false` | 允许跳过登录，便于公开演示与验收 |

调试方法：

1. 将参数设为 `true` 后，访问工作台等核心功能页，未登录用户应被强制跳转到统一登录页。
2. 将参数设为 `false` 后，同样的页面和功能应可直接访问，不再触发登录跳转。
3. 若开关行为与预期不一致，应优先检查环境文件是否生效、构建产物是否已刷新，以及路由守卫与权限模块是否同时接入了该参数。

---

## 12. 环境变量建议

### 12.1 `apps/api` 认证中心服务端变量

```env
AUTH_PROVIDER=zhiqiran_xyz_auth
AUTH_BASE_URL=https://auth.zhiqiran.xyz
AUTH_COOKIE_NAME=__Secure-zr_xyz_session
AUTH_COOKIE_DOMAIN=.zhiqiran.xyz
AUTH_COOKIE_PATH=/
AUTH_COOKIE_SECURE=true
AUTH_COOKIE_HTTP_ONLY=true
AUTH_COOKIE_SAME_SITE=lax
AUTH_SESSION_IDLE_TTL_SECONDS=7200
AUTH_SESSION_ABSOLUTE_TTL_SECONDS=604800
AUTH_ALLOWED_RETURN_TO_ORIGINS=https://www.zhiqiran.xyz,https://a.zhiqiran.xyz,https://b.zhiqiran.xyz
AUTH_CSRF_COOKIE_NAME=__Host-zr_xyz_csrf
AUTH_TRANSACTION_COOKIE_NAME=__Host-zr_xyz_tx
AUTH_AUDIT_ENABLED=true
ALIYUN_SMS_ACCESS_KEY_ID=***
ALIYUN_SMS_ACCESS_KEY_SECRET=***
ALIYUN_SMS_REGION=cn-hangzhou
ALIYUN_SMS_ENDPOINT=dysmsapi.aliyuncs.com
ALIYUN_SMS_SIGN_NAME=***
ALIYUN_SMS_TEMPLATE_CODE_REGISTER=***
ALIYUN_SMS_TEMPLATE_CODE_RESET_PASSWORD=***
ALIYUN_SMS_CODE_LENGTH=6
ALIYUN_SMS_CODE_TTL_SECONDS=300
```

说明：

1. 以上变量属于服务端认证核心配置，应由 `apps/api` 在服务端运行时读取。
2. 这些变量不应使用 `VITE_*` 前缀，因为它们不应默认暴露给浏览器。
3. 包括 Cookie 域、过期时间、风控开关、数据库连接、阿里云短信 AccessKey 与后续密钥配置，都应归入服务端变量体系。

### 12.2 `apps/www` SSR 服务端变量

对于 `apps/www` 这样的 SSR 应用，凡是只在服务端/BFF 使用的参数，也不建议使用 `VITE_*`：

```env
AUTH_API_BASE_URL=https://auth.zhiqiran.xyz
AUTH_SESSION_ENDPOINT=/api/auth/session
AUTH_LOGIN_URL=https://auth.zhiqiran.xyz/login
```

说明：

1. 这些变量由 `apps/www` 的服务端渲染层、Server Functions 或 BFF 层读取。
2. 它们虽然未必像密钥那样敏感，但既然不需要浏览器直接访问，就不应默认暴露到客户端包中。

### 12.3 `apps/www` 浏览器可见公共变量

```env
VITE_SITE_TITLE=zhiqiran.xyz
VITE_LOGIN_ACCESS_CONTROL_ENABLED=true
VITE_AUTH_LOGIN_URL=https://auth.zhiqiran.xyz/login
VITE_PUBLIC_AUTH_ORIGIN=https://auth.zhiqiran.xyz
```

说明：

1. `VITE_*` 只适合放“浏览器确实需要读取”的公开变量。
2. 比如站点标题、公开认证中心 Origin、公开静态资源地址，这类值可使用 `VITE_*`。
3. `VITE_LOGIN_ACCESS_CONTROL_ENABLED` 是前端工程统一的全局登录访问控制开关，必须在所有前端工程中保持同名。
4. `VITE_AUTH_LOGIN_URL` 用于路由守卫和权限模块在强制登录时构造跳转地址。
5. 对于 SSR 认证场景，`AUTH_COOKIE_*`、`AUTH_SESSION_*`、内部接口地址、密钥与数据库配置，不适合使用 `VITE_*`。
6. `AUTH_ALLOWED_RETURN_TO_ORIGINS` 必须逐项列出，不允许通配。

---

## 13. 异常处理机制

| 场景 | 服务端处理 | 用户侧表现 |
| ---- | ---------- | ---------- |
| `returnTo` 不在白名单 | 拒绝跳转并记审计 | 提示“跳转地址无效，请重新登录” |
| 共享 Cookie 缺失 | 返回未登录 | 跳转统一登录页 |
| 会话已过期 | 清理 Cookie 并返回未登录 | 提示重新登录 |
| 会话被吊销 | 强制失效并记录风险事件 | 重新登录 |
| 前端登出通知失败 | 不影响主会话撤销，记录补偿任务 | 当前页已退出，其他页稍后自动失效 |
| 认证中心暂不可用 | 返回 `503` | 提示“认证服务暂不可用，请稍后再试” |

补充要求：

1. 所有错误响应必须携带 `requestId`。
2. 对外文案保持可理解，但不暴露内部校验细节。

---

## 14. 实施步骤建议

### 14.1 第一阶段：认证中心基础闭环

1. 在 `apps` 下新建 `api` 工程，框架参考 `zhiqirancom/apps/api`。
2. 在 `apps/api` 中实现注册、手机号密码登录、找回密码、会话查询、登出、Cookie 签发与撤销。
3. 接入阿里云短信服务，落地 `register` 与 `reset_password` 两类验证码发送能力。
4. 建立 CloudBase PostgreSQL 的账号表、密码凭据表、验证码事务表、会话表与审计表。

### 14.2 第二阶段：主站接入真实认证

1. 将 `apps/www` 的 `auth-service.ts` 指向真实统一认证中心。
2. 将 `demo-session.ts` 调整为开发态兜底，不参与生产链路。
3. 将 `apps/www` 中只供服务端使用的认证参数从 `VITE_*` 迁移到服务端变量。
4. 为主站补齐登录、注册、找回密码入口跳转，以及受保护页面的统一登录守卫。
5. 在 `apps/www` 等所有前端工程中新增 `VITE_LOGIN_ACCESS_CONTROL_ENABLED`，并接入路由守卫、权限模块和核心功能访问判断。

### 14.3 第三阶段：子域接入与登出同步

1. 抽出共享认证契约到 `packages/core` 或独立共享包。
2. 为未来二级子域沉淀统一会话读取与重定向工具。
3. 实现 front-channel logout 扇出页与子域本地状态清理接口。
4. 抽出注册、登录、找回密码所需的共享校验规则、错误码与短信场景常量。

### 14.4 第四阶段：安全增强

1. 增加短信发送限流、验证码错误次数控制、异常会话拦截与设备审计。
2. 增加找回密码后的历史会话吊销能力，以及管理端会话列表、手动吊销与审计检索能力。
3. 将注册、手机号密码登录、找回密码、统一登出链路纳入回归测试。
4. 同时验证登录访问控制开关在开启与关闭两种状态下的功能可用性。

---

## 15. 最终冻结结论

`zhiqiran.xyz` 的统一认证方案应明确冻结为“**单根域统一认证中心 + 根域共享安全 Cookie + 子域统一跳转登录 + 中心化会话撤销**”。

该方案的优势是：

1. 完全贴合 `zhiqiran.xyz` 的单域业务现实，不为不存在的跨主域需求付出额外复杂度。
2. 能以独立 `apps/api` 承载认证中心，并让 `apps/www` 专注于 SSR 主站与会话消费。
3. 与 `zhiqiranai.com` 体系彻底解耦，业务边界清晰，后续演进成本可控。

本方案一经实施，`zhiqiran.xyz` 根域下所有合法二级子域都应统一以 `auth.zhiqiran.xyz` 为认证真相源，并共享同一套合规、安全、可审计的登录态体系。
