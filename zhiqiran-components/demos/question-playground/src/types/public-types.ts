import type {
  DragOrderQuestionRenderProps,
  EquationBuildingQuestionRenderProps,
  FormulaInputQuestionRenderProps,
  FreeResponseQuestionRenderProps,
  FractionBuildingQuestionRenderProps,
  GeometryConstructionQuestionRenderProps,
  GraphPlottingQuestionRenderProps,
  MultipleChoiceQuestionRenderProps,
  NumberLineQuestionRenderProps,
  NumericInputQuestionRenderProps,
  QuestionDefinition,
  SingleChoiceQuestionRenderProps,
  StepwiseSolutionQuestionRenderProps,
} from "@zhiqiran/protocol";
import type {
  QuestionEvaluationResult,
  QuestionFeedback,
  QuestionSessionState,
} from "@zhiqiran/question-engine";

export type SupportedQuestionDefinition =
  | NumericInputQuestionRenderProps
  | FormulaInputQuestionRenderProps
  | SingleChoiceQuestionRenderProps
  | MultipleChoiceQuestionRenderProps
  | DragOrderQuestionRenderProps
  | EquationBuildingQuestionRenderProps
  | FractionBuildingQuestionRenderProps
  | FreeResponseQuestionRenderProps
  | NumberLineQuestionRenderProps
  | GraphPlottingQuestionRenderProps
  | GeometryConstructionQuestionRenderProps
  | StepwiseSolutionQuestionRenderProps;

export type SupportedQuestionType =
  | "numeric_input_question"
  | "formula_input_question"
  | "single_choice_question"
  | "multiple_choice_question"
  | "drag_order_question"
  | "equation_building_question"
  | "fraction_building_question"
  | "free_response_question"
  | "number_line_question"
  | "graph_plotting_question"
  | "geometry_construction_question"
  | "stepwise_solution_question";

export type SupportedQuestionDescriptor =
  | import("@zhiqiran/numeric-input-question").NumericInputQuestionDescriptor
  | import("@zhiqiran/formula-input-question").FormulaInputQuestionDescriptor
  | import("@zhiqiran/single-choice-question").SingleChoiceQuestionDescriptor
  | import("@zhiqiran/multiple-choice-question").MultipleChoiceQuestionDescriptor
  | import("@zhiqiran/drag-order-question").DragOrderQuestionDescriptor
  | import("@zhiqiran/equation-building-question").EquationBuildingQuestionDescriptor
  | import("@zhiqiran/fraction-building-question").FractionBuildingQuestionDescriptor
  | import("@zhiqiran/free-response-question").FreeResponseQuestionDescriptor
  | import("@zhiqiran/number-line-question").NumberLineQuestionDescriptor
  | import("@zhiqiran/graph-plotting-question").GraphPlottingQuestionDescriptor
  | import("@zhiqiran/geometry-construction-question").GeometryConstructionQuestionDescriptor
  | import("@zhiqiran/stepwise-solution-question").StepwiseSolutionQuestionDescriptor;

export interface QuestionPlaygroundPreset<TDefinition extends QuestionDefinition = SupportedQuestionDefinition> {
  readonly presetId: string;
  readonly title: string;
  readonly summary: string;
  readonly definition: TDefinition;
}

export interface QuestionPlaygroundExternalEvaluation {
  readonly attempt: {
    readonly attemptId: string;
    readonly submittedAt: string;
    readonly payload: unknown;
  };
  readonly scoreResult: QuestionEvaluationResult<unknown>["scoreResult"];
  readonly feedback: QuestionFeedback;
  readonly remainingAttempts: number | null;
}

export interface QuestionPlaygroundRenderState {
  readonly presetId: string;
  readonly activeType: SupportedQuestionType;
  readonly descriptor: SupportedQuestionDescriptor;
  readonly sessionStatus: QuestionSessionState["status"];
  readonly evaluation: QuestionPlaygroundExternalEvaluation | null;
}

export interface QuestionPlaygroundProps {
  readonly title?: string;
  readonly presets?: readonly QuestionPlaygroundPreset[];
  readonly defaultPresetId?: string;
  readonly onStateChange?: (state: QuestionPlaygroundRenderState) => void;
}
