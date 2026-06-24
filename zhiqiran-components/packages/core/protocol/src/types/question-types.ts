import type {
  QuestionCommandType,
} from "../constants/command-types";
import type {
  QuestionComponentType,
} from "../constants/component-types";
import { QUESTION_COMMAND_TYPES } from "../constants/command-types";
import { QUESTION_COMPONENT_TYPES } from "../constants/component-types";
import type { NumberLineLiteRenderProps } from "./function-algebra-render-props";
import type {
  GeometryBoardElement,
  GeometryBoardLiteRenderProps,
  GeometryPoint,
} from "./geometry-render-props";
import type { TeachingCommand } from "./teaching-command";
import type { TeachingComponent } from "./teaching-component";
import type { NumberLineElement } from "@zhiqiran/shared-types";

export interface QuestionAttempt {
  readonly attemptId: string;
  readonly submittedAt: string;
  readonly payload: Record<string, unknown>;
}

export interface QuestionDefinition {
  readonly id: string;
  readonly type: string;
  readonly stem: string;
  readonly maxAttempts?: number;
}

export interface QuestionValidationResult {
  readonly isValid: boolean;
  readonly reason?: string;
}

export interface ChoiceOption {
  readonly id: string;
  readonly label: string;
  readonly text: string;
  readonly hint?: string;
}

export interface NumericInputQuestionRenderProps extends QuestionDefinition {
  readonly blanks: string[];
  readonly correctAnswers: Array<number | string>;
  readonly tolerance?: number;
  readonly acceptEquivalent?: boolean;
  readonly feedbackMode?: "immediate" | "deferred";
  readonly showUnits?: boolean;
}

export interface FormulaInputQuestionRenderProps extends QuestionDefinition {
  readonly expectedExpression: string;
  readonly equivalenceRules: string[];
  readonly showStructureHint: boolean;
  readonly allowSymbolPalette: boolean;
}

export interface SingleChoiceQuestionRenderProps extends QuestionDefinition {
  readonly question: string;
  readonly options: ChoiceOption[];
  readonly correctOptionId: string;
  readonly lockedOptionIds?: readonly string[];
  readonly highlightedOptionIds?: readonly string[];
  readonly shuffleOptions: boolean;
  readonly displayMode: "list" | "grid";
  readonly feedback?: string;
}

export interface MultipleChoiceQuestionRenderProps extends QuestionDefinition {
  readonly question: string;
  readonly options: ChoiceOption[];
  readonly correctOptionIds: readonly string[];
  readonly maxSelections?: number;
  readonly lockedOptionIds?: readonly string[];
  readonly highlightedOptionIds?: readonly string[];
  readonly shuffleOptions: boolean;
  readonly feedback?: string;
}

export type NumberLineQuestionConfig = Omit<
  NumberLineLiteRenderProps,
  "elements" | "draggablePoints"
>;

export interface NumberLineQuestionRenderProps extends QuestionDefinition {
  readonly numberLineConfig: NumberLineQuestionConfig;
  readonly expectedAnswer: readonly NumberLineElement[];
  readonly referencePoints?: readonly NumberLineElement[];
  readonly tolerance?: number;
  readonly showAnswerAfter?: number;
}

export interface DragOrderQuestionRenderProps extends QuestionDefinition {
  readonly items: string[];
  readonly correctOrder: string[];
  readonly verticalList: boolean;
  readonly showNumbers: boolean;
  readonly lockedItems: string[];
}

export interface EquationBuildingQuestionRenderProps extends QuestionDefinition {
  readonly template: string;
  readonly availableTokens: string[];
  readonly targetSlots: string[];
  readonly correctConstruction: string;
  readonly randomizeOrder: boolean;
  readonly showHints: boolean;
}

export interface FractionBuildingQuestionRenderProps extends QuestionDefinition {
  readonly targetValue: string;
  readonly numerators: string[];
  readonly denominators: string[];
  readonly acceptEquivalent: boolean;
  readonly simplifyRequired: boolean;
  readonly showVisual: boolean;
}

export type GraphPlottingQuestionConfig = Omit<GeometryBoardLiteRenderProps, "elements">;

export interface GraphPlottingSnapRules {
  readonly snapToGrid?: boolean;
  readonly gridStep?: number;
}

export interface GraphPlottingQuestionRenderProps extends QuestionDefinition {
  readonly taskDescription: string;
  readonly graphConfig: GraphPlottingQuestionConfig;
  readonly expectedShapes: readonly GeometryBoardElement[];
  readonly allowFreehand: boolean;
  readonly snapRules: GraphPlottingSnapRules;
  readonly tolerance?: number;
  readonly referencePoints?: readonly GeometryPoint[];
}

export interface GeometryConstructionQuestionRenderProps extends QuestionDefinition {
  readonly taskDescription: string;
  readonly initialElements: Record<string, unknown>[];
  readonly allowedTools: string[];
  readonly expectedConstruction: Record<string, unknown>;
  readonly showConstructionSteps: boolean;
}

export interface FreeResponseRubricCriterion {
  readonly id: string;
  readonly description: string;
  readonly keywords?: readonly string[];
  readonly score?: number;
}

export type FreeResponseRubricItem = string | FreeResponseRubricCriterion;

export interface FreeResponseQuestionRenderProps extends QuestionDefinition {
  readonly prompt: string;
  readonly placeholder?: string;
  readonly maxLength?: number;
  readonly useMathTokens: boolean;
  readonly expectedKeywords: readonly string[];
  readonly rubric: readonly FreeResponseRubricItem[];
  readonly autosave: boolean;
}

export interface StepwiseSolutionStepDefinition {
  readonly id: string;
  readonly prompt: string;
  readonly expectedAnswer?: string;
  readonly keywords?: readonly string[];
  readonly hint?: string;
  readonly score?: number;
}

export type StepwiseSolutionStep = string | StepwiseSolutionStepDefinition;

export interface StepwiseSolutionQuestionRenderProps extends QuestionDefinition {
  readonly steps: readonly StepwiseSolutionStep[];
  readonly validationPerStep: boolean;
  readonly allowBacktrack: boolean;
  readonly showStepHints: boolean;
  readonly showStepScore: boolean;
}

export interface NumericInputQuestionComponent
  extends TeachingComponent<NumericInputQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.numericInputQuestion;
}

export interface FormulaInputQuestionComponent
  extends TeachingComponent<FormulaInputQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.formulaInputQuestion;
}

export interface SingleChoiceQuestionComponent
  extends TeachingComponent<SingleChoiceQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.singleChoiceQuestion;
}

export interface MultipleChoiceQuestionComponent
  extends TeachingComponent<MultipleChoiceQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.multipleChoiceQuestion;
}

export interface NumberLineQuestionComponent
  extends TeachingComponent<NumberLineQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.numberLineQuestion;
}

export interface DragOrderQuestionComponent
  extends TeachingComponent<DragOrderQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.dragOrderQuestion;
}

export interface EquationBuildingQuestionComponent
  extends TeachingComponent<EquationBuildingQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.equationBuildingQuestion;
}

export interface FractionBuildingQuestionComponent
  extends TeachingComponent<FractionBuildingQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.fractionBuildingQuestion;
}

export interface GraphPlottingQuestionComponent
  extends TeachingComponent<GraphPlottingQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.graphPlottingQuestion;
}

export interface GeometryConstructionQuestionComponent
  extends TeachingComponent<GeometryConstructionQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.geometryConstructionQuestion;
}

export interface FreeResponseQuestionComponent
  extends TeachingComponent<FreeResponseQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.freeResponseQuestion;
}

export interface StepwiseSolutionQuestionComponent
  extends TeachingComponent<StepwiseSolutionQuestionRenderProps> {
  readonly type: typeof QUESTION_COMPONENT_TYPES.stepwiseSolutionQuestion;
}

export type QuestionCommand<TParams = Record<string, unknown>> =
  TeachingCommand<TParams> & {
    readonly componentType: QuestionComponentType;
    readonly type: QuestionCommandType;
  };

export const QUESTION_COMMAND_MAP = {
  validateAnswer: QUESTION_COMMAND_TYPES.validateAnswer,
  showIncorrectHint: QUESTION_COMMAND_TYPES.showIncorrectHint,
  showPartialFeedback: QUESTION_COMMAND_TYPES.showPartialFeedback,
  revealNextHint: QUESTION_COMMAND_TYPES.revealNextHint,
  revealAnswer: QUESTION_COMMAND_TYPES.revealAnswer,
  resetQuestion: QUESTION_COMMAND_TYPES.resetQuestion,
  validateFormula: QUESTION_COMMAND_TYPES.validateFormula,
  highlightFormulaError: QUESTION_COMMAND_TYPES.highlightFormulaError,
  showEquivalenceHint: QUESTION_COMMAND_TYPES.showEquivalenceHint,
  lockOption: QUESTION_COMMAND_TYPES.lockOption,
  highlightOption: QUESTION_COMMAND_TYPES.highlightOption,
  showChoiceHint: QUESTION_COMMAND_TYPES.showChoiceHint,
  revealCorrectOption: QUESTION_COMMAND_TYPES.revealCorrectOption,
  highlightOptions: QUESTION_COMMAND_TYPES.highlightOptions,
  showEliminationHint: QUESTION_COMMAND_TYPES.showEliminationHint,
  revealCorrectSet: QUESTION_COMMAND_TYPES.revealCorrectSet,
  shuffleItems: QUESTION_COMMAND_TYPES.shuffleItems,
  highlightPosition: QUESTION_COMMAND_TYPES.highlightPosition,
  showOrderHint: QUESTION_COMMAND_TYPES.showOrderHint,
  revealNextPosition: QUESTION_COMMAND_TYPES.revealNextPosition,
  insertTokenHint: QUESTION_COMMAND_TYPES.insertTokenHint,
  highlightSlot: QUESTION_COMMAND_TYPES.highlightSlot,
  showStructureHint: QUESTION_COMMAND_TYPES.showStructureHint,
  revealToken: QUESTION_COMMAND_TYPES.revealToken,
  highlightNumerator: QUESTION_COMMAND_TYPES.highlightNumerator,
  highlightDenominator: QUESTION_COMMAND_TYPES.highlightDenominator,
  revealFraction: QUESTION_COMMAND_TYPES.revealFraction,
  showPlottingHint: QUESTION_COMMAND_TYPES.showPlottingHint,
  highlightTargetRegion: QUESTION_COMMAND_TYPES.highlightTargetRegion,
  showReferencePoint: QUESTION_COMMAND_TYPES.showReferencePoint,
  validateGraphAnswer: QUESTION_COMMAND_TYPES.validateGraphAnswer,
  highlightTool: QUESTION_COMMAND_TYPES.highlightTool,
  showConstructionHint: QUESTION_COMMAND_TYPES.showConstructionHint,
  showAuxiliaryLine: QUESTION_COMMAND_TYPES.showAuxiliaryLine,
  validateConstruction: QUESTION_COMMAND_TYPES.validateConstruction,
  showEndpointHint: QUESTION_COMMAND_TYPES.showEndpointHint,
  validateNumberLineAnswer: QUESTION_COMMAND_TYPES.validateNumberLineAnswer,
  showResponseHint: QUESTION_COMMAND_TYPES.showResponseHint,
  showKeywordHint: QUESTION_COMMAND_TYPES.showKeywordHint,
  showRubricTip: QUESTION_COMMAND_TYPES.showRubricTip,
  lockSubmission: QUESTION_COMMAND_TYPES.lockSubmission,
  unlockNextStep: QUESTION_COMMAND_TYPES.unlockNextStep,
  highlightCurrentStep: QUESTION_COMMAND_TYPES.highlightCurrentStep,
  showStepHint: QUESTION_COMMAND_TYPES.showStepHint,
  validateCurrentStep: QUESTION_COMMAND_TYPES.validateCurrentStep,
} as const;
