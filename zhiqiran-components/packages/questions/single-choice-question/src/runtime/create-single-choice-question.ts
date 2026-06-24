import type { SingleChoiceQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createQuestionSession,
  createSingleChoiceQuestionValidator,
} from "@zhiqiran/question-engine";
import { SingleChoiceScoringStrategy } from "@zhiqiran/scoring-engine";

import type { SingleChoiceQuestionController } from "../types/public-types";

export function createSingleChoiceQuestionController(
  definition: SingleChoiceQuestionRenderProps,
): SingleChoiceQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createSingleChoiceQuestionValidator(),
    scorer: new SingleChoiceScoringStrategy(),
    revealAnswer(current) {
      return current.correctOptionId;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(optionId) {
      return session.submit(optionId);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
