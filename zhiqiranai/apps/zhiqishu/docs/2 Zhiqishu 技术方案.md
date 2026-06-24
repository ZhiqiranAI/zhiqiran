# 技术方案：知其数（Zhiqishu）多模态 AI 数学教育助手

## 文档信息

| 项目     | 内容                                             |
| -------- | ------------------------------------------------ |
| 文档名称 | 知其数（Zhiqishu）多模态 AI 数学教育助手技术方案 |
| 版本号   | V1.3                                             |
| 日期     | 2026-06-10                                       |
| 状态     | TanStack SSR 与共享底座修订版                    |
| 适用阶段 | 正式版本立项、研发实施、测试验收、部署上线       |

---

## 1. 建设目标与修订结论

### 1.1 建设目标

知其数是知其然品牌矩阵中的数学学科子产品，面向初高中数学学习场景，建设一套支持结构化讲解、交互式图形、图片题理解、教学资源沉淀与教学动画生成的多模态 AI 数学教育助手。正式版不仅要补齐 MVP 阶段缺失的用户体系、数据持久化、任务治理和运维能力，还要把“教学内容单元”的产品定义落到工程架构、数据模型与发布链路中。

技术方案需要支撑以下产品目标：

1. 把数学答案升级为可理解、可验证、可复盘的教学内容单元。
2. 支持函数图像、几何辅助、图表与动画等数学可视化表达。
3. 建立学生、家长、教师可复用的导出、分享与资源沉淀闭环。
4. 保持 CloudBase 与 EdgeOne 的统一云平台治理能力。

### 1.2 本次修订结论

本次修订重点完成产品定义同步与底层技术路线调整，正式确定：

1. **工程目录固定**：Zhiqishu 工程目录为 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`。
2. **Web 框架调整**：正式采用 `TanStack Start + TanStack Router + Nitro + Vite` 作为 TanStack SSR 技术底座，不再使用 `Next.js 16`。
3. **底座复用方式调整**：共享能力不再通过 `platform-core` 单模块承载，而是改为复用 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 中的共享包体系。
4. **共享能力拆分明确**：认证、CloudBase 接入、数据库仓储、AI 工厂、导出、上传、校验和可观测能力，分别由 `@zhiqiran/*` 共享包提供。
5. **平台职责重划分**：CloudBase 负责认证、数据库、对象存储和后台能力；EdgeOne 负责站点接入、域名、HTTPS、静态资源分发、边缘缓存与灰度切流。

### 1.3 总体原则

1. **工程独立**：`zhiqishu` 是独立业务工程，不直接引用其他业务工程代码。
2. **共享仓复用**：通用能力统一从 `zhiqiran-shared` 共享仓输出，不再依赖单体底座模块。
3. **框架统一**：前端与 SSR 能力统一基于 TanStack Start 体系组织，路由、预加载、SSR 和数据获取策略保持一致。
4. **平台统一**：认证、数据、存储、发布、域名和分发统一纳入腾讯云平台治理。
5. **权限前置**：正式版不允许匿名访问，所有核心数据访问都必须绑定身份和资源所有权。
6. **静动分治**：静态资源与下载链路通过 EdgeOne 边缘加速，SSR/BFF 与长耗时任务通过 Nitro 服务和独立 Worker 承载。
7. **迁移可回滚**：任何生产切换都必须先有数据核验、缓存刷新、灰度验证和回滚预案。

---

## 2. 系统架构设计

### 2.1 总体架构

正式版采用“**单业务工程 + 共享能力仓库 + CloudBase 数据底座 + EdgeOne 站点分发**”架构。

- **业务工程**：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`
- **共享能力仓库**：`/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`
- **数据与存储底座**：CloudBase Auth + CloudBase PostgreSQL + CloudBase 对象存储
- **站点与资源分发**：EdgeOne
- **长任务执行**：Manim Worker / 后台任务执行器

### 2.2 分层模式

1. **表现层**
   - TanStack Start SSR、React 19、TanStack Router、shadcn/ui、Tailwind CSS 4。
   - 负责页面渲染、路由切换、流式内容展示、图形/动画组件承载与用户交互。
2. **BFF / 应用接入层**
   - TanStack Start Server Functions、服务端路由、SSE 输出、身份校验、参数校验和请求编排。
   - 负责把前端请求转为领域服务调用，并统一处理登录态、错误与降级逻辑。
3. **领域服务层**
   - 教学型答案工作流、多模态协议转换、验证流程、导出编排、动画任务调度。
   - 负责把“问题理解 - 过程展开 - 结果验证 - 复盘提炼”的产品标准落到执行流程。
4. **共享能力层**
   - 由 `zhiqiran-shared` 提供认证、CloudBase 连接、数据库仓储、AI 工厂、上传、导出、校验与审计能力。
5. **基础设施层**
   - CloudBase、EdgeOne、对象存储、Nitro SSR 服务、动画渲染 Worker。

### 2.3 TanStack SSR 组织方式

知其数当前工程已采用 TanStack Start 体系，核心组织方式如下：

1. 路由由 `@tanstack/react-router` 管理，基于生成式 `routeTree` 组织页面层级。
2. SSR 入口通过 `@tanstack/react-start` 与 `nitro` 构建，形成可部署的服务端产物。
3. 客户端构建由 `vite` 驱动，静态资源输出到 `.output/public`，SSR 服务端产物输出到 `.output/server`。
4. 路由守卫、预加载、缓存与数据失效策略统一由 TanStack Router / Query 体系控制。

---

## 3. 技术栈选型明细

### 3.1 Zhiqishu 工程技术栈

| 层级           | 技术选型                                                           | 说明                               |
| -------------- | ------------------------------------------------------------------ | ---------------------------------- |
| Web / SSR 框架 | `@tanstack/react-start` + `nitro` + `vite`                         | 统一 SSR、构建与服务端产物输出     |
| 路由           | `@tanstack/react-router` + `@tanstack/router-plugin`               | 统一文件路由、预加载与路由类型生成 |
| 前端框架       | `react` 19 + `react-dom` 19                                        | 与现有工程保持一致                 |
| UI             | `tailwindcss` 4 + `shadcn/ui` + `lucide-react`                     | 保持统一设计语言                   |
| 客户端状态     | `zustand`                                                          | 管理局部交互状态                   |
| 服务端状态     | `@tanstack/react-query` + `@tanstack/react-router-ssr-query`       | 统一 SSR 数据获取、缓存与失效      |
| AI 抽象        | `ai` (AI SDK v6)                                                   | 统一模型调用入口                   |
| 认证 / 数据    | `@cloudbase/js-sdk` + `@cloudbase/node-sdk` + `@zhiqiran/*` 共享包 | 统一 CloudBase 与数据访问方式      |
| 参数校验       | `zod`                                                              | 统一协议与接口校验                 |
| 工程能力       | `eslint` + `prettier` + `vitest`                                   | 统一代码质量与测试流程             |

### 3.2 `zhiqiran-shared` 共享能力映射

`/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 提供的是共享包仓库，而不是单一底座模块。知其数正式版优先复用以下包：

| 共享包                                | 主要职责                                              |
| ------------------------------------- | ----------------------------------------------------- |
| `@zhiqiran/auth`                      | 登录态解析、守卫、会话与登录回跳辅助                  |
| `@zhiqiran/cloudbase`                 | CloudBase Auth、PostgreSQL、Storage、EdgeOne 配置封装 |
| `@zhiqiran/db`                        | 共享查询、仓储、权限过滤与公共数据访问模式            |
| `@zhiqiran/db-schema`                 | 共享表结构与迁移定义                                  |
| `@zhiqiran/ai`                        | 模型工厂、重试、流式文本与结构化生成辅助              |
| `@zhiqiran/export`                    | Markdown / PDF / DOCX 等导出能力                      |
| `@zhiqiran/upload`                    | 文件上传、去重、元数据处理                            |
| `@zhiqiran/validation`                | 环境、认证、文件、任务等校验能力                      |
| `@zhiqiran/observability`             | 日志、审计、指标与追踪                                |
| `@zhiqiran/types` / `@zhiqiran/utils` | 共享类型与基础工具                                    |

### 3.3 Zhiqishu 业务补充能力

| 类别               | 技术选型           | 说明                                      |
| ------------------ | ------------------ | ----------------------------------------- |
| 数学渲染           | `katex`            | 负责公式与数学表达渲染                    |
| 图形渲染           | GeoGebra Embed API | 支持交互式几何、函数图像和坐标关系表达    |
| 图片理解与视觉校验 | Qwen3.7-Max Vision | 处理图片题理解、截图校验与视觉验收        |
| 动画渲染           | Manim Worker       | 长任务异步渲染，不运行在 EdgeOne 边缘节点 |

### 3.4 模型分工与调用约束

1. **`DeepSeek v4 Pro` 负责文本类任务**
   - 问题理解、教学讲解生成、解题步骤组织、结果验证说明、动画模板匹配与文本修复提示。
2. **`Qwen3.7-Max Vision` 负责图片类任务**
   - 题图理解、OCR、图形/图表/关键帧视觉验收与截图校验。
3. **统一模型出口**
   - 业务层不得绕过 `@zhiqiran/ai` 或 `@zhiqiran/llm-adapters` 直接选择模型。
4. **统一审计字段**
   - 所有模型请求必须带 `bizModule`、`taskType`、`requestId`，并写入可观测链路。

### 3.5 框架兼容要求

当前 `zhiqiran-shared` 中的 `@zhiqiran/auth` 与 `@zhiqiran/cloudbase` 仍保留可选 `next` peer 依赖。正式版要求：

1. 框架无关能力继续保留在共享包中。
2. 若存在 Next.js 专属适配代码，需抽离为可选适配层，不得影响 TanStack SSR 主链路。
3. Zhiqishu 工程不得因共享包中的 Next.js 适配残留而重新引入 Next.js 运行时依赖。

---

## 4. CloudBase PostgreSQL 数据与存储架构

### 4.1 总体原则

1. **单平台统一**：知其数基于 CloudBase 平台体系，其中关系型数据库统一落在 CloudBase PostgreSQL 版。
2. **多环境隔离**：至少划分 `dev`、`prod` 两套 CloudBase 环境，并分别对应独立 PostgreSQL 实例或逻辑库。
3. **共享结构统一维护**：共享表与公共查询模式由 `zhiqiran-shared` 中的 `@zhiqiran/db` / `@zhiqiran/db-schema` 维护。
4. **业务边界清晰**：知其数业务表统一使用 `zhiqishu_*` 前缀，与共享表分层管理。
5. **用户统一**：所有归属型记录统一使用 `user_id`，必要时保留 `cloudbase_auth_id` 作为认证映射字段。
6. **访问收口**：核心数据写操作与跨表查询统一经由服务端仓储层执行，避免前台直接拼接 SQL。

### 4.2 共享表抽离方案

| 表名                   | 归属              | 用途                       |
| ---------------------- | ----------------- | -------------------------- |
| `user_profiles`        | `zhiqiran-shared` | 统一用户资料               |
| `file_assets`          | `zhiqiran-shared` | 全局文件资产与对象存储映射 |
| `resource_attachments` | `zhiqiran-shared` | 通用资源挂载               |
| `export_products`      | `zhiqiran-shared` | 通用导出产物               |
| `credit_accounts`      | `zhiqiran-shared` | 通用积分账户               |
| `credit_transactions`  | `zhiqiran-shared` | 通用积分流水               |
| `audit_logs`           | `zhiqiran-shared` | 审计日志                   |
| `background_jobs`      | `zhiqiran-shared` | 后台任务治理               |

### 4.3 Zhiqishu 业务表

- `zhiqishu_sessions`
- `zhiqishu_messages`
- `zhiqishu_responses`
- `zhiqishu_response_blocks`
- `zhiqishu_animation_templates`
- `zhiqishu_animation_jobs`
- `zhiqishu_generation_attempts`
- `zhiqishu_validation_reports`

其中，`zhiqishu_response_blocks` 需要支持与 PRD 对齐的标准化内容块类型，例如：

- `problem_understanding`
- `strategy_analysis`
- `step_explanation`
- `verification`
- `summary`
- `geogebra`
- `chart`
- `illustration`
- `animation_entry`

### 4.4 关键表结构模型

#### 4.4.1 `zhiqishu_sessions`

```sql
CREATE TABLE zhiqishu_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT 'math',
    mode TEXT NOT NULL DEFAULT 'text_plus',
    status TEXT NOT NULL DEFAULT 'running',
    latest_question TEXT,
    latest_response_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 4.4.2 `zhiqishu_responses`

```sql
CREATE TABLE zhiqishu_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqishu_sessions(id) ON DELETE CASCADE,
    question_message_id UUID,
    answer_message_id UUID,
    protocol_version TEXT NOT NULL DEFAULT '1.0',
    subject TEXT NOT NULL DEFAULT 'math',
    difficulty TEXT,
    strategy_summary TEXT,
    has_verification BOOLEAN NOT NULL DEFAULT false,
    has_summary BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'completed',
    tokens_input INTEGER NOT NULL DEFAULT 0,
    tokens_output INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 4.4.3 `zhiqishu_animation_jobs`

```sql
CREATE TABLE zhiqishu_animation_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqishu_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    template_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    template_params JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_file_asset_id UUID REFERENCES file_assets(id) ON DELETE SET NULL,
    result_url TEXT,
    progress INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 4.5 CloudBase 对象存储目录规划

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

规则：

1. 上传成功后先写对象存储，再写 `file_assets`。
2. 所有导出文件、截图与视频必须记录 `ownerType`、`ownerId`、`bizModule`。
3. `temp/` 目录启用生命周期回收，防止临时文件长期累积。
4. 公开分享资源使用受控 URL 或独立分发域名，不直接暴露管理接口。

### 4.6 索引与查询策略

- `zhiqishu_sessions`: `(user_id, updated_at desc)`
- `zhiqishu_messages`: `(session_id, created_at)`
- `zhiqishu_responses`: `(session_id, created_at)`
- `zhiqishu_response_blocks`: `(response_id, block_order)`
- `zhiqishu_animation_jobs`: `(user_id, status, created_at)`
- `zhiqishu_generation_attempts`: `(response_id, stage, created_at)`
- `zhiqishu_validation_reports`: `(owner_type, owner_id, created_at)`
- `file_assets`: `(biz_module, owner_id, created_at)`

### 4.7 环境变量与接入约束

```env
NEXT_PUBLIC_CLOUDBASE_ENV_ID=...
NEXT_PUBLIC_CLOUDBASE_REGION=...
CLOUDBASE_ENV_ID=...
CLOUDBASE_REGION=...
DATABASE_URL=postgres://...
DIRECT_DATABASE_URL=postgres://...
CLOUDBASE_PG_HOST=...
CLOUDBASE_PG_PORT=5432
CLOUDBASE_PG_USER=...
CLOUDBASE_PG_PASSWORD=...
CLOUDBASE_PG_DATABASE=...
CLOUDBASE_STORAGE_BUCKET=...
EDGEONE_SITE_ID_ZHIQISHU=...
EDGEONE_PRIMARY_DOMAIN_ZHIQISHU=...
```

统一要求：

1. 浏览器端只使用前台安全配置与登录态上下文。
2. 服务端统一通过 `@zhiqiran/cloudbase`、`@zhiqiran/db` 和 `@zhiqiran/auth` 访问认证、数据库与对象存储。
3. 业务项目中不允许散落创建裸数据库连接或绕过统一连接池。

---

## 5. 身份认证与权限配置逻辑

### 5.1 总体要求

知其数采用统一的 **CloudBase 登录态 + TanStack SSR 请求上下文 + 路由守卫 + 服务端身份断言** 方案。

### 5.2 统一账号体系

- 统一身份：CloudBase Auth 用户体系
- 统一业务主键：`user_profiles.id`
- 统一认证映射字段：`cloudbase_auth_id`
- 统一资料表：`user_profiles`
- 首发登录方式：邮箱 / 密码
- 可扩展登录方式：手机号、企业微信或校园账号映射

### 5.3 共享包职责分工

正式版统一通过 `zhiqiran-shared` 中的共享包完成身份与权限收口：

- `@zhiqiran/auth`：登录态解析、路由守卫、登录跳转与会话辅助。
- `@zhiqiran/cloudbase`：CloudBase Auth 上下文、PostgreSQL 连接和对象存储客户端封装。
- `@zhiqiran/db`：仓储、查询过滤、所有权条件拼装与审计相关访问模式。
- `@zhiqiran/validation`：请求参数、身份前提和资源访问前置校验。

### 5.4 CloudBase PostgreSQL 权限边界设计

采用“**登录身份 + 服务端 SQL 仓储收口 + ACL/所有权断言**”三层控制。

| 原语义                 | CloudBase 替代策略                                                           |
| ---------------------- | ---------------------------------------------------------------------------- |
| `auth.uid() = user_id` | 服务端从 CloudBase Auth 会话解析身份，并在 SQL 查询中强制追加 `user_id` 条件 |
| 表级策略控制           | 业务侧不直连敏感表，核心读写统一走共享仓储与事务封装                         |
| 管理态旁路访问         | 仅 BFF、Worker、迁移脚本使用管理员连接串或受控高权限账号                     |
| 审计追踪               | 统一写入 `audit_logs`，记录 `requestId`、`userId`、`bizModule`、`action`     |

### 5.5 推荐角色模型

- `student`
- `teacher`
- `admin`

默认行为：

- `student` 仅可访问自己的会话、文件、导出和动画任务。
- `teacher` 可访问被授权班级或共享资源空间。
- `admin` 可访问模板管理、审计日志、任务控制和运维页面。

---

## 6. EdgeOne 部署方案

### 6.1 部署目标

1. `zhiqishu` 作为独立站点发布。
2. 项目复用 `zhiqiran-shared` 共享能力，但保持独立构建产物、独立域名和独立灰度策略。
3. TanStack SSR 产物通过 Nitro 生成，静态资源、导出文件和下载链路通过 EdgeOne 分发。
4. 动画渲染 Worker 继续作为独立腾讯云计算节点，不运行在 EdgeOne 边缘节点内。

### 6.2 EdgeOne 站点模型

- `EdgeOne Site: zhiqishu`

发布模型：

1. 仓库根目录统一维护 CI 流程。
2. 构建 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`。
3. 生成 `.output/public` 与 `.output/server`。
4. `.output/public` 作为静态资源发布到站点分发层。
5. `.output/server` 作为 Nitro SSR/BFF 回源服务部署。
6. 预发域名验收通过后再进入灰度或正式域名。

### 6.3 域名配置规则

| 站点     | 正式域名               | 预发域名                       | 灰度域名                    |
| -------- | ---------------------- | ------------------------------ | --------------------------- |
| ZhiQishu | `zhiqishu.example.com` | `staging-zhiqishu.example.com` | `gray-zhiqishu.example.com` |

规则要求：

1. 所有业务域名通过 CNAME 接入 EdgeOne 站点。
2. 正式域名与灰度域名必须启用 HTTPS。
3. 使用国内服务链路时，正式域名需提前完成备案与证书准备。
4. 下载域名如需独立治理，可拆分 `assets.example.com` 作为资源分发域名。

### 6.4 CDN 与缓存策略

| 资源类型                 | 缓存策略            | 说明                           |
| ------------------------ | ------------------- | ------------------------------ |
| TanStack SSR HTML        | 短 TTL / 可控刷新   | 避免页面长期缓存导致版本不一致 |
| 带 hash 的 JS/CSS/图片   | 长 TTL + immutable  | 最大化静态资源命中率           |
| 导出文件 / 视频 / 截图   | 中长 TTL + 手动刷新 | 兼顾下载性能和内容更新         |
| API / SSE / SSR 动态回源 | 不缓存              | 保持实时性与身份一致性         |

策略要求：

1. 发布新版本后，对 HTML 入口和关键资源执行精确刷新。
2. 导出文件和视频优先走独立资源域名，减少主站流量压力。
3. 对热点资源启用边缘缓存，提高跨地域访问稳定性。
4. 灰度版本与正式版本使用独立域名或独立路径前缀，避免缓存串流。

### 6.5 部署流程

1. 代码合并到主干后触发 CI。
2. 执行 `pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiran-shared test && pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiran-shared build`。
3. 执行 `pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu lint && pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu test && pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu build`。
4. 先发布 CloudBase PostgreSQL 共享表迁移与服务端配置，再部署 Nitro SSR 服务与 EdgeOne 站点静态产物。
5. 在预发域名完成验收后，进入灰度域名放量。
6. 灰度稳定后切换正式域名，并执行精确缓存刷新。

### 6.6 回滚策略

1. CloudBase 数据变更必须具备前向兼容期，先上兼容代码再切换新数据结构。
2. EdgeOne 站点保留上一版本静态产物，Nitro SSR 服务保留上一版本镜像或构建包。
3. 正式割接当天保留旧平台只读观察窗口，用于校验与补偿。
4. 回滚优先级为：域名切回 -> SSR 服务回退 -> 静态站点回退 -> 增量补偿回撤 -> 故障公告。

---

## 7. 核心功能实现路径

### 7.1 Zhiqishu 主链路

1. 用户登录知其数。
2. 输入题目文本，可附带图片或附件。
3. 前端通过 TanStack Start 页面动作、Server Function 或流式接口发起问答请求。
4. 服务端通过 `@zhiqiran/auth`、`@zhiqiran/cloudbase` 获取身份，并写入 `zhiqishu_sessions` 与 `zhiqishu_messages`。
5. 若含图片，先调用 `Qwen3.7-Max Vision` 生成视觉摘要，再注入 `DeepSeek v4 Pro`。
6. 生成与 PRD 对齐的教学内容块，包括问题理解、步骤展开、验证说明、复盘总结及 GeoGebra / 图表 / 插图等 block。
7. 每个 block 生成后立即执行协议校验、渲染校验、语义校验和视觉校验。
8. 校验通过后通过 SSE 流式回传，并持久化 `zhiqishu_responses` 与 `zhiqishu_response_blocks`。

### 7.2 图片题理解链路

1. 图片上传到 CloudBase 对象存储。
2. 通过共享上传能力写入 `file_assets` 与 `resource_attachments`。
3. 调用 `Qwen3.7-Max Vision` 输出摘要、可读文字、图形识别结果和可视化建议。
4. 将视觉结果注入 `DeepSeek v4 Pro`，作为后续教学讲解上下文。

### 7.3 动画链路

1. 用户点击生成动画。
2. 业务层提取模板参数并写入 `zhiqishu_animation_jobs`。
3. Worker 拉取任务并渲染。
4. 渲染结果写回对象存储与 `file_assets`。
5. 对关键帧截图调用 `Qwen3.7-Max Vision` 执行视觉验收。
6. 前端通过轮询或 SSE 获取状态。

### 7.4 导出分享链路

1. 将回答内容序列化为标准化 `export payload`。
2. 打包运行时脚本、样式和交互状态数据。
3. 生成 Markdown、PDF、图片、视频或 HTML 产物。
4. 写入 `export_products` 与对象存储。
5. 通过 EdgeOne 资源域名对外分发，并按需要刷新缓存。

---

## 8. 风险与应对

| 风险                  | 描述                                          | 应对                                            |
| --------------------- | --------------------------------------------- | ----------------------------------------------- |
| 共享仓边界失控        | 共享包被混入知其数专属业务逻辑                | 强制执行“共享仓只放通用能力”的评审规则          |
| TanStack SSR 适配遗漏 | 旧有 Next.js 语义残留导致运行时耦合           | 审查共享包中的框架依赖，抽离 Next.js 专属适配层 |
| 表结构设计不合理      | 关系模型与查询模型不匹配                      | 先冻结核心表、索引和访问模式，再批量开发        |
| 权限遗漏              | CloudBase PostgreSQL 权限与服务端断言配置不严 | 服务端仓储收口 + 身份断言 + 审计三层控制        |
| 迁移数据不一致        | 全量与增量迁移之间存在漏数                    | 采用全量导入 + 增量补偿 + 抽样核对              |
| 缓存串流              | 灰度和正式域名命中同一缓存                    | 独立域名或路径前缀 + 精确缓存刷新               |
| 动画任务超时          | Manim 不适合边缘执行                          | 使用独立 Worker 和任务队列                      |

---

## 9. 验收标准

### 9.1 架构验收

- `zhiqishu` 工程目录固定为 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`。
- 共享能力来自 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`，不再依赖 `platform-core`。
- TanStack Start、TanStack Router、Nitro、Vite 的职责边界清晰，部署链路可独立演示。
- CloudBase 与 EdgeOne 职责边界清晰，静态分发与 SSR 回源方案可独立演示。

### 9.2 数据验收

- 各业务表边界清晰，关键主外键关系正确。
- `zhiqishu_response_blocks` 能覆盖问题理解、过程展开、结果验证、复盘提炼等核心内容块。
- 用户访问、管理访问和导出访问均通过身份断言与 ACL 校验，无跨用户越权。

### 9.3 鉴权验收

- 未登录用户无法访问知其数任意核心功能。
- TanStack 路由守卫、服务端身份断言和会话失效处理行为正常。
- 登录、退出、回跳和会话过期行为正常。

### 9.4 部署验收

- `zhiqishu` 可独立构建并生成 `.output/public` 与 `.output/server`。
- CloudBase PostgreSQL 实例、共享表迁移、对象存储和管理员上下文配置齐备。
- EdgeOne 域名、HTTPS、灰度、缓存刷新、回滚演练全部通过。

### 9.5 功能验收

- 知其数图文多模态问答链路完整可用。
- 输出内容符合“问题理解 - 过程展开 - 结果验证 - 复盘提炼”的教学结构。
- DeepSeek v4 Pro 与 Qwen3.7-Max Vision 分工正确。
- 图片理解、GeoGebra、公式渲染稳定。
- 动画任务可提交、执行、查询与回放。
- HTML 导出文件可在独立环境中完成核心交互。

---

## 10. 结论

知其数以 **TanStack SSR + CloudBase PostgreSQL + EdgeOne** 为正式版技术底座，在前端渲染、SSR 服务、认证、关系型数据、对象存储、资源分发和灰度发布层面形成统一标准。通过将共享能力收口到 `zhiqiran-shared` 共享仓，项目可以在保持业务工程独立的前提下复用认证、数据、AI、导出、上传与可观测能力，为后续教学资源沉淀、品牌扩展和规模化运营提供可持续的技术基座。
