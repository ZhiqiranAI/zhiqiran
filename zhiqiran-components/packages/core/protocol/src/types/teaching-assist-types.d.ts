import type { Point2D } from "@zhiqiran/shared-types";
import type { TeachingAssistCommandType } from "../constants/command-types";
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
    readonly type: "definition" | "theorem" | "formula" | "note";
    readonly severity: "low" | "medium" | "high";
    readonly example?: string;
    readonly showIcon: boolean;
}
export interface InlineAnnotationComponent extends TeachingComponent<InlineAnnotationRenderProps> {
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
export type TeachingAssistCommand<TParams = Record<string, unknown>> = TeachingCommand<TParams> & {
    readonly componentType: TeachingAssistComponentType;
    readonly type: TeachingAssistCommandType;
};
export declare const TEACHING_ASSIST_COMMAND_MAP: {
    readonly addAnnotation: "add_annotation";
    readonly moveAnnotation: "move_annotation";
    readonly updateAnnotationText: "update_annotation_text";
    readonly removeAnnotation: "remove_annotation";
    readonly highlightElement: "highlight_element";
    readonly traceElement: "trace_element";
    readonly flashElement: "flash_element";
    readonly clearHighlight: "clear_highlight";
    readonly showHintBubble: "show_hint_bubble";
    readonly updateHintBubble: "update_hint_bubble";
    readonly dismissHintBubble: "dismiss_hint_bubble";
    readonly appendStep: "append_step";
    readonly highlightStep: "highlight_step";
    readonly collapseStep: "collapse_step";
    readonly replaySteps: "replay_steps";
    readonly clearSteps: "clear_steps";
    readonly showCard: "show_card";
    readonly showKnowledgeCard: "show_knowledge_card";
    readonly updateCard: "update_card";
    readonly dismissCard: "dismiss_card";
    readonly pinCard: "pin_card";
    readonly compareViews: "compare_views";
    readonly focusOnElement: "focus_on_element";
};
//# sourceMappingURL=teaching-assist-types.d.ts.map