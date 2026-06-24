import type { FreeResponseQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface FreeResponseQuestionProps extends FreeResponseQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void;
}

export interface FreeResponseQuestionDescriptor {
  readonly expectedKeywordCount: number;
  readonly rubricCount: number;
  readonly useMathTokens: boolean;
  readonly autosave: boolean;
  readonly maxLength?: number;
}

export interface FreeResponseQuestionController {
  getState(): QuestionSessionState<FreeResponseQuestionRenderProps, string>;
  submit(response: string): Promise<QuestionEvaluationResult<string>>;
  reset(): QuestionSessionState<FreeResponseQuestionRenderProps, string>;
  revealAnswer(): QuestionSessionState<FreeResponseQuestionRenderProps, string>;
}
