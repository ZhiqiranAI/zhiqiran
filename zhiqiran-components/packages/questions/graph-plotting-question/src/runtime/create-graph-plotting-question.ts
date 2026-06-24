import type { GraphPlottingQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createGraphPlottingQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { GraphPlottingScoringStrategy } from "@zhiqiran/scoring-engine";

import type { GraphPlottingQuestionController } from "../types/public-types";

export function createGraphPlottingQuestionController(
  definition: GraphPlottingQuestionRenderProps,
): GraphPlottingQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createGraphPlottingQuestionValidator(),
    scorer: new GraphPlottingScoringStrategy(),
    revealAnswer(current) {
      return current.expectedShapes;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(shapes) {
      return session.submit(shapes);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
