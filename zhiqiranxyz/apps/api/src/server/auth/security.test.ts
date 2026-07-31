import { afterEach, describe, expect, it, vi } from "vitest";

describe("auth security helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("blocks SMS sending when rate limits are exceeded", async () => {
    vi.doMock("@/server/core/env", () => ({
      getAppEnv: () => ({
        AUTH_SMS_RATE_LIMIT_WINDOW_SECONDS: 600,
        AUTH_SMS_MAX_SENDS_PER_PHONE_PER_WINDOW: 2,
        AUTH_SMS_MAX_SENDS_PER_IP_PER_WINDOW: 3,
        AUTH_SMS_MAX_SENDS_PER_DEVICE_PER_WINDOW: 3,
      }),
      isSessionDeviceBindingEnabled: () => false,
    }));
    vi.doMock("@zhiqiran/platform/relational-server", () => ({
      getPlatformRelationalServerClient: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              limit: async () => ({
                data: [
                  {
                    created_at: "2099-01-01T00:00:00.000Z",
                    target: "13800000000",
                    purpose: "register",
                    metadata: {
                      requestIpHash: "ip-hash",
                      deviceId: "device-id",
                    },
                  },
                  {
                    created_at: "2099-01-01T00:00:01.000Z",
                    target: "13800000000",
                    purpose: "register",
                    metadata: {
                      requestIpHash: "ip-hash",
                      deviceId: "device-id",
                    },
                  },
                ],
              }),
            }),
          }),
        }),
      }),
      assertRelationalOperationResult: vi.fn(),
    }));

    const { assertSmsSendWithinRateLimit } = await import("./security");

    await expect(
      assertSmsSendWithinRateLimit({
        phone: "13800000000",
        purpose: "register",
        context: {
          requestIp: "127.0.0.1",
          maskedIp: "127.0.0.***",
          requestIpHash: "ip-hash",
          requestIpPrefix: "127.0.0.0/24",
          userAgent: "Vitest",
          userAgentHash: "ua-hash",
          acceptLanguage: "zh-CN",
          deviceId: "device-id",
        },
      }),
    ).rejects.toThrow(/安全限流/);
  });

  it("marks a session anomalous when device binding mismatches", async () => {
    vi.doMock("@/server/core/env", () => ({
      getAppEnv: vi.fn(),
      isSessionDeviceBindingEnabled: () => true,
    }));

    const { getSessionAnomalyDetails } = await import("./security");
    const result = getSessionAnomalyDetails(
      {
        sessionId: "session-1",
        authenticated: true,
        userId: "user-1",
        username: "user",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
        createdAt: "2099-01-01T00:00:00.000Z",
        updatedAt: "2099-01-01T00:00:00.000Z",
        lastSeenAt: "2099-01-01T00:00:00.000Z",
        revokedAt: null,
        metadata: {
          deviceId: "stored-device",
          userAgentHash: "stored-ua",
          requestIpPrefix: "10.0.0.0/24",
        },
      },
      {
        requestIp: "192.168.1.15",
        maskedIp: "192.168.1.***",
        requestIpHash: "new-ip-hash",
        requestIpPrefix: "192.168.1.0/24",
        userAgent: "New UA",
        userAgentHash: "new-ua",
        acceptLanguage: "zh-CN",
        deviceId: "new-device",
      },
    );

    expect(result.anomalous).toBe(true);
    expect(result.deviceMismatch).toBe(true);
    expect(result.userAgentMismatch).toBe(true);
    expect(result.ipPrefixChanged).toBe(true);
  });
});
