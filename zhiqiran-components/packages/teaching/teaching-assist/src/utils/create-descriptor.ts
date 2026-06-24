import type { TeachingAssistSurfaceState } from "../types/public-types";

export function createTeachingAssistDescriptor(state: TeachingAssistSurfaceState): {
  readonly inlineAnnotationCount: number;
  readonly hasFocusHighlight: boolean;
  readonly hasHintBubble: boolean;
  readonly stepCount: number;
  readonly hasKnowledgeCard: boolean;
} {
  return {
    inlineAnnotationCount: state.inlineAnnotations.length,
    hasFocusHighlight: state.focusHighlight !== null,
    hasHintBubble: state.aiHintBubble !== null,
    stepCount: state.stepsPanel.steps.length,
    hasKnowledgeCard: state.knowledgeCard !== null,
  };
}
