import type { NumericInputQuestionDescriptor, NumericInputQuestionProps } from "../types/public-types";

export function createNumericInputQuestionDescriptor(
  props: NumericInputQuestionProps,
): NumericInputQuestionDescriptor {
  return {
    blankCount: props.blanks.length,
    maxAttempts: props.maxAttempts,
    feedbackMode: props.feedbackMode,
  };
}
