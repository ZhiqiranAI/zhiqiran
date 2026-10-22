import { createHash } from "node:crypto";
import { PassThrough, Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import OSS from "ali-oss";
import { getFdeOssConfig, requireFdeOssConfig } from "./oss-config";
import { createFdeOssStorage, type OssDataClient } from "./oss-node";

const env = {
  FDE_STORAGE_PROVIDER: "aliyun_oss",
  FDE_OSS_BUCKET: "fde-local-test",
  FDE_OSS_REGION: "oss-cn-hangzhou",
  FDE_OSS_ENDPOINT: "https://oss-cn-hangzhou.aliyuncs.com",
  FDE_OSS_ROOT_PREFIX: "fde/dev/",
  FDE_OSS_CREDENTIAL_MODE: "sts",
  ALIBABA_CLOUD_ACCESS_KEY_ID: "fixture-id",
  ALIBABA_CLOUD_ACCESS_KEY_SECRET: "fixture-secret",
  ALIBABA_CLOUD_SECURITY_TOKEN: "fixture-token",
};
const res = {
  status: 200,
  headers: {
    "content-length": "5",
    "content-type": "text/plain",
    etag: '"opaque-etag"',
  },
};
function fixture(overrides: Partial<OssDataClient> = {}) {
  const client = {
    putStream: vi.fn(async (_key: string, stream: Readable) => {
      for await (const _chunk of stream) {
        /* consume upload as the transport would */
      }
      return {
        res,
        url: "https://must-not-be-returned.example",
        name: "object",
      };
    }),
    head: vi.fn(async () => ({ res })),
    getStream: vi.fn(async () => ({
      res,
      stream: Readable.from([Buffer.from("hello")]),
    })),
    delete: vi.fn(async () => ({ res })),
    abortMultipartUpload: vi.fn(async () => ({ res })),
    ...overrides,
  } as unknown as OssDataClient;
  const createClient = vi.fn((_options: import("ali-oss").Options) => client);
  return {
    client,
    createClient,
    storage: createFdeOssStorage(requireFdeOssConfig(env), { createClient }),
  };
}

describe("FDE OSS server configuration", () => {
  it("is optional until explicitly enabled and requires enablement on use", () => {
    expect(getFdeOssConfig({})).toBeNull();
    expect(getFdeOssConfig({ FDE_STORAGE_PROVIDER: " " })).toBeNull();
    expect(() => requireFdeOssConfig({})).toThrow("FDE_STORAGE_PROVIDER");
  });
  it("parses explicit STS credentials and normalizes endpoint", () => {
    expect(requireFdeOssConfig(env)).toMatchObject({
      endpoint: env.FDE_OSS_ENDPOINT,
      credentials: { mode: "sts", securityToken: "fixture-token" },
    });
    expect(
      requireFdeOssConfig({
        ...env,
        FDE_OSS_ENDPOINT: "https://oss-cn-hangzhou-internal.aliyuncs.com/",
      }).endpoint,
    ).toBe("https://oss-cn-hangzhou-internal.aliyuncs.com");
  });
  it.each([
    ["FDE_STORAGE_PROVIDER", "other"],
    ["FDE_OSS_BUCKET", "a"],
    ["FDE_OSS_BUCKET", "Bad_Bucket"],
    ["FDE_OSS_REGION", "cn-hangzhou"],
    ["FDE_OSS_ENDPOINT", "http://oss-cn-hangzhou.aliyuncs.com"],
    ["FDE_OSS_ENDPOINT", "https://oss-cn-beijing.aliyuncs.com"],
    ["FDE_OSS_ENDPOINT", "https://example.com"],
    ["FDE_OSS_ENDPOINT", "https://user:secret@oss-cn-hangzhou.aliyuncs.com"],
    ["FDE_OSS_ENDPOINT", "https://oss-cn-hangzhou.aliyuncs.com/a?token=secret"],
    ["FDE_OSS_ENDPOINT", "https://oss-cn-hangzhou.aliyuncs.com:8443"],
    ["FDE_OSS_ROOT_PREFIX", "../"],
    ["FDE_OSS_ROOT_PREFIX", "fde//dev/"],
    ["FDE_OSS_ROOT_PREFIX", "/fde/"],
    ["FDE_OSS_ROOT_PREFIX", "fde/dev"],
    ["FDE_OSS_CREDENTIAL_MODE", "default"],
    ["ALIBABA_CLOUD_ACCESS_KEY_ID", ""],
    ["ALIBABA_CLOUD_ACCESS_KEY_SECRET", ""],
    ["ALIBABA_CLOUD_SECURITY_TOKEN", ""],
  ])("rejects invalid %s without exposing its value", (key, value) => {
    expect(() => requireFdeOssConfig({ ...env, [key]: value })).toThrow(key);
    try {
      requireFdeOssConfig({ ...env, [key]: value });
    } catch (error) {
      expect((error as Error).message).not.toContain("fixture-secret");
      expect((error as Error).message).not.toContain("token=secret");
    }
  });
  it("requires an explicit ECS role and excludes stray STS credentials", () => {
    const roleEnv = { ...env, FDE_OSS_CREDENTIAL_MODE: "ecs_ram_role" };
    expect(() => requireFdeOssConfig(roleEnv)).toThrow(
      "ALIBABA_CLOUD_ECS_METADATA",
    );
    expect(
      requireFdeOssConfig({
        ...roleEnv,
        ALIBABA_CLOUD_ECS_METADATA: "fde-role",
      }).credentials,
    ).toEqual({ mode: "ecs_ram_role", roleName: "fde-role" });
  });
});

describe("FDE OSS adapter (injected transport only; no cloud I/O)", () => {
  it("does no work on construction, maps STS and never enables automatic fallback", async () => {
    const { storage, createClient } = fixture();
    expect(createClient).not.toHaveBeenCalled();
    await storage.headObject(storage.keyFor("objects/file.pdf"));
    expect(createClient).toHaveBeenCalledOnce();
    expect(createClient.mock.calls[0]?.[0]).toMatchObject({
      secure: true,
      cname: false,
      stsToken: "fixture-token",
      accessKeyId: "fixture-id",
      accessKeySecret: "fixture-secret",
      bucket: "fde-local-test",
    });
    expect(createClient.mock.calls[0]?.[0]).not.toHaveProperty(
      "refreshSTSToken",
    );
  });
  it("refreshes credentials only from the selected ECS role", async () => {
    const { client } = fixture();
    const getCredential = vi
      .fn()
      .mockResolvedValueOnce({
        accessKeyId: "one",
        accessKeySecret: "s1",
        securityToken: "t1",
      })
      .mockResolvedValueOnce({
        accessKeyId: "two",
        accessKeySecret: "s2",
        securityToken: "t2",
      });
    const createRoleCredentials = vi.fn(() => ({ getCredential }));
    const createClient = vi.fn((_options: import("ali-oss").Options) => client);
    const storage = createFdeOssStorage(
      requireFdeOssConfig({
        ...env,
        FDE_OSS_CREDENTIAL_MODE: "ecs_ram_role",
        ALIBABA_CLOUD_ECS_METADATA: "fde-role",
      }),
      { createRoleCredentials, createClient },
    );
    expect(createRoleCredentials).not.toHaveBeenCalled();
    await storage.headObject(storage.keyFor("objects/a"));
    expect(createRoleCredentials).toHaveBeenCalledWith("fde-role");
    expect(createClient.mock.calls[0][0].refreshSTSTokenInterval).toBe(0);
    expect(await createClient.mock.calls[0][0].refreshSTSToken!()).toEqual({
      accessKeyId: "two",
      accessKeySecret: "s2",
      stsToken: "t2",
    });
  });
  it("does not fall back to environment STS on role failure", async () => {
    const createClient = vi.fn();
    const storage = createFdeOssStorage(
      requireFdeOssConfig({
        ...env,
        FDE_OSS_CREDENTIAL_MODE: "ecs_ram_role",
        ALIBABA_CLOUD_ECS_METADATA: "fde-role",
      }),
      {
        createClient,
        createRoleCredentials: () => ({
          getCredential: async () => {
            throw new Error("fixture-secret URL");
          },
        }),
      },
    );
    await expect(storage.headObject(storage.keyFor("a"))).rejects.toMatchObject(
      {
        code: "OSS_REQUEST_FAILED",
        message: "OSS credentials failed (OSS_REQUEST_FAILED)",
      },
    );
    expect(createClient).not.toHaveBeenCalled();
  });
  it.each([
    "../x",
    "/root",
    "a//b",
    "a/../b",
    "https://example.com",
    "x?token=s",
    "a\\b",
  ])("rejects unsafe relative key %s before contacting transport", (key) => {
    const { storage, createClient } = fixture();
    expect(() => storage.keyFor(key)).toThrow("OSS_INVALID_KEY");
    expect(createClient).not.toHaveBeenCalled();
  });
  it("enforces prefix across every operation", async () => {
    const { storage, createClient } = fixture();
    await expect(storage.headObject("fde/prod/x")).rejects.toMatchObject({
      code: "OSS_INVALID_KEY",
    });
    await expect(storage.getObjectStream("other/x")).rejects.toMatchObject({
      code: "OSS_INVALID_KEY",
    });
    await expect(storage.deleteObject("other/x")).rejects.toMatchObject({
      code: "OSS_INVALID_KEY",
    });
    await expect(
      storage.abortMultipartUpload("other/x", "upload-id"),
    ).rejects.toMatchObject({ code: "OSS_INVALID_KEY" });
    await expect(
      storage.putObject("other/x", Buffer.from("x"), {
        contentType: "text/plain",
        maxBytes: 9,
      }),
    ).rejects.toMatchObject({ code: "OSS_INVALID_KEY" });
    expect(createClient).not.toHaveBeenCalled();
  });
  it("streams uploads, computes SHA-256/size, enforces private immutable writes and strips SDK URL", async () => {
    const { storage, client } = fixture();
    const result = await storage.putObject(
      storage.keyFor("objects/a"),
      Readable.from([Buffer.from("hel"), Buffer.from("lo")]),
      { contentType: "text/plain", maxBytes: 5 },
    );
    expect(result).toEqual({
      provider: "aliyun_oss",
      bucket: "fde-local-test",
      key: "fde/dev/objects/a",
      size: 5,
      sha256: createHash("sha256").update("hello").digest("hex"),
      etag: '"opaque-etag"',
    });
    expect(client.putStream).toHaveBeenCalledWith(
      "fde/dev/objects/a",
      expect.any(Readable),
      expect.objectContaining({
        headers: {
          "Content-Type": "text/plain",
          "x-oss-object-acl": "private",
          "x-oss-forbid-overwrite": "true",
        },
      }),
    );
    expect(result).not.toHaveProperty("url");
  });
  it("cancels an in-progress upload and closes its source", async () => {
    const { storage } = fixture();
    const source = new PassThrough();
    const controller = new AbortController();
    const uploading = storage.putObject(storage.keyFor("staging/a"), source, {
      contentType: "text/plain",
      maxBytes: 100,
      signal: controller.signal,
    });
    source.write(Buffer.from("hello"));
    await new Promise<void>((resolve) => setImmediate(resolve));
    controller.abort();
    await expect(uploading).rejects.toMatchObject({ code: "OSS_ABORTED" });
    expect(source.destroyed).toBe(true);
  });
  it("closes upstream when the download consumer disconnects", async () => {
    const upstream = new PassThrough();
    const { storage } = fixture({
      getStream: vi.fn(async () => ({ res, stream: upstream })),
    });
    const result = await storage.getObjectStream(storage.keyFor("a"));
    result.stream.destroy();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(upstream.destroyed).toBe(true);
  });
  it("closes a late SDK response after cancellation while awaiting headers", async () => {
    const upstream = new PassThrough();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { storage } = fixture({
      getStream: vi.fn(async () => {
        await ready;
        return { res, stream: upstream };
      }),
    });
    const controller = new AbortController();
    const download = storage.getObjectStream(storage.keyFor("a"), {
      signal: controller.signal,
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    controller.abort();
    release();
    await expect(download).rejects.toMatchObject({ code: "OSS_ABORTED" });
    expect(upstream.destroyed).toBe(true);
  });
  it("shapes a native SDK streaming request without using its network transport", async () => {
    let captured: { headers: Record<string, string>; mime: string } | undefined;
    const storage = createFdeOssStorage(requireFdeOssConfig(env), {
      createClient(options) {
        const sdk = new OSS(options);
        Object.defineProperty(sdk, "request", {
          value: async (params: {
            stream: Readable;
            headers: Record<string, string>;
            mime: string;
          }) => {
            captured = params;
            for await (const _chunk of params.stream) {
              /* replace HTTP transport locally */
            }
            return {
              res,
              status: 200,
              headers: res.headers,
              data: Buffer.alloc(0),
            };
          },
        });
        return sdk;
      },
    });
    const result = await storage.putObject(
      storage.keyFor("objects/native.pdf"),
      Buffer.from("hello"),
      { contentType: "application/pdf", maxBytes: 5 },
    );
    expect(result.size).toBe(5);
    expect(captured?.mime).toBe("application/pdf");
    expect(captured?.headers).toMatchObject({
      "x-oss-object-acl": "private",
      "x-oss-forbid-overwrite": "true",
    });
  });
  it("enforces buffer and streamed upload limits", async () => {
    const { storage, createClient } = fixture();
    await expect(
      storage.putObject(storage.keyFor("a"), Buffer.from("large"), {
        contentType: "text/plain",
        maxBytes: 1,
      }),
    ).rejects.toMatchObject({ code: "OSS_TOO_LARGE" });
    expect(createClient).not.toHaveBeenCalled();
    await expect(
      storage.putObject(
        storage.keyFor("b"),
        Readable.from([Buffer.from("large")]),
        { contentType: "text/plain", maxBytes: 1 },
      ),
    ).rejects.toMatchObject({ code: "OSS_TOO_LARGE" });
  });
  it("rejects invalid MIME/limits and pre-cancelled uploads", async () => {
    const { storage, createClient } = fixture();
    const key = storage.keyFor("a");
    await expect(
      storage.putObject(key, Buffer.from("x"), {
        contentType: "text/plain\r\nx: y",
        maxBytes: 5,
      }),
    ).rejects.toMatchObject({ code: "OSS_INVALID_UPLOAD" });
    await expect(
      storage.putObject(key, Buffer.from("x"), {
        contentType: "text/plain",
        maxBytes: -1,
      }),
    ).rejects.toMatchObject({ code: "OSS_INVALID_UPLOAD" });
    await expect(
      storage.putObject(key, Buffer.from("x"), {
        contentType: "text/plain",
        maxBytes: 5,
        signal: AbortSignal.abort(),
      }),
    ).rejects.toMatchObject({ code: "OSS_ABORTED" });
    expect(createClient).not.toHaveBeenCalled();
  });
  it.each(["bytes=0-4", "bytes=1-", "bytes=-5"])(
    "forwards single range %s and selected metadata",
    async (range) => {
      const { storage, client } = fixture();
      expect(await storage.headObject(storage.keyFor("a"))).toEqual({
        status: 200,
        size: 5,
        contentType: "text/plain",
        contentRange: null,
        etag: '"opaque-etag"',
      });
      const result = await storage.getObjectStream(storage.keyFor("a"), {
        range,
      });
      expect(client.getStream).toHaveBeenCalledWith("fde/dev/a", {
        headers: { Range: range },
      });
      const chunks = [];
      for await (const chunk of result.stream) chunks.push(chunk);
      expect(Buffer.concat(chunks).toString()).toBe("hello");
    },
  );
  it.each([
    "bytes=",
    "bytes=-0",
    "bytes=4-2",
    "bytes=0-1,3-4",
    "bytes=9007199254740992-",
    "invalid",
  ])("rejects invalid range %s", async (range) => {
    const { storage, createClient } = fixture();
    await expect(
      storage.getObjectStream(storage.keyFor("a"), { range }),
    ).rejects.toMatchObject({ code: "OSS_INVALID_RANGE" });
    expect(createClient).not.toHaveBeenCalled();
  });
  it("closes the upstream download on cancellation", async () => {
    const upstream = new PassThrough();
    const { storage } = fixture({
      getStream: vi.fn(async () => ({ res, stream: upstream })),
    });
    const controller = new AbortController();
    const result = await storage.getObjectStream(storage.keyFor("a"), {
      signal: controller.signal,
    });
    const reading = (async () => {
      for await (const _chunk of result.stream) {
        /* drain */
      }
    })();
    controller.abort();
    await expect(reading).rejects.toMatchObject({ code: "OSS_ABORTED" });
    expect(upstream.destroyed).toBe(true);
  });
  it("sanitizes asynchronous upstream failures", async () => {
    const upstream = new PassThrough();
    const { storage } = fixture({
      getStream: vi.fn(async () => ({ res, stream: upstream })),
    });
    const result = await storage.getObjectStream(storage.keyFor("a"));
    const reading = (async () => {
      for await (const _chunk of result.stream) {
        /* drain */
      }
    })();
    upstream.destroy(new Error("fixture-secret signed-url"));
    await expect(reading).rejects.toMatchObject({
      message: "OSS get failed (OSS_REQUEST_FAILED)",
    });
  });
  it("performs scoped deletion and abort without exposing admin operations", async () => {
    const { storage, client } = fixture();
    await storage.deleteObject(storage.keyFor("objects/a"));
    await storage.abortMultipartUpload(
      storage.keyFor("staging/a"),
      "upload-id",
    );
    expect(client.delete).toHaveBeenCalledWith("fde/dev/objects/a");
    expect(client.abortMultipartUpload).toHaveBeenCalledWith(
      "fde/dev/staging/a",
      "upload-id",
    );
    await expect(
      storage.abortMultipartUpload(storage.keyFor("a"), "bad?id"),
    ).rejects.toMatchObject({ code: "OSS_INVALID_UPLOAD_ID" });
    expect(storage).not.toHaveProperty("signatureUrl");
    expect(storage).not.toHaveProperty("putBucketACL");
  });
  it.each([
    ["SecurityTokenExpired", "OSS_CREDENTIALS_INVALID"],
    ["AccessDenied", "OSS_ACCESS_DENIED"],
    ["NoSuchKey", "OSS_NOT_FOUND"],
    ["Unknown", "OSS_REQUEST_FAILED"],
  ])("sanitizes SDK failure %s", async (code, expected) => {
    const { storage } = fixture({
      head: vi.fn(async () => {
        throw Object.assign(new Error("fixture-secret signed-url"), { code });
      }),
    });
    await expect(storage.headObject(storage.keyFor("a"))).rejects.toMatchObject(
      { code: expected, message: `OSS head failed (${expected})` },
    );
  });
});
