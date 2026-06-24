# Zhiqishu 开发计划

## 1. 计划定位

| 项目 | 内容 |
| --- | --- |
| 文档名称 | Zhiqishu 开发计划 |
| 版本 | V1.0 |
| 适用对象 | 产品、前端、服务端、数据平台、测试、运维、项目管理 |
| 执行目标 | 作为知其数正式版开发、排期、联调、验收的唯一执行底稿 |

本计划只保留团队执行所需信息：阶段、任务、依赖、交付、验收。

***

## 2. 项目目标

### 2.1 业务目标

- 学生完成“输入题目 -> 获取结构化讲解 -> 继续追问 -> 导出分享”闭环。
- 家长可查看分享结果并完成复盘查看。
- 教师可沉淀优质内容、检索资源并进行复用。
- 系统支持动画任务、资源沉淀和基础治理能力。

### 2.2 技术目标

- 在 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu` 内完成 TanStack SSR 正式版工程搭建。
- 复用 `/Users/anray/Documents/project/zhiqiran/zhiqiran-shared` 中的认证、数据、AI、上传、导出和可观测能力。
- 将旧 MVP `/Users/anray/Documents/project/zhiqiran/理科教育类AI项目` 中的多模态协议、渲染组件和 Agent 编排能力迁移到正式版架构。
- 建立数据库、对象存储、部署、灰度、回滚和验收闭环。

### 2.3 执行原则

- 先通主链路，再扩展模块。
- 先迁移协议，再迁移界面。
- 先共享收口，再业务实现。
- 先首发范围，再增强能力。
- 先可验证，再可规模化。

***

## 3. 执行基线

### 3.1 当前基线

- 旧 MVP 位于 `/Users/anray/Documents/project/zhiqiran/理科教育类AI项目`
- 现状：React + Vite 前端、Express + TypeScript 后端、多模态协议、Agent 编排、GeoGebra / Mermaid / Draw.io 等可视化能力

### 3.2 正式版目标形态

- TanStack Start + TanStack Router + Nitro + Vite
- CloudBase 认证、CloudBase PostgreSQL、对象存储
- `zhiqiran-shared` 共享能力接入
- EdgeOne 静态分发、域名治理与灰度发布

### 3.3 MVP 复用策略

**直接复用**

- 多模态响应协议
- Agent 编排与特性注册逻辑
- 文本块、公式块、GeoGebra 等前端渲染组件核心实现
- 图片题输入、SSE 消费与基础交互模式

**改造后复用**

- 单页 App 结构改为 TanStack SSR 路由与页面模块
- Express 接口改为正式版 BFF / Server Function 语义
- 浏览器专属渲染组件补齐 SSR 边界
- 旧协议补齐验证、复盘、资源沉淀、导出、动画字段

***

## 4. 四阶段排期总览

| 阶段 | 时间节点 | 阶段目标 | 进入下一阶段条件 |
| --- | --- | --- | --- |
| 第一阶段：需求对齐与基础准备 | 第 1 周 | 冻结需求、技术口径、共享依赖、环境准备 | 文档、环境、数据、接口口径全部冻结 |
| 第二阶段：核心架构搭建 | 第 2-4 周 | 完成 TanStack SSR 底座、鉴权、BFF、问答主链路骨架 | 登录、会话、问答、流式渲染、落库可用 |
| 第三阶段：功能模块开发 | 第 5-8 周 | 完成图片题、可视化、验证、导出、分享、动画、资源沉淀 | 首发功能闭环可演示，异常态与权限补齐 |
| 第四阶段：测试与上线准备 | 第 9-10 周 | 完成联调、回归、灰度、回滚、验收和上线准备 | 预发通过、灰度演练通过、验收报告完成 |

### 4.1 阶段衔接要求

**第一阶段 -> 第二阶段**

- PRD、技术方案、数据接口口径冻结
- 共享仓复用边界明确
- CloudBase、PostgreSQL、EdgeOne 环境准备完成

**第二阶段 -> 第三阶段**

- 登录、会话、问答主链路可用
- `zhiqishu_sessions`、`zhiqishu_messages`、`zhiqishu_responses`、`zhiqishu_response_blocks` 可稳定写入
- 流式协议和基础 block 渲染通过联调

**第三阶段 -> 第四阶段**

- 图片题、可视化、验证、导出、分享、动画、资源沉淀具备可演示版本
- 核心异常态、失败降级和权限校验补齐
- 监控、日志、发布清单和回滚方案完整

***

## 5. 分阶段任务清单

### 5.1 第一阶段：需求对齐与基础准备

| 任务ID | 任务名称 | 负责模块 | 交付标准 | 依赖条件 |
| --- | --- | --- | --- | --- |
| P1-01 | 冻结 PRD、技术方案与开发口径 | M01 / M10 | 形成统一基线文档，团队评审通过 | 已有 PRD 与技术方案 |
| P1-02 | 梳理旧 MVP 可复用能力清单 | M01 / M03 / M04 / M05 | 形成协议、组件、Agent、接口复用清单 | 可访问旧 MVP 代码 |
| P1-03 | 明确共享仓复用边界 | M01 / M02 / M10 | 明确 `@zhiqiran/*` 包职责与接入方式 | `zhiqiran-shared` 可读可用 |
| P1-04 | 确认环境变量与部署环境清单 | M01 / M10 | 输出本地、预发、生产环境变量模板 | CloudBase / EdgeOne 环境信息可用 |
| P1-05 | 确认数据表与对象存储口径 | M03 / M05 / M07 / M08 | 共享表、业务表、对象存储目录口径冻结 | 数据方案已确认 |
| P1-06 | 确认接口与流式事件协议 | M03 / M06 / M07 | 问答、图片、导出、动画接口及 SSE 事件冻结 | 技术方案与 MVP 协议已确认 |

### 5.2 第二阶段：核心架构搭建

| 任务ID | 任务名称 | 负责模块 | 交付标准 | 依赖条件 |
| --- | --- | --- | --- | --- |
| P2-01 | 初始化 TanStack Start 路由骨架 | M01 | 根布局、基础路由、错误边界可运行 | P1-01 |
| P2-02 | 建立基础 UI 壳与页面容器 | M01 | 顶部导航、布局容器、空态页完成 | P2-01 |
| P2-03 | 接入共享仓依赖 | M01 | `@zhiqiran/auth`、`@zhiqiran/cloudbase`、`@zhiqiran/db` 等接入成功 | P1-03 |
| P2-04 | 统一工程脚本与构建链路 | M01 | `dev`、`build`、`lint`、`test`、`migrations` 脚本可用 | P2-01 |
| P2-05 | 接入 CloudBase 登录态 | M02 | 登录、登出、会话恢复完成 | P2-03 |
| P2-06 | 建立路由守卫与会话过期处理 | M02 | 未登录拦截、登录回跳、会话过期处理完成 | P2-05 |
| P2-07 | 建立服务端身份断言 | M02 | 问答、资源、导出、动画接口具备所有权校验 | P2-03 |
| P2-08 | 建立角色模型与权限边界 | M02 | `student`、`teacher`、`admin` 权限口径明确 | P2-07 |
| P2-09 | 建立会话列表与详情页 | M03 | 会话创建、列表、切换、删除可用 | P2-05 |
| P2-10 | 建立题目输入区 | M03 | 文本输入、模式选择、基础校验完成 | P2-02 |
| P2-11 | 建立问答流式接口骨架 | M03 | `ask/stream` 可返回标准事件流 | P1-06、P2-07 |
| P2-12 | 建立回答 block 渲染器 | M03 | 文本、问题理解、步骤、总结 block 可渲染 | P1-06 |
| P2-13 | 打通会话 / 消息 / 回答落库链路 | M03 | 会话、消息、回答、回答块可稳定写入数据库 | P1-05、P2-11 |
| P2-14 | 建立继续追问能力 | M03 | 支持换一种方法、展开步骤、继续追问 | P2-11、P2-12 |
| P2-15 | 引入旧 MVP Agent 编排能力 | M03 | 旧版 orchestrator / registry 迁入正式版服务层 | P1-02、P2-11 |
| P2-16 | 建立审计日志基础能力 | M10 | 关键接口记录 requestId / userId / bizModule | P2-07 |
| P2-17 | 建立 Nitro / EdgeOne 构建产物流程 | M01 / M10 | `.output/public`、`.output/server` 发布口径打通 | P2-04、P1-04 |

### 5.3 第三阶段：功能模块开发

| 任务ID | 任务名称 | 负责模块 | 交付标准 | 依赖条件 |
| --- | --- | --- | --- | --- |
| P3-01 | 迁移 GeoGebra 组件 | M04 | GeoGebra 可在正式版中以客户端组件方式运行 | P1-02、P2-12 |
| P3-02 | 建立图表 / 插图 block 渲染 | M04 | 函数图像、统计图表、结构图、示意图可渲染 | P2-12 |
| P3-03 | 建立文本与图形联动 | M04 | 关键步骤可与图形定位联动 | P3-01、P3-02 |
| P3-04 | 建立图片上传与资产落库 | M05 | 图片校验、对象存储写入、`file_assets` 写入完成 | P2-05、P1-05 |
| P3-05 | 接入视觉理解模型并注入问答主链路 | M05 | 图片题可识别并进入正式问答链路 | P3-04、P2-15 |
| P3-06 | 建立图片题失败降级策略 | M05 | 图片理解失败时可提示并兜底 | P3-05 |
| P3-07 | 建立 verification / summary block | M06 | 验证、总结、易错点提示可展示 | P2-12 |
| P3-08 | 记录验证报告并建立内容质量规则 | M06 | `zhiqishu_validation_reports` 可写入，回答不能只有答案没有过程 | P3-07 |
| P3-09 | 建立导出 payload 与导出任务链路 | M07 | 导出任务可提交、执行、回写 `export_products` | P2-13、P3-04 |
| P3-10 | 建立分享页与分享权限控制 | M07 | 分享结果可查看，支持公开、私有、受限分享 | P3-09、P2-07 |
| P3-11 | 建立动画模板、任务、渲染与回放 | M08 | 动画任务可提交、执行、查询、回放 | P1-05、P2-07 |
| P3-12 | 建立关键帧校验 | M08 | 动画结果支持视觉验收 | P3-11 |
| P3-13 | 建立资源归档、列表与复用能力 | M09 | 资源可分类、检索、查看详情、复用 | P3-04、P3-09、P3-11 |
| P3-14 | 建立管理端基础页面与监控指标 | M10 | 模板、任务、资源、日志治理入口和关键指标可用 | P2-16、P3-11、P3-13 |

### 5.4 第四阶段：测试与上线准备

| 任务ID | 任务名称 | 负责模块 | 交付标准 | 依赖条件 |
| --- | --- | --- | --- | --- |
| P4-01 | 完成主链路联调 | M03 / M05 / M06 | 登录、问答、图片题、追问链路联调通过 | 第二、三阶段核心任务完成 |
| P4-02 | 完成导出、分享、动画、资源联调 | M07 / M08 / M09 | 导出、分享、动画任务、资源复用联调通过 | P3-09、P3-10、P3-11、P3-13 |
| P4-03 | 完成权限与异常态回归 | M02 / M10 | 未登录、越权、失败降级、错误提示回归通过 | P2-07、P3-06、P3-08 |
| P4-04 | 完成数据库迁移与回滚演练 | M10 | 迁移、回滚、补偿流程演练完成 | P1-05、P2-17 |
| P4-05 | 建立发布清单、灰度流程与回滚手册 | M10 | 预发、灰度、正式发布及缓存刷新、回滚方案完整 | P2-17、P4-04 |
| P4-06 | 完成业务、平台、性能验收 | M10 | 验收报告完成，具备上线条件 | P4-01、P4-02、P4-03、P4-05 |

***

## 6. 执行重点口径

### 6.1 核心数据对象

- 共享层：`user_profiles`、`file_assets`、`resource_attachments`、`export_products`、`audit_logs`、`background_jobs`
- 业务层：`zhiqishu_sessions`、`zhiqishu_messages`、`zhiqishu_responses`、`zhiqishu_response_blocks`、`zhiqishu_animation_templates`、`zhiqishu_animation_jobs`、`zhiqishu_generation_attempts`、`zhiqishu_validation_reports`

### 6.2 标准 block 类型

- `problem_understanding`
- `strategy_analysis`
- `step_explanation`
- `verification`
- `summary`
- `geogebra`
- `chart`
- `illustration`
- `animation_entry`

### 6.3 核心接口

- 认证：`/api/auth/session`、`/api/auth/login`、`/api/auth/logout`、`/api/users/me`
- 会话：`/api/zhiqishu/sessions`
- 问答：`/api/zhiqishu/ask`、`/api/zhiqishu/ask/stream`、`/api/zhiqishu/followup`
- 图片：`/api/uploads/image`
- 动画：`/api/zhiqishu/animations/templates`、`/api/zhiqishu/animations/jobs`
- 导出分享：`/api/zhiqishu/exports`、`/api/zhiqishu/share/:id`
- 资源：`/api/zhiqishu/resources`
- 管理：`/api/admin/zhiqishu/templates`、`/api/admin/zhiqishu/audit-logs`、`/api/admin/zhiqishu/jobs`

### 6.4 流式事件协议

- `session.created`
- `message.accepted`
- `stage.changed`
- `block.delta`
- `block.completed`
- `validation.reported`
- `response.completed`
- `response.failed`

### 6.5 对象存储目录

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

***

## 7. TanStack SSR 落地重点

### 7.1 落地步骤

1. 建立正式版工程基线
2. 接入共享仓与平台能力
3. 迁移协议与问答主链路
4. 迁移多媒体组件与图片题
5. 接入验证、导出与分享
6. 接入动画与资源沉淀
7. 完成治理、发布与验收

### 7.2 建议目录

```text
apps/zhiqishu/
  src/
    routes/
    components/
    features/
      auth/
      sessions/
      ask/
      renderer/
      upload/
      export/
      animation/
      resources/
    server/
      actions/
      services/
      repositories/
      mappers/
```

### 7.3 SSR 边界

必须客户端化的能力：

- GeoGebra
- Mermaid
- Draw.io / iframe 类嵌入
- 与 `window`、`document`、脚本注入强耦合的组件

处理原则：

1. 通过客户端组件或动态加载包装
2. 首屏只输出容器和占位内容
3. 客户端激活后再完成真实渲染
4. 提供失败态和降级态

***

## 8. 交付与验收

### 8.1 各阶段交付标准

**第一阶段**

- 文档、共享边界、环境、数据和接口口径全部冻结

**第二阶段**

- 可本地启动、可 SSR 构建、可部署基础站点
- 登录、会话、问答、流式输出和基础 block 渲染可用
- 关键问答数据可落库、可追踪

**第三阶段**

- 图片题、数学可视化、验证、导出、分享、动画、资源沉淀具备可演示版本
- 核心异常态、失败降级和权限控制已补齐

**第四阶段**

- 联调、回归、灰度、回滚、业务验收、平台验收和性能验收全部完成
- 上线清单、回滚手册、验收报告完整

### 8.2 DoD

每个阶段、每个主要模块完成时，至少满足：

1. 代码完成并通过 `lint / test / build`
2. 文档同步更新
3. 数据库迁移、环境变量和资源目录口径清晰
4. 日志、错误处理和回退策略可观测
5. 对应验收场景可演示、可验证

***

## 9. 风险与执行建议

| 风险 | 应对策略 |
| --- | --- |
| 协议漂移 | 先冻结正式版 block 协议和接口结构 |
| 共享能力耦合残留 | 将专属适配层抽离为可选实现 |
| SSR 崩溃 | 所有多媒体组件先做客户端包装 |
| 发布链路不清 | 固定 `.output/server` 与 `.output/public` 发布规则 |
| 长任务链路不稳定 | 统一任务状态、重试、审计和监控链路 |
| 数据结构不一致 | 以本计划和技术方案为唯一口径执行 |

推荐执行顺序：

1. 需求对齐与基础准备
2. 核心架构搭建
3. 功能模块开发
4. 测试与上线准备

本计划可直接作为项目周会排期、研发任务看板初始化、测试联调计划和上线准备清单的统一底稿。
