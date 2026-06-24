import type { MultipleChoiceQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createMultipleChoiceQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { MultipleChoiceScoringStrategy } from "@zhiqiran/scoring-engine";

import type { MultipleChoiceQuestionController } from "../types/public-types";

export function createMultipleChoiceQuestionController(
  definition: MultipleChoiceQuestionRenderProps,
): MultipleChoiceQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createMultipleChoiceQuestionValidator(),
    scorer: new MultipleChoiceScoringStrategy(),
    revealAnswer(current) {
      return current.correctOptionIds;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(optionIds) {
      return session.submit(optionIds);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
