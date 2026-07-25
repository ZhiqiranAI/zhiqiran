import type { Point2D } from "@zhiqiran/shared-types";

import type { TeachingAssistCommandType } from "../constants/command-types";
import { TEACHING_ASSIST_COMMAND_TYPES } from "../constants/command-types";
import { TEACHING_ASSIST_COMPONENT_TYPES } from "../constants/component-types";
import type { TeachingAssistComponentType } from "../constants/component-types";
import type { TeachingCommand } from "./teaching-command";
import type { TeachingComponent } from "./teaching-component";

export interface InlineAnnotationRenderProps {
  readonly text: string;
  readonly position: Point2D;
  readonly targetElementId?: string;
  readonly temporary: boolean;
  readonly dismissible: boolean;
  readonly arrow: boolean;
}

export interface FocusHighlightRenderProps {
  readonly targetElementId: string;
  readonly highlightStyle: "outline" | "fill" | "pulse";
  readonly pulse: boolean;
  readonly duration?: number;
  readonly overlayMode: "overlay" | "inline";
}

export interface AiHintBubbleRenderProps {
  readonly content: string;
  readonly position: Point2D;
  readonly targetElementId?: string;
  readonly tone: "neutral" | "encouraging" | "probing";
  readonly dismissible: boolean;
  readonly timeout?: number;
}

export interface StepRecord {
  readonly id: string;
  readonly content: string;
  readonly status?: "pending" | "current" | "completed";
}

export interface StepsPanelRenderProps {
  readonly steps: StepRecord[];
  readonly showNumbers: boolean;
  readonly collapsible: boolean;
  readonly highlightCurrentStep: boolean;
  readonly allowReplay: boolean;
}

export interface KnowledgeCardRenderProps {
  readonly title: string;
  readonly content: string;
  readonly summary?: string;
  readonly bullets?: readonly string[];
  readonly pitfalls?: readonly string[];
  readonly answerTemplate?: string;
  readonly scenarios?: readonly string[];
  readonly type: "definition" | "theorem" | "formula" | "note";
  readonly severity: "low" | "medium" | "high";
  readonly example?: string;
  readonly showIcon: boolean;
}

export interface InlineAnnotationComponent
  extends TeachingComponent<InlineAnnotationRenderProps> {
  readonly type: typeof TEACHING_ASSIST_COMPONENT_TYPES.inlineAnnotation;
}

export interface FocusHighlightComponent extends TeachingComponent<FocusHighlightRenderProps> {
  readonly type: typeof TEACHING_ASSIST_COMPONENT_TYPES.focusHighlight;
}

export interface AiHintBubbleComponent extends TeachingComponent<AiHintBubbleRenderProps> {
  readonly type: typeof TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble;
}

export interface StepsPanelComponent extends TeachingComponent<StepsPanelRenderProps> {
  readonly type: typeof TEACHING_ASSIST_COMPONENT_TYPES.stepsPanel;
}

export interface KnowledgeCardComponent extends TeachingComponent<KnowledgeCardRenderProps> {
  readonly type: typeof TEACHING_ASSIST_COMPONENT_TYPES.knowledgeCard;
}

export type TeachingAssistCommand<TParams = Record<string, unknown>> =
  TeachingCommand<TParams> & {
    readonly componentType: TeachingAssistComponentType;
    readonly type: TeachingAssistCommandType;
  };

export const TEACHING_ASSIST_COMMAND_MAP = {
  addAnnotation: TEACHING_ASSIST_COMMAND_TYPES.addAnnotation,
  moveAnnotation: TEACHING_ASSIST_COMMAND_TYPES.moveAnnotation,
  updateAnnotationText: TEACHING_ASSIST_COMMAND_TYPES.updateAnnotationText,
  removeAnnotation: TEACHING_ASSIST_COMMAND_TYPES.removeAnnotation,
  highlightElement: TEACHING_ASSIST_COMMAND_TYPES.highlightElement,
  traceElement: TEACHING_ASSIST_COMMAND_TYPES.traceElement,
  flashElement: TEACHING_ASSIST_COMMAND_TYPES.flashElement,
  clearHighlight: TEACHING_ASSIST_COMMAND_TYPES.clearHighlight,
  showHintBubble: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble,
  updateHintBubble: TEACHING_ASSIST_COMMAND_TYPES.updateHintBubble,
  dismissHintBubble: TEACHING_ASSIST_COMMAND_TYPES.dismissHintBubble,
  appendStep: TEACHING_ASSIST_COMMAND_TYPES.appendStep,
  highlightStep: TEACHING_ASSIST_COMMAND_TYPES.highlightStep,
  collapseStep: TEACHING_ASSIST_COMMAND_TYPES.collapseStep,
  replaySteps: TEACHING_ASSIST_COMMAND_TYPES.replaySteps,
  clearSteps: TEACHING_ASSIST_COMMAND_TYPES.clearSteps,
  showCard: TEACHING_ASSIST_COMMAND_TYPES.showCard,
  showKnowledgeCard: TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard,
  updateCard: TEACHING_ASSIST_COMMAND_TYPES.updateCard,
  dismissCard: TEACHING_ASSIST_COMMAND_TYPES.dismissCard,
  pinCard: TEACHING_ASSIST_COMMAND_TYPES.pinCard,
  compareViews: TEACHING_ASSIST_COMMAND_TYPES.compareViews,
  focusOnElement: TEACHING_ASSIST_COMMAND_TYPES.focusOnElement,
} as const;
