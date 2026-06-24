import type { TeachingEvent } from "@zhiqiran/protocol";

import type { RuntimeFixture, RuntimeFixtureRunResult } from "../types/fixtures";
import type {
  RuntimeCommandLike,
  RuntimeEngineOptions,
  RuntimeModule,
} from "../types/public-types";

import { createRuntimeEngine } from "./engine";

export function replayRuntimeFixture<
  TState,
  TCommand extends RuntimeCommandLike,
>(
  module: RuntimeModule<TState, TCommand>,
  fixture: RuntimeFixture<TCommand>,
  options: Omit<RuntimeEngineOptions<TState, TCommand>, "eventContext"> = {},
): RuntimeFixtureRunResult<TState> {
  const capturedEvents: TeachingEvent[] = [];
  const engine = createRuntimeEngine(module, {
    ...options,
    eventContext: {
      sessionId: fixture.sessionId,
      actor: fixture.actor,
    },
    eventSink(event) {
      capturedEvents.push(event);
      options.eventSink?.(event);
    },
  });

  const result = engine.executeCommands(fixture.commands);
  return {
    state: result.state,
    message: result.message,
    events: capturedEvents,
  };
}
