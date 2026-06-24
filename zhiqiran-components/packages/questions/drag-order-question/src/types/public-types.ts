import type { DragOrderQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface DragOrderQuestionProps extends DragOrderQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<readonly string[]>) => void;
}

export interface DragOrderQuestionDescriptor {
  readonly itemCount: number;
  readonly lockedCount: number;
  readonly verticalList: boolean;
  readonly showNumbers: boolean;
  readonly maxAttempts?: number;
}

export interface DragOrderQuestionController {
  getState(): QuestionSessionState<DragOrderQuestionRenderProps, readonly string[]>;
  submit(order: readonly string[]): Promise<QuestionEvaluationResult<readonly string[]>>;
  reset(): QuestionSessionState<DragOrderQuestionRenderProps, readonly string[]>;
  revealAnswer(): QuestionSessionState<DragOrderQuestionRenderProps, readonly string[]>;
}
