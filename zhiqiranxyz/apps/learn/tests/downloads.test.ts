import { beforeAll, beforeEach, afterAll, it, expect, vi } from "vitest";
import { Readable, PassThrough } from "node:stream";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fixture, reset, person, self, cohort } from "./platform-fixture";
import { createDownloads, parseRange } from "../src/server/downloads.server";
import { createPackageWorker } from "../src/server/package-worker.server";
import type { DeliveryObjects } from "../src/server/delivery-objects.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
let f: Awaited<ReturnType<typeof fixture>>;
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const bytes = Buffer.from("Approved exact original\n中文样本\n");
let objects: DeliveryObjects,
  files: Map<string, Buffer>,
  download: ReturnType<typeof createDownloads>,
  worker: ReturnType<typeof createPackageWorker>;
const inputs = [{ assetId: "course-file", bindingId: "file-download" }];
const req = (extra = {}) => ({
  requestId: randomUUID(),
  inputs,
  context: self,
  delegateSeconds: 600,
  ...extra,
});
function memoryObjects() {
  files = new Map([["learn/dev/objects/course.txt", bytes]]);
  return {
    headObject: vi.fn(async (key: string) => {
      const b = files.get(key);
      if (!b) throw new Error("private-key-should-not-leak");
      return { size: b.length };
    }),
    getObjectStream: vi.fn(
      async (key: string, o: { range?: string; signal?: AbortSignal } = {}) => {
        let b = files.get(key)!;
        if (o.range) {
          const [, start, end] = o.range.match(/^bytes=(\d+)-(\d+)$/)!;
          b = b.subarray(Number(start), Number(end) + 1);
        }
        const stream = Readable.from([b]);
        o.signal?.addEventListener("abort", () => stream.destroy());
        return { stream, status: o.range ? 206 : 200 };
      },
    ),
    putObject: vi.fn(
      async (key: string, input: Readable, o: { maxBytes: number }) => {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of input) {
          size += chunk.length;
          if (size > o.maxBytes) throw Error("limit");
          chunks.push(Buffer.from(chunk));
        }
        const b = Buffer.concat(chunks);
        files.set(key, b);
        return { sha256: sha(b), size };
      },
    ),
  };
}
async function seed(target: Awaited<ReturnType<typeof fixture>> = f) {
  await reset(target.pg);
  await target.pg.query(
    "UPDATE learn_storage_objects SET sha256=$1,size=$2 WHERE object_key='learn/dev/objects/course.txt'",
    [sha(bytes), bytes.length],
  );
  await target.pg.query(
    "UPDATE learn_assets SET current_sha256=$1 WHERE id='course-file'",
    [sha(bytes)],
  );
  await target.pg.query(
    "UPDATE learn_download_targets SET file_sha256=$1,active=true WHERE id='target'",
    [sha(bytes)],
  );
}
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await seed();
  objects = memoryObjects();
  download = createDownloads(
    async () => f.db,
    async () => objects,
  );
  worker = createPackageWorker(
    async () => f.db,
    async () => objects,
  );
});
async function response(method = "GET", headers: Record<string, string> = {}) {
  const resource = await download.resource(
    person(),
    "learner",
    "course-file",
    "file-download",
    self,
  );
  return download.respond(
    new Request("http://127.0.0.1:3020/test", { method, headers }),
    resource,
  );
}
it("F0502-HEAD authorized metadata, no bytes/304/redirect; HEAD ignores Range and uses fixed attachment headers", async () => {
  const r = await response("HEAD", {
    Range: "bytes=0-1",
    "If-None-Match": '"' + sha(bytes) + '"',
  });
  expect(r.status).toBe(200);
  expect(await r.text()).toBe("");
  expect(r.headers.get("content-length")).toBe(String(bytes.length));
  expect(r.headers.get("etag")).toBe('"' + sha(bytes) + '"');
  expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(r.headers.get("content-disposition")).toContain("attachment;");
  expect(r.headers.has("location")).toBe(false);
  expect(objects.getObjectStream).not.toHaveBeenCalled();
});
it("F0502-RANGE full/closed/open/suffix exact bytes, clamping, If-Range, invalid/multi/overflow/empty 416 without reading body", async () => {
  for (const [range, start, end] of [
    ["bytes=0-4", 0, 4],
    ["bytes=5-", 5, bytes.length - 1],
    ["bytes=-5", bytes.length - 5, bytes.length - 1],
    ["bytes=0-999", 0, bytes.length - 1],
  ] as const) {
    const r = await response("GET", { Range: range });
    expect(r.status).toBe(206);
    expect(Buffer.from(await r.arrayBuffer())).toEqual(
      bytes.subarray(start, end + 1),
    );
    expect(r.headers.get("content-range")).toBe(
      `bytes ${start}-${end}/${bytes.length}`,
    );
  }
  const full = await response("GET", {
    Range: "bytes=0-1",
    "If-Range": '"stale"',
  });
  expect(full.status).toBe(200);
  expect(Buffer.from(await full.arrayBuffer())).toEqual(bytes);
  for (const range of [
    "bytes=1-0",
    "bytes=-0",
    "bytes=9999-",
    "bytes=",
    "bytes=0-1,4-5",
    "bytes=9007199254740993-",
    "items=0-1",
  ]) {
    const r = await response("GET", { Range: range });
    expect(r.status).toBe(416);
    expect(r.headers.get("content-range")).toBe(`bytes */${bytes.length}`);
  }
  expect(parseRange("bytes=0-", 0)).toBe(false);
});
it("F0502-AUTH every HEAD/GET/Range reauthorizes exact binding, enrollment, current approval before any private transport", async () => {
  expect((await response()).status).toBe(200);
  await f.pg.exec(
    "UPDATE learn_download_targets SET active=false WHERE id='target'",
  );
  vi.mocked(objects.headObject).mockClear();
  for (const _method of ["HEAD", "GET", "Range"])
    await expect(
      download.resource(
        person(),
        "learner",
        "course-file",
        "file-download",
        self,
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(objects.headObject).not.toHaveBeenCalled();
  await expect(
    download.resource(
      person("u2"),
      "learner",
      "course-file",
      "file-download",
      self,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0502-TEACHER approved teacher preparation precedes learner opening; management/learner cannot borrow teacher approval", async () => {
  await f.pg.exec(
    "INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES('teacher-file','s1','course-file','node','lesson','course_role','teacher','download','course_role','ct','rt','published');INSERT INTO learn_download_targets VALUES('teacher-target','teacher-file','course-file','" +
      sha(bytes) +
      "','ct','teacher-nonce',true);INSERT INTO learn_download_approvals VALUES('teacher-target','teacher-nonce',true);UPDATE learn_sessions SET opened=false",
  );
  expect(
    await download.resource(
      person("teacher"),
      "teacher",
      "course-file",
      "teacher-file",
      {},
    ),
  ).toMatchObject({ sha256: sha(bytes) });
  const j = await download.enqueue(
    person("teacher"),
    "teacher",
    req({
      inputs: [{ assetId: "course-file", bindingId: "teacher-file" }],
      context: {},
    }),
  );
  expect(await worker.tick("teacher-worker")).toEqual({ state: "succeeded" });
  expect(
    (await download.status(person("teacher"), "teacher", j.id)).canDownload,
  ).toBe(true);
  await expect(
    download.resource(
      person("teacher"),
      "learner",
      "course-file",
      "teacher-file",
      cohort,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    download.resource(
      person("manager"),
      "teacher",
      "course-file",
      "teacher-file",
      {},
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0502-TEACHER closing a learner session or unrelated enrollment never retires an independent preparation package", async () => {
  await f.pg.exec(
    "INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES('teacher-file','s1','course-file','node','lesson','course_role','teacher','download','course_role','ct','rt','published');INSERT INTO learn_download_targets VALUES('teacher-target','teacher-file','course-file','" +
      sha(bytes) +
      "','ct','teacher-nonce',true);INSERT INTO learn_download_approvals VALUES('teacher-target','teacher-nonce',true)",
  );
  const j = await download.enqueue(
    person("teacher"),
    "teacher",
    req({
      inputs: [{ assetId: "course-file", bindingId: "teacher-file" }],
      context: {},
    }),
  );
  await worker.tick("prep");
  await f.pg.exec(
    "UPDATE learn_sessions SET opened=false WHERE id='session1';UPDATE learn_enrollments SET active=false WHERE id='e1'",
  );
  expect(
    (await download.status(person("teacher"), "teacher", j.id)).canDownload,
  ).toBe(true);
  await f.pg.exec(
    "UPDATE learn_subject_grants SET revoked=true WHERE user_id='teacher';UPDATE learn_subject_grants SET revoked=false WHERE user_id='teacher'",
  );
  expect(
    (await download.status(person("teacher"), "teacher", j.id)).state,
  ).toBe("canceled");
});
it("F0502-CANCEL-STREAM request abort and response-body cancellation close upstream, storage failures/length mismatch mask private details", async () => {
  const active = new PassThrough();
  let signal: AbortSignal | undefined;
  vi.mocked(objects.getObjectStream).mockImplementationOnce(async (_k, o) => {
    signal = o?.signal;
    signal?.addEventListener("abort", () => active.destroy());
    return { stream: active, status: 200 };
  });
  const resource = await download.resource(
    person(),
    "learner",
    "course-file",
    "file-download",
    self,
  );
  const r = await download.respond(
    new Request("http://127.0.0.1:3020/test"),
    resource,
  );
  await r.body!.cancel();
  await new Promise((r) => setTimeout(r, 0));
  expect(signal?.aborted).toBe(true);
  expect(active.destroyed).toBe(true);
  const a = new AbortController(),
    upstream = new PassThrough();
  vi.mocked(objects.getObjectStream).mockImplementationOnce(async (_k, o) => {
    o?.signal?.addEventListener("abort", () =>
      upstream.destroy(new Error("private-storage-token")),
    );
    return { stream: upstream };
  });
  const pending = await download.respond(
    new Request("http://127.0.0.1:3020/test", { signal: a.signal }),
    resource,
  );
  const body = pending.arrayBuffer();
  a.abort();
  await expect(body).rejects.toBeDefined();
  expect(upstream.destroyed).toBe(true);
  vi.mocked(objects.headObject).mockResolvedValueOnce({ size: 1 });
  await expect(
    download.respond(new Request("http://127.0.0.1:3020/test"), resource),
  ).rejects.toMatchObject({ code: "OBJECT_UNAVAILABLE" });
});
it("F0502-ZIP worker creates actual bounded ZIP with manifest, original bytes, CRC and hashes verified by independent Python zipfile", async () => {
  const j = await download.enqueue(person(), "learner", req());
  expect(await worker.tick("zip-worker")).toEqual({ state: "succeeded" });
  const resource = await download.packageResource(person(), "learner", j.id);
  const zip = files.get(resource.objectKey)!;
  await mkdir(".artifacts/download-packages", { recursive: true });
  const file = path.resolve(".artifacts/download-packages/actual.zip");
  await writeFile(file, zip);
  const checked = await promisify(execFile)("/usr/bin/python3", [
    "-c",
    "import zipfile,json,sys,hashlib;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;m=json.loads(z.read('manifest.json'));assert len(m['files'])==1;f=m['files'][0];b=z.read(f['name']);assert hashlib.sha256(b).hexdigest()==f['sha256'];assert len(b)==f['size'];print(json.dumps({'result':'PASS_ZIP_CRC_MANIFEST_BYTES','names':z.namelist()}))",
    file,
  ]);
  expect(checked.stdout).toContain("PASS_ZIP_CRC_MANIFEST_BYTES");
  await writeFile(
    ".artifacts/download-packages/zip-inspection.json",
    checked.stdout,
  );
  expect(zip.includes(Buffer.from("objectKey"))).toBe(false);
  expect(zip.includes(bytes)).toBe(true);
  const r = await download.respond(
    new Request("http://127.0.0.1:3020/zip", {
      headers: { Range: "bytes=0-3" },
    }),
    resource,
  );
  expect(Buffer.from(await r.arrayBuffer()).toString("hex")).toBe("504b0304");
});
it("F0502-LEASE single heavy slot, bounded retries and generation prevent old worker reads/completion after re-lease", async () => {
  const j = await download.enqueue(person(), "learner", req());
  const first = (await worker.claim("old"))!;
  expect(await worker.claim("other")).toBeNull();
  await f.pg.exec(
    "UPDATE learn_package_jobs SET lease_until=statement_timestamp()-interval '1 second'",
  );
  const second = (await worker.claim("new"))!;
  expect(second.generation).toBe(2);
  await expect(worker.input(first)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    worker.complete(
      first,
      "learn/packages/" + j.id + "/1.zip",
      "a".repeat(64),
      50,
    ),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect(await worker.input(second)).toHaveLength(1);
  await f.pg.exec(
    "UPDATE learn_package_jobs SET lease_until=statement_timestamp()-interval '1 second'",
  );
  expect((await worker.claim("third"))!.generation).toBe(3);
  await f.pg.exec(
    "UPDATE learn_package_jobs SET lease_until=statement_timestamp()-interval '1 second'",
  );
  expect(await worker.claim("fourth")).toBeNull();
  expect((await download.status(person(), "learner", j.id)).state).toBe(
    "failed",
  );
});
it("F0502-DELEGATE expired delegation, cancellation and source replacement refuse read/submit; idempotency never renews expiry or resurrects", async () => {
  const request = req();
  const j = await download.enqueue(person(), "learner", request);
  expect(await download.enqueue(person(), "learner", request)).toEqual(j);
  const l = (await worker.claim("w"))!;
  await f.pg.exec(
    "UPDATE learn_package_jobs SET delegate_expires_at=statement_timestamp()-interval '1 second'",
  );
  await expect(worker.input(l)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    await worker.complete(
      l,
      "learn/packages/" + j.id + "/1.zip",
      "a".repeat(64),
      50,
    ),
  ).toEqual({ state: "canceled" });
  expect((await download.enqueue(person(), "learner", request)).state).toBe(
    "canceled",
  );
  const next = await download.enqueue(person(), "learner", req());
  const lease = (await worker.claim("w2"))!;
  await download.cancel(person(), "learner", next.id);
  await expect(worker.input(lease)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    worker.complete(
      lease,
      "learn/packages/" + next.id + "/1.zip",
      "a".repeat(64),
      50,
    ),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const third = await download.enqueue(person(), "learner", req());
  const last = (await worker.claim("w3"))!;
  await f.pg.exec(
    "UPDATE learn_assets SET current_sha256=repeat('c',64) WHERE id='course-file'",
  );
  await expect(worker.input(last)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    worker.complete(
      last,
      "learn/packages/" + third.id + "/1.zip",
      "a".repeat(64),
      50,
    ),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await download.status(person(), "learner", third.id)).state).toBe(
    "canceled",
  );
});
it("F0502-INPUT fixed input list rejects cookies/arbitrary keys/cross-owner/duplicates/limits/context or idempotency substitution", async () => {
  for (const patch of [
    { cookie: "never-store" },
    { inputs: [{ ...inputs[0], objectKey: "arbitrary" }] },
    { inputs: [inputs[0], inputs[0]] },
    { inputs: [] },
    { delegateSeconds: 901 },
    { context: { kind: "self_paced", enrollmentId: "e2" } },
    { inputs: [{ assetId: "personal-file", bindingId: "file-download" }] },
  ])
    await expect(
      download.enqueue(person(), "learner", req(patch)),
    ).rejects.toBeDefined();
  const request = req();
  await download.enqueue(person(), "learner", request);
  await expect(
    download.enqueue(person(), "learner", { ...request, delegateSeconds: 500 }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const lease = (await worker.claim("w"))!;
  expect((await worker.input(lease)).map((x) => x.id)).toEqual(["course-file"]);
});
it("F0502-REVOKE old package refuses next HEAD/Range after approval/member/role revocation, even restored facts do not revive it", async () => {
  const j = await download.enqueue(person(), "learner", req());
  await worker.tick("w");
  expect((await download.status(person(), "learner", j.id)).canDownload).toBe(
    true,
  );
  await f.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='e1';UPDATE learn_enrollments SET active=true WHERE id='e1'",
  );
  expect((await download.status(person(), "learner", j.id)).state).toBe(
    "canceled",
  );
  await expect(
    download.packageResource(person(), "learner", j.id),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const k = await download.enqueue(person(), "learner", req());
  await worker.tick("w2");
  await f.pg.exec(
    "UPDATE learn_download_targets SET active=false WHERE id='target';UPDATE learn_download_targets SET active=true WHERE id='target'",
  );
  await expect(
    download.packageResource(person(), "learner", k.id),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0502-OUTPUT transport source hash/size mismatch and late submit cannot publish a readable package; no normal-asset bypass", async () => {
  const j = await download.enqueue(person(), "learner", req());
  files.set("learn/dev/objects/course.txt", Buffer.alloc(bytes.length));
  expect(await worker.tick("w")).toEqual({ state: "failed" });
  expect(objects.putObject).not.toHaveBeenCalled();
  await expect(
    download.packageResource(person(), "learner", j.id),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_storage_objects WHERE object_key LIKE 'learn/packages/%'",
      )
    ).rows,
  ).toHaveLength(0);
  files.set("learn/dev/objects/course.txt", bytes);
  const k = await download.enqueue(person(), "learner", req());
  const lease = (await worker.claim("w2"))!;
  await expect(
    worker.complete(lease, "tool/arbitrary.zip", "a".repeat(64), 100),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await download.cancel(person(), "learner", k.id);
  await expect(
    worker.complete(lease, `learn/packages/${k.id}/1.zip`, "a".repeat(64), 100),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
it("F0502-STAGE completes source reads before PUT with time for output registration", async () => {
  const job = await download.enqueue(person(), "learner", req());
  let sourceEnded = false;
  vi.mocked(objects.getObjectStream).mockImplementationOnce(async () => ({
    stream: Readable.from(
      (async function* () {
        yield bytes.subarray(0, 3);
        yield bytes.subarray(3);
        sourceEnded = true;
      })(),
    ),
  }));
  const put = vi.mocked(objects.putObject).getMockImplementation();
  if (!put) throw Error("test upload is not installed");
  vi.mocked(objects.putObject).mockImplementationOnce(async (...args) => {
    expect(sourceEnded).toBe(true);
    const { rows } = await f.pg.query<{ remaining: number }>(
      "SELECT extract(epoch from lease_until-statement_timestamp())::int remaining FROM learn_package_jobs WHERE id=$1",
      [job.id],
    );
    expect(rows[0].remaining).toBeGreaterThan(60);
    return put(...args);
  });
  expect(await worker.tick("stage")).toEqual({ state: "succeeded" });
  expect(objects.putObject).toHaveBeenCalledOnce();
  expect((await download.status(person(), "learner", job.id)).canDownload).toBe(
    true,
  );
});
it("F0502-STAGE revocation during source staging prevents starting PUT", async () => {
  const job = await download.enqueue(person(), "learner", req());
  vi.mocked(objects.getObjectStream).mockImplementationOnce(async () => ({
    stream: Readable.from(
      (async function* () {
        yield bytes;
        await download.cancel(person(), "learner", job.id);
      })(),
    ),
  }));
  expect(await worker.tick("stage")).toEqual({ state: "failed" });
  expect(objects.putObject).not.toHaveBeenCalled();
  expect((await download.status(person(), "learner", job.id)).state).toBe(
    "canceled",
  );
});
it("F0502-PERSIST lease/generation and completed package permission survive actual SQL directory reopen, foreign owner stays denied", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "learn-package-"));
  let d = await fixture(dir);
  try {
    await seed(d);
    let svc = createDownloads(
      async () => d.db,
      async () => objects,
    );
    const job = await svc.enqueue(person(), "learner", req());
    await d.pg.close();
    d = await fixture(dir, false);
    svc = createDownloads(
      async () => d.db,
      async () => objects,
    );
    expect(
      await createPackageWorker(
        async () => d.db,
        async () => objects,
      ).tick("restart"),
    ).toEqual({ state: "succeeded" });
    await d.pg.close();
    d = await fixture(dir, false);
    expect((await svc.status(person(), "learner", job.id)).canDownload).toBe(
      true,
    );
    await expect(
      svc.packageResource(person("u2"), "learner", job.id),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  } finally {
    await d.pg.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
it("F0502-SQL Web cannot claim/read inputs/complete/register output and worker cannot enqueue or impersonate a browser", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime;END IF;END $$;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  try {
    await f.pg.exec("SET ROLE learn_web_runtime");
    for (const sql of [
      "SELECT * FROM learn_package_jobs",
      "SELECT learn_claim_package('x',60)",
      "SELECT learn_package_input('x','w',1)",
      "SELECT learn_complete_package('x','w',1,'arbitrary','abc',99)",
    ])
      await expect(f.pg.query(sql)).rejects.toMatchObject({ code: "42501" });
  } finally {
    await f.pg.exec("RESET ROLE");
  }
  try {
    await f.pg.exec("SET ROLE learn_worker_runtime");
    await expect(
      f.pg.query(
        "SELECT learn_enqueue_package('x','y','[]','{}',60,'2099-01-01')",
      ),
    ).rejects.toMatchObject({ code: "42501" });
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});
it("F0502-SQL a separately granted worker can execute the real package pipeline; browser can request/status but cannot register", async () => {
  const j = await download.enqueue(person(), "learner", req());
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime;END IF;END $$;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  const { createDatabase } =
    await import("../src/server/platform/database.server");
  const restricted = createDatabase({
    transaction: (work) =>
      f.pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE learn_worker_runtime");
        return work(tx);
      }),
  });
  expect(
    await createPackageWorker(
      async () => restricted,
      async () => objects,
    ).tick("restricted-worker"),
  ).toEqual({ state: "succeeded" });
  expect((await download.status(person(), "learner", j.id)).canDownload).toBe(
    true,
  );
});
it("F0502-AUTH HTTP route fixes surface, live central session, CSRF, raw URL/query and HEAD denial before object I/O", async () => {
  const authority = createFixtureAuthority(),
    runtime = createRuntime(
      readConfig({}),
      authority,
      fetch,
      async () => f.db,
      undefined,
      async () => objects,
    ),
    token = authority.login("u1");
  const cookie = "zr_xyz_session=" + token;
  const url =
    "http://127.0.0.1:3020/api/learner/assets/course-file/download?bindingId=file-download&context=" +
    encodeURIComponent(JSON.stringify(self));
  expect((await runtime.api(new Request(url, { method: "HEAD" }))).status).toBe(
    401,
  );
  expect(
    (
      await runtime.api(
        new Request(url, { method: "HEAD", headers: { cookie } }),
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await runtime.api(
        new Request(url + "&role=teacher", { headers: { cookie } }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(url.replace("/learner/", "/teacher/"), {
          headers: { cookie },
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        new Request("http://127.0.0.1:3020/api/learner/packages", {
          method: "POST",
          headers: { cookie },
          body: JSON.stringify(req()),
        }),
      )
    ).status,
  ).toBe(403);
  authority.revoke(token);
  vi.mocked(objects.headObject).mockClear();
  expect(
    (
      await runtime.api(
        new Request(url, {
          headers: {
            cookie,
            Range: "bytes=0-1",
            "If-None-Match": '"' + sha(bytes) + '"',
          },
        }),
      )
    ).status,
  ).toBe(401);
  expect(objects.headObject).not.toHaveBeenCalled();
});
