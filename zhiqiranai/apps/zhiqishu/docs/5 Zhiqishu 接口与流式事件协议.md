# Zhiqishu 接口与流式事件协议

## 1. 目标

冻结知其数第一阶段的接口命名、职责边界、SSE 事件语义和旧 MVP 兼容策略，作为 P1-06 的执行口径。

## 2. 接口清单冻结

| 分类 | 接口                                     | 说明                     |
| ---- | ---------------------------------------- | ------------------------ |
| 认证 | `GET /api/auth/session`                  | 查询当前会话             |
| 认证 | `POST /api/auth/login`                   | 登录                     |
| 认证 | `POST /api/auth/logout`                  | 登出                     |
| 用户 | `GET /api/users/me`                      | 获取当前用户资料与角色   |
| 会话 | `GET /api/zhiqishu/sessions`             | 会话列表                 |
| 会话 | `POST /api/zhiqishu/sessions`            | 创建会话                 |
| 会话 | `GET /api/zhiqishu/sessions/:id`         | 会话详情                 |
| 会话 | `DELETE /api/zhiqishu/sessions/:id`      | 删除会话                 |
| 问答 | `POST /api/zhiqishu/ask`                 | 同步问答或非流式调试入口 |
| 问答 | `POST /api/zhiqishu/ask/stream`          | 正式主链路 SSE 接口      |
| 问答 | `POST /api/zhiqishu/followup`            | 继续追问                 |
| 上传 | `POST /api/uploads/image`                | 图片上传与资产落库       |
| 导出 | `POST /api/zhiqishu/exports`             | 生成导出任务             |
| 分享 | `GET /api/zhiqishu/share/:id`            | 查看分享内容             |
| 动画 | `GET /api/zhiqishu/animations/templates` | 模板列表                 |
| 动画 | `POST /api/zhiqishu/animations/jobs`     | 创建动画任务             |
| 动画 | `GET /api/zhiqishu/animations/jobs/:id`  | 查询任务状态             |
| 资源 | `GET /api/zhiqishu/resources`            | 资源列表                 |
| 管理 | `GET /api/admin/zhiqishu/templates`      | 模板治理                 |
| 管理 | `GET /api/admin/zhiqishu/audit-logs`     | 审计日志                 |
| 管理 | `GET /api/admin/zhiqishu/jobs`           | 任务治理                 |

## 3. 问答主链路请求口径

### 3.1 `POST /api/zhiqishu/ask/stream`

请求体冻结为：

```json
{
  "sessionId": "uuid | null",
  "question": "string",
  "mode": "text_plus | animation",
  "subject": "math",
  "features": ["geogebra", "chart", "illustration"],
  "images": [
    {
      "fileAssetId": "uuid",
      "url": "https://..."
    }
  ],
  "clientRequestId": "string"
}
```

规则：

1. 未登录不可调用。
2. 若 `sessionId` 为空，服务端先创建会话。
3. `images` 只接受已完成上传并写入 `file_assets` 的资产引用。
4. 服务端统一写审计字段：`requestId`、`userId`、`bizModule=zhiqishu.ask`。

### 3.2 `POST /api/zhiqishu/followup`

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "instruction": "换一种方法 / 展开这一步 / 给我画图说明"
}
```

## 4. 回答数据口径

### 4.1 非流式返回骨架

```json
{
  "sessionId": "uuid",
  "responseId": "uuid",
  "status": "completed",
  "blocks": [],
  "summary": {
    "hasVerification": true,
    "hasSummary": true
  }
}
```

### 4.2 block 数据骨架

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

## 5. SSE 事件冻结

### 5.1 正式版事件名

- `session.created`
- `message.accepted`
- `stage.changed`
- `block.delta`
- `block.completed`
- `validation.reported`
- `response.completed`
- `response.failed`

### 5.2 事件语义

| 事件                  | 说明              | 最小载荷                             |
| --------------------- | ----------------- | ------------------------------------ |
| `session.created`     | 会话已创建        | `sessionId`                          |
| `message.accepted`    | 问题消息已入链路  | `messageId`、`sessionId`             |
| `stage.changed`       | 执行阶段切换      | `stage`、`message`                   |
| `block.delta`         | block 增量输出    | `responseId`、`blockId`、`delta`     |
| `block.completed`     | 单个 block 已完成 | `responseId`、`block`                |
| `validation.reported` | 验证报告已生成    | `responseId`、`report`               |
| `response.completed`  | 全部回答完成      | `responseId`、`stats`                |
| `response.failed`     | 回答失败          | `responseId`、`errorCode`、`message` |

### 5.3 事件样例

```text
event: block.completed
data: {"responseId":"resp_123","block":{"blockType":"summary","title":"方法总结"}}
```

## 6. 鉴权与审计要求

1. 认证、问答、上传、导出、动画、资源、管理接口全部要求登录态。
2. 管理接口额外要求 `admin` 角色或后端管理员上下文。
3. 所有写操作必须记录 `requestId`、`userId`、`bizModule`、`action`。
4. 资源访问必须做所有权校验，禁止跨用户访问会话、导出和图片资产。

## 7. 第一阶段结论

- 接口命名与职责已冻结。
- 正式版 SSE 事件集合已冻结。
- 旧 MVP 事件只作为迁移兼容来源，第二阶段开始以前端新事件名为准。
