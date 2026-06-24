import {
  createAiCommandGateway,
  createMemoryIdempotencyStore,
  type GatewayDecision,
  type ExecutionContext,
} from "@zhiqiran/ai-command-gateway";
import type { TeachingComponentHost } from "@zhiqiran/component-kit";
import { createAiCommandValidator } from "@zhiqiran/ai-gateway";
import type {
  TeachingActor,
  TeachingCommandEnvelope,
  TeachingEvent,
} from "@zhiqiran/protocol";
import type {
  RuntimeCommandLike,
  RuntimeExecutionResult,
} from "@zhiqiran/runtime-core";
import {
  createMemoryServerRuntime,
  queryTeachingReplayRecord,
  replayTeachingRecord,
  type LearningRecordSummary,
  type ServerRuntime,
  type TeachingSession,
} from "@zhiqiran/server-core";

import {
  createPlaygroundCommandMetadataRegistry,
  type PlaygroundCommandMetadataRegistry,
} from "./command-metadata-registry";
import type {
  PlaygroundDispatchResult,
  PlaygroundExecutionContext,
  PlaygroundSceneAdapter,
  PlaygroundTimeline,
  PlaygroundTimelineQuery,
} from "./types";

function describeTeachingCommand(command: TeachingCommandEnvelope) {
  return {
    commandId: command.commandId,
    componentType: command.componentType,
    commandType: command.type,
    targetComponentId: command.targetComponentId,
    idempotencyKey: command.idempotencyKey,
    auditTargetType: "teaching-command",
    auditTargetId: command.targetComponentId,
  };
}

function toDispatchContext(
  context: PlaygroundExecutionContext,
  sceneId: string,
): ExecutionContext<TeachingActor> {
  return {
    requestId: context.requestId,
    sessionId: context.sessionId,
    userId: context.userId,
    bizModule: context.bizModule ?? "playground.ai-command",
    action: context.action ?? "dispatch_commands",
    actor: context.actor,
    context: {
      lessonId: context.lessonId,
      sceneId,
    },
  };
}

function createSessionRecord(
  context: PlaygroundExecutionContext,
  sceneId: string,
  title: string,
  now: () => string,
): TeachingSession {
  const timestamp = now();
  return {
    sessionId: context.sessionId,
    lessonId: context.lessonId,
    userId: context.userId,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
    metadata: {
      requestId: context.requestId,
      sceneId,
      title,
    },
  };
}

export interface PlaygroundAppRuntime<
  TState,
  TCommand extends RuntimeCommandLike = TeachingCommandEnvelope,
> {
  mount(): void;
  unmount(): void;
  getHost(): TeachingComponentHost<TState, TCommand>;
  getServerRuntime(): ServerRuntime;
  getRegistry(): PlaygroundCommandMetadataRegistry;
  getExecutionContext(): PlaygroundExecutionContext;
  validateCommands(commands: readonly unknown[]): readonly GatewayDecision<TCommand>[];
  dispatchCommands(commands: readonly unknown[]): PlaygroundDispatchResult<TState, TCommand>;
  queryTimeline(query?: PlaygroundTimelineQuery): PlaygroundTimeline;
  queryLearningRecord(query?: PlaygroundTimelineQuery): LearningRecordSummary;
  replayTimeline(
    query?: PlaygroundTimelineQuery,
    sink?: (event: TeachingEvent) => void,
  ): ReturnType<ServerRuntime["eventBus"]["replay"]>;
}

export interface CreatePlaygroundAppRuntimeOptions<
  TState,
  TCommand extends RuntimeCommandLike = TeachingCommandEnvelope,
> {
  readonly adapter: PlaygroundSceneAdapter<TState, TCommand>;
  readonly executionContext?: Partial<PlaygroundExecutionContext>;
  readonly registry?: PlaygroundCommandMetadataRegistry;
  readonly serverRuntime?: ServerRuntime;
  readonly now?: () => string;
  readonly nowMs?: () => number;
}

export function createPlaygroundAppRuntime<
  TState,
  TCommand extends RuntimeCommandLike = TeachingCommandEnvelope,
>(
  options: CreatePlaygroundAppRuntimeOptions<TState, TCommand>,
): PlaygroundAppRuntime<TState, TCommand> {
  const now = options.now ?? (() => new Date().toISOString());
  const nowMs =
    options.nowMs ??
    (() => {
      const value = now();
      const parsed = Date.parse(value);
      return Number.isNaN(parsed) ? Date.now() : parsed;
    });
  const registry =
    options.registry ?? createPlaygroundCommandMetadataRegistry();
  const serverRuntime =
    options.serverRuntime ?? createMemoryServerRuntime({ now });
  const executionContext: PlaygroundExecutionContext = {
    requestId: options.executionContext?.requestId ?? `${options.adapter.sceneId}-request`,
    sessionId: options.executionContext?.sessionId ?? `${options.adapter.sceneId}-session`,
    lessonId: options.executionContext?.lessonId ?? `${options.adapter.sceneId}-lesson`,
    userId:
      options.executionContext?.userId ??
      options.executionContext?.actor?.actorId ??
      "teacher-1",
    actor: options.executionContext?.actor ?? {
      actorId: "teacher-1",
      actorType: "teacher",
    },
    bizModule: options.executionContext?.bizModule,
    action: options.executionContext?.action,
  };
  const policy = registry.createPolicy();
  const idempotencyStore = createMemoryIdempotencyStore({ nowMs });
  const validator = createAiCommandValidator({
    policy,
    idempotencyStore,
    nowMs,
  });
  const gateway = createAiCommandGateway<TCommand, TeachingActor>(
    {
      policy,
      idempotencyStore,
      auditLogger: serverRuntime.auditLogger,
      describeCommand: describeTeachingCommand as never,
      nowMs,
    },
    validator as never,
  );

  serverRuntime.sessionStore.save(
    createSessionRecord(executionContext, options.adapter.sceneId, options.adapter.title, now),
  );

  const host = options.adapter.template.createHost({
    sessionId: executionContext.sessionId,
    requestId: executionContext.requestId,
    lessonId: executionContext.lessonId,
    userId: executionContext.userId,
    actor: executionContext.actor,
    now,
    dependencies: {
      gateway: gateway as never,
      auditLogger: serverRuntime.auditLogger,
      eventBus: serverRuntime.eventBus,
      sessionStore: serverRuntime.sessionStore,
    },
  });

  function queryTimeline(query: PlaygroundTimelineQuery = {}): PlaygroundTimeline {
    const activeSessionId = query.sessionId ?? executionContext.sessionId;
    const record = queryTeachingReplayRecord(serverRuntime, {
      sessionId: activeSessionId,
      requestId: query.requestId,
      lessonId: query.lessonId,
      userId: query.userId,
      eventType: query.eventType,
    });

    return {
      sessionId: activeSessionId,
      events: record.events,
      audits: record.audits,
      entries: record.timeline,
      summary: record.summary,
    };
  }

  return {
    mount() {
      host.mount();
    },
    unmount() {
      host.unmount();
      const session = serverRuntime.sessionStore.get(executionContext.sessionId);
      if (!session) {
        return;
      }
      serverRuntime.sessionStore.save({
        ...session,
        status: "completed",
        updatedAt: now(),
      });
    },
    getHost() {
      return host;
    },
    getServerRuntime() {
      return serverRuntime;
    },
    getRegistry() {
      return registry;
    },
    getExecutionContext() {
      return { ...executionContext };
    },
    validateCommands(commands) {
      return commands.map((command) => gateway.validate(command));
    },
    dispatchCommands(commands) {
      const session = serverRuntime.sessionStore.get(executionContext.sessionId);
      if (session) {
        serverRuntime.sessionStore.save({
          ...session,
          updatedAt: now(),
          metadata: {
            ...session.metadata,
            requestId: executionContext.requestId,
          },
        });
      }

      let executionResult: RuntimeExecutionResult<TState> | undefined;
      const decisions = gateway.dispatchBatch(
        commands,
        (approvedCommands) => {
          executionResult = host
            .getRuntimeEngine()
            .executeCommands(approvedCommands as readonly TCommand[]);
        },
        toDispatchContext(executionContext, options.adapter.sceneId),
      );

      return {
        decisions,
        executionResult,
        timeline: queryTimeline(),
      };
    },
    queryTimeline,
    queryLearningRecord(query) {
      return queryTimeline(query).summary;
    },
    replayTimeline(query, sink) {
      return replayTeachingRecord(
        serverRuntime,
        {
          sessionId: query?.sessionId ?? executionContext.sessionId,
          requestId: query?.requestId,
          lessonId: query?.lessonId,
          userId: query?.userId,
          eventType: query?.eventType,
        },
        sink,
      );
    },
  };
}
