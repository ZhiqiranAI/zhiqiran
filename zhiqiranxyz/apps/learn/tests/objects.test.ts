import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { Readable, PassThrough } from "node:stream";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  OssAdapterDependencies,
  OssDataClient,
} from "@zhiqiran/platform/node-entry";
import {
  createEcsDevelopmentObjectAdapter,
  createEcsDevelopmentStsSource,
  createPrivateObjectAdapter,
  createSaeOidcSource,
} from "../src/server/platform/objects.server";
import { createLearnServices } from "../src/server/services.server";
import {
  createAuthAdapter,
  createFixtureAuthority,
  readConfig,
} from "../src/server/auth.server";
import { fixture, reset, person, request, personal } from "./platform-fixture";

const config = {
  provider: "aliyun_oss",
  bucket: "learn-fixture",
  region: "oss-cn-hangzhou",
  endpoint: "https://oss-cn-hangzhou.aliyuncs.com",
  rootPrefix: "learn/dev/",
} as const;
type Options = Parameters<
  NonNullable<OssAdapterDependencies["createClient"]>
>[0];
function setup(overrides: Partial<OssDataClient> = {}) {
  const res = {
    status: 200,
    headers: {
      "content-length": "5",
      "content-type": "text/plain",
      etag: "not-a-sha256",
    },
  };
  const getCredential = vi.fn(async () => ({
    accessKeyId: "fixture-id",
    accessKeySecret: "fixture-secret",
    securityToken: "fixture-token",
  }));
  const source = createSaeOidcSource(
    {
      mode: "fixture",
      roleArn: "fixture-role",
      oidcProviderArn: "fixture-provider",
      tokenFile: "/fixture/not-read",
      sessionName: "learn-worker",
    },
    async () => ({ getCredential }),
  );
  const client = {
    head: vi.fn(async () => ({ res })),
    getStream: vi.fn(async () => ({
      res,
      stream: Readable.from([Buffer.from("hello")]),
    })),
    putStream: vi.fn(async (_key: string, stream: Readable) => {
      for await (const _ of stream) {
        /* consume */
      }
      return { res };
    }),
    delete: vi.fn(async () => ({ res })),
    abortMultipartUpload: vi.fn(async () => ({ res })),
    ...overrides,
  } as unknown as OssDataClient;
  const options: Options[] = [];
  const createClient = vi.fn((o: Options) => {
    options.push(o);
    return client;
  });
  return {
    getCredential,
    source,
    client,
    options,
    createClient,
    storage: () => createPrivateObjectAdapter(config, source, { createClient }),
  };
}
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
});

it("constructs without SDK I/O and refreshes only from the explicitly selected role provider", async () => {
  const t = setup();
  const store = await t.storage();
  expect(t.getCredential).not.toHaveBeenCalled();
  expect(t.createClient).not.toHaveBeenCalled();
  const metadata = await store.headObject(store.keyFor("objects/private.txt"));
  expect(metadata.etag).toBe("not-a-sha256");
  expect(t.options[0]).toMatchObject({
    secure: true,
    cname: false,
    stsToken: "fixture-token",
    refreshSTSTokenInterval: 0,
  });
  t.getCredential.mockResolvedValueOnce({
    accessKeyId: "new-id",
    accessKeySecret: "new-secret",
    securityToken: "new-token",
  });
  expect(await t.options[0].refreshSTSToken!()).toMatchObject({
    stsToken: "new-token",
  });
  expect(t.getCredential).toHaveBeenCalledTimes(2);
});
it("accepts the rotating STS file only for the fixed development origin and role", async () => {
  const directory = await mkdtemp(join(tmpdir(), "learn-dev-sts-"));
  const roleArn = "acs:ram::1234567890123456:role/zhiqiran-learn-ecs-development";
  const credentialFile = join(directory, "sts.json");
  const options = { origin: "https://learn-dev.zhiqiran.xyz", roleArn, credentialFile };
  const save = (sessionArn: string, validFor: number, token: string) => writeFile(
    credentialFile,
    JSON.stringify({
      AssumedRoleUser: { Arn: sessionArn },
      Credentials: {
        AccessKeyId: "test-id",
        AccessKeySecret: "test-secret",
        SecurityToken: token,
        Expiration: new Date(Date.now() + validFor).toISOString(),
      },
    }),
  );
  const sessionArn = roleArn + "/learn-ecs-development";
  try {
    vi.stubEnv("LEARN_ADAPTER_MODE", "fixture");
    expect(() => createEcsDevelopmentStsSource(options)).toThrow("REAL_CREDENTIALS_DISABLED");
    vi.stubEnv("LEARN_ADAPTER_MODE", "real");
    expect(() => createEcsDevelopmentStsSource({ ...options, origin: "https://learn.zhiqiran.xyz" }))
      .toThrow("CREDENTIAL_CONFIG_INVALID");
    const source = createEcsDevelopmentStsSource(options);
    await expect(source.getCredential()).rejects.toThrow("CREDENTIALS_UNAVAILABLE");
    await save(sessionArn, 900_000, "first-token");
    await expect(source.getCredential()).resolves.toMatchObject({ securityToken: "first-token" });
    await save(sessionArn, 900_000, "rotated-token");
    await expect(source.getCredential()).resolves.toMatchObject({ securityToken: "rotated-token" });
    await save(sessionArn, 0, "expired-token");
    await expect(source.getCredential()).rejects.toThrow("CREDENTIALS_UNAVAILABLE");
    await save(roleArn + "/other", 900_000, "foreign-token");
    await expect(source.getCredential()).rejects.toThrow("CREDENTIALS_UNAVAILABLE");
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it("maps development object I/O into its private prefix and rejects escape paths", async () => {
  const t = setup();
  const store = await createEcsDevelopmentObjectAdapter(config, t.source, {
    createClient: t.createClient,
  });
  const key = "learn/objects/private.txt";
  await store.headObject(key);
  const file = await store.getObjectStream(key, { range: "bytes=0-4" });
  for await (const _ of file.stream) { /* consume */ }
  await store.putObject(key, Buffer.from("hello"), { contentType: "text/plain", maxBytes: 5 });
  await store.deleteObject(key);
  const physical = "learn/ecs-development/objects/private.txt";
  for (const action of [t.client.head, t.client.getStream, t.client.putStream, t.client.delete])
    expect(vi.mocked(action).mock.calls[0][0]).toBe(physical);
  await expect(store.headObject("platform-delivery/desired.json")).rejects.toThrow("OBJECT_UNAVAILABLE");
  await expect(store.headObject("learn/../private.txt")).rejects.toThrow("OSS_INVALID_KEY");
  expect(t.client.head).toHaveBeenCalledTimes(1);
});

it("does not fall back to env/static credentials after role provider failure and can recover on a later request", async () => {
  const t = setup();
  t.getCredential.mockRejectedValueOnce(new Error("sensitive endpoint/secret"));
  const store = await t.storage();
  await expect(
    store.headObject(store.keyFor("objects/private.txt")),
  ).rejects.toMatchObject({ code: "OSS_REQUEST_FAILED" });
  expect(t.createClient).not.toHaveBeenCalled();
  await store.headObject(store.keyFor("objects/private.txt"));
  expect(t.createClient).toHaveBeenCalledTimes(1);
  expect(() =>
    createSaeOidcSource({
      mode: "fixture",
      roleArn: "role",
      oidcProviderArn: "provider",
      tokenFile: "/not-read",
      sessionName: "worker",
    }),
  ).toThrow("REAL_CREDENTIALS_DISABLED");
});
it("maps SDK errors without exposing storage URLs or STS material", async () => {
  const t = setup({
    getStream: async () => {
      throw Object.assign(new Error("https://signed.invalid?token=secret"), {
        code: "AccessDenied",
      });
    },
  });
  const store = await t.storage();
  await expect(
    store.getObjectStream(store.keyFor("objects/private.txt")),
  ).rejects.toMatchObject({
    message: "OSS get failed (OSS_ACCESS_DENIED)",
    code: "OSS_ACCESS_DENIED",
  });
  const services = createLearnServices(f.db, async () => person(), store);
  await expect(
    services.readPrivateObject(request, {
      kind: "object",
      resourceId: "personal-file",
      action: "read",
      context: personal,
    }),
  ).rejects.toMatchObject({ code: "OSS_ACCESS_DENIED" });
});
it("hashes uploads, forces private immutable writes and does not confuse ETag with content SHA-256", async () => {
  const t = setup();
  const store = await t.storage();
  const data = await store.putObject(
    store.keyFor("objects/new.txt"),
    Buffer.from("hello"),
    { contentType: "text/plain", maxBytes: 5 },
  );
  expect(data.sha256).toBe(createHash("sha256").update("hello").digest("hex"));
  expect(data.etag).not.toBe(data.sha256);
  expect(vi.mocked(t.client.putStream).mock.calls[0][2]).toMatchObject({
    headers: {
      "x-oss-object-acl": "private",
      "x-oss-forbid-overwrite": "true",
    },
  });
  await expect(
    store.putObject(store.keyFor("objects/large.txt"), Buffer.from("hello"), {
      contentType: "text/plain",
      maxBytes: 4,
    }),
  ).rejects.toMatchObject({ code: "OSS_TOO_LARGE" });
  await expect(
    store.headObject("tool/objects/foreign.txt"),
  ).rejects.toMatchObject({ code: "OSS_INVALID_KEY" });
});
it("composes current central identity, authoritative SQL and private object transport; revocation stops the next read before SDK I/O", async () => {
  const t = setup();
  const store = await t.storage();
  const authority = createFixtureAuthority();
  const auth = createAuthAdapter(readConfig({}), authority.transport);
  const token = authority.login("u1");
  const own = new Request(request.url, {
    headers: { cookie: "zr_xyz_session=" + token },
  });
  const services = createLearnServices(f.db, (r) => auth.session(r), store);
  const input = {
    kind: "object",
    resourceId: "personal-file",
    action: "read",
    context: { kind: "personal" },
  } as const;
  const stream = await services.readPrivateObject(own, input, {
    range: "bytes=0-4",
  });
  let text = "";
  for await (const chunk of stream.stream) text += chunk.toString();
  expect(text).toBe("hello");
  expect(vi.mocked(t.client.getStream).mock.calls[0][1]).toMatchObject({
    headers: { Range: "bytes=0-4" },
  });
  expect(
    await services.learner.authorizeAndRead(own, input),
  ).not.toHaveProperty("objectKey");
  authority.revoke(token);
  await expect(services.readPrivateObject(own, input)).rejects.toMatchObject({
    code: "AUTH_REQUIRED",
  });
  expect(t.client.getStream).toHaveBeenCalledTimes(1);
});
it("denies deleted/wrong-owner/hash-mismatched private objects before obtaining credentials", async () => {
  const t = setup();
  const store = await t.storage();
  const services = createLearnServices(f.db, async () => person(), store);
  const input = {
    kind: "object",
    resourceId: "personal-file",
    action: "read",
    context: personal,
  } as const;
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='deleted' WHERE owner_scope='personal'",
  );
  await expect(
    services.readPrivateObject(request, input),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(t.getCredential).not.toHaveBeenCalled();
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='ready',sha256=repeat('c',64) WHERE owner_scope='personal'",
  );
  await expect(
    services.headPrivateObject(request, input),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(t.createClient).not.toHaveBeenCalled();
});
it("rejects unapproved original-file preview/read and multi-range requests", async () => {
  const t = setup();
  const store = await t.storage();
  const services = createLearnServices(f.db, async () => person(), store);
  for (const action of ["read", "preview"] as const)
    await expect(
      services.readPrivateObject(request, {
        kind: "object",
        resourceId: "course-file",
        action,
        context: { kind: "self_paced", enrollmentId: "e1" },
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    store.getObjectStream(store.keyFor("objects/private.txt"), {
      range: "bytes=0-1,3-4",
    }),
  ).rejects.toMatchObject({ code: "OSS_INVALID_RANGE" });
  expect(t.client.getStream).not.toHaveBeenCalled();
});
it("propagates cancellation to the upstream private object stream", async () => {
  const upstream = new PassThrough();
  const t = setup({
    getStream: async () => ({
      res: { status: 200, headers: {} },
      stream: upstream,
    }),
  } as Partial<OssDataClient>);
  const store = await t.storage();
  const abort = new AbortController();
  const result = await store.getObjectStream(
    store.keyFor("objects/private.txt"),
    { signal: abort.signal },
  );
  const error = new Promise<Error>((resolve) =>
    result.stream.once("error", resolve),
  );
  const closed = new Promise((resolve) => result.stream.once("close", resolve));
  abort.abort();
  expect((await error) as Error).toMatchObject({ code: "OSS_ABORTED" });
  await closed;
  expect(upstream.destroyed).toBe(true);
});
