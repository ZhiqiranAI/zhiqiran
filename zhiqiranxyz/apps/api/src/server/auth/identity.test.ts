import { afterEach, describe, expect, it, vi } from "vitest";

describe("identity helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("returns anonymous session when cookie is missing", async () => {
    vi.doMock("@/server/auth/cookies", () => ({
      readCookie: vi.fn().mockReturnValue(null),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      readStoredSession: vi.fn(),
      revokeStoredSession: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-token", () => ({
      requireSessionSecret: vi.fn().mockReturnValue("secret"),
      verifySessionToken: vi.fn(),
    }));

    const { readCurrentSession } = await import("@/server/auth/identity");

    await expect(
      readCurrentSession(new Request("https://auth.zhiqiran.xyz/api/auth/session")),
    ).resolves.toMatchObject({
      authenticated: false,
      userId: null,
      displayName: "访客",
    });
  });

  it("reads authenticated session from cookie and store", async () => {
    vi.doMock("@/server/auth/cookies", () => ({
      readCookie: vi.fn().mockReturnValue("signed-token"),
    }));
    vi.doMock("@/server/auth/session-token", () => ({
      requireSessionSecret: vi.fn().mockReturnValue("secret"),
      verifySessionToken: vi.fn().mockReturnValue({
        sessionId: "session-1",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      readStoredSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
      revokeStoredSession: vi.fn(),
    }));

    const { readCurrentSession } = await import("@/server/auth/identity");

    await expect(
      readCurrentSession(new Request("https://auth.zhiqiran.xyz/api/auth/session")),
    ).resolves.toMatchObject({
      authenticated: true,
      userId: "user-1",
      username: "u_13800000000",
      displayName: "测试用户",
    });
  });

  it("revokes anomalous sessions and returns anonymous state", async () => {
    const revokeStoredSession = vi.fn().mockResolvedValue(null);
    const recordAuditEvent = vi.fn().mockResolvedValue(null);

    vi.doMock("@/server/auth/cookies", () => ({
      readCookie: vi.fn().mockReturnValue("signed-token"),
    }));
    vi.doMock("@/server/auth/session-token", () => ({
      requireSessionSecret: vi.fn().mockReturnValue("secret"),
      verifySessionToken: vi.fn().mockReturnValue({
        sessionId: "session-1",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      readStoredSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
        metadata: {},
      }),
      revokeStoredSession,
    }));
    vi.doMock("@/server/auth/security", () => ({
      getSessionAnomalyDetails: vi.fn().mockReturnValue({
        anomalous: true,
        deviceMismatch: true,
        userAgentMismatch: false,
        ipPrefixChanged: false,
        maskedIp: "127.0.0.***",
      }),
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent,
    }));
    vi.doMock("@/server/core/request-context", () => ({
      buildRequestSecurityContext: vi.fn().mockReturnValue({
        requestIp: "127.0.0.1",
        maskedIp: "127.0.0.***",
      }),
    }));
    vi.doMock("@/server/core/request-id", () => ({
      getRequestId: vi.fn().mockReturnValue("req-anomaly"),
    }));

    const { readCurrentSession } = await import("@/server/auth/identity");
    const session = await readCurrentSession(
      new Request("https://auth.zhiqiran.xyz/api/auth/session"),
    );

    expect(revokeStoredSession).toHaveBeenCalledWith("session-1");
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: "req-anomaly",
        action: "session.anomaly.blocked",
      }),
    );
    expect(session).toMatchObject({
      authenticated: false,
      userId: null,
    });
  });
});
