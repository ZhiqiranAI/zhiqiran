import type { FormulaInputQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createFormulaQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { FormulaEquivalenceScoringStrategy } from "@zhiqiran/scoring-engine";

import type { FormulaInputQuestionController } from "../types/public-types";

export function createFormulaInputQuestionController(
  definition: FormulaInputQuestionRenderProps,
): FormulaInputQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createFormulaQuestionValidator(),
    scorer: new FormulaEquivalenceScoringStrategy(),
    revealAnswer(current) {
      return current.expectedExpression;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(expression) {
      return session.submit(expression);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
