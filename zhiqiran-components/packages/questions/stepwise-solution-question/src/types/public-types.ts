import type { StepwiseSolutionQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface StepwiseSolutionQuestionProps extends StepwiseSolutionQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<readonly string[]>) => void;
}

export interface StepwiseSolutionQuestionDescriptor {
  readonly stepCount: number;
  readonly validationPerStep: boolean;
  readonly allowBacktrack: boolean;
  readonly showStepHints: boolean;
  readonly showStepScore: boolean;
  readonly maxAttempts?: number;
}

export interface StepwiseSolutionQuestionController {
  getState(): QuestionSessionState<StepwiseSolutionQuestionRenderProps, readonly string[]>;
  submit(responses: readonly string[]): Promise<QuestionEvaluationResult<readonly string[]>>;
  reset(): QuestionSessionState<StepwiseSolutionQuestionRenderProps, readonly string[]>;
  revealAnswer(): QuestionSessionState<StepwiseSolutionQuestionRenderProps, readonly string[]>;
}
