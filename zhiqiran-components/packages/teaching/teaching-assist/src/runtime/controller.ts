import {
  createAnnotationEngine,
  type AnnotationEngine,
  type AnnotationRecord,
} from "@zhiqiran/annotation-engine";
import {
  TEACHING_ASSIST_COMMAND_TYPES,
  type TeachingAssistCommand,
} from "@zhiqiran/protocol";

import type {
  AiHintBubbleProps,
  FocusHighlightProps,
  InlineAnnotationProps,
  KnowledgeCardProps,
  StepsPanelProps,
  TeachingAssistController,
  TeachingAssistSurfaceState,
  TeachingStepRecord,
} from "../types/public-types";

export interface CreateTeachingAssistControllerOptions {
  readonly annotationEngine?: AnnotationEngine;
}

function createDefaultStepsPanel(): StepsPanelProps {
  return {
    title: "steps_panel",
    steps: [],
    showNumbers: true,
    collapsible: true,
    highlightCurrentStep: true,
    allowReplay: true,
    collapsed: false,
  };
}

function deriveInlineAnnotations(records: readonly AnnotationRecord[]): readonly InlineAnnotationProps[] {
  return records
    .filter((record) => record.kind === "label")
    .map((record) => ({
      title: "inline_annotation",
      text: record.text,
      position: record.position ?? { x: 0, y: 0 },
      targetElementId: record.targetElementId,
      temporary: record.temporary ?? false,
      dismissible: true,
      arrow: record.arrow ?? false,
      authorType: record.authorType,
    }));
}

function deriveFocusHighlight(records: readonly AnnotationRecord[]): FocusHighlightProps | null {
  const current = [...records].reverse().find((record) => record.kind === "circle");
  if (!current) {
    return null;
  }

  return {
    title: "focus_highlight",
    targetElementId: current.targetElementId ?? current.annotationId,
    highlightStyle:
      (current.metadata?.highlightStyle as FocusHighlightProps["highlightStyle"] | undefined) ??
      "outline",
    pulse: (current.metadata?.pulse as boolean | undefined) ?? true,
    duration: current.metadata?.duration as number | undefined,
    overlayMode: "overlay",
    text: current.text,
  };
}

function deriveHintBubble(records: readonly AnnotationRecord[]): AiHintBubbleProps | null {
  const current = [...records].reverse().find((record) => record.kind === "bubble");
  if (!current || !current.position) {
    return null;
  }

  return {
    title: "ai_hint_bubble",
    content: current.text,
    position: current.position,
    targetElementId: current.targetElementId,
    tone: (current.metadata?.tone as AiHintBubbleProps["tone"] | undefined) ?? "neutral",
    dismissible: (current.metadata?.dismissible as boolean | undefined) ?? true,
    timeout: current.metadata?.timeout as number | undefined,
  };
}

function cloneSteps(steps: readonly TeachingStepRecord[]): TeachingStepRecord[] {
  return steps.map((step) => ({ ...step }));
}

export function createTeachingAssistController(
  options: CreateTeachingAssistControllerOptions = {},
): TeachingAssistController {
  const annotationEngine = options.annotationEngine ?? createAnnotationEngine();
  let stepsPanel = createDefaultStepsPanel();
  let knowledgeCard: KnowledgeCardProps | null = null;

  function deriveState(): TeachingAssistSurfaceState {
    const records = annotationEngine.listVisible({
      viewerRole: "teacher",
      includeTemporary: true,
    });

    return {
      inlineAnnotations: deriveInlineAnnotations(records),
      focusHighlight: deriveFocusHighlight(records),
      aiHintBubble: deriveHintBubble(records),
      stepsPanel: {
        ...stepsPanel,
        steps: cloneSteps(stepsPanel.steps),
      },
      knowledgeCard: knowledgeCard ? { ...knowledgeCard } : null,
    };
  }

  return {
    getState() {
      return deriveState();
    },
    applyCommand(command: TeachingAssistCommand) {
      switch (command.type) {
        case TEACHING_ASSIST_COMMAND_TYPES.addAnnotation:
        case TEACHING_ASSIST_COMMAND_TYPES.moveAnnotation:
        case TEACHING_ASSIST_COMMAND_TYPES.updateAnnotationText:
        case TEACHING_ASSIST_COMMAND_TYPES.removeAnnotation:
        case TEACHING_ASSIST_COMMAND_TYPES.highlightElement:
        case TEACHING_ASSIST_COMMAND_TYPES.traceElement:
        case TEACHING_ASSIST_COMMAND_TYPES.flashElement:
        case TEACHING_ASSIST_COMMAND_TYPES.clearHighlight:
        case TEACHING_ASSIST_COMMAND_TYPES.showHintBubble:
        case TEACHING_ASSIST_COMMAND_TYPES.updateHintBubble:
        case TEACHING_ASSIST_COMMAND_TYPES.dismissHintBubble:
        case TEACHING_ASSIST_COMMAND_TYPES.focusOnElement:
          annotationEngine.applyCommand(command, {
            viewerRole: "teacher",
            includeTemporary: true,
          });
          break;
        case TEACHING_ASSIST_COMMAND_TYPES.appendStep: {
          const params = command.params as {
            stepId?: string;
            content: string;
            reason?: string;
          };
          stepsPanel = {
            ...stepsPanel,
            steps: [
              ...stepsPanel.steps,
              {
                id: params.stepId ?? `${command.commandId}-step`,
                content: params.content,
                reason: params.reason,
                status: "pending",
              },
            ],
          };
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.highlightStep: {
          const params = command.params as { stepId?: string };
          stepsPanel = {
            ...stepsPanel,
            steps: stepsPanel.steps.map((step) => ({
              ...step,
              status:
                step.id === params.stepId
                  ? "current"
                  : step.status === "current"
                    ? "completed"
                    : step.status,
            })),
          };
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.collapseStep: {
          stepsPanel = {
            ...stepsPanel,
            collapsed: !stepsPanel.collapsed,
          };
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.replaySteps: {
          stepsPanel = {
            ...stepsPanel,
            steps: stepsPanel.steps.map((step, index) => ({
              ...step,
              status: index === 0 ? "current" : "pending",
            })),
          };
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.clearSteps: {
          stepsPanel = {
            ...stepsPanel,
            steps: [],
            collapsed: false,
          };
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.showCard:
        case TEACHING_ASSIST_COMMAND_TYPES.showKnowledgeCard:
        case TEACHING_ASSIST_COMMAND_TYPES.updateCard: {
          const params = command.params as {
            title: string;
            content: string;
            summary?: string;
            bullets?: string[];
            pitfalls?: string[];
            answerTemplate?: string;
            scenarios?: string[];
            type?: KnowledgeCardProps["type"];
            severity?: KnowledgeCardProps["severity"];
            example?: string;
            showIcon?: boolean;
          };
          knowledgeCard = {
            titleLabel: "knowledge_card",
            title: params.title,
            content: params.content,
            summary: params.summary,
            bullets: params.bullets,
            pitfalls: params.pitfalls,
            answerTemplate: params.answerTemplate,
            scenarios: params.scenarios,
            type: params.type ?? "note",
            severity: params.severity ?? "medium",
            example: params.example,
            showIcon: params.showIcon ?? true,
            pinned: knowledgeCard?.pinned ?? false,
          };
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.dismissCard: {
          knowledgeCard = null;
          break;
        }
        case TEACHING_ASSIST_COMMAND_TYPES.pinCard: {
          if (knowledgeCard) {
            knowledgeCard = {
              ...knowledgeCard,
              pinned: true,
            };
          }
          break;
        }
        default:
          break;
      }

      return deriveState();
    },
    reset() {
      annotationEngine.clearTemporary();
      for (const record of annotationEngine.getState().annotations) {
        annotationEngine.remove(record.annotationId);
      }
      stepsPanel = createDefaultStepsPanel();
      knowledgeCard = null;
      return deriveState();
    },
  };
}
