import type { ServerCoreInternalState } from "../types/internal-state";
import type { ServerRuntime, TeachingSession } from "../types/public-types";

import { createMemoryTeachingRuntime } from "@zhiqiran/runtime-session";

export interface ServerRuntimeOptions {
  readonly initialSessions?: readonly TeachingSession[];
  readonly now?: () => string;
}

export function createServerRuntime(options: ServerRuntimeOptions = {}): ServerRuntime {
  return createMemoryTeachingRuntime({
    initialSessions: options.initialSessions,
    now: options.now,
  });
}

export const createMemoryServerRuntime = createServerRuntime;

export function getServerRuntimeState(runtime: ServerRuntime): ServerCoreInternalState {
  return {
    sessionCount: runtime.sessionStore.list().length,
    eventCount: runtime.eventBus.getHistory().length,
    subscriberCount: runtime.eventBus.getSubscriberCount(),
    auditCount: runtime.auditLogger.list().length,
  };
}
