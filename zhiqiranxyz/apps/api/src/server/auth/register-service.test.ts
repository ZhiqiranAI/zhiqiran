import { createHash } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

function hashSecret(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

describe("register service flows", () => {
  afterEach(() => {
    delete process.env.AUTH_ALLOWED_RETURN_TO_ORIGINS;
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("registers a phone user, creates a session, and emits cookie/header state", async () => {
    const markVerificationChallengeConsumed = vi.fn().mockResolvedValue(null);
    const markVerificationChallengeVerified = vi.fn().mockResolvedValue({
      verifiedAt: "2099-01-01T00:00:00.000Z",
    });
    vi.doMock("@zhiqiran/db/repositories", () => ({
      createAuthAccount: vi.fn().mockResolvedValue({
        id: "account-1",
        username: "u_13800000000",
        email: null,
        displayName: "测试用户",
        registerSource: "manual",
      }),
      createVerificationChallenge: vi.fn(),
      getAuthAccountByUsernameOrPhone: vi.fn().mockResolvedValue(null),
      getAuthPasswordCredentialByAccountId: vi.fn(),
      getLatestPendingVerificationChallenge: vi.fn().mockResolvedValue({
        id: "challenge-1",
        codeHash: hashSecret("123456"),
        createdAt: "2099-01-01T00:00:00.000Z",
        expiresAt: "2099-01-01T00:10:00.000Z",
        attempts: 0,
        consumedAt: null,
      }),
      incrementVerificationChallengeAttempt: vi.fn(),
      markVerificationChallengeConsumed,
      markVerificationChallengeVerified,
      upsertAuthPasswordCredential: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/server/auth/profile-store", () => ({
      createUserProfile: vi.fn().mockResolvedValue({
        id: "profile-1",
      }),
    }));
    vi.doMock("@/server/auth/security", () => ({
      assertSmsSendWithinRateLimit: vi.fn(),
      buildSessionSecurityMetadata: vi.fn().mockReturnValue({
        deviceId: "device-1",
        requestIpHash: "ip-hash",
        requestIpPrefix: "127.0.0.0/24",
        maskedIp: "127.0.0.***",
        userAgentHash: "ua-hash",
      }),
      getSessionAnomalyDetails: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      createStoredSession: vi.fn().mockResolvedValue({
        sessionId: "session-1",
        authenticated: true,
        userId: "profile-1",
        username: "u_13800000000",
        phone: null,
        email: null,
        role: "student",
        displayName: "测试用户",
        expiresAt: "2099-01-01T00:00:00.000Z",
        authProvider: "zhiqiran_xyz_auth",
        isAdmin: false,
      }),
      revokeStoredSessionsByUserId: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-token", () => ({
      createSessionToken: vi.fn().mockReturnValue("signed-token"),
      requireSessionSecret: vi.fn().mockReturnValue("session-secret"),
    }));
    vi.doMock("@/server/auth/cookies", () => ({
      createSessionCookieHeader: vi
        .fn()
        .mockReturnValue("zr_xyz_session=signed-token; HttpOnly"),
    }));
    vi.doMock("@/server/auth/password", () => ({
      createPasswordHash: vi.fn().mockReturnValue({
        passwordHash: "salt:hash",
        passwordAlgo: "scrypt-v1",
      }),
      validatePasswordComplexity: vi.fn(),
      verifyPasswordHash: vi.fn().mockReturnValue(false),
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/server/core/request-context", () => ({
      buildRequestSecurityContext: vi.fn().mockReturnValue({
        requestIp: "127.0.0.1",
        maskedIp: "127.0.0.***",
        requestIpHash: "ip-hash",
        requestIpPrefix: "127.0.0.0/24",
        userAgent: "Vitest",
        userAgentHash: "ua-hash",
        acceptLanguage: "zh-CN",
        deviceId: "device-1",
      }),
    }));

    const registerService = await import("./register-service");

    const result = await registerService.registerManualUser({
      phone: "13800000000",
      password: "Password123!",
      smsCode: "123456",
      returnTo: "https://www.zhiqiran.xyz/",
      request: new Request("https://auth.zhiqiran.xyz/api/auth/register", {
        method: "POST",
        headers: {
          "x-forwarded-proto": "https",
        },
      }),
      requestId: "req-register",
    });

    expect(result.session).toMatchObject({
      sessionId: "session-1",
      userId: "profile-1",
      authenticated: true,
    });
    expect(markVerificationChallengeVerified).toHaveBeenCalledWith("challenge-1");
    expect(markVerificationChallengeConsumed).toHaveBeenCalledWith("challenge-1");
    expect(result.redirectTo).toBe("https://www.zhiqiran.xyz/");
    expect(result.setCookieHeader).toContain("zr_xyz_session=signed-token");
  });

  it("revokes historical sessions after password reset", async () => {
    process.env.AUTH_ALLOWED_RETURN_TO_ORIGINS = "https://www.zhiqiran.xyz";

    const revokeStoredSessionsByUserId = vi.fn().mockResolvedValue(null);
    const upsertAuthPasswordCredential = vi.fn().mockResolvedValue(null);
    const markVerificationChallengeConsumed = vi.fn().mockResolvedValue(null);
    const markVerificationChallengeVerified = vi.fn().mockResolvedValue({
      verifiedAt: "2099-01-01T00:00:00.000Z",
    });

    vi.doMock("@zhiqiran/db/repositories", () => ({
      createAuthAccount: vi.fn(),
      createVerificationChallenge: vi.fn(),
      getAuthAccountByUsernameOrPhone: vi.fn().mockResolvedValue({
        id: "account-2",
        username: "u_13800000000",
        phone: "13800000000",
        email: null,
        displayName: "测试用户",
        profileId: "profile-2",
      }),
      getAuthPasswordCredentialByAccountId: vi.fn().mockResolvedValue({
        passwordHash: "salt:old-hash",
      }),
      getLatestPendingVerificationChallenge: vi.fn().mockResolvedValue({
        id: "challenge-2",
        codeHash: hashSecret("654321"),
        createdAt: "2099-01-01T00:00:00.000Z",
        expiresAt: "2099-01-01T00:10:00.000Z",
        attempts: 0,
        consumedAt: null,
      }),
      incrementVerificationChallengeAttempt: vi.fn(),
      markVerificationChallengeConsumed,
      markVerificationChallengeVerified,
      upsertAuthPasswordCredential,
    }));
    vi.doMock("@/server/auth/profile-store", () => ({
      createUserProfile: vi.fn(),
    }));
    vi.doMock("@/server/auth/password", () => ({
      createPasswordHash: vi.fn().mockReturnValue({
        passwordHash: "salt:new-hash",
        passwordAlgo: "scrypt-v1",
      }),
      validatePasswordComplexity: vi.fn(),
      verifyPasswordHash: vi
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(false),
    }));
    vi.doMock("@/server/auth/security", () => ({
      assertSmsSendWithinRateLimit: vi.fn(),
      buildSessionSecurityMetadata: vi.fn(),
      getSessionAnomalyDetails: vi.fn(),
    }));
    vi.doMock("@/server/auth/session-store", () => ({
      createStoredSession: vi.fn(),
      revokeStoredSessionsByUserId,
    }));
    vi.doMock("@/server/core/audit", () => ({
      recordAuditEvent: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/server/core/request-context", () => ({
      buildRequestSecurityContext: vi.fn().mockReturnValue({
        requestIp: "127.0.0.1",
        maskedIp: "127.0.0.***",
        requestIpHash: "ip-hash",
        requestIpPrefix: "127.0.0.0/24",
        userAgent: "Vitest",
        userAgentHash: "ua-hash",
        acceptLanguage: "zh-CN",
        deviceId: "device-1",
      }),
    }));
    vi.doMock("@zhiqiran/platform/relational-server", () => ({
      getPlatformRelationalServerClient: vi.fn(),
      assertRelationalOperationResult: vi.fn(),
    }));

    const registerService = await import("./register-service");

    const result = await registerService.resetPasswordWithSmsCode({
      phone: "13800000000",
      smsCode: "654321",
      newPassword: "Password123!",
      request: new Request(
        "https://auth.zhiqiran.xyz/api/auth/password/reset",
        {
          method: "POST",
          headers: {
            "x-forwarded-proto": "https",
          },
        },
      ),
      requestId: "req-reset",
    });

    expect(upsertAuthPasswordCredential).toHaveBeenCalled();
    expect(markVerificationChallengeVerified).toHaveBeenCalledWith("challenge-2");
    expect(markVerificationChallengeConsumed).toHaveBeenCalledWith("challenge-2");
    expect(revokeStoredSessionsByUserId).toHaveBeenCalledWith("profile-2");
    expect(result).toMatchObject({
      ok: true,
      redirectTo: "https://www.zhiqiran.xyz/login",
    });
  });
});
