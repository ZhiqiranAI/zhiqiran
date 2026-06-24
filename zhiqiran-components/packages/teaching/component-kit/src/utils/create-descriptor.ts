import type { TeachingComponentHost } from "../types/public-types";

export function createComponentKitDescriptor<TState>(
  host: TeachingComponentHost<TState>,
): {
  readonly mounted: boolean;
  readonly interactive: boolean;
  readonly componentCount: number;
  readonly eventCount: number;
  readonly auditCount: number;
} {
  const snapshot = host.getSnapshot();
  return {
    mounted: snapshot.mounted,
    interactive: snapshot.interactive,
    componentCount: host.getComponents().length,
    eventCount: snapshot.eventHistory.length,
    auditCount: snapshot.auditCount,
  };
}
