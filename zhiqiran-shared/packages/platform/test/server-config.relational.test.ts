import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  vi.resetModules();
});

describe("platform relational server config", () => {
  it("reads CloudBase relational config from neutral environment variables", async () => {
    process.env.DB_PROVIDER = "cloudbase_pg";
    process.env.PLATFORM_ENV_ID = "cloudbase-test-123";
    process.env.PLATFORM_REGION = "ap-shanghai";
    process.env.PLATFORM_API_KEY = "server-api-key";
    process.env.PLATFORM_REQUEST_TIMEOUT_MS = "20000";

    const { requirePlatformRelationalServerConfig } = await import("../server-config");
    const config = requirePlatformRelationalServerConfig();

    expect(config).toMatchObject({
      provider: "cloudbase_pg",
      envId: "cloudbase-test-123",
      region: "ap-shanghai",
      apiKey: "server-api-key",
      timeoutMs: 20000,
    });
  });

  it("falls back to official CloudBase/Tencent credentials when neutral vars are absent", async () => {
    process.env.DB_PROVIDER = "cloudbase_pg_sdk";
    process.env.CLOUDBASE_ENV_ID = "cloudbase-test-234";
    process.env.CLOUDBASE_APIKEY = "apikey-1";
    process.env.TENCENTCLOUD_SECRETID = "sid";
    process.env.TENCENTCLOUD_SECRETKEY = "skey";

    const { requirePlatformRelationalServerConfig } = await import("../server-config");
    const config = requirePlatformRelationalServerConfig();

    expect(config).toMatchObject({
      provider: "cloudbase_pg_sdk",
      envId: "cloudbase-test-234",
      apiKey: "apikey-1",
      secretId: "sid",
      secretKey: "skey",
    });
  });
});
