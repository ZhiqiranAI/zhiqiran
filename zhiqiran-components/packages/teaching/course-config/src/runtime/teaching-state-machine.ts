import type { TeachingActor, TeachingEvent } from "@zhiqiran/protocol";

import type {
  AssembledLessonPlan,
  AssembledLessonScene,
  TeachingFlowStatus,
  TeachingStateMachine,
  TeachingStateMachineCompleteOptions,
  TeachingStateMachineOptions,
  TeachingStateMachineSnapshot,
} from "../types/public-types";

const DEFAULT_ACTOR: TeachingActor = {
  actorId: "teaching-state-machine",
  actorType: "system",
};

function clonePlan(plan: AssembledLessonPlan): AssembledLessonPlan {
  return JSON.parse(JSON.stringify(plan)) as AssembledLessonPlan;
}

function createSnapshot(
  plan: AssembledLessonPlan,
  state: {
    readonly sessionId: string;
    readonly lessonId: string;
    readonly userId: string;
    readonly status: TeachingFlowStatus;
    readonly currentSceneId: string | null;
    readonly completedSceneIds: readonly string[];
    readonly startedAt?: string;
    readonly completedAt?: string;
  },
): TeachingStateMachineSnapshot {
  const remainingScenes = plan.sceneSequence.filter((sceneId) => !state.completedSceneIds.includes(sceneId));
  return {
    templateId: plan.templateId,
    sessionId: state.sessionId,
    lessonId: state.lessonId,
    userId: state.userId,
    status: state.status,
    currentSceneId: state.currentSceneId,
    completedSceneIds: [...state.completedSceneIds],
    pendingSceneIds: remainingScenes.filter((sceneId) => sceneId !== state.currentSceneId),
    componentSequence: [...plan.componentSequence],
    startedAt: state.startedAt,
    completedAt: state.completedAt,
  };
}

function createEvent(
  eventType: string,
  scene: AssembledLessonScene | null,
  snapshot: TeachingStateMachineSnapshot,
  occurredAt: string,
  actor: TeachingActor,
  reason?: string,
): TeachingEvent {
  return {
    eventId: `${eventType}:${scene?.sceneId ?? snapshot.templateId}:${occurredAt}`,
    sessionId: snapshot.sessionId,
    componentId: scene?.componentSequence[0]?.componentId ?? snapshot.templateId,
    eventType,
    payload: {
      templateId: snapshot.templateId,
      lessonId: snapshot.lessonId,
      sceneId: scene?.sceneId ?? null,
      reason,
      status: snapshot.status,
      componentIds: scene?.componentSequence.map((component) => component.componentId) ?? [],
    },
    occurredAt,
    actor,
  };
}

export function createTeachingStateMachine(
  options: TeachingStateMachineOptions,
): TeachingStateMachine {
  const plan = clonePlan(options.lessonPlan);
  const sceneMap = new Map(plan.scenes.map((scene) => [scene.sceneId, scene]));
  const now = options.now ?? (() => new Date().toISOString());
  const internal = {
    sessionId: options.sessionId,
    lessonId: options.lessonId,
    userId: options.userId,
    status: "idle" as TeachingFlowStatus,
    currentSceneId: null as string | null,
    completedSceneIds: [] as string[],
    startedAt: undefined as string | undefined,
    completedAt: undefined as string | undefined,
  };

  function saveSession(snapshot: TeachingStateMachineSnapshot): void {
    const currentTime = now();
    options.serverRuntime.sessionStore.save({
      sessionId: snapshot.sessionId,
      lessonId: snapshot.lessonId,
      userId: snapshot.userId,
      status: snapshot.status === "completed" ? "completed" : "active",
      createdAt: snapshot.startedAt ?? currentTime,
      updatedAt: snapshot.completedAt ?? currentTime,
      metadata: {
        templateId: snapshot.templateId,
        currentSceneId: snapshot.currentSceneId,
        completedSceneIds: snapshot.completedSceneIds,
        pendingSceneIds: snapshot.pendingSceneIds,
      },
    });
  }

  function record(eventType: string, actor: TeachingActor, reason?: string): void {
    const snapshot = createSnapshot(plan, internal);
    const scene = internal.currentSceneId ? sceneMap.get(internal.currentSceneId) ?? null : null;
    const occurredAt = now();
    options.serverRuntime.eventBus.publish(createEvent(eventType, scene, snapshot, occurredAt, actor, reason));
    options.serverRuntime.auditLogger.info(eventType, {
      sessionId: snapshot.sessionId,
      userId: snapshot.userId,
      bizModule: "course-config",
      action: eventType,
      actor,
      context: {
        templateId: snapshot.templateId,
        sceneId: snapshot.currentSceneId,
        reason,
      },
    });
    saveSession(snapshot);
  }

  function getSnapshot(): TeachingStateMachineSnapshot {
    return createSnapshot(plan, internal);
  }

  function resolveScene(sceneId: string): AssembledLessonScene {
    const scene = sceneMap.get(sceneId);
    if (!scene) {
      throw new Error(`未找到场景 ${sceneId}`);
    }
    return scene;
  }

  function enterScene(sceneId: string, actor: TeachingActor, reason?: string): void {
    internal.currentSceneId = sceneId;
    internal.status = "running";
    record("teaching.scene.entered", actor, reason);
  }

  return {
    getSnapshot,
    getCurrentScene() {
      return internal.currentSceneId ? resolveScene(internal.currentSceneId) : null;
    },
    start({ actor = DEFAULT_ACTOR } = {}) {
      if (internal.status !== "idle") {
        return getSnapshot();
      }
      internal.startedAt = now();
      record("teaching.session.started", actor);
      enterScene(plan.entrySceneId, actor, "start");
      return getSnapshot();
    },
    advance({ actor = DEFAULT_ACTOR, reason }: { actor?: TeachingActor; reason?: string } = {}) {
      const currentScene = internal.currentSceneId ? resolveScene(internal.currentSceneId) : resolveScene(plan.entrySceneId);
      if (!internal.completedSceneIds.includes(currentScene.sceneId)) {
        internal.completedSceneIds = [...internal.completedSceneIds, currentScene.sceneId];
        record("teaching.scene.completed", actor, reason);
      }

      const nextSceneId =
        currentScene.nextSceneId ??
        plan.sceneSequence.find((sceneId) => !internal.completedSceneIds.includes(sceneId));
      if (!nextSceneId) {
        return this.complete({ actor, reason });
      }

      enterScene(nextSceneId, actor, reason ?? "advance");
      return getSnapshot();
    },
    goToScene(sceneId, { actor = DEFAULT_ACTOR, reason }: { actor?: TeachingActor; reason?: string } = {}) {
      resolveScene(sceneId);
      enterScene(sceneId, actor, reason ?? "jump");
      return getSnapshot();
    },
    complete({ actor = DEFAULT_ACTOR, reason }: TeachingStateMachineCompleteOptions = {}) {
      if (internal.currentSceneId && !internal.completedSceneIds.includes(internal.currentSceneId)) {
        internal.completedSceneIds = [...internal.completedSceneIds, internal.currentSceneId];
      }
      internal.status = "completed";
      internal.completedAt = now();
      record("teaching.session.completed", actor, reason);
      return getSnapshot();
    },
    getSession() {
      return options.serverRuntime.sessionStore.get(internal.sessionId);
    },
    getHistory() {
      return options.serverRuntime.eventBus.getHistory({ sessionId: internal.sessionId });
    },
  };
}
