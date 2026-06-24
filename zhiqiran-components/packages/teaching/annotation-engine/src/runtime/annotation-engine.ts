import {
  TEACHING_ASSIST_COMMAND_TYPES,
  type TeachingAssistCommand,
} from "@zhiqiran/protocol";
import type { CanvasAnnotation, Point2D } from "@zhiqiran/shared-types";

import type {
  AnnotationAuthorType,
  AnnotationEngine,
  AnnotationEngineOptions,
  AnnotationEngineState,
  AnnotationKind,
  AnnotationProjectionOptions,
  AnnotationRecord,
  AnnotationViewerRole,
} from "../types/public-types";

const DEFAULT_VISIBLE_AUTHOR_TYPES: Record<AnnotationViewerRole, readonly AnnotationAuthorType[]> = {
  student: ["student", "teacher", "ai"],
  teacher: ["student", "teacher", "ai"],
  ai: ["teacher", "ai"],
  observer: ["teacher", "ai"],
};

function parseTime(value?: string): number | null {
  if (!value) {
    return null;
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function isExpired(annotation: AnnotationRecord, now: string): boolean {
  const expiresAt = parseTime(annotation.expiresAt);
  if (expiresAt === null) {
    return false;
  }

  return expiresAt <= Date.parse(now);
}

function cloneState<TValue>(value: TValue): TValue {
  return JSON.parse(JSON.stringify(value)) as TValue;
}

function groupKey(annotation: AnnotationRecord): string {
  return `${annotation.targetComponentId}:${annotation.targetElementId ?? annotation.annotationId}`;
}

function deriveAuthorType(
  command: TeachingAssistCommand,
  fallback?: AnnotationAuthorType,
): AnnotationAuthorType {
  const commandAuthorType = (command.params as { authorType?: AnnotationAuthorType }).authorType;
  if (commandAuthorType) {
    return commandAuthorType;
  }

  if (fallback) {
    return fallback;
  }

  return command.componentType === "ai_hint_bubble" ? "ai" : "teacher";
}

function deriveKind(command: TeachingAssistCommand): AnnotationKind {
  if (command.componentType === "ai_hint_bubble") {
    return "bubble";
  }

  if (command.componentType === "focus_highlight") {
    return "circle";
  }

  return "label";
}

function deriveTimestamp(optionsNow: (() => string) | undefined): string {
  return optionsNow?.() ?? new Date().toISOString();
}

function addDuration(base: string, durationMs?: number): string | undefined {
  if (!durationMs || durationMs <= 0) {
    return undefined;
  }

  return new Date(Date.parse(base) + durationMs).toISOString();
}

function deriveVisibleAuthorTypes(
  viewerRole: AnnotationViewerRole,
  policy: AnnotationEngineOptions["permissionPolicy"],
): readonly AnnotationAuthorType[] {
  return (
    policy?.visibleAuthorTypesByViewer?.[viewerRole] ?? DEFAULT_VISIBLE_AUTHOR_TYPES[viewerRole]
  );
}

function deriveAnchor(
  annotation: AnnotationRecord,
  options: AnnotationProjectionOptions,
): Point2D | undefined {
  return annotation.position ?? annotation.center ?? options.resolveAnchor?.(annotation);
}

function projectAnnotation(
  annotation: AnnotationRecord,
  indexInGroup: number,
  options: AnnotationProjectionOptions,
): readonly CanvasAnnotation[] {
  const anchor = deriveAnchor(annotation, options);
  const offsetY = options.collisionAvoidance === false ? 0 : indexInGroup * 0.6;

  switch (annotation.kind) {
    case "bubble": {
      if (!anchor) {
        return [];
      }

      return [
        {
          id: annotation.annotationId,
          type: "bubble",
          position: { x: anchor.x, y: anchor.y + offsetY },
          text: annotation.text,
          style: annotation.style,
          temporary: annotation.temporary,
        },
      ];
    }
    case "circle": {
      const center = annotation.center ?? anchor;
      if (!center) {
        return [];
      }

      return [
        {
          id: annotation.annotationId,
          type: "circle",
          center,
          radius: annotation.radius ?? 0.9 + indexInGroup * 0.18,
          radiusUnit: annotation.radiusUnit ?? "math",
          style: annotation.style,
          temporary: annotation.temporary,
        },
      ];
    }
    case "arrow": {
      if (!annotation.from || !annotation.to) {
        return [];
      }

      return [
        {
          id: annotation.annotationId,
          type: "arrow",
          from: annotation.from,
          to: annotation.to,
          text: annotation.text,
          style: annotation.style,
          temporary: annotation.temporary,
        },
      ];
    }
    case "label":
    default: {
      if (!anchor) {
        return [];
      }

      const items: CanvasAnnotation[] = [
        {
          id: annotation.annotationId,
          type: "label",
          position: { x: anchor.x, y: anchor.y + offsetY },
          text: annotation.text,
          style: annotation.style,
          temporary: annotation.temporary,
        },
      ];

      if (annotation.arrow && options.resolveAnchor) {
        const target = options.resolveAnchor(annotation);
        if (target) {
          items.push({
            id: `${annotation.annotationId}__arrow`,
            type: "arrow",
            from: { x: anchor.x, y: anchor.y + offsetY - 0.2 },
            to: target,
            style: annotation.style,
            temporary: annotation.temporary,
          });
        }
      }

      return items;
    }
  }
}

export function createAnnotationEngine(options: AnnotationEngineOptions = {}): AnnotationEngine {
  let state: AnnotationEngineState = {
    annotations: cloneState(options.initialAnnotations ?? []),
  };

  function now(): string {
    return deriveTimestamp(options.now);
  }

  function replaceAnnotation(nextAnnotation: AnnotationRecord): void {
    const currentIndex = state.annotations.findIndex(
      (annotation) => annotation.annotationId === nextAnnotation.annotationId,
    );
    if (currentIndex < 0) {
      state = {
        ...state,
        annotations: [...state.annotations, nextAnnotation],
      };
      return;
    }

    state = {
      ...state,
      annotations: state.annotations.map((annotation) =>
        annotation.annotationId === nextAnnotation.annotationId ? nextAnnotation : annotation,
      ),
    };
  }

  return {
    getState() {
      return state;
    },
    get(annotationId) {
      return (
        state.annotations.find((annotation) => annotation.annotationId === annotationId) ?? null
      );
    },
    list(filter) {
      const currentNow = now();
      return state.annotations.filter((annotation) => {
        if (filter?.targetComponentId && annotation.targetComponentId !== filter.targetComponentId) {
          return false;
        }
        if (filter?.targetElementId && annotation.targetElementId !== filter.targetElementId) {
          return false;
        }
        if (filter?.authorTypes && !filter.authorTypes.includes(annotation.authorType)) {
          return false;
        }
        if (!filter?.includeTemporary && annotation.temporary) {
          return false;
        }
        if (!filter?.includeExpired && isExpired(annotation, currentNow)) {
          return false;
        }
        return true;
      });
    },
    listVisible(projectionOptions = {}) {
      const currentNow = projectionOptions.now ?? now();
      const viewerRole = projectionOptions.viewerRole ?? "teacher";
      const allowedAuthorTypes = new Set(
        deriveVisibleAuthorTypes(viewerRole, options.permissionPolicy),
      );

      return state.annotations.filter((annotation) => {
        if (!projectionOptions.includeTemporary && annotation.temporary) {
          return false;
        }
        if (isExpired(annotation, currentNow)) {
          return false;
        }
        if (!allowedAuthorTypes.has(annotation.authorType)) {
          return false;
        }
        if (
          projectionOptions.allowAiAnnotations === false &&
          annotation.authorType === "ai"
        ) {
          return false;
        }
        if (
          projectionOptions.allowTeacherAnnotations === false &&
          annotation.authorType === "teacher"
        ) {
          return false;
        }
        return true;
      });
    },
    upsert(annotation) {
      const existing = this.get(annotation.annotationId);
      const timestamp = now();
      const nextAnnotation: AnnotationRecord = {
        ...annotation,
        createdAt: existing?.createdAt ?? timestamp,
        updatedAt: timestamp,
      };
      replaceAnnotation(nextAnnotation);
      return nextAnnotation;
    },
    update(annotationId, patch) {
      const existing = this.get(annotationId);
      if (!existing) {
        return null;
      }

      const nextAnnotation: AnnotationRecord = {
        ...existing,
        ...patch,
        annotationId,
        createdAt: existing.createdAt,
        updatedAt: now(),
      };
      replaceAnnotation(nextAnnotation);
      return nextAnnotation;
    },
    remove(annotationId) {
      const nextAnnotations = state.annotations.filter(
        (annotation) => annotation.annotationId !== annotationId,
      );
      if (nextAnnotations.length === state.annotations.length) {
        return false;
      }

      state = {
        ...state,
        annotations: nextAnnotations,
      };
      return true;
    },
    clearTemporary() {
      const removedCount = state.annotations.filter((annotation) => annotation.temporary).length;
      state = {
        ...state,
        annotations: state.annotations.filter((annotation) => !annotation.temporary),
      };
      return removedCount;
    },
    pruneExpired(nowValue) {
      const currentNow = nowValue ?? now();
      const removedCount = state.annotations.filter((annotation) =>
        isExpired(annotation, currentNow),
      ).length;
      state = {
        annotations: state.annotations.filter((annotation) => !isExpired(annotation, currentNow)),
        lastPrunedAt: currentNow,
      };
      return removedCount;
    },
    projectToCanvasAnnotations(projectionOptions = {}) {
      const buckets = new Map<string, AnnotationRecord[]>();
      for (const annotation of this.listVisible({
        ...projectionOptions,
        includeTemporary: projectionOptions.includeTemporary ?? true,
      })) {
        const key = groupKey(annotation);
        const items = buckets.get(key) ?? [];
        items.push(annotation);
        buckets.set(key, items);
      }

      const projected: CanvasAnnotation[] = [];
      for (const items of buckets.values()) {
        items.forEach((annotation, index) => {
          projected.push(...projectAnnotation(annotation, index, projectionOptions));
        });
      }

      return projected;
    },
    applyCommand(command, applyOptions = {}) {
      const params = command.params as Record<string, unknown>;
      const timestamp = applyOptions.now ?? now();
      const authorType = deriveAuthorType(command, applyOptions.authorType);
      const annotationId =
        (params.annotationId as string | undefined) ??
        (params.hintId as string | undefined) ??
        `${command.type}:${command.targetComponentId}:${command.targetElementId ?? "root"}`;

      switch (command.type) {
        case TEACHING_ASSIST_COMMAND_TYPES.addAnnotation: {
          this.upsert({
            annotationId,
            authorType,
            targetComponentId: command.targetComponentId,
            targetElementId:
              (params.targetElementId as string | undefined) ?? command.targetElementId,
            text: (params.text as string | undefined) ?? "",
            position: params.position as Point2D | undefined,
            style: params.style as AnnotationRecord["style"],
            temporary: (params.temporary as boolean | undefined) ?? false,
            expiresAt: params.expiresAt as string | undefined,
            threadId: params.threadId as string | undefined,
            arrow: (params.arrow as boolean | undefined) ?? false,
            kind: deriveKind(command),
            metadata: params,
          });
          return { applied: true, state, annotationId };
        }
        case TEACHING_ASSIST_COMMAND_TYPES.moveAnnotation: {
          const updated = this.update(annotationId, {
            position: params.position as Point2D | undefined,
          });
          return { applied: updated !== null, state, annotationId };
        }
        case TEACHING_ASSIST_COMMAND_TYPES.updateAnnotationText:
        case TEACHING_ASSIST_COMMAND_TYPES.updateHintBubble: {
          const updated = this.update(annotationId, {
            text: (params.text as string | undefined) ?? (params.content as string | undefined) ?? "",
            position: params.position as Point2D | undefined,
            style: params.style as AnnotationRecord["style"] | undefined,
            expiresAt: params.expiresAt as string | undefined,
            metadata: {
              ...(this.get(annotationId)?.metadata ?? {}),
              ...params,
            },
          });
          return { applied: updated !== null, state, annotationId };
        }
        case TEACHING_ASSIST_COMMAND_TYPES.removeAnnotation:
        case TEACHING_ASSIST_COMMAND_TYPES.dismissHintBubble: {
          const removed = this.remove(annotationId);
          return { applied: removed, state, annotationId };
        }
        case TEACHING_ASSIST_COMMAND_TYPES.highlightElement:
        case TEACHING_ASSIST_COMMAND_TYPES.traceElement:
        case TEACHING_ASSIST_COMMAND_TYPES.flashElement:
        case TEACHING_ASSIST_COMMAND_TYPES.focusOnElement: {
          const expiresAt =
            (params.expiresAt as string | undefined) ??
            addDuration(timestamp, params.duration as number | undefined);
          this.upsert({
            annotationId,
            authorType,
            targetComponentId: command.targetComponentId,
            targetElementId:
              (params.targetElementId as string | undefined) ?? command.targetElementId,
            text: (params.text as string | undefined) ?? `focus ${command.targetElementId ?? "element"}`,
            center: (params.position as Point2D | undefined) ?? applyOptions.resolveAnchor?.({
              annotationId,
              authorType,
              targetComponentId: command.targetComponentId,
              targetElementId: command.targetElementId,
              text: "",
              kind: "circle",
              createdAt: timestamp,
              updatedAt: timestamp,
            }),
            radius: (params.radius as number | undefined) ?? 0.9,
            radiusUnit: "math",
            temporary: true,
            expiresAt,
            kind: "circle",
            metadata: {
              highlightStyle: params.highlightStyle,
              pulse: params.pulse,
              duration: params.duration,
            },
          });
          return { applied: true, state, annotationId };
        }
        case TEACHING_ASSIST_COMMAND_TYPES.clearHighlight: {
          const nextAnnotations = state.annotations.filter(
            (annotation) => annotation.kind !== "circle",
          );
          const applied = nextAnnotations.length !== state.annotations.length;
          state = {
            ...state,
            annotations: nextAnnotations,
          };
          return { applied, state };
        }
        case TEACHING_ASSIST_COMMAND_TYPES.showHintBubble: {
          const expiresAt =
            (params.expiresAt as string | undefined) ??
            addDuration(timestamp, params.timeout as number | undefined);
          this.upsert({
            annotationId,
            authorType,
            targetComponentId: command.targetComponentId,
            targetElementId:
              (params.targetElementId as string | undefined) ?? command.targetElementId,
            text: (params.content as string | undefined) ?? "",
            position: params.position as Point2D | undefined,
            style: params.style as AnnotationRecord["style"],
            temporary: true,
            expiresAt,
            kind: "bubble",
            metadata: {
              tone: params.tone,
              dismissible: params.dismissible,
              timeout: params.timeout,
            },
          });
          return { applied: true, state, annotationId };
        }
        default:
          return { applied: false, state };
      }
    },
  };
}
