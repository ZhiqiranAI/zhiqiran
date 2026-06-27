# 技术方案：知其文（Zhiqiwen）AI 语文教学助手

## 文档信息

| 项目 | 内容 |
| --- | --- |
| 文档名称 | 2 Zhiqiwen 技术方案 |
| 版本号 | V1.0 |
| 日期 | 2026-06-25 |
| 状态 | 首版技术方案 |
| 适用阶段 | 正式版本立项、研发实施、测试验收、部署上线 |

---

## 1. 建设目标与技术结论

### 1.1 建设目标

知其文是知其然品牌矩阵中的语文学科子产品，面向初高中语文学习场景，建设一套支持阅读理解、古诗文讲解、作文辅导、语言运用训练、结果导出与教学内容沉淀的 AI 语文教学助手。

技术方案需要支撑以下产品目标：

1. 把语文答案升级为可理解、可讲解、可复盘的教学内容单元。
2. 把“文本理解、阅读分析、写作表达、古诗文讲解”落实到结构化输出协议与任务编排链路。
3. 建立学生、家长、教师可复用的分享、导出与案例沉淀闭环。
4. 保持 CloudBase 与 EdgeOne 的统一云平台治理能力。

### 1.2 本次技术结论

正式确定以下技术基线：

1. **工程目录固定**：Zhiqiwen 工程目录为 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`。
2. **Web 技术底座统一**：采用 `TanStack Start + TanStack Router + Nitro + Vite` 作为 Web / SSR 技术底座，与现有 `Zhiqishu` 保持一致。
3. **共享能力统一复用**：认证、CloudBase 接入、数据库仓储、AI 工厂、导出、上传、校验和可观测能力，优先复用 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 中的 `@zhiqiran/*` 共享包。
4. **平台职责分层明确**：CloudBase 负责认证、数据库、对象存储和后台能力；EdgeOne 负责站点接入、域名、HTTPS、静态资源分发、边缘缓存与灰度切流。
5. **语文内容块协议独立设计**：阅读理解、古诗文、作文与语言运用采用统一响应协议，但保留各任务类型的专属 block 类型。
6. **文本类与图片类任务分流编排**：纯文本任务优先走文本模型，图片任务先走视觉理解，再进入语文教学生成链路。

### 1.3 总体原则

1. **工程独立**：`zhiqiwen` 是独立业务工程，不直接引用其他业务工程的应用代码。
2. **共享仓复用**：通用能力统一从 `zhiqiran-shared` 输出，避免业务层重复造轮子。
3. **框架统一**：路由、SSR、服务端动作、数据获取和鉴权方式与 `Zhiqishu` 保持一致。
4. **教学优先**：所有技术设计都服务“读得懂、讲得清、写得出”的产品目标，而不是只优化生成速度。
5. **证据优先**：阅读和古诗文场景要优先保留文本定位与引用关系，便于建立可信度。
6. **风险前置**：作文辅导、图片识别、分享导出等链路需内建风控、降级和审计能力。

---

## 2. 系统架构设计

### 2.1 总体架构

正式版采用“**单业务工程 + 共享能力仓库 + CloudBase 数据底座 + EdgeOne 站点分发**”架构。

- **业务工程**：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`
- **共享能力仓库**：`/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`
- **数据与存储底座**：CloudBase Auth + CloudBase PostgreSQL + CloudBase 对象存储
- **站点与资源分发**：EdgeOne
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
   - 由 `zhiqiran-shared` 提供认证、CloudBase 连接、数据库仓储、AI 工厂、上传、导出、校验与审计能力。
5. **基础设施层**
   - CloudBase、EdgeOne、对象存储、Nitro SSR 服务、后台 Worker、可观测链路。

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

| 层级 | 技术选型 | 说明 |
| --- | --- | --- |
| Web / SSR 框架 | `@tanstack/react-start` + `nitro` + `vite` | 统一 SSR、构建与服务端产物输出 |
| 路由 | `@tanstack/react-router` + `@tanstack/router-plugin` | 统一文件路由、预加载与路由类型生成 |
| 前端框架 | `react` 19 + `react-dom` 19 | 与现有工程保持一致 |
| UI | `tailwindcss` 4 + 统一设计组件 | 保持品牌与页面风格一致 |
| 客户端状态 | `zustand` | 管理局部交互状态，如高亮段落、快捷追问、导出面板 |
| 服务端状态 | `@tanstack/react-query` + `@tanstack/react-router-ssr-query` | 统一 SSR 数据获取、缓存与失效 |
| AI 抽象 | `ai` (AI SDK v6) | 统一模型调用入口 |
| 认证 / 数据 | `@cloudbase/js-sdk` + `@cloudbase/node-sdk` + `@zhiqiran/*` 共享包 | 统一 CloudBase 与数据访问方式 |
| 参数校验 | `zod` | 统一接口和结构化输出校验 |
| 工程能力 | `eslint` + `prettier` + `vitest` | 统一代码质量与测试流程 |

### 3.2 `zhiqiran-shared` 共享能力映射

知其文优先复用以下共享包：

| 共享包 | 主要职责 |
| --- | --- |
| `@zhiqiran/auth` | 登录态解析、守卫、会话与登录回跳辅助 |
| `@zhiqiran/cloudbase` | CloudBase Auth、PostgreSQL、Storage、EdgeOne 配置封装 |
| `@zhiqiran/db` | 共享查询、仓储、权限过滤与公共数据访问模式 |
| `@zhiqiran/db-schema` | 共享表结构与迁移定义 |
| `@zhiqiran/ai` | 模型工厂、重试、流式文本与结构化生成辅助 |
| `@zhiqiran/export` | Markdown / PDF / DOCX 等导出能力 |
| `@zhiqiran/upload` | 文件上传、去重、元数据处理 |
| `@zhiqiran/validation` | 环境、认证、文件、任务等校验能力 |
| `@zhiqiran/observability` | 日志、审计、指标与追踪 |
| `@zhiqiran/types` / `@zhiqiran/utils` | 共享类型与基础工具 |

### 3.3 Zhiqiwen 业务补充能力

| 类别 | 技术方案 | 说明 |
| --- | --- | --- |
| 文本分段与锚点定位 | 服务端文本预处理模块 | 把原文切分为段落、句子、关键词锚点，支撑证据引用 |
| 结构化结果渲染 | 响应 block 渲染器 | 统一渲染阅读、古诗文、作文和语言运用内容块 |
| Markdown / 富文本渲染 | 受控 Markdown 渲染 | 用于讲解、提纲、范例与导出视图 |
| 图片理解与 OCR | `Qwen3.7-Max Vision` | 处理阅读题截图、试卷图片、作文草稿图片等输入 |
| 风险策略 | 服务端策略层 | 识别疑似代写、越界求助、异常输入和低可信结果 |

### 3.4 模型分工与调用约束

1. **`DeepSeek v4 Pro` 负责文本类任务**
   - 阅读讲解、古诗文分析、作文辅导、语言运用训练、答案规范化、摘要与导出文本生成。
2. **`Qwen3.7-Max Vision` 负责图片类任务**
   - 题图理解、作文草稿 OCR、原文截图识别和截图校验。
3. **统一模型出口**
   - 业务层不得绕过 `@zhiqiran/ai` 或 `@zhiqiran/llm-adapters` 直接选择模型。
4. **统一审计字段**
   - 所有模型请求必须带 `bizModule`、`taskType`、`requestId`，并写入可观测链路。
5. **风险任务限流**
   - 对“直接帮我写整篇作文”“代写考试答案”等高风险任务，策略层需强制降级为辅导模式。

---

## 4. 领域模型与内容协议设计

### 4.1 教学内容单元抽象

知其文不直接返回一段无结构长文本，而是返回“语文教学内容单元”。每次回答由一组有顺序的 block 构成，便于渲染、追问、导出和质量审核。

### 4.2 统一响应结构

建议服务端统一输出以下结构：

```ts
type ZhiqiwenResponse = {
  responseId: string
  sessionId: string
  taskType: 'modern_reading' | 'classical_chinese' | 'essay_coaching' | 'language_training'
  title: string
  summary?: string
  blocks: ZhiqiwenResponseBlock[]
  citations?: CitationRef[]
  riskFlags?: string[]
  createdAt: string
}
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
  citationId: string
  sourceType: 'input_text' | 'ocr_text'
  paragraphIndex: number
  sentenceIndex?: number
  excerpt: string
  label?: string
}
```

引用模型要求：

1. 每个 `evidence_reference` block 至少关联一个 `CitationRef`。
2. 前端渲染时，点击引用可高亮原文句段。
3. 继续追问时，引用关系应尽量继承，避免答案与依据脱钩。

### 4.5 各任务类型的最小 block 组合

| 任务类型 | 最小输出组合 |
| --- | --- |
| 现代文阅读 | `task_understanding` + `evidence_reference` + `analysis_explanation` + `standard_answer` + `method_summary` |
| 古诗文 | `task_understanding` + `classical_notes/translation` + `technique_analysis` + `standard_answer` + `method_summary` |
| 作文辅导 | `essay_prompt_analysis` + `essay_outline` + `essay_paragraph_suggestion` + `expression_polish` |
| 语言运用 | `task_understanding` + `analysis_explanation` + `standard_answer` + `mistake_alert` |

---

## 5. CloudBase PostgreSQL 数据与存储架构

### 5.1 总体原则

1. **单平台统一**：知其文基于 CloudBase 平台体系，其中关系型数据库统一落在 CloudBase PostgreSQL。
2. **多环境隔离**：至少划分 `dev`、`prod` 两套 CloudBase 环境，并分别对应独立 PostgreSQL 实例或逻辑库。
3. **共享结构统一维护**：共享表与公共查询模式由 `zhiqiran-shared` 中的 `@zhiqiran/db` / `@zhiqiran/db-schema` 维护。
4. **业务边界清晰**：知其文业务表统一使用 `zhiqiwen_*` 前缀，与共享表分层管理。
5. **访问收口**：核心数据写操作与跨表查询统一经由服务端仓储层执行。

### 5.2 共享表抽离方案

与 `Zhiqishu` 保持一致，统一复用以下共享表：

- `user_profiles`
- `file_assets`
- `resource_attachments`
- `export_products`
- `credit_accounts`
- `credit_transactions`
- `audit_logs`
- `background_jobs`

### 5.3 Zhiqiwen 业务表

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

### 5.4 关键表结构模型

#### 5.4.1 `zhiqiwen_sessions`

```sql
CREATE TABLE zhiqiwen_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT 'chinese',
    task_type TEXT NOT NULL DEFAULT 'modern_reading',
    status TEXT NOT NULL DEFAULT 'running',
    latest_question TEXT,
    latest_response_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 5.4.2 `zhiqiwen_responses`

```sql
CREATE TABLE zhiqiwen_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqiwen_sessions(id) ON DELETE CASCADE,
    question_message_id UUID,
    answer_message_id UUID,
    protocol_version TEXT NOT NULL DEFAULT '1.0',
    subject TEXT NOT NULL DEFAULT 'chinese',
    task_type TEXT NOT NULL,
    risk_level TEXT NOT NULL DEFAULT 'normal',
    has_citations BOOLEAN NOT NULL DEFAULT false,
    has_summary BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'completed',
    tokens_input INTEGER NOT NULL DEFAULT 0,
    tokens_output INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 5.4.3 `zhiqiwen_response_blocks`

```sql
CREATE TABLE zhiqiwen_response_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    response_id UUID NOT NULL REFERENCES zhiqiwen_responses(id) ON DELETE CASCADE,
    block_type TEXT NOT NULL,
    block_order INTEGER NOT NULL,
    title TEXT,
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 5.4.4 `zhiqiwen_citations`

```sql
CREATE TABLE zhiqiwen_citations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    response_block_id UUID NOT NULL REFERENCES zhiqiwen_response_blocks(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL DEFAULT 'input_text',
    paragraph_index INTEGER NOT NULL,
    sentence_index INTEGER,
    excerpt TEXT NOT NULL,
    label TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 5.5 CloudBase 对象存储目录规划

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

### 5.6 索引与查询策略

- `zhiqiwen_sessions`: `(user_id, updated_at desc)`
- `zhiqiwen_messages`: `(session_id, created_at)`
- `zhiqiwen_inputs`: `(session_id, created_at)`
- `zhiqiwen_responses`: `(session_id, created_at)`
- `zhiqiwen_response_blocks`: `(response_id, block_order)`
- `zhiqiwen_citations`: `(response_block_id, paragraph_index, sentence_index)`
- `zhiqiwen_followups`: `(session_id, created_at)`
- `zhiqiwen_review_cases`: `(task_type, created_at)`

---

## 6. 身份认证与权限配置逻辑

### 6.1 总体要求

知其文采用统一的 **CloudBase 登录态 + TanStack SSR 请求上下文 + 路由守卫 + 服务端身份断言** 方案。

### 6.2 统一账号体系

- 统一身份：CloudBase Auth 用户体系
- 统一业务主键：`user_profiles.id`
- 统一认证映射字段：`cloudbase_auth_id`
- 统一资料表：`user_profiles`
- 首发登录方式：邮箱 / 密码
- 可扩展登录方式：手机号、机构账号、校园账号映射

### 6.3 推荐角色模型

- `student`
- `parent`
- `teacher`
- `admin`

默认权限规则：

- `student` 仅可访问自己的任务、草稿、导出与分享。
- `parent` 可访问被授权的分享结果或家庭协同视图。
- `teacher` 可访问自己创建的案例、模板与班级资源空间。
- `admin` 可访问模板管理、审计日志、任务控制和运维页面。

### 6.4 CloudBase PostgreSQL 权限边界设计

采用“**登录身份 + 服务端 SQL 仓储收口 + ACL/所有权断言**”三层控制。

| 原语义 | CloudBase 替代策略 |
| --- | --- |
| `auth.uid() = user_id` | 服务端从 CloudBase Auth 会话解析身份，并在 SQL 查询中强制追加 `user_id` 条件 |
| 表级策略控制 | 业务侧不直连敏感表，核心读写统一走共享仓储与事务封装 |
| 管理态旁路访问 | 仅 BFF、Worker、迁移脚本使用管理员连接串或受控高权限账号 |
| 审计追踪 | 统一写入 `audit_logs`，记录 `requestId`、`userId`、`bizModule`、`action` |

### 6.5 分享权限策略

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
3. 模型输出：
   - 题意理解。
   - 文本依据。
   - 分析过程。
   - 规范答案。
   - 方法总结。
4. 系统对引用片段和输出结构做校验。
5. 通过 SSE 流式回传 block，并写入 `zhiqiwen_responses` 与 `zhiqiwen_response_blocks`。

### 7.3 古诗文链路

1. 用户输入古诗词或文言文及题目。
2. 服务端识别文本类型、句段边界和重点词句。
3. 模型输出：
   - 字词解释或句意说明。
   - 白话翻译。
   - 手法/意象/情感/主旨分析。
   - 答题模板与注意点。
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

1. 继续追问默认绑定最近一次 `response_id`。
2. 服务端读取当前 block、引用关系和任务类型上下文。
3. 优先做局部展开，而非完整重生成。
4. 新追问结果单独保存，但保留与原 `response_id` 的关联关系。

---

## 8. BFF 接口与流式协议设计

### 8.1 接口分层建议

首发建议采用以下接口分层：

- 页面路由：负责 SSR 页面渲染和基础数据加载。
- Server Functions：负责创建任务、查询历史、发起导出等非流式动作。
- API 路由：负责 SSE 流式问答、图片上传回调、分享页访问和后台审核接口。

### 8.2 关键接口建议

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/zhiqiwen/ask.stream` | `POST` | 发起主问答与流式返回 |
| `/api/zhiqiwen/followup` | `POST` | 基于已有结果继续追问 |
| `/api/zhiqiwen/sessions` | `GET/POST` | 历史记录查询与新建会话 |
| `/api/zhiqiwen/sessions/:id` | `GET` | 查询单次任务详情 |
| `/api/zhiqiwen/exports` | `POST` | 创建导出任务 |
| `/api/zhiqiwen/share/:id` | `GET` | 查看分享内容 |
| `/api/uploads/image` | `POST` | 上传图片题、草稿图、阅读材料图 |

### 8.3 SSE 事件建议

流式链路建议输出以下事件：

- `meta`
- `block_start`
- `block_delta`
- `block_complete`
- `citation`
- `risk_notice`
- `done`
- `error`

### 8.4 协议约束

1. SSE 的每个 `block_complete` 必须带 `blockType`、`blockOrder` 和可落盘内容。
2. `citation` 事件需与当前 block 关联。
3. 出现高风险作文请求时，需优先发送 `risk_notice`，再输出辅导式内容。

---

## 9. 前端交互与渲染实现建议

### 9.1 页面结构建议

首发优先建设以下页面：

- `app.index`：工作台 / 任务入口
- `app.sessions.index`：历史记录页
- `app.sessions.$sessionId`：任务详情页
- `app.essay`：作文辅导页
- `share.$id`：分享页
- `app.admin`：后台治理页

### 9.2 关键组件建议

- `task-type-selector`
- `source-text-panel`
- `citation-highlight-viewer`
- `response-block-renderer`
- `followup-quick-actions`
- `essay-outline-panel`
- `share-summary-card`
- `quality-review-panel`

### 9.3 渲染策略

1. 结果渲染以 block 为基本单位，避免整页大段文本一次性重绘。
2. 原文与讲解采用双栏布局，确保“看依据”和“看答案”能来回对照。
3. 作文辅导采用分步骤卡片布局，减少长文本阅读压力。
4. 分享页采用精简视图，不暴露编辑控件和内部元数据。

---

## 10. 导出、分享与内容沉淀方案

### 10.1 导出目标

知其文导出能力需要服务三类对象：

- 学生复习
- 家长陪学
- 教师讲解或备课

### 10.2 导出形态

首发建议支持：

- Markdown
- PDF
- 图片摘要页
- HTML 分享页

### 10.3 导出流程

1. 将结构化 block 序列化为标准导出 payload。
2. 按目标视图裁剪内容，如学生版、家长版、教师版。
3. 生成导出文件并写入 `export_products` 与对象存储。
4. 通过 EdgeOne 资源域名进行访问分发。

### 10.4 案例沉淀策略

1. 高质量结果可被收藏为标准案例。
2. 教师/教研可按题型、年级、体裁、任务类型打标签。
3. 后台可对案例进行人工审核、推荐和下线处理。

---

## 11. EdgeOne 部署方案

### 11.1 部署目标

1. `zhiqiwen` 作为独立站点发布。
2. 项目复用 `zhiqiran-shared` 共享能力，但保持独立构建产物、独立域名和独立灰度策略。
3. TanStack SSR 产物通过 Nitro 生成，静态资源、导出文件和分享资源通过 EdgeOne 分发。

### 11.2 发布模型

1. 构建 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`。
2. 生成 `.output/public` 与 `.output/server`。
3. `.output/public` 作为静态资源发布到 EdgeOne 分发层。
4. `.output/server` 作为 Nitro SSR / BFF 服务部署。
5. 预发域名验收通过后再进入灰度或正式域名。

### 11.3 域名配置规则

| 站点 | 正式域名 | 预发域名 | 灰度域名 |
| --- | --- | --- | --- |
| Zhiqiwen | `zhiqiwen.example.com` | `staging-zhiqiwen.example.com` | `gray-zhiqiwen.example.com` |

### 11.4 CDN 与缓存策略

| 资源类型 | 缓存策略 | 说明 |
| --- | --- | --- |
| TanStack SSR HTML | 短 TTL / 可控刷新 | 避免页面长期缓存导致版本不一致 |
| 带 hash 的 JS/CSS/图片 | 长 TTL + immutable | 最大化静态资源命中率 |
| 导出文件 / 分享封面 | 中长 TTL + 手动刷新 | 兼顾下载性能和内容更新 |
| API / SSE / SSR 动态回源 | 不缓存 | 保持实时性与身份一致性 |

### 11.5 部署流程

1. 代码合并到主干后触发 CI。
2. 执行共享仓测试与构建。
3. 执行 `zhiqiwen` 自身的 `lint`、`test`、`build`。
4. 先发布数据库迁移与服务端配置，再部署 Nitro SSR 服务与 EdgeOne 站点静态产物。
5. 在预发域名完成验收后，进入灰度域名放量。
6. 灰度稳定后切换正式域名，并执行精确缓存刷新。

---

## 12. 安全、可观测与测试策略

### 12.1 安全策略

1. 所有核心数据访问必须绑定身份和资源所有权。
2. 图片上传、作文草稿、导出文件和分享页均需具备访问边界控制。
3. 作文高风险场景需做服务端风控策略与审计记录。

### 12.2 可观测性要求

统一记录以下信息：

- `requestId`
- `userId`
- `taskType`
- `modelName`
- `durationMs`
- `tokensInput`
- `tokensOutput`
- `riskFlags`
- `exportType`

### 12.3 测试策略

建议按以下层次建设测试：

1. **单元测试**
   - 文本切段、block 解析、风险策略、引用关系映射。
2. **集成测试**
   - 主问答链路、继续追问链路、分享导出链路、鉴权链路。
3. **验收测试**
   - 现代文阅读、古诗文、作文辅导、语言运用四类典型题集回归。
4. **人工抽检**
   - 重点检查文本依据、规范表达、代写降级与分享页脱敏。

---

## 13. 风险与应对

| 风险 | 描述 | 应对 |
| --- | --- | --- |
| 输出风格不稳定 | 语文学科开放度高，回答可能忽长忽短、结构不稳 | 强制结构化 block 协议 + 模板化提示词 |
| 文本依据缺失 | 回答可能只给结论，不给原文依据 | 引用模型前置 + `has_citations` 质量校验 |
| 作文代写风险 | 用户可能直接请求整篇代写 | 服务端策略层识别并降级为提纲、修改和表达辅导 |
| 图片 OCR 偏差 | 题图或草稿识别错误会污染后续分析 | OCR 摘要展示 + 用户可补正 + 风险提示 |
| 分享泄露 | 分享页可能暴露隐私输入或草稿 | 分享视图裁剪 + 访问令牌 + 可撤销机制 |
| 查询性能劣化 | 会话、block、citation 表增长快 | 按查询模式建索引 + 冷数据归档 |

---

## 14. 验收标准

### 14.1 架构验收

- `zhiqiwen` 工程目录固定为 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`。
- 共享能力来自 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`，不引入重复底座实现。
- TanStack Start、TanStack Router、Nitro、Vite 的职责边界清晰，部署链路可独立演示。
- CloudBase 与 EdgeOne 职责边界清晰，静态分发与 SSR 回源方案可独立演示。

### 14.2 数据验收

- 各业务表边界清晰，关键主外键关系正确。
- `zhiqiwen_response_blocks` 能覆盖阅读、古诗文、作文和语言运用的核心 block。
- `zhiqiwen_citations` 能支撑原文依据定位与前端高亮展示。
- 用户访问、管理访问和导出访问均通过身份断言与 ACL 校验，无跨用户越权。

### 14.3 业务链路验收

- 现代文阅读链路可完成“识别 - 定位 - 分析 - 标准答案 - 总结”闭环。
- 古诗文链路可完成“释义 - 翻译 - 分析 - 答题模板”闭环。
- 作文辅导链路可完成“审题 - 立意 - 提纲 - 修改建议”闭环。
- 继续追问可围绕当前上下文局部展开，而非完全重置。
- 导出与分享链路完整可用。

### 14.4 风控与质量验收

- 高风险作文请求能够触发降级策略，不直接输出整篇代写结果。
- 阅读和古诗文任务中，重点答案具备明确引用或风险提示。
- 图片 OCR 结果可被用户纠正，且系统能处理识别异常。
- 分享页不暴露隐私元数据和内部控制信息。

### 14.5 部署验收

- `zhiqiwen` 可独立构建并生成 `.output/public` 与 `.output/server`。
- CloudBase PostgreSQL、对象存储、管理员上下文与环境变量配置齐备。
- EdgeOne 域名、HTTPS、灰度、缓存刷新、回滚演练全部通过。

---

## 15. 结论

知其文以 **TanStack SSR + CloudBase PostgreSQL + EdgeOne** 为正式版技术底座，在前端渲染、SSR 服务、认证、关系型数据、对象存储、资源分发和灰度发布层面形成统一标准。通过复用 `zhiqiran-shared` 共享仓中的认证、数据库、AI、导出、上传与可观测能力，知其文可以在保持业务工程独立的前提下快速承接 PRD 中的核心产品能力。

在语文学科场景下，技术方案最关键的不是单纯“把答案生成出来”，而是把“原文依据、分析过程、规范表达、方法总结”沉淀为可流转、可渲染、可追问、可审计的结构化内容。只有把这套教学内容单元真正落到协议、数据、编排和部署链路中，知其文才能稳定兑现“读得懂、讲得清、写得出”的产品承诺。
