import type { FractionBuildingQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface FractionBuildingQuestionProps extends FractionBuildingQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void;
}

export interface FractionBuildingQuestionDescriptor {
  readonly numeratorCount: number;
  readonly denominatorCount: number;
  readonly acceptEquivalent: boolean;
  readonly simplifyRequired: boolean;
  readonly showVisual: boolean;
  readonly maxAttempts?: number;
}

export interface FractionBuildingQuestionController {
  getState(): QuestionSessionState<FractionBuildingQuestionRenderProps, string>;
  submit(fraction: string): Promise<QuestionEvaluationResult<string>>;
  reset(): QuestionSessionState<FractionBuildingQuestionRenderProps, string>;
  revealAnswer(): QuestionSessionState<FractionBuildingQuestionRenderProps, string>;
}
