import type { TeachingActor, TeachingComponentType, TeachingEvent } from "@zhiqiran/protocol";
import type { ServerRuntime, TeachingSession } from "@zhiqiran/server-core";

export interface LessonSceneComponentConfig {
  readonly componentId: string;
  readonly componentType: TeachingComponentType;
  readonly title?: string;
  readonly props?: Record<string, unknown>;
}

export interface LessonSceneConfig {
  readonly sceneId: string;
  readonly sceneType?: string;
  readonly title?: string;
  readonly componentOrder: readonly string[];
  readonly nextSceneId?: string;
  readonly components?: readonly LessonSceneComponentConfig[];
  readonly metadata?: Record<string, unknown>;
}

export interface CourseTemplate {
  readonly templateId: string;
  readonly title: string;
  readonly description?: string;
  readonly version?: string;
  readonly componentIds: readonly string[];
  readonly entrySceneId?: string;
  readonly scenes?: readonly LessonSceneConfig[];
  readonly metadata?: Record<string, unknown>;
}

export interface CourseTemplateRepository {
  list(): readonly CourseTemplate[];
  get(templateId: string): CourseTemplate | null;
}

export interface CourseTemplateValidationIssue {
  readonly path: string;
  readonly message: string;
}

export interface CourseTemplateValidationResult {
  readonly valid: boolean;
  readonly issues: readonly CourseTemplateValidationIssue[];
}

export interface AssembledLessonScene {
  readonly sceneId: string;
  readonly sceneType: string;
  readonly title?: string;
  readonly componentSequence: readonly LessonSceneComponentConfig[];
  readonly nextSceneId?: string;
  readonly metadata?: Record<string, unknown>;
}

export interface AssembledLessonPlan {
  readonly templateId: string;
  readonly title: string;
  readonly version: string;
  readonly scenes: readonly AssembledLessonScene[];
  readonly sceneSequence: readonly string[];
  readonly componentSequence: readonly LessonSceneComponentConfig[];
  readonly entrySceneId: string;
}

export interface AssembleLessonOptions {
  readonly preferDeclaredSceneOrder?: boolean;
}

export type TeachingFlowStatus = "idle" | "running" | "completed";

export interface TeachingStateMachineSnapshot {
  readonly templateId: string;
  readonly sessionId: string;
  readonly lessonId: string;
  readonly userId: string;
  readonly status: TeachingFlowStatus;
  readonly currentSceneId: string | null;
  readonly completedSceneIds: readonly string[];
  readonly pendingSceneIds: readonly string[];
  readonly componentSequence: readonly LessonSceneComponentConfig[];
  readonly startedAt?: string;
  readonly completedAt?: string;
}

export interface TeachingStateMachineStartOptions {
  readonly actor?: TeachingActor;
}

export interface TeachingStateMachineAdvanceOptions {
  readonly actor?: TeachingActor;
  readonly reason?: string;
}

export interface TeachingStateMachineCompleteOptions {
  readonly actor?: TeachingActor;
  readonly reason?: string;
}

export interface TeachingStateMachine {
  getSnapshot(): TeachingStateMachineSnapshot;
  getCurrentScene(): AssembledLessonScene | null;
  start(options?: TeachingStateMachineStartOptions): TeachingStateMachineSnapshot;
  advance(options?: TeachingStateMachineAdvanceOptions): TeachingStateMachineSnapshot;
  goToScene(sceneId: string, options?: TeachingStateMachineAdvanceOptions): TeachingStateMachineSnapshot;
  complete(options?: TeachingStateMachineCompleteOptions): TeachingStateMachineSnapshot;
  getSession(): TeachingSession | null;
  getHistory(): readonly TeachingEvent[];
}

export interface TeachingStateMachineOptions {
  readonly lessonPlan: AssembledLessonPlan;
  readonly serverRuntime: ServerRuntime;
  readonly sessionId: string;
  readonly lessonId: string;
  readonly userId: string;
  readonly now?: () => string;
}

export interface CourseConfigDescriptor {
  readonly templateCount: number;
  readonly sceneCount: number;
  readonly componentCount: number;
}
