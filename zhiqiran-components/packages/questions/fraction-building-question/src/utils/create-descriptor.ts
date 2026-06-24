import type {
  FractionBuildingQuestionDescriptor,
  FractionBuildingQuestionProps,
} from "../types/public-types";

export function createFractionBuildingQuestionDescriptor(
  props: FractionBuildingQuestionProps,
): FractionBuildingQuestionDescriptor {
  return {
    numeratorCount: props.numerators.length,
    denominatorCount: props.denominators.length,
    acceptEquivalent: props.acceptEquivalent,
    simplifyRequired: props.simplifyRequired,
    showVisual: props.showVisual,
    maxAttempts: props.maxAttempts,
  };
}
