import { afterEach, describe, expect, it, vi } from "vitest";

describe("resolveIdentity", () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("prefers the real auth center session when available", async () => {
    vi.doMock("@/core/auth/auth-queries", () => ({
      fetchRouteAuthSession: vi.fn().mockResolvedValue({
        sessionId: "session-123",
        authenticated: true,
        userId: "user-123",
        username: "zr_user",
        phone: "13800000000",
        email: "user@example.com",
        role: "teacher",
        displayName: "真实教师",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
    }));
    vi.doMock("@/core/auth/demo-session", () => ({
      createDemoIdentity: vi.fn((role: string) => ({
        sessionId: role === "guest" ? null : `demo-session-${role}`,
        userId: role === "guest" ? null : `demo-${role}`,
        username: role === "guest" ? null : `${role}_demo`,
        phone: null,
        email: null,
        role: role === "guest" ? null : role,
        displayName: "演示身份",
        expiresAt: null,
        isAuthenticated: role !== "guest",
        authProvider: role === "guest" ? null : "demo",
        isAdmin: role === "admin",
      })),
      getStoredDemoRole: vi.fn().mockReturnValue("admin"),
      isDemoSessionEnabled: vi.fn().mockReturnValue(true),
    }));

    const { resolveIdentity } = await import("./auth-service");
    const identity = await resolveIdentity();

    expect(identity).toMatchObject({
      sessionId: "session-123",
      userId: "user-123",
      username: "zr_user",
      role: "teacher",
      displayName: "真实教师",
      isAuthenticated: true,
      authProvider: "zhiqiran_xyz_auth",
    });
  });

  it("falls back to demo identity only in development fallback mode", async () => {
    vi.doMock("@/core/auth/auth-queries", () => ({
      fetchRouteAuthSession: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/core/auth/demo-session", () => ({
      createDemoIdentity: vi.fn((role: string) => ({
        sessionId: role === "guest" ? null : `demo-session-${role}`,
        userId: role === "guest" ? null : `demo-${role}`,
        username: role === "guest" ? null : `${role}_demo`,
        phone: null,
        email: null,
        role: role === "guest" ? null : role,
        displayName: role === "teacher" ? "演示教师" : "访客用户",
        expiresAt: null,
        isAuthenticated: role !== "guest",
        authProvider: role === "guest" ? null : "demo",
        isAdmin: role === "admin",
      })),
      getStoredDemoRole: vi.fn().mockReturnValue("teacher"),
      isDemoSessionEnabled: vi.fn().mockReturnValue(true),
    }));

    const { resolveIdentity } = await import("./auth-service");
    const identity = await resolveIdentity();

    expect(identity).toMatchObject({
      userId: "demo-teacher",
      role: "teacher",
      isAuthenticated: true,
      authProvider: "demo",
    });
  });

  it("returns guest identity in production when the real session is unavailable", async () => {
    vi.doMock("@/core/auth/auth-queries", () => ({
      fetchRouteAuthSession: vi.fn().mockRejectedValue(new Error("session failed")),
    }));
    vi.doMock("@/core/auth/demo-session", () => ({
      createDemoIdentity: vi.fn(() => ({
        sessionId: null,
        userId: null,
        username: null,
        phone: null,
        email: null,
        role: null,
        displayName: "访客用户",
        expiresAt: null,
        isAuthenticated: false,
        authProvider: null,
        isAdmin: false,
      })),
      getStoredDemoRole: vi.fn().mockReturnValue("admin"),
      isDemoSessionEnabled: vi.fn().mockReturnValue(false),
    }));

    const { resolveIdentity } = await import("./auth-service");
    const identity = await resolveIdentity();

    expect(identity).toMatchObject({
      userId: null,
      isAuthenticated: false,
      authProvider: null,
    });
  });
});
