export type { TeachingAssistFixtureRecord } from "./types/fixtures";
export type { TeachingAssistInternalState } from "./types/internal-state";
export type {
  AiHintBubbleProps,
  FocusHighlightProps,
  InlineAnnotationProps,
  KnowledgeCardProps,
  StepsPanelProps,
  TeachingAssistController,
  TeachingAssistSurfaceState,
  TeachingStepRecord,
} from "./types/public-types";
export { AiHintBubble } from "./AiHintBubble";
export { FocusHighlight } from "./FocusHighlight";
export { InlineAnnotation } from "./InlineAnnotation";
export { KnowledgeCard } from "./KnowledgeCard";
export { StepsPanel } from "./StepsPanel";
export { createTeachingAssistController } from "./runtime/controller";
export { createTeachingAssistDescriptor } from "./utils/create-descriptor";
