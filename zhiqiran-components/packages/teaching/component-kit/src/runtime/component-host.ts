import type {
  TeachingActor,
  TeachingComponentType,
} from "@zhiqiran/protocol";
import { createRuntimeEngine, type RuntimeCommandLike } from "@zhiqiran/runtime-core";

import type {
  TeachingComponentHostDependencies,
  TeachingComponentHost,
  TeachingComponentHostOptions,
  TeachingComponentHostSnapshot,
  TeachingComponentTemplate,
  TeachingComponentTemplateHostOptions,
  TeachingComponentTemplateOptions,
} from "../types/public-types";

const DEFAULT_ACTOR: TeachingActor = {
  actorId: "system-host",
  actorType: "system",
};

function resolveSessionId<TState, TCommand extends RuntimeCommandLike>(
  options: TeachingComponentHostOptions<TState, TCommand>,
): string {
  return options.sessionId ?? `${options.module.sceneType}-session`;
}

function resolveUserId<TState, TCommand extends RuntimeCommandLike>(
  options: TeachingComponentHostOptions<TState, TCommand>,
): string | undefined {
  return options.userId ?? options.actor?.actorId;
}

function resolveLessonId<TState, TCommand extends RuntimeCommandLike>(
  options: TeachingComponentHostOptions<TState, TCommand>,
): string {
  return options.lessonId ?? `${options.module.sceneType}-lesson`;
}

function buildSharedContext<TState, TCommand extends RuntimeCommandLike>(
  options: TeachingComponentHostOptions<TState, TCommand>,
  focusedElementId?: string,
) {
  return {
    sessionId: resolveSessionId(options),
    requestId: options.requestId,
    lessonId: resolveLessonId(options),
    userId: resolveUserId(options),
    actor: options.actor ?? DEFAULT_ACTOR,
    bizModule: "component-kit",
    context: {
      requestId: options.requestId,
      lessonId: resolveLessonId(options),
      userId: resolveUserId(options),
      sceneType: options.module.sceneType,
      focusedElementId,
    },
  };
}

function toSnapshot<TState, TCommand extends RuntimeCommandLike>(
  options: {
    readonly mounted: boolean;
    readonly interactive: boolean;
    readonly focusedElementId?: string;
  },
  host: {
    readonly engine: ReturnType<typeof createRuntimeEngine<TState, TCommand>>;
    readonly dependencies: TeachingComponentHostDependencies;
  },
): TeachingComponentHostSnapshot<TState> {
  return {
    mounted: options.mounted,
    interactive: options.interactive,
    focusedElementId: options.focusedElementId,
    state: host.engine.sceneStore.getState(),
    eventHistory: host.dependencies.eventBus.getHistory(),
    auditCount: host.dependencies.auditLogger.list().length,
  };
}

function assertMounted(mounted: boolean): void {
  if (!mounted) {
    throw new Error("组件宿主尚未挂载。");
  }
}

export function createTeachingComponentHost<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
>(
  options: TeachingComponentHostOptions<TState, TCommand>,
): TeachingComponentHost<TState, TCommand> {
  let mounted = false;
  let interactive = options.interactive ?? true;
  let focusedElementId: string | undefined;

  const {
    gateway,
    auditLogger,
    eventBus,
    sessionStore,
  } = options.dependencies;
  const now = options.now ?? (() => new Date().toISOString());
  const engine = createRuntimeEngine(options.module, {
    ...options,
    eventContext: {
      ...buildSharedContext(options),
      ...options.eventContext,
    },
    eventSink(event) {
      eventBus.publish(event);
      options.eventSink?.(event);
    },
  });

  function snapshot(): TeachingComponentHostSnapshot<TState> {
    return toSnapshot(
      {
        mounted,
        interactive,
        focusedElementId,
      },
      {
        engine,
        dependencies: options.dependencies,
      },
    );
  }

  function recordHostAudit(level: "info" | "warn" | "error", message: string): void {
    const context = {
      ...buildSharedContext(options, focusedElementId),
      action: "host",
    };

    auditLogger[level](message, context);
  }

  function saveSessionRecord(status: "active" | "completed"): void {
    const sessionId = resolveSessionId(options);
    const existing = sessionStore.get(sessionId);
    const timestamp = now();
    sessionStore.save({
      sessionId,
      lessonId: resolveLessonId(options),
      userId: resolveUserId(options) ?? "system-host",
      status,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      metadata: {
        ...(existing?.metadata ?? {}),
        requestId: options.requestId,
        lessonId: resolveLessonId(options),
        userId: resolveUserId(options),
        sceneType: options.module.sceneType,
      },
    });
  }

  return {
    mount() {
      mounted = true;
      saveSessionRecord("active");
      options.lifecycleHooks?.onMount?.(snapshot());
    },
    unmount() {
      mounted = false;
      focusedElementId = undefined;
      saveSessionRecord("completed");
      options.lifecycleHooks?.onUnmount?.(snapshot());
    },
    isMounted() {
      return mounted;
    },
    setInteractive(enabled) {
      interactive = enabled;
    },
    focus(elementId) {
      assertMounted(mounted);
      focusedElementId = elementId;
    },
    getFocusedElementId() {
      return focusedElementId;
    },
    getComponents() {
      return options.components;
    },
    getState() {
      return engine.sceneStore.getState();
    },
    getSnapshot() {
      return snapshot();
    },
    getRuntimeEngine() {
      return engine;
    },
    getDependencies() {
      return options.dependencies;
    },
    validate(commands) {
      return commands.map((command) => gateway.validate(command));
    },
    execute(commands) {
      assertMounted(mounted);
      saveSessionRecord("active");
      options.lifecycleHooks?.onBeforeExecute?.(commands, snapshot());

      try {
        let batchResult: ReturnType<typeof engine.executeCommands> | null = null;
        const decisions = gateway.dispatchBatch(
          commands,
          (acceptedCommands) => {
            batchResult = engine.executeCommands(acceptedCommands as unknown as readonly TCommand[]);
          },
          {
            ...buildSharedContext(options, focusedElementId),
            action: "dispatch",
          },
        );
        const rejected = decisions.filter((decision) => !decision.allowed);
        if (rejected.length > 0) {
          const error = new Error(rejected.map((decision) => decision.reason).join("；"));
          recordHostAudit("warn", "host command batch rejected");
          options.lifecycleHooks?.onError?.(error, snapshot());
          throw error;
        }
        if (!batchResult) {
          throw new Error("组件宿主未获得运行时执行结果。");
        }
        const result = batchResult;
        recordHostAudit("info", "host command batch executed");
        options.lifecycleHooks?.onAfterExecute?.(result, snapshot());
        return result;
      } catch (error) {
        const runtimeError =
          error instanceof Error ? error : new Error("组件宿主执行命令时发生未知错误。");
        recordHostAudit("error", runtimeError.message);
        options.lifecycleHooks?.onError?.(runtimeError, snapshot());
        throw runtimeError;
      }
    },
    resetComponent(componentType: TeachingComponentType) {
      assertMounted(mounted);
      return engine.resetComponent(componentType as TCommand["componentType"]);
    },
    exportComponentConfig(componentType: TeachingComponentType) {
      assertMounted(mounted);
      return engine.exportComponentConfig(componentType as TCommand["componentType"]);
    },
    importComponentConfig(componentType: TeachingComponentType, config: unknown) {
      assertMounted(mounted);
      return engine.importComponentConfig(componentType as TCommand["componentType"], config);
    },
  };
}

export function createTeachingComponentTemplate<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
>(
  options: TeachingComponentTemplateOptions<TState, TCommand>,
): TeachingComponentTemplate<TState, TCommand> {
  return {
    sceneType: options.module.sceneType,
    components: options.components,
    createHost(hostOptions: TeachingComponentTemplateHostOptions<TState, TCommand> = {}) {
      const dependencies =
        hostOptions.dependencies ??
        options.createHostDependencies?.({
          sessionId: hostOptions.sessionId,
          requestId: hostOptions.requestId,
          lessonId: hostOptions.lessonId,
          userId: hostOptions.userId,
          actor: hostOptions.actor,
          sceneType: options.module.sceneType,
          now: hostOptions.now,
        });

      if (!dependencies) {
        throw new Error(
          "Teaching component template requires injected dependencies. For demo/test usage, import createMemoryTeachingComponentHostDependencies from @zhiqiran/component-kit/memory.",
        );
      }

      return createTeachingComponentHost({
        ...hostOptions,
        module: options.module,
        components: options.components,
        dependencies,
      });
    },
  };
}
