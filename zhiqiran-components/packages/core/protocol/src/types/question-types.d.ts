import type { QuestionCommandType } from "../constants/command-types";
import type { QuestionComponentType } from "../constants/component-types";
import { QUESTION_COMPONENT_TYPES } from "../constants/component-types";
import type { NumberLineLiteRenderProps } from "./function-algebra-render-props";
import type { GeometryBoardElement, GeometryBoardLiteRenderProps, GeometryPoint } from "./geometry-render-props";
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
export type NumberLineQuestionConfig = Omit<NumberLineLiteRenderProps, "elements" | "draggablePoints">;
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
export interface NumericInputQuestionComponent extends TeachingComponent<NumericInputQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.numericInputQuestion;
}
export interface FormulaInputQuestionComponent extends TeachingComponent<FormulaInputQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.formulaInputQuestion;
}
export interface SingleChoiceQuestionComponent extends TeachingComponent<SingleChoiceQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.singleChoiceQuestion;
}
export interface MultipleChoiceQuestionComponent extends TeachingComponent<MultipleChoiceQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.multipleChoiceQuestion;
}
export interface NumberLineQuestionComponent extends TeachingComponent<NumberLineQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.numberLineQuestion;
}
export interface DragOrderQuestionComponent extends TeachingComponent<DragOrderQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.dragOrderQuestion;
}
export interface EquationBuildingQuestionComponent extends TeachingComponent<EquationBuildingQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.equationBuildingQuestion;
}
export interface FractionBuildingQuestionComponent extends TeachingComponent<FractionBuildingQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.fractionBuildingQuestion;
}
export interface GraphPlottingQuestionComponent extends TeachingComponent<GraphPlottingQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.graphPlottingQuestion;
}
export interface GeometryConstructionQuestionComponent extends TeachingComponent<GeometryConstructionQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.geometryConstructionQuestion;
}
export interface FreeResponseQuestionComponent extends TeachingComponent<FreeResponseQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.freeResponseQuestion;
}
export interface StepwiseSolutionQuestionComponent extends TeachingComponent<StepwiseSolutionQuestionRenderProps> {
    readonly type: typeof QUESTION_COMPONENT_TYPES.stepwiseSolutionQuestion;
}
export type QuestionCommand<TParams = Record<string, unknown>> = TeachingCommand<TParams> & {
    readonly componentType: QuestionComponentType;
    readonly type: QuestionCommandType;
};
export declare const QUESTION_COMMAND_MAP: {
    readonly validateAnswer: "validate_answer";
    readonly showIncorrectHint: "show_incorrect_hint";
    readonly showPartialFeedback: "show_partial_feedback";
    readonly revealNextHint: "reveal_next_hint";
    readonly revealAnswer: "reveal_answer";
    readonly resetQuestion: "reset_question";
    readonly validateFormula: "validate_formula";
    readonly highlightFormulaError: "highlight_formula_error";
    readonly showEquivalenceHint: "show_equivalence_hint";
    readonly lockOption: "lock_option";
    readonly highlightOption: "highlight_option";
    readonly showChoiceHint: "show_choice_hint";
    readonly revealCorrectOption: "reveal_correct_option";
    readonly highlightOptions: "highlight_options";
    readonly showEliminationHint: "show_elimination_hint";
    readonly revealCorrectSet: "reveal_correct_set";
    readonly shuffleItems: "shuffle_items";
    readonly highlightPosition: "highlight_position";
    readonly showOrderHint: "show_order_hint";
    readonly revealNextPosition: "reveal_next_position";
    readonly insertTokenHint: "insert_token_hint";
    readonly highlightSlot: "highlight_slot";
    readonly showStructureHint: "show_structure_hint";
    readonly revealToken: "reveal_token";
    readonly highlightNumerator: "highlight_numerator";
    readonly highlightDenominator: "highlight_denominator";
    readonly revealFraction: "reveal_fraction";
    readonly showPlottingHint: "show_plotting_hint";
    readonly highlightTargetRegion: "highlight_target_region";
    readonly showReferencePoint: "show_reference_point";
    readonly validateGraphAnswer: "validate_graph_answer";
    readonly highlightTool: "highlight_tool";
    readonly showConstructionHint: "show_construction_hint";
    readonly showAuxiliaryLine: "show_auxiliary_line";
    readonly validateConstruction: "validate_construction";
    readonly showEndpointHint: "show_endpoint_hint";
    readonly validateNumberLineAnswer: "validate_number_line_answer";
    readonly showResponseHint: "show_response_hint";
    readonly showKeywordHint: "show_keyword_hint";
    readonly showRubricTip: "show_rubric_tip";
    readonly lockSubmission: "lock_submission";
    readonly unlockNextStep: "unlock_next_step";
    readonly highlightCurrentStep: "highlight_current_step";
    readonly showStepHint: "show_step_hint";
    readonly validateCurrentStep: "validate_current_step";
};
//# sourceMappingURL=question-types.d.ts.map