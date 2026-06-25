**结论**

- 按 [开发计划](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/3%20Zhiqishu%20开发计划.md) 和 [旧MVP复用清单](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/docs/6%20Zhiqishu%20旧MVP复用清单.md) 对照当前 `apps/zhiqishu` 实现，迁移**没有全部完成**。
- 当前状态更准确地说是：`TanStack Start SSR + 路由/BFF + 主链路落库` 已基本搭好，但“旧 MVP 的协议兼容、Agent 核心编排、真实鉴权、完整流式消费”仍有关键缺口。
- 如果按阶段判断：第二阶段里的工程底座大体完成，但 `P2-05`、`P2-15` 和部分 `P2-11/P2-12` 只能算**部分完成**，不能算“已完成迁移”。

```mermaid
flowchart LR
    A[文档要求] --> B[SSR/BFF/路由/落库]
    A --> C[旧MVP协议/Agent/渲染迁移]
    A --> D[真实鉴权与正式事件流]

    B --> B1[大体已落地]
    C --> C1[仅部分落地]
    D --> D1[仍有关键缺口]

    style B fill:#c8e6c9,color:#1a5e20
    style B1 fill:#c8e6c9,color:#1a5e20
    style C fill:#fff3e0,color:#e65100
    style C1 fill:#fff3e0,color:#e65100
    style D fill:#ffcdd2,color:#b71c1c
    style D1 fill:#ffcdd2,color:#b71c1c
```

**主要发现**
| No. | Issue Title | Suggestion | Code Link |
|-----|-------------|------------|-----------|
| 1 | 真实 CloudBase 鉴权未接入 | 把当前开发态 `dev-cookie` 登录替换为共享层的 CloudBase 服务端会话读取与登录闭环，否则 `P2-05/P2-06` 不能算完成。 | [api.auth.login.tsx](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/routes/api.auth.login.tsx#L14-L49), [auth.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/server/auth.ts#L68-L112), [login.tsx](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/routes/login.tsx#L50-L50) |
| 2 | 旧 Agent `registry` / `orchestrator` 未实质迁移 | 补独立 `registry` 服务，并把旧 MVP 的规划-执行-技能级流式链迁入正式版；当前只是规则化 block 生成器，不等于迁移完成 `P2-15`。 | [zhiqishu-orchestrator.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/server/zhiqishu-orchestrator.ts#L42-L98), [zhiqishu-orchestrator.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/server/zhiqishu-orchestrator.ts#L100-L258), [registry.ts](file:///Users/anray/Documents/project/zhiqiran/%E7%90%86%E7%A7%91%E6%95%99%E8%82%B2%E7%B1%BBAI%E9%A1%B9%E7%9B%AE/packages/server/src/agent/registry.ts#L33-L136) |
| 3 | 前端没有消费关键 SSE 事件 | 补 `session.created`、`message.accepted`、`block.delta` 的消费与真实 ID 回填，否则流式协议虽然定义了，但前端没有完整落地。 | [zhiqishu-protocol.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/lib/zhiqishu-protocol.ts#L41-L105), [session-store.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/stores/session-store.ts#L509-L585) |
| 4 | 旧协议兼容层缺失 | 如果文档仍坚持“先兼容旧阶段语义再冻结新事件名”，就需要加旧事件到新事件的 adapter；否则应回改文档，明确“不再兼容旧事件”。 | [zhiqishu-protocol.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/lib/zhiqishu-protocol.ts#L41-L105), [schema.ts](file:///Users/anray/Documents/project/zhiqiran/%E7%90%86%E7%A7%91%E6%95%99%E8%82%B2%E7%B1%BBAI%E9%A1%B9%E7%9B%AE/packages/server/src/protocols/schema.ts#L1-L20) |

**完成度**

- `TanStack Start SSR / 路由骨架 / BFF API`：已完成  
  证据在 [package.json](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/package.json#L8-L22) 和现有 `src/routes/api.*`、页面路由实现。
- `问答主链路 + ask/stream + 基础落库`：已完成  
  主链路、会话/消息/回答/block/validation 写入已存在，见 [api.zhiqishu.ask.stream.tsx](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/routes/api.zhiqishu.ask.stream.tsx#L18-L202)。
- `直接复用的 SSE 解析方式`：已完成  
  已抽成公共消费器，见 [zhiqishu-protocol.ts](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/lib/zhiqishu-protocol.ts#L111-L181)。
- `统一 ResponseRenderer 入口`：部分完成  
  现在是页面里直接 `map(blocks)` + 单块渲染器，不是旧 MVP 那种集中映射入口，见 [app.sessions.$sessionId.tsx](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/routes/app.sessions.$sessionId.tsx#L308-L365) 和 [response-block-renderer.tsx](file:///Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu/src/components/response-block-renderer.tsx#L17-L130)。
- `文本/GeoGebra/chart/illustration 渲染`：部分完成  
  GeoGebra 和图形类已接入，但旧 MVP 的 `Mermaid`、`Draw.io`、`math_handwriting` 专门承接没有看到正式版等价实现。
- `旧协议基础结构 MultimodalResponse 直接复用`：未完成  
  当前已经转成正式版 `blocks + validationReport` 结构，没有看到旧协议兼容层。
- `旧 Agent registry/orchestrator 直接复用`：未完成/部分完成  
  有“问答编排文件”，但不是旧 MVP 那套 registry 驱动和技能执行编排。
- `改造后复用的 SSR 客户端边界`：部分完成  
  GeoGebra 已处理，`Mermaid / Draw.io` 对应正式版承接未见完整落地。
- `真实 CloudBase 登录态`：未完成  
  当前仍是开发态登录，不是正式版真实鉴权。
- `数据库与对象存储闭环`：部分完成  
  主链路已能落库，但不少逻辑仍保留 fallback，不是“必须落库才能工作”的严格正式版形态。

**一句话判断**

- 当前工程已经完成了“正式版骨架搭建”和“主链路可运行迁移”，但**还没有完成文档要求里的完整迁移、改造、复用**；尤其是 `CloudBase 鉴权`、`旧 Agent 核心编排`、`旧协议兼容`、`完整 SSE 消费` 这四项，仍是阻止你把它判定为“迁移完成”的关键缺口。

**补齐开发规划**

- 目标：围绕当前确认的 4 个关键缺口，完成正式版迁移补齐，并把 `P2-05`、`P2-06`、`P2-11`、`P2-12`、`P2-15` 从“部分完成”推进到“完成”。
- 新增目标：引入 `cloudbase/js-sdk`，完成 `zhiqishu` 项目原有认证体系与对象存储能力向真实 CloudBase 服务迁移，并把改造过程中可复用的共享代码统一沉淀到 `zhiqiran-shared`。
- 原则：先补安全与主链路一致性，再补编排能力，再补兼容层与渲染承接，避免同时改动协议、前端、服务端造成联调失控。
- 新增原则：认证与对象存储改造优先沉淀共享层能力，应用层只保留业务编排与页面接线；共享能力必须兼顾 `zhiqiran-shared` 中其他依赖项目的复用性与兼容性。
- 范围：本轮覆盖迁移补齐、真实 CloudBase 认证接入、真实对象存储接入和共享能力提取，不扩展与首发无关的新业务能力。

**推荐优先级**

- `P0`：真实 CloudBase 鉴权、关键 SSE 事件消费、真实 ID 回填。
- `P1`：旧 Agent `registry` / `orchestrator` 实质迁移，补齐正式版服务层承接。
- `P2`：旧协议兼容层、统一 `ResponseRenderer` 入口、`Mermaid / Draw.io / math_handwriting` 承接。

**阶段规划**

| 阶段 | 优先级 | 目标                           | 核心产出                                               | 预计周期 |
| ---- | ------ | ------------------------------ | ------------------------------------------------------ | -------- |
| G1   | P0     | 补齐正式鉴权和流式主链路一致性 | CloudBase 登录闭环、关键 SSE 消费、真实 ID 回填        | 3-4 天   |
| G2   | P1     | 补齐旧 MVP Agent 核心编排迁移  | `registry`、`orchestrator`、技能级流式事件与服务层接线 | 4-6 天   |
| G3   | P2     | 补齐兼容层与渲染承接           | 旧协议 adapter、统一 `ResponseRenderer`、缺失组件承接  | 3-5 天   |
| G4   | 验收   | 完成联调、回归和文档收口       | 测试记录、迁移结论回写、完成度更新                     | 2 天     |

**任务拆解**

### 1. G1 鉴权与流式主链路补齐

| 任务ID | 任务名称                                                    | 主要改动点                                                              | 交付标准                                                           |
| ------ | ----------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| MP-01  | 替换开发态登录为 CloudBase 正式登录态                       | `src/routes/api.auth.*`、`src/server/auth.ts`、登录页与共享鉴权能力接线 | 不再依赖 `dev-cookie` 伪会话，服务端能读取真实登录态               |
| MP-02  | 将路由守卫前移到服务端入口                                  | `app` 相关路由、鉴权守卫、未登录回跳逻辑                                | 首次访问受保护页面即可在服务端拦截并回跳                           |
| MP-03  | 补消费 `session.created`、`message.accepted`、`block.delta` | `src/stores/session-store.ts`、会话页渲染逻辑                           | 前端能接收服务端真实 `sessionId/messageId/responseId` 并展示增量流 |
| MP-04  | 清理本地 provisional id 依赖                                | 会话 store、追问链路、问答完成态处理                                    | 首次问答、追问、刷新恢复都以服务端真实 ID 为准                     |

### 2. G2 Agent 编排迁移补齐

| 任务ID | 任务名称                               | 主要改动点                                         | 交付标准                                                 |
| ------ | -------------------------------------- | -------------------------------------------------- | -------------------------------------------------------- |
| MP-05  | 新建正式版 `registry` 服务             | `src/server/services/agent/registry.ts` 或等价目录 | 具备能力注册、默认顺序、提示词、参考资料、示例等元数据   |
| MP-06  | 迁移旧 MVP `orchestrator` 核心规划能力 | `src/server/services/agent/orchestrator.ts`        | 保留“意图分析 -> 规划 -> 技能执行 -> 汇总输出”的核心流程 |
| MP-07  | 打通技能级流式事件                     | 服务端 SSE 输出与前端消费协议                      | 能看到 `skill_start`、`skill_delta` 或其正式版等价事件   |
| MP-08  | 从规则模板生成切换为 registry 驱动     | 现有 `zhiqishu-orchestrator.ts` 与新编排层整合     | 回答 block 来源于真实编排执行，而非单纯规则拼装          |

### 3. G3 协议兼容与渲染承接补齐

| 任务ID | 任务名称                                         | 主要改动点                                                 | 交付标准                                               |
| ------ | ------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------ |
| MP-09  | 明确旧协议兼容策略                               | `docs/5`、`docs/6`、协议代码                               | 二选一冻结：要么加兼容 adapter，要么文档明确放弃兼容   |
| MP-10  | 若保留兼容，则实现旧事件到新事件映射             | `src/lib/zhiqishu-protocol.ts` 或 `src/server/protocols/*` | 旧 `start/stage/block/done/error` 可被正式版消费       |
| MP-11  | 收拢统一 `ResponseRenderer` 入口                 | `src/features/renderer/ResponseRenderer.tsx`               | 页面不再直接 `map(blocks)`，统一由入口组件做映射和兜底 |
| MP-12  | 补齐 `Mermaid / Draw.io / math_handwriting` 承接 | `src/features/renderer/components/*`                       | 正式版具备旧 MVP 关键富渲染能力及 SSR 客户端边界       |
| MP-13  | 补齐 `animation_entry` 专用组件与兜底边界        | renderer 组件、错误边界、未知 block 处理                   | 动画入口、未知 block、渲染异常均有统一处理             |

### 4. G4 联调与验收收口

| 任务ID | 任务名称               | 主要改动点                                    | 交付标准                                    |
| ------ | ---------------------- | --------------------------------------------- | ------------------------------------------- |
| MP-14  | 主链路回归测试         | 登录、会话、问答、追问、图片题链路            | `lint / test / build` 通过，主链路联调通过  |
| MP-15  | 数据一致性验证         | 会话、消息、回答、block、validation、审计日志 | 首次问答和追问均能稳定落库并可回放          |
| MP-16  | 文档回写与迁移结论更新 | `docs/3`、`docs/5`、`docs/6`、本文件          | 完成度状态从“部分完成/未完成”更新为最新结论 |

### 5. G5 CloudBase 真实认证与对象存储迁移

| 任务ID | 任务名称                                   | 主要改动点                                                                                                                       | 交付标准                                                                                             |
| ------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| MP-17  | 完成 `cloudbase/js-sdk` 版本选型与依赖接入 | `apps/zhiqishu/package.json`、`zhiqiran-shared` 共享包依赖、环境变量模板                                                         | 完成 SDK 版本评审、依赖接入、环境变量与构建配置校验，明确浏览器端与服务端的接入边界                  |
| MP-18  | 梳理认证与对象存储调用链路                 | `src/routes/api.auth.*`、`src/server/auth.ts`、`src/routes/api.uploads.image.tsx`、`src/server/zhiqishu-upload.ts`、共享层相关包 | 形成现状调用链、交互逻辑、替换点清单，明确哪些逻辑迁入 `zhiqiran-shared`，哪些保留在 `apps/zhiqishu` |
| MP-19  | 完成 CloudBase 环境初始化与权限配置        | CloudBase 环境配置、对象存储桶权限、服务端鉴权配置、部署模板                                                                     | 本地、预发、生产三套环境变量与权限矩阵明确，服务端初始化方式和最小权限口径冻结                       |
| MP-20  | 确认共享能力提取范围与模块边界             | `zhiqiran-shared/packages/cloudbase`、`packages/auth`、`packages/upload` 或等价模块                                              | 输出共享能力边界：认证客户端、服务端会话、对象存储适配器、上传工具、错误模型、配置模型               |

#### 5.1 G5-A 前置准备阶段

| 任务ID | 任务名称                        | 主要改动点                                 | 交付标准                                                                |
| ------ | ------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------- |
| MP-21  | 完成真实 CloudBase 认证方案设计 | 登录页、服务端回调、会话恢复、权限校验链路 | 形成“浏览器端 SDK + 服务端会话读取 + 路由守卫”的正式闭环方案            |
| MP-22  | 完成真实对象存储迁移方案设计    | 上传、下载、文件管理、资源 URL 生成链路    | 形成“官方 SDK/服务端签名能力 + 存储元数据落库 + 访问控制”的正式闭环方案 |

#### 5.2 G5-B 开发实施阶段

| 任务ID | 任务名称                                      | 主要改动点                                                                        | 交付标准                                                                                                           |
| ------ | --------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| MP-23  | 适配 CloudBase 认证并替换原有自研认证逻辑     | `apps/zhiqishu/src/routes/api.auth.*`、`src/server/auth.ts`、登录页、共享鉴权能力 | 登录、登出、会话恢复、权限校验全部切换到真实 CloudBase 服务，不再依赖 `dev-cookie` 伪会话                          |
| MP-24  | 适配 CloudBase 对象存储并替换原有本地存储调用 | `api.uploads.image.tsx`、`zhiqishu-upload.ts`、共享上传能力、资源读取逻辑         | 文件上传、下载、管理、资源复用全部切换到 CloudBase 官方接口，本地 `.uploads` 只保留开发降级或完全下线              |
| MP-25  | 提取通用工具与共享逻辑到 `zhiqiran-shared`    | `zhiqiran-shared/packages/cloudbase`、`packages/upload`、`packages/auth` 等模块   | 认证适配器、对象存储适配器、通用配置、错误处理、工具函数全部按规范沉淀到共享层，`apps/zhiqishu` 仅保留业务装配代码 |

#### 5.3 G5-C 测试验证阶段

| 任务ID | 任务名称                             | 主要改动点                                     | 交付标准                                                             |
| ------ | ------------------------------------ | ---------------------------------------------- | -------------------------------------------------------------------- |
| MP-26  | 完成认证与对象存储单元测试、集成测试 | 认证模块、上传模块、共享包测试、端到端关键链路 | 覆盖登录、会话恢复、权限校验、文件上传、文件下载、资源管理等核心场景 |
| MP-27  | 验证跨环境部署兼容性与共享代码稳定性 | 本地、预发、生产环境配置及共享包接入项目       | 确认多环境部署无兼容性问题，共享代码在依赖项目中的调用行为稳定一致   |

**建议执行顺序**

1. 先完成 `MP-01` 到 `MP-04`，让正式鉴权、真实会话 ID、流式消费先稳定。
2. 再完成 `MP-05` 到 `MP-08`，避免在鉴权和会话还未稳定时大改 Agent 编排层。
3. 最后完成 `MP-09` 到 `MP-13`，把兼容层、统一渲染入口和富组件承接一起收口。
4. 并行启动 `MP-17` 到 `MP-22`，先完成 CloudBase SDK 选型、调用链梳理、环境与共享边界冻结，再进入真实能力改造。
5. 在鉴权主链路稳定后执行 `MP-23` 到 `MP-25`，先替换真实 CloudBase 认证，再替换对象存储，最后完成共享代码沉淀。
6. 所有补齐项完成后，再统一执行 `MP-14` 到 `MP-16` 以及 `MP-26`、`MP-27` 做联调、验收、跨环境验证和文档冻结。

**验收标准**

- `CloudBase 鉴权`：正式环境和本地开发都能通过共享鉴权能力完成登录、登出、会话恢复、未登录拦截和回跳。
- `真实 CloudBase 认证迁移`：`zhiqishu` 已引入并稳定使用 `cloudbase/js-sdk`，原有自研/开发态认证逻辑已完成替换或只保留明确的开发降级开关。
- `真实 CloudBase 对象存储迁移`：上传、下载、管理、资源 URL 生成和访问控制全部走 CloudBase 官方能力，文件元数据与业务数据保持一致。
- `共享代码沉淀`：本次改造中的认证适配器、对象存储适配器、配置模型、通用工具统一沉淀在 `zhiqiran-shared`，应用层不重复实现共享逻辑。
- `SSE 主链路`：前端完整消费 `session.created`、`message.accepted`、`block.delta`、`block.completed`、`response.completed`、`response.failed`。
- `Agent 编排`：正式版服务层存在独立 `registry` 和 `orchestrator`，且问答输出来自真实规划和执行链路。
- `协议兼容`：兼容策略与文档一致，不允许代码与文档口径分叉。
- `渲染承接`：统一 `ResponseRenderer` 入口生效，`Mermaid / Draw.io / math_handwriting / animation_entry` 都有正式版承接组件或明确降级策略。
- `数据闭环`：会话、消息、回答、回答块、验证报告、审计日志可稳定写入并可回放追踪。
- `测试验证`：认证模块、对象存储模块、共享包适配层完成单元测试与集成测试，跨环境部署和依赖项目复用通过验证。

**风险与应对**

- 风险：鉴权切换时影响现有本地联调。
  应对：保留开发环境开关，但默认路径必须走共享 CloudBase 鉴权实现。
- 风险：`cloudbase/js-sdk` 版本差异导致浏览器端、构建链或 SSR 边界不稳定。
  应对：先完成版本选型与 PoC 验证，把 SDK 使用边界收敛到共享层适配器，避免在业务页面直接散落调用。
- 风险：对象存储改造后影响历史本地文件与现有资源回放。
  应对：设计迁移期双读/双写或 URL 兼容策略，先保证旧资源可读，再切换新上传路径。
- 风险：共享代码抽取后影响其他依赖项目兼容性。
  应对：先定义共享层能力边界与接口契约，再通过单元测试、集成测试和依赖项目验证逐步切换。
- 风险：迁移旧 `orchestrator` 时与现有 block 协议不一致。
  应对：先补 mapper 层，再替换服务层入口，不直接让旧结构穿透到前端。
- 风险：兼容旧协议会扩大维护面。
  应对：先做一次兼容策略评审，确认“短期兼容”还是“直接冻结新协议并修正文档”。
- 风险：富渲染组件 SSR 边界回归。
  应对：所有浏览器强依赖组件统一客户端化，并提供加载态、失败态和降级态。

**完成判定**

- 当 `MP-01` 至 `MP-27` 全部完成，并通过联调、构建、回归、跨环境验证后，才可把本文件中的“未完成”结论更新为“迁移完成”。
- 若只完成 `G1`、`G2` 和 `G5` 的前置准备，可更新为“核心迁移与真实 CloudBase 改造推进中”，但仍不能对外宣称“旧 MVP 与基础设施改造已全部完成”。
