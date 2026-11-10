import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { cloud } from "./i01-cloud";
import { createPrivateObjectAdapter } from "../../src/server/platform/objects.server";
import type { OssDataClient } from "@zhiqiran/platform/node-entry";
import { Readable } from "node:stream";

const hash = (input: string) => createHash("sha256").update(input).digest("hex");

it("L1I01-OSS-01 serves exact private HEAD, GET and Range and rejects anonymous and foreign reads", () => {
  const c = cloud();
  c.completed("read");
  c.request("seed", "ownership", { key: c.canary, status: 200, own: true });
  c.request("read", "private-head", { key: c.fixture, status: 200, contentLength: "27", bytes: 0, own: true });
  c.request("read", "private-get", { key: c.fixture, status: 200, bytes: 27,
    sha256: hash("L1-I01 private OSS fixture\n"), own: true, versioned: false });
  c.request("read", "private-range", { key: c.fixture, status: 206, contentRange: "bytes 0-5/27",
    bytes: 6, sha256: hash("L1-I01") });
  c.request("read", "foreign-key", { key: c.canary, status: 403, code: "AccessDenied" });
  c.request("read", "anonymous", { key: c.fixture, status: 403, code: "AccessDenied" });
  c.request("read", "revoked-read", { key: c.fixture, status: 403, code: "AccessDenied" });
});

it("L1I01-OSS-02 fences writes and confirms canceled and aborted uploads leave no deliverable", () => {
  const c = cloud();
  c.completed("seed");
  for (const key of [c.fixture, c.canary, c.cancel, c.multipart])
    c.request("seed", "preexisting", { key, status: 404 });
  for (const key of [c.fixture, c.canary])
    c.request("seed", "put", { key, status: 200, versioned: false });
  c.request("seed", "multipart-part", { key: c.multipart, status: 200 });
  for (const [name, key] of [["cancel", c.cancel], ["multipart", c.multipart]]) {
    c.request("seed", name + "-init", { key, status: 200 });
    c.request("seed", name + "-abort", { key, status: 204 });
    c.request("seed", name + "-gone", { key, status: 404, code: "NoSuchUpload" });
    c.request("seed", name + "-absent", { key, status: 404 });
  }
  expect(c.events.filter((e) => e.key).every((e) =>
    [c.fixture, c.canary, c.cancel, c.multipart].includes(e.key!))).toBe(true);
});

it("L1I01-OSS-03 rejects token and permission failures without bytes or a public redirect", async () => {
  const c = cloud();
  c.completed("read");
  const invalid = c.request("read", "invalid-token", { key: c.fixture, location: false });
  expect([400, 403]).toContain(invalid.status);
  expect(invalid.code).toMatch(/Token|AccessDenied/);
  const revoked = c.request("read", "revoked-read", { key: c.fixture, status: 403,
    code: "AccessDenied", location: false });
  expect(revoked.sha256).not.toBe(hash("L1-I01 private OSS fixture\n"));

  const data = Buffer.from("L1-I01 private OSS fixture\n");
  let offline = false;
  const client = { getStream: async () => {
    if (offline) throw Object.assign(new Error("https://fixture.invalid/private"), { code: "ETIMEDOUT" });
    return { res: { status: 200, headers: { "content-length": String(data.length) } },
      stream: Readable.from([data]) };
  } } as unknown as OssDataClient;
  const storage = await createPrivateObjectAdapter({
    provider: "aliyun_oss", bucket: "zhiqiranxyz", region: "oss-cn-shanghai",
    endpoint: "https://oss-cn-shanghai-internal.aliyuncs.com", rootPrefix: "learn/i01/",
  }, { id: "scoped-outage-injection", getCredential: async () => ({
    accessKeyId: "test-only", accessKeySecret: "test-only", securityToken: "test-only",
  }) }, { createClient: () => client });
  const first = await storage.getObjectStream(c.fixture);
  const chunks = [];
  for await (const chunk of first.stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks)).toEqual(data);
  offline = true;
  await expect(storage.getObjectStream(c.fixture)).rejects.toMatchObject({
    code: "OSS_REQUEST_FAILED", message: "OSS get failed (OSS_REQUEST_FAILED)",
  });
});

it("L1I01-OSS-04 deletes only run-owned exact keys and independently verifies absence", () => {
  const c = cloud();
  c.completed("cleanup");
  c.completed("verify");
  const cleanup = c.request("cleanup", "exchange", { role: "learn-i01-oss-ops", status: 200 });
  const verify = c.request("verify", "exchange", { role: "learn-i01-oss-ops", status: 200 });
  expect(verify.requestId).not.toBe(cleanup.requestId);
  for (const key of [c.fixture, c.canary]) {
    c.request("cleanup", "cleanup-ownership", { key, status: 200, own: true, versioned: false });
    c.request("cleanup", "cleanup-delete", { key, status: 204 });
  }
  expect(c.events.filter((e) => e.check === "cleanup-delete").map((e) => e.key).sort())
    .toEqual([c.fixture, c.canary].sort());
  for (const key of [c.fixture, c.canary, c.cancel, c.multipart])
    c.request("verify", "absence", { key, status: 404, code: "NoSuchKey" });
});
