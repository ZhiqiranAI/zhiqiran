import type { SingleChoiceQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface SingleChoiceQuestionProps extends SingleChoiceQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void;
}

export interface SingleChoiceQuestionDescriptor {
  readonly optionCount: number;
  readonly shuffleOptions: boolean;
  readonly displayMode: "list" | "grid";
  readonly maxAttempts?: number;
}

export interface SingleChoiceQuestionController {
  getState(): QuestionSessionState<SingleChoiceQuestionRenderProps, string>;
  submit(optionId: string): Promise<QuestionEvaluationResult<string>>;
  reset(): QuestionSessionState<SingleChoiceQuestionRenderProps, string>;
  revealAnswer(): QuestionSessionState<SingleChoiceQuestionRenderProps, string>;
}
