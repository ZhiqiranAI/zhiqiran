import type { QuestionEvaluationResult } from "@zhiqiran/question-engine";

import type { FormulaQuestionVisualFeedback } from "../types/public-types";

export function createFormulaQuestionVisualFeedback(
  expectedExpression: string,
  result: QuestionEvaluationResult<string> | null,
): FormulaQuestionVisualFeedback | null {
  if (!result || result.scoreResult.isCorrect) {
    return null;
  }

  return {
    sourceExpression: result.attempt.payload,
    targetExpression: expectedExpression,
    structureIssues: result.feedback.structureIssues ?? [],
  };
}
