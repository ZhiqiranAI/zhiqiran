import { describe, expect, it } from "vitest";

import {
  createSessionToken,
  requireSessionSecret,
  verifySessionToken,
} from "@/server/auth/session-token";

describe("session token helpers", () => {
  it("creates and verifies a valid token", () => {
    const token = createSessionToken({
      sessionId: "session-123",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      secret: "test-secret",
    });

    expect(verifySessionToken(token, "test-secret")).toEqual({
      sessionId: "session-123",
      expiresAt: expect.any(String),
    });
  });

  it("rejects token signed with a different secret", () => {
    const token = createSessionToken({
      sessionId: "session-123",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      secret: "test-secret",
    });

    expect(verifySessionToken(token, "other-secret")).toBeNull();
  });

  it("requires an explicit session secret", () => {
    expect(() => requireSessionSecret("")).toThrow("统一认证会话密钥未配置。");
  });
});
