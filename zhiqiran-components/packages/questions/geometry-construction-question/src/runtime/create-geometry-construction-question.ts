import type { GeometryConstructionQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createGeometryConstructionQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { GeometryConstructionScoringStrategy } from "@zhiqiran/scoring-engine";

import type { GeometryConstructionQuestionController } from "../types/public-types";

export function createGeometryConstructionQuestionController(
  definition: GeometryConstructionQuestionRenderProps,
): GeometryConstructionQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createGeometryConstructionQuestionValidator(),
    scorer: new GeometryConstructionScoringStrategy(),
    revealAnswer(current) {
      return current.expectedConstruction;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(answer) {
      return session.submit(answer);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
