import type { StepwiseSolutionQuestionRenderProps } from "@zhiqiran/protocol";
import {
  createQuestionSession,
  createStepwiseSolutionQuestionValidator,
} from "@zhiqiran/question-engine";
import { StepwiseSolutionScoringStrategy } from "@zhiqiran/scoring-engine";

import type { StepwiseSolutionQuestionController } from "../types/public-types";

function revealAnswers(definition: StepwiseSolutionQuestionRenderProps): readonly string[] {
  return definition.steps.map((step) => {
    if (typeof step === "string") {
      return step;
    }

    if (step.expectedAnswer) {
      return step.expectedAnswer;
    }

    return step.keywords?.join("、") ?? step.prompt;
  });
}

export function createStepwiseSolutionQuestionController(
  definition: StepwiseSolutionQuestionRenderProps,
): StepwiseSolutionQuestionController {
  const session = createQuestionSession({
    definition,
    validator: createStepwiseSolutionQuestionValidator(),
    scorer: new StepwiseSolutionScoringStrategy(),
    revealAnswer(current) {
      return revealAnswers(current);
    },
  });

  return {
    getState() {
      return session.getState();
    },
    submit(responses) {
      return session.submit(responses);
    },
    reset() {
      return session.reset();
    },
    revealAnswer() {
      return session.revealAnswer();
    },
  };
}
