import type {
  FreeResponseQuestionDescriptor,
  FreeResponseQuestionProps,
} from "../types/public-types";

export function createFreeResponseQuestionDescriptor(
  props: FreeResponseQuestionProps,
): FreeResponseQuestionDescriptor {
  return {
    expectedKeywordCount: props.expectedKeywords.length,
    rubricCount: props.rubric.length,
    useMathTokens: props.useMathTokens,
    autosave: props.autosave,
    maxLength: props.maxLength,
  };
}
