import type {
  StepwiseSolutionQuestionDescriptor,
  StepwiseSolutionQuestionProps,
} from "../types/public-types";

export function createStepwiseSolutionQuestionDescriptor(
  props: StepwiseSolutionQuestionProps,
): StepwiseSolutionQuestionDescriptor {
  return {
    stepCount: props.steps.length,
    validationPerStep: props.validationPerStep,
    allowBacktrack: props.allowBacktrack,
    showStepHints: props.showStepHints,
    showStepScore: props.showStepScore,
    maxAttempts: props.maxAttempts,
  };
}
