# Zhiqiwen 数据与对象存储口径

## 1. 目标

冻结知其文第一阶段 `P1-03` 的数据边界、表归属、字段口径、索引策略、迁移顺序与对象存储目录规则，作为研发、数据平台、测试和运维的唯一执行规范。

本文件覆盖：

- PostgreSQL 共享表与业务表边界
- `zhiqiwen_*` 业务表字段与约束
- block 与 citation 数据口径
- 对象存储目录、生命周期与 ACL 规则
- 迁移顺序、索引口径与数据校验要求

---

## 2. 范围与原则

### 2.1 适用范围

本规范适用于：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`
- `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`
- `Aliyun PostgreSQL` 或 `CloudBase PostgreSQL`
- 按部署环境接入的对象存储服务

### 2.2 数据库部署选项

关系型数据库统一采用 PostgreSQL 兼容能力，支持以下两种部署选项：

| 选项 | 说明 | 使用要求 |
| --- | --- | --- |
| `Aliyun PostgreSQL` | 自主管理或云数据库实例 | 与共享仓储、迁移脚本和索引口径保持一致 |
| `CloudBase PostgreSQL` | 托管型 PostgreSQL 实例 | 与共享仓储、迁移脚本和索引口径保持一致 |

统一配置项如下：

| 配置项 | 说明 |
| --- | --- |
| `DB_PROVIDER` | `aliyun_pg` 或 `cloudbase_pg` |
| `DB_HOST` | 数据库地址 |
| `DB_PORT` | 数据库端口 |
| `DB_NAME` | 逻辑库名 |
| `DB_USER` | 连接账号 |
| `DB_PASSWORD` | 连接密码 |
| `DB_SSL_MODE` | SSL 模式，如 `require` |
| `DB_SCHEMA` | 默认 schema，通常为 `public` |

### 2.3 冻结原则

1. 正式版业务表统一使用 `zhiqiwen_*` 前缀。
2. 通用能力优先复用共享表，不在业务层重复建模。
3. 所有归属型业务记录必须能追溯到 `user_profiles.id`。
4. 主问答链路统一按照 `session -> messages -> responses -> response_blocks -> citations` 建模。
5. 文件类资源必须遵循“先存对象存储，再写 `file_assets`，最后建立业务关联”的顺序。
6. 数据表统一以 PostgreSQL 为关系型事实来源，对象存储只保存文件二进制与导出产物。
7. 业务层只依赖 PostgreSQL 通用能力，不绑定厂商专属权限模型、扩展语义和连接方式。

---

## 3. 表归属冻结

### 3.1 共享表

以下表由 `zhiqiran-shared` 统一提供，`zhiqiwen` 只消费，不重复建表：

| 表名 | 来源 | 用途 |
| --- | --- | --- |
| `user_profiles` | `@zhiqiran/db-schema` | 用户资料、角色、登录映射 |
| `file_assets` | `@zhiqiran/db-schema` | 文件资产与对象存储映射 |
| `resource_attachments` | `@zhiqiran/db-schema` | 通用资源挂载关系 |
| `export_products` | `@zhiqiran/db-schema` | 导出产物与分享分发 |
| `audit_logs` | `@zhiqiran/db-schema` | 审计日志 |
| `background_jobs` | `@zhiqiran/db-schema` | 后台任务 |
| `credit_accounts` | `@zhiqiran/db-schema` | 积分账户 |
| `credit_transactions` | `@zhiqiran/db-schema` | 积分流水 |

### 3.2 `zhiqiwen` 业务表

正式版首发冻结以下业务表：

| 表名 | 用途 | 归属模块 |
| --- | --- | --- |
| `zhiqiwen_sessions` | 会话头信息 | M03 |
| `zhiqiwen_messages` | 用户消息、系统消息、追问消息 | M03 |
| `zhiqiwen_inputs` | 标准化输入与 OCR 输入快照 | M03 / M06 |
| `zhiqiwen_responses` | 回答聚合记录 | M03 |
| `zhiqiwen_response_blocks` | 结构化回答块 | M03 / M04 / M05 |
| `zhiqiwen_citations` | 原文依据与引用锚点 | M04 |
| `zhiqiwen_followups` | 追问关系与追问意图 | M03 |
| `zhiqiwen_template_profiles` | 题型模板与输出模板 | M08 |
| `zhiqiwen_review_cases` | 教师/教研案例沉淀 | M08 |
| `zhiqiwen_quality_reports` | 质量校验与风险报告 | M08 |

---

## 4. 枚举值与标准字典冻结

### 4.1 `task_type`

`zhiqiwen` 正式版 `task_type` 冻结为以下集合：

- `modern_reading`
- `classical_chinese`
- `essay_coaching`
- `language_training`

### 4.2 `message_role`

`zhiqiwen_messages.role` 冻结为：

- `user`
- `assistant`
- `system`

### 4.3 `session_status`

`zhiqiwen_sessions.status` 冻结为：

- `running`
- `archived`
- `deleted`

### 4.4 `response_status`

`zhiqiwen_responses.status` 冻结为：

- `streaming`
- `completed`
- `failed`
- `cancelled`

### 4.5 `risk_level`

`zhiqiwen_responses.risk_level` 与 `zhiqiwen_quality_reports.risk_level` 冻结为：

- `normal`
- `warning`
- `restricted`

### 4.6 `input_source_type`

`zhiqiwen_inputs.source_type` 冻结为：

- `plain_text`
- `image_ocr`
- `mixed`

### 4.7 `block_type`

`zhiqiwen_response_blocks.block_type` 冻结为以下集合：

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

### 4.8 `citation_source_type`

`zhiqiwen_citations.source_type` 冻结为：

- `input_text`
- `ocr_text`

### 4.9 `share_visibility`

由 `export_products` 或分享关联字段承载的 `visibility` 冻结为：

- `private`
- `token_protected`
- `public_readonly`

---

## 5. 核心关系模型

### 5.1 主链路归属关系

知其文主链路统一按照以下关系组织：

```text
user_profiles
  └── zhiqiwen_sessions
        ├── zhiqiwen_messages
        ├── zhiqiwen_inputs
        ├── zhiqiwen_responses
        │     └── zhiqiwen_response_blocks
        │            └── zhiqiwen_citations
        └── zhiqiwen_followups
```

### 5.2 业务约束

1. 一个 `session` 归属于一个用户。
2. 一个 `response` 必须归属于一个 `session`。
3. 一个 `response_block` 必须归属于一个 `response`。
4. 一个 `citation` 必须归属于一个 `response_block`。
5. `followup` 必须显式指向它所追问的 `response_id`。

---

## 6. 业务表字段规范

### 6.1 `zhiqiwen_sessions`

建议建表口径：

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
    latest_response_id UUID,
    cover_export_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | UUID | 是 | 会话主键 |
| `user_id` | UUID | 是 | 归属用户 |
| `title` | TEXT | 是 | 会话标题，允许后续自动生成 |
| `subject` | TEXT | 是 | 固定为 `chinese` |
| `task_type` | TEXT | 是 | 默认任务类型 |
| `status` | TEXT | 是 | 会话状态 |
| `latest_question` | TEXT | 否 | 最近一次提问摘要 |
| `latest_response_summary` | TEXT | 否 | 最近一次回答摘要 |
| `latest_response_id` | UUID | 否 | 最近一次响应 |
| `cover_export_id` | UUID | 否 | 最近导出或分享封面 |
| `created_at` | TIMESTAMPTZ | 是 | 创建时间 |
| `updated_at` | TIMESTAMPTZ | 是 | 更新时间 |
| `deleted_at` | TIMESTAMPTZ | 否 | 软删时间 |

约束要求：

1. `subject` 首发固定为 `chinese`。
2. `task_type` 必须属于 `4.1` 定义的集合。
3. 删除会话采用软删，物理清理由后台任务处理。

### 6.2 `zhiqiwen_messages`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqiwen_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    task_type TEXT NOT NULL,
    content TEXT NOT NULL,
    source_input_id UUID,
    parent_message_id UUID,
    client_request_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `role` | `user/assistant/system` |
| `task_type` | 当前消息所属任务类型 |
| `content` | 原始消息文本 |
| `source_input_id` | 指向标准化输入快照 |
| `parent_message_id` | 追问时指向被追问消息 |
| `client_request_id` | 前端幂等与日志追踪 |

约束要求：

1. 用户提问消息统一写为 `role=user`。
2. 系统生成的辅助提示可写为 `role=system`。
3. 每个主问答至少落两条消息：用户消息和回答消息。

### 6.3 `zhiqiwen_inputs`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_inputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqiwen_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL,
    task_type TEXT NOT NULL,
    raw_text TEXT,
    normalized_text TEXT NOT NULL DEFAULT '',
    ocr_text TEXT,
    image_asset_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    prompt_context JSONB NOT NULL DEFAULT '{}'::jsonb,
    parse_result JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `raw_text` | 用户原始输入文本 |
| `normalized_text` | 标准化后的文本 |
| `ocr_text` | OCR 提取文本 |
| `image_asset_ids` | 关联 `file_assets.id` 列表 |
| `prompt_context` | 附加上下文，如题目要求、年级、角色 |
| `parse_result` | 结构化解析结果快照 |

约束要求：

1. `source_type=image_ocr` 时，`ocr_text` 或 `image_asset_ids` 不可同时为空。
2. `normalized_text` 为模型调用的标准文本事实来源。
3. `parse_result` 至少需包含 `taskType` 和 `inputCompleteness`。

### 6.4 `zhiqiwen_responses`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqiwen_sessions(id) ON DELETE CASCADE,
    question_message_id UUID REFERENCES zhiqiwen_messages(id) ON DELETE SET NULL,
    answer_message_id UUID REFERENCES zhiqiwen_messages(id) ON DELETE SET NULL,
    input_id UUID REFERENCES zhiqiwen_inputs(id) ON DELETE SET NULL,
    protocol_version TEXT NOT NULL DEFAULT '1.0',
    subject TEXT NOT NULL DEFAULT 'chinese',
    task_type TEXT NOT NULL,
    risk_level TEXT NOT NULL DEFAULT 'normal',
    has_citations BOOLEAN NOT NULL DEFAULT false,
    has_summary BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'streaming',
    model_name TEXT,
    tokens_input INTEGER NOT NULL DEFAULT 0,
    tokens_output INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    error_code TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `question_message_id` | 对应用户提问消息 |
| `answer_message_id` | 对应回答消息 |
| `input_id` | 对应标准化输入 |
| `protocol_version` | 结构化输出协议版本 |
| `risk_level` | 风险等级 |
| `has_citations` | 是否有引用 |
| `has_summary` | 是否有总结 |
| `model_name` | 本次使用的模型名称 |
| `error_code/error_message` | 失败态记录 |
| `completed_at` | 完成时间 |

约束要求：

1. 响应开始时状态为 `streaming`，完成后置为 `completed`。
2. 阅读与古诗文任务若存在 `evidence_reference` block，则 `has_citations=true`。
3. `error_code` 仅在 `failed` 或 `cancelled` 状态下填写。

### 6.5 `zhiqiwen_response_blocks`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_response_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    response_id UUID NOT NULL REFERENCES zhiqiwen_responses(id) ON DELETE CASCADE,
    block_type TEXT NOT NULL,
    block_order INTEGER NOT NULL,
    title TEXT,
    status TEXT NOT NULL DEFAULT 'completed',
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    render_hints JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `block_type` | block 类型 |
| `block_order` | 顺序号，从 `1` 开始 |
| `status` | block 状态，首发只允许 `completed` |
| `content` | 结构化内容载荷 |
| `render_hints` | 前端渲染提示，如是否折叠、强调级别 |

约束要求：

1. 同一 `response_id` 下 `block_order` 不可重复。
2. `block_type` 必须属于 `4.7` 冻结集合。
3. `content` 必须通过服务端 schema 校验后方可入库。

### 6.6 `zhiqiwen_citations`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_citations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    response_block_id UUID NOT NULL REFERENCES zhiqiwen_response_blocks(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL DEFAULT 'input_text',
    paragraph_index INTEGER NOT NULL,
    sentence_index INTEGER,
    excerpt TEXT NOT NULL,
    label TEXT,
    anchor_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `paragraph_index` | 段落索引，从 `0` 开始 |
| `sentence_index` | 句子索引，从 `0` 开始，可为空 |
| `excerpt` | 引用的短文本 |
| `label` | 如“第 2 段关键句” |
| `anchor_key` | 前端高亮锚点主键 |

约束要求：

1. `evidence_reference` block 至少要存在一条 citation。
2. `excerpt` 必须是 `normalized_text` 或 `ocr_text` 的子串或可信裁剪片段。
3. `anchor_key` 规则统一为 `p{paragraphIndex}-s{sentenceIndex?}`。

### 6.7 `zhiqiwen_followups`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_followups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES zhiqiwen_sessions(id) ON DELETE CASCADE,
    source_response_id UUID NOT NULL REFERENCES zhiqiwen_responses(id) ON DELETE CASCADE,
    instruction TEXT NOT NULL,
    intent TEXT,
    followup_message_id UUID,
    followup_response_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `source_response_id` | 被追问的响应 |
| `instruction` | 追问内容 |
| `intent` | 追问意图，如 `expand`、`rewrite`、`outline` |
| `followup_message_id` | 追问消息 |
| `followup_response_id` | 追问结果 |

### 6.8 `zhiqiwen_template_profiles`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_template_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_type TEXT NOT NULL,
    template_key TEXT NOT NULL,
    name TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT '1.0',
    is_active BOOLEAN NOT NULL DEFAULT true,
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 6.9 `zhiqiwen_review_cases`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_review_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    session_id UUID REFERENCES zhiqiwen_sessions(id) ON DELETE SET NULL,
    response_id UUID REFERENCES zhiqiwen_responses(id) ON DELETE SET NULL,
    task_type TEXT NOT NULL,
    title TEXT NOT NULL,
    grade_tag TEXT,
    topic_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'draft',
    reviewer_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 6.10 `zhiqiwen_quality_reports`

建议建表口径：

```sql
CREATE TABLE zhiqiwen_quality_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    response_id UUID NOT NULL REFERENCES zhiqiwen_responses(id) ON DELETE CASCADE,
    risk_level TEXT NOT NULL DEFAULT 'normal',
    issue_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    report JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 7. JSON 字段口径

### 7.1 `zhiqiwen_inputs.parse_result`

最小结构：

```json
{
  "taskType": "modern_reading",
  "inputCompleteness": "complete",
  "segments": [],
  "questionStem": "",
  "constraints": [],
  "detectedGrade": null
}
```

### 7.2 `zhiqiwen_response_blocks.content`

不同 block 允许不同 payload，但统一要求以下原则：

1. 必须是对象，不允许存纯字符串。
2. 必须保留主展示字段，如 `text`、`points`、`outline`、`translation`。
3. 面向导出与渲染的字段要稳定命名，不在前端动态猜测。

建议基础骨架：

```json
{
  "text": "string",
  "points": [],
  "citations": [],
  "extra": {}
}
```

### 7.3 `zhiqiwen_response_blocks.render_hints`

建议骨架：

```json
{
  "tone": "normal",
  "emphasis": "medium",
  "defaultExpanded": true,
  "audience": "student"
}
```

### 7.4 `zhiqiwen_quality_reports.report`

建议骨架：

```json
{
  "missingCitations": false,
  "missingSummary": false,
  "styleWarnings": [],
  "riskNotices": []
}
```

---

## 8. 对象存储目录冻结

### 8.1 目录结构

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

### 8.2 目录用途

| 目录 | 用途 | 生命周期 |
| --- | --- | --- |
| `reading-images/` | 阅读题截图、试卷图、阅读材料原图 | 按业务保留 |
| `essay-drafts/` | 作文草稿图、批改前素材 | 按业务保留 |
| `share-covers/` | 分享封面、摘要封面图 | 按分享策略保留 |
| `html-exports/` | HTML 导出产物与分享静态页 | 按导出/分享策略保留 |
| `temp/` | OCR 中间文件、截图中间态、未确认导出 | 自动回收 |

### 8.3 路径命名规则

建议对象 key 规则：

```text
/{env}/zhiqiwen/{dir}/{yyyy}/{mm}/{dd}/{ownerId}/{uuid}-{slug}.{ext}
```

示例：

```text
/prod/zhiqiwen/reading-images/2026/06/25/user_123/6f8c...-reading-001.png
```

### 8.4 对象存储使用规则

1. 上传原图只允许进入 `reading-images/` 或 `essay-drafts/`。
2. 导出 HTML 只允许写入 `html-exports/`。
3. 中间态文件统一进入 `temp/`，不得混入业务长期目录。
4. 分享封面与导出封面图区分 `share-covers/` 和 `shared/exports/` 的业务语义。

### 8.5 生命周期策略

| 目录 | 回收策略 |
| --- | --- |
| `temp/` | 7 天自动回收 |
| `html-exports/` | 默认长期保留，撤销分享后可异步清理 |
| `reading-images/` | 跟随业务记录，软删后异步归档或清理 |
| `essay-drafts/` | 跟随业务记录，支持手动删除 |
| `share-covers/` | 跟随分享产物状态 |

### 8.6 ACL 与访问策略

1. 原始上传文件默认私有。
2. 分享页所需静态资源可通过受控 URL 或站点分发层的受限 CDN 能力访问。
3. `temp/` 目录不得暴露公开访问。
4. 文件删除必须先校验业务归属，再执行对象删除。

---

## 9. `file_assets` 与资源挂载口径

### 9.1 `file_assets` 必填元信息

所有由 `zhiqiwen` 生成或上传的文件资产，都必须写入以下元信息：

| 字段 | 口径 |
| --- | --- |
| `biz_module` | 固定为 `zhiqiwen` 或其子模块值，如 `zhiqiwen.ask`、`zhiqiwen.export` |
| `owner_type` | `user` / `session` / `response` / `export` |
| `owner_id` | 资源归属实体主键 |
| `storage_provider` | `aliyun_oss` / `cloudbase` / 统一适配层枚举值 |
| `bucket_key` | 对象存储 key |
| `mime_type` | 文件 MIME |
| `size_bytes` | 文件大小 |
| `visibility` | `private/token_protected/public_readonly` |

### 9.2 业务挂载规则

1. 输入图片默认挂载到 `zhiqiwen_inputs`。
2. 分享封面、导出文件默认挂载到 `export_products`。
3. 如需把文件与回答块关联，统一使用 `resource_attachments`，避免给 `response_blocks` 增加过多文件字段。

---

## 10. 索引与查询口径

### 10.1 业务索引

- `zhiqiwen_sessions`: `(user_id, updated_at desc)`
- `zhiqiwen_messages`: `(session_id, created_at)`
- `zhiqiwen_inputs`: `(session_id, created_at)`
- `zhiqiwen_responses`: `(session_id, created_at)`
- `zhiqiwen_response_blocks`: `(response_id, block_order)`
- `zhiqiwen_citations`: `(response_block_id, paragraph_index, sentence_index)`
- `zhiqiwen_followups`: `(session_id, created_at)`
- `zhiqiwen_template_profiles`: `(task_type, is_active, updated_at desc)`
- `zhiqiwen_review_cases`: `(task_type, created_at desc)`
- `zhiqiwen_quality_reports`: `(response_id, created_at desc)`

### 10.2 推荐补充索引

若实际查询频繁，允许增加以下索引：

- `zhiqiwen_sessions(user_id, task_type, updated_at desc)`
- `zhiqiwen_responses(session_id, status, created_at desc)`
- `zhiqiwen_review_cases(owner_user_id, status, created_at desc)`
- `file_assets(biz_module, owner_id, created_at desc)`

---

## 11. 迁移顺序冻结

### 11.1 执行顺序

1. 准备共享连接、管理员连接串与迁移执行上下文。
2. 确认共享表已可访问：`user_profiles`、`file_assets`、`export_products`、`audit_logs`。
3. 创建 `zhiqiwen_sessions`。
4. 创建 `zhiqiwen_messages`。
5. 创建 `zhiqiwen_inputs`。
6. 创建 `zhiqiwen_responses`。
7. 创建 `zhiqiwen_response_blocks`。
8. 创建 `zhiqiwen_citations`。
9. 创建 `zhiqiwen_followups`。
10. 创建 `zhiqiwen_template_profiles`、`zhiqiwen_review_cases`、`zhiqiwen_quality_reports`。
11. 建立索引、唯一约束和默认值。
12. 补充初始化模板数据。

### 11.2 迁移文件建议命名

```text
0001_create_zhiqiwen_sessions.sql
0002_create_zhiqiwen_messages.sql
0003_create_zhiqiwen_inputs.sql
0004_create_zhiqiwen_responses.sql
0005_create_zhiqiwen_response_blocks.sql
0006_create_zhiqiwen_citations.sql
0007_create_zhiqiwen_followups.sql
0008_create_zhiqiwen_governance_tables.sql
0009_create_zhiqiwen_indexes.sql
0010_seed_zhiqiwen_template_profiles.sql
```

### 11.3 回滚原则

1. 禁止直接删除共享表。
2. 回滚优先撤销业务索引和种子数据，再撤业务表。
3. 已入库且被导出或分享引用的数据，不允许直接物理删除，优先软删和禁用。

---

## 12. 数据校验与验收口径

### 12.1 建表验收

- 所有表名、字段名、枚举值与本文件一致。
- 外键方向正确，无跨层错误引用。
- 默认值、空值策略、软删策略明确。

### 12.2 数据链路验收

- 提问后可形成完整的 `session -> message -> input -> response -> block -> citation` 链路。
- 追问后可形成 `source_response_id -> followup_response_id` 关系。
- 图片上传后可在 `file_assets` 查到对象存储映射，并可关联到 `zhiqiwen_inputs`。

### 12.3 文件链路验收

- 上传成功后对象存在且 `file_assets` 记录齐全。
- 分享撤销后，相关受控访问能力失效。
- `temp/` 生命周期策略生效。

---

## 13. 第一阶段结论

- 共享表与 `zhiqiwen_*` 业务表边界已冻结。
- 枚举值、字段口径、对象存储目录、生命周期和迁移顺序已冻结。
- 第二阶段可直接据此编写 `zhiqiwen` 业务迁移脚本、仓储层 schema 和对象存储接入代码。
