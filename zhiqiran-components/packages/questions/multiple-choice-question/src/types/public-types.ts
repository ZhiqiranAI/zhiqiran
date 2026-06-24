import type { MultipleChoiceQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface MultipleChoiceQuestionProps extends MultipleChoiceQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<readonly string[]>) => void;
}

export interface MultipleChoiceQuestionDescriptor {
  readonly optionCount: number;
  readonly shuffleOptions: boolean;
  readonly maxSelections?: number;
  readonly maxAttempts?: number;
}

export interface MultipleChoiceQuestionController {
  getState(): QuestionSessionState<MultipleChoiceQuestionRenderProps, readonly string[]>;
  submit(optionIds: readonly string[]): Promise<QuestionEvaluationResult<readonly string[]>>;
  reset(): QuestionSessionState<MultipleChoiceQuestionRenderProps, readonly string[]>;
  revealAnswer(): QuestionSessionState<MultipleChoiceQuestionRenderProps, readonly string[]>;
}
