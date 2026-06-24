import type { EquationBuildingQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createEquationBuildingQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { EquationBuildingScoringStrategy } from "@zhiqiran/scoring-engine";

import type { EquationBuildingQuestionController } from "../types/public-types";

export function createEquationBuildingQuestionController(
  definition: EquationBuildingQuestionRenderProps,
): EquationBuildingQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createEquationBuildingQuestionValidator(),
    scorer: new EquationBuildingScoringStrategy(),
    revealAnswer(current) {
      return current.correctConstruction;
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
