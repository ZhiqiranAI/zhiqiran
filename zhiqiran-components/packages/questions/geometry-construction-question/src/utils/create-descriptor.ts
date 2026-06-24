import type {
  GeometryConstructionQuestionDescriptor,
  GeometryConstructionQuestionProps,
} from "../types/public-types";

export function createGeometryConstructionQuestionDescriptor(
  props: GeometryConstructionQuestionProps,
): GeometryConstructionQuestionDescriptor {
  return {
    allowedToolCount: props.allowedTools.length,
    initialElementCount: props.initialElements.length,
    showConstructionSteps: props.showConstructionSteps,
    maxAttempts: props.maxAttempts,
  };
}
