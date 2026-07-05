# Zhiqishu 接口与流式事件协议

## 1. 迁移说明

自 `V1.1` 起，知其数的所有 API 接口定义、参数说明、请求响应格式、错误码规范、调用流程和 SSE 事件协议，统一迁移到统一后端工程文档维护：

- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/4 Zhiqishu 接口与流式协议.md`

本文件不再作为接口真相源，仅保留迁移说明与文档职责边界，避免业务文档与后端接口文档重复维护。

---

## 2. 迁移范围

以下内容已完整迁移至 `apps/api/docs`：

1. 认证、用户、会话、问答、上传、导出、分享、资源、动画、管理接口定义。
2. 请求头、请求体、响应包络、错误对象结构。
3. `ask/stream`、`followup`、`sessions`、`exports`、`share`、`resources`、`animations/jobs` 等接口字段口径。
4. SSE 事件名、最小载荷、发送顺序、失败语义。
5. 错误码、鉴权、审计、幂等与前端消费要求。
6. 联调流程与验收标准。

---

## 3. 文档职责边界

### 3.1 `zhiqishu/docs` 负责

1. PRD、架构方案、开发计划、数据与对象存储口径。
2. 业务能力、领域模型、模块拆分、实施路径。
3. 与接口相关的引用关系，而不是接口协议细节本身。

### 3.2 `apps/api/docs` 负责

1. 所有对外 API 契约。
2. 请求与响应模型。
3. SSE 事件协议与错误码。
4. 调用流程、鉴权规则与联调验收口径。

---

## 4. 统一引用关系

后续如需查阅知其数接口协议，请以以下文档为准：

- 接口真相源：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/4 Zhiqishu 接口与流式协议.md`
- 后端工程基线：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/1 API 统一后端工程开发方案.md`
- 统一认证与 SSO：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api/docs/3 统一认证与多子域 SSO 设计方案.md`
- 数据与对象存储：`/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/4 Zhiqishu 数据与对象存储口径.md`

---

## 5. 当前结论

1. 业务侧文档不再保留接口路径、参数表、错误码表和 SSE 事件表。
2. API 协议统一收口到 `apps/api/docs`，避免多份文档同时维护导致漂移。
3. 接口演进、联调和验收均以后端接口文档为唯一执行依据。
