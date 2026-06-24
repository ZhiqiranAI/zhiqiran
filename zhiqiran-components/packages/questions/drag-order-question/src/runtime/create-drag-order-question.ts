import type { DragOrderQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createDragOrderQuestionValidator,
  createQuestionSession,
} from "@zhiqiran/question-engine";
import { DragOrderScoringStrategy } from "@zhiqiran/scoring-engine";

import type { DragOrderQuestionController } from "../types/public-types";

export function createDragOrderQuestionController(
  definition: DragOrderQuestionRenderProps,
): DragOrderQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createDragOrderQuestionValidator(),
    scorer: new DragOrderScoringStrategy(),
    revealAnswer(current) {
      return current.correctOrder;
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(order) {
      return session.submit(order);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
