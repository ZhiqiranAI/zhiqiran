# 技术方案：知其数（Zhiqishu）多模态 AI 数学教育助手

## 文档信息

| 项目     | 内容                                       |
| -------- | ------------------------------------------ |
| 文档名称 | Zhiqishu 技术方案                          |
| 版本号   | V1.5                                       |
| 日期     | 2026-06-30                                 |
| 状态     | 标准化修订版                               |
| 适用阶段 | 正式版本立项、研发实施、测试验收、部署上线 |

---

## 1. 建设目标与技术结论

### 1.1 建设目标

知其数是知其然品牌矩阵中的数学学科子产品，面向初高中数学学习场景，建设一套支持结构化讲解、交互式图形、图片题理解、教学资源沉淀与教学动画生成的多模态 AI 数学教育助手。

技术方案需要支撑以下产品目标：

1. 把数学答案升级为可理解、可验证、可复盘的教学内容单元。
2. 支持函数图像、几何辅助、图表和动画等数学可视化表达。
3. 建立学生、家长、教师可复用的导出、分享与资源沉淀闭环。
4. 让认证、数据库和对象存储具备可替换能力，避免对单一云厂商形成强绑定。

### 1.2 本次修订结论

本次修订正式确定以下技术基线：

1. **工程目录固定**：Zhiqishu 工程目录为 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`。
2. **Web 技术底座统一**：采用 `TanStack Start + TanStack Router + Nitro + Vite` 作为 Web / SSR 技术底座，不再使用 `Next.js 16`。
3. **共享能力统一复用**：认证、数据库仓储、AI 工厂、导出、上传、校验和可观测能力优先复用 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 中的 `@zhiqiran/*` 共享包。
4. **认证体系自主可控**：统一用户体系由知其然系统内自建的统一认证方案承载，知其数只消费统一身份上下文、会话和角色信息。
5. **数据库部署双选项**：关系型数据库统一采用 PostgreSQL 兼容能力，可按环境自由选择 `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`，业务表结构、仓储接口和迁移规则保持一致。
6. **数学多模态协议独立设计**：围绕“问题理解、思路分析、步骤展开、结果验证、方法总结”冻结数学教学 block 协议，并支持图像、图表、几何和动画入口类 block。
7. **文本与视觉链路统一编排**：文本题优先走文本推理链路，图片题先完成视觉理解与结构化提取，再进入正式数学教学编排。
8. **接口真相源统一收口**：所有 API 接口定义、请求响应格式、SSE 事件和错误码统一收口到 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/4 Zhiqishu 接口与流式协议.md`。
9. **统一认证升级为跨主域 SSO**：全局统一认证中心落在 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`，对外域名为 `auth.zhiqiranai.com`；`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api` 调整为 `auth.zhiqiran.ai` 会话网关与统一业务 API 入口，知其数仅消费 `zhiqiran.ai` 域本地会话。

### 1.3 总体原则

1. **工程独立**：`zhiqishu` 是独立业务工程，不直接引用其他业务工程的应用代码。
2. **共享仓复用**：通用能力统一从 `zhiqiran-shared` 输出，避免业务层重复造轮子。
3. **基础设施解耦**：认证、数据库、对象存储对业务层透明，通过共享层和配置切换实现环境适配。
4. **教学优先**：所有技术设计都服务“看得见推导，学得会方法”的产品目标，而不是只优化单题答案生成。
5. **验证优先**：数学场景优先保留验证过程与风险提示，降低“看起来对、实际上错”的误导风险。
6. **风险前置**：图片题、动画任务、导出分享和资源复用链路需内建降级、审计和权限控制能力。

---

## 2. 系统架构设计

### 2.1 总体架构

正式版采用“**单业务工程 + 统一 API / 认证工程 + 共享能力仓库 + 可切换数据与存储底座 + 站点分发层**”架构。

- **业务工程**：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`
- **AI 域会话网关 / 统一 API 工程**：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`
- **全局统一认证中心**：`/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api`
- **共享能力仓库**：`/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`
- **认证体系**：`auth.zhiqiranai.com` 统一认证中心 + `auth.zhiqiran.ai` AI 域会话网关
- **关系型数据库**：`Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`
- **对象存储**：按部署环境接入兼容的对象存储服务
- **站点与资源分发**：站点接入、HTTPS、缓存、灰度与静态资源分发层
- **长任务执行**：动画渲染 Worker / 后台任务执行器

### 2.2 分层模式

1. **表现层**
   - TanStack Start SSR、React 19、TanStack Router、Tailwind CSS 4。
   - 负责页面渲染、路由切换、流式内容展示、图形/动画组件承载与用户交互。
2. **BFF / 应用接入层**
   - TanStack Start Server Functions、服务端路由、SSE 输出、身份校验、参数校验和请求编排。
   - 负责把前端请求转为领域服务调用，并统一处理登录态、错误与降级逻辑。
3. **领域服务层**
   - 教学型答案工作流、多模态协议转换、验证流程、导出编排、动画任务调度。
   - 负责把“问题理解 - 过程展开 - 结果验证 - 复盘提炼”的产品标准落到执行流程。
4. **共享能力层**
   - 由 `zhiqiran-shared` 提供认证、数据库仓储、AI 工厂、上传、导出、校验与审计能力。
5. **基础设施层**
   - 统一认证中心、AI 域会话网关、PostgreSQL 实例、对象存储、Nitro SSR 服务、站点分发层和动画渲染 Worker。

### 2.3 核心链路概览

知其数首版围绕五条主链路设计：

1. **文字题链路**
   - 输入题目后，完成问题理解、思路分析、步骤展开、结果验证和方法总结。
2. **图片题链路**
   - 图片先进入视觉理解与题干提取，再进入数学教学生成与验证链路。
3. **可视化链路**
   - 针对函数、几何和图表场景，生成图形、图表或示意类 block，并与讲解内容联动。
4. **动画任务链路**
   - 基于题型和知识点匹配动画模板，异步执行渲染并回放结果。
5. **导出分享与资源沉淀链路**
   - 将结构化结果导出、分享并沉淀为资源，供教师与运营复用。

### 2.4 TanStack SSR 组织方式

知其数建议完全继承当前统一工程的 SSR 组织方式：

1. 路由由 `@tanstack/react-router` 管理，基于文件路由和生成式 `routeTree`。
2. SSR 入口通过 `@tanstack/react-start` 与 `nitro` 构建，形成可部署服务端产物。
3. 客户端构建由 `vite` 驱动，静态资源输出到 `.output/public`，SSR 服务端产物输出到 `.output/server`。
4. 路由守卫、预加载、缓存与数据失效策略统一由 TanStack Router / Query 体系管理。

---

## 3. 技术栈选型明细

### 3.1 Zhiqishu 工程技术栈

| 层级           | 技术选型                                                     | 说明                               |
| -------------- | ------------------------------------------------------------ | ---------------------------------- |
| Web / SSR 框架 | `@tanstack/react-start` + `nitro` + `vite`                   | 统一 SSR、构建与服务端产物输出     |
| 路由           | `@tanstack/react-router` + `@tanstack/router-plugin`         | 统一文件路由、预加载与路由类型生成 |
| 前端框架       | `react` 19 + `react-dom` 19                                  | 与现有工程保持一致                 |
| UI             | `tailwindcss` 4 + `shadcn/ui` + `lucide-react`               | 保持统一设计语言                   |
| 客户端状态     | `zustand`                                                    | 管理局部交互状态                   |
| 服务端状态     | `@tanstack/react-query` + `@tanstack/react-router-ssr-query` | 统一 SSR 数据获取、缓存与失效      |
| AI 抽象        | `ai` (AI SDK v6)                                             | 统一模型调用入口                   |
| 认证 / 数据    | `@zhiqiran/auth` + `@zhiqiran/db` + `@zhiqiran/db-schema`    | 统一身份上下文、数据访问与模式定义 |
| 参数校验       | `zod`                                                        | 统一协议与接口校验                 |
| 工程能力       | `eslint` + `prettier` + `vitest`                             | 统一代码质量与测试流程             |

### 3.2 `zhiqiran-shared` 共享能力映射

知其数优先复用以下共享包：

| 共享包                                | 主要职责                                                          |
| ------------------------------------- | ----------------------------------------------------------------- |
| `@zhiqiran/auth`                      | 登录态解析、守卫、跨主域 SSO 接入辅助、本地会话消费与登录回跳辅助 |
| `@zhiqiran/db`                        | 共享查询、仓储、权限过滤与公共数据访问模式                        |
| `@zhiqiran/db-schema`                 | 共享表结构与迁移定义                                              |
| `@zhiqiran/ai`                        | 模型工厂、重试、流式文本与结构化生成辅助                          |
| `@zhiqiran/export`                    | Markdown / PDF / DOCX 等导出能力                                  |
| `@zhiqiran/upload`                    | 文件上传、去重、元数据处理                                        |
| `@zhiqiran/validation`                | 环境、认证、文件、任务等校验能力                                  |
| `@zhiqiran/observability`             | 日志、审计、指标与追踪                                            |
| `@zhiqiran/types` / `@zhiqiran/utils` | 共享类型与基础工具                                                |

### 3.3 Zhiqishu 业务补充能力

| 类别               | 技术选型             | 说明                                    |
| ------------------ | -------------------- | --------------------------------------- |
| 数学渲染           | `katex`              | 负责公式与数学表达渲染                  |
| 图形渲染           | GeoGebra Embed API   | 支持交互式几何、函数图像和坐标关系表达  |
| 图片理解与视觉校验 | `Qwen3.7-Max Vision` | 处理图片题理解、截图校验与视觉验收      |
| 动画渲染           | Manim Worker         | 长任务异步渲染，不运行在 Web 入口实例内 |

### 3.4 模型分工与调用约束

1. **`DeepSeek v4 Pro` 负责文本类任务**
   - 问题理解、教学讲解生成、解题步骤组织、结果验证说明、动画模板匹配与文本修复提示。
2. **`Qwen3.7-Max Vision` 负责图片类任务**
   - 题图理解、OCR、图形/图表/关键帧视觉验收与截图校验。
3. **统一模型出口**
   - 业务层不得绕过 `@zhiqiran/ai` 或 `@zhiqiran/llm-adapters` 直接选择模型。
4. **统一审计字段**
   - 所有模型请求必须带 `bizModule`、`taskType`、`requestId`，并写入可观测链路。

### 3.5 自主认证配置口径

统一认证方案由知其然系统内建设并维护，业务工程与 API 工程只消费以下标准配置：

| 配置项                           | 说明                                                           |
| -------------------------------- | -------------------------------------------------------------- |
| `AUTH_PROVIDER`                  | 固定为 `zhiqiran_auth`                                         |
| `AUTH_BASE_URL`                  | AI 域会话网关入口，正式环境为 `https://auth.zhiqiran.ai`       |
| `AUTH_API_BASE_URL`              | 统一业务 API 入口，正式环境为 `https://auth.zhiqiran.ai/api/*` |
| `AUTH_SSO_SERVER_BASE_URL`       | 全局统一认证中心入口，正式环境为 `https://auth.zhiqiranai.com` |
| `AUTH_LOGIN_ENTRY_URL`           | 业务应用登录入口，正式环境为 `https://auth.zhiqiran.ai/login`  |
| `AUTH_SESSION_SECRET`            | 本地主域会话签名或加密密钥                                     |
| `AUTH_COOKIE_NAME`               | SSR / API 共用会话 Cookie 名称                                 |
| `AUTH_COOKIE_DOMAIN`             | 正式环境固定为 `.zhiqiran.ai`                                  |
| `AUTH_JWT_ISSUER`                | 令牌签发方标识，统一为 `https://auth.zhiqiranai.com`           |
| `AUTH_JWT_AUDIENCE`              | 令牌受众标识                                                   |
| `AUTH_ALLOWED_RETURN_TO_ORIGINS` | 登录回跳白名单域名集合                                         |

约束要求：

1. 业务表统一使用 `user_profiles.id` 作为业务主键。
2. 认证映射字段统一使用 `auth_user_id`，不再使用云厂商专属标识。
3. SSR、API、后台任务统一通过共享认证层获取 `userId`、`roles`、`sessionId`。
4. `auth.zhiqiranai.com` 是唯一全局 SSO-Server；`auth.zhiqiran.ai` 只负责 `zhiqiran.ai` 域本地会话建立、会话读取和业务 API 网关能力。
5. 业务工程不直接对接阿里云短信服务或微信开放平台，只消费统一认证中心签发的会话与共享层输出的认证能力。
6. 未登录访问受保护页面时，统一跳转 `https://auth.zhiqiran.ai/login?returnTo=当前URL`，再由 AI 域会话网关跳转到 `auth.zhiqiranai.com` 完成 OAuth 2.0 / OIDC 授权。

### 3.6 数据库双部署选项与配置口径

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

## 4. 数学多模态协议与领域模型设计

### 4.1 教学内容单元抽象

知其数不直接返回一段无结构长文本，而是返回“数学教学内容单元”。每次回答由一组有顺序的 block 构成，便于渲染、追问、导出、动画引导和质量审核。

### 4.2 统一响应结构

建议服务端统一输出以下领域结构：

```ts
type ZhiqishuResponse = {
  responseId: string
  sessionId: string
  mode: 'text_plus' | 'animation'
  subject: 'math'
  title: string
  blocks: ZhiqishuResponseBlock[]
  validationReport?: ValidationReport
  createdAt: string
}
```

### 4.3 Block 类型设计

首发版本建议支持以下 block 类型：

- `problem_understanding`
- `strategy_analysis`
- `step_explanation`
- `verification`
- `summary`
- `geogebra`
- `chart`
- `illustration`
- `animation_entry`

### 4.4 各 block 的职责边界

1. `problem_understanding`
   - 明确题目条件、求解目标、已知与未知量。
2. `strategy_analysis`
   - 解释解题思路、方法选择与关键转折。
3. `step_explanation`
   - 展开具体步骤、公式推导和计算过程。
4. `verification`
   - 对结果做代入、边界、图像或逻辑验证。
5. `summary`
   - 提炼方法规律、易错点和迁移路径。
6. `geogebra` / `chart` / `illustration`
   - 承载图像、图表、几何辅助和结构示意内容。
7. `animation_entry`
   - 提供动画任务入口，不直接等价于视频结果。

### 4.5 典型最小输出组合

| 场景        | 最小输出组合                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| 代数 / 方程 | `problem_understanding` + `strategy_analysis` + `step_explanation` + `verification` + `summary`                           |
| 函数图像    | `problem_understanding` + `strategy_analysis` + `step_explanation` + `geogebra/chart` + `verification` + `summary`        |
| 几何题      | `problem_understanding` + `strategy_analysis` + `illustration/geogebra` + `step_explanation` + `verification` + `summary` |
| 动画说明    | `problem_understanding` + `strategy_analysis` + `animation_entry` + `summary`                                             |

---

## 5. 数据与对象存储设计

### 5.1 数据建模原则

1. 正式版业务表统一使用 `zhiqishu_*` 前缀。
2. 通用能力优先复用共享表，不在业务层重复建模。
3. 所有归属型业务记录必须能追溯到 `user_profiles.id`。
4. 主问答链路统一按照 `session -> messages -> responses -> response_blocks` 建模。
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

- `zhiqishu_sessions`
- `zhiqishu_messages`
- `zhiqishu_responses`
- `zhiqishu_response_blocks`
- `zhiqishu_animation_templates`
- `zhiqishu_animation_jobs`
- `zhiqishu_generation_attempts`
- `zhiqishu_validation_reports`

### 5.3 对象存储目录规划

```text
/{env}/
  /shared/
    /avatars/
    /exports/
    /attachments/
  /zhiqishu/
    /question-images/
    /render-snapshots/
    /videos/
    /html-exports/
    /temp/
```

规则要求：

1. 上传成功后先写对象存储，再写 `file_assets`。
2. 动画视频、截图、导出文件必须记录 `ownerType`、`ownerId`、`bizModule`。
3. `temp/` 目录启用生命周期回收。
4. 公开分享资源使用受控 URL 或独立分发域名，不直接暴露管理接口。

### 5.4 详细数据口径引用

完整字段、索引、对象存储生命周期与挂载规则以 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/4 Zhiqishu 数据与对象存储口径.md` 为准。

---

## 6. 身份认证与权限配置逻辑

### 6.1 总体要求

知其数采用统一的 **自主认证登录态 + 跨主域 OAuth 2.0 SSO + TanStack SSR 请求上下文 + 路由守卫 + 服务端身份断言** 方案。

### 6.2 统一账号体系

- 统一身份：知其然自主统一认证用户体系
- 统一业务主键：`user_profiles.id`
- 统一认证映射字段：`auth_user_id`
- 统一资料表：`user_profiles`
- 注册流程：统一认证中心支持“手动注册”和“微信扫码注册”两条路径；手动注册必须填写 `username`、手机号、密码并完成短信验证码校验，微信扫码注册在拿到微信身份后仍需补全统一账号字段并完成手机号校验
- 登录方式：统一支持 `username + 密码`、`手机号 + 密码`、`微信扫码登录`
- 登录判定：`username` 是统一账号的核心身份标识；手机号密码登录在密码校验通过后必须归一到唯一 `username`，微信登录则优先按 `wechatUnionId` 命中统一账号后再下发登录态
- 业务侧约束：知其数只消费归一后的统一身份上下文，不直接处理短信验证码发送、微信扫码授权和密码凭据存储逻辑

### 6.3 推荐角色模型

- `student`
- `parent`
- `teacher`
- `admin`

默认权限规则：

- `student` 仅可访问自己的题目、会话、导出与动画结果。
- `parent` 可访问被授权的分享结果或家庭协同视图。
- `teacher` 可访问自己创建的案例、模板与资源空间。
- `admin` 可访问模板管理、审计日志、任务控制和运维页面。

### 6.4 跨主域 SSO 接入口径

知其数位于 `shu.zhiqiran.ai`，接入统一登录时采用“**`auth.zhiqiranai.com` 全局统一认证中心 + `auth.zhiqiran.ai` AI 域会话网关 + OAuth 2.0 Authorization Code with PKCE + `.zhiqiran.ai` 本地主域会话**”方案。

接入口径冻结如下：

1. 业务应用登录入口统一收口到 `https://auth.zhiqiran.ai/login?returnTo=https://shu.zhiqiran.ai/...`。
2. `auth.zhiqiran.ai` 作为 `zr-ai-gateway` 客户端，负责把浏览器重定向到 `https://auth.zhiqiranai.com/oauth2/authorize`。
3. 用户在 `auth.zhiqiranai.com` 完成手动注册、微信注册、账号密码登录、手机号密码登录或微信扫码登录后，由统一认证中心签发授权码。
4. `auth.zhiqiran.ai/callback` 在服务端换取令牌，并建立 `.zhiqiran.ai` 本地主域会话 Cookie。
5. `shu.zhiqiran.ai` 的 SSR、Server Functions、Server Routes 与 BFF 层统一通过 `@zhiqiran/auth` 读取 AI 域本地会话，不直接解析 OAuth 令牌。
6. 业务工程不直接处理登出、刷新、短信验证码或微信开放平台回调细节，只消费统一认证中心与共享层收口后的能力。

Cookie、回跳、登出、会话校验、手机号密码登录、微信扫码注册登录与共享认证能力拆分的完整真相源以 `/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/docs/1 统一认证与多域名 SSO 设计方案.md` 为准。

### 6.5 数据权限边界设计

采用“**统一身份 + 服务端仓储收口 + ACL/所有权断言**”三层控制。

| 原语义                 | 统一替代策略                                                             |
| ---------------------- | ------------------------------------------------------------------------ |
| `auth.uid() = user_id` | 服务端从统一认证会话解析身份，并在 SQL 查询中强制追加 `user_id` 条件     |
| 表级策略控制           | 业务侧不直连敏感表，核心读写统一走共享仓储与事务封装                     |
| 管理态旁路访问         | 仅 BFF、Worker、迁移脚本使用管理员连接串或受控高权限账号                 |
| 审计追踪               | 统一写入 `audit_logs`，记录 `requestId`、`userId`、`bizModule`、`action` |

---

## 7. AI 编排与工作流设计

### 7.1 统一处理阶段

无论哪类任务，统一经过以下阶段：

1. **输入标准化**
   - 接收文本或图片，识别题干、条件、求解目标与附加要求。
2. **任务识别**
   - 判断属于代数、函数、几何、统计或动画说明类任务。
3. **结构化解析**
   - 生成已知条件、关键变量、表达式、图形提示与风险标签。
4. **教学生成**
   - 生成结构化 block，而不是单段长文。
5. **验证校验**
   - 对可验证的答案执行代入、逻辑回推或图像检查。
6. **渲染输出**
   - 流式返回 block，并持久化响应内容。

### 7.2 文本题链路

1. 用户输入题目文本。
2. 服务端识别题型、知识点和求解目标。
3. 模型输出问题理解、解题思路、步骤展开、验证结果和方法总结。
4. 系统对验证结果和输出结构做校验。

### 7.3 图片题链路

1. 用户上传题图。
2. 服务端完成 OCR、图形识别和题干提取。
3. 识别结果进入正式数学教学生成链路。
4. 当 OCR 结果不确定时，必须附带纠错或降级提示。

### 7.4 可视化链路

1. 根据题型选择 `geogebra`、`chart` 或 `illustration`。
2. 服务端输出可渲染的数据载荷或安全降级说明。
3. 前端负责按 block 类型进行客户端渲染。

### 7.5 动画任务链路

1. 用户基于题目或回答触发动画入口。
2. 服务端匹配模板、组装参数并创建后台任务。
3. Worker 执行渲染并回写进度、结果地址和审计记录。

### 7.6 继续追问链路

1. 继续追问默认绑定最近一次 `responseId`。
2. 服务端读取当前 block、验证报告和任务类型上下文。
3. 优先做局部展开，而非完整重生成。
4. 新追问结果单独保存，但保留与原 `responseId` 的关联关系。

---

## 8. 文档职责边界

### 8.1 本文件负责

1. 冻结知其数的技术架构、模块分层和基础设施抽象方式。
2. 明确自主认证、数据库双部署选项和对象存储规范。
3. 冻结数学多模态协议、权限边界和工作流设计。

### 8.2 本文件不再承载

1. API 接口定义、参数说明、请求响应格式。
2. SSE 事件载荷、错误码枚举与联调流程。
3. 动画接口、资源接口和管理接口的逐项协议细节。

### 8.3 对应真相源

- 数据与对象存储：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/4 Zhiqishu 数据与对象存储口径.md`
- 接口与流式协议：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/4 Zhiqishu 接口与流式协议.md`
- 统一认证与多域名 SSO：`/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/docs/1 统一认证与多域名 SSO 设计方案.md`

---

## 9. 实施结论

1. 知其数正式版继续沿用现有 TanStack SSR 技术体系。
2. 用户体系统一切换为知其然系统内自建的统一认证方案，不再依赖云厂商专属用户体系。
3. 数据库明确支持 `Aliyun PostgreSQL` 与 `CloudBase PostgreSQL` 双部署选项，并通过统一配置与仓储实现切换。
4. 业务工程只保留业务与架构文档，API 协议统一沉淀到 `apps/api/docs`，避免接口口径重复维护。
5. `shu.zhiqiran.ai` 通过 `auth.zhiqiran.ai` 会话网关接入 `auth.zhiqiranai.com` 全局统一认证中心，按 OAuth 2.0 / OIDC 跨主域 SSO 方案消费统一登录态，不在业务工程内重复实现短信、微信或密码认证能力。
