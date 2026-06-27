# AI 教学系统组件开发任务规划

## 1. 规划目标

本规划基于以下三份需求文档以及当前仓库实现现状制定：

- `开发计划：AI 教学系统组件-01 总览与协议.md`
- `开发计划：AI 教学系统组件-02 组件清单（上）.md`
- `开发计划：AI 教学系统组件-03 组件清单（下）与配套体系.md`

规划目标如下：

1. 全面梳理当前尚未完成或仅完成抽象层的功能模块
2. 将剩余工作拆解为可以独立排期、独立验收的任务
3. 最大化复用现有工程中已经成熟的能力，避免重复开发
4. 建立明确的里程碑、依赖关系与测试验收标准
5. 形成一份适合实际执行的中期开发计划
6. 明确所有可复用能力的最终落地目录、目录规范与跨工程集成要求

## 2. 规划原则

### 2.1 总体原则

- 先补工程基线，再做能力扩展
- 先统一协议与运行时，再扩展组件数量
- 先做 MVP 闭环，再扩展高级题型与生产化
- 尽量从 Demo 中抽取成熟逻辑，避免重写
- 所有新增能力优先沉淀为独立包或独立模块，而不是继续堆在 Demo 中
- 所有待迁移的可复用能力统一沉淀到 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components`，`zhiqiran-packages` 仅作为现状盘点与迁移来源
- 所有可复用能力必须满足“高内聚、低耦合、可独立构建、可独立测试、可独立发布”的工程要求

### 2.2 落地原则

- 最终代码落地目录统一为 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components`
- `zhiqiran-packages` 中的实现视为迁移来源，不再作为长期业务复用的最终承载目录
- `Demo` 只保留演示、联调、fixture 回归与手工验证职责，不再承载正式运行时和正式业务逻辑
- `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu` 等消费方统一通过工作区依赖、构建产物或发布包接入，不直接复制源码
- 所有公共能力必须通过稳定的 `exports`、类型声明和 README 进行交付，禁止通过私有相对路径暴露内部实现

### 2.3 产出要求

每个任务都要明确以下四类内容：

- 输入：依赖的协议、现有组件、文档规则、样例数据
- 产出：新增包、组件、运行时、测试、文档或 Demo
- 验收标准：功能、类型、测试、构建、交互或性能标准
- 依赖关系：前置任务和复用来源

## 3. 现有可复用能力清单

后续开发必须优先复用以下成熟能力或已成型抽象，并按表中目标目录迁移到 `zhiqiran-components`。

| 可复用模块 | 源目录 | 已有业务逻辑 | 当前接口规范 | 技术依赖 | 主要复用场景 | 最终落地目录 |
| --- | --- | --- | --- | --- | --- | --- |
| 统一基础协议 | `zhiqiran-core/protocol` | 已定义 `TeachingComponent`、`TeachingCommand`、`TeachingEvent` 及基础画布、函数代数命令模型 | 以纯数据协议为核心，适合作为前后端统一契约 | `TypeScript`、`@zhiqiran/shared-types` | AI 指令网关、运行时命令执行、事件审计、跨工程联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/core/protocol` |
| 共享领域类型 | `zhiqiran-core/shared-types` | 已沉淀点、区间、样式、批注、函数代数、几何等通用类型 | 以静态类型为主，后续需补 type guard 与 validator | `TypeScript` | 所有组件、题目、评分器、服务端会话统一建模 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/core/shared-types` |
| 基础画布底座 | `zhiqiran-math/canvas-core` | 已具备画布容器、视窗、坐标轴、批注层、基础交互层 | Props 已接入 protocol render props，适合作为图形底座 | `React`、`React DOM`、`SVG`、`@zhiqiran/protocol`、`@zhiqiran/shared-types` | 函数、几何、统计、题目作答、公式高亮 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/rendering/canvas-core` |
| 函数采样与表达式求值 | `zhiqiran-math/function-algebra` | 已具备表达式求值、函数采样、顶点/截距分析等逻辑 | 以工具函数和渲染辅助能力为主 | `TypeScript`、`React`、`@zhiqiran/canvas-core` | 微积分组件、图形题、函数教学分析、评分辅助 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/function-algebra` |
| 数轴与滑块表现层 | `zhiqiran-math/function-algebra` | 已具备 `NumberLineLite`、`ParameterSliderGroup` 等成熟表现层 | 已有组件 props 和局部状态回调，可直接做 adapter | `React`、`@zhiqiran/shared-types` | `number_line_question`、参数驱动动画、积分区间控制 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/function-algebra` |
| 函数与代数组件集 | `zhiqiran-math/function-algebra` | 已实现函数图像、方程板、代数块、数列等 6 个教学组件 | 已与 protocol 和 Demo runtime 对齐 | `React`、`@zhiqiran/canvas-core`、`@zhiqiran/protocol` | 函数教学、代数演示、题型复用、后续微积分扩展 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/function-algebra` |
| 几何展示组件集 | `zhiqiran-math/geometry-lab` | 已实现几何板、点集、三角形、圆、多边形等展示组件 | 当前 props 完整，但命令协议仍在 Demo 私有层 | `React`、`SVG`、`@zhiqiran/shared-types` | 几何演示、图形作答题、几何构造题 MVP | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/geometry-lab` |
| Demo 命令执行样板 | `Demo/playground/src/sections/section5/6/7` | 已具备 JSON 配置读取、命令解析、局部状态更新、示例数据 | Section6 已走正式 protocol，Section7 仍是本地协议 | `React`、`Vite`、`@zhiqiran/*` 工作区包 | 统一 runtime MVP、fixture 回归、联调样例 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/runtime/runtime-core` 与 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/tests/fixtures` |
| 公式引擎骨架 | `zhiqiran-math/formula-engine` | 已有 `ExpressionNode`、`FormulaSelection`、公式引擎抽象接口 | 目前适合作为 parser、editor kernel、equivalence checker 的起点 | `TypeScript` | `formula_editor_lite`、公式题、步骤变形、公式评分 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/formula-engine` |
| 批注渲染与批注抽象 | `zhiqiran-math/canvas-core/AnnotationLayer`、`zhiqiran-math/annotation-engine` | 已有 label/circle/arrow/bubble 渲染和批注管理器抽象 | 渲染层可直接复用，模型/权限/线程仍需补齐 | `React`、`SVG`、`@zhiqiran/shared-types` | AI/教师/学生批注、提示气泡、步骤说明 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/annotation-engine` |
| 题目与评分抽象 | `zhiqiran-questions/question-engine`、`zhiqiran-questions/scoring-engine` | 已有题目定义、作答结构、评分结果与策略抽象 | 适合作为 validator、scoring strategy、反馈模型的基线 | `TypeScript`、`@zhiqiran/shared-types` | 数值题、公式题、选择题、图形题、构造题 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/questions/question-engine` 与 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/questions/scoring-engine` |
| 运行时/网关/会话骨架 | `zhiqiran-math/runtime-core`、`ai-gateway`、`server-core` | 已抽象 patch executor、runtime adapter、teaching command adapter、memory session/event/audit 适配 | 正式 AI 指令治理已迁移到 `zhiqiran-shared`，`components` 侧仅保留组件执行与 memory/mock 装配 | `TypeScript`、`@zhiqiran/protocol`、`@zhiqiran/shared-types` | 组件命令执行、日志回放、会话管理、demo/test 装配 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/runtime` |
| 教学组件宿主与课程模板骨架 | `zhiqiran-math/component-kit`、`course-config` | 已定义教学组件基类、交互基类、课程模板抽象 | 适合作为组件宿主层和课程装配层起点 | `TypeScript`、`@zhiqiran/protocol`、`@zhiqiran/runtime-core` | 课程编排、组件装配、统一生命周期管理 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/component-kit` 与 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/course-config` |

## 4. 可复用功能详细开发规划

本节面向“待迁移的可复用能力”给出模块级开发规划。除联调脚本、Demo 与文档外，所有新增或抽取代码默认落地至 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components`。

### 4.1 P0：核心基座与运行时能力

| 功能模块 | 开发优先级 | 时间节点 | 详细开发内容 | 验收标准 | 依赖的第三方库 | 依赖的内部组件/模块 | 联调要求 | 最终落地目录 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `protocol` 统一协议扩展 | P0 | 第 1-5 周，M1-M2 完成首版 | 扩展 geometry / formula / teaching-assist / question / scoring 协议；补齐 command constants、render props、事件常量、schema 版本字段 | 新老组件均通过统一协议声明；新增模块不再定义 Demo 私有协议；协议文档与类型导出一致 | `TypeScript`、`zod`（用于后续 schema 校验） | `shared-types`、现有 Section6/7 命令清单、需求文档 | 与 `runtime-core`、`ai-gateway`、`zhiqishu` 联调一组标准命令 fixture | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/core/protocol` |
| `shared-types` 共享模型加固 | P0 | 第 1-4 周 | 为现有几何、函数、批注模型补 type guard、runtime validator、序列化约束；补充题目、评分、课程装配类型 | 所有公共包不再重复定义相同领域类型；运行时输入可做最小校验 | `TypeScript`、`zod` | `protocol`、`question-engine`、`course-config` | 与 `protocol` 一起发布版本；`zhiqishu` 联调时只依赖公共导出类型 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/core/shared-types` |
| `runtime-core` MVP | P0 | 第 3-5 周，M2 完成 | 抽取 Section5/6/7 的 state clone、config parser、command executor、scene store、adapter 接口；形成统一 runtime | 画布、函数、几何三类组件都能通过统一入口执行命令；支持 reset、rollback、readonly | `TypeScript` | `protocol`、`shared-types`、Demo runtime 样板 | 与 `function-algebra`、`geometry-lab`、`zhiqishu` 做命令执行联调；提供标准 fixture 回放 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/runtime/runtime-core` |
| `ai-gateway` teaching adapter | P0 | 第 4-5 周，M2 完成 | 保留 teaching command validator、descriptor、metadata provider 兼容层；正式审核与幂等下沉到 `zhiqiran-shared` | 组件仓不再承载正式治理逻辑；teaching command 仍可接入 shared gateway | `TypeScript`、`zod` | `protocol`、`runtime-core`、`zhiqiran-shared` | 与 `zhiqishu`、playground 联调 shared gateway 入站校验；保留 mock 与回归样例 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/runtime/ai-gateway` |
| `server-core` memory adapter | P0 | 第 4-6 周 | 提供内存版 session store、event bus、audit logger；定义日志与回放数据格式，仅作为 demo/test runtime 组合层 | 可记录会话、命令、事件时间线；供 Demo、playground、本地测试输出可回放日志 | `TypeScript` | `protocol`、`runtime-core`、`question-engine`、`scoring-engine` | 与 `zhiqishu` 的正式日志链路通过业务层装配 shared 能力完成联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/runtime/server-core` |
| Demo runtime fixture 抽取 | P0 | 第 2-5 周 | 将 Section5/6/7 样例配置、命令样例、执行结果沉淀为 fixtures；把 Demo 限定为演示容器 | 每类组件至少 1 组稳定 fixture；CI 可执行回归；Demo 不再承载正式运行时业务 | `Vite`、`TypeScript` | `runtime-core`、`protocol`、各学科组件包 | `zhiqishu` 和 Playground 共用同一套 fixture/命令样例进行联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/tests/fixtures` 与 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/demos/playground` |

### 4.2 P1：视觉底座与学科组件复用

| 功能模块 | 开发优先级 | 时间节点 | 详细开发内容 | 验收标准 | 依赖的第三方库 | 依赖的内部组件/模块 | 联调要求 | 最终落地目录 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `canvas-core` 迁移与加固 | P1 | 第 2-6 周 | 迁移 `MathCanvas2D`、`MathViewport`、`AxisSystem`、`ElementLayer`、`AnnotationLayer`、`InteractionLayer`；补齐 `pixelRatio`、snapshot export、交互冻结、图元层抽象与主题能力 | 组件在独立包中可构建、可渲染、可单测；图形底座被函数、几何、题目组件复用；`ElementLayer` 具备最小图元承载与后续命中检测扩展接口 | `React`、`React DOM` | `protocol`、`shared-types` | 与 `function-algebra`、`geometry-lab`、`zhiqishu` 图形容器联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/rendering/canvas-core` |
| 函数采样与表达式求值工具 | P1 | 第 3-7 周 | 抽离 `createExpressionEvaluator`、`analyzeFunctionSamples` 及相关数学工具；形成纯函数工具层 | 能被微积分、图形题、公式校验复用；具备单元测试和边界样例 | `TypeScript` | `shared-types`、`canvas-core` | 与 `formula-engine`、`question-engine` 联调等价校验和图形辅助验证 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/function-algebra/src/utils` |
| 函数与代数组件迁移 | P1 | 第 4-8 周，M3 前完成可演示版本 | 迁移 `FunctionPlotterLite`、`ParameterSliderGroup`、`EquationBalanceBoard`、`AlgebraTilesBoard`、`NumberLineLite`、`SequenceVisualizer`，并接入统一 runtime adapter | 6 个组件都具备独立 demo、协议、命令、测试；不再依赖旧 Demo 私有逻辑 | `React`、`React DOM` | `canvas-core`、`protocol`、`runtime-core` | 与 `zhiqishu` 内容展示、教师演示场景联调；输出标准 props/事件示例 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/function-algebra` |
| 几何展示组件迁移与协议收敛 | P1 | 第 4-8 周 | 迁移 `GeometryBoardLite`、`PointSet`、`SegmentAndAngleBoard`、`TriangleLab`、`CircleLab`、`PolygonLab`；补 geometry protocol 和 adapter | 几何组件不再使用 Section7 私有命令；支持最小交互、最小命中、高亮与状态回放 | `React`、`React DOM` | `shared-types`、`protocol`、`runtime-core`、`canvas-core`（如需统一底座） | 与图形题、几何构造题、`zhiqishu` 图像解释场景联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/geometry-lab` |
| 批注渲染层与教学辅助视觉层 | P1 | 第 6-9 周 | 保留 `AnnotationLayer` 为渲染核心，向上抽象 `inline_annotation`、`focus_highlight`、`ai_hint_bubble`、`steps_panel`、`knowledge_card` 的视觉层 | 批注组件可通过统一协议控制；不同作者视图、临时批注和高亮层次可演示 | `React` | `canvas-core`、`annotation-engine`、`protocol` | 与 `zhiqishu` 对话讲解、知识卡片、步骤提示面板联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/teaching-assist` |
| 现有组件事件化改造 | P1 | 第 5-9 周 | 为 `canvas-core`、`function-algebra`、`geometry-lab` 接入 `TeachingEvent` 发射、事件映射、事件总线适配和回放钩子；统一事件命名、payload 结构和审计字段 | 画布、函数、几何三类组件都能稳定发出教学事件；事件可进入 `server-core`、支持日志回放与消费方订阅；至少覆盖交互、状态变化、提示触发三类事件 | `TypeScript` | `protocol`、`runtime-core`、`server-core`、`canvas-core`、`function-algebra`、`geometry-lab` | 与 `zhiqishu` 的操作时间线、课堂记录、事件回放面板联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/runtime` 与相关组件包 |
| Section6 Demo 高级函数能力抽取 | P1 | 第 5-8 周 | 将 Section6 中已验证的切线、法线、割线、区域填充、函数比较等能力，从 Demo runtime/状态层抽取到 `function-algebra` 正式包或 runtime adapter | 这些能力不再只存在于 Demo 私有状态逻辑；可通过正式协议或 adapter 配置驱动；有最小示例、测试与回归 fixture | `React`、`TypeScript` | `function-algebra`、`runtime-core`、`protocol`、Section6 runtime 样板 | 与 Playground、`zhiqishu` 中的函数演示与图像讲解场景联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/function-algebra` |
| Playground 调试基础设施沉淀 | P2 | 第 6-10 周 | 将 JSON 配置编辑、命令面板、结果快照面板、示例切换、调试输出等能力沉淀为 `demos/playground` 的标准复用基座 | 新组件接入 Playground 时无需重复搭建调试壳；调试 UI 与 fixtures、runtime、事件回放保持一致；消费工程可直接复用调试模式 | `React`、`Vite` | `runtime-core`、`protocol`、`server-core`、fixtures、各组件包 | 与 Playground、`zhiqishu` 内部调试页面共用同一套调试面板与样例装载方式 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/demos/playground` |

### 4.3 P1-P2：抽象骨架转正式实现

| 功能模块 | 开发优先级 | 时间节点 | 详细开发内容 | 验收标准 | 依赖的第三方库 | 依赖的内部组件/模块 | 联调要求 | 最终落地目录 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `formula-engine` MVP | P1 | 第 6-8 周，M3 完成基础版 | 基于现有 AST 抽象补 parser、token model、selection model、replace API、基础渲染与编辑内核 | 支持四则、幂、分数、括号、根式；提供 `formula_editor_lite` 复用能力 | `TypeScript`、`React` | `shared-types`、`protocol`、`canvas-core` | 与 `formula_input_question`、`zhiqishu` 公式输入面板联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/math/formula-engine` |
| `annotation-engine` 正式能力 | P1 | 第 6-9 周 | 在渲染层之外补齐批注模型服务、权限过滤、线程、临时批注生命周期、布局策略、存储接口 | 支持 AI/教师/学生分层查看；支持过期清理；支持挂载到多个目标组件 | `TypeScript` | `shared-types`、`protocol`、`canvas-core`、`server-core` | 与 `zhiqishu` 的提示气泡、逐步批注、会话日志联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/annotation-engine` |
| `question-engine` MVP | P1 | 第 8-12 周，M4 完成 | 在抽象上补通用 validator、题目状态机、attempt 管理、错误模型；支撑数值题、公式题、选择题、图形题 | 至少 5 类题型可以走统一 question state；支持最大尝试次数、重置、反馈挂载 | `TypeScript`、`React` | `protocol`、`shared-types`、`formula-engine`、`function-algebra`、`geometry-lab` | 与 `zhiqishu` 出题、作答、回显、批改链路联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/questions/question-engine` |
| `scoring-engine` MVP | P1 | 第 8-12 周，M4 完成 | 落地精确匹配、容差匹配、结构等价匹配、图形比对入口、rubric 基础能力 | `ScoreResult` 输出统一；错误归因、hintLevel、nextAction 可驱动 UI | `TypeScript` | `shared-types`、`question-engine`、`formula-engine` | 与 `zhiqishu` 评分结果展示、追问建议、审计日志联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/questions/scoring-engine` |
| `component-kit` 宿主层对齐 | P2 | 第 7-10 周 | 让 `AbstractTeachingComponent`、`AbstractInteractiveComponent` 与正式 `TeachingComponent` 协议字段对齐；补统一 mount/unmount/focus/emit 宿主约定 | 新组件创建时不再重复实现生命周期模板；宿主层能被多类组件复用 | `TypeScript` | `protocol`、`runtime-core` | 与教学辅助、题型组件、课程模板装配联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/component-kit` |
| `course-config` 模板装配层 | P2 | 第 10-14 周 | 在现有 `CourseTemplate` 基础上补 lesson scene、组件装配、模板仓储默认实现、版本化约束 | 可按课程模板生成一节课所需组件序列；支持模板校验与最小回放 | `TypeScript` | `component-kit`、`protocol`、`server-core` | 与 `zhiqishu` 的课程配置、课堂场景装配联调 | `/Users/anray/Documents/project/zhiqiran/zhiqiran-components/packages/teaching/course-config` |

## 5. 统一落地目录与工程规范

### 5.1 最终落地路径

组件域代码、测试、文档和演示工程统一落地到：

`/Users/anray/Documents/project/zhiqiran/zhiqiran-components`

约束如下：

- `zhiqiran-components` 只承载组件域正式包与 demo/test adapters
- 所有演示与手工验证页面只允许放在 `zhiqiran-components/demos`
- 所有共享 fixture、mock 命令、联调样例统一放在 `zhiqiran-components/tests/fixtures`
- AI 指令治理、幂等、正式审计与观测底座统一落在 `zhiqiran-shared`
- `zhiqiran-packages` 中的现有实现仅用于迁移、对照和回归验证

### 5.2 建议目录结构

```text
/Users/anray/Documents/project/zhiqiran/zhiqiran-components/
  packages/
    core/
      protocol/
      shared-types/
    runtime/
      runtime-core/
      ai-gateway/    # teaching command adapter compatibility layer
      server-core/   # memory adapter runtime for demo/test
    rendering/
      canvas-core/
    math/
      function-algebra/
      geometry-lab/
      formula-engine/
    teaching/
      annotation-engine/
      teaching-assist/
      component-kit/
      course-config/
    questions/
      question-engine/
      scoring-engine/
  demos/
    playground/
  tests/
    fixtures/
    integration/
  docs/
```

### 5.3 目录结构与命名规则

- 包目录统一使用 `kebab-case`
- React 组件文件名与导出名统一使用 `PascalCase`，例如 `FunctionPlotterLite.tsx`
- 协议中的组件类型、命令类型、事件类型统一使用与需求文档一致的 `snake_case` 字符串，例如 `function_plotter_lite`
- `src/components` 只放渲染组件，`src/runtime` 只放 adapter/store/executor，`src/types` 只放公共类型，`src/utils` 只放无副作用工具函数
- 禁止在业务组件中直接依赖 Demo 目录、测试目录或消费工程目录
- 对外导出统一通过包级 `src/index.ts` 聚合，禁止跨包引用私有内部文件

### 5.4 类型定义格式

- 对外协议、公共状态、命令参数优先使用 `interface` 定义；联合类型、品牌类型、字面量约束可使用 `type`
- 所有公开类型必须显式命名，禁止在公共 API 中暴露匿名对象字面量
- 命名统一使用 `<Feature><Concept>` 形式，例如 `FunctionPlotterLiteProps`、`GeometryBoardCommand`、`QuestionAttemptState`
- 每个包至少提供以下类型层：
  - `public types`：对外导出的稳定类型
  - `internal state types`：运行时内部状态
  - `fixtures types`：测试与联调用样例数据类型
- 运行时输入类型必须同时具备静态类型和 runtime validator，避免 AI 命令与远端数据绕过校验

### 5.5 文档注释标准

- 所有公开导出的函数、组件、类、hook、类型、常量必须补齐 TSDoc
- 组件注释至少说明：用途、输入 props、输出事件、可变状态、边界条件
- 命令与事件注释至少说明：适用组件、参数约束、幂等性要求、失败语义
- 复杂算法或数学推导函数必须补充实现说明和最小示例
- 每个包必须提供 README，内容至少包括：安装方式、导出项、依赖说明、配置示例、命令样例、联调方法

### 5.6 单元测试与回归要求

- 测试框架统一使用 `Vitest`
- React 组件交互测试统一使用 `@testing-library/react` 与 `@testing-library/user-event`
- 纯工具函数、validator、runtime executor 使用纯 TypeScript 单测，不依赖 DOM
- 每个正式包至少包含：
  - 1 组构建与类型通过用例
  - 1 组核心业务单测
  - 1 组失败路径或边界输入测试
  - 1 组 fixture 回归样例
- `runtime-core`、`ai-gateway`、`question-engine`、`scoring-engine` 必须补齐非法输入与回滚/拒绝测试
- 图形类组件允许以稳定 fixture、几何数据快照、DOM 结构断言替代低价值像素级截图测试

### 5.7 面向 `zhiqishu` 的联调要求

- `zhiqishu` 只通过正式包入口消费能力，不直接引用迁移源代码
- AI 指令治理正式链路优先消费 `zhiqiran-shared`，不再把 `zhiqiran-components/runtime/ai-gateway` 视为正式治理底座
- 每个包必须输出 ESM、类型声明和清晰的 `exports` 字段
- UI 包将 `react`、`react-dom` 设为 `peerDependencies`
- 运行时包必须提供 mock 场景、命令样例、事件样例和最小接入文档
- 题目、评分、批注、运行时能力必须至少提供 1 组 `zhiqishu` 联调 fixture
- 联调完成标准包括：包安装成功、页面可渲染、命令可执行、事件可回放、错误路径可观测

## 6. 剩余功能模块全景梳理

### 6.1 优先级最高

- 工程基线修复与 CI
- 统一运行时实现
- 几何协议并入统一 protocol
- 公式编辑体系 MVP
- 题目与评分 MVP

### 6.2 中优先级

- 教学辅助组件独立化
- 微积分组件
- 统计与数据组件
- 几何构造题和图形题

### 6.3 后续阶段

- 高级题型
- AI 指令审核与幂等执行
- 教学状态机
- 日志回放与课程模板
- 降级模式、性能优化、移动端适配

## 7. 任务拆解

以下任务为建议执行顺序，粒度已按“可独立开发、可独立验收”拆分。

除 `Demo`、文档和迁移脚手架外，本节所有新增代码默认落地到 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components`。

### 阶段 A：工程基线与可交付性修复（第 1-2 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | 修复工作区安装与全仓类型检查 | 根 `package.json`、`tsconfig`、各包依赖定义 | 可稳定执行的 `pnpm install`、`pnpm typecheck` | 根仓 `typecheck` 通过；新同学按 README 可完成初始化 | 无 | 直接使用现有工作区结构，不重做包管理 |
| A2 | 补全根构建脚本与包级产物验证 | 各包 `build/typecheck/lint` 脚本 | 根级 `build`、`lint`、`typecheck`、包矩阵校验脚本 | 至少验证所有独立包可单独构建或明确标注暂缓构建包 | A1 | 复用现有包脚本，统一由根脚本编排 |
| A3 | 建立最小 CI 与回归基线 | 当前仓库结构、Demo 示例数据 | CI 配置、构建门禁、关键示例快照/fixture | PR 自动执行 install/typecheck/lint/build；关键示例有回归数据 | A1-A2 | 复用 Demo 中现成配置 JSON 与命令样例做 fixture |
| A4 | 搭建 `zhiqiran-components` 工作区与包模板 | 当前仓库目录结构、迁移目标清单 | 新工作区、统一 `tsconfig`、`eslint`、`vitest`、包模板与发布约定 | 新包可一键初始化、构建、测试、发布；目录结构符合本规划第 5 章 | A1-A3 | 复用现有 pnpm workspace 经验，统一脚手架而不是逐包手工创建 |
| A5 | 固化迁移规范与消费接入规范 | 本规划文档、`zhiqishu` 现有接入方式 | 迁移 checklist、包发布规范、联调手册、版本策略 | 新功能迁移时不再反复讨论目录、命名、测试、联调标准 | A4 | 直接采用本规划第 5 章的结构与规范 |

### 阶段 B：统一协议与运行时收敛（第 3-5 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| B1 | 补齐 geometry 协议 | 几何组件现有 props、Section7 命令清单、需求文档第 7 章 | `protocol` 中 geometry component/command/render-props 类型 | 几何组件不再使用 Demo 私有命令协议 | A2 | 直接将 `geometry-lab/types.ts` 与 Section7 命令抽取进 protocol |
| B2 | 补齐 formula / teaching-assist / question / scoring 协议 | 需求文档第 10-15 章 | 新增协议类型文件与常量表 | 文档中列出的组件与命令均有正式协议声明 | B1 | 复用已有 `TeachingComponent`、`TeachingCommand` 结构 |
| B3 | 实现 `runtime-core` MVP | Demo Section5/6/7 runtime、patch executor 抽象 | 默认 patch executor、scene store、component adapter 接口 | 画布、函数、几何三类组件都能走统一 runtime 执行命令 | B1-B2 | 抽取 Demo runtime，避免重写状态更新逻辑 |
| B4 | 实现 `ai-gateway` 命令校验 MVP | `TeachingCommand`、协议类型、需求文档 2.1/2.4/16.6 | 命令 validator、白名单、参数边界校验、幂等键检查 | 非法命令能被拒绝；合法命令才进入 runtime | B2-B3 | 复用现有抽象类，新增默认实现 |
| B5 | 补齐 `server-core` 最小实现 | session、event、audit 抽象 | 内存版 session store、event bus、audit logger | Demo 环境下可记录 session 和命令审计日志 | B3-B4 | 先做内存实现，后续再替换持久化实现 |
| B6 | 抽取 Demo runtime fixture 与适配层 | Section5/6/7 runtime、样例配置、命令执行结果 | fixtures、adapter baseline、回放脚本 | 同一套 fixture 可同时驱动 Playground 和消费工程联调 | B3-B5 | 复用现有 Demo JSON 配置和命令样例 |
| B7 | 现有组件事件化改造 | `TeachingEvent`、`canvas-core`、`function-algebra`、`geometry-lab`、event bus 抽象 | 统一事件映射、事件发射适配层、订阅与回放接入 | 现有组件可稳定发出教学事件，且事件可被 event bus 记录、回放和消费 | B3-B5 | 复用现有协议与 `server-core` 抽象，不另起事件体系 |

### 阶段 C：公式与教学辅助体系（第 6-8 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | 实现公式 AST 解析与最小编辑内核 | `formula-engine` 抽象、表达式类型、需求文档第 10 章 | parser、token model、selection model、replace API | 支持基本四则、幂、分数、括号、根式的解析与替换 | B2 | 沿用现有 `ExpressionNode` 抽象扩展 |
| C2 | 开发 `formula_editor_lite` MVP | C1 输出、需求文档第 10.1 节 | 公式输入组件、光标与结构选择、预览、锁定能力 | 能输入/编辑基本公式；支持插入 token、删除、重置、锁定 | C1 | 复用 `canvas-core` 样式与共享类型，不新建画布体系 |
| C3 | 开发 `formula_transform_view` 与 `symbol_palette` | C1-C2 输出、需求文档第 10.2/10.3 节 | 公式变形对比组件、符号面板组件 | 支持显示变形步骤、变化高亮、模板插入 | C2 | 复用公式 AST、组件状态和 token 模型 |
| C4 | 实现 `annotation-engine` 正式能力 | 现有 `AnnotationLayer`、批注抽象、需求文档第 11/14 章 | 批注模型服务、权限过滤、临时批注生命周期、布局策略 | 支持 AI/教师/学生批注区分与临时批注清理 | B2-B3 | 渲染仍复用 `canvas-core/AnnotationLayer`，只新增引擎和适配层 |
| C5 | 开发教学辅助组件包 | 需求文档第 11 章 | `inline_annotation`、`focus_highlight`、`ai_hint_bubble`、`steps_panel`、`knowledge_card` | 所有组件可通过统一协议控制，且可在 Demo 中单独演示 | C4 | 尽量基于 `AnnotationLayer` 与现有卡片/面板样式抽取 |
| C6 | 对齐 `component-kit` 宿主层与组件模板 | `component-kit` 抽象、`TeachingComponent` 协议、已实现组件 | 统一组件宿主模板、生命周期约束、事件透传模板 | 新增组件接入 runtime 不再重复编写宿主胶水代码 | B2-B3 | 复用现有教学组件抽象接口，不新建平行宿主体系 |
| C7 | Section6 Demo 高级函数能力抽取 | Section6 runtime、`FunctionPlotterLite`、现有函数命令样例 | 切线、法线、割线、区域填充、函数比较等能力的正式实现或 adapter | 已验证的高级函数能力不再只依赖 Demo 状态层，且有协议、样例、测试或 fixture | B3 B6 | 复用 Section6 已存在逻辑，优先抽取而不是重写 |
| C8 | Playground 调试基础设施沉淀 | Playground Shell、JSON 编辑、命令面板、快照面板、fixtures | 标准化调试工作台、可复用调试面板、统一调试入口 | 新增组件接入 Demo 时可复用同一调试壳；调试能力与 runtime、event、fixture 一致 | B6 B7 | 复用当前 Playground 结构，沉淀为 `demos/playground` 标准基座 |

### 阶段 D：题目与评分 MVP（第 9-12 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | 实现通用 validator 与 scoring 基础设施 | `question-engine`、`scoring-engine` 抽象，需求文档第 12/15 章 | 基础 validator、scoring strategy、错误类型、反馈模型 | 支持精确匹配、容差匹配、简单等价匹配三类规则 | B2 | 在现有抽象类上补默认实现，不新建平行引擎 |
| D2 | 开发 `numeric_input_question` | D1、需求文档第 12.1 节 | 数字填空题组件与校验器 | 支持误差容忍、最大尝试次数、错误提示、重置 | D1 | 复用已有 question/scoring 抽象 |
| D3 | 开发 `formula_input_question` | C2、D1、需求文档第 12.2 节 | 公式输入题组件与等价校验器 | 支持结构错误高亮、等价提示、重置 | C2 D1 | 复用 `formula_editor_lite` 作为输入底座 |
| D4 | 开发 `single_choice_question` 与 `multiple_choice_question` | D1、需求文档第 12.3/12.4 节 | 选择题组件与评分器 | 支持锁项、高亮、打乱顺序、正确答案揭示 | D1 | 使用通用 question state 和 scoring infra |
| D5 | 开发 `graph_plotting_question` 与 `number_line_question` | `geometry-lab`、`function-algebra`、D1 | 图形作答题与数轴作答题 | 支持坐标/区间校验、误差容忍、参考点提示 | B1 D1 | 分别复用 `geometry_board_lite`、`number_line_lite` |
| D6 | 建立题目演示工作台 | Demo/playground、D2-D5 | Question Playground 或新增章节 | 能完成出题、作答、评分、反馈的端到端演示 | D2-D5 | 复用 Playground 外壳、JSON 编辑区、结果面板 |
| D7 | 完成与 `zhiqishu` 的题型与评分联调 | `question-engine`、`scoring-engine`、`formula-engine`、`zhiqishu` 页面 | 联调页面、接入文档、联调 fixture | 题目渲染、作答、评分、反馈在消费工程中可直接跑通 | D2-D6 | 复用 Question Playground 的样例和统一协议 |

### 阶段 E：微积分与统计组件（第 13-16 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| E1 | 开发 `limit_explorer` 与 `derivative_explorer` | `FunctionPlotterLite`、表达式求值工具、需求文档第 8.1/8.2 节 | 极限与导数组件 | 支持逼近动画、割线/切线、斜率展示 | B3 C1 | 复用函数采样、参数控制、画布坐标系 |
| E2 | 开发 `monotonicity_board` 与 `integral_area_board` | E1、需求文档第 8.3/8.4 节 | 单调性与积分面积组件 | 支持区间高亮、极值点、黎曼和、面积填充 | E1 | 复用 `FunctionPlotterLite` 的采样与区域绘制能力 |
| E3 | 开发 `data_plot_board`、`distribution_board`、`table_board` | `canvas-core`、需求文档第 9 章 | 统计图表与表格组件 | 支持散点/柱状/折线/直方图、均值/中位数、分箱、数据表编辑 | B3 | 复用画布坐标轴、图层和样式系统 |
| E4 | 为微积分/统计组件补协议和演示命令 | E1-E3、需求文档第 13 章 | 命令集、Demo 示例、状态执行器 | 所有新组件都有可执行命令样例和演示数据 | E1-E3 | 延续已存在的 protocol + runtime 设计方式 |

### 阶段 F：高级题型与构造能力（第 17-19 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | 开发 `geometry_construction_question` | `geometry-lab`、B1、D1 | 几何构造题组件与校验器 | 支持允许工具、辅助线提示、构造结果验证 | B1 D1 | 复用 `geometry_board_lite` 作为作答容器 |
| F2 | 开发 `drag_order_question` | D1、需求文档第 12.5 节 | 排序题组件 | 支持打乱、位置提示、逐步揭示 | D1 | 使用统一 question state 管理 |
| F3 | 开发 `equation_building_question` 与 `fraction_building_question` | C2、D1 | 结构构造题组件 | 支持槽位高亮、模板插入、等价校验 | C2 D1 | 复用 token / slot 模型与公式编辑能力 |
| F4 | 开发 `free_response_question` 与 `stepwise_solution_question` | C5、D1、需求文档第 12.11/12.12 节 | 开放题与分步题 | 支持关键词提示、rubric、逐步校验、步骤解锁 | C5 D1 | 复用 `steps_panel` 与评分基础设施 |
| F5 | 扩展评分体系 | D1、F1-F4 | 图形比对、分步评分、rubric 评分 | 支持题型组件的统一评分输出 | F1-F4 | 在 `scoring-engine` 上扩展，不新增评分旁路 |

### 阶段 G：AI 教学闭环与生产化（第 20-22 周）

| 任务 ID | 任务 | 输入 | 产出 | 验收标准 | 依赖 | 复用方案 |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | 实现教学状态机与课程模板装配 | `course-config`、`server-core`、协议层 | 场景编排器、课程模板、组件装配方案 | 能按课程模板装配一节课的组件序列 | B5 | 复用现有 `CourseTemplate`、`LessonSceneConfig` 类型 |
| G2 | 以 `zhiqiran-shared` 为底座实现 AI 指令审核与幂等执行，`zhiqiran-components` 仅保留组件运行时适配 | `zhiqiran-shared` AI/审计/幂等能力、`runtime-core`、组件协议 | 命令审核流、幂等键去重、失败回滚策略、组件命令接入层 | 非法或重复指令不会污染运行时状态；业务层统一编排 `shared + components` | B4 B5 | 底层能力复用 `zhiqiran-shared`，组件侧仅保留 schema、命令元数据与 runtime adapter |
| G3 | 实现日志回放与学情记录 | `TeachingEvent`、`server-core` | 会话记录、事件回放、操作时间线 | 可回放一段课堂交互与作答过程 | B5 D6 F5 | 复用统一事件结构与 question/scoring 输出 |
| G4 | 完成降级、性能、移动端与可访问性收尾 | 全部既有模块 | 性能优化、错误边界、移动端适配、A11y 校验 | 核心页面在移动端可用，关键交互可访问，可触发降级策略 | 全量依赖 | 复用现有组件，不做二次重构 |
| G5 | 建立发布与跨工程消费基线 | `zhiqiran-components` 各包、`zhiqishu` 消费方式 | 版本策略、变更日志、发布脚本、workspace 接入规范 | 新版本可被 `zhiqishu` 平滑升级；变更可追踪、可回滚 | A4 D7 G1-G4 | 复用现有 pnpm workspace 与发布脚本经验 |

## 8. 里程碑排期

### M1：工程基线稳定（第 2 周末）

完成标准：

- 工作区依赖安装说明可复现
- 根级 `typecheck` / `lint` / `build` 有稳定结果
- 建立最小 CI
- `zhiqiran-components` 工作区与包模板可用

### M2：统一协议与 Runtime MVP 落地（第 5 周末）

完成标准：

- geometry 并入正式 protocol
- Demo 三类已实现模块可通过统一 runtime 执行命令
- 基础 AI 命令校验可用
- fixture 可以同时驱动 Playground 与消费工程联调
- 现有画布、函数、几何组件具备统一事件发射与回放接入能力

### M3：公式与教学辅助 MVP 可演示（第 8 周末）

完成标准：

- `formula_editor_lite` 可输入与编辑基础公式
- 批注/提示/步骤/知识卡等组件可单独演示
- 组件宿主层与统一运行时适配模板可复用
- Section6 中已验证的高级函数能力已沉淀到正式包或 adapter
- Playground 调试基础设施可作为标准复用基座接入新组件

### M4：题目与评分 MVP 闭环（第 12 周末）

完成标准：

- 数值题、公式题、选择题、数轴/图形题至少 5 类可出题、作答、评分、反馈
- Question Playground 可完成端到端演示
- `zhiqishu` 中至少一条题目作答链路完成联调

### M5：微积分与统计组件交付（第 16 周末）

完成标准：

- 微积分 4 个组件与统计 3 个组件可演示
- 命令协议与运行时适配完成

### M6：高级题型与构造题交付（第 19 周末）

完成标准：

- 高级题型和几何构造题可跑通
- 评分系统支持图形比对、分步评分、rubric

### M7：AI 教学闭环与生产化基础完成（第 22 周末）

完成标准：

- 教学状态机、日志回放、AI 审核、降级机制可演示
- 全仓具备进入下一阶段产品化联调的能力
- `zhiqiran-components` 可作为独立组件仓对外消费

## 9. 测试与验收要求

### 9.1 通用验收标准

所有阶段任务都必须满足以下基础要求：

- TypeScript 类型检查通过
- 对应包可独立构建
- 关键交互有最少一类自动化测试或稳定 fixture 回归
- 至少在 Demo 中有一个可复现示例
- 输出 README 或使用说明，解释协议、配置和命令
- 在 `zhiqiran-components` 中具备独立目录、独立入口和独立测试
- 至少有 1 组可供 `zhiqishu` 复用的联调样例

### 9.2 阶段性测试要求

#### 阶段 A

- 工程初始化测试
- 全仓类型检查
- 包级构建矩阵测试
- `zhiqiran-components` 工作区脚手架验证

#### 阶段 B

- 协议类型回归测试
- runtime 命令执行单测
- validator 非法命令拦截测试
- fixture 回放与跨工程接入测试
- 组件事件发射、事件总线接入与日志回放测试

#### 阶段 C

- 公式解析与替换测试
- 组件输入交互测试
- 批注生命周期与权限过滤测试
- 高级函数能力抽取后的协议/adapter 回归测试
- Playground 调试面板与样例装载一致性测试

#### 阶段 D

- 题目作答状态流测试
- 评分规则测试
- 典型错误提示与最大尝试次数测试
- `zhiqishu` 消费侧联调测试

#### 阶段 E

- 曲线采样与可视化回归测试
- 图表数据正确性测试
- 表格编辑与数据联动测试

#### 阶段 F

- 构造题结果匹配测试
- 分步题逐步校验测试
- rubric 评分一致性测试

#### 阶段 G

- AI 指令审核与幂等性测试
- 会话日志与回放一致性测试
- 性能与降级策略压测
- 发布包安装与版本升级回归测试

## 10. 角色与并行建议

为了提高交付效率，建议按以下工作流并行推进：

| 角色方向 | 建议负责内容 |
| --- | --- |
| 基础架构/协议 | 阶段 A、B、G 的协议、runtime、gateway、CI、发布基线 |
| 数学组件/公式 | 阶段 C、E 的公式、微积分、统计组件 |
| 题目与评分 | 阶段 D、F 的 question-engine、scoring-engine、题型组件 |
| Demo/产品整合 | Playground、演示数据、回归 fixture、`zhiqishu` 联调与交互验收 |

并行原则：

- 阶段 A 必须先完成，并同步搭好 `zhiqiran-components` 工作区
- 阶段 B 后半段可与阶段 C 前半段并行
- 阶段 D 可在阶段 C 后半段开始
- 阶段 E 与阶段 F 可以局部并行，但都依赖 B 和 D 的基础设施

## 11. 风险与应对

| 风险 | 影响 | 应对方案 |
| --- | --- | --- |
| 全仓构建基线不稳定 | 阻碍所有后续开发 | 第一阶段优先修复，未修复不进入大规模新增功能 |
| Demo 逻辑过重，正式包继续空心化 | 技术债持续累积 | 第二阶段强制抽取 runtime 和 adapter |
| 公式引擎难度高 | 拖慢题目与评分进度 | 先做基础 AST + token 输入 MVP，复杂语法后置 |
| 几何构造与图形比对复杂 | 高级题型延期 | 先支持有限工具集和有限结果判定 |
| 自动化测试缺失导致回归频发 | 迭代成本快速上升 | 每阶段必须产出最少可回归测试或 fixture |
| 新仓目录与旧仓实现长期双轨并存 | 增加维护成本与认知负担 | 以 `zhiqiran-components` 为唯一正式落地区，旧仓只做迁移窗口与回归对照 |
| 消费工程接入方式不统一 | 联调效率低、升级风险高 | 统一通过 workspace 包、发布包与标准 `exports` 接入，禁止复制源码 |

## 12. 最终建议

当前项目不建议直接按文档顺序“平铺式开发全部组件”，而应采用以下顺序：

1. 先把工程基线、`zhiqiran-components` 工作区和统一 runtime 做实
2. 再把现有可复用资产按协议、运行时、视觉底座、题目评分四层迁移到新目录
3. 接着打通公式、题目、评分这条 MVP 主链路，并与 `zhiqishu` 完成首轮联调
4. 之后再扩展微积分、统计和高级题型
5. 最后补齐 AI 教学闭环、发布体系与生产化能力

一句话执行建议：

> 以 `canvas-core + protocol + shared-types + Demo 已实现逻辑` 为核心资产，先把可复用能力统一迁移到 `/Users/anray/Documents/project/zhiqiran/zhiqiran-components`，优先抽取统一运行时并打通“公式输入 -> 题目作答 -> 评分反馈”的最小闭环，再通过标准包入口服务 `/Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/zhiqishu` 等消费工程。
