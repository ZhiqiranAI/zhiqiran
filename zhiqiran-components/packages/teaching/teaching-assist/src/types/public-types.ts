import type {
  AiHintBubbleRenderProps,
  FocusHighlightRenderProps,
  InlineAnnotationRenderProps,
  KnowledgeCardRenderProps,
  StepRecord,
  StepsPanelRenderProps,
  TeachingAssistCommand,
} from "@zhiqiran/protocol";

import type { AnnotationAuthorType } from "@zhiqiran/annotation-engine";

export interface InlineAnnotationProps extends InlineAnnotationRenderProps {
  readonly title?: string;
  readonly authorType?: AnnotationAuthorType;
  readonly onDismiss?: () => void;
}

export interface FocusHighlightProps extends FocusHighlightRenderProps {
  readonly title?: string;
  readonly text?: string;
}

export interface AiHintBubbleProps extends AiHintBubbleRenderProps {
  readonly title?: string;
  readonly onDismiss?: () => void;
}

export interface TeachingStepRecord extends StepRecord {
  readonly reason?: string;
}

export interface StepsPanelProps extends Omit<StepsPanelRenderProps, "steps"> {
  readonly title?: string;
  readonly steps: TeachingStepRecord[];
  readonly collapsed?: boolean;
  readonly onReplay?: () => void;
}

export interface KnowledgeCardProps extends KnowledgeCardRenderProps {
  readonly titleLabel?: string;
  readonly pinned?: boolean;
  readonly onDismiss?: () => void;
  readonly onPin?: () => void;
}

export interface TeachingAssistSurfaceState {
  readonly inlineAnnotations: readonly InlineAnnotationProps[];
  readonly focusHighlight: FocusHighlightProps | null;
  readonly aiHintBubble: AiHintBubbleProps | null;
  readonly stepsPanel: StepsPanelProps;
  readonly knowledgeCard: KnowledgeCardProps | null;
}

export interface TeachingAssistController {
  getState(): TeachingAssistSurfaceState;
  applyCommand(command: TeachingAssistCommand): TeachingAssistSurfaceState;
  reset(): TeachingAssistSurfaceState;
}
