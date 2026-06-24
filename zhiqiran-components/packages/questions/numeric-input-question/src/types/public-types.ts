import type { NumericInputQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface NumericInputQuestionProps extends NumericInputQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<readonly string[]>) => void;
}

export interface NumericInputQuestionDescriptor {
  readonly blankCount: number;
  readonly maxAttempts?: number;
  readonly feedbackMode?: "immediate" | "deferred";
}

export interface NumericInputQuestionController {
  getState(): QuestionSessionState<NumericInputQuestionRenderProps, readonly string[]>;
  submit(values: readonly string[]): Promise<QuestionEvaluationResult<readonly string[]>>;
  reset(): QuestionSessionState<NumericInputQuestionRenderProps, readonly string[]>;
  revealAnswer(): QuestionSessionState<NumericInputQuestionRenderProps, readonly string[]>;
}
