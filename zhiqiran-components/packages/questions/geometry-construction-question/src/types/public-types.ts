import type { GeometryConstructionQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface GeometryConstructionQuestionProps
  extends GeometryConstructionQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void;
}

export interface GeometryConstructionQuestionDescriptor {
  readonly allowedToolCount: number;
  readonly initialElementCount: number;
  readonly showConstructionSteps: boolean;
  readonly maxAttempts?: number;
}

export interface GeometryConstructionQuestionController {
  getState(): QuestionSessionState<GeometryConstructionQuestionRenderProps, string>;
  submit(answer: string): Promise<QuestionEvaluationResult<string>>;
  reset(): QuestionSessionState<GeometryConstructionQuestionRenderProps, string>;
  revealAnswer(): QuestionSessionState<GeometryConstructionQuestionRenderProps, string>;
}
