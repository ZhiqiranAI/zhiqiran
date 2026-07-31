import { afterEach, describe, expect, it, vi } from "vitest";

describe("admin auth service", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("lists sessions for admin identities", async () => {
    vi.doMock("@/server/auth/identity", () => ({
      requireRequestIdentity: vi.fn().mockResolvedValue({
        userId: "admin-1",
        isAdmin: true,
        isAuthenticated: true,
      }),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      listStoredSessions: vi.fn().mockResolvedValue([
        { sessionId: "session-1", userId: "user-1", revokedAt: null },
      ]),
      revokeStoredSession: vi.fn(),
    }));
    vi.doMock("@/server/core/audit", () => ({
      searchAuditEvents: vi.fn(),
      recordAuditEvent: vi.fn(),
    }));
    vi.doMock("@/server/core/request-id", () => ({
      getRequestId: () => "req-admin-list",
    }));

    const { listAdminManagedSessions } = await import("./admin-service");
    const sessions = await listAdminManagedSessions({
      request: new Request("https://auth.zhiqiran.xyz/api/auth/admin/sessions"),
    });

    expect(sessions).toEqual([
      { sessionId: "session-1", userId: "user-1", revokedAt: null },
    ]);
  });

  it("records an audit event when admin manually revokes a session", async () => {
    const recordAuditEvent = vi.fn().mockResolvedValue(null);
    const revokeStoredSession = vi.fn().mockResolvedValue({
      sessionId: "session-2",
      userId: "user-2",
    });

    vi.doMock("@/server/auth/identity", () => ({
      requireRequestIdentity: vi.fn().mockResolvedValue({
        userId: "admin-1",
        isAdmin: true,
        isAuthenticated: true,
      }),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      listStoredSessions: vi.fn(),
      revokeStoredSession,
    }));
    vi.doMock("@/server/core/audit", () => ({
      searchAuditEvents: vi.fn(),
      recordAuditEvent,
    }));
    vi.doMock("@/server/core/request-id", () => ({
      getRequestId: () => "req-admin-revoke",
    }));

    const { revokeAdminManagedSession } = await import("./admin-service");
    const revokedSession = await revokeAdminManagedSession({
      request: new Request(
        "https://auth.zhiqiran.xyz/api/auth/admin/sessions/revoke",
      ),
      sessionId: "session-2",
    });

    expect(revokeStoredSession).toHaveBeenCalledWith("session-2");
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: "req-admin-revoke",
        action: "session.revoke.manual",
      }),
    );
    expect(revokedSession).toMatchObject({ sessionId: "session-2" });
  });
});
