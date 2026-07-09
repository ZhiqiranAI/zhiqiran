import { createElement } from "react";

import {
  DragOrderQuestion,
  createDragOrderQuestionDescriptor,
  type DragOrderQuestionProps,
} from "@zhiqiran/drag-order-question";
import {
  EquationBuildingQuestion,
  createEquationBuildingQuestionDescriptor,
  type EquationBuildingQuestionProps,
} from "@zhiqiran/equation-building-question";
import {
  FormulaInputQuestion,
  createFormulaInputQuestionDescriptor,
} from "@zhiqiran/formula-input-question";
import {
  FractionBuildingQuestion,
  createFractionBuildingQuestionDescriptor,
  type FractionBuildingQuestionProps,
} from "@zhiqiran/fraction-building-question";
import {
  FreeResponseQuestion,
  createFreeResponseQuestionDescriptor,
  type FreeResponseQuestionProps,
} from "@zhiqiran/free-response-question";
import {
  GeometryConstructionQuestion,
  createGeometryConstructionQuestionDescriptor,
  type GeometryConstructionQuestionProps,
} from "@zhiqiran/geometry-construction-question";
import {
  GraphPlottingQuestion,
  createGraphPlottingQuestionDescriptor,
} from "@zhiqiran/graph-plotting-question";
import {
  MultipleChoiceQuestion,
  createMultipleChoiceQuestionDescriptor,
} from "@zhiqiran/multiple-choice-question";
import {
  NumberLineQuestion,
  createNumberLineQuestionDescriptor,
  type NumberLineQuestionProps,
} from "@zhiqiran/number-line-question";
import {
  NumericInputQuestion,
  createNumericInputQuestionDescriptor,
  type NumericInputQuestionProps,
} from "@zhiqiran/numeric-input-question";
import {
  QUESTION_COMMAND_TYPES,
  QUESTION_COMPONENT_TYPES,
  TEACHING_ASSIST_COMMAND_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "@zhiqiran/protocol";
import {
  SingleChoiceQuestion,
  createSingleChoiceQuestionDescriptor,
} from "@zhiqiran/single-choice-question";
import {
  StepwiseSolutionQuestion,
  createStepwiseSolutionQuestionDescriptor,
} from "@zhiqiran/stepwise-solution-question";
import { createTeachingAssistDescriptor } from "@zhiqiran/teaching-assist";

import {
  TeachingAssistPreview,
  asObject,
  createCommandEnvelope,
  defineComponent,
  executeTeachingCommand,
  success,
  unknownCommand,
} from "./definition-helpers";
import type {
  DragOrderDemoConfig,
  EquationBuildingDemoConfig,
  FormulaDemoConfig,
  FractionBuildingDemoConfig,
  FreeResponseDemoConfig,
  GeometryConstructionDemoConfig,
  GraphDemoConfig,
  LabComponentDefinition,
  MultipleChoiceDemoConfig,
  NumberLineDemoConfig,
  NumericInputDemoConfig,
  SingleChoiceDemoConfig,
  StepwiseSolutionDemoConfig,
  TeachingDemoConfig,
} from "./types";

const formulaConfig: FormulaDemoConfig = {
  id: "formula-q1",
  type: QUESTION_COMPONENT_TYPES.formulaInputQuestion,
  title: "公式输入题",
  stem: "输入一个与 x + y 等价的表达式，并观察结构提示与符号面板联动。",
  expectedExpression: "x+y",
  equivalenceRules: ["commutative_addition"],
  showStructureHint: true,
  allowSymbolPalette: true,
  maxAttempts: 2,
};

const graphConfig: GraphDemoConfig = {
  id: "graph-q1",
  type: QUESTION_COMPONENT_TYPES.graphPlottingQuestion,
  title: "图形作答题",
  stem: "在坐标系中绘制线段 AB。",
  taskDescription: "连接点 A(0,0) 与点 B(4,2)，并观察参考点与容差变化。",
  graphConfig: {
    showGrid: true,
    showCoordinates: true,
    showMeasurements: false,
    snapToGrid: true,
    snapToAngle: false,
    allowConstruction: false,
    allowDrag: false,
    theme: "classic",
  },
  expectedShapes: [
    {
      id: "segment-1",
      type: "segment",
      from: { x: 0, y: 0 },
      to: { x: 4, y: 2 },
    },
  ],
  allowFreehand: false,
  snapRules: {
    snapToGrid: true,
    gridStep: 1,
  },
  referencePoints: [
    { id: "origin", label: "O", position: { x: 0, y: 0 } },
    { id: "point-a", label: "A", position: { x: 0, y: 0 } },
  ],
  tolerance: 0.25,
  maxAttempts: 2,
};

const teachingConfig: TeachingDemoConfig = {
  inlineAnnotations: [
    {
      title: "行内批注",
      text: "先明确已知条件",
      position: { x: 12, y: 12 },
      dismissible: true,
      temporary: false,
      arrow: false,
    },
  ],
  focusHighlight: null,
  aiHintBubble: {
    title: "AI 提示",
    content: "观察函数的截距与斜率关系。",
    position: { x: 0, y: 0 },
    tone: "encouraging",
    dismissible: true,
  },
  stepsPanel: {
    title: "步骤面板",
    steps: [
      { id: "step-1", content: "先定位关键数据", status: "completed" },
      { id: "step-2", content: "再构造图像或表达式", status: "current" },
      { id: "step-3", content: "最后做结果核验", status: "pending" },
    ],
    showNumbers: true,
    collapsible: true,
    highlightCurrentStep: true,
    allowReplay: true,
    collapsed: false,
  },
  knowledgeCard: {
    titleLabel: "知识卡片",
    title: "斜率提示",
    content: "当图像上升时，斜率为正；当图像下降时，斜率为负。",
    type: "note",
    severity: "medium",
    example: "y = 2x + 1 的斜率为 2。",
    showIcon: true,
    pinned: false,
  },
};

const numericInputConfig: NumericInputDemoConfig = {
  id: "numeric-input",
  type: QUESTION_COMPONENT_TYPES.numericInputQuestion,
  title: "数字填空题",
  stem: "计算 2 + 3 的结果，并观察容差与尝试次数控制。",
  blanks: [{ id: "b1", type: "number", expected: 5, tolerance: 0 }],
  maxAttempts: 3,
};

function toNumericInputProps(config: NumericInputDemoConfig): NumericInputQuestionProps {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.stem,
    blanks: config.blanks.map((_, index) => `空位 ${index + 1}`),
    correctAnswers: config.blanks.map((blank) => blank.expected),
    tolerance: config.blanks[0]?.tolerance ?? 0,
    feedbackMode: "immediate",
    showUnits: false,
    acceptEquivalent: false,
    maxAttempts: config.maxAttempts,
  };
}

const singleChoiceConfig: SingleChoiceDemoConfig = {
  id: "single-choice",
  type: QUESTION_COMPONENT_TYPES.singleChoiceQuestion,
  title: "单选题",
  question: "以下哪个是偶数？",
  options: [
    { id: "o1", text: "1" },
    { id: "o2", text: "2" },
    { id: "o3", text: "3" },
  ],
  correctOptionId: "o2",
  maxAttempts: 1,
};

function toSingleChoiceProps(config: SingleChoiceDemoConfig) {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.question,
    question: config.question,
    options: config.options.map((option, index) => ({
      id: option.id,
      label: String.fromCharCode(65 + index),
      text: option.text,
    })),
    correctOptionId: config.correctOptionId,
    shuffleOptions: false,
    displayMode: "list" as const,
    maxAttempts: config.maxAttempts,
  };
}

const multipleChoiceConfig: MultipleChoiceDemoConfig = {
  id: "multiple-choice",
  type: QUESTION_COMPONENT_TYPES.multipleChoiceQuestion,
  title: "多选题",
  question: "以下哪些是质数？",
  options: [
    { id: "o1", text: "2" },
    { id: "o2", text: "3" },
    { id: "o3", text: "4" },
  ],
  correctOptionIds: ["o1", "o2"],
  maxAttempts: 2,
};

function toMultipleChoiceProps(config: MultipleChoiceDemoConfig) {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.question,
    question: config.question,
    options: config.options.map((option, index) => ({
      id: option.id,
      label: String.fromCharCode(65 + index),
      text: option.text,
    })),
    correctOptionIds: config.correctOptionIds,
    shuffleOptions: false,
    maxAttempts: config.maxAttempts,
  };
}

const dragOrderConfig: DragOrderDemoConfig = {
  id: "drag-order",
  type: QUESTION_COMPONENT_TYPES.dragOrderQuestion,
  title: "拖拽排序题",
  question: "请按从小到大排序：",
  items: [
    { id: "i1", content: "1" },
    { id: "i2", content: "3" },
    { id: "i3", content: "2" },
  ],
  expectedOrder: ["i1", "i3", "i2"],
};

function toDragOrderProps(config: DragOrderDemoConfig): DragOrderQuestionProps {
  const itemMap = new Map(config.items.map((item) => [item.id, item.content]));

  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.question,
    items: config.items.map((item) => item.content),
    correctOrder: config.expectedOrder.map((id) => itemMap.get(id) ?? id),
    verticalList: true,
    showNumbers: true,
    lockedItems: [],
    maxAttempts: 2,
  };
}

const equationBuildingConfig: EquationBuildingDemoConfig = {
  id: "equation-building",
  type: QUESTION_COMPONENT_TYPES.equationBuildingQuestion,
  title: "等式构造题",
  question: "构造一个和为 5 的等式",
  template: "{slot1} + {slot2} = 5",
  tokens: [
    { id: "t1", content: "2" },
    { id: "t2", content: "3" },
  ],
  expected: { slot1: "t1", slot2: "t2" },
};

function toEquationBuildingProps(
  config: EquationBuildingDemoConfig,
): EquationBuildingQuestionProps {
  const targetSlots = Object.keys(config.expected);
  const tokenMap = new Map(config.tokens.map((token) => [token.id, token.content]));
  const correctConstruction = targetSlots
    .map((slotId) => tokenMap.get(config.expected[slotId] ?? "") ?? "")
    .join(" ")
    .trim();

  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.question,
    template: config.template,
    availableTokens: config.tokens.map((token) => token.content),
    targetSlots,
    correctConstruction,
    randomizeOrder: false,
    showHints: true,
    maxAttempts: 2,
  };
}

const fractionBuildingConfig: FractionBuildingDemoConfig = {
  id: "fraction-building",
  type: QUESTION_COMPONENT_TYPES.fractionBuildingQuestion,
  title: "分数构造题",
  question: "构造一个值为 1/2 的分数",
  targetValue: 0.5,
  numerators: [{ id: "n1", value: 1 }],
  denominators: [{ id: "d1", value: 2 }],
};

function toFractionBuildingProps(
  config: FractionBuildingDemoConfig,
): FractionBuildingQuestionProps {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.question,
    targetValue:
      config.targetValue === 0.5
        ? "1/2"
        : Number.isInteger(config.targetValue)
          ? String(config.targetValue)
          : String(config.targetValue),
    numerators: config.numerators.map((item) => String(item.value)),
    denominators: config.denominators.map((item) => String(item.value)),
    acceptEquivalent: true,
    simplifyRequired: false,
    showVisual: true,
    maxAttempts: 2,
  };
}

const numberLineConfig: NumberLineDemoConfig = {
  id: "number-line",
  type: QUESTION_COMPONENT_TYPES.numberLineQuestion,
  title: "数轴作答题",
  question: "标出 2 的位置。",
  range: { min: -5, max: 5 },
  expectedPoints: [2],
};

function toNumberLineProps(config: NumberLineDemoConfig): NumberLineQuestionProps {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.question,
    numberLineConfig: {
      range: [config.range.min, config.range.max],
      tickStep: 1,
      showTickLabels: true,
      showArrows: true,
      showZero: config.range.min <= 0 && config.range.max >= 0,
      snapToInteger: true,
      showIntervals: true,
      showDirectionHint: true,
    },
    expectedAnswer: config.expectedPoints.map((value, index) => ({
      id: `point-${index + 1}`,
      type: "point" as const,
      value,
      label: `P${index + 1}`,
      endpointStyle: "closed" as const,
    })),
    referencePoints: [
      {
        id: "origin",
        type: "point" as const,
        value: 0,
        label: "0",
      },
    ],
    tolerance: 0.1,
    maxAttempts: 2,
  };
}

const freeResponseConfig: FreeResponseDemoConfig = {
  id: "free-response",
  type: QUESTION_COMPONENT_TYPES.freeResponseQuestion,
  title: "开放作答题",
  prompt: "请用一句话说明为什么答案成立。",
  expectedKeywords: ["因为"],
};

function toFreeResponseProps(
  config: FreeResponseDemoConfig,
): FreeResponseQuestionProps {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.title,
    prompt: config.prompt,
    placeholder: "请输入你的说明或推理。",
    maxLength: 120,
    useMathTokens: true,
    expectedKeywords: config.expectedKeywords,
    rubric: [
      {
        id: "logic",
        description: "说明结论成立的关键原因",
        keywords: config.expectedKeywords,
        score: 1,
      },
    ],
    autosave: true,
    maxAttempts: 2,
  };
}

const stepwiseSolutionConfig: StepwiseSolutionDemoConfig = {
  id: "stepwise-solution",
  type: QUESTION_COMPONENT_TYPES.stepwiseSolutionQuestion,
  title: "分步作答题",
  steps: [
    { id: "s1", content: "先化简左边表达式" },
    { id: "s2", content: "再将结果代入验证" },
  ],
};

function toStepwiseSolutionProps(config: StepwiseSolutionDemoConfig) {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: config.title,
    steps: config.steps.map((step) => ({
      id: step.id,
      prompt: step.content,
    })),
    validationPerStep: true,
    allowBacktrack: true,
    showStepHints: true,
    showStepScore: false,
  };
}

const geometryConstructionConfig: GeometryConstructionDemoConfig = {
  id: "geometry-construction",
  type: QUESTION_COMPONENT_TYPES.geometryConstructionQuestion,
  title: "几何构造题",
  taskDescription: "请构造线段 AB 的中点。",
  initialElements: [],
  expectedConstruction: {},
};

function toGeometryConstructionProps(
  config: GeometryConstructionDemoConfig,
): GeometryConstructionQuestionProps {
  return {
    id: config.id,
    type: config.type,
    title: config.title,
    stem: "请根据任务描述完成几何构造，并使用辅助线验证结果。",
    taskDescription: config.taskDescription,
    initialElements: [
      { id: "point-a", type: "point", label: "A", position: { x: -4, y: 0 } },
      { id: "point-b", type: "point", label: "B", position: { x: 4, y: 0 } },
      {
        id: "segment-ab",
        type: "line",
        from: { x: -4, y: 0 },
        to: { x: 4, y: 0 },
      },
    ],
    allowedTools: ["点", "线段", "中垂线"],
    expectedConstruction: {
      requiredTool: "中垂线",
      options: [
        {
          id: "midpoint",
          label: "作出 AB 的中点 M",
          answer: { midpoint: "M" },
          elements: [
            { id: "point-m", type: "point", label: "M", position: { x: 0, y: 0 } },
            {
              id: "perpendicular-bisector",
              type: "line",
              from: { x: 0, y: -4 },
              to: { x: 0, y: 4 },
            },
          ],
        },
      ],
      auxiliaryLines: [
        {
          id: "guide-bisector",
          type: "line",
          from: { x: 0, y: -4 },
          to: { x: 0, y: 4 },
        },
      ],
      steps: ["连接 A、B", "作线段 AB 的中垂线", "标记中点 M"],
    },
    showConstructionSteps: true,
    maxAttempts: 2,
  };
}

const formulaDefinition = defineComponent<FormulaDemoConfig>({
  id: "formula-input",
  title: "公式输入题",
  group: "题目作答",
  packageName: "@zhiqiran/formula-input-question",
  componentType: QUESTION_COMPONENT_TYPES.formulaInputQuestion,
  description: "验证公式作答、等价规则和符号面板联动。",
  focus: "公式作答与结构提示",
  coverage: ["expectedExpression", "equivalenceRules", "showStructureHint", "allowSymbolPalette"],
  planReference: "10.1 / 12.2",
  tags: ["公式编辑", "等价验证", "题型"],
  defaultConfig: formulaConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-formula-hint",
    targetComponentId: formulaConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.formulaInputQuestion,
    type: QUESTION_COMMAND_TYPES.showStructureHint,
    params: { enabled: true },
  }),
  configFields: [
    { path: "stem", label: "题干", description: "题目说明。", kind: "textarea" },
    { path: "expectedExpression", label: "目标表达式", description: "用于等价判断。", kind: "text" },
    { path: "equivalenceRules", label: "等价规则", description: "使用逗号分隔规则名。", kind: "list" },
    { path: "showStructureHint", label: "结构提示", description: "切换结构提示。", kind: "switch" },
    { path: "allowSymbolPalette", label: "符号面板", description: "切换符号面板显隐。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "选择本次执行的教学指令。", kind: "select", options: [
      { label: "显示结构提示", value: QUESTION_COMMAND_TYPES.showStructureHint },
      { label: "切换目标表达式", value: "switch_expected_expression" },
      { label: "重置题目", value: QUESTION_COMMAND_TYPES.resetQuestion },
    ] },
    { path: "params.enabled", label: "启用开关", description: "结构提示开关。", kind: "switch" },
    { path: "params.expectedExpression", label: "新目标表达式", description: "切换为新的目标表达式。", kind: "text" },
  ],
  commandTemplates: [
    {
      id: "formula-hint",
      title: "打开结构提示",
      description: "强制开启结构提示。",
      payload: createCommandEnvelope({
        commandId: "cmd-formula-hint",
        targetComponentId: formulaConfig.id,
        componentType: QUESTION_COMPONENT_TYPES.formulaInputQuestion,
        type: QUESTION_COMMAND_TYPES.showStructureHint,
        params: { enabled: true },
      }),
    },
  ],
  renderPreview(config, previewSeed) {
    return createElement(FormulaInputQuestion, { ...config, key: `${config.id}-${previewSeed}` });
  },
  createDescriptor(config) {
    return createFormulaInputQuestionDescriptor(config);
  },
  createSummary(config) {
    return [
      { label: "目标表达式", value: config.expectedExpression },
      { label: "等价规则", value: String(config.equivalenceRules.length) },
      { label: "符号面板", value: config.allowSymbolPalette ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (type === QUESTION_COMMAND_TYPES.showStructureHint) {
      return success(
        { ...config, showStructureHint: Boolean(params.enabled ?? true) },
        "结构提示已更新",
        "公式结构提示按指令切换。",
      );
    }
    if (type === "switch_expected_expression") {
      return success(
        { ...config, expectedExpression: String(params.expectedExpression ?? "\\frac{x}{2}") },
        "目标表达式已切换",
        "可以在真实组件中继续验证新的等价规则。",
        true,
      );
    }
    if (type === QUESTION_COMMAND_TYPES.resetQuestion) {
      return success(config, "预览已重置", "组件已重新挂载，进入新的尝试周期。", true);
    }
    return unknownCommand(config, "公式输入题", type);
  },
});

const graphDefinition = defineComponent<GraphDemoConfig>({
  id: "graph-plotting",
  title: "图形绘制题",
  group: "题目作答",
  packageName: "@zhiqiran/graph-plotting-question",
  componentType: QUESTION_COMPONENT_TYPES.graphPlottingQuestion,
  description: "观察图形配置、参考点、容差和绘图主题变化。",
  focus: "图形配置与评分容差",
  coverage: ["graphConfig.theme", "referencePoints", "allowFreehand", "tolerance"],
  planReference: "7.1 / 12.8",
  tags: ["图形作答", "坐标系", "绘制验证"],
  defaultConfig: graphConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-graph-reference",
    targetComponentId: graphConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.graphPlottingQuestion,
    type: QUESTION_COMMAND_TYPES.showReferencePoint,
    params: { label: "B", x: 4, y: 2 },
  }),
  configFields: [
    { path: "taskDescription", label: "任务说明", description: "图形题的操作说明。", kind: "textarea" },
    { path: "graphConfig.theme", label: "主题", description: "切换绘图主题。", kind: "select", options: [
      { label: "classic", value: "classic" },
      { label: "soft", value: "soft" },
    ] },
    { path: "allowFreehand", label: "自由绘制", description: "控制是否允许自由绘图。", kind: "switch" },
    { path: "tolerance", label: "容差", description: "控制判定阈值。", kind: "number", min: 0.05, max: 1, step: 0.05 },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "图形类指令模板。", kind: "select", options: [
      { label: "增加参考点", value: QUESTION_COMMAND_TYPES.showReferencePoint },
      { label: "切换自由绘制", value: "toggle_freehand" },
      { label: "收紧容差", value: "tighten_tolerance" },
      { label: "重置题目", value: QUESTION_COMMAND_TYPES.resetQuestion },
    ] },
    { path: "params.label", label: "点标签", description: "新增参考点标签。", kind: "text" },
    { path: "params.x", label: "X 坐标", description: "参考点横坐标。", kind: "number", min: -10, max: 10, step: 1 },
    { path: "params.y", label: "Y 坐标", description: "参考点纵坐标。", kind: "number", min: -10, max: 10, step: 1 },
  ],
  commandTemplates: [
    {
      id: "graph-ref",
      title: "加入目标点 B",
      description: "快速补充一个参考点。",
      payload: createCommandEnvelope({
        commandId: "cmd-graph-reference",
        targetComponentId: graphConfig.id,
        componentType: QUESTION_COMPONENT_TYPES.graphPlottingQuestion,
        type: QUESTION_COMMAND_TYPES.showReferencePoint,
        params: { label: "B", x: 4, y: 2 },
      }),
    },
  ],
  renderPreview(config, previewSeed) {
    return createElement(GraphPlottingQuestion, { ...config, key: `${config.id}-${previewSeed}` });
  },
  createDescriptor(config) {
    return createGraphPlottingQuestionDescriptor(config);
  },
  createSummary(config) {
    return [
      { label: "主题", value: config.graphConfig.theme },
      { label: "参考点数", value: String(config.referencePoints?.length ?? 0) },
      { label: "自由绘制", value: config.allowFreehand ? "允许" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const type = String(command.type ?? "");
    const params = asObject(command.params);
    if (type === QUESTION_COMMAND_TYPES.showReferencePoint) {
      return success(
        {
          ...config,
          referencePoints: [
            ...(config.referencePoints ?? []),
            {
              id: `ref-${Date.now()}`,
              label: String(params.label ?? "P"),
              position: { x: Number(params.x ?? 0), y: Number(params.y ?? 0) },
            },
          ],
        },
        "参考点已加入",
        "预览画布已同步新的参考点。",
      );
    }
    if (type === "toggle_freehand") {
      return success({ ...config, allowFreehand: !config.allowFreehand }, "自由绘制已切换", "可以观察控制项对题型行为的影响。");
    }
    if (type === "tighten_tolerance") {
      return success({ ...config, tolerance: 0.1 }, "容差已更新", "评分阈值变得更加严格。");
    }
    if (type === QUESTION_COMMAND_TYPES.resetQuestion) {
      return success(config, "图形题已重置", "重新挂载图形题并清空当前尝试。", true);
    }
    return unknownCommand(config, "图形绘制题", type);
  },
});

const teachingDefinition = defineComponent<TeachingDemoConfig>({
  id: "teaching-assist",
  title: "教学辅助面板",
  group: "教学辅助",
  packageName: "@zhiqiran/teaching-assist",
  componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
  description: "统一调试提示气泡、步骤面板和知识卡片。",
  focus: "教学指令与面板编排",
  coverage: ["aiHintBubble", "stepsPanel", "knowledgeCard", "inlineAnnotations"],
  planReference: "11.1 - 11.5",
  tags: ["教学辅助", "步骤面板", "知识卡片"],
  defaultConfig: teachingConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-teaching-step",
    targetComponentId: "steps_panel",
    componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
    type: TEACHING_ASSIST_COMMAND_TYPES.appendStep,
    params: { content: "补充一个新的步骤", reason: "用于课堂演示" },
  }),
  configFields: [
    { path: "aiHintBubble.content", label: "提示内容", description: "浮层中展示的提示文本。", kind: "textarea" },
    { path: "stepsPanel.collapsed", label: "步骤折叠", description: "控制步骤面板折叠状态。", kind: "switch" },
    { path: "knowledgeCard.content", label: "知识卡片内容", description: "知识说明正文。", kind: "textarea" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "教学辅助协议动作。", kind: "select", options: [
      { label: "追加步骤", value: TEACHING_ASSIST_COMMAND_TYPES.appendStep },
      { label: "高亮步骤", value: TEACHING_ASSIST_COMMAND_TYPES.highlightStep },
      { label: "显示提示气泡", value: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble },
      { label: "显示知识卡片", value: TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard },
      { label: "清空步骤", value: TEACHING_ASSIST_COMMAND_TYPES.clearSteps },
    ] },
    { path: "params.content", label: "内容", description: "步骤、提示或知识卡片内容。", kind: "textarea" },
    { path: "params.reason", label: "原因", description: "步骤附带说明。", kind: "text" },
    { path: "params.stepId", label: "步骤 ID", description: "用于高亮已有步骤。", kind: "text" },
  ],
  commandTemplates: [
    {
      id: "teaching-step",
      title: "追加讲解步骤",
      description: "向步骤面板插入一个新的当前步骤。",
      payload: createCommandEnvelope({
        commandId: "cmd-teaching-step",
        targetComponentId: "steps_panel",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel,
        type: TEACHING_ASSIST_COMMAND_TYPES.appendStep,
        params: { content: "检查图像与表达式是否一致", reason: "确保学生能完成最终核验" },
      }),
    },
  ],
  renderPreview(config) {
    return createElement(TeachingAssistPreview, { config });
  },
  createDescriptor(config) {
    return createTeachingAssistDescriptor(config);
  },
  createSummary(config) {
    return [
      { label: "步骤数", value: String(config.stepsPanel.steps.length) },
      { label: "提示气泡", value: config.aiHintBubble ? "显示中" : "已关闭" },
      { label: "知识卡片", value: config.knowledgeCard ? "可见" : "无" },
    ];
  },
  executeCommand(command, config) {
    return executeTeachingCommand(command, config);
  },
});

function createSimpleQuestionDefinition<TConfig extends NumericInputDemoConfig | SingleChoiceDemoConfig | MultipleChoiceDemoConfig | DragOrderDemoConfig | EquationBuildingDemoConfig | FractionBuildingDemoConfig | NumberLineDemoConfig | FreeResponseDemoConfig | StepwiseSolutionDemoConfig | GeometryConstructionDemoConfig>(
  definition: LabComponentDefinition<TConfig>,
): LabComponentDefinition<TConfig> {
  return defineComponent(definition);
}

const numericInputDefinition = createSimpleQuestionDefinition<NumericInputDemoConfig>({
  id: "numeric-input",
  title: "数字填空题",
  group: "题目作答",
  packageName: "@zhiqiran/numeric-input-question",
  componentType: QUESTION_COMPONENT_TYPES.numericInputQuestion,
  description: "覆盖数字填空、容差和验证反馈。",
  focus: "数值作答与容差校验",
  coverage: ["blanks", "maxAttempts"],
  planReference: "12.1",
  tags: ["数字填空", "验证"],
  defaultConfig: numericInputConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-ni",
    targetComponentId: numericInputConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.numericInputQuestion,
    type: QUESTION_COMMAND_TYPES.validateAnswer,
    params: {},
  }),
  configFields: [
    { path: "stem", label: "题干", description: "题目内容。", kind: "textarea" },
    { path: "blanks.0.expected", label: "标准答案", description: "第一个空位的正确值。", kind: "number", step: 1 },
    { path: "blanks.0.tolerance", label: "容差", description: "数值判定容差。", kind: "number", min: 0, max: 5, step: 0.1 },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "执行验证或重置。", kind: "select", options: [
    { label: "验证答案", value: QUESTION_COMMAND_TYPES.validateAnswer },
    { label: "错误提示", value: QUESTION_COMMAND_TYPES.showIncorrectHint },
    { label: "重置题目", value: QUESTION_COMMAND_TYPES.resetQuestion },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(NumericInputQuestion, {
      ...toNumericInputProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createNumericInputQuestionDescriptor(toNumericInputProps(config));
  },
  createSummary(config) {
    return [
      { label: "空位数量", value: String(config.blanks.length) },
      { label: "标准答案", value: String(config.blanks[0]?.expected ?? "-") },
      { label: "容差", value: String(config.blanks[0]?.tolerance ?? 0) },
    ];
  },
  executeCommand(command, config) {
    if (command.type === QUESTION_COMMAND_TYPES.resetQuestion) {
      return success(config, "数字题已重置", "重新挂载组件以开始新的尝试。", true);
    }
    return success(config, "数字题指令已执行", "数字填空题的提示或校验流程已记录。");
  },
});

const singleChoiceDefinition = createSimpleQuestionDefinition<SingleChoiceDemoConfig>({
  id: "single-choice",
  title: "单选题",
  group: "题目作答",
  packageName: "@zhiqiran/single-choice-question",
  componentType: QUESTION_COMPONENT_TYPES.singleChoiceQuestion,
  description: "覆盖选项高亮、正确选项揭示和尝试控制。",
  focus: "选项反馈与提示",
  coverage: ["options", "correctOptionId"],
  planReference: "12.3",
  tags: ["单选", "提示"],
  defaultConfig: singleChoiceConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-sc",
    targetComponentId: singleChoiceConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.singleChoiceQuestion,
    type: QUESTION_COMMAND_TYPES.highlightOption,
    params: { optionId: "o2" },
  }),
  configFields: [
    { path: "question", label: "题目", description: "题干内容。", kind: "textarea" },
    { path: "correctOptionId", label: "正确选项 ID", description: "正确选项标识。", kind: "text" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "单选题相关动作。", kind: "select", options: [
    { label: "高亮选项", value: QUESTION_COMMAND_TYPES.highlightOption },
    { label: "揭示正确项", value: QUESTION_COMMAND_TYPES.revealCorrectOption },
    { label: "选择提示", value: QUESTION_COMMAND_TYPES.showChoiceHint },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(SingleChoiceQuestion, { ...toSingleChoiceProps(config), key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createSingleChoiceQuestionDescriptor(toSingleChoiceProps(config));
  },
  createSummary(config) {
    return [
      { label: "选项数量", value: String(config.options.length) },
      { label: "正确选项", value: config.correctOptionId },
      { label: "尝试次数", value: String(config.maxAttempts) },
    ];
  },
  executeCommand(command, config) {
    return success(config, "单选指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const multipleChoiceDefinition = createSimpleQuestionDefinition<MultipleChoiceDemoConfig>({
  id: "multiple-choice",
  title: "多选题",
  group: "题目作答",
  packageName: "@zhiqiran/multiple-choice-question",
  componentType: QUESTION_COMPONENT_TYPES.multipleChoiceQuestion,
  description: "覆盖多选高亮、排除提示与正确集合揭示。",
  focus: "多选反馈与解释",
  coverage: ["options", "correctOptionIds"],
  planReference: "12.4",
  tags: ["多选", "集合反馈"],
  defaultConfig: multipleChoiceConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-mc",
    targetComponentId: multipleChoiceConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.multipleChoiceQuestion,
    type: QUESTION_COMMAND_TYPES.highlightOptions,
    params: { optionIds: ["o1", "o2"] },
  }),
  configFields: [
    { path: "question", label: "题目", description: "题干内容。", kind: "textarea" },
    { path: "correctOptionIds", label: "正确选项 IDs", description: "使用逗号分隔多个选项。", kind: "list" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "多选题相关动作。", kind: "select", options: [
    { label: "高亮选项组", value: QUESTION_COMMAND_TYPES.highlightOptions },
    { label: "排除法提示", value: QUESTION_COMMAND_TYPES.showEliminationHint },
    { label: "揭示正确集合", value: QUESTION_COMMAND_TYPES.revealCorrectSet },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(MultipleChoiceQuestion, { ...toMultipleChoiceProps(config), key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createMultipleChoiceQuestionDescriptor(toMultipleChoiceProps(config));
  },
  createSummary(config) {
    return [
      { label: "选项数量", value: String(config.options.length) },
      { label: "正确答案数", value: String(config.correctOptionIds.length) },
      { label: "尝试次数", value: String(config.maxAttempts) },
    ];
  },
  executeCommand(command, config) {
    return success(config, "多选指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const dragOrderDefinition = createSimpleQuestionDefinition<DragOrderDemoConfig>({
  id: "drag-order",
  title: "拖拽排序题",
  group: "题目作答",
  packageName: "@zhiqiran/drag-order-question",
  componentType: QUESTION_COMPONENT_TYPES.dragOrderQuestion,
  description: "覆盖拖拽排序、位置提示和重排逻辑。",
  focus: "排序提示与步骤反馈",
  coverage: ["items", "expectedOrder"],
  planReference: "12.5",
  tags: ["拖拽", "排序"],
  defaultConfig: dragOrderConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-do",
    targetComponentId: dragOrderConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.dragOrderQuestion,
    type: QUESTION_COMMAND_TYPES.showOrderHint,
    params: {},
  }),
  configFields: [
    { path: "question", label: "题目", description: "排序题干。", kind: "textarea" },
    { path: "expectedOrder", label: "标准顺序", description: "使用逗号写入项 ID 顺序。", kind: "list" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "排序题相关动作。", kind: "select", options: [
    { label: "排序提示", value: QUESTION_COMMAND_TYPES.showOrderHint },
    { label: "揭示下一位置", value: QUESTION_COMMAND_TYPES.revealNextPosition },
    { label: "打乱项目", value: QUESTION_COMMAND_TYPES.shuffleItems },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(DragOrderQuestion, {
      ...toDragOrderProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createDragOrderQuestionDescriptor(toDragOrderProps(config));
  },
  createSummary(config) {
    return [
      { label: "项目数量", value: String(config.items.length) },
      { label: "标准顺序", value: config.expectedOrder.join(" -> ") },
      { label: "题型焦点", value: "顺序关系" },
    ];
  },
  executeCommand(command, config) {
    if (command.type === QUESTION_COMMAND_TYPES.shuffleItems) {
      return success({ ...config, items: [...config.items].reverse() }, "项目顺序已打乱", "已切换为另一组展示顺序。", true);
    }
    return success(config, "排序指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const equationBuildingDefinition = createSimpleQuestionDefinition<EquationBuildingDemoConfig>({
  id: "equation-building",
  title: "等式构造题",
  group: "题目作答",
  packageName: "@zhiqiran/equation-building-question",
  componentType: QUESTION_COMPONENT_TYPES.equationBuildingQuestion,
  description: "覆盖槽位提示、结构提示和等式构造验证。",
  focus: "槽位引导与结构匹配",
  coverage: ["template", "tokens", "expected"],
  planReference: "12.6",
  tags: ["等式构造", "槽位"],
  defaultConfig: equationBuildingConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-eb",
    targetComponentId: equationBuildingConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.equationBuildingQuestion,
    type: QUESTION_COMMAND_TYPES.showStructureHint,
    params: {},
  }),
  configFields: [
    { path: "question", label: "题目", description: "题干内容。", kind: "textarea" },
    { path: "template", label: "模板", description: "槽位模板字符串。", kind: "text" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "构造题相关动作。", kind: "select", options: [
    { label: "结构提示", value: QUESTION_COMMAND_TYPES.showStructureHint },
    { label: "高亮槽位", value: QUESTION_COMMAND_TYPES.highlightSlot },
    { label: "揭示 token", value: QUESTION_COMMAND_TYPES.revealToken },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(EquationBuildingQuestion, {
      ...toEquationBuildingProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createEquationBuildingQuestionDescriptor(toEquationBuildingProps(config));
  },
  createSummary(config) {
    return [
      { label: "模板", value: config.template },
      { label: "可用 token", value: String(config.tokens.length) },
      { label: "目标槽位", value: String(Object.keys(config.expected).length) },
    ];
  },
  executeCommand(command, config) {
    return success(config, "构造指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const fractionBuildingDefinition = createSimpleQuestionDefinition<FractionBuildingDemoConfig>({
  id: "fraction-building",
  title: "分数构造题",
  group: "题目作答",
  packageName: "@zhiqiran/fraction-building-question",
  componentType: QUESTION_COMPONENT_TYPES.fractionBuildingQuestion,
  description: "覆盖分子分母提示、等价分数引导和结果验证。",
  focus: "分数等价与构造引导",
  coverage: ["targetValue", "numerators", "denominators"],
  planReference: "12.7",
  tags: ["分数构造", "等价分数"],
  defaultConfig: fractionBuildingConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-fb",
    targetComponentId: fractionBuildingConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.fractionBuildingQuestion,
    type: QUESTION_COMMAND_TYPES.showEquivalenceHint,
    params: {},
  }),
  configFields: [
    { path: "question", label: "题目", description: "题干内容。", kind: "textarea" },
    { path: "targetValue", label: "目标值", description: "目标分数值。", kind: "number", step: 0.1 },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "分数题相关动作。", kind: "select", options: [
    { label: "等价提示", value: QUESTION_COMMAND_TYPES.showEquivalenceHint },
    { label: "高亮分子", value: QUESTION_COMMAND_TYPES.highlightNumerator },
    { label: "高亮分母", value: QUESTION_COMMAND_TYPES.highlightDenominator },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(FractionBuildingQuestion, {
      ...toFractionBuildingProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createFractionBuildingQuestionDescriptor(toFractionBuildingProps(config));
  },
  createSummary(config) {
    return [
      { label: "目标值", value: String(config.targetValue) },
      { label: "分子候选", value: String(config.numerators.length) },
      { label: "分母候选", value: String(config.denominators.length) },
    ];
  },
  executeCommand(command, config) {
    return success(config, "分数提示已执行", `已执行 ${String(command.type)}。`);
  },
});

const numberLineDefinition = createSimpleQuestionDefinition<NumberLineDemoConfig>({
  id: "number-line",
  title: "数轴作答题",
  group: "题目作答",
  packageName: "@zhiqiran/number-line-question",
  componentType: QUESTION_COMPONENT_TYPES.numberLineQuestion,
  description: "覆盖数轴定位、端点提示和区间作答反馈。",
  focus: "数轴定位与区间判断",
  coverage: ["range", "expectedPoints"],
  planReference: "12.10",
  tags: ["数轴作答", "端点提示"],
  defaultConfig: numberLineConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-nl",
    targetComponentId: numberLineConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.numberLineQuestion,
    type: QUESTION_COMMAND_TYPES.showEndpointHint,
    params: {},
  }),
  configFields: [
    { path: "question", label: "题目", description: "题干内容。", kind: "textarea" },
    { path: "range.min", label: "范围起点", description: "数轴最小值。", kind: "number", step: 1 },
    { path: "range.max", label: "范围终点", description: "数轴最大值。", kind: "number", step: 1 },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "数轴题相关动作。", kind: "select", options: [
    { label: "端点提示", value: QUESTION_COMMAND_TYPES.showEndpointHint },
    { label: "校验答案", value: QUESTION_COMMAND_TYPES.validateNumberLineAnswer },
    { label: "揭示答案", value: QUESTION_COMMAND_TYPES.revealAnswer },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(NumberLineQuestion, {
      ...toNumberLineProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createNumberLineQuestionDescriptor(toNumberLineProps(config));
  },
  createSummary(config) {
    return [
      { label: "范围", value: `${config.range.min} ~ ${config.range.max}` },
      { label: "目标点数", value: String(config.expectedPoints.length) },
      { label: "题型焦点", value: "位置与端点" },
    ];
  },
  executeCommand(command, config) {
    return success(config, "数轴指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const freeResponseDefinition = createSimpleQuestionDefinition<FreeResponseDemoConfig>({
  id: "free-response",
  title: "开放作答题",
  group: "题目作答",
  packageName: "@zhiqiran/free-response-question",
  componentType: QUESTION_COMPONENT_TYPES.freeResponseQuestion,
  description: "覆盖关键词提示、评分提示与开放式回答承载。",
  focus: "开放作答与关键词引导",
  coverage: ["prompt", "expectedKeywords"],
  planReference: "12.11",
  tags: ["开放题", "关键词"],
  defaultConfig: freeResponseConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-fr",
    targetComponentId: freeResponseConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.freeResponseQuestion,
    type: QUESTION_COMMAND_TYPES.showKeywordHint,
    params: {},
  }),
  configFields: [
    { path: "prompt", label: "提示语", description: "引导学生作答的提示。", kind: "textarea" },
    { path: "expectedKeywords", label: "关键词", description: "用于评价的关键词列表。", kind: "list" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "开放题相关动作。", kind: "select", options: [
    { label: "关键词提示", value: QUESTION_COMMAND_TYPES.showKeywordHint },
    { label: "评分提示", value: QUESTION_COMMAND_TYPES.showRubricTip },
    { label: "回答提示", value: QUESTION_COMMAND_TYPES.showResponseHint },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(FreeResponseQuestion, {
      ...toFreeResponseProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createFreeResponseQuestionDescriptor(toFreeResponseProps(config));
  },
  createSummary(config) {
    return [
      { label: "关键词数量", value: String(config.expectedKeywords.length) },
      { label: "关键词", value: config.expectedKeywords.join(", ") },
      { label: "题型焦点", value: "开放表达" },
    ];
  },
  executeCommand(command, config) {
    return success(config, "开放题指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const stepwiseSolutionDefinition = createSimpleQuestionDefinition<StepwiseSolutionDemoConfig>({
  id: "stepwise-solution",
  title: "分步作答题",
  group: "题目作答",
  packageName: "@zhiqiran/stepwise-solution-question",
  componentType: QUESTION_COMPONENT_TYPES.stepwiseSolutionQuestion,
  description: "覆盖分步提示、逐步解锁与当前步骤高亮。",
  focus: "分步推进与教学节奏",
  coverage: ["steps"],
  planReference: "12.12",
  tags: ["分步题", "解锁步骤"],
  defaultConfig: stepwiseSolutionConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-ss",
    targetComponentId: stepwiseSolutionConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.stepwiseSolutionQuestion,
    type: QUESTION_COMMAND_TYPES.unlockNextStep,
    params: {},
  }),
  configFields: [
    { path: "title", label: "标题", description: "题目标题。", kind: "text" },
    { path: "steps.0.content", label: "步骤 1", description: "第一个步骤说明。", kind: "textarea" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "分步题相关动作。", kind: "select", options: [
    { label: "解锁下一步", value: QUESTION_COMMAND_TYPES.unlockNextStep },
    { label: "高亮当前步骤", value: QUESTION_COMMAND_TYPES.highlightCurrentStep },
    { label: "步骤提示", value: QUESTION_COMMAND_TYPES.showStepHint },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(StepwiseSolutionQuestion, { ...toStepwiseSolutionProps(config), key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createStepwiseSolutionQuestionDescriptor(toStepwiseSolutionProps(config));
  },
  createSummary(config) {
    return [
      { label: "步骤数量", value: String(config.steps.length) },
      { label: "题型焦点", value: "逐步推进" },
      { label: "状态", value: "支持解锁与提示" },
    ];
  },
  executeCommand(command, config) {
    return success(config, "分步题指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const geometryConstructionDefinition = createSimpleQuestionDefinition<GeometryConstructionDemoConfig>({
  id: "geometry-construction",
  title: "几何构造题",
  group: "题目作答",
  packageName: "@zhiqiran/geometry-construction-question",
  componentType: QUESTION_COMPONENT_TYPES.geometryConstructionQuestion,
  description: "覆盖构造提示、辅助线与构造验证。",
  focus: "几何作图与提示链路",
  coverage: ["taskDescription", "initialElements", "expectedConstruction"],
  planReference: "7.1 / 12.9",
  tags: ["几何构造", "辅助线"],
  defaultConfig: geometryConstructionConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-gc",
    targetComponentId: geometryConstructionConfig.id,
    componentType: QUESTION_COMPONENT_TYPES.geometryConstructionQuestion,
    type: QUESTION_COMMAND_TYPES.showConstructionHint,
    params: {},
  }),
  configFields: [
    { path: "taskDescription", label: "任务描述", description: "几何构造题的说明。", kind: "textarea" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "几何构造题相关动作。", kind: "select", options: [
    { label: "构造提示", value: QUESTION_COMMAND_TYPES.showConstructionHint },
    { label: "辅助线", value: QUESTION_COMMAND_TYPES.showAuxiliaryLine },
    { label: "校验构造", value: QUESTION_COMMAND_TYPES.validateConstruction },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(GeometryConstructionQuestion, {
      ...toGeometryConstructionProps(config),
      key: `${config.id}-${seed}`,
    });
  },
  createDescriptor(config) {
    return createGeometryConstructionQuestionDescriptor(toGeometryConstructionProps(config));
  },
  createSummary(config) {
    return [
      { label: "任务描述", value: config.taskDescription },
      { label: "初始元素", value: String(config.initialElements.length) },
      { label: "目标构造", value: "中点构造 + 中垂线验证" },
    ];
  },
  executeCommand(command, config) {
    return success(config, "几何题指令已执行", `已执行 ${String(command.type)}。`);
  },
});

export const QUESTION_LAB_COMPONENTS = [
  formulaDefinition,
  graphDefinition,
  teachingDefinition,
  numericInputDefinition,
  singleChoiceDefinition,
  multipleChoiceDefinition,
  dragOrderDefinition,
  equationBuildingDefinition,
  fractionBuildingDefinition,
  numberLineDefinition,
  freeResponseDefinition,
  stepwiseSolutionDefinition,
  geometryConstructionDefinition,
] as const satisfies readonly LabComponentDefinition[];
