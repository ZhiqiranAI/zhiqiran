import type { TeachingAssistCommand } from "@zhiqiran/protocol";
import type { AnnotationStyle, CanvasAnnotation, Point2D } from "@zhiqiran/shared-types";

export type AnnotationAuthorType = "student" | "teacher" | "ai";
export type AnnotationKind = "label" | "bubble" | "circle" | "arrow";
export type AnnotationViewerRole = AnnotationAuthorType | "observer";

export interface AnnotationRecord {
  readonly annotationId: string;
  readonly authorType: AnnotationAuthorType;
  readonly targetComponentId: string;
  readonly targetElementId?: string;
  readonly text: string;
  readonly kind: AnnotationKind;
  readonly position?: Point2D;
  readonly from?: Point2D;
  readonly to?: Point2D;
  readonly center?: Point2D;
  readonly radius?: number;
  readonly radiusUnit?: "math" | "screen";
  readonly style?: AnnotationStyle;
  readonly temporary?: boolean;
  readonly expiresAt?: string;
  readonly threadId?: string;
  readonly arrow?: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly metadata?: Record<string, unknown>;
}

export interface AnnotationFilter {
  readonly targetComponentId?: string;
  readonly targetElementId?: string;
  readonly authorTypes?: readonly AnnotationAuthorType[];
  readonly includeTemporary?: boolean;
  readonly includeExpired?: boolean;
}

export interface AnnotationPermissionPolicy {
  readonly visibleAuthorTypesByViewer?: Partial<
    Record<AnnotationViewerRole, readonly AnnotationAuthorType[]>
  >;
}

export interface AnnotationProjectionOptions {
  readonly viewerRole?: AnnotationViewerRole;
  readonly allowAiAnnotations?: boolean;
  readonly allowTeacherAnnotations?: boolean;
  readonly includeTemporary?: boolean;
  readonly now?: string;
  readonly collisionAvoidance?: boolean;
  readonly resolveAnchor?: (annotation: AnnotationRecord) => Point2D | undefined;
}

export interface AnnotationEngineState {
  readonly annotations: readonly AnnotationRecord[];
  readonly lastPrunedAt?: string;
}

export interface AnnotationCommandResult {
  readonly applied: boolean;
  readonly state: AnnotationEngineState;
  readonly annotationId?: string;
}

export interface AnnotationEngineOptions {
  readonly initialAnnotations?: readonly AnnotationRecord[];
  readonly permissionPolicy?: AnnotationPermissionPolicy;
  readonly now?: () => string;
}

export interface AnnotationEngine {
  getState(): AnnotationEngineState;
  get(annotationId: string): AnnotationRecord | null;
  list(filter?: AnnotationFilter): readonly AnnotationRecord[];
  listVisible(options?: AnnotationProjectionOptions): readonly AnnotationRecord[];
  upsert(annotation: Omit<AnnotationRecord, "createdAt" | "updatedAt">): AnnotationRecord;
  update(
    annotationId: string,
    patch: Partial<Omit<AnnotationRecord, "annotationId" | "createdAt" | "updatedAt">>,
  ): AnnotationRecord | null;
  remove(annotationId: string): boolean;
  clearTemporary(): number;
  pruneExpired(now?: string): number;
  projectToCanvasAnnotations(options?: AnnotationProjectionOptions): readonly CanvasAnnotation[];
  applyCommand(
    command: TeachingAssistCommand,
    options?: Omit<AnnotationProjectionOptions, "allowAiAnnotations" | "allowTeacherAnnotations"> & {
      readonly authorType?: AnnotationAuthorType;
    },
  ): AnnotationCommandResult;
}
