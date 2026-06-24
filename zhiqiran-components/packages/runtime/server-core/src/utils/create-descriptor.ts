import type { ServerRuntime } from "../types/public-types";

/**
 * 为 server-core 生成可观察描述，便于在集成测试中验证导出链路。
 */
export function createServerCoreDescriptor(
  runtime: ServerRuntime,
): {
  readonly sessionCount: number;
  readonly eventCount: number;
  readonly auditCount: number;
} {
  return {
    sessionCount: runtime.sessionStore.list().length,
    eventCount: runtime.eventBus.getHistory().length,
    auditCount: runtime.auditLogger.list().length,
  };
}
