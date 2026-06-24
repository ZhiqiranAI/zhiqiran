import type {
  SingleChoiceQuestionDescriptor,
  SingleChoiceQuestionProps,
} from "../types/public-types";

export function createSingleChoiceQuestionDescriptor(
  props: SingleChoiceQuestionProps,
): SingleChoiceQuestionDescriptor {
  return {
    optionCount: props.options.length,
    shuffleOptions: props.shuffleOptions,
    displayMode: props.displayMode,
    maxAttempts: props.maxAttempts,
  };
}
