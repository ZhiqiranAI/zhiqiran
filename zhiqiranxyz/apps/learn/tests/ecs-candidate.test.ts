import { afterEach, describe, expect, it, vi } from "vitest";
import { readConfig } from "../src/server/auth.server";
import { createEcsStsFileSource } from "../src/server/platform/objects.server";
import { createRuntime } from "../src/server/runtime.server";

const io = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("node:fs/promises", async (original) => ({
  ...(await original<typeof import("node:fs/promises")>()),
  open: io.open,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  io.open.mockReset();
});

describe("ECS first-batch runtime", () => {
  it("rejects the management loader, list, page, and write when preview is disabled", async () => {
    const config = readConfig({ LEARN_DOCUMENT_PREVIEW: "disabled" });
    const database = vi.fn(async () => { throw new Error("unexpected database"); });
    const runtime = createRuntime(config, undefined, undefined, database);
    const base = config.origin + "/api/manage/courses/s1/file-reviews";
    for (const [url, method] of [[base, "GET"], [base, "POST"], [base + "/old/pages/1", "GET"]]) {
      const result = await runtime.api(new Request(url, { method }));
      expect(result.status).toBe(404);
      expect(result.headers.get("Cache-Control")).toContain("no-store");
    }
    await expect(runtime.fileReviewManagement(new Request(base), "s1"))
      .rejects.toMatchObject({ code: "FILE_REVIEW_DISABLED", status: 404 });
    expect(database).not.toHaveBeenCalled();
  });

  it("reloads rotated STS and rejects expired or broadly readable files", async () => {
    vi.stubEnv("LEARN_ADAPTER_MODE", "real");
    const source = createEcsStsFileSource("real", "/run/learn/oss/credentials.json");
    const stat = vi.fn().mockResolvedValue({ uid: process.getuid?.(), mode: 0o600, size: 256, isFile: () => true });
    const readFile = vi.fn();
    const close = vi.fn();
    io.open.mockResolvedValue({ stat, readFile, close });
    const token = (securityToken: string, ttl: number) => JSON.stringify({
      accessKeyId: "fake-id", accessKeySecret: "fake-secret", securityToken,
      expiresAt: new Date(Date.now() + ttl).toISOString(),
    });
    readFile.mockResolvedValueOnce(token("first", 60000)).mockResolvedValueOnce(token("rotated", 60000))
      .mockResolvedValueOnce(token("expired", -1000));
    await expect(source.getCredential()).resolves.toMatchObject({ securityToken: "first" });
    await expect(source.getCredential()).resolves.toMatchObject({ securityToken: "rotated" });
    await expect(source.getCredential()).rejects.toMatchObject({ code: "CREDENTIALS_UNAVAILABLE" });
    stat.mockResolvedValueOnce({ uid: process.getuid?.(), mode: 0o644, size: 256, isFile: () => true });
    await expect(source.getCredential()).rejects.toMatchObject({ code: "CREDENTIALS_UNAVAILABLE" });
    expect(close).toHaveBeenCalledTimes(4);
    expect(() => createEcsStsFileSource("fixture", "/run/learn/oss/credentials.json")).toThrow();
  });
});
