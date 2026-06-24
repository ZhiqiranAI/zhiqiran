export interface DocRow {
  readonly name: string;
  readonly detail: string;
}

export interface ShowcaseModule {
  readonly id: ModuleId;
  readonly title: string;
  readonly path: string;
  readonly summary: string;
  readonly packages: readonly string[];
  readonly coverage: readonly string[];
  readonly props: readonly DocRow[];
  readonly events: readonly DocRow[];
  readonly code: string;
}

export type ModuleId =
  | "core"
  | "rendering"
  | "canvas"
  | "math"
  | "questions"
  | "teaching"
  | "runtime";

export const SHOWCASE_MODULES: readonly ShowcaseModule[] = [
  {
    id: "core",
    title: "核心协议与共享类型",
    path: "/core",
    summary: "覆盖 `@zhiqiran/protocol` 与 `@zhiqiran/shared-types`，演示统一命令封装、组件类型常量和跨包共享数据结构。",
    packages: ["@zhiqiran/protocol", "@zhiqiran/shared-types"],
    coverage: [
      "命令/组件类型常量",
      "TeachingCommandEnvelope 解析",
      "统一 render props 契约",
      "共享几何、函数、样式类型示例",
    ],
    props: [
      { name: "commandId", detail: "每条统一指令的幂等主键。" },
      { name: "componentType", detail: "目标组件类别，决定命令与渲染 props 的约束。" },
      { name: "params", detail: "组件执行参数，所有运行时链路都依赖该字段。" },
      { name: "shared types", detail: "跨包共享的点、区间、函数、表格与样式结构。" },
    ],
    events: [
      { name: "parseTeachingCommandEnvelope()", detail: "解析并校验外部 JSON 指令。" },
      { name: "isTeachingCommandEnvelope()", detail: "在接入层做轻量布尔校验。" },
    ],
    code: `import {\n  BASIC_CANVAS_COMMAND_TYPES,\n  BASIC_CANVAS_COMPONENT_TYPES,\n  parseTeachingCommandEnvelope,\n} from "@zhiqiran/protocol";\n\nconst envelope = parseTeachingCommandEnvelope({\n  commandId: "cmd-1",\n  targetComponentId: "demo-math-canvas",\n  componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,\n  type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,\n  params: { width: 960, height: 540 },\n  idempotencyKey: "showcase:cmd-1",\n});`,
  },
  {
    id: "rendering",
    title: "公式渲染与编辑",
    path: "/rendering",
    summary: "覆盖 `@zhiqiran/formula-rendering` 与 `@zhiqiran/formula-editor-lite`，展示公式差异、符号面板、模板插入与受控编辑。",
    packages: ["@zhiqiran/formula-rendering", "@zhiqiran/formula-editor-lite"],
    coverage: [
      "FormulaTransformView",
      "SymbolPalette 分组/搜索/模板插入",
      "FormulaEditorLite 虚拟键盘与结构提示",
      "受控表达式回写与状态同步",
    ],
    props: [
      { name: "sourceExpression", detail: "公式变形前表达式。" },
      { name: "targetExpression", detail: "目标表达式，用于高亮差异。" },
      { name: "allowedSymbols", detail: "编辑器允许的 token 范围。" },
      { name: "onExpressionChange", detail: "编辑器表达式变化回调。" },
    ],
    events: [
      { name: "onInsertSymbol()", detail: "符号面板点击后插入具体符号。" },
      { name: "onInsertTemplate()", detail: "插入模板表达式片段。" },
      { name: "onExpressionChange()", detail: "编辑区每次变更都同步到宿主。" },
    ],
    code: `import { FormulaTransformView, SymbolPalette } from "@zhiqiran/formula-rendering";\nimport { FormulaEditorLite } from "@zhiqiran/formula-editor-lite";\n\n<FormulaTransformView sourceExpression="x+1" targetExpression="x+2" showHighlight />\n<SymbolPalette groups={["basic"]} onInsertSymbol={console.log} />\n<FormulaEditorLite initialExpression="x+1" mode="input" onExpressionChange={console.log} />`,
  },
  {
    id: "canvas",
    title: "画布与 SVG 渲染",
    path: "/canvas",
    summary: "覆盖 `@zhiqiran/canvas-core` 与 `@zhiqiran/renderer-svg`，复现画布层、视口层和 SVG 渲染抽象的真实接入方式。",
    packages: ["@zhiqiran/canvas-core", "@zhiqiran/renderer-svg"],
    coverage: [
      "MathCanvas2D / MathViewport / AxisSystem / AnnotationLayer",
      "画布尺寸、坐标系、批注与冻结交互",
      "AbstractSvgRenderer 挂载-渲染-卸载契约",
    ],
    props: [
      { name: "width / height", detail: "画布尺寸与响应式布局基准。" },
      { name: "viewport", detail: "视口范围、缩放策略和跟随行为。" },
      { name: "annotations", detail: "批注层实时渲染数据。" },
      { name: "render(target)", detail: "SVG 抽象渲染器接收目标与组件配置。" },
    ],
    events: [
      { name: "mount()", detail: "SVG 渲染器挂载到具体目标。" },
      { name: "render()", detail: "渲染当前 component payload。" },
      { name: "unmount()", detail: "在宿主卸载时释放资源。" },
    ],
    code: `import { MathCanvas2D, MathViewport, AxisSystem, AnnotationLayer } from "@zhiqiran/canvas-core";\nimport { AbstractSvgRenderer } from "@zhiqiran/renderer-svg";\n\n<MathCanvas2D width={760} height={480}>\n  <MathViewport />\n  <AxisSystem />\n  <AnnotationLayer annotations={[{ id: "hint", type: "bubble", position: { x: 1, y: 2 }, text: "检查截距" }]} />\n</MathCanvas2D>`,
  },
  {
    id: "math",
    title: "数学组件与引擎",
    path: "/math",
    summary: "覆盖 `@zhiqiran/formula-engine`、`@zhiqiran/function-algebra`、`@zhiqiran/geometry-lab`，展示表达式解析、函数联动与几何实验板。",
    packages: ["@zhiqiran/formula-engine", "@zhiqiran/function-algebra", "@zhiqiran/geometry-lab"],
    coverage: [
      "公式解析、节点拍平、标准化 stringify",
      "FunctionPlotterLite / ParameterSliderGroup 组合预览",
      "GeometryBoardLite / PointSet 几何体验",
      "函数与空间场景的真实 preview 组合",
    ],
    props: [
      { name: "expression", detail: "公式引擎待解析表达式。" },
      { name: "parameterValues", detail: "函数绘图组件的参数值快照。" },
      { name: "elements / points", detail: "几何元素与点集的输入数据。" },
      { name: "theme", detail: "几何与函数组件的视觉主题。" },
    ],
    events: [
      { name: "parse()", detail: "将公式文本解析成 AST。" },
      { name: "stringify()", detail: "将树结构转回标准表达式。" },
      { name: "onValuesChange()", detail: "滑杆组联动函数参数。" },
    ],
    code: `import { createFormulaEngine } from "@zhiqiran/formula-engine";\nimport { FunctionPlaygroundPreview, GeometryPlaygroundPreview } from "@zhiqiran/demo-playground";\n\nconst engine = createFormulaEngine();\nconst parsed = engine.parse("\\\\frac{x+1}{2}+y^2");\nconsole.log(parsed.root.kind, engine.stringify(parsed.root));\n\n<FunctionPlaygroundPreview />\n<GeometryPlaygroundPreview />`,
  },
  {
    id: "questions",
    title: "题型组件与评分链路",
    path: "/questions",
    summary: "覆盖 12 类题型包、`@zhiqiran/question-engine`、`@zhiqiran/scoring-engine` 与 `@zhiqiran/question-playground`。",
    packages: [
      "@zhiqiran/question-engine",
      "@zhiqiran/scoring-engine",
      "@zhiqiran/numeric-input-question",
      "@zhiqiran/formula-input-question",
      "@zhiqiran/single-choice-question",
      "@zhiqiran/multiple-choice-question",
      "@zhiqiran/drag-order-question",
      "@zhiqiran/equation-building-question",
      "@zhiqiran/fraction-building-question",
      "@zhiqiran/free-response-question",
      "@zhiqiran/stepwise-solution-question",
      "@zhiqiran/number-line-question",
      "@zhiqiran/graph-plotting-question",
      "@zhiqiran/geometry-construction-question",
      "@zhiqiran/question-playground",
    ],
    coverage: [
      "12 类题型统一预设切换",
      "JSON 编辑、descriptor 摘要与实时评分结果",
      "QuestionSession 提交、重试、revealed answer",
      "Tolerance scoring 样例链路",
    ],
    props: [
      { name: "definition", detail: "题目定义对象，是 question-engine 的核心输入。" },
      { name: "validator", detail: "对应题型的校验器实现。" },
      { name: "scorer", detail: "对应评分策略，如 tolerance / formula equivalence。" },
      { name: "onEvaluationChange", detail: "题型组件把评分结果回传给宿主。" },
    ],
    events: [
      { name: "submit()", detail: "提交一次作答并返回评分与反馈。" },
      { name: "reset()", detail: "重置题目会话与尝试次数。" },
      { name: "revealAnswer()", detail: "在教学流程中揭示答案。" },
    ],
    code: `import { QuestionPlayground } from "@zhiqiran/question-playground";\nimport { createQuestionSession, createNumericQuestionValidator } from "@zhiqiran/question-engine";\nimport { ToleranceMatchScoringStrategy } from "@zhiqiran/scoring-engine";\n\n<QuestionPlayground />\n\nconst session = createQuestionSession({\n  definition: {\n    id: "numeric-q1",\n    type: "numeric_input_question",\n    stem: "求近似值",\n    blanks: ["answer"],\n    correctAnswers: [3.14],\n    tolerance: 0.01,\n    maxAttempts: 2,\n  },\n  validator: createNumericQuestionValidator({\n    id: "numeric-q1",\n    type: "numeric_input_question",\n    stem: "求近似值",\n    blanks: ["answer"],\n    correctAnswers: [3.14],\n    tolerance: 0.01,\n    maxAttempts: 2,\n  }),\n  scorer: new ToleranceMatchScoringStrategy(),\n});`,
  },
  {
    id: "teaching",
    title: "教学辅助与课程编排",
    path: "/teaching",
    summary: "覆盖 `@zhiqiran/teaching-assist`、`@zhiqiran/annotation-engine`、`@zhiqiran/component-kit`、`@zhiqiran/course-config`。",
    packages: [
      "@zhiqiran/teaching-assist",
      "@zhiqiran/annotation-engine",
      "@zhiqiran/component-kit",
      "@zhiqiran/course-config",
    ],
    coverage: [
      "AiHintBubble / FocusHighlight / InlineAnnotation / KnowledgeCard / StepsPanel",
      "批注引擎状态投影与 descriptor",
      "组件宿主 mount / validate / execute",
      "课程模板校验、Lesson 组装与状态机推进",
    ],
    props: [
      { name: "position / targetElementId", detail: "教学辅助 UI 的定位信息。" },
      { name: "steps", detail: "步骤面板与分步题共用数据结构。" },
      { name: "components", detail: "component-kit 宿主的组件清单。" },
      { name: "lesson template", detail: "课程场景、组件顺序和流程配置。" },
    ],
    events: [
      { name: "onReplay()", detail: "步骤面板请求重放关键步骤。" },
      { name: "onDismiss()", detail: "知识卡片/提示气泡关闭回调。" },
      { name: "advance()", detail: "课程状态机推进到下一场景。" },
    ],
    code: `import { AiHintBubble, StepsPanel } from "@zhiqiran/teaching-assist";\nimport { createAnnotationEngine } from "@zhiqiran/annotation-engine";\nimport { assembleLessonFromTemplate, createTeachingStateMachine } from "@zhiqiran/course-config";\n\n<AiHintBubble content="先看函数的上升区间" tone="encouraging" dismissible />\n<StepsPanel title="步骤面板" steps={[{ id: "step-1", content: "先移项", status: "current" }]} />\n\nconst engine = createAnnotationEngine();\nconst lessonPlan = assembleLessonFromTemplate(template);`,
  },
  {
    id: "runtime",
    title: "运行时与联调平台",
    path: "/runtime",
    summary: "覆盖 `@zhiqiran/runtime-core`、`@zhiqiran/server-core`、`@zhiqiran/ai-gateway` 与 `@zhiqiran/demo-playground`。",
    packages: [
      "@zhiqiran/runtime-core",
      "@zhiqiran/server-core",
      "@zhiqiran/ai-gateway",
      "@zhiqiran/demo-playground",
    ],
    coverage: [
      "RuntimeEngine 批量执行命令",
      "ServerRuntime 会话、事件与审计概览",
      "AI Gateway validate / dispatch 决策",
      "现有 playground scene catalog 与预览",
    ],
    props: [
      { name: "module", detail: "运行时模块定义，决定 sceneType 与可执行组件。" },
      { name: "eventContext", detail: "运行时事件携带的会话和 actor 元数据。" },
      { name: "requestId / sessionId", detail: "AI 网关与服务端链路观测标识。" },
      { name: "sceneId", detail: "playground 预设场景的唯一标识。" },
    ],
    events: [
      { name: "executeCommands()", detail: "共享引擎执行一批运行时命令。" },
      { name: "dispatch()", detail: "AI 网关校验并转发一条教学命令。" },
      { name: "publish()", detail: "服务端事件总线收集教学事件。" },
    ],
    code: `import { basicCanvasRuntimeModule, createRuntimeEngine } from "@zhiqiran/runtime-core";\nimport { createServerRuntime } from "@zhiqiran/server-core";\nimport { createAiCommandGateway } from "@zhiqiran/ai-gateway";\n\nconst engine = createRuntimeEngine(basicCanvasRuntimeModule);\nconst runtime = createServerRuntime();\nconst gateway = createAiCommandGateway({ nowMs: () => Date.now() });`,
  },
] as const;

export const SHOWCASE_MODULE_MAP = Object.fromEntries(
  SHOWCASE_MODULES.map((module) => [module.id, module]),
) as Record<ModuleId, ShowcaseModule>;

export function getShowcaseModule(id: ModuleId): ShowcaseModule {
  return SHOWCASE_MODULE_MAP[id];
}
