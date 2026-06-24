# Zhiqishu 旧MVP复用清单

## 1. 复用目标

旧 MVP 位于 `/Users/anray/Documents/project/zhiqiran/理科教育类AI项目`，当前已确认其可作为知其数正式版的多模态教学问答底座。第一阶段冻结的目标不是直接复制旧工程，而是明确哪些能力可直接迁移、哪些必须改造后迁移。

## 2. 直接复用清单

| 类别  | 复用项                                               | 来源文件                                              | 正式版落点                                   | 说明                                     |
| ----- | ---------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------- | ---------------------------------------- |
| 协议  | `MultimodalResponse` 基础结构                        | `packages/server/src/protocols/schema.ts`             | `src/features/ask/protocol`                  | 保留版本号、内容块、元数据的总体结构     |
| 协议  | block 基础类型集合                                   | `packages/server/src/protocols/schema.ts`             | `src/features/renderer/blocks`               | 作为正式版 block 协议的历史兼容来源      |
| Agent | 特性注册表 `registry.ts`                             | `packages/server/src/agent/registry.ts`               | `src/server/services/agent/registry.ts`      | 保留能力注册、特性顺序与路由逻辑         |
| Agent | 编排器 `orchestrator.ts`                             | `packages/server/src/agent/orchestrator.ts`           | `src/server/services/agent/orchestrator.ts`  | 保留意图分析、规划、执行、汇总的核心流程 |
| 组件  | 统一回答渲染入口                                     | `packages/client/src/components/ResponseRenderer.tsx` | `src/features/renderer/ResponseRenderer.tsx` | 保留 block -> component 映射模式         |
| 组件  | 文本、公式、GeoGebra、Mermaid、Draw.io、插图基础组件 | `packages/client/src/components/*`                    | `src/features/renderer/components/*`         | 核心渲染逻辑可复用                       |
| 流式  | SSE 文本流解析                                       | `packages/client/src/App.tsx`                         | `src/features/ask/sse-client.ts`             | 保留 `fetch + ReadableStream` 的解析实现 |
| 交互  | 图片题输入与流式消费交互模式                         | `packages/client/src/App.tsx`、`ChatInput.tsx`        | `src/features/ask`、`src/features/upload`    | 交互流程可复用，界面组织需重做           |

## 3. 改造后复用清单

| 类别     | 旧实现                                                                   | 正式版改造方向                             | 改造要求                                  |
| -------- | ------------------------------------------------------------------------ | ------------------------------------------ | ----------------------------------------- |
| 前端结构 | React + Vite 单页 App                                                    | TanStack Start SSR 路由与页面模块          | 拆分为 route、feature、server 三层        |
| 接口层   | Express 路由 `/api/ask`、`/api/ask/stream`                               | TanStack Start Server Function / BFF Route | 接口保持业务语义，改为统一鉴权与仓储收口  |
| SSE 事件 | `start`、`stage`、`skill_start`、`skill_delta`、`block`、`done`、`error` | 正式版事件集 `session.created` 等          | 旧事件只作为迁移兼容，不直接暴露给新前端  |
| 渲染组件 | 默认浏览器运行                                                           | SSR + 客户端边界包装                       | GeoGebra / Mermaid / Draw.io 必须客户端化 |
| 协议字段 | 偏 MVP 输出结构                                                          | 教学内容单元结构                           | 补齐验证、复盘、资源沉淀、导出、动画字段  |
| 持久化   | 以内存和接口返回为主                                                     | 数据库与对象存储闭环                       | 所有主链路对象都要入库或入对象存储        |

## 4. 旧协议到正式版 block 的映射

| MVP block / 能力   | 正式版 block / 能力                                                            | 迁移说明                     |
| ------------------ | ------------------------------------------------------------------------------ | ---------------------------- |
| `text`             | `problem_understanding` / `strategy_analysis` / `step_explanation` / `summary` | 从单一文本块拆分为教学语义块 |
| `math_handwriting` | `step_explanation` 附属渲染能力                                                | 作为步骤内的数学表达能力保留 |
| `geogebra_script`  | `geogebra`                                                                     | 保留客户端渲染策略           |
| `mermaid_diagram`  | `chart` / `illustration`                                                       | 依据语义映射到图表或结构图   |
| `drawio_diagram`   | `illustration`                                                                 | 作为结构示意类能力保留       |
| `illustration`     | `illustration`                                                                 | 直接延续                     |
| 验证逻辑缺失       | `verification`                                                                 | 正式版新增强制内容块         |
| 动画入口缺失       | `animation_entry`                                                              | 正式版新增跳转 / 任务入口块  |

## 5. 接口与流式复用结论

### 5.1 旧接口结论

- `POST /api/ask`：适合迁移为同步问答或回放查询接口。
- `POST /api/ask/stream`：适合迁移为正式版 `ask/stream` 主链路。
- `GET /api/ask/features`：适合迁移为能力清单或特性注册调试接口，仅开发态保留。

### 5.2 正式版迁移原则

1. 不复用 Express 中间件模型。
2. 不复用旧接口的匿名访问假设。
3. 保留主链路语义，但由 TanStack SSR 服务端层统一处理身份、审计和持久化。
4. 流式协议先兼容旧阶段语义，再转为正式版冻结事件名。

## 6. 明确不直接复用的部分

- 旧单页应用的页面壳、布局和全局状态组织方式。
- 直接依赖浏览器环境的组件挂载方式。
- 旧接口中的匿名访问、弱鉴权或未审计调用方式。
- 未经过 schema 校验的松散返回结构。

## 7. 第二阶段建议迁移顺序

1. 先迁协议：抽出 block schema 与请求响应协议。
2. 再迁流式：统一 SSE 解析与事件映射。
3. 再迁渲染：实现正式版 `ResponseRenderer` 与 SSR 客户端边界。
4. 再迁 Agent：接入 orchestrator / registry 到服务层。
5. 最后迁界面：把输入区、回答区和追问交互重建到 TanStack 页面结构中。
