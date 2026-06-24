import type {
  GraphPlottingQuestionDescriptor,
  GraphPlottingQuestionProps,
} from "../types/public-types";

export function createGraphPlottingQuestionDescriptor(
  props: GraphPlottingQuestionProps,
): GraphPlottingQuestionDescriptor {
  return {
    shapeCount: props.expectedShapes.length,
    referencePointCount: props.referencePoints?.length ?? 0,
    tolerance: props.tolerance,
    allowFreehand: props.allowFreehand,
    maxAttempts: props.maxAttempts,
  };
}
