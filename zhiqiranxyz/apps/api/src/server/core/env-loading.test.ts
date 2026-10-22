import { describe, expect, it } from "vitest";
import { applyXyzServerEnv } from "../../../../../scripts/server-env";

describe("xyz server environment loading", () => {
  it("loads DB and OSS keys only into the server target", () => {
    const target: Record<string, string | undefined> = {};
    const allowed = [
      "DB_PROVIDER",
      "DATABASE_URL",
      "DIRECT_DATABASE_URL",
      "FDE_STORAGE_PROVIDER",
      "FDE_OSS_BUCKET",
      "FDE_OSS_REGION",
      "FDE_OSS_ENDPOINT",
      "FDE_OSS_ROOT_PREFIX",
      "FDE_OSS_CREDENTIAL_MODE",
      "ALIBABA_CLOUD_ECS_METADATA",
      "ALIBABA_CLOUD_ACCESS_KEY_ID",
      "ALIBABA_CLOUD_ACCESS_KEY_SECRET",
      "ALIBABA_CLOUD_SECURITY_TOKEN",
    ];
    applyXyzServerEnv(
      Object.fromEntries([
        ...allowed.map((key) => [key, "fixture"]),
        ["VITE_OSS_SECRET", "hidden"],
        ["UNRELATED", "hidden"],
        ["ALIBABA_CLOUD_OTHER", "hidden"],
      ]),
      target,
    );
    expect(Object.keys(target).sort()).toEqual(allowed.sort());
  });
  it("preserves process environment precedence, including intentional empty values", () => {
    const target = { FDE_STORAGE_PROVIDER: "", FDE_OSS_BUCKET: "injected" };
    applyXyzServerEnv(
      { FDE_STORAGE_PROVIDER: "aliyun_oss", FDE_OSS_BUCKET: "from-file" },
      target,
    );
    expect(target).toEqual({
      FDE_STORAGE_PROVIDER: "",
      FDE_OSS_BUCKET: "injected",
    });
  });
});
