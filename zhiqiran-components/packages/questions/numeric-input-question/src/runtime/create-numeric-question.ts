import type { NumericInputQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createNumericQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { ExactMatchScoringStrategy, ToleranceMatchScoringStrategy } from "@zhiqiran/scoring-engine";

import type { NumericInputQuestionController } from "../types/public-types";

export function createNumericInputQuestionController(
  definition: NumericInputQuestionRenderProps,
): NumericInputQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createNumericQuestionValidator(definition),
    scorer:
      definition.tolerance && definition.tolerance > 0
        ? new ToleranceMatchScoringStrategy()
        : new ExactMatchScoringStrategy(),
    revealAnswer(current) {
      return current.correctAnswers;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(values) {
      return session.submit(values);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
