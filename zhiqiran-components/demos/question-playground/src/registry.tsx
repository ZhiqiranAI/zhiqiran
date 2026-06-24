import { DragOrderQuestion, createDragOrderQuestionDescriptor } from "@zhiqiran/drag-order-question";
import { EquationBuildingQuestion, createEquationBuildingQuestionDescriptor } from "@zhiqiran/equation-building-question";
import { FormulaInputQuestion, createFormulaInputQuestionDescriptor } from "@zhiqiran/formula-input-question";
import { FreeResponseQuestion, createFreeResponseQuestionDescriptor } from "@zhiqiran/free-response-question";
import { FractionBuildingQuestion, createFractionBuildingQuestionDescriptor } from "@zhiqiran/fraction-building-question";
import {
  GeometryConstructionQuestion,
  createGeometryConstructionQuestionDescriptor,
} from "@zhiqiran/geometry-construction-question";
import { GraphPlottingQuestion, createGraphPlottingQuestionDescriptor } from "@zhiqiran/graph-plotting-question";
import { MultipleChoiceQuestion, createMultipleChoiceQuestionDescriptor } from "@zhiqiran/multiple-choice-question";
import { NumericInputQuestion, createNumericInputQuestionDescriptor } from "@zhiqiran/numeric-input-question";
import { NumberLineQuestion, createNumberLineQuestionDescriptor } from "@zhiqiran/number-line-question";
import { SingleChoiceQuestion, createSingleChoiceQuestionDescriptor } from "@zhiqiran/single-choice-question";
import {
  StepwiseSolutionQuestion,
  createStepwiseSolutionQuestionDescriptor,
} from "@zhiqiran/stepwise-solution-question";
import type {
  DragOrderQuestionRenderProps,
  EquationBuildingQuestionRenderProps,
  FormulaInputQuestionRenderProps,
  FreeResponseQuestionRenderProps,
  FractionBuildingQuestionRenderProps,
  GeometryConstructionQuestionRenderProps,
  GraphPlottingQuestionRenderProps,
  MultipleChoiceQuestionRenderProps,
  NumericInputQuestionRenderProps,
  NumberLineQuestionRenderProps,
  SingleChoiceQuestionRenderProps,
  StepwiseSolutionQuestionRenderProps,
} from "@zhiqiran/protocol";
import type { ReactElement } from "react";

import type {
  QuestionPlaygroundExternalEvaluation,
  SupportedQuestionDefinition,
  SupportedQuestionDescriptor,
  SupportedQuestionType,
} from "./types/public-types";

type EvaluationHandler = (evaluation: QuestionPlaygroundExternalEvaluation) => void;

interface QuestionRenderer<TDefinition extends SupportedQuestionDefinition = SupportedQuestionDefinition> {
  readonly title: string;
  readonly description: string;
  render(definition: TDefinition, onEvaluationChange: EvaluationHandler): ReactElement;
  createDescriptor(definition: TDefinition): SupportedQuestionDescriptor;
}

function wrapEvaluation<TPayload>(
  evaluation: import("@zhiqiran/question-engine").QuestionEvaluationResult<TPayload>,
): QuestionPlaygroundExternalEvaluation {
  return {
    attempt: {
      attemptId: evaluation.attempt.attemptId,
      submittedAt: evaluation.attempt.submittedAt,
      payload: evaluation.attempt.payload,
    },
    scoreResult: evaluation.scoreResult,
    feedback: evaluation.feedback,
    remainingAttempts: evaluation.remainingAttempts,
  };
}

const numericRenderer: QuestionRenderer<NumericInputQuestionRenderProps> = {
  title: "数字题",
  description: "用于验证数值填空、容差与即时反馈。",
  render(definition, onEvaluationChange) {
    return (
      <NumericInputQuestion
        {...definition}
        title="numeric_input_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createNumericInputQuestionDescriptor(definition);
  },
};

const formulaRenderer: QuestionRenderer<FormulaInputQuestionRenderProps> = {
  title: "公式题",
  description: "用于验证公式等价、结构提示与公式可视反馈。",
  render(definition, onEvaluationChange) {
    return (
      <FormulaInputQuestion
        {...definition}
        title="formula_input_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createFormulaInputQuestionDescriptor(definition);
  },
};

const singleChoiceRenderer: QuestionRenderer<SingleChoiceQuestionRenderProps> = {
  title: "单选题",
  description: "支持锁项、高亮、打乱顺序和正确答案揭示。",
  render(definition, onEvaluationChange) {
    return (
      <SingleChoiceQuestion
        {...definition}
        title="single_choice_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createSingleChoiceQuestionDescriptor(definition);
  },
};

const multipleChoiceRenderer: QuestionRenderer<MultipleChoiceQuestionRenderProps> = {
  title: "多选题",
  description: "支持集合精确匹配、最大选择数量与揭示答案。",
  render(definition, onEvaluationChange) {
    return (
      <MultipleChoiceQuestion
        {...definition}
        title="multiple_choice_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createMultipleChoiceQuestionDescriptor(definition);
  },
};

const dragOrderRenderer: QuestionRenderer<DragOrderQuestionRenderProps> = {
  title: "排序题",
  description: "支持打乱、位置提示与逐步揭示。",
  render(definition, onEvaluationChange) {
    return (
      <DragOrderQuestion
        {...definition}
        title="drag_order_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createDragOrderQuestionDescriptor(definition);
  },
};

const equationBuildingRenderer: QuestionRenderer<EquationBuildingQuestionRenderProps> = {
  title: "方程构造题",
  description: "支持 token/slot 构造、槽位高亮与结构校验。",
  render(definition, onEvaluationChange) {
    return (
      <EquationBuildingQuestion
        {...definition}
        title="equation_building_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createEquationBuildingQuestionDescriptor(definition);
  },
};

const fractionBuildingRenderer: QuestionRenderer<FractionBuildingQuestionRenderProps> = {
  title: "分数构造题",
  description: "支持分子分母槽位、等值与化简校验。",
  render(definition, onEvaluationChange) {
    return (
      <FractionBuildingQuestion
        {...definition}
        title="fraction_building_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createFractionBuildingQuestionDescriptor(definition);
  },
};

const freeResponseRenderer: QuestionRenderer<FreeResponseQuestionRenderProps> = {
  title: "开放作答题",
  description: "支持关键词提示、rubric 评分与开放文本输入。",
  render(definition, onEvaluationChange) {
    return (
      <FreeResponseQuestion
        {...definition}
        title="free_response_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createFreeResponseQuestionDescriptor(definition);
  },
};

const numberLineRenderer: QuestionRenderer<NumberLineQuestionRenderProps> = {
  title: "数轴作答题",
  description: "支持点/区间输入、端点开闭和误差容忍。",
  render(definition, onEvaluationChange) {
    return (
      <NumberLineQuestion
        {...definition}
        title="number_line_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createNumberLineQuestionDescriptor(definition);
  },
};

const graphPlottingRenderer: QuestionRenderer<GraphPlottingQuestionRenderProps> = {
  title: "图形作答题",
  description: "支持坐标作答、参考点提示与图形误差校验。",
  render(definition, onEvaluationChange) {
    return (
      <GraphPlottingQuestion
        {...definition}
        title="graph_plotting_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createGraphPlottingQuestionDescriptor(definition);
  },
};

const geometryConstructionRenderer: QuestionRenderer<GeometryConstructionQuestionRenderProps> = {
  title: "几何构造题",
  description: "支持允许工具、辅助线提示与构造结果验证。",
  render(definition, onEvaluationChange) {
    return (
      <GeometryConstructionQuestion
        {...definition}
        title="geometry_construction_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createGeometryConstructionQuestionDescriptor(definition);
  },
};

const stepwiseSolutionRenderer: QuestionRenderer<StepwiseSolutionQuestionRenderProps> = {
  title: "分步解题题",
  description: "支持 steps_panel、逐步校验与步骤得分展示。",
  render(definition, onEvaluationChange) {
    return (
      <StepwiseSolutionQuestion
        {...definition}
        title="stepwise_solution_question"
        onEvaluationChange={(evaluation) => onEvaluationChange(wrapEvaluation(evaluation))}
      />
    );
  },
  createDescriptor(definition) {
    return createStepwiseSolutionQuestionDescriptor(definition);
  },
};

export const questionRendererRegistry = {
  numeric_input_question: {
    ...numericRenderer,
  },
  formula_input_question: {
    ...formulaRenderer,
  },
  single_choice_question: {
    ...singleChoiceRenderer,
  },
  multiple_choice_question: {
    ...multipleChoiceRenderer,
  },
  drag_order_question: {
    ...dragOrderRenderer,
  },
  equation_building_question: {
    ...equationBuildingRenderer,
  },
  fraction_building_question: {
    ...fractionBuildingRenderer,
  },
  free_response_question: {
    ...freeResponseRenderer,
  },
  number_line_question: {
    ...numberLineRenderer,
  },
  graph_plotting_question: {
    ...graphPlottingRenderer,
  },
  geometry_construction_question: {
    ...geometryConstructionRenderer,
  },
  stepwise_solution_question: {
    ...stepwiseSolutionRenderer,
  },
} satisfies Record<SupportedQuestionType, QuestionRenderer>;
