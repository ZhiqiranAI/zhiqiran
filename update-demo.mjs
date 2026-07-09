import fs from 'fs';
import path from 'path';

const typesPath = 'zhiqiran-components/demos/component-showcase/src/lab/types.ts';
const registryPath = 'zhiqiran-components/demos/component-showcase/src/lab/registry.tsx';

let typesContent = fs.readFileSync(typesPath, 'utf-8');
let registryContent = fs.readFileSync(registryPath, 'utf-8');

// --- 1. Update types.ts ---
const newImports = `
import type { NumericInputQuestionProps } from "@zhiqiran/numeric-input-question";
import type { SingleChoiceQuestionProps } from "@zhiqiran/single-choice-question";
import type { MultipleChoiceQuestionProps } from "@zhiqiran/multiple-choice-question";
import type { DragOrderQuestionProps } from "@zhiqiran/drag-order-question";
import type { EquationBuildingQuestionProps } from "@zhiqiran/equation-building-question";
import type { FractionBuildingQuestionProps } from "@zhiqiran/fraction-building-question";
import type { NumberLineQuestionProps } from "@zhiqiran/number-line-question";
import type { FreeResponseQuestionProps } from "@zhiqiran/free-response-question";
import type { StepwiseSolutionQuestionProps } from "@zhiqiran/stepwise-solution-question";
import type { GeometryConstructionQuestionProps } from "@zhiqiran/geometry-construction-question";

import type { DerivativeExplorerProps } from "@zhiqiran/function-algebra";
import type { LimitExplorerProps } from "@zhiqiran/function-algebra";
import type { MonotonicityBoardProps } from "@zhiqiran/function-algebra";
import type { IntegralAreaBoardProps } from "@zhiqiran/function-algebra";
`;

if (!typesContent.includes('NumericInputQuestionProps')) {
  typesContent = typesContent.replace('import type { TeachingAssistSurfaceState } from "@zhiqiran/teaching-assist";', `import type { TeachingAssistSurfaceState } from "@zhiqiran/teaching-assist";\n${newImports}`);
}

const newConfigTypes = `
export type NumericInputDemoConfig = Omit<NumericInputQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type SingleChoiceDemoConfig = Omit<SingleChoiceQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type MultipleChoiceDemoConfig = Omit<MultipleChoiceQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type DragOrderDemoConfig = Omit<DragOrderQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type EquationBuildingDemoConfig = Omit<EquationBuildingQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type FractionBuildingDemoConfig = Omit<FractionBuildingQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type NumberLineDemoConfig = Omit<NumberLineQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type FreeResponseDemoConfig = Omit<FreeResponseQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type StepwiseSolutionDemoConfig = Omit<StepwiseSolutionQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };
export type GeometryConstructionDemoConfig = Omit<GeometryConstructionQuestionProps, "onEvaluationChange"> & { id: string; type: string; title: string };

export type DerivativeDemoConfig = DerivativeExplorerProps & { id: string; type: string; title: string };
export type LimitDemoConfig = LimitExplorerProps & { id: string; type: string; title: string };
export type MonotonicityDemoConfig = MonotonicityBoardProps & { id: string; type: string; title: string };
export type IntegralAreaDemoConfig = IntegralAreaBoardProps & { id: string; type: string; title: string };
`;

if (!typesContent.includes('NumericInputDemoConfig')) {
  typesContent = typesContent.replace('export type TeachingDemoConfig = TeachingAssistSurfaceState;', `export type TeachingDemoConfig = TeachingAssistSurfaceState;\n${newConfigTypes}`);
}

const newLabComponentIds = ` | "numeric-input" | "single-choice" | "multiple-choice" | "drag-order" | "equation-building" | "fraction-building" | "number-line" | "free-response" | "stepwise-solution" | "geometry-construction" | "derivative-explorer" | "limit-explorer" | "monotonicity-board" | "integral-area-board"`;
if (!typesContent.includes('"numeric-input"')) {
  typesContent = typesContent.replace('export type LabComponentId = "formula-input" | "graph-plotting" | "teaching-assist";', `export type LabComponentId = "formula-input" | "graph-plotting" | "teaching-assist"${newLabComponentIds};`);
}

const newLabDemoConfig = ` | NumericInputDemoConfig | SingleChoiceDemoConfig | MultipleChoiceDemoConfig | DragOrderDemoConfig | EquationBuildingDemoConfig | FractionBuildingDemoConfig | NumberLineDemoConfig | FreeResponseDemoConfig | StepwiseSolutionDemoConfig | GeometryConstructionDemoConfig | DerivativeDemoConfig | LimitDemoConfig | MonotonicityDemoConfig | IntegralAreaDemoConfig`;
if (!typesContent.includes('NumericInputDemoConfig')) { // Wait, the replacement already adds it
  typesContent = typesContent.replace('export type LabDemoConfig = FormulaDemoConfig | GraphDemoConfig | TeachingDemoConfig;', `export type LabDemoConfig = FormulaDemoConfig | GraphDemoConfig | TeachingDemoConfig${newLabDemoConfig};`);
}

fs.writeFileSync(typesPath, typesContent);


// --- 2. Update registry.tsx ---
const registryImports = `
import { NumericInputQuestion, createNumericInputQuestionDescriptor } from "@zhiqiran/numeric-input-question";
import { SingleChoiceQuestion, createSingleChoiceQuestionDescriptor } from "@zhiqiran/single-choice-question";
import { MultipleChoiceQuestion, createMultipleChoiceQuestionDescriptor } from "@zhiqiran/multiple-choice-question";
import { DragOrderQuestion, createDragOrderQuestionDescriptor } from "@zhiqiran/drag-order-question";
import { EquationBuildingQuestion, createEquationBuildingQuestionDescriptor } from "@zhiqiran/equation-building-question";
import { FractionBuildingQuestion, createFractionBuildingQuestionDescriptor } from "@zhiqiran/fraction-building-question";
import { NumberLineQuestion, createNumberLineQuestionDescriptor } from "@zhiqiran/number-line-question";
import { FreeResponseQuestion, createFreeResponseQuestionDescriptor } from "@zhiqiran/free-response-question";
import { StepwiseSolutionQuestion, createStepwiseSolutionQuestionDescriptor } from "@zhiqiran/stepwise-solution-question";
import { GeometryConstructionQuestion, createGeometryConstructionQuestionDescriptor } from "@zhiqiran/geometry-construction-question";

import { DerivativeExplorer, LimitExplorer, MonotonicityBoard, IntegralAreaBoard } from "@zhiqiran/function-algebra";

import type {
  NumericInputDemoConfig,
  SingleChoiceDemoConfig,
  MultipleChoiceDemoConfig,
  DragOrderDemoConfig,
  EquationBuildingDemoConfig,
  FractionBuildingDemoConfig,
  NumberLineDemoConfig,
  FreeResponseDemoConfig,
  StepwiseSolutionDemoConfig,
  GeometryConstructionDemoConfig,
  DerivativeDemoConfig,
  LimitDemoConfig,
  MonotonicityDemoConfig,
  IntegralAreaDemoConfig
} from "./types";
`;

if (!registryContent.includes('NumericInputQuestion')) {
  registryContent = registryContent.replace('import { QUESTION_COMPONENT_TYPES, TEACHING_ASSIST_COMPONENT_TYPES } from "@zhiqiran/protocol";', `import { QUESTION_COMPONENT_TYPES, TEACHING_ASSIST_COMPONENT_TYPES } from "@zhiqiran/protocol";\n${registryImports}`);
}

const registryDefinitions = \`

// ================= Questions =================

const numericInputConfig: NumericInputDemoConfig = {
  id: "numeric-input",
  type: "numeric_input_question",
  title: "数字填空题",
  stem: "计算 2 + 3 的结果",
  blanks: [{ id: "b1", type: "number", expected: 5, tolerance: 0 }],
  maxAttempts: 3
};
const numericInputDefinition: LabComponentDefinition<NumericInputDemoConfig> = {
  id: "numeric-input", title: "数字填空题", group: "Questions", packageName: "@zhiqiran/numeric-input-question", componentType: "numeric_input_question" as any, description: "数字填空题", focus: "基础填空", coverage: ["blanks"], defaultConfig: numericInputConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-ni", targetComponentId: "numeric-input", componentType: "numeric_input_question" as any, type: "validate_answer", params: {} }),
  configFields: [{ path: "stem", label: "题干", description: "题干", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "验证", value: "validate_answer"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(NumericInputQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createNumericInputQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "指令执行", message: "执行成功", status: "success" })
};

const singleChoiceConfig: SingleChoiceDemoConfig = {
  id: "single-choice", type: "single_choice_question", title: "单选题", question: "以下哪个是偶数？", options: [{ id: "o1", text: "1" }, { id: "o2", text: "2" }, { id: "o3", text: "3" }], correctOptionId: "o2", maxAttempts: 1
};
const singleChoiceDefinition: LabComponentDefinition<SingleChoiceDemoConfig> = {
  id: "single-choice", title: "单选题", group: "Questions", packageName: "@zhiqiran/single-choice-question", componentType: "single_choice_question" as any, description: "单选题", focus: "选项", coverage: ["options"], defaultConfig: singleChoiceConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-sc", targetComponentId: "single-choice", componentType: "single_choice_question" as any, type: "highlight_option", params: { optionId: "o2" } }),
  configFields: [{ path: "question", label: "题目", description: "题目", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "高亮", value: "highlight_option"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(SingleChoiceQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createSingleChoiceQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const multipleChoiceConfig: MultipleChoiceDemoConfig = {
  id: "multiple-choice", type: "multiple_choice_question", title: "多选题", question: "以下哪些是质数？", options: [{ id: "o1", text: "2" }, { id: "o2", text: "3" }, { id: "o3", text: "4" }], correctOptionIds: ["o1", "o2"], maxAttempts: 2
};
const multipleChoiceDefinition: LabComponentDefinition<MultipleChoiceDemoConfig> = {
  id: "multiple-choice", title: "多选题", group: "Questions", packageName: "@zhiqiran/multiple-choice-question", componentType: "multiple_choice_question" as any, description: "多选题", focus: "选项", coverage: ["options"], defaultConfig: multipleChoiceConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-mc", targetComponentId: "multiple-choice", componentType: "multiple_choice_question" as any, type: "highlight_options", params: {} }),
  configFields: [{ path: "question", label: "题目", description: "题目", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "高亮", value: "highlight_options"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(MultipleChoiceQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createMultipleChoiceQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const dragOrderConfig: DragOrderDemoConfig = {
  id: "drag-order", type: "drag_order_question", title: "拖拽排序题", question: "请按从小到大排序：", items: [{ id: "i1", content: "1" }, { id: "i2", content: "3" }, { id: "i3", content: "2" }], expectedOrder: ["i1", "i3", "i2"]
};
const dragOrderDefinition: LabComponentDefinition<DragOrderDemoConfig> = {
  id: "drag-order", title: "拖拽排序题", group: "Questions", packageName: "@zhiqiran/drag-order-question", componentType: "drag_order_question" as any, description: "拖拽排序题", focus: "排序", coverage: ["items"], defaultConfig: dragOrderConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-do", targetComponentId: "drag-order", componentType: "drag_order_question" as any, type: "show_order_hint", params: {} }),
  configFields: [{ path: "question", label: "题目", description: "题目", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "提示", value: "show_order_hint"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(DragOrderQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createDragOrderQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const equationBuildingConfig: EquationBuildingDemoConfig = {
  id: "equation-building", type: "equation_building_question", title: "等式构造题", question: "构造等式", template: "{slot1} + {slot2} = 5", tokens: [{ id: "t1", content: "2" }, { id: "t2", content: "3" }], expected: { slot1: "t1", slot2: "t2" }
};
const equationBuildingDefinition: LabComponentDefinition<EquationBuildingDemoConfig> = {
  id: "equation-building", title: "等式构造题", group: "Questions", packageName: "@zhiqiran/equation-building-question", componentType: "equation_building_question" as any, description: "构造", focus: "构造", coverage: ["template"], defaultConfig: equationBuildingConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-eb", targetComponentId: "equation-building", componentType: "equation_building_question" as any, type: "show_structure_hint", params: {} }),
  configFields: [{ path: "question", label: "题目", description: "题目", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "提示", value: "show_structure_hint"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(EquationBuildingQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createEquationBuildingQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const fractionBuildingConfig: FractionBuildingDemoConfig = {
  id: "fraction-building", type: "fraction_building_question", title: "分式构造题", question: "构造分式", targetValue: 0.5, numerators: [{ id: "n1", value: 1 }], denominators: [{ id: "d1", value: 2 }]
};
const fractionBuildingDefinition: LabComponentDefinition<FractionBuildingDemoConfig> = {
  id: "fraction-building", title: "分式构造题", group: "Questions", packageName: "@zhiqiran/fraction-building-question", componentType: "fraction_building_question" as any, description: "构造", focus: "构造", coverage: ["targetValue"], defaultConfig: fractionBuildingConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-fb", targetComponentId: "fraction-building", componentType: "fraction_building_question" as any, type: "show_equivalence_hint", params: {} }),
  configFields: [{ path: "question", label: "题目", description: "题目", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "提示", value: "show_equivalence_hint"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(FractionBuildingQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createFractionBuildingQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const numberLineConfig: NumberLineDemoConfig = {
  id: "number-line", type: "number_line_question", title: "数轴作答题", question: "标出 2 的位置", range: { min: -5, max: 5 }, expectedPoints: [2]
};
const numberLineDefinition: LabComponentDefinition<NumberLineDemoConfig> = {
  id: "number-line", title: "数轴作答题", group: "Questions", packageName: "@zhiqiran/number-line-question", componentType: "number_line_question" as any, description: "数轴", focus: "数轴", coverage: ["range"], defaultConfig: numberLineConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-nl", targetComponentId: "number-line", componentType: "number_line_question" as any, type: "show_endpoint_hint", params: {} }),
  configFields: [{ path: "question", label: "题目", description: "题目", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "提示", value: "show_endpoint_hint"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(NumberLineQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createNumberLineQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const freeResponseConfig: FreeResponseDemoConfig = {
  id: "free-response", type: "free_response_question", title: "开放作答题", prompt: "请解释原因：", expectedKeywords: ["因为"]
};
const freeResponseDefinition: LabComponentDefinition<FreeResponseDemoConfig> = {
  id: "free-response", title: "开放作答题", group: "Questions", packageName: "@zhiqiran/free-response-question", componentType: "free_response_question" as any, description: "开放", focus: "开放", coverage: ["prompt"], defaultConfig: freeResponseConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-fr", targetComponentId: "free-response", componentType: "free_response_question" as any, type: "show_keyword_hint", params: {} }),
  configFields: [{ path: "prompt", label: "提示词", description: "提示词", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "提示", value: "show_keyword_hint"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(FreeResponseQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createFreeResponseQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const stepwiseSolutionConfig: StepwiseSolutionDemoConfig = {
  id: "stepwise-solution", type: "stepwise_solution_question", title: "分步作答题", steps: [{ id: "s1", content: "第一步" }]
};
const stepwiseSolutionDefinition: LabComponentDefinition<StepwiseSolutionDemoConfig> = {
  id: "stepwise-solution", title: "分步作答题", group: "Questions", packageName: "@zhiqiran/stepwise-solution-question", componentType: "stepwise_solution_question" as any, description: "分步", focus: "分步", coverage: ["steps"], defaultConfig: stepwiseSolutionConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-ss", targetComponentId: "stepwise-solution", componentType: "stepwise_solution_question" as any, type: "unlock_next_step", params: {} }),
  configFields: [{ path: "title", label: "标题", description: "标题", kind: "text" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "解锁下一步", value: "unlock_next_step"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(StepwiseSolutionQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createStepwiseSolutionQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const geometryConstructionConfig: GeometryConstructionDemoConfig = {
  id: "geometry-construction", type: "geometry_construction_question", title: "几何构造题", taskDescription: "构造中点", initialElements: [], expectedConstruction: []
};
const geometryConstructionDefinition: LabComponentDefinition<GeometryConstructionDemoConfig> = {
  id: "geometry-construction", title: "几何构造题", group: "Questions", packageName: "@zhiqiran/geometry-construction-question", componentType: "geometry_construction_question" as any, description: "构造", focus: "构造", coverage: ["taskDescription"], defaultConfig: geometryConstructionConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-gc", targetComponentId: "geometry-construction", componentType: "geometry_construction_question" as any, type: "show_construction_hint", params: {} }),
  configFields: [{ path: "taskDescription", label: "任务描述", description: "描述", kind: "textarea" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "提示", value: "show_construction_hint"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(GeometryConstructionQuestion, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: (config) => createGeometryConstructionQuestionDescriptor(config), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};


// ================= Calculus =================

const derivativeConfig: DerivativeDemoConfig = {
  id: "derivative-explorer", type: "derivative_explorer", title: "导数探索板", expression: "x^2", xRange: { min: -5, max: 5 }, yRange: { min: -5, max: 5 }, initialPointX: 1, showDerivativeGraph: true
};
const derivativeDefinition: LabComponentDefinition<DerivativeDemoConfig> = {
  id: "derivative-explorer", title: "导数探索板", group: "Calculus", packageName: "@zhiqiran/function-algebra", componentType: "derivative_explorer" as any, description: "微积分导数", focus: "微积分", coverage: ["expression"], defaultConfig: derivativeConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-de", targetComponentId: "derivative-explorer", componentType: "derivative_explorer" as any, type: "show_tangent", params: {} }),
  configFields: [{ path: "expression", label: "表达式", description: "表达式", kind: "text" }, { path: "showDerivativeGraph", label: "显示导数图像", description: "", kind: "switch" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "显示切线", value: "show_tangent"}, {label: "设置X坐标", value: "set_x"}] }, { path: "params.x", label: "X", description: "", kind: "number" }],
  commandTemplates: [{id: "set-x", title: "设置X", description: "移动点", payload: createCommandEnvelope({ commandId: "cmd-de2", targetComponentId: "derivative-explorer", componentType: "derivative_explorer" as any, type: "set_x", params: { x: 2 } })}], 
  renderPreview: (config, seed) => createElement(DerivativeExplorer, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: () => ({}), createSummary: () => [], executeCommand: (cmd, config) => {
    if (cmd.type === "set_x") return { nextConfig: { ...config, initialPointX: Number(cmd.params.x) }, title: "更新", message: "成功", status: "success" };
    if (cmd.type === "show_tangent") return { nextConfig: { ...config, showDerivativeGraph: true }, title: "更新", message: "成功", status: "success" };
    return { nextConfig: config, title: "执行", message: "成功", status: "success" };
  }
};

const limitConfig: LimitDemoConfig = {
  id: "limit-explorer", type: "limit_explorer", title: "极限探索板", expression: "sin(x)/x", xRange: { min: -5, max: 5 }, yRange: { min: -2, max: 2 }
};
const limitDefinition: LabComponentDefinition<LimitDemoConfig> = {
  id: "limit-explorer", title: "极限探索板", group: "Calculus", packageName: "@zhiqiran/function-algebra", componentType: "limit_explorer" as any, description: "微积分极限", focus: "微积分", coverage: ["expression"], defaultConfig: limitConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-le", targetComponentId: "limit-explorer", componentType: "limit_explorer" as any, type: "set_approach_value", params: { value: 0 } }),
  configFields: [{ path: "expression", label: "表达式", description: "表达式", kind: "text" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "设置逼近点", value: "set_approach_value"}] }, { path: "params.value", label: "值", description: "", kind: "number" }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(LimitExplorer, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: () => ({}), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const monotonicityConfig: MonotonicityDemoConfig = {
  id: "monotonicity-board", type: "monotonicity_board", title: "单调性探索板", expression: "x^3 - 3x", xRange: { min: -3, max: 3 }, yRange: { min: -5, max: 5 }
};
const monotonicityDefinition: LabComponentDefinition<MonotonicityDemoConfig> = {
  id: "monotonicity-board", title: "单调性探索板", group: "Calculus", packageName: "@zhiqiran/function-algebra", componentType: "monotonicity_board" as any, description: "微积分单调性", focus: "微积分", coverage: ["expression"], defaultConfig: monotonicityConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-mb", targetComponentId: "monotonicity-board", componentType: "monotonicity_board" as any, type: "highlight_increasing_interval", params: {} }),
  configFields: [{ path: "expression", label: "表达式", description: "表达式", kind: "text" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "高亮增区间", value: "highlight_increasing_interval"}] }],
  commandTemplates: [], renderPreview: (config, seed) => createElement(MonotonicityBoard, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: () => ({}), createSummary: () => [], executeCommand: (cmd, config) => ({ nextConfig: config, title: "执行", message: "成功", status: "success" })
};

const integralAreaConfig: IntegralAreaDemoConfig = {
  id: "integral-area-board", type: "integral_area_board", title: "定积分探索板", expression: "x^2", xRange: { min: 0, max: 3 }, yRange: { min: 0, max: 10 }, interval: { min: 0, max: 2 }, subdivisionCount: 4, sumType: "left"
};
const integralAreaDefinition: LabComponentDefinition<IntegralAreaDemoConfig> = {
  id: "integral-area-board", title: "定积分探索板", group: "Calculus", packageName: "@zhiqiran/function-algebra", componentType: "integral_area_board" as any, description: "微积分定积分", focus: "微积分", coverage: ["expression"], defaultConfig: integralAreaConfig,
  defaultCommand: createCommandEnvelope({ commandId: "cmd-ia", targetComponentId: "integral-area-board", componentType: "integral_area_board" as any, type: "set_subdivision_count", params: { count: 10 } }),
  configFields: [{ path: "expression", label: "表达式", description: "表达式", kind: "text" }, { path: "subdivisionCount", label: "细分数量", description: "", kind: "number" }],
  commandFields: [{ path: "type", label: "指令类型", description: "", kind: "select", options: [{label: "设置细分", value: "set_subdivision_count"}] }, { path: "params.count", label: "数量", description: "", kind: "number" }],
  commandTemplates: [{id: "set-count", title: "增加细分", description: "10个", payload: createCommandEnvelope({ commandId: "cmd-ia2", targetComponentId: "integral-area-board", componentType: "integral_area_board" as any, type: "set_subdivision_count", params: { count: 10 } })}], 
  renderPreview: (config, seed) => createElement(IntegralAreaBoard, { ...config, key: \`\${config.id}-\${seed}\` }), createDescriptor: () => ({}), createSummary: () => [], executeCommand: (cmd, config) => {
    if (cmd.type === "set_subdivision_count") return { nextConfig: { ...config, subdivisionCount: Number(cmd.params.count) }, title: "更新", message: "成功", status: "success" };
    return { nextConfig: config, title: "执行", message: "成功", status: "success" };
  }
};

\`

if (!registryContent.includes('numericInputDefinition')) {
  registryContent = registryContent.replace('export const LAB_COMPONENTS = [formulaDefinition, graphDefinition, teachingDefinition] as const;', 
    \`\${registryDefinitions}\nexport const LAB_COMPONENTS = [formulaDefinition, graphDefinition, teachingDefinition, numericInputDefinition, singleChoiceDefinition, multipleChoiceDefinition, dragOrderDefinition, equationBuildingDefinition, fractionBuildingDefinition, numberLineDefinition, freeResponseDefinition, stepwiseSolutionDefinition, geometryConstructionDefinition, derivativeDefinition, limitDefinition, monotonicityDefinition, integralAreaDefinition] as const;\`);
  
  registryContent = registryContent.replace('function createInitialLabState(): Record<LabComponentId, LabComponentState> {\\n  return {\\n    "formula-input": createComponentState(formulaDefinition),\\n    "graph-plotting": createComponentState(graphDefinition),\\n    "teaching-assist": createComponentState(teachingDefinition),\\n  };\\n}',
    \`function createInitialLabState(): Record<LabComponentId, LabComponentState> {
  return {
    "formula-input": createComponentState(formulaDefinition),
    "graph-plotting": createComponentState(graphDefinition),
    "teaching-assist": createComponentState(teachingDefinition),
    "numeric-input": createComponentState(numericInputDefinition),
    "single-choice": createComponentState(singleChoiceDefinition),
    "multiple-choice": createComponentState(multipleChoiceDefinition),
    "drag-order": createComponentState(dragOrderDefinition),
    "equation-building": createComponentState(equationBuildingDefinition),
    "fraction-building": createComponentState(fractionBuildingDefinition),
    "number-line": createComponentState(numberLineDefinition),
    "free-response": createComponentState(freeResponseDefinition),
    "stepwise-solution": createComponentState(stepwiseSolutionDefinition),
    "geometry-construction": createComponentState(geometryConstructionDefinition),
    "derivative-explorer": createComponentState(derivativeDefinition),
    "limit-explorer": createComponentState(limitDefinition),
    "monotonicity-board": createComponentState(monotonicityDefinition),
    "integral-area-board": createComponentState(integralAreaDefinition)
  };
}\`);
}

fs.writeFileSync(registryPath, registryContent);
console.log('Update complete!');
