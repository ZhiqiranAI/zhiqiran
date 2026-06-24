import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ENV_KEYS = [
  "NEXT_PUBLIC_CLOUDBASE_URL",
  "NEXT_PUBLIC_CLOUDBASE_ANON_KEY",
  "CLOUDBASE_SERVICE_ROLE_KEY",
  "EDGEONE_ASSET_DOMAIN",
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

  it("reports cloudbase and edgeone readiness", async () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDBASE_URL", "https://example.cloudbase.local");
    vi.stubEnv("NEXT_PUBLIC_CLOUDBASE_ANON_KEY", "anon-key");
    vi.stubEnv("CLOUDBASE_SERVICE_ROLE_KEY", "service-role");
    vi.stubEnv("EDGEONE_ASSET_DOMAIN", "assets.example.com");

    const { validatePlatformEnv, validateEdgeOneDeliveryEnv } = await import(
      "../env"
    );

    expect(validatePlatformEnv()).toEqual({
      cloudbasePublicConfigured: true,
      cloudbaseServerConfigured: true,
      edgeoneConfigured: true,
      alertingConfigured: false,
    });
    expect(validateEdgeOneDeliveryEnv()).toEqual({
      ok: true,
      stage: "prod",
      assetDomain: "https://assets.example.com",
    });
  });

  it("returns error payload when edgeone env is incomplete", async () => {
    const { validateEdgeOneDeliveryEnv } = await import("../env");

    expect(validateEdgeOneDeliveryEnv("prod")).toEqual({
      ok: false,
      stage: "prod",
      error: "缺少 EdgeOne 资源分发配置，请补充 EDGEONE_ASSET_DOMAIN 或业务主域名相关环境变量。",
    });
  });
});
