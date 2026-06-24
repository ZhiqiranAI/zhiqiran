import type { FormulaInputQuestionRenderProps } from "@zhiqiran/protocol";
import type { QuestionEvaluationResult, QuestionSessionState } from "@zhiqiran/question-engine";
import type { FormulaStructureIssue } from "@zhiqiran/scoring-engine";

export interface FormulaInputQuestionProps extends FormulaInputQuestionRenderProps {
  readonly title?: string;
  readonly onEvaluationChange?: (result: QuestionEvaluationResult<string>) => void;
}

export interface FormulaInputQuestionDescriptor {
  readonly expectedExpression: string;
  readonly equivalenceRuleCount: number;
  readonly showStructureHint: boolean;
  readonly allowSymbolPalette: boolean;
}

export interface FormulaInputQuestionController {
  getState(): QuestionSessionState<FormulaInputQuestionRenderProps, string>;
  submit(expression: string): Promise<QuestionEvaluationResult<string>>;
  reset(): QuestionSessionState<FormulaInputQuestionRenderProps, string>;
  revealAnswer(): QuestionSessionState<FormulaInputQuestionRenderProps, string>;
}

export interface FormulaQuestionVisualFeedback {
  readonly sourceExpression: string;
  readonly targetExpression: string;
  readonly structureIssues: readonly FormulaStructureIssue[];
}
