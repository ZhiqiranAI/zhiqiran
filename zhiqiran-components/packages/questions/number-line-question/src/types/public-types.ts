import type { NumberLineQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface NumberLineQuestionProps extends NumberLineQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (
    result: QuestionEvaluationResult<NumberLineQuestionRenderProps["expectedAnswer"]>,
  ) => void;
}

export interface NumberLineQuestionDescriptor {
  readonly answerElementCount: number;
  readonly referencePointCount: number;
  readonly tolerance?: number;
  readonly maxAttempts?: number;
}

export interface NumberLineQuestionController {
  getState(): QuestionSessionState<
    NumberLineQuestionRenderProps,
    NumberLineQuestionRenderProps["expectedAnswer"]
  >;
  submit(
    elements: NumberLineQuestionRenderProps["expectedAnswer"],
  ): Promise<QuestionEvaluationResult<NumberLineQuestionRenderProps["expectedAnswer"]>>;
  reset(): QuestionSessionState<
    NumberLineQuestionRenderProps,
    NumberLineQuestionRenderProps["expectedAnswer"]
  >;
  revealAnswer(): QuestionSessionState<
    NumberLineQuestionRenderProps,
    NumberLineQuestionRenderProps["expectedAnswer"]
  >;
}
