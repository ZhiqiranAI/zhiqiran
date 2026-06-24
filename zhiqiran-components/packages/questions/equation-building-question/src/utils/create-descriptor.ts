import type {
  EquationBuildingQuestionDescriptor,
  EquationBuildingQuestionProps,
} from "../types/public-types";

export function createEquationBuildingQuestionDescriptor(
  props: EquationBuildingQuestionProps,
): EquationBuildingQuestionDescriptor {
  return {
    tokenCount: props.availableTokens.length,
    slotCount: props.targetSlots.length,
    randomizeOrder: props.randomizeOrder,
    showHints: props.showHints,
    maxAttempts: props.maxAttempts,
  };
}
