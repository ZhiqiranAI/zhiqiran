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
  ExtendedScoreResult,
  FormulaStructureIssue,
  QuestionErrorType,
  QuestionHintLevel,
} from "@zhiqiran/scoring-engine";

export interface QuestionFeedback {
  readonly message: string;
  readonly hintLevel: QuestionHintLevel;
  readonly recommendedNextAction?: string;
  readonly shouldAskFollowUp?: boolean;
  readonly structureIssues?: readonly FormulaStructureIssue[];
}

export interface DetailedQuestionValidationResult {
  readonly isValid: boolean;
  readonly reason?: string;
  readonly errorType?: QuestionErrorType;
  readonly normalizedExpected?: string;
  readonly normalizedActual?: string;
  readonly structureIssues?: readonly FormulaStructureIssue[];
}

export interface QuestionAttemptRecord<TPayload = Record<string, unknown>> {
  readonly attemptId: string;
  readonly submittedAt: string;
  readonly payload: TPayload;
}

export interface QuestionEvaluationResult<TPayload = Record<string, unknown>>
  extends DetailedQuestionValidationResult {
  readonly attempt: QuestionAttemptRecord<TPayload>;
  readonly scoreResult: ExtendedScoreResult;
  readonly feedback: QuestionFeedback;
  readonly remainingAttempts: number | null;
}

export interface QuestionSessionState<
  TDefinition extends QuestionDefinition = QuestionDefinition,
  TPayload = Record<string, unknown>,
> {
  readonly definition: TDefinition;
  readonly attempts: readonly QuestionAttemptRecord<TPayload>[];
  readonly lastEvaluation: QuestionEvaluationResult<TPayload> | null;
  readonly status: "idle" | "correct" | "incorrect" | "exhausted" | "revealed";
  readonly revealedAnswer?: unknown;
}

export abstract class AbstractQuestionValidator<
  TDefinition extends QuestionDefinition = QuestionDefinition,
  TPayload = Record<string, unknown>,
> {
  public abstract validate(
    definition: TDefinition,
    attempt: QuestionAttemptRecord<TPayload>,
  ): Promise<DetailedQuestionValidationResult>;
}

export interface QuestionSessionOptions<
  TDefinition extends QuestionDefinition = QuestionDefinition,
  TPayload = Record<string, unknown>,
> {
  readonly definition: TDefinition;
  readonly validator: AbstractQuestionValidator<TDefinition, TPayload>;
  readonly scorer: {
    evaluate(input: {
      readonly definition: TDefinition;
      readonly payload: TPayload;
      readonly attemptCount: number;
      readonly maxAttempts?: number;
    }): Promise<ExtendedScoreResult>;
  };
  readonly now?: () => string;
  readonly revealAnswer?: (definition: TDefinition) => unknown;
}

export interface QuestionSession<
  TDefinition extends QuestionDefinition = QuestionDefinition,
  TPayload = Record<string, unknown>,
> {
  getState(): QuestionSessionState<TDefinition, TPayload>;
  submit(payload: TPayload): Promise<QuestionEvaluationResult<TPayload>>;
  reset(): QuestionSessionState<TDefinition, TPayload>;
  revealAnswer(): QuestionSessionState<TDefinition, TPayload>;
  canSubmit(): boolean;
}

export type NumericQuestionValidator = AbstractQuestionValidator<
  NumericInputQuestionRenderProps,
  readonly string[]
>;

export type FormulaQuestionValidator = AbstractQuestionValidator<
  FormulaInputQuestionRenderProps,
  string
>;

export type SingleChoiceQuestionValidator = AbstractQuestionValidator<
  SingleChoiceQuestionRenderProps,
  string
>;

export type MultipleChoiceQuestionValidator = AbstractQuestionValidator<
  MultipleChoiceQuestionRenderProps,
  readonly string[]
>;

export type NumberLineQuestionValidator = AbstractQuestionValidator<
  NumberLineQuestionRenderProps,
  NumberLineQuestionRenderProps["expectedAnswer"]
>;

export type GraphPlottingQuestionValidator = AbstractQuestionValidator<
  GraphPlottingQuestionRenderProps,
  GraphPlottingQuestionRenderProps["expectedShapes"]
>;

export type DragOrderQuestionValidator = AbstractQuestionValidator<
  DragOrderQuestionRenderProps,
  readonly string[]
>;

export type EquationBuildingQuestionValidator = AbstractQuestionValidator<
  EquationBuildingQuestionRenderProps,
  string
>;

export type FractionBuildingQuestionValidator = AbstractQuestionValidator<
  FractionBuildingQuestionRenderProps,
  string
>;

export type GeometryConstructionQuestionValidator = AbstractQuestionValidator<
  GeometryConstructionQuestionRenderProps,
  string
>;

export type FreeResponseQuestionValidator = AbstractQuestionValidator<
  FreeResponseQuestionRenderProps,
  string
>;

export type StepwiseSolutionQuestionValidator = AbstractQuestionValidator<
  StepwiseSolutionQuestionRenderProps,
  readonly string[]
>;
