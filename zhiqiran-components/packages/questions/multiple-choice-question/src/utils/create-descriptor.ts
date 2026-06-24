import type {
  MultipleChoiceQuestionDescriptor,
  MultipleChoiceQuestionProps,
} from "../types/public-types";

export function createMultipleChoiceQuestionDescriptor(
  props: MultipleChoiceQuestionProps,
): MultipleChoiceQuestionDescriptor {
  return {
    optionCount: props.options.length,
    shuffleOptions: props.shuffleOptions,
    maxSelections: props.maxSelections,
    maxAttempts: props.maxAttempts,
  };
}
