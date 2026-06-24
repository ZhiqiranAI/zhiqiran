import type { EquationBuildingQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";

export interface EquationBuildingQuestionProps extends EquationBuildingQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void;
}

export interface EquationBuildingQuestionDescriptor {
  readonly tokenCount: number;
  readonly slotCount: number;
  readonly randomizeOrder: boolean;
  readonly showHints: boolean;
  readonly maxAttempts?: number;
}

export interface EquationBuildingQuestionController {
  getState(): QuestionSessionState<EquationBuildingQuestionRenderProps, string>;
  submit(expression: string): Promise<QuestionEvaluationResult<string>>;
  reset(): QuestionSessionState<EquationBuildingQuestionRenderProps, string>;
  revealAnswer(): QuestionSessionState<EquationBuildingQuestionRenderProps, string>;
}
