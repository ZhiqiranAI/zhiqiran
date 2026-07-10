# Zhiqishu 接口与流式协议

## 1. 文档目标

本文件用于冻结知其数在统一后端工程中的接口命名、职责边界、请求体结构、响应体结构、SSE 事件语义、错误码与鉴权审计要求，作为前端、服务端、测试联调的唯一执行口径。

适用范围：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api`
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu`
- `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared`

关联文档：

- 后端工程实施口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/1 API 统一后端工程开发方案.md`
- 统一认证方案：`/Users/anray/Documents/project/zhiqiran/zhiqirancom/apps/api/docs/1 统一认证与多域名 SSO 设计方案.md`
- 业务架构口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/2 Zhiqishu 技术方案.md`
- 数据与对象存储口径：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/4 Zhiqishu 数据与对象存储口径.md`

---

## 2. 接口设计原则

1. 所有业务接口统一挂在 `/api` 下。
2. 业务前缀统一为 `/api/zhiqishu`。
3. 主问答走 SSE 流式接口，结构化结果以 block 为单位逐步返回。
4. 所有写接口必须登录，且写入 `requestId`、`userId`、`bizModule`、`action`。
5. 数学图形、验证报告、动画任务、导出和资源沉淀都以结构化字段表达，不向前端暴露内部执行细节。
6. 前端不得依赖历史 MVP 事件名，只消费本文件冻结的正式版事件名。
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
| 会话 | `GET /api/zhiqishu/sessions`        | 查询会话列表         |
| 会话 | `POST /api/zhiqishu/sessions`       | 创建会话             |
| 会话 | `GET /api/zhiqishu/sessions/:id`    | 查询会话详情         |
| 会话 | `DELETE /api/zhiqishu/sessions/:id` | 删除会话             |
| 问答 | `POST /api/zhiqishu/ask`            | 非流式问答或调试入口 |
| 问答 | `POST /api/zhiqishu/ask/stream`     | 正式主链路 SSE 接口  |
| 问答 | `POST /api/zhiqishu/followup`       | 基于已有回答继续追问 |

### 3.3 上传、导出、分享与资源

| 分类 | 接口                                  | 说明               |
| ---- | ------------------------------------- | ------------------ |
| 上传 | `POST /api/uploads/image`             | 图片上传与资产落库 |
| 导出 | `POST /api/zhiqishu/exports`          | 创建导出任务       |
| 导出 | `GET /api/zhiqishu/exports/:id`       | 查询导出结果       |
| 分享 | `GET /api/zhiqishu/share/:id`         | 查看分享内容       |
| 分享 | `POST /api/zhiqishu/share/:id/revoke` | 撤销分享           |
| 资源 | `GET /api/zhiqishu/resources`         | 查询资源列表       |

### 3.4 动画与管理接口

| 分类 | 接口                                     | 说明             |
| ---- | ---------------------------------------- | ---------------- |
| 动画 | `GET /api/zhiqishu/animations/templates` | 动画模板列表     |
| 动画 | `POST /api/zhiqishu/animations/jobs`     | 创建动画任务     |
| 动画 | `GET /api/zhiqishu/animations/jobs/:id`  | 查询动画任务状态 |
| 管理 | `GET /api/admin/zhiqishu/templates`      | 模板治理列表     |
| 管理 | `GET /api/admin/zhiqishu/audit-logs`     | 审计日志查看     |
| 管理 | `GET /api/admin/zhiqishu/jobs`           | 后台任务治理     |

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
    "code": "ZQS_AUTH_REQUIRED",
    "message": "请先登录后再继续使用知其数。",
    "details": {
      "loginUrl": "https://auth.zhiqiran.ai/login",
      "returnTo": "https://shu.zhiqiran.ai/...",
      "authProvider": "zhiqiran_sso"
    }
  }
}
```

### 4.3 错误对象结构

错误对象冻结为：

```json
{
  "code": "ZQS_XXXX",
  "message": "string",
  "details": {}
}
```

---

## 5. 主问答与追问接口

### 5.0 认证前置条件与登录跳转约束

以下前置条件适用于 `ask`、`ask/stream`、`followup`、会话、上传、导出、分享撤销、资源、动画与管理接口：

1. 浏览器调用前必须已通过 `auth.zhiqiran.ai` 完成本地主域会话建立。
2. `auth.zhiqiran.ai` 是 `zhiqiran.ai` 域会话网关，真正的全局统一认证中心位于 `https://auth.zhiqiranai.com`。
3. 若浏览器无本地会话、会话已过期、中心会话已撤销或账号状态无效，接口统一返回 `401`，前端不得自行拼装第三方认证流程。
4. 前端收到 `401 + ZQS_AUTH_REQUIRED` 或 `ZQS_AUTH_SESSION_EXPIRED` 后，统一跳转：

```text
https://auth.zhiqiran.ai/login?returnTo=当前完整 URL
```

5. `returnTo` 必须使用当前页面完整 URL，并保持与统一认证中心白名单约束一致。
6. 浏览器侧不得在 `localStorage`、`sessionStorage`、URL 参数中持久化 access token、refresh token 或 id token。

### 5.1 `POST /api/zhiqishu/ask/stream`

用途：

- 正式主问答入口
- 支持文本题、图片题、图形辅助与动画入口的统一输出
- 使用 `text/event-stream` 持续推送结构化结果

请求体冻结为：

```json
{
  "sessionId": "uuid | null",
  "question": "已知二次函数 y=ax^2+bx+c，求顶点坐标",
  "mode": "text_plus",
  "subject": "math",
  "features": ["geogebra", "chart", "illustration"],
  "images": [
    {
      "fileAssetId": "uuid",
      "url": "https://..."
    }
  ],
  "options": {
    "audience": "student",
    "needVerification": true,
    "needSummary": true,
    "preferVisualization": true
  },
  "clientRequestId": "cli_xxx",
  "meta": {
    "grade": "junior",
    "from": "web"
  }
}
```

字段说明：

| 字段                          | 必填 | 说明                                       |
| ----------------------------- | ---- | ------------------------------------------ |
| `sessionId`                   | 否   | 为空时服务端自动创建会话                   |
| `question`                    | 是   | 用户问题                                   |
| `mode`                        | 是   | `text_plus` 或 `animation`                 |
| `subject`                     | 是   | 固定为 `math`                              |
| `features`                    | 否   | 期望能力，如 `geogebra/chart/illustration` |
| `images`                      | 否   | 已上传的图片资产引用                       |
| `options.audience`            | 否   | `student/parent/teacher`                   |
| `options.needVerification`    | 否   | 是否强制输出验证过程                       |
| `options.needSummary`         | 否   | 是否输出方法总结                           |
| `options.preferVisualization` | 否   | 是否优先使用图形化表达                     |
| `clientRequestId`             | 建议 | 客户端幂等与追踪                           |
| `meta`                        | 否   | 额外上下文                                 |

校验规则：

1. `question` 不能为空。
2. `mode` 必须属于冻结集合。
3. `images` 中每个元素必须引用已写入 `file_assets` 的资产。
4. `features` 仅允许来自正式能力枚举。
5. `mode=animation` 时，若无法直接生成动画结果，允许降级为 `animation_entry` block。

### 5.2 `POST /api/zhiqishu/ask`

用途：

- 本地调试
- 管理端非流式校验
- 某些后台任务回放

请求体与 `ask/stream` 保持一致，但返回一次性 JSON 结果，不对前端首发主界面开放。

### 5.3 `POST /api/zhiqishu/followup`

请求体冻结为：

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "instruction": "换一种方法并补充图像说明",
  "intent": "alternative_method",
  "options": {
    "preferVisualization": true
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
| `options`     | 否   | 追问偏好     |

校验规则：

1. `responseId` 必须归属 `sessionId`。
2. 调用人必须拥有该会话。
3. 追问不能绕开已有上下文直接访问其他用户数据。

---

## 6. 会话接口口径

### 6.1 `GET /api/zhiqishu/sessions`

查询参数建议：

| 参数       | 说明                 |
| ---------- | -------------------- |
| `page`     | 页码，从 `1` 开始    |
| `pageSize` | 每页条数，默认 `20`  |
| `mode`     | 按模式筛选           |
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
        "title": "二次函数顶点问题",
        "mode": "text_plus",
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

### 6.2 `POST /api/zhiqishu/sessions`

请求体：

```json
{
  "title": "新的数学任务",
  "mode": "text_plus"
}
```

规则：

1. 若未传 `title`，服务端可写默认值。
2. `mode` 用于设置默认工作模式。

### 6.3 `GET /api/zhiqishu/sessions/:id`

返回内容至少包含：

- 会话基础信息
- 消息列表
- 最新输入快照
- 最新响应及其 blocks
- 最新 validation report

### 6.4 `DELETE /api/zhiqishu/sessions/:id`

规则：

1. 首发采用软删，不立即物理删除。
2. 删除后前台列表默认不可见。

---

## 7. 上传、导出、分享、资源与动画接口

### 7.1 `POST /api/uploads/image`

用途：

- 上传题图
- 上传草稿图
- 上传图形辅助素材

请求格式：

- `multipart/form-data`

字段建议：

| 字段        | 必填 | 说明                                   |
| ----------- | ---- | -------------------------------------- |
| `file`      | 是   | 图片文件                               |
| `bizModule` | 是   | `zhiqishu.ask` 或 `zhiqishu.animation` |
| `ownerType` | 是   | `user` / `session`                     |
| `ownerId`   | 是   | 归属实体                               |
| `scene`     | 是   | `question_image` / `render_snapshot`   |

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

### 7.2 `POST /api/zhiqishu/exports`

请求体冻结为：

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "exportType": "pdf",
  "audience": "teacher",
  "title": "函数图像讲解导出"
}
```

### 7.3 `GET /api/zhiqishu/exports/:id`

返回内容至少包含：

- `exportId`
- `status`
- `downloadUrl`
- `shareId`
- `createdAt`

### 7.4 `GET /api/zhiqishu/share/:id`

返回内容面向只读分享页，必须经过视图裁剪，不直接暴露内部数据库字段。

### 7.5 `POST /api/zhiqishu/share/:id/revoke`

规则：

1. 仅所有者或管理员可撤销。
2. 撤销后历史链接应失效。

### 7.6 `GET /api/zhiqishu/resources`

查询参数建议：

- `keyword`
- `grade`
- `knowledgePoint`
- `resourceType`
- `creatorId`

返回内容至少包含：

- `resourceId`
- `title`
- `resourceType`
- `tags`
- `createdAt`

### 7.7 动画接口

`GET /api/zhiqishu/animations/templates`

- 返回模板列表、适用题型、知识点范围与状态。

`POST /api/zhiqishu/animations/jobs`

请求体示例：

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "templateId": "uuid",
  "templateParams": {
    "focus": "vertex"
  }
}
```

`GET /api/zhiqishu/animations/jobs/:id`

- 返回 `jobId`、`status`、`progress`、`outputFileAssetId`、`resultUrl`。

---

## 8. 管理接口口径

### 8.1 模板治理

- `GET /api/admin/zhiqishu/templates`

最小返回字段：

- `templateId`
- `taskType`
- `templateKey`
- `version`
- `isActive`

### 8.2 审计日志

- `GET /api/admin/zhiqishu/audit-logs`

最小筛选字段：

- `action`
- `bizModule`
- `userId`
- `requestId`
- `createdAt`

### 8.3 任务治理

- `GET /api/admin/zhiqishu/jobs`

最小返回字段：

- `jobId`
- `jobType`
- `status`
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
    "mode": "text_plus",
    "blocks": [],
    "validationReport": null,
    "summary": {
      "hasVerification": true,
      "hasSummary": true
    }
  },
  "error": null
}
```

### 9.2 block 数据骨架

```json
{
  "id": "uuid",
  "blockType": "problem_understanding",
  "blockOrder": 1,
  "title": "题目理解",
  "content": {},
  "renderHints": {},
  "status": "completed"
}
```

### 9.3 validation report 骨架

```json
{
  "reportId": "uuid",
  "ownerType": "response",
  "ownerId": "uuid",
  "status": "completed",
  "checks": [
    {
      "checkType": "substitution",
      "passed": true,
      "message": "代入结果成立"
    }
  ]
}
```

---

## 10. SSE 事件冻结

### 10.1 正式版事件名

- `session.created`
- `message.accepted`
- `stage.changed`
- `block.started`
- `block.delta`
- `block.completed`
- `validation.reported`
- `animation.suggested`
- `response.completed`
- `response.failed`

### 10.2 事件最小载荷

| 事件                  | 说明            | 最小载荷                                           |
| --------------------- | --------------- | -------------------------------------------------- |
| `session.created`     | 会话已创建      | `sessionId`                                        |
| `message.accepted`    | 提问消息已写入  | `messageId`、`sessionId`                           |
| `stage.changed`       | 执行阶段切换    | `stage`、`message`                                 |
| `block.started`       | block 开始生成  | `responseId`、`blockId`、`blockType`、`blockOrder` |
| `block.delta`         | block 增量文本  | `responseId`、`blockId`、`delta`                   |
| `block.completed`     | 单个 block 完成 | `responseId`、`block`                              |
| `validation.reported` | 验证报告已生成  | `responseId`、`report`                             |
| `animation.suggested` | 可触发动画入口  | `responseId`、`templateId`、`label`                |
| `response.completed`  | 全部回答完成    | `responseId`、`stats`                              |
| `response.failed`     | 回答失败        | `responseId`、`errorCode`、`message`               |

### 10.3 阶段枚举建议

`stage.changed.stage` 冻结为：

- `accepted`
- `input_normalizing`
- `image_understanding`
- `planning`
- `reasoning`
- `validating`
- `persisting`
- `completed`

### 10.4 发送顺序要求

标准成功顺序：

1. `session.created` 或跳过
2. `message.accepted`
3. `stage.changed`
4. 多次 `block.started`
5. 多次 `block.delta`
6. 多次 `block.completed`
7. 可选 `validation.reported`
8. 可选 `animation.suggested`
9. `response.completed`

失败顺序要求：

1. 已创建 `responseId` 时，必须发送 `response.failed`
2. 失败后流结束

---

## 11. block 协议口径

### 11.1 通用结构

所有 `block.completed` 的 `block` 字段冻结为：

```json
{
  "id": "uuid",
  "blockType": "summary",
  "blockOrder": 5,
  "title": "方法总结",
  "content": {},
  "renderHints": {},
  "status": "completed"
}
```

### 11.2 首发 block 类型

- `problem_understanding`
- `strategy_analysis`
- `step_explanation`
- `verification`
- `summary`
- `geogebra`
- `chart`
- `illustration`
- `animation_entry`

### 11.3 特殊规则

1. 一次完整回答至少包含 `problem_understanding`、`step_explanation`、`summary`。
2. 若系统声明结果可靠，优先补充 `verification`。
3. 图形类 block 必须附带最小可渲染内容或安全降级说明。
4. `animation_entry` 只作为动画任务入口，不直接等价于视频结果。

---

## 12. 错误码冻结

### 12.1 通用错误码

| 错误码                     | 含义                       | HTTP 状态 |
| -------------------------- | -------------------------- | --------- |
| `ZQS_AUTH_REQUIRED`        | 未登录或未建立本地会话     | `401`     |
| `ZQS_AUTH_SESSION_EXPIRED` | 本地会话过期或中心会话失效 | `401`     |
| `ZQS_AUTH_ACCOUNT_INVALID` | 账号被锁定、禁用或未激活   | `403`     |
| `ZQS_PERMISSION_DENIED`    | 无权限访问                 | `403`     |
| `ZQS_NOT_FOUND`            | 资源不存在                 | `404`     |
| `ZQS_INVALID_ARGUMENT`     | 参数不合法                 | `400`     |
| `ZQS_RATE_LIMITED`         | 请求过于频繁               | `429`     |
| `ZQS_INTERNAL_ERROR`       | 系统内部错误               | `500`     |

### 12.2 问答链路错误码

| 错误码                    | 含义               | HTTP 状态 |
| ------------------------- | ------------------ | --------- |
| `ZQS_ASK_EMPTY_INPUT`     | 输入为空           | `400`     |
| `ZQS_ASK_INVALID_MODE`    | 模式非法           | `400`     |
| `ZQS_ASK_ASSET_NOT_READY` | 图片资产未准备完成 | `400`     |
| `ZQS_ASK_RESPONSE_FAILED` | 模型生成失败       | `500`     |
| `ZQS_ASK_STREAM_BROKEN`   | SSE 链路中断       | `500`     |

### 12.3 上传与动画错误码

| 错误码                           | 含义           | HTTP 状态 |
| -------------------------------- | -------------- | --------- |
| `ZQS_UPLOAD_TYPE_UNSUPPORTED`    | 文件类型不支持 | `400`     |
| `ZQS_UPLOAD_TOO_LARGE`           | 文件过大       | `400`     |
| `ZQS_UPLOAD_FAILED`              | 上传失败       | `500`     |
| `ZQS_ANIMATION_TEMPLATE_INVALID` | 动画模板非法   | `400`     |
| `ZQS_ANIMATION_JOB_FAILED`       | 动画任务失败   | `500`     |

### 12.4 导出与分享错误码

| 错误码                    | 含义                 | HTTP 状态 |
| ------------------------- | -------------------- | --------- |
| `ZQS_EXPORT_NOT_FOUND`    | 导出任务不存在       | `404`     |
| `ZQS_EXPORT_NOT_OWNED`    | 导出任务不归当前用户 | `403`     |
| `ZQS_SHARE_REVOKED`       | 分享已撤销           | `410`     |
| `ZQS_SHARE_TOKEN_INVALID` | 分享令牌无效         | `403`     |

---

## 13. 鉴权、审计与幂等要求

### 13.1 鉴权要求

1. 认证、会话、问答、上传、导出、分享撤销、资源、动画、管理接口全部要求登录态。
2. 分享查看接口可根据 `visibility` 放宽为只读受控访问。
3. 管理接口必须要求 `teacher` 或 `admin`，其中审计日志建议只开放给 `admin`。
4. 浏览器端登录态只认 `.zhiqiran.ai` 域本地会话；若网关检测到会话缺失、会话过期或统一认证中心状态失效，必须返回标准 `401` 与认证错误码。
5. 当接口返回 `ZQS_AUTH_REQUIRED` 或 `ZQS_AUTH_SESSION_EXPIRED` 时，前端必须统一跳转 `https://auth.zhiqiran.ai/login?returnTo=当前URL`，而不是留在业务页自行提示用户手动刷新 Cookie。

### 13.2 审计要求

所有写操作必须记录以下字段：

- `requestId`
- `userId`
- `bizModule`
- `action`
- `resourceType`
- `resourceId`

推荐 `bizModule`：

- `zhiqishu.ask`
- `zhiqishu.followup`
- `zhiqishu.upload`
- `zhiqishu.export`
- `zhiqishu.share`
- `zhiqishu.animation`
- `zhiqishu.admin`

### 13.3 幂等要求

1. `ask/stream`、上传、动画任务创建接口建议支持 `clientRequestId`。
2. 若相同 `clientRequestId` 在短时间内重复请求，服务端可直接返回已创建资源或拒绝重复创建。
3. 导出任务建议按 `responseId + exportType + audience` 去重。

---

## 14. 调用流程

### 14.1 主问答流

1. 客户端先确保已拿到由 `auth.zhiqiran.ai` 建立的 `.zhiqiran.ai` 本地主域会话。
2. 如有图片，先调用 `POST /api/uploads/image` 完成资产落库。
3. 客户端调用 `POST /api/zhiqishu/ask/stream` 发起主问答。
4. 服务端按 `session.created -> message.accepted -> stage.changed -> block.* -> validation.reported -> response.completed` 输出事件流。
5. 前端以 `block.completed` 作为最终展示与落盘事实，`block.delta` 只用于增量体验。

### 14.0 未登录跳转流

1. 用户访问 `shu.zhiqiran.ai` 受保护页面或调用受保护接口。
2. 若本地会话不存在、已过期或中心会话已撤销，业务接口返回 `401`。
3. 错误体中必须带 `ZQS_AUTH_REQUIRED` 或 `ZQS_AUTH_SESSION_EXPIRED`。
4. 前端统一跳转 `https://auth.zhiqiran.ai/login?returnTo=当前完整 URL`。
5. `auth.zhiqiran.ai` 再将浏览器重定向到 `https://auth.zhiqiranai.com/oauth2/authorize` 完成跨主域统一认证。

### 14.2 继续追问流

1. 客户端从最新回答中拿到 `sessionId` 与 `responseId`。
2. 调用 `POST /api/zhiqishu/followup` 发起追问。
3. 服务端校验会话归属、继承上下文并返回新的回答结果。

### 14.3 导出与分享流

1. 客户端对已有回答调用 `POST /api/zhiqishu/exports` 创建导出任务。
2. 通过 `GET /api/zhiqishu/exports/:id` 查询导出状态。
3. 如需外部访问，客户端使用返回的 `shareId` 打开分享页或执行撤销。

### 14.4 动画任务流

1. 客户端基于回答中的 `animation_entry` 或用户操作创建动画任务。
2. 调用 `POST /api/zhiqishu/animations/jobs` 创建任务。
3. 调用 `GET /api/zhiqishu/animations/jobs/:id` 轮询状态并获取结果地址。

---

## 15. 兼容与前端消费要求

### 15.1 兼容原则

1. 新前端只消费正式版事件名，不消费历史 MVP 事件名。
2. 若服务端底层仍存在旧事件源，必须在 BFF 层完成事件映射再输出。
3. `ask` 和 `ask/stream` 的核心数据结构必须一致，避免双协议。

### 15.2 前端消费要求

1. 前端必须消费 `session.created`、`message.accepted`、`block.delta`、`block.completed`、`validation.reported`、`response.completed`、`response.failed`。
2. 前端不得仅凭增量文本决定最终落盘内容，应以 `block.completed` 为最终事实。
3. 前端需支持图形类 block 的安全渲染与降级。
4. 前端需支持 `animation.suggested` 事件，用于提供动画任务入口。

---

## 16. 联调与验收口径

### 16.1 接口验收

- 所有接口路径、方法、请求体和返回体与本文件一致。
- 错误码可稳定复现，并与前端文案映射清晰。
- 会话、问答、追问、上传、导出、分享、动画和资源的所有权校验生效。

### 16.2 SSE 验收

- 可完整收到正式版事件集合。
- `block.delta` 与 `block.completed` 顺序一致，最终落盘内容正确。
- 失败态能稳定收到 `response.failed`。
- 前端可正确回填 `sessionId`、`messageId`、`responseId`。

### 16.3 首阶段结论

- 正式版接口命名、职责边界、请求结构和响应结构已冻结。
- SSE 事件集合、事件语义、错误码与鉴权审计要求已冻结。
- 后续代码实现与联调均以本文件为唯一协议真相源。
