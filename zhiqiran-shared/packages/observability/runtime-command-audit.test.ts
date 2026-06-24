import { beforeEach, describe, expect, it, vi } from "vitest";

const writeAuditLog = vi.fn();
const notifyPlatformAlert = vi.fn();

vi.mock("@zhiqiran/db/repositories/audit-logs-repository", () => ({
  writeAuditLog,
}));

vi.mock("./audit", () => ({
  notifyPlatformAlert,
}));

describe("runtime-command-audit", () => {
  beforeEach(() => {
    writeAuditLog.mockReset();
    notifyPlatformAlert.mockReset();
  });

  it("exports runtime command audit APIs from the root barrel while keeping the subpath compatible", async () => {
    const root = await import("./index");
    const subpath = await import("./runtime-command-audit");

    expect(root.createRuntimeCommandAuditSink).toBe(subpath.createRuntimeCommandAuditSink);
  });

  it("writes audit logs and sends alerts for warn/error events", async () => {
    const { createRuntimeCommandAuditSink } = await import("./runtime-command-audit");

    const sink = createRuntimeCommandAuditSink();
    sink({
      level: "warn",
      message: "rejected ai command",
      action: "reject",
      context: {
        requestId: "req-1",
        sessionId: "session-1",
        userId: "user-1",
        bizModule: "ai-gateway",
        context: {
          sceneType: "math",
        },
      },
      descriptor: {
        commandId: "cmd-1",
        componentType: "graph",
        commandType: "resize",
        targetComponentId: "graph-1",
        idempotencyKey: "key-1",
      },
      decision: {
        allowed: false,
        reason: "rejected",
        issues: [{ code: "target_not_allowed", message: "target mismatch" }],
      },
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        bizModule: "ai-gateway",
        action: "reject",
        severity: "warn",
      }),
    );
    expect(notifyPlatformAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        level: "warn",
        title: "rejected ai command",
      }),
    );
  });

  it("does not use commandId as a fallback sessionId", async () => {
    const { createRuntimeCommandAuditSink } = await import("./runtime-command-audit");

    const sink = createRuntimeCommandAuditSink();
    sink({
      level: "info",
      message: "accepted ai command",
      action: "dispatch",
      context: {
        requestId: "req-2",
        userId: "user-2",
        bizModule: "ai-gateway",
      },
      descriptor: {
        commandId: "cmd-no-session",
        componentType: "graph",
        commandType: "resize",
      },
      decision: {
        allowed: true,
        issues: [],
      },
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          sessionId: null,
          commandId: "cmd-no-session",
        }),
      }),
    );
  });
});
