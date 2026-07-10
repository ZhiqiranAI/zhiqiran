# 技术方案：知其文（Zhiqiwen）AI 语文教学助手

## 文档信息

| 项目     | 内容                                       |
| -------- | ------------------------------------------ |
| 文档名称 | 2 Zhiqiwen 技术方案                        |
| 版本号   | V1.2                                       |
| 日期     | 2026-06-30                                 |
| 状态     | 统一认证补充版                             |
| 适用阶段 | 正式版本立项、研发实施、测试验收、部署上线 |

---

## 1. 建设目标与技术结论

### 1.1 建设目标

知其文是知其然品牌矩阵中的语文学科子产品，面向初高中语文学习场景，建设一套支持阅读理解、古诗文讲解、作文辅导、语言运用训练、结果导出与教学内容沉淀的 AI 语文教学助手。

技术方案需要支撑以下产品目标：

1. 把语文答案升级为可理解、可讲解、可复盘的教学内容单元。
2. 把“文本理解、阅读分析、写作表达、古诗文讲解”落实到结构化输出协议与任务编排链路。
3. 建立学生、家长、教师可复用的分享、导出与案例沉淀闭环。
4. 让认证、数据库和对象存储具备可替换能力，避免对单一云厂商产生强绑定。

### 1.2 本次技术结论

正式确定以下技术基线：

1. **工程目录固定**：Zhiqiwen 工程目录为 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`。
2. **Web 技术底座统一**：采用 `TanStack Start + TanStack Router + Nitro + Vite` 作为 Web / SSR 技术底座，与现有 `Zhiqishu` 保持一致。
3. **共享能力统一复用**：认证、数据库仓储、AI 工厂、导出、上传、校验和可观测能力优先复用 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 中的 `@zhiqiran/*` 共享包。
4. **认证体系自主可控**：统一用户体系由知其然系统内自建的统一认证方案承载，业务侧只消费统一身份上下文、会话和角色信息。
5. **数据库部署双选项**：关系型数据库统一采用 PostgreSQL 兼容能力，可按环境自由选择 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`，业务表结构、仓储接口和迁移规则保持一致。
6. **语文内容块协议独立设计**：阅读理解、古诗文、作文与语言运用采用统一响应协议，但保留各任务类型的专属 block 类型。
7. **文本类与图片类任务分流编排**：纯文本任务优先走文本模型，图片任务先走视觉理解，再进入语文教学生成链路。
8. **接口真相源统一收口**：所有 API 接口定义、请求响应格式、SSE 事件和错误码统一收口到 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/2 Zhiqiwen 接口与流式协议.md`。
9. **统一认证升级为跨主域 SSO**：全局统一认证中心落在 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`，对外域名为 `auth.zhiqiranai.com`；`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 调整为 `auth.zhiqiran.ai` 会话网关与统一业务 API 入口，知其文仅消费 `zhiqiran.ai` 域本地会话。

### 1.3 总体原则

1. **工程独立**：`zhiqiwen` 是独立业务工程，不直接引用其他业务工程的应用代码。
2. **共享仓复用**：通用能力统一从 `zhiqiran-shared` 输出，避免业务层重复造轮子。
3. **基础设施解耦**：认证、数据库、对象存储对业务层透明，通过共享层和配置切换实现环境适配。
4. **教学优先**：所有技术设计都服务“读得懂、讲得清、写得出”的产品目标，而不是只优化生成速度。
5. **证据优先**：阅读和古诗文场景要优先保留文本定位与引用关系，便于建立可信度。
6. **风险前置**：作文辅导、图片识别、分享导出等链路需内建风控、降级和审计能力。
7. **登录收口**：业务工程不再各自实现完整登录逻辑，只消费统一认证中心签发的会话与角色信息。

---

## 2. 系统架构设计

### 2.1 总体架构

正式版采用“**单业务工程 + 统一 API 工程 + 共享能力仓库 + 可切换数据与存储底座 + 站点分发层**”架构。

- **业务工程**：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`
- **AI 域会话网关 / 统一 API 工程**：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`
- **全局统一认证中心**：`/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`
- **共享能力仓库**：`/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`
- **认证体系**：`auth.zhiqiranai.com` 统一认证中心 + `auth.zhiqiran.ai` AI 域会话网关
- **关系型数据库**：`Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`
- **对象存储**：按部署环境接入兼容的对象存储服务
- **站点与资源分发**：站点接入、HTTPS、缓存、灰度与静态资源分发层
- **长任务执行**：作文导出任务、批量摘要任务、后台内容审核任务

### 2.2 分层模式

1. **表现层**
   - TanStack Start SSR、React 19、TanStack Router、Tailwind CSS 4。
   - 负责页面渲染、路由切换、原文对照展示、结果卡片渲染与用户交互。
2. **BFF / 应用接入层**
   - TanStack Start Server Functions、服务端路由、SSE 输出、身份校验、参数校验和请求编排。
   - 负责把前端请求转为领域服务调用，并统一处理登录态、异常与降级逻辑。
3. **领域服务层**
   - 语文教学工作流、文本分段、原文定位、结构化讲解生成、作文辅导编排、导出分享编排。
   - 负责把“文本定位 - 分析过程 - 规范表达 - 方法总结”的产品标准落到执行流程。
4. **共享能力层**
   - 由 `zhiqiran-shared` 提供认证、数据库仓储、AI 工厂、上传、导出、校验与审计能力。
5. **基础设施层**
   - 统一认证中心、AI 域会话网关、PostgreSQL 实例、对象存储、Nitro SSR 服务、后台 Worker、可观测链路。

### 2.3 核心链路概览

知其文首版围绕四条主链路设计：

1. **阅读理解链路**
   - 输入题干和原文后，完成文本切段、题型识别、原文定位、讲解生成和标准答案输出。
2. **古诗文讲解链路**
   - 输入诗文和题目后，完成字词解释、句意翻译、手法/情感/主旨分析和答题模板输出。
3. **作文辅导链路**
   - 输入作文题或草稿后，完成审题、立意、提纲、段落建议、语言优化和修改建议。
4. **导出分享链路**
   - 将结构化结果转为适合学生、家长、教师查看的导出内容与分享页。

### 2.4 TanStack SSR 组织方式

知其文建议完全继承 `Zhiqishu` 的 SSR 组织方式：

1. 路由由 `@tanstack/react-router` 管理，基于文件路由和生成式 `routeTree`。
2. SSR 入口通过 `@tanstack/react-start` 与 `nitro` 构建，形成可部署服务端产物。
3. 客户端构建由 `vite` 驱动，静态资源输出到 `.output/public`，SSR 服务端产物输出到 `.output/server`。
4. 路由守卫、预加载、缓存与数据失效策略统一由 TanStack Router / Query 体系管理。

---

## 3. 技术栈选型明细

### 3.1 Zhiqiwen 工程技术栈

| 层级           | 技术选型                                                     | 说明                                             |
| -------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| Web / SSR 框架 | `@tanstack/react-start` + `nitro` + `vite`                   | 统一 SSR、构建与服务端产物输出                   |
| 路由           | `@tanstack/react-router` + `@tanstack/router-plugin`         | 统一文件路由、预加载与路由类型生成               |
| 前端框架       | `react` 19 + `react-dom` 19                                  | 与现有工程保持一致                               |
| UI             | `tailwindcss` 4 + 统一设计组件                               | 保持品牌与页面风格一致                           |
| 客户端状态     | `zustand`                                                    | 管理局部交互状态，如高亮段落、快捷追问、导出面板 |
| 服务端状态     | `@tanstack/react-query` + `@tanstack/react-router-ssr-query` | 统一 SSR 数据获取、缓存与失效                    |
| AI 抽象        | `ai` (AI SDK v6)                                             | 统一模型调用入口                                 |
| 认证 / 数据    | `@zhiqiran/auth` + `@zhiqiran/db` + `@zhiqiran/db-schema`    | 统一身份上下文、仓储访问和模式定义               |
| 参数校验       | `zod`                                                        | 统一结构化输出和服务端输入校验                   |
| 工程能力       | `eslint` + `prettier` + `vitest`                             | 统一代码质量与测试流程                           |

### 3.2 `zhiqiran-shared` 共享能力映射

知其文优先复用以下共享包：

| 共享包                                | 主要职责                                                            |
| ------------------------------------- | ------------------------------------------------------------------- |
| `@zhiqiran/auth`                      | 登录态解析、守卫、跨主域 SSO 接入辅助、本地会话消费与统一身份上下文 |
| `@zhiqiran/db`                        | 共享查询、仓储、权限过滤与公共数据访问模式                          |
| `@zhiqiran/db-schema`                 | 共享表结构与迁移定义                                                |
| `@zhiqiran/ai`                        | 模型工厂、重试、流式文本与结构化生成辅助                            |
| `@zhiqiran/export`                    | Markdown / PDF / DOCX 等导出能力                                    |
| `@zhiqiran/upload`                    | 文件上传、去重、元数据处理                                          |
| `@zhiqiran/validation`                | 环境、认证、文件、任务等校验能力                                    |
| `@zhiqiran/observability`             | 日志、审计、指标与追踪                                              |
| `@zhiqiran/types` / `@zhiqiran/utils` | 共享类型与基础工具                                                  |

### 3.3 自主认证配置口径

统一认证方案由知其然系统内建设并维护，业务工程与 API 工程只消费以下标准配置：

| 配置项                           | 说明                                                           |
| -------------------------------- | -------------------------------------------------------------- |
| `AUTH_PROVIDER`                  | 固定为 `zhiqiran_auth`                                         |
| `AUTH_BASE_URL`                  | AI 域会话网关入口，正式环境为 `https://auth.zhiqiran.ai`       |
| `AUTH_API_BASE_URL`              | 统一业务 API 入口，如 `https://auth.zhiqiran.ai/api/*`         |
| `AUTH_SSO_SERVER_BASE_URL`       | 全局统一认证中心入口，正式环境为 `https://auth.zhiqiranai.com` |
| `AUTH_LOGIN_ENTRY_URL`           | 业务应用登录入口，正式环境为 `https://auth.zhiqiran.ai/login`  |
| `AUTH_SESSION_SECRET`            | 本地主域会话签名或加密密钥                                     |
| `AUTH_COOKIE_NAME`               | SSR / API 共用会话 Cookie 名称                                 |
| `AUTH_COOKIE_DOMAIN`             | 统一会话 Cookie 域，正式环境固定为 `.zhiqiran.ai`              |
| `AUTH_JWT_ISSUER`                | 令牌签发方标识，统一为 `https://auth.zhiqiranai.com`           |
| `AUTH_JWT_AUDIENCE`              | 令牌受众标识                                                   |
| `AUTH_ALLOWED_RETURN_TO_ORIGINS` | 登录回跳白名单域名集合                                         |

约束要求：

1. 业务表统一使用 `user_profiles.id` 作为业务主键。
2. 认证映射字段统一使用 `auth_user_id`，不再使用云厂商专属标识。
3. SSR、API、后台任务统一通过共享认证层获取 `userId`、`roles`、`sessionId`。
4. `auth.zhiqiranai.com` 是唯一全局 SSO-Server；`auth.zhiqiran.ai` 只负责 `zhiqiran.ai` 域本地会话建立、会话读取和业务 API 网关能力。
5. `www.zhiqiran.ai`、`shu.zhiqiran.ai`、`wen.zhiqiran.ai` 共用由 `auth.zhiqiran.ai` 建立的 `.zhiqiran.ai` 本地主域会话，但其全局身份真相源仍为 `auth.zhiqiranai.com`。
6. 未登录访问知其文受保护路由时，统一跳转 `https://auth.zhiqiran.ai/login?returnTo=当前URL`，再由 AI 域会话网关跳转到 `auth.zhiqiranai.com` 完成 OAuth 2.0 / OIDC 授权。
7. 业务工程不直接对接阿里云短信服务或微信开放平台，只消费统一认证中心签发的会话与共享层输出的认证能力。

### 3.4 数据库双部署选项与配置口径

关系型数据库统一采用 PostgreSQL 兼容能力，支持以下两种部署选项：

| 选项                   | 说明                   | 适用场景                            |
| ---------------------- | ---------------------- | ----------------------------------- |
| `Aliyun PostgreSQL`    | 自主管理或云数据库实例 | 优先用于更独立的生产环境治理        |
| `CloudBase PostgreSQL` | 托管型 PostgreSQL 实例 | 适用于已有 CloudBase 资源体系的环境 |

统一配置项建议如下：

| 配置项        | 说明                          |
| ------------- | ----------------------------- |
| `DB_PROVIDER` | `aliyun_pg` 或 `cloudbase_pg` |
| `DB_HOST`     | 数据库地址                    |
| `DB_PORT`     | 数据库端口                    |
| `DB_NAME`     | 逻辑库名                      |
| `DB_USER`     | 连接账号                      |
| `DB_PASSWORD` | 连接密码                      |
| `DB_SSL_MODE` | SSL 模式，如 `require`        |
| `DB_SCHEMA`   | 默认 schema，通常为 `public`  |

兼容要求：

1. 业务层只依赖 PostgreSQL 通用能力，如 `UUID`、`JSONB`、`TIMESTAMPTZ`、B-Tree 索引和标准事务。
2. 仓储接口、SQL 语义、迁移脚本、分页和审计规则不得绑定单一厂商能力。
3. 连接切换只允许发生在配置层与基础连接层，业务代码与文档口径保持不变。

---

## 4. 领域模型与内容协议设计

### 4.1 教学内容单元抽象

知其文不直接返回一段无结构长文本，而是返回“语文教学内容单元”。每次回答由一组有顺序的 block 构成，便于渲染、追问、导出和质量审核。

### 4.2 统一响应结构

建议服务端统一输出以下领域结构：

```ts
type ZhiqiwenResponse = {
  responseId: string;
  sessionId: string;
  taskType:
    | "modern_reading"
    | "classical_chinese"
    | "essay_coaching"
    | "language_training";
  title: string;
  summary?: string;
  blocks: ZhiqiwenResponseBlock[];
  citations?: CitationRef[];
  riskFlags?: string[];
  createdAt: string;
};
```

### 4.3 Block 类型设计

首发版本建议支持以下 block 类型：

- `task_understanding`
- `source_text_segment`
- `evidence_reference`
- `analysis_explanation`
- `standard_answer`
- `answer_points`
- `translation`
- `classical_notes`
- `technique_analysis`
- `emotion_theme`
- `essay_prompt_analysis`
- `essay_outline`
- `essay_paragraph_suggestion`
- `expression_polish`
- `mistake_alert`
- `method_summary`
- `followup_suggestion`
- `risk_notice`

### 4.4 引用与锚点模型

为保证“有文本依据”，需建立统一引用模型：

```ts
type CitationRef = {
  citationId: string;
  sourceType: "input_text" | "ocr_text";
  paragraphIndex: number;
  sentenceIndex?: number;
  excerpt: string;
  label?: string;
};
```

引用模型要求：

1. 每个 `evidence_reference` block 至少关联一个 `CitationRef`。
2. 前端渲染时，点击引用可高亮原文句段。
3. 继续追问时，引用关系应尽量继承，避免答案与依据脱钩。

### 4.5 各任务类型的最小 block 组合

| 任务类型   | 最小输出组合                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| 现代文阅读 | `task_understanding` + `evidence_reference` + `analysis_explanation` + `standard_answer` + `method_summary`        |
| 古诗文     | `task_understanding` + `classical_notes/translation` + `technique_analysis` + `standard_answer` + `method_summary` |
| 作文辅导   | `essay_prompt_analysis` + `essay_outline` + `essay_paragraph_suggestion` + `expression_polish`                     |
| 语言运用   | `task_understanding` + `analysis_explanation` + `standard_answer` + `mistake_alert`                                |

---

## 5. 数据与对象存储设计

### 5.1 数据建模原则

1. 正式版业务表统一使用 `zhiqiwen_*` 前缀。
2. 通用能力优先复用共享表，不在业务层重复建模。
3. 所有归属型业务记录必须能追溯到 `user_profiles.id`。
4. 主问答链路统一按照 `session -> messages -> responses -> response_blocks -> citations` 建模。
5. 文件类资源必须遵循“先存对象存储，再写 `file_assets`，最后建立业务关联”的顺序。

### 5.2 共享表与业务表边界

统一复用以下共享表：

- `user_profiles`
- `file_assets`
- `resource_attachments`
- `export_products`
- `credit_accounts`
- `credit_transactions`
- `audit_logs`
- `background_jobs`

首发建议建立以下业务表：

- `zhiqiwen_sessions`
- `zhiqiwen_messages`
- `zhiqiwen_inputs`
- `zhiqiwen_responses`
- `zhiqiwen_response_blocks`
- `zhiqiwen_citations`
- `zhiqiwen_followups`
- `zhiqiwen_template_profiles`
- `zhiqiwen_review_cases`
- `zhiqiwen_quality_reports`

### 5.3 对象存储目录规划

```text
/{env}/
  /shared/
    /avatars/
    /exports/
    /attachments/
  /zhiqiwen/
    /reading-images/
    /essay-drafts/
    /share-covers/
    /html-exports/
    /temp/
```

规则要求：

1. 上传成功后先写对象存储，再写 `file_assets`。
2. 所有导出文件、截图与草稿图片必须记录 `ownerType`、`ownerId`、`bizModule`。
3. `temp/` 目录启用生命周期回收。
4. 公开分享资源使用受控 URL 或独立分发域名，不直接暴露管理接口。

### 5.4 详细数据口径引用

完整字段、索引、对象存储生命周期与挂载规则以 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen/docs/4 Zhiqiwen 数据与对象存储口径.md` 为准。

---

## 6. 身份认证与权限配置逻辑

### 6.1 总体要求

知其文采用统一的 **自主认证登录态 + 跨主域 OAuth 2.0 SSO + TanStack SSR 请求上下文 + 路由守卫 + 服务端身份断言** 方案。

### 6.2 统一账号体系

- 统一身份：知其然自主统一认证用户体系
- 统一业务主键：`user_profiles.id`
- 统一认证映射字段：`auth_user_id`
- 统一资料表：`user_profiles`
- 注册流程：统一认证中心支持“手动注册”和“微信扫码注册”两条路径；手动注册必须填写 `username`、手机号、密码并完成短信验证码校验，微信扫码注册在拿到微信身份后仍需补全统一账号字段并完成手机号校验
- 登录方式：统一支持 `username + 密码`、`手机号 + 密码`、`微信扫码登录`
- 登录判定：`username` 是统一账号的核心身份标识；手机号密码登录在密码校验通过后必须归一到唯一 `username`，微信登录则优先按 `wechatUnionId` 命中统一账号后再下发登录态
- 业务侧约束：知其文只消费归一后的统一身份上下文，不直接处理短信验证码发送、微信扫码授权和密码凭据存储逻辑

### 6.3 跨主域 SSO 接入口径

知其文位于 `wen.zhiqiran.ai`，接入统一登录时采用“**`auth.zhiqiranai.com` 全局统一认证中心 + `auth.zhiqiran.ai` AI 域会话网关 + OAuth 2.0 Authorization Code with PKCE + `.zhiqiran.ai` 本地主域会话**”方案：

1. 业务应用登录入口统一收口到 `https://auth.zhiqiran.ai/login?returnTo=https://wen.zhiqiran.ai/...`。
2. `auth.zhiqiran.ai` 作为 `zr-ai-gateway` 客户端，负责把浏览器重定向到 `https://auth.zhiqiranai.com/oauth2/authorize`。
3. 用户在 `auth.zhiqiranai.com` 完成手动注册、微信注册、账号密码登录、手机号密码登录或微信扫码登录后，由统一认证中心签发授权码。
4. `auth.zhiqiran.ai/callback` 在服务端换取令牌，并建立 `.zhiqiran.ai` 本地主域会话 Cookie。
5. `zhiqiwen` 的 SSR、Server Functions、Server Routes 与 BFF 层统一通过 `@zhiqiran/auth` 读取 AI 域本地会话，不直接解析 OAuth 令牌。
6. 语文业务接口只消费 `userId`、`role`、`sessionId` 等归一后的身份上下文，不在业务工程内重复建设登录页、会话存储、短信验证、微信回调与登出逻辑。

### 6.4 推荐角色模型

- `student`
- `parent`
- `teacher`
- `admin`

默认权限规则：

- `student` 仅可访问自己的任务、草稿、导出与分享。
- `parent` 可访问被授权的分享结果或家庭协同视图。
- `teacher` 可访问自己创建的案例、模板与班级资源空间。
- `admin` 可访问模板管理、审计日志、任务控制和运维页面。

### 6.5 数据权限边界设计

采用“**统一身份 + 服务端仓储收口 + ACL/所有权断言**”三层控制。

| 原语义                 | 统一替代策略                                                             |
| ---------------------- | ------------------------------------------------------------------------ |
| `auth.uid() = user_id` | 服务端从统一认证会话解析身份，并在 SQL 查询中强制追加 `user_id` 条件     |
| 表级策略控制           | 业务侧不直连敏感表，核心读写统一走共享仓储与事务封装                     |
| 管理态旁路访问         | 仅 BFF、Worker、迁移脚本使用管理员连接串或受控高权限账号                 |
| 审计追踪               | 统一写入 `audit_logs`，记录 `requestId`、`userId`、`bizModule`、`action` |

### 6.6 分享权限策略

1. 分享页默认走只读渲染。
2. 分享链接需支持过期时间、访问令牌或可撤销控制。
3. 未经授权的分享页不得暴露完整草稿、历史追问和隐私输入信息。

---

## 7. AI 编排与任务工作流

### 7.1 统一处理阶段

无论哪类任务，统一经过以下阶段：

1. **输入标准化**
   - 接收文本或图片，识别原文、题干、作文要求、附加指令。
2. **任务识别**
   - 判断属于现代文阅读、古诗文、作文辅导还是语言运用。
3. **结构化解析**
   - 生成原文段落、题型、关键要求、限制条件与风险标签。
4. **教学生成**
   - 生成结构化 block，而不是单段长文。
5. **引用校验**
   - 对阅读/古诗文任务，检查答案是否附有原文依据。
6. **渲染输出**
   - 流式返回 block，并持久化响应内容。

### 7.2 现代文阅读链路

1. 用户输入题干与阅读材料。
2. 服务端完成段落切分、题型识别和关键词抽取。
3. 模型输出题意理解、文本依据、分析过程、规范答案和方法总结。
4. 系统对引用片段和输出结构做校验。
5. 输出统一事件流，并写入 `zhiqiwen_responses` 与 `zhiqiwen_response_blocks`。

### 7.3 古诗文链路

1. 用户输入古诗词或文言文及题目。
2. 服务端识别文本类型、句段边界和重点词句。
3. 模型输出字词解释、白话翻译、手法/意象/情感/主旨分析和答题模板。
4. 若存在高风险误判项，附加 `risk_notice` block。

### 7.4 作文辅导链路

1. 用户输入作文题、材料或草稿。
2. 服务端识别题目限制、材料关键词、文体和风险等级。
3. 模型先输出“审题与立意”，再输出“提纲与段落建议”，最后输出“语言优化建议”。
4. 对疑似代写请求，系统强制切换到“辅导式输出”，不直接生成完整成文。
5. 草稿类任务支持差异化输出“问题诊断 + 修改建议”。

### 7.5 语言运用链路

1. 用户输入病句、仿写、压缩概括、主观题表达等任务。
2. 服务端识别题型和目标能力。
3. 模型输出规则说明、参考答案、变体表达和易错点提醒。

### 7.6 继续追问链路

1. 继续追问默认绑定最近一次 `responseId`。
2. 服务端读取当前 block、引用关系和任务类型上下文。
3. 优先做局部展开，而非完整重生成。
4. 新追问结果单独保存，但保留与原 `responseId` 的关联关系。

---

## 8. 文档职责边界

### 8.1 本文件负责

1. 冻结知其文的技术架构、模块分层和基础设施抽象方式。
2. 明确自主认证、数据库双部署选项和对象存储规范。
3. 冻结领域模型、block 协议和权限边界。

### 8.2 本文件不再承载

1. API 接口定义、参数说明、请求响应格式。
2. SSE 事件载荷、错误码枚举与联调流程。
3. 管理接口、上传接口和分享接口的逐项协议细节。

### 8.3 对应真相源

- 数据与对象存储：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen/docs/4 Zhiqiwen 数据与对象存储口径.md`
- 接口与流式协议：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/2 Zhiqiwen 接口与流式协议.md`
- 统一认证与多域名 SSO：`/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/docs/1 统一认证与多域名 SSO 设计方案.md`
- 后端工程实施口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/1 API 统一后端工程开发方案.md`

---

## 9. 实施结论

1. 知其文正式版继续沿用现有 TanStack SSR 技术体系。
2. 用户体系统一切换为知其然系统内自建的统一认证方案，不再依赖云厂商专属用户体系。
3. 数据库明确支持 `Aliyun PostgreSQL` 与 `CloudBase PostgreSQL` 双部署选项，并通过统一配置与仓储实现切换。
4. 业务工程只保留业务与架构文档，API 协议统一沉淀到 `apps/api/docs`，避免接口口径重复维护。
5. `wen.zhiqiran.ai` 通过 `auth.zhiqiran.ai` 会话网关接入 `auth.zhiqiranai.com` 全局统一认证中心，按 OAuth 2.0 / OIDC 跨主域 SSO 方案消费统一登录态，不在业务工程内重复实现短信、微信或密码认证能力。
