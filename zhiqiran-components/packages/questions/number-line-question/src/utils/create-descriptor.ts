import type {
  NumberLineQuestionDescriptor,
  NumberLineQuestionProps,
} from "../types/public-types";

export function createNumberLineQuestionDescriptor(
  props: NumberLineQuestionProps,
): NumberLineQuestionDescriptor {
  return {
    answerElementCount: props.expectedAnswer.length,
    referencePointCount: props.referencePoints?.length ?? 0,
    tolerance: props.tolerance,
    maxAttempts: props.maxAttempts,
  };
}
