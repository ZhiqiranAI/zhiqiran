import { afterEach, describe, expect, it, vi } from "vitest";

describe("auth service state transitions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("creates cookie and redirect when phone password login succeeds", async () => {
    vi.doMock("@/server/auth/register-service", () => ({
      registerManualUser: vi.fn(),
      resetPasswordWithSmsCode: vi.fn(),
      verifyRegisteredPassword: vi.fn().mockResolvedValue({
        accountId: "account-1",
        userId: "user-1",
        username: "u_13800000000",
        phone: "13800000000",
        passwordHash: "hash",
        displayName: "测试用户",
        email: null,
        role: "student",
      }),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      createStoredSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
      refreshStoredSession: vi.fn(),
      revokeStoredSession: vi.fn(),
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent: vi.fn().mockResolvedValue(null),
    }));

    const { loginWithPhonePassword } = await import("@/server/auth/service");
    const result = await loginWithPhonePassword({
      phone: "13800000000",
      password: "Password123!",
      returnTo: "https://www.zhiqiran.xyz/workspace",
      request: new Request("https://auth.zhiqiran.xyz/api/auth/login/password", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
        },
      }),
      requestId: "req-1",
    });

    expect(result.session).toMatchObject({
      sessionId: "session-1",
      authenticated: true,
      userId: "user-1",
    });
    expect(result.redirectTo).toBe("https://www.zhiqiran.xyz/workspace");
    expect(result.setCookieHeader).toContain("zr_xyz_session=");
  });

  it("refreshes current session and reissues cookie", async () => {
    vi.doMock("@/server/auth/identity", () => ({
      buildSessionResponse: (session: unknown) => session,
      readCurrentSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
    }));
    vi.doMock("@/server/auth/register-service", () => ({
      registerManualUser: vi.fn(),
      resetPasswordWithSmsCode: vi.fn(),
      verifyRegisteredPassword: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      createStoredSession: vi.fn(),
      refreshStoredSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-02T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
      revokeStoredSession: vi.fn(),
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent: vi.fn().mockResolvedValue(null),
    }));

    const { refreshCurrentAuthSession } = await import("@/server/auth/service");
    const result = await refreshCurrentAuthSession({
      request: new Request("https://auth.zhiqiran.xyz/api/auth/refresh", {
        method: "POST",
        headers: {
          cookie: "zr_xyz_session=signed-token",
          "x-forwarded-proto": "https",
        },
      }),
      requestId: "req-2",
    });

    expect(result.session).toMatchObject({
      sessionId: "session-1",
      userId: "user-1",
      expiresAt: "2099-01-02T00:00:00.000Z",
    });
    expect(result.setCookieHeader).toContain("zr_xyz_session=");
  });

  it("revokes current session and clears cookie on logout", async () => {
    const revokeStoredSession = vi.fn().mockResolvedValue(null);

    vi.doMock("@/server/auth/identity", () => ({
      buildSessionResponse: (session: unknown) => session,
      readCurrentSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
    }));
    vi.doMock("@/server/auth/register-service", () => ({
      registerManualUser: vi.fn(),
      resetPasswordWithSmsCode: vi.fn(),
      verifyRegisteredPassword: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      createStoredSession: vi.fn(),
      refreshStoredSession: vi.fn(),
      revokeStoredSession,
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent: vi.fn().mockResolvedValue(null),
    }));

    const { logoutCurrentSession } = await import("@/server/auth/service");
    const result = await logoutCurrentSession({
      request: new Request("https://auth.zhiqiran.xyz/api/auth/logout", {
        method: "POST",
        headers: {
          cookie: "zr_xyz_session=signed-token",
          "x-forwarded-proto": "https",
        },
      }),
      requestId: "req-3",
      returnTo: "https://www.zhiqiran.xyz/",
    });

    expect(revokeStoredSession).toHaveBeenCalledWith("session-1");
    expect(result.redirectTo).toBe("https://www.zhiqiran.xyz/");
    expect(result.clearCookieHeader).toContain("Max-Age=0");
  });

  it("builds a frontchannel fanout redirect for unified logout", async () => {
    const revokeStoredSession = vi.fn().mockResolvedValue(null);

    vi.doMock("@/server/core/env", () => ({
      getAppEnv: () => ({
        AUTH_BASE_URL: "https://auth.zhiqiran.xyz",
        AUTH_PROVIDER: "zhiqiran_xyz_auth",
      }),
      getAllowedReturnToOrigins: () => ["https://www.zhiqiran.xyz"],
      getFrontchannelFanoutPath: () => "/frontchannel-logout",
      getFrontchannelLogoutRelayUrls: () => [
        "https://www.zhiqiran.xyz/auth/frontchannel-logout",
        "https://a.zhiqiran.xyz/auth/frontchannel-logout",
      ],
    }));
    vi.doMock("@/server/auth/identity", () => ({
      buildSessionResponse: (session: unknown) => session,
      readCurrentSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
    }));
    vi.doMock("@/server/auth/register-service", () => ({
      registerManualUser: vi.fn(),
      resetPasswordWithSmsCode: vi.fn(),
      verifyRegisteredPassword: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      createStoredSession: vi.fn(),
      refreshStoredSession: vi.fn(),
      revokeStoredSession,
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent: vi.fn().mockResolvedValue(null),
    }));

    const { logoutCurrentSession } = await import("@/server/auth/service");
    const result = await logoutCurrentSession({
      request: new Request("https://auth.zhiqiran.xyz/api/auth/logout", {
        method: "POST",
        headers: {
          cookie: "zr_xyz_session=signed-token",
          "x-forwarded-proto": "https",
        },
      }),
      requestId: "req-4",
      returnTo: "https://www.zhiqiran.xyz/logged-out",
    });

    expect(revokeStoredSession).toHaveBeenCalledWith("session-1");
    expect(result.redirectTo).toContain(
      "https://auth.zhiqiran.xyz/frontchannel-logout?returnTo=",
    );
    expect(result.redirectTo).toContain(
      "relay=https%3A%2F%2Fwww.zhiqiran.xyz%2Fauth%2Ffrontchannel-logout",
    );
    expect(result.redirectTo).toContain(
      "relay=https%3A%2F%2Fa.zhiqiran.xyz%2Fauth%2Ffrontchannel-logout",
    );
    expect(result.redirectTo).not.toContain("relay=%5B%22");
  });
});
