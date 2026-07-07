# ZhiqiranAI 统一开发规范

## 1. 文档目标

本文件用于沉淀知其然全项目可跨业务线复用的通用技术方案，作为 `www`、`zhiqishu`、`zhiqiwen` 及后续新业务线的统一开发执行依据。

本文聚焦以下可复用内容：

- 核心技术选型
- 系统架构与分层模式
- 数据库与对象存储规范
- 接口与鉴权规范
- 通用业务实现规范
- 代码组织规范
- 部署运维规范
- 安全与审计规范

本文不承载以下业务专属内容：

- 单一业务线专属 block 类型、题型流程、学科模型与提示词
- 某个业务线专属的页面交互、资源目录名、管理字段
- 某个业务线专属的接口路径、错误码和联调细节

如本文与历史兼容文档、临时迁移文档存在冲突，以本文及 `apps/api/docs` 下的真相源文档为准。

---

## 2. 适用范围

适用工程：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/www`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`
- `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`

适用对象：

- 前端开发
- 服务端开发
- 数据平台
- 测试与验收
- 运维与发布
- 技术方案设计与架构评审

---

## 3. 核心技术选型规范

### 3.1 Web / SSR 基线

所有新业务线默认采用以下技术底座：

| 层级 | 标准选型 | 实施要求 |
| --- | --- | --- |
| Web / SSR 框架 | `TanStack Start + Nitro + Vite` | 不再新引入第二套主 Web 框架作为默认业务基线 |
| 路由 | `@tanstack/react-router` + 文件路由 | 统一文件路由、预加载与类型生成 |
| 前端框架 | `React 19` | 统一前端运行时与组件语义 |
| 样式 | `Tailwind CSS 4` | 保持设计系统、样式组织和构建链路一致 |
| 客户端状态 | `zustand` | 仅管理局部交互与视图状态 |
| 服务端状态 | `@tanstack/react-query` | 统一数据获取、缓存、失效与 SSR 预取 |
| 参数校验 | `zod` | 所有请求参数、配置对象、领域输入统一校验 |
| 工程质量 | `eslint + prettier + vitest` | 所有业务工程保持一致的质量门禁 |

约束要求：

1. 新业务工程默认不再使用与现有基线不一致的主框架作为正式版生产标准。
2. SSR 产物输出统一采用 `.output/server`，静态资源统一输出到 `.output/public`。
3. 业务工程应优先复用现有构建、路由和状态管理体系，不重复建设第二套基础设施。

### 3.2 共享能力复用基线

所有业务线必须优先复用 `zhiqiran-shared` 中的共享包：

| 共享包 | 标准职责 |
| --- | --- |
| `@zhiqiran/auth` | 统一登录态解析、守卫、会话读取、权限断言、SSO 协议 |
| `@zhiqiran/db` | 统一数据库连接、仓储访问、事务入口、公共查询模式 |
| `@zhiqiran/db-schema` | 统一表结构、迁移脚本与数据库发布入口 |
| `@zhiqiran/ai` | 统一模型工厂、重试、超时、流式输出和任务执行入口 |
| `@zhiqiran/upload` | 统一文件上传、资产落库、元数据处理 |
| `@zhiqiran/export` | 统一导出能力与产物编排 |
| `@zhiqiran/validation` | 统一环境、请求、认证、文件、任务校验 |
| `@zhiqiran/observability` | 统一日志、指标、追踪、审计与告警能力 |
| `@zhiqiran/types` / `@zhiqiran/utils` | 共享类型与基础工具 |

约束要求：

1. 业务工程不得绕过共享包重复封装认证、数据库、上传、导出和观测底座。
2. 若现有共享包能力不足，应优先扩展共享包，而不是在业务侧新增平行实现。
3. 共享能力的新增接口必须保证跨业务线可复用，不得只服务单一业务场景。

### 3.3 AI 能力接入规范

AI 能力采用“统一出口、按场景配置模型”的标准模式。

约束要求：

1. 业务层不得绕过 `@zhiqiran/ai` 直接调用模型供应商 SDK。
2. 文本类、视觉类、多模态类模型的具体选择允许按业务场景配置，但接入方式必须统一。
3. 所有模型请求必须携带 `requestId`、`bizModule`、业务任务标识和必要的可观测字段。
4. 模型失败重试、超时、流式输出与审计记录应由共享层统一处理。

---

## 4. 系统架构规范

### 4.1 总体架构

知其然全项目统一采用“**独立业务工程 + 统一 API / 认证工程 + 共享能力仓库 + 可切换基础设施底座**”架构。

标准组成如下：

- **业务工程**：负责页面渲染、业务交互与就近编排
- **统一 API / 认证工程**：统一承载认证页、认证接口、业务 API 和管理接口
- **共享能力仓库**：统一承载跨业务复用的底层能力
- **关系型数据库**：统一采用 PostgreSQL 兼容底座
- **对象存储**：通过适配层接入兼容的对象存储能力
- **站点与资源分发层**：负责域名、HTTPS、缓存、灰度和资源分发
- **Worker / 后台任务系统**：承载重型导出、渲染和长任务执行

约束要求：

1. 每条业务线保持工程独立，不共享应用层代码。
2. 业务线共享统一认证、统一 API 和共享基础能力。
3. 长任务不得直接塞入业务 Web 实例或 API 实例执行。

### 4.2 分层模式

所有业务线默认采用以下五层分工：

1. **表现层**
   - 页面渲染、路由切换、组件交互、结果展示。
2. **BFF / 应用接入层**
   - HTTP 协议转换、鉴权入口、参数校验入口、SSE 建链、状态码返回。
3. **领域服务层**
   - 业务编排、流程拆解、任务调度、规则执行、导出与分享编排。
4. **共享能力层**
   - 认证、数据库、AI、上传、导出、校验、观测等可复用能力。
5. **基础设施层**
   - 认证服务、数据库、对象存储、站点分发层、Worker、监控与告警。

约束要求：

1. 路由层不写业务编排细节，不直接拼接 SQL。
2. 服务层不直接处理 HTTP 细节，不自行拼装响应包络。
3. 仓储层不直接处理鉴权、审计和页面逻辑。

### 4.3 统一认证与统一 API 位置

知其然统一认证中心和统一业务 API 默认由 `apps/api` 承载，对外统一收口到 `auth.zhiqiran.ai`。

约束要求：

1. `auth.zhiqiran.ai/*` 承载认证页面入口。
2. `auth.zhiqiran.ai/api/*` 承载认证接口与业务接口。
3. 业务工程不再各自实现完整登录页、会话解析和登出逻辑。
4. 所有新业务线默认接入统一认证中心，而不是自建独立用户体系。

---

## 5. 代码组织规范

### 5.1 业务工程组织方式

业务工程默认采用以下组织原则：

- 页面与路由放在业务工程内
- 公共协议真相源放在 `apps/api/docs`
- 业务服务与仓储逻辑优先收口到统一 API 工程

### 5.2 统一 API 工程目录规范

统一 API 工程默认按以下结构组织：

```text
apps/api/
  docs/
  src/
    lib/
      contracts/
    routes/
    server/
      auth/
      core/
      modules/
```

约束要求：

1. `src/lib/contracts/*` 负责沉淀可复用协议类型。
2. `src/routes/*` 只负责 HTTP 协议层逻辑。
3. `src/server/auth/*` 负责身份读取、Cookie、权限断言与重定向策略。
4. `src/server/core/*` 负责环境变量、请求 ID、响应、异常、SSE、审计等底层通用能力。
5. `src/server/modules/<biz>/*` 负责按业务模块拆分 `schemas.ts`、`service.ts`、`repository.ts`。

### 5.3 模块内文件职责

每个业务模块应至少具备以下职责划分：

| 文件 | 职责 |
| --- | --- |
| `schemas.ts` | 请求参数、查询参数、请求体和领域输入校验 |
| `service.ts` | 业务编排、流程组织、审计调用、流式事件组织 |
| `repository.ts` | 数据库访问、事务、查询和持久化封装 |

约束要求：

1. `schemas.ts` 是接口协议校验唯一入口。
2. `service.ts` 不直接拼接 SQL。
3. `repository.ts` 不直接处理 HTTP、Cookie 或页面逻辑。
4. 业务层优先复用共享仓储与事务入口，只有业务特有数据访问才下沉到模块仓储。

### 5.4 文档真相源规范

项目内文档职责统一如下：

1. 业务工程技术方案只负责架构、模块分层、领域模型和基础设施约束。
2. 接口定义、请求响应格式、错误码、SSE 协议统一收口到 `apps/api/docs`。
3. 统一认证、多子域 SSO、统一 API 实施方案等平台级文档统一放在 `apps/api/docs` 或根级 `docs`。

---

## 6. 数据库设计规范

### 6.1 数据底座标准

关系型数据库统一采用 PostgreSQL 兼容能力，支持以下双部署选项：

- `Aliyun PostgreSQL`
- `CloudBase PostgreSQL`

约束要求：

1. 业务层只依赖 PostgreSQL 通用能力，如 `UUID`、`JSONB`、`TIMESTAMPTZ`、索引和标准事务。
2. 仓储接口、SQL 语义、迁移脚本和分页规则不得绑定单一厂商专属能力。
3. 数据库切换只能发生在配置层和连接层，业务代码和文档口径保持不变。

### 6.2 统一配置口径

数据库配置默认采用以下变量：

说明：以下 `DATABASE_URL` / `DIRECT_DATABASE_URL` 表示 PostgreSQL 兼容连接串，适用于共享仓储、仓库内迁移 CLI 与直连 PostgreSQL 的工具链；如果采用 CloudBase PostgreSQL SDK，则应使用独立的 `PLATFORM_*` / CloudBase 官方鉴权参数，不把这两套口径混用。

| 配置项 | 说明 |
| --- | --- |
| `DB_PROVIDER` | `aliyun_pg` 或 `cloudbase_pg` |
| `DB_HOST` | 数据库地址 |
| `DB_PORT` | 数据库端口 |
| `DB_NAME` | 逻辑库名 |
| `DB_USER` | 连接账号 |
| `DB_PASSWORD` | 连接密码 |
| `DB_SSL_MODE` | SSL 模式 |
| `DB_SCHEMA` | 默认 schema |
| `DATABASE_URL` | 标准应用连接串 |
| `DIRECT_DATABASE_URL` | 管理态或迁移直连连接串 |

约束要求：

1. 根仓库与共享迁移脚本统一使用 `DATABASE_URL` / `DIRECT_DATABASE_URL`。
2. 应用代码不直接解析厂商专属环境变量作为数据库真相源。
3. 正式环境必须显式配置 SSL 策略。

### 6.3 表设计与命名规范

通用设计要求如下：

1. 共享表优先复用，不在业务层重复建模。
2. 业务表统一使用 `<biz>_*` 前缀。
3. 所有归属型记录必须能追溯到 `user_profiles.id`。
4. 所有媒体、导出、附件等文件型资源都必须映射到 `file_assets`。
5. 审计、后台任务、导出产物等平台能力优先复用共享表。

优先复用的共享表包括：

- `user_profiles`
- `file_assets`
- `resource_attachments`
- `export_products`
- `audit_logs`
- `background_jobs`
- `credit_accounts`
- `credit_transactions`

### 6.4 对话型业务推荐数据模型

对于回答型、生成型或会话型业务，推荐采用以下主链路模型：

```text
session -> messages -> responses -> response_blocks
```

如业务需要证据、验证、追问、案例或模板能力，可在此基础上扩展专属业务表。

### 6.5 对象存储规范

对象存储目录采用“环境 + 共享目录 + 业务目录”模式：

```text
/{env}/
  /shared/
  /<biz>/
```

约束要求：

1. 文件类资源必须遵循“先写对象存储，再写 `file_assets`，最后建立业务关联”的顺序。
2. 临时目录必须配置生命周期回收。
3. 公开分享资源必须使用受控 URL 或受控分发域名，不得直接暴露管理地址。
4. 上传成功后必须记录 `ownerType`、`ownerId`、`bizModule` 等资产归属信息。

### 6.6 迁移发布规范

数据库迁移统一通过 `@zhiqiran/db-schema` 执行。

推荐命令：

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply -- --dry-run
pnpm db-schema:migrations:apply
```

约束要求：

1. 发版前必须先执行 `--dry-run`。
2. 多业务工程共享同一底座时，必须保持统一迁移命名空间与迁移入口。
3. 不允许各业务工程私自维护一套与共享迁移体系割裂的正式环境迁移流程。

---

## 7. 接口设计规范

### 7.1 统一接口原则

所有对外 HTTP API 统一优先使用 `Server Routes` 实现。

约束要求：

1. `Server Functions` 仅用于同源内部 RPC，不作为公共 API 主实现。
2. 接口契约、错误码和流式事件文档统一沉淀到 `apps/api/docs`。
3. 路由层只做协议转换、鉴权入口、校验调用、响应返回和 SSE 建链。

### 7.2 JSON 响应规范

所有非 SSE 接口统一返回以下包络：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {},
  "error": null
}
```

失败响应统一为：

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

约束要求：

1. 不允许各路由自行拼装不一致的成功或失败结构。
2. 所有响应必须带 `requestId`。
3. 错误对象必须至少包含 `code` 与 `message`。

### 7.3 SSE 规范

所有流式接口必须通过统一 SSE helper 输出。

约束要求：

1. SSE 建链、写事件、关闭流和错误事件统一由底层封装控制。
2. 每个事件都必须携带可追踪标识，如 `requestId`、`sessionId`、`responseId` 或 `blockId`。
3. 业务模块只产出事件语义和载荷，不重复实现底层事件写入逻辑。
4. SSE 错误态必须输出标准错误事件，不允许直接中断且无上下文。

### 7.4 参数校验规范

所有接口请求参数、路径参数、查询参数、请求体都必须通过 `zod` 校验。

约束要求：

1. 路由层只负责取原始输入并交给 `schemas.ts` 解析。
2. 不允许把请求解析逻辑散落在多个 route handler 中。
3. 校验失败必须统一映射到标准错误结构和明确状态码。

### 7.5 接口真相源规范

统一约束如下：

1. 业务工程文档不再重复维护接口路径、请求体、错误码和 SSE 事件集合。
2. 新业务线新增对外接口时，必须先补 `apps/api/docs` 的协议文档，再推进代码实现。
3. 代码中的 `contracts`、`schemas` 与文档契约必须保持一致。

---

## 8. 业务逻辑通用实现规范

### 8.1 通用工作流模式

对于 AI 生成型或复杂编排型业务，推荐采用以下通用工作流：

1. 输入标准化
2. 任务识别
3. 结构化解析
4. 业务生成或业务编排
5. 校验或验证
6. 持久化
7. 输出渲染

约束要求：

1. 业务实现应尽量把流程阶段显式化，而不是混在单个 handler 内。
2. 可验证业务应补齐验证、风险提示或质量标记环节。
3. 长任务、异步任务应拆到后台任务系统，不阻塞请求主链路。

### 8.2 结构化输出规范

对于回答型或内容生成型业务，统一推荐“有序 block 集合”作为输出模式。

约束要求：

1. 输出应以结构化 block 为基本单元，而不是只返回不可分解长文本。
2. block 类型允许按业务线扩展，但必须遵循统一的顺序、标识和渲染契约。
3. 前端渲染应基于结构化 block，而不是依赖模型原始文本拼接。

### 8.3 追问与增量扩展规范

当业务存在“继续追问”“局部展开”“二次生成”等能力时，统一采用“绑定已有结果上下文”的模式。

约束要求：

1. 追问必须关联已有业务主键，如 `sessionId`、`responseId` 等。
2. 优先做局部展开，不重复全量重生成。
3. 新结果需单独持久化，同时保留与原结果的关联关系。

### 8.4 审计与可观测规范

所有关键写操作和关键业务流程必须接入统一审计与可观测能力。

最小审计字段要求：

- `requestId`
- `userId`
- `sessionId` 或等价会话标识
- `bizModule`
- `action`
- `resourceType`
- `resourceId`

约束要求：

1. 审计调用由服务层统一触发，不在路由层分散拼接。
2. 日志、指标、追踪和审计统一接入 `@zhiqiran/observability`。
3. 所有异常链路必须具备可排查上下文。

### 8.5 错误处理规范

错误层统一使用标准业务异常模型。

推荐异常类型：

- `AuthError`
- `ValidationError`
- `ForbiddenError`
- `NotFoundError`
- `DomainError`

约束要求：

1. 路由层和服务层优先抛出标准异常，而不是返回裸字符串错误。
2. 异常到 HTTP 状态码和业务错误码的映射必须统一收口。
3. 不允许在业务代码中散落格式不一致的错误对象。

---

## 9. 权限控制规范

### 9.1 统一身份模型

统一身份体系由知其然自主认证中心提供。

标准语义如下：

- 统一业务主键：`user_profiles.id`
- 统一认证映射字段：`auth_user_id`
- 统一角色模型：`student / parent / teacher / admin`

约束要求：

1. 业务工程只消费统一身份上下文，不自建独立用户体系。
2. 权限判定必须以服务端身份解析结果为准。
3. 前端路由守卫只改善访问体验，不构成安全边界。

### 9.2 多子域 SSO 规范

统一采用“统一认证中心 + 根域 Cookie + 多子域 SSR/BFF 读取登录态”方案。

标准要求如下：

1. 登录入口统一收口到 `https://auth.zhiqiran.ai/login`。
2. 统一会话 Cookie 的 `Domain` 固定为 `.zhiqiran.ai`。
3. 业务工程通过 `@zhiqiran/auth` 读取根域 Cookie 和请求身份。
4. 未登录访问受保护页面时，统一跳转到 `auth.zhiqiran.ai/login?returnTo=当前URL`。

### 9.3 服务端权限控制规范

统一采用“身份解析 + 仓储收口 + ACL / 所有权断言”的三层控制模式。

约束要求：

1. 所有私有接口必须做服务端身份校验。
2. 管理接口必须额外做角色与权限声明判断。
3. 核心数据访问必须在查询或仓储层追加所有权约束。
4. 不允许依赖前端是否隐藏按钮作为权限控制手段。

---

## 10. 部署运维规范

### 10.1 产物与部署边界

统一部署基线如下：

- Web / SSR 工程输出 `.output/server`
- 静态资源输出 `.output/public`
- `apps/api` 承载统一认证中心与统一业务 API
- 长任务由 Worker 或后台任务系统承载

约束要求：

1. 动画渲染、重型导出、批量处理等长任务不放在 API 实例内执行。
2. 业务站点、认证中心、Worker 可独立部署，但必须遵循统一协议。
3. 静态资源、公开导出物和分享产物必须纳入统一分发层治理。

### 10.2 域名与流量治理

标准域名职责如下：

- `www.zhiqiran.ai`：官网主站
- `shu.zhiqiran.ai`：知其数业务站点
- `wen.zhiqiran.ai`：知其文业务站点
- `auth.zhiqiran.ai`：统一认证中心与统一业务 API

约束要求：

1. 认证页、认证接口和业务 API 对外统一收口在 `auth.zhiqiran.ai`。
2. 业务工程默认不再自建独立公共 API 域名。
3. 若采用网关或反向代理，必须保证 Cookie、HTTPS、回跳与 Host 规则一致。

### 10.3 环境变量分组规范

环境变量建议至少按以下分组管理：

- AI：模型 key、base URL、model、超时、重试
- Auth：认证中心地址、Cookie、Issuer、Audience、回跳白名单
- DB：数据库连接、Provider、Schema、SSL
- Storage / CDN：对象存储与分发域名
- Observability：日志、告警、指标、追踪

约束要求：

1. 根仓库必须维护统一 `.env.example` 模板。
2. 所有业务工程必须统一读取根目录环境文件，不得在 `apps/*` 下长期维护独立 `.env.example` 模板。
3. 预发、灰度、生产的域名和回跳白名单必须显式配置。

### 10.4 发布与验收流程

推荐流程如下：

```bash
pnpm check
pnpm test
pnpm db-schema:migrations:apply -- --dry-run
pnpm build
```

正式环境发布前后建议执行：

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply
pnpm db-schema:migrations:status
```

约束要求：

1. 任何数据库变更上线前都必须先做 dry-run。
2. 发布前至少完成代码检查、测试和构建。
3. 灰度与正式发布必须具备回滚预案。

---

## 11. 安全规范

### 11.1 认证与会话安全

统一要求如下：

1. 所有认证页、认证接口和业务域名统一启用 HTTPS。
2. 统一会话 Cookie 必须启用 `HttpOnly`、`Secure`，推荐 `SameSite=Lax`。
3. 浏览器端不得持久化明文访问令牌。
4. 登出必须同时完成服务端会话失效与浏览器 Cookie 清理。

### 11.2 回跳与跨域安全

统一要求如下：

1. `returnTo` 必须做服务端白名单校验，禁止开放重定向。
2. 现阶段优先采用统一域名与反向代理收口，避免过早引入复杂跨域直连。
3. 不得绕过统一认证中心在业务工程中自行拼接回跳逻辑。

### 11.3 数据与接口安全

统一要求如下：

1. 所有私有接口必须做服务端身份校验。
2. 管理接口除登录态外还必须校验角色和权限声明。
3. 前端工程不得直接访问核心数据库。
4. 分享能力必须有只读裁剪、过期控制、可撤销控制或令牌保护机制。

### 11.4 审计与风控

统一要求如下：

1. 审计日志必须记录 `requestId`、`sessionId`、`userId`、`originHost`、`bizModule`、`action`。
2. 高风险业务链路必须具备降级、失败提示或人工兜底策略。
3. 资源访问、导出、分享、管理动作必须纳入统一审计范围。

---

## 12. 实施标准与检查清单

### 12.1 新业务线立项前

必须明确：

1. 是否沿用统一 Web / SSR 基线
2. 是否接入统一认证中心与 `@zhiqiran/auth`
3. 是否使用共享数据库与迁移体系
4. 是否将对外接口真相源收口到 `apps/api/docs`
5. 是否存在需要拆给 Worker 的长任务

### 12.2 开发阶段

必须满足：

1. 路由、服务、仓储分层清晰
2. 所有请求输入经 `zod` 校验
3. 所有私有接口做服务端鉴权
4. 所有写操作接入审计
5. 错误响应与 SSE 输出保持统一格式

### 12.3 提测与发布前

必须完成：

1. `pnpm check`
2. `pnpm test`
3. `pnpm build`
4. 数据库迁移 dry-run
5. 关键权限与越权路径验证
6. 关键 SSE / JSON 协议联调验证

---

## 13. 复用结论

从知其数与知其文两份技术方案中，可稳定抽取并作为全项目统一标准的核心复用点包括：

1. `TanStack Start + TanStack Router + Nitro + Vite` 的统一 Web / SSR 基线
2. `apps/api + zhiqiran-shared + 独立业务工程` 的总体架构模式
3. `@zhiqiran/*` 共享包优先复用的技术组织方式
4. `Aliyun PostgreSQL / CloudBase PostgreSQL` 双选项下的 PostgreSQL 兼容数据底座规范
5. `auth.zhiqiran.ai` 统一认证中心与多子域 SSO 方案
6. `schemas/service/repository` 的模块分层实现模式
7. 统一 JSON 包络、统一 SSE 输出、统一异常与统一审计的接口标准
8. `check / test / build / migrations dry-run` 的发布前校验流程

以上内容可直接作为知其然全项目后续业务线立项、技术方案评审、开发实施、联调测试和上线验收的统一执行依据。
