import type {
  RuntimeComponentAdapter,
  RuntimeCommandLike,
  RuntimeEngine,
  RuntimeEngineOptions,
  RuntimeExecutionFailure,
  RuntimeExecutionResult,
  RuntimeEventContext,
  RuntimeModule,
  RuntimePatchExecutor,
  RuntimeSceneStore,
} from "../types/public-types";

import { createRuntimeEventMapper } from "./event-mapper";
import { createMemorySceneStore } from "./scene-store";

function getAdapter<TState, TCommand extends RuntimeCommandLike>(
  adapters: readonly RuntimeComponentAdapter<TState, TCommand>[],
  componentType: string,
): RuntimeComponentAdapter<TState, TCommand> {
  const adapter = adapters.find((candidate) => candidate.componentType === componentType);
  if (!adapter) {
    throw new Error(`未找到组件适配器：${componentType}`);
  }
  return adapter;
}

function ensureTargetAllowed<TState, TCommand extends RuntimeCommandLike>(
  adapter: RuntimeComponentAdapter<TState, TCommand>,
  command: TCommand,
): void {
  if (!adapter.componentIds.includes(command.targetComponentId)) {
    throw new Error(
      `组件 ${adapter.componentType} 不支持目标实例 ${command.targetComponentId}`,
    );
  }
}

function toExecutionResult<TState>(
  sceneStore: RuntimeSceneStore<TState>,
  message: string,
  events: RuntimeExecutionResult<TState>["events"],
  executedCommandIds: readonly string[] = [],
): RuntimeExecutionResult<TState> {
  return {
    state: sceneStore.getState(),
    message,
    events,
    success: true,
    executedCommandCount: executedCommandIds.length,
    executedCommandIds,
    rolledBack: false,
  };
}

function createDefaultEventContext(
  sceneType: string,
  context: RuntimeEngineOptions<unknown, RuntimeCommandLike>["eventContext"],
): RuntimeEventContext {
  return {
    sessionId: context?.sessionId ?? `${sceneType}-session`,
    requestId: context?.requestId,
    lessonId: context?.lessonId,
    userId: context?.userId,
    actor: context?.actor ?? {
      actorId: "runtime-core",
      actorType: "system",
    },
  };
}

function createRollbackEvent<TCommand extends RuntimeCommandLike>(
  sceneType: string,
  command: TCommand | undefined,
  executedCommandIds: readonly string[],
  rollbackReason: string,
  occurredAt: string,
  context: RuntimeEventContext,
) {
  return {
    eventId: `rollback:${command?.commandId ?? "unknown"}:${occurredAt}`,
    sessionId: context.sessionId,
    componentId: command?.targetComponentId ?? sceneType,
    elementId: command?.targetElementId,
    eventType: "runtime.command.rolled_back",
    payload: {
      sceneType,
      failedCommandId: command?.commandId,
      failedCommandType: command?.type,
      executedCommandIds,
      reason: rollbackReason,
      requestId: context.requestId,
      lessonId: context.lessonId,
      userId: context.userId,
    },
    occurredAt,
    actor: context.actor,
  };
}

export class RuntimeCommandBatchError<
  TState,
  TCommand extends RuntimeCommandLike = RuntimeCommandLike,
> extends Error {
  public readonly failure: RuntimeExecutionFailure<TState, TCommand>;

  public constructor(message: string, failure: RuntimeExecutionFailure<TState, TCommand>) {
    super(message);
    this.name = "RuntimeCommandBatchError";
    this.failure = failure;
  }
}

export function createRuntimeEngine<
  TState,
  TCommand extends RuntimeCommandLike,
>(
  module: RuntimeModule<TState, TCommand>,
  options: RuntimeEngineOptions<TState, TCommand> = {},
): RuntimeEngine<TState, TCommand> {
  const sceneStore = createMemorySceneStore(module.defaultState, module.cloneState);
  const eventContext = createDefaultEventContext(module.sceneType, options.eventContext);
  const eventMapper = options.eventMapper ?? createRuntimeEventMapper<TState, TCommand>();
  const now = options.now ?? (() => new Date().toISOString());

  const patchExecutor: RuntimePatchExecutor<TState> = {
    applyPatch(patch, message) {
      const nextState = patch(sceneStore.getState());
      sceneStore.replaceState(nextState);
      return toExecutionResult(sceneStore, message, []);
    },
  };

  return {
    sceneStore,
    patchExecutor,
    executeCommands(commands) {
      const workingState = module.cloneState(sceneStore.getState());
      let nextState = workingState;
      const events = [];
      const executedCommandIds: string[] = [];
      let failedCommand: TCommand | undefined;

      try {
        for (const command of commands) {
          failedCommand = command;
          const beforeState = module.cloneState(nextState);
          const adapter = getAdapter(module.adapters, command.componentType);
          ensureTargetAllowed(adapter, command);
          nextState = adapter.executeCommand(nextState, command);
          executedCommandIds.push(command.commandId ?? command.type);
          const commandEvents = eventMapper({
            sceneType: module.sceneType,
            command,
            beforeState,
            afterState: module.cloneState(nextState),
            occurredAt: now(),
            context: eventContext,
          });

          for (const event of commandEvents) {
            events.push(event);
          }
        }
      } catch (error) {
        const rollbackReason =
          error instanceof Error ? error.message : "运行时执行命令时发生未知错误。";
        const rollbackEvent = createRollbackEvent(
          module.sceneType,
          failedCommand,
          executedCommandIds,
          rollbackReason,
          now(),
          eventContext,
        );
        options.eventSink?.(rollbackEvent);
        throw new RuntimeCommandBatchError(
          `批量执行 ${module.sceneType} 指令失败，已回滚：${rollbackReason}`,
          {
            state: sceneStore.getState(),
            failedCommand,
            executedCommandIds,
            rollbackEvents: [rollbackEvent],
            rollbackReason,
          },
        );
      }

      sceneStore.replaceState(nextState);
      for (const event of events) {
        options.eventSink?.(event);
      }
      return toExecutionResult(
        sceneStore,
        `已执行 ${commands.length} 条 ${module.sceneType} 指令。`,
        events,
        executedCommandIds,
      );
    },
    resetComponent(componentType) {
      const adapter = getAdapter(module.adapters, componentType);
      const nextState = adapter.reset(sceneStore.getState());
      sceneStore.replaceState(nextState);
      return toExecutionResult(sceneStore, `已重置 ${componentType}。`, []);
    },
    exportComponentConfig(componentType) {
      const adapter = getAdapter(module.adapters, componentType);
      return adapter.exportConfig(sceneStore.getState());
    },
    importComponentConfig(componentType, config) {
      const adapter = getAdapter(module.adapters, componentType);
      const nextState = adapter.importConfig(sceneStore.getState(), config);
      sceneStore.replaceState(nextState);
      return toExecutionResult(sceneStore, `已导入 ${componentType} 配置。`, []);
    },
  };
}
