# Zhiqiwen 接口与流式协议

## 1. 文档目标

本文件用于冻结知其文在统一后端工程中的接口命名、职责边界、请求体结构、响应体结构、SSE 事件语义、错误码与鉴权审计要求，作为前端、服务端、测试联调的唯一执行口径。

适用范围：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen`
- `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`

关联文档：

- 后端工程实施口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/1 API 统一后端工程开发方案.md`
- 业务架构口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen/docs/2 Zhiqiwen 技术方案.md`
- 数据与对象存储口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqiwen/docs/4 Zhiqiwen 数据与对象存储口径.md`
- 统一认证与多域名 SSO：`/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/docs/1 统一认证与多域名 SSO 设计方案.md`

---

## 2. 接口设计原则

1. 所有业务接口统一挂在 `/api` 下。
2. 业务前缀统一为 `/api/zhiqiwen`。
3. 主问答走 SSE 流式接口，结构化结果以 block 为单位逐步返回。
4. 所有写接口必须登录，且写入 `requestId`、`userId`、`bizModule`、`action`。
5. 所有返回结构都必须包含稳定的状态字段与可追踪的主键字段。
6. 前端不得依赖模型原始增量协议，只消费本文件冻结的正式版事件名。
7. 认证会话统一由知其然自主统一认证方案签发，接口层不绑定厂商专属 Auth 用户体系。
8. 浏览器侧业务请求优先通过 `auth.zhiqiran.ai` 建立的 `.zhiqiran.ai` HttpOnly 本地主域会话进行鉴权，不依赖前端持久化 Bearer Token。
9. 未登录、会话失效或中心会话撤销时，接口层必须返回稳定错误码，并给出统一登录入口信息，前端统一跳转到 `https://auth.zhiqiran.ai/login?returnTo=当前URL`。

---

## 3. 接口清单冻结

### 3.1 认证与用户

| 分类 | 接口                    | 说明                   |
| ---- | ----------------------- | ---------------------- |
| 认证 | `GET /api/auth/session` | 查询当前登录会话       |
| 认证 | `POST /api/auth/login`  | 登录入口或会话网关登录 |
| 认证 | `POST /api/auth/logout` | 登出                   |
| 用户 | `GET /api/users/me`     | 获取当前用户资料与角色 |

### 3.2 会话与问答

| 分类 | 接口                                | 说明                 |
| ---- | ----------------------------------- | -------------------- |
| 会话 | `GET /api/zhiqiwen/sessions`        | 查询会话列表         |
| 会话 | `POST /api/zhiqiwen/sessions`       | 创建会话             |
| 会话 | `GET /api/zhiqiwen/sessions/:id`    | 查询会话详情         |
| 会话 | `DELETE /api/zhiqiwen/sessions/:id` | 删除会话             |
| 问答 | `POST /api/zhiqiwen/ask`            | 非流式问答或调试入口 |
| 问答 | `POST /api/zhiqiwen/ask/stream`     | 正式主链路 SSE 接口  |
| 问答 | `POST /api/zhiqiwen/followup`       | 基于已有回答继续追问 |

### 3.3 上传、导出与分享

| 分类 | 接口                                  | 说明               |
| ---- | ------------------------------------- | ------------------ |
| 上传 | `POST /api/uploads/image`             | 图片上传与资产落库 |
| 导出 | `POST /api/zhiqiwen/exports`          | 创建导出任务       |
| 导出 | `GET /api/zhiqiwen/exports/:id`       | 查询导出结果       |
| 分享 | `GET /api/zhiqiwen/share/:id`         | 查看分享内容       |
| 分享 | `POST /api/zhiqiwen/share/:id/revoke` | 撤销分享           |

### 3.4 管理接口

| 分类 | 接口                                    | 说明           |
| ---- | --------------------------------------- | -------------- |
| 管理 | `GET /api/admin/zhiqiwen/templates`     | 模板列表       |
| 管理 | `POST /api/admin/zhiqiwen/templates`    | 新建或更新模板 |
| 管理 | `GET /api/admin/zhiqiwen/review-cases`  | 案例列表       |
| 管理 | `POST /api/admin/zhiqiwen/review-cases` | 创建案例       |
| 管理 | `GET /api/admin/zhiqiwen/audit-logs`    | 审计日志查看   |

---

## 4. 通用请求头与响应包络

### 4.1 通用请求头

所有非公开接口建议至少支持以下请求头：

| Header                | 是否必填 | 说明                                                                                 |
| --------------------- | -------- | ------------------------------------------------------------------------------------ |
| `Cookie`              | 是       | 浏览器主链路必须携带由 `auth.zhiqiran.ai` 建立的 `.zhiqiran.ai` HttpOnly 会话 Cookie |
| `Authorization`       | 否       | 仅限受控服务端调用或内部代理链路，不作为浏览器首选鉴权方式                           |
| `Content-Type`        | 是       | `application/json` 或 `multipart/form-data`                                          |
| `X-Client-Request-Id` | 建议     | 客户端幂等与排查标识                                                                 |
| `X-Request-Id`        | 可选     | 若客户端未传，服务端生成                                                             |

### 4.2 通用 JSON 响应包络

非 SSE 接口统一返回以下骨架：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {},
  "error": null
}
```

失败响应：

```json
{
  "success": false,
  "requestId": "req_xxx",
  "data": null,
  "error": {
    "code": "ZQW_AUTH_REQUIRED",
    "message": "请先登录后再继续使用知其文。",
    "details": {
      "loginUrl": "https://auth.zhiqiran.ai/login",
      "returnTo": "https://wen.zhiqiran.ai/...",
      "authProvider": "zhiqiran_sso"
    }
  }
}
```

### 4.3 错误对象结构

错误对象冻结为：

```json
{
  "code": "ZQW_XXXX",
  "message": "string",
  "details": {}
}
```

---

## 5. 主问答与追问接口

### 5.0 认证前置条件与登录跳转约束

以下前置条件适用于 `ask`、`ask/stream`、`followup`、会话、上传、导出、分享撤销与管理接口：

1. 浏览器调用前必须已通过 `auth.zhiqiran.ai` 完成本地主域会话建立。
2. `auth.zhiqiran.ai` 是 `zhiqiran.ai` 域会话网关，真正的全局统一认证中心位于 `https://auth.zhiqiranai.com`。
3. 若浏览器无本地会话、会话已过期、中心会话已撤销或账号状态无效，接口统一返回 `401`，前端不得自行拼装第三方认证流程。
4. 前端收到 `401 + ZQW_AUTH_REQUIRED` 或 `ZQW_AUTH_SESSION_EXPIRED` 后，统一跳转：

```text
https://auth.zhiqiran.ai/login?returnTo=当前完整 URL
```

5. `returnTo` 必须使用当前页面完整 URL，并保持与统一认证中心白名单约束一致。
6. 浏览器侧不得在 `localStorage`、`sessionStorage`、URL 参数中持久化 access token、refresh token 或 id token。

### 5.1 `POST /api/zhiqiwen/ask/stream`

用途：

- 正式主问答入口
- 支持文本问答、图文混合问答、四类任务统一入口
- 使用 `text/event-stream` 持续推送结构化结果

请求体冻结为：

```json
{
  "sessionId": "uuid | null",
  "taskType": "modern_reading",
  "question": "请分析这道阅读题",
  "sourceText": "原文与题干全文",
  "images": [
    {
      "fileAssetId": "uuid",
      "url": "https://..."
    }
  ],
  "options": {
    "audience": "student",
    "needStandardAnswer": true,
    "needCitations": true,
    "needSummary": true
  },
  "clientRequestId": "cli_xxx",
  "meta": {
    "grade": "junior",
    "from": "web"
  }
}
```

字段说明：

| 字段                         | 必填 | 说明                     |
| ---------------------------- | ---- | ------------------------ |
| `sessionId`                  | 否   | 为空时服务端自动创建会话 |
| `taskType`                   | 是   | 四类任务之一             |
| `question`                   | 是   | 用户问题                 |
| `sourceText`                 | 否   | 原文、题干、草稿等文本   |
| `images`                     | 否   | 已上传的图片资产引用     |
| `options.audience`           | 否   | `student/parent/teacher` |
| `options.needStandardAnswer` | 否   | 是否强制输出规范答案     |
| `options.needCitations`      | 否   | 是否尽量输出引用         |
| `options.needSummary`        | 否   | 是否输出方法总结         |
| `clientRequestId`            | 建议 | 客户端幂等与追踪         |
| `meta`                       | 否   | 额外上下文               |

校验规则：

1. `question` 不能为空。
2. `taskType` 必须属于冻结集合。
3. `sourceText` 与 `images` 至少要有一个存在。
4. `images` 中每个元素必须引用已写入 `file_assets` 的资产。
5. 高风险作文请求不报错，但会进入风控降级链路。

### 5.2 `POST /api/zhiqiwen/ask`

用途：

- 本地调试
- 管理端非流式校验
- 某些后台任务回放

请求体与 `ask/stream` 保持一致，但返回一次性 JSON 结果，不对前端首发主界面开放。

### 5.3 `POST /api/zhiqiwen/followup`

请求体冻结为：

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "instruction": "把答案压缩成 2 点",
  "intent": "compress_points",
  "options": {
    "audience": "student"
  }
}
```

字段说明：

| 字段          | 必填 | 说明         |
| ------------- | ---- | ------------ |
| `sessionId`   | 是   | 所属会话     |
| `responseId`  | 是   | 被追问的回答 |
| `instruction` | 是   | 追问内容     |
| `intent`      | 否   | 追问意图     |
| `options`     | 否   | 追问输出偏好 |

校验规则：

1. `responseId` 必须归属 `sessionId`。
2. 调用人必须拥有该会话。
3. `instruction` 长度需受限，避免超长注入。

---

## 6. 会话接口口径

### 6.1 `GET /api/zhiqiwen/sessions`

查询参数建议：

| 参数       | 说明                 |
| ---------- | -------------------- |
| `page`     | 页码，从 `1` 开始    |
| `pageSize` | 每页条数，默认 `20`  |
| `taskType` | 按任务类型筛选       |
| `keyword`  | 按标题或最近问题搜索 |

返回示例：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {
    "items": [
      {
        "sessionId": "uuid",
        "title": "现代文阅读 - 故乡",
        "taskType": "modern_reading",
        "updatedAt": "2026-06-25T10:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  },
  "error": null
}
```

### 6.2 `POST /api/zhiqiwen/sessions`

请求体：

```json
{
  "title": "新的语文任务",
  "taskType": "modern_reading"
}
```

规则：

1. 若未传 `title`，服务端可写默认值。
2. `taskType` 用于设置默认任务类型。

### 6.3 `GET /api/zhiqiwen/sessions/:id`

返回内容至少包含：

- 会话基础信息
- 消息列表
- 最新输入快照
- 最新响应及其 blocks
- 最新 citations

### 6.4 `DELETE /api/zhiqiwen/sessions/:id`

规则：

1. 首发采用软删，不立即物理删除。
2. 删除后前台列表默认不可见。

---

## 7. 上传、导出与分享接口

### 7.1 `POST /api/uploads/image`

用途：

- 上传阅读题截图
- 上传作文草稿图
- 上传阅读材料图

请求格式：

- `multipart/form-data`

字段建议：

| 字段        | 必填 | 说明                               |
| ----------- | ---- | ---------------------------------- |
| `file`      | 是   | 图片文件                           |
| `bizModule` | 是   | `zhiqiwen.ask` 或 `zhiqiwen.essay` |
| `ownerType` | 是   | `user` / `session`                 |
| `ownerId`   | 是   | 归属实体                           |
| `scene`     | 是   | `reading_image` / `essay_draft`    |

返回示例：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {
    "fileAssetId": "uuid",
    "url": "https://...",
    "mimeType": "image/png",
    "sizeBytes": 102400
  },
  "error": null
}
```

规则：

1. 上传成功后必须写对象存储与 `file_assets`。
2. 文件类型只允许图片格式。
3. 超出大小限制返回标准错误码。

### 7.2 `POST /api/zhiqiwen/exports`

请求体冻结为：

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "exportType": "pdf",
  "audience": "teacher",
  "title": "阅读讲解导出"
}
```

字段说明：

| 字段         | 必填 | 说明                              |
| ------------ | ---- | --------------------------------- |
| `sessionId`  | 是   | 所属会话                          |
| `responseId` | 是   | 导出目标回答                      |
| `exportType` | 是   | `markdown/pdf/image_summary/html` |
| `audience`   | 否   | `student/parent/teacher`          |
| `title`      | 否   | 导出标题                          |

返回示例：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {
    "exportId": "uuid",
    "status": "pending"
  },
  "error": null
}
```

### 7.3 `GET /api/zhiqiwen/exports/:id`

返回内容至少包含：

- `exportId`
- `status`
- `downloadUrl`
- `shareId`
- `createdAt`

### 7.4 `GET /api/zhiqiwen/share/:id`

返回内容面向只读分享页，必须经过视图裁剪，不直接暴露内部数据库字段。

建议返回结构：

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {
    "shareId": "uuid",
    "title": "古诗文讲解分享",
    "visibility": "token_protected",
    "audience": "parent",
    "summaryBlocks": []
  },
  "error": null
}
```

### 7.5 `POST /api/zhiqiwen/share/:id/revoke`

规则：

1. 仅所有者或管理员可撤销。
2. 撤销后历史链接应失效。

---

## 8. 管理接口口径

### 8.1 模板管理

- `GET /api/admin/zhiqiwen/templates`
- `POST /api/admin/zhiqiwen/templates`

最小返回字段：

- `templateId`
- `taskType`
- `templateKey`
- `version`
- `isActive`

### 8.2 案例管理

- `GET /api/admin/zhiqiwen/review-cases`
- `POST /api/admin/zhiqiwen/review-cases`

最小返回字段：

- `caseId`
- `title`
- `taskType`
- `status`
- `reviewedAt`

### 8.3 审计日志

- `GET /api/admin/zhiqiwen/audit-logs`

最小筛选字段：

- `action`
- `bizModule`
- `userId`
- `requestId`
- `createdAt`

---

## 9. 回答数据口径

### 9.1 非流式响应骨架

```json
{
  "success": true,
  "requestId": "req_xxx",
  "data": {
    "sessionId": "uuid",
    "responseId": "uuid",
    "status": "completed",
    "taskType": "modern_reading",
    "blocks": [],
    "summary": {
      "hasCitations": true,
      "hasSummary": true,
      "riskLevel": "normal"
    }
  },
  "error": null
}
```

### 9.2 block 数据骨架

```json
{
  "id": "uuid",
  "blockType": "task_understanding",
  "blockOrder": 1,
  "title": "题意理解",
  "content": {
    "text": "这道题主要在考查……"
  },
  "renderHints": {
    "defaultExpanded": true
  },
  "status": "completed"
}
```

### 9.3 citation 数据骨架

```json
{
  "citationId": "uuid",
  "sourceType": "input_text",
  "paragraphIndex": 1,
  "sentenceIndex": 0,
  "excerpt": "他停下脚步，看着远处的河面。",
  "label": "第 2 段关键句",
  "anchorKey": "p1-s0"
}
```

---

## 10. SSE 事件冻结

### 10.1 正式版事件名

- `session.created`
- `message.accepted`
- `input.parsed`
- `stage.changed`
- `response.started`
- `block.started`
- `block.delta`
- `citation.reported`
- `block.completed`
- `risk.notice`
- `response.completed`
- `response.failed`

### 10.2 事件最小载荷

| 事件                 | 说明               | 最小载荷                                           |
| -------------------- | ------------------ | -------------------------------------------------- |
| `session.created`    | 会话已创建         | `sessionId`                                        |
| `message.accepted`   | 提问消息已写入     | `messageId`、`sessionId`                           |
| `input.parsed`       | 输入已标准化与识别 | `inputId`、`taskType`、`sourceType`                |
| `stage.changed`      | 阶段切换           | `stage`、`message`                                 |
| `response.started`   | 响应已创建         | `responseId`、`taskType`                           |
| `block.started`      | block 开始生成     | `responseId`、`blockId`、`blockType`、`blockOrder` |
| `block.delta`        | block 增量文本     | `responseId`、`blockId`、`delta`                   |
| `citation.reported`  | 引用已识别         | `responseId`、`blockId`、`citation`                |
| `block.completed`    | 单个 block 完成    | `responseId`、`block`                              |
| `risk.notice`        | 风险提示           | `responseId`、`riskLevel`、`message`               |
| `response.completed` | 全部回答完成       | `responseId`、`stats`                              |
| `response.failed`    | 回答失败           | `responseId`、`errorCode`、`message`               |

### 10.3 阶段枚举建议

`stage.changed.stage` 冻结为：

- `accepted`
- `input_normalizing`
- `ocr_processing`
- `task_classifying`
- `teaching_generating`
- `citations_validating`
- `persisting`
- `completed`

### 10.4 发送顺序要求

标准成功顺序：

1. `session.created` 或跳过
2. `message.accepted`
3. `input.parsed`
4. `stage.changed`
5. `response.started`
6. 多次 `block.started`
7. 多次 `block.delta`
8. 零次或多次 `citation.reported`
9. 多次 `block.completed`
10. 可选 `risk.notice`
11. `response.completed`

失败顺序要求：

1. 已创建 `responseId` 时，必须发送 `response.failed`
2. 失败后流结束

### 10.5 事件样例

`session.created`

```text
event: session.created
data: {"sessionId":"sess_123"}
```

`block.delta`

```text
event: block.delta
data: {"responseId":"resp_123","blockId":"blk_001","delta":"这道题首先需要回到原文定位关键句。"}
```

`citation.reported`

```text
event: citation.reported
data: {"responseId":"resp_123","blockId":"blk_002","citation":{"citationId":"cit_001","paragraphIndex":1,"sentenceIndex":0,"excerpt":"他停下脚步，看着远处的河面。","anchorKey":"p1-s0"}}
```

`response.completed`

```text
event: response.completed
data: {"responseId":"resp_123","stats":{"tokensInput":1200,"tokensOutput":860,"durationMs":5400}}
```

---

## 11. block 协议口径

### 11.1 通用结构

所有 `block.completed` 的 `block` 字段冻结为：

```json
{
  "id": "uuid",
  "blockType": "standard_answer",
  "blockOrder": 4,
  "title": "规范答案",
  "content": {},
  "renderHints": {},
  "status": "completed"
}
```

### 11.2 各任务的最小 block 组合

| 任务类型            | 最小 block                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `modern_reading`    | `task_understanding`、`evidence_reference`、`analysis_explanation`、`standard_answer`、`method_summary`             |
| `classical_chinese` | `task_understanding`、`classical_notes` 或 `translation`、`technique_analysis`、`standard_answer`、`method_summary` |
| `essay_coaching`    | `essay_prompt_analysis`、`essay_outline`、`essay_paragraph_suggestion`、`expression_polish`                         |
| `language_training` | `task_understanding`、`analysis_explanation`、`standard_answer`、`mistake_alert`                                    |

### 11.3 特殊规则

1. 阅读与古诗文若返回 `evidence_reference`，必须伴随至少一个 `citation.reported` 或 block 内联 citation。
2. 高风险作文请求若被降级，必须出现 `risk.notice`，且 block 不得直接输出完整代写成文。
3. `blockOrder` 从 `1` 连续递增，前端不得自行重排。

---

## 12. 错误码冻结

### 12.1 通用错误码

| 错误码                     | 含义                       | HTTP 状态 |
| -------------------------- | -------------------------- | --------- |
| `ZQW_AUTH_REQUIRED`        | 未登录或未建立本地会话     | `401`     |
| `ZQW_AUTH_SESSION_EXPIRED` | 本地会话过期或中心会话失效 | `401`     |
| `ZQW_AUTH_ACCOUNT_INVALID` | 账号被锁定、禁用或未激活   | `403`     |
| `ZQW_PERMISSION_DENIED`    | 无权限访问                 | `403`     |
| `ZQW_NOT_FOUND`            | 资源不存在                 | `404`     |
| `ZQW_INVALID_ARGUMENT`     | 参数不合法                 | `400`     |
| `ZQW_RATE_LIMITED`         | 请求过于频繁               | `429`     |
| `ZQW_INTERNAL_ERROR`       | 系统内部错误               | `500`     |

### 12.2 问答链路错误码

| 错误码                      | 含义                 | HTTP 状态 |
| --------------------------- | -------------------- | --------- |
| `ZQW_ASK_EMPTY_INPUT`       | 输入为空             | `400`     |
| `ZQW_ASK_INVALID_TASK_TYPE` | 任务类型非法         | `400`     |
| `ZQW_ASK_ASSET_NOT_READY`   | 图片资产未准备完成   | `400`     |
| `ZQW_ASK_SOURCE_NOT_OWNED`  | 图片资产不归当前用户 | `403`     |
| `ZQW_ASK_RESPONSE_FAILED`   | 模型生成失败         | `500`     |
| `ZQW_ASK_STREAM_BROKEN`     | SSE 链路中断         | `500`     |

### 12.3 上传错误码

| 错误码                        | 含义           | HTTP 状态 |
| ----------------------------- | -------------- | --------- |
| `ZQW_UPLOAD_TYPE_UNSUPPORTED` | 文件类型不支持 | `400`     |
| `ZQW_UPLOAD_TOO_LARGE`        | 文件过大       | `400`     |
| `ZQW_UPLOAD_FAILED`           | 上传失败       | `500`     |

### 12.4 导出与分享错误码

| 错误码                    | 含义                 | HTTP 状态 |
| ------------------------- | -------------------- | --------- |
| `ZQW_EXPORT_NOT_FOUND`    | 导出任务不存在       | `404`     |
| `ZQW_EXPORT_NOT_OWNED`    | 导出任务不归当前用户 | `403`     |
| `ZQW_SHARE_REVOKED`       | 分享已撤销           | `410`     |
| `ZQW_SHARE_TOKEN_INVALID` | 分享令牌无效         | `403`     |

---

## 13. 鉴权、审计与幂等要求

### 13.1 鉴权要求

1. 认证、会话、问答、上传、导出、分享撤销、管理接口全部要求登录态。
2. 分享查看接口可根据 `visibility` 放宽为只读受控访问。
3. 管理接口必须要求 `teacher` 或 `admin`，其中审计日志建议只开放给 `admin`。
4. 浏览器端登录态只认 `.zhiqiran.ai` 域本地会话；若网关检测到会话缺失、会话过期或统一认证中心状态失效，必须返回标准 `401` 与认证错误码。
5. 当接口返回 `ZQW_AUTH_REQUIRED` 或 `ZQW_AUTH_SESSION_EXPIRED` 时，前端必须统一跳转 `https://auth.zhiqiran.ai/login?returnTo=当前URL`，而不是留在业务页自行提示用户手动刷新 Cookie。

### 13.2 审计要求

所有写操作必须记录以下字段：

- `requestId`
- `userId`
- `bizModule`
- `action`
- `resourceType`
- `resourceId`

推荐 `bizModule`：

- `zhiqiwen.ask`
- `zhiqiwen.followup`
- `zhiqiwen.upload`
- `zhiqiwen.export`
- `zhiqiwen.share`
- `zhiqiwen.admin`

### 13.3 幂等要求

1. `ask/stream` 与上传接口建议支持 `clientRequestId`。
2. 若相同 `clientRequestId` 在短时间内重复请求，服务端可直接返回已创建资源或拒绝重复创建。
3. 导出任务建议按 `responseId + exportType + audience` 进行去重判断。

---

## 14. 调用流程

### 14.1 主问答流

1. 客户端先确保已拿到由 `auth.zhiqiran.ai` 建立的 `.zhiqiran.ai` 本地主域会话。
2. 如有图片，先调用 `POST /api/uploads/image` 完成资产落库。
3. 客户端调用 `POST /api/zhiqiwen/ask/stream` 发起主问答。
4. 服务端按 `session.created -> message.accepted -> input.parsed -> response.started -> block.* -> response.completed` 输出事件流。
5. 前端以 `block.completed` 作为最终展示与落盘事实，`block.delta` 只用于增量体验。

### 14.0 未登录跳转流

1. 用户访问 `wen.zhiqiran.ai` 受保护页面或调用受保护接口。
2. 若本地会话不存在、已过期或中心会话已撤销，业务接口返回 `401`。
3. 错误体中必须带 `ZQW_AUTH_REQUIRED` 或 `ZQW_AUTH_SESSION_EXPIRED`。
4. 前端统一跳转 `https://auth.zhiqiran.ai/login?returnTo=当前完整 URL`。
5. `auth.zhiqiran.ai` 再将浏览器重定向到 `https://auth.zhiqiranai.com/oauth2/authorize` 完成跨主域统一认证。

### 14.2 继续追问流

1. 客户端从最新回答中拿到 `sessionId` 与 `responseId`。
2. 调用 `POST /api/zhiqiwen/followup` 发起追问。
3. 服务端校验会话归属、继承上下文并返回新的回答结果。

### 14.3 导出与分享流

1. 客户端对已有回答调用 `POST /api/zhiqiwen/exports` 创建导出任务。
2. 通过 `GET /api/zhiqiwen/exports/:id` 轮询或查询导出状态。
3. 如需外部访问，客户端使用返回的 `shareId` 打开分享页或执行撤销。

---

## 15. 兼容与前端消费要求

### 15.1 兼容原则

1. 新前端只消费正式版事件名，不消费历史 MVP 事件名。
2. 若服务端底层仍存在旧事件源，必须在 BFF 层完成事件映射再输出。
3. `ask` 和 `ask/stream` 的核心数据结构必须一致，避免双协议。

### 15.2 前端消费要求

1. 前端必须消费 `session.created`、`message.accepted`、`block.delta`、`block.completed`、`response.completed`、`response.failed`。
2. 前端不得仅凭增量文本决定最终落盘内容，应以 `block.completed` 为最终事实。
3. 前端需支持 `citation.reported` 事件，把引用和 block 建立关联。
4. 前端需支持 `risk.notice` 事件，用于显示作文代写降级、OCR 不确定性等提示。

---

## 16. 联调与验收口径

### 16.1 接口验收

- 所有接口路径、方法、请求体和返回体与本文件一致。
- 错误码可稳定复现，并与前端文案映射清晰。
- 会话、问答、追问、上传、导出、分享的所有权校验生效。

### 16.2 SSE 验收

- 可完整收到正式版事件集合。
- `block.delta` 与 `block.completed` 顺序一致，最终落盘内容正确。
- 失败态能稳定收到 `response.failed`。
- 前端可正确回填 `sessionId`、`messageId`、`responseId`。

### 16.3 首阶段结论

- 正式版接口命名、职责边界、请求结构和响应结构已冻结。
- SSE 事件集合、事件语义、错误码与鉴权审计要求已冻结。
- 第二阶段可直接根据本文件编写 handler、SSE client、Zod schema、测试用例和联调脚本。
