import type { FreeResponseQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createFreeResponseQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { FreeResponseScoringStrategy } from "@zhiqiran/scoring-engine";

import type { FreeResponseQuestionController } from "../types/public-types";

export function createFreeResponseQuestionController(
  definition: FreeResponseQuestionRenderProps,
): FreeResponseQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createFreeResponseQuestionValidator(),
    scorer: new FreeResponseScoringStrategy(),
    revealAnswer(current) {
      return {
        expectedKeywords: current.expectedKeywords,
        rubric: current.rubric,
      };
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(response) {
      return session.submit(response);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
