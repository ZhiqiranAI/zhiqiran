import type { NumberLineQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createNumberLineQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { NumberLineScoringStrategy } from "@zhiqiran/scoring-engine";

import type { NumberLineQuestionController } from "../types/public-types";

export function createNumberLineQuestionController(
  definition: NumberLineQuestionRenderProps,
): NumberLineQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createNumberLineQuestionValidator(),
    scorer: new NumberLineScoringStrategy(),
    revealAnswer(current) {
      return current.expectedAnswer;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(elements) {
      return session.submit(elements);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
