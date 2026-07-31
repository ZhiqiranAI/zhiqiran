import { afterEach, describe, expect, it, vi } from "vitest";

describe("redirect helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("accepts configured returnTo origins", async () => {
    vi.doMock("@/server/core/env", () => ({
      getAllowedReturnToOrigins: () => ["https://www.zhiqiran.xyz"],
    }));

    const { resolveSafeReturnTo } = await import("@/server/auth/redirect");
    const request = new Request("https://auth.zhiqiran.xyz/login");

    expect(
      resolveSafeReturnTo(
        request,
        "https://www.zhiqiran.xyz/workspace/overview",
      ),
    ).toBe("https://www.zhiqiran.xyz/workspace/overview");
  });

  it("falls back when returnTo origin is not allowed", async () => {
    vi.doMock("@/server/core/env", () => ({
      getAllowedReturnToOrigins: () => ["https://www.zhiqiran.xyz"],
    }));

    const { resolveSafeReturnTo } = await import("@/server/auth/redirect");
    const request = new Request("https://auth.zhiqiran.xyz/login");

    expect(resolveSafeReturnTo(request, "https://evil.example.com/phish")).toBe(
      "https://www.zhiqiran.xyz/",
    );
  });

  it("uses fallbackPath when returnTo is empty", async () => {
    vi.doMock("@/server/core/env", () => ({
      getAllowedReturnToOrigins: () => ["https://www.zhiqiran.xyz"],
    }));

    const { resolveSafeReturnTo } = await import("@/server/auth/redirect");
    const request = new Request("https://auth.zhiqiran.xyz/login");

    expect(resolveSafeReturnTo(request, undefined, "/login")).toBe(
      "https://www.zhiqiran.xyz/login",
    );
  });
});
