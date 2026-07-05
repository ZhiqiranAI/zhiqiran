import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

declare const process: {
  env: Record<string, string | undefined>;
};

const ENV_KEYS = [
  "AUTH_API_BASE_URL",
  "AUTH_SESSION_SECRET",
  "ASSET_PUBLIC_BASE_URL",
] as const;

describe("@zhiqiran/validation env", () => {
  beforeEach(() => {
    vi.resetModules();
    for (const key of ENV_KEYS) {
      delete process.env[key];
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reports auth and asset delivery readiness", async () => {
    vi.stubEnv("AUTH_API_BASE_URL", "https://auth.example.com");
    vi.stubEnv("AUTH_SESSION_SECRET", "session-secret");
    vi.stubEnv("ASSET_PUBLIC_BASE_URL", "assets.example.com");

    const { validatePlatformEnv, validateDeliveryEnv } = await import(
      "../env"
    );

    expect(validatePlatformEnv()).toEqual({
      authPublicConfigured: true,
      authServerConfigured: true,
      assetDeliveryConfigured: true,
      alertingConfigured: false,
    });
    expect(validateDeliveryEnv()).toEqual({
      ok: true,
      stage: "prod",
      assetDomain: "https://assets.example.com",
    });
  });

  it("returns error payload when asset delivery env is incomplete", async () => {
    const { validateDeliveryEnv } = await import("../env");

    expect(validateDeliveryEnv("prod")).toEqual({
      ok: false,
      stage: "prod",
      error: "缺少资源分发配置，请补充 ASSET_PUBLIC_BASE_URL 或业务主域名相关环境变量。",
    });
  });
});
