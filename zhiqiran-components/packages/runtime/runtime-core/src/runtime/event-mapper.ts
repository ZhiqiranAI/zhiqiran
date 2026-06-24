import type { TeachingEvent } from "@zhiqiran/protocol";

import type {
  RuntimeCommandLike,
  RuntimeEventMapper,
  RuntimeEventMapperInput,
} from "../types/public-types";

export function createDefaultRuntimeEvents<
  TState,
  TCommand extends RuntimeCommandLike,
>({
  sceneType,
  command,
  occurredAt,
  context,
}: RuntimeEventMapperInput<TState, TCommand>): readonly TeachingEvent[] {
  return [
    {
      eventId: `${command.commandId ?? command.type}:${occurredAt}`,
      sessionId: context.sessionId,
      componentId: command.targetComponentId,
      elementId: command.targetElementId,
      eventType: "runtime.command.executed",
      payload: {
        sceneType,
        componentType: command.componentType,
        commandType: command.type,
        params: command.params ?? {},
        requestId: context.requestId,
        lessonId: context.lessonId,
        userId: context.userId,
      },
      occurredAt,
      actor: context.actor,
    },
  ];
}

export function createRuntimeEventMapper<
  TState,
  TCommand extends RuntimeCommandLike,
>(): RuntimeEventMapper<TState, TCommand> {
  return (input) => createDefaultRuntimeEvents(input);
}
