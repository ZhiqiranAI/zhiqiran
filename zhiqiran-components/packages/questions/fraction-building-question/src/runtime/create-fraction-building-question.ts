import type { FractionBuildingQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createFractionBuildingQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { FractionBuildingScoringStrategy } from "@zhiqiran/scoring-engine";

import type { FractionBuildingQuestionController } from "../types/public-types";

export function createFractionBuildingQuestionController(
  definition: FractionBuildingQuestionRenderProps,
): FractionBuildingQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createFractionBuildingQuestionValidator(),
    scorer: new FractionBuildingScoringStrategy(),
    revealAnswer(current) {
      return current.targetValue;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(fraction) {
      return session.submit(fraction);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
