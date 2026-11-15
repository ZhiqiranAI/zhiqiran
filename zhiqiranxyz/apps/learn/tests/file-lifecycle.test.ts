import { beforeAll, beforeEach, afterAll, it, expect, vi } from "vitest";
import {
  readFile,
  mkdtemp,
  writeFile,
  rm,
  mkdir,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { randomUUID, createHash } from "node:crypto";
import { Readable } from "node:stream";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fixture, reset, person, cohort } from "./platform-fixture";
import {
  createFileReviewService,
  fixtureReviewSource,
} from "../src/server/file-review.server";
import {
  convertDocument,
  type PreviewOutput,
} from "../src/server/document-converter.server";
import { createDownloads } from "../src/server/downloads.server";
import { createPackageWorker } from "../src/server/package-worker.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createObjectCollector } from "../src/server/object-collector.server";
import { createPreviewWorker } from "../src/server/preview-worker.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
let f: Awaited<ReturnType<typeof fixture>>,
  service: ReturnType<typeof createFileReviewService>,
  objects: ReturnType<typeof fixtureDeliveryObjects>,
  downloads: ReturnType<typeof createDownloads>,
  folder: string;
let pdf: Buffer, output: PreviewOutput, key: string, sha: string;
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
beforeAll(async () => {
  f = await fixture();
  pdf = await readFile("content/fixtures/file-review/source.pdf");
  sha = hash(pdf);
  key = "learn/local/review/source.pdf";
  output = await convertDocument({ bytes: pdf, mime: "application/pdf" });
  await mkdir(".artifacts/file-lifecycle", { recursive: true });
  for (let i = 0; i < output.pages.length; i++)
    await writeFile(
      `.artifacts/file-lifecycle/pdf-${i + 1}.png`,
      output.pages[i].png,
    );
}, 60000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  folder = await mkdtemp(path.join(tmpdir(), "file-lifecycle-"));
  objects = fixtureDeliveryObjects(folder);
  downloads = createDownloads(
    async () => f.db,
    async () => objects,
  );
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course','s1',$2,$3,'ready')",
    [key, sha, pdf.length],
  );
  await f.pg.query(
    "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('pdf-a','s1',$1,$2,'application/pdf','learner')",
    [key, sha],
  );
  await f.pg.exec(
    "INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES('use-a','s1','pdf-a','node','lesson','learner_delivery','offline','offline_cohort','learner','download','inherit_lesson','cond-a','rel-a','published');INSERT INTO learn_publish_grants VALUES('manager','s1','artifact_review','2099-01-01',false),('manager','s2','artifact_review','2099-01-01',false)",
  );
  service = createFileReviewService(async () => f.db, "fixture", {
    registrar: async () => f.db,
    source: fixtureReviewSource,
    convert: async (v) => {
      if (hash(v.bytes) !== sha) throw Error("not rendered");
      return output;
    },
  });
});
import { afterEach } from "vitest";
afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});
async function prepare(binding = "use-a", subject = "s1", svc = service) {
  const b = (await svc.index(person("manager"), subject)).bindings.find(
    (b) => b.id === binding,
  )!;
  return (await svc.action(person("manager"), subject, {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: binding,
    expectedFingerprint: b.fingerprint,
    deliveryMethod: "original_file",
  })) as import("@zhiqiranxyz/core/courses/file-review").ReviewPages;
}
function decision(r: Awaited<ReturnType<typeof prepare>>, action = "approve") {
  return {
    action,
    requestId: randomUUID(),
    reviewId: r.reviewId,
    fingerprint: r.fingerprint,
    previewDigest: r.previewDigest,
    approvalNonce: r.approvalNonce,
    attested: true,
    note: "Reviewed all exact current pages and use.",
  };
}
async function approve(r: Awaited<ReturnType<typeof prepare>>, subject = "s1") {
  for (let n = 1; n <= r.pageCount; n++)
    await service.page(person("manager"), subject, r.reviewId, n);
  const d = decision(r);
  await service.action(person("manager"), subject, d);
  return d;
}
const resource = () =>
  downloads.resource(person(), "learner", "pdf-a", "use-a", cohort);
it("F0503-FLOW real reviewed PNG -> reject -> new approval -> HEAD/Range/original/ZIP -> revoke -> new nonce; old decisions/pages/packages cannot revive", async () => {
  await expect(resource()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const denied = await prepare();
  for (let n = 1; n <= denied.pageCount; n++)
    await service.page(person("manager"), "s1", denied.reviewId, n);
  await service.action(person("manager"), "s1", decision(denied, "reject"));
  await expect(resource()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    service.action(person("manager"), "s1", decision(denied)),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const first = await prepare(),
    oldApprove = await approve(first);
  const input = await resource();
  for (const method of ["GET", "HEAD"]) {
    const r = await downloads.respond(
      new Request("http://127.0.0.1:3020/file", { method }),
      input,
    );
    expect(r.status).toBe(200);
    if (method === "GET")
      expect(Buffer.from(await r.arrayBuffer())).toEqual(pdf);
    else expect(await r.text()).toBe("");
  }
  const j = await downloads.enqueue(person(), "learner", {
    requestId: randomUUID(),
    inputs: [{ assetId: "pdf-a", bindingId: "use-a" }],
    context: cohort,
  });
  await createPackageWorker(
    async () => f.db,
    async () => objects,
  ).tick("worker");
  const packaged = await downloads.packageResource(person(), "learner", j.id);
  const zip = await objects.getObjectStream(packaged.objectKey);
  const chunks = [];
  for await (const b of zip.stream) chunks.push(b);
  await writeFile(".artifacts/file-lifecycle/flow.zip", Buffer.concat(chunks));
  const inspected = await promisify(execFile)("/usr/bin/python3", [
    "-c",
    "import zipfile,json,hashlib,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;m=json.loads(z.read('manifest.json'));f=m['files'][0];assert hashlib.sha256(z.read(f['name'])).hexdigest()==f['sha256'];print(json.dumps({'result':'PASS_REAL_REVIEW_DOWNLOAD_ZIP','files':z.namelist()}))",
    path.resolve(".artifacts/file-lifecycle/flow.zip"),
  ]);
  await writeFile(
    ".artifacts/file-lifecycle/zip-inspection.json",
    inspected.stdout,
  );
  await service.action(person("manager"), "s1", decision(first, "revoke"));
  await expect(resource()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    downloads.packageResource(person(), "learner", j.id),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await service.action(person("manager"), "s1", oldApprove);
  await expect(resource()).rejects.toThrow();
  await expect(
    service.page(person("manager"), "s1", first.reviewId, 1),
  ).rejects.toThrow();
  const next = await prepare();
  expect(next.approvalNonce).not.toBe(first.approvalNonce);
  await approve(next);
  expect(await resource()).toMatchObject({ sha256: sha });
  await expect(
    downloads.packageResource(person(), "learner", j.id),
  ).rejects.toThrow();
  await expect(
    service.action(person("manager"), "s1", {
      ...decision(next),
      approvalNonce: first.approvalNonce,
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
async function share() {
  await f.pg.query("SELECT learn_share_course_object($1,$2)", ["pdf-a", "s2"]);
  await f.pg.query(
    "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('pdf-b','s2',$1,$2,'application/pdf','learner')",
    [key, sha],
  );
  await f.pg.exec(
    "INSERT INTO learn_nodes(id,subject_id,hidden) VALUES('node-b','s2',false);INSERT INTO learn_lessons VALUES('lesson-b','s2');INSERT INTO learn_subject_grants(user_id,subject_id,surface,capability,expires_at,revoked) VALUES('u2','s2','teacher','read','2099-01-01',false);INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,access_scope,audience,purpose,release_mode,condition_digest,release_nonce,site_state) VALUES('use-b','s2','pdf-b','node-b','lesson-b','course_role','teacher','download','course_role','cond-b','rel-b','published')",
  );
}
it("F0503-CROSS shared immutable bytes require explicit scope and each subject approval; revoking A never grants/withdraws B or permits a foreign binding", async () => {
  await expect(
    f.pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('foreign','s2',$1,$2,'application/pdf','learner')",
      [key, sha],
    ),
  ).rejects.toMatchObject({ code: "23514" });
  const a = await prepare();
  await approve(a);
  await share();
  expect(await resource()).toMatchObject({ sha256: sha });
  await expect(
    downloads.resource(person("u2"), "teacher", "pdf-b", "use-b", {}),
  ).rejects.toThrow();
  const b = await prepare("use-b", "s2");
  await approve(b, "s2");
  expect(b.approvalNonce).not.toBe(a.approvalNonce);
  await service.action(person("manager"), "s1", decision(a, "revoke"));
  expect(
    await downloads.resource(person("u2"), "teacher", "pdf-b", "use-b", {}),
  ).toMatchObject({ objectKey: key, sha256: sha });
  await expect(
    downloads.resource(person("u2"), "teacher", "pdf-a", "use-b", {}),
  ).rejects.toThrow();
  await expect(
    downloads.resource(person(), "learner", "pdf-b", "use-b", cohort),
  ).rejects.toThrow();
  await expect(
    service.action(person("manager"), "s2", decision(a)),
  ).rejects.toThrow();
});
it("F0503-CLASS teacher source classification survives cross-subject alias/rename/MIME relabel and cannot be approved or ZIPped for learner", async () => {
  await f.pg.exec(
    "UPDATE learn_assets SET classification='teacher' WHERE id='pdf-a'",
  );
  await f.pg.query("SELECT learn_share_course_object($1,$2)", ["pdf-a", "s2"]);
  await expect(
    f.pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('renamed-learner','s2',$1,$2,'application/pdf','learner')",
      [key, sha],
    ),
  ).rejects.toMatchObject({ code: "23514" });
  await expect(
    f.pg.exec(
      "UPDATE learn_assets SET classification='learner' WHERE id='pdf-a'",
    ),
  ).rejects.toMatchObject({ code: "23514" });
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES('learn/local/copied-teacher','course','s2',$1,$2,'ready')",
    [sha, pdf.length],
  );
  await expect(
    f.pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('renamed-new-key','s2','learn/local/copied-teacher',$1,'application/pdf','learner')",
      [sha],
    ),
  ).rejects.toMatchObject({ code: "23514" });
  await f.pg.exec(
    "UPDATE learn_assets SET current_sha256=repeat('d',64) WHERE id='pdf-a';INSERT INTO learn_storage_objects VALUES('learn/local/teacher-replacement','course','s2',repeat('d',64),1,'ready')",
  );
  await expect(
    f.pg.exec(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('teacher-replacement-relabel','s2','learn/local/teacher-replacement',repeat('d',64),'application/pdf','learner')",
    ),
  ).rejects.toMatchObject({ code: "23514" });
  expect(
    (await service.index(person("manager"), "s1")).bindings.find(
      (b) => b.id === "use-a",
    )?.canReview,
  ).toBe(false);
  await expect(prepare()).rejects.toThrow();
  await expect(
    downloads.enqueue(person(), "learner", {
      requestId: randomUUID(),
      inputs: [{ assetId: "pdf-a", bindingId: "use-a" }],
      context: cohort,
    }),
  ).rejects.toThrow();
});
it("F0503-SHARED hiding/removing one path preserves another authorized reference and bytes; the last hidden path stops originals and old ZIP", async () => {
  await f.pg.exec(
    "INSERT INTO learn_nodes(id,subject_id,hidden) VALUES('node-two','s1',false);INSERT INTO learn_access_bindings SELECT 'use-two',subject_id,site_state,content_id,asset_id,'node-two',lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,personal_condition,condition_digest,release_nonce,stage_key FROM learn_access_bindings WHERE id='use-a'",
  );
  await approve(await prepare());
  await approve(await prepare("use-two"));
  const j = await downloads.enqueue(person(), "learner", {
    requestId: randomUUID(),
    inputs: [{ assetId: "pdf-a", bindingId: "use-a" }],
    context: cohort,
  });
  await createPackageWorker(
    async () => f.db,
    async () => objects,
  ).tick("w");
  await f.pg.exec("UPDATE learn_nodes SET hidden=true WHERE id='node'");
  await expect(resource()).rejects.toThrow();
  expect(
    await downloads.resource(person(), "learner", "pdf-a", "use-two", cohort),
  ).toMatchObject({ sha256: sha });
  await expect(
    downloads.packageResource(person(), "learner", j.id),
  ).rejects.toThrow();
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_storage_objects WHERE object_key=$1",
        [key],
      )
    ).rows[0].state,
  ).toBe("ready");
  await f.pg.exec("UPDATE learn_nodes SET hidden=true WHERE id='node-two'");
  await expect(
    downloads.resource(person(), "learner", "pdf-a", "use-two", cohort),
  ).rejects.toThrow();
});
it("F0503-GC cross-subject references/drafts/hidden bindings retain bytes, last explicit retirement permits actual local delete; frozen objects reject new references", async () => {
  await share();
  const remove = vi.fn(async () => {}),
    collector = createObjectCollector(async () => f.db, remove);
  expect(await collector.collect(key)).toEqual({ state: "retained" });
  await f.pg.exec(
    "UPDATE learn_nodes SET hidden=true WHERE id IN('node','node-b')",
  );
  await expect(
    f.pg.query("SELECT learn_retire_asset_bytes('pdf-a')"),
  ).rejects.toThrow();
  await f.pg.exec(
    "UPDATE learn_access_bindings SET site_state='withdrawn' WHERE id='use-a';SELECT learn_retire_asset_bytes('pdf-a')",
  );
  expect(await collector.collect(key)).toEqual({ state: "retained" });
  await f.pg.exec(
    "UPDATE learn_access_bindings SET site_state='withdrawn' WHERE id='use-b';INSERT INTO learn_subject_drafts VALUES('s2','{\"requirements\":[\"pdf-b\"]}',repeat('a',64),'manager',now())",
  );
  await expect(
    f.pg.query("SELECT learn_retire_asset_bytes('pdf-b')"),
  ).rejects.toThrow();
  await f.pg.exec(
    "DELETE FROM learn_subject_drafts WHERE subject_id='s2';SELECT learn_retire_asset_bytes('pdf-b')",
  );
  expect(
    (await f.pg.query<{ key: string }>("SELECT learn_next_collection() key"))
      .rows[0].key,
  ).toBe(key);
  const ticket = await collector.prepare(key);
  expect(ticket?.state).toBe("deleting");
  await expect(
    f.pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('late','s2',$1,$2,'application/pdf','learner')",
      [key, sha],
    ),
  ).rejects.toThrow();
  await expect(
    f.pg.exec(
      "UPDATE learn_access_bindings SET site_state='published' WHERE id='use-b'",
    ),
  ).rejects.toThrow();
  await expect(
    f.pg.exec(
      "INSERT INTO learn_subject_drafts VALUES('s2','{\"source\":\"pdf-b\"}',repeat('a',64),'manager',now())",
    ),
  ).rejects.toThrow();
  const copy = path.join(folder, "shared-copy.pdf");
  await writeFile(copy, pdf);
  const physical = createObjectCollector(
    async () => f.db,
    async () => unlink(copy),
  );
  expect(await physical.collect(key)).toEqual({ state: "deleted" });
  await expect(readFile(copy)).rejects.toBeDefined();
  expect(await physical.collect(key)).toEqual({ state: "deleted" });
  expect(remove).not.toHaveBeenCalled();
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_storage_objects WHERE object_key=$1",
        [key],
      )
    ).rows[0].state,
  ).toBe("deleted");
});
it("F0503-GC failed delete remains frozen and resumes the same ticket; guessed/unregistered keys never invoke deletion", async () => {
  const orphan = "learn/local/orphan";
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course','s1',$2,1,'ready')",
    [orphan, sha],
  );
  const remove = vi
    .fn()
    .mockRejectedValueOnce(Error("temporary"))
    .mockResolvedValue(undefined);
  const c = createObjectCollector(async () => f.db, remove);
  await expect(c.collect(orphan)).rejects.toThrow();
  const first = await c.prepare(orphan);
  expect(first?.state).toBe("deleting");
  expect(await c.prepare(orphan)).toEqual(first);
  expect(await c.collect(orphan)).toEqual({ state: "deleted" });
  expect(await c.collect("learn/unknown")).toEqual({ state: "retained" });
  expect(remove).toHaveBeenCalledTimes(2);
});
it("F0503-ORPHAN reserved failed/canceled package output is quarantined and live leases protect it; old completion cannot reattach collected bytes", async () => {
  await approve(await prepare());
  const j = await downloads.enqueue(person(), "learner", {
    requestId: randomUUID(),
    inputs: [{ assetId: "pdf-a", bindingId: "use-a" }],
    context: cohort,
  });
  const w = createPackageWorker(
      async () => f.db,
      async () => objects,
    ),
    lease = (await w.claim("w"))!;
  const reserved = (
    await f.pg.query<{ key: string }>(
      "SELECT learn_reserve_package_output($1,$2,$3) key",
      [lease.id, lease.worker, lease.generation],
    )
  ).rows[0].key;
  await objects.putObject(
    reserved,
    Readable.from([Buffer.from("private unregistered partial")]),
    { contentType: "application/zip", maxBytes: 1024 },
  );
  const remove = vi.fn(async (k) => objects.deleteObject!(k)),
    c = createObjectCollector(async () => f.db, remove);
  expect(await c.collect(reserved)).toEqual({ state: "retained" });
  await f.pg.exec(
    "UPDATE learn_package_output_attempts SET not_before=statement_timestamp()-interval '1 second'",
  );
  expect(await c.collect(reserved)).toEqual({ state: "retained" });
  await downloads.cancel(person(), "learner", j.id);
  expect(await c.collect(reserved)).toEqual({ state: "deleted" });
  await expect(objects.headObject(reserved)).rejects.toThrow();
  await expect(w.complete(lease, reserved, sha, 100)).rejects.toThrow();
  expect(remove).toHaveBeenCalledOnce();
});
it("F0503-PREVIEW separate leased parent fetches the bounded source and records actual PNG; Web real only queues and stale generations cannot register", async () => {
  const queued = createFileReviewService(async () => f.db, "real");
  const r = await prepare("use-a", "s1", queued);
  expect(r.state).toBe("prepared");
  await expect(resource()).rejects.toThrow();
  const headObject = vi.fn(async () => {
    throw new Error("HEAD response did not include a byte length");
  });
  const timeoutSeen: string[] = [];
  const database = createDatabase({
    transaction: (work) =>
      f.pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL statement_timeout = '60s'");
        let registering = false;
        const timeout = async () =>
          (await tx.query<{ timeout: string }>(
            "SELECT current_setting('statement_timeout') AS timeout",
          )).rows[0].timeout;
        const result = await work({
          async query(text, params) {
            if (text.includes("learn_finish_file_conversion")) {
              registering = true;
              timeoutSeen.push(await timeout());
            }
            return (tx as SqlConnection).query(text, params);
          },
        });
        if (registering) timeoutSeen.push(await timeout());
        return result;
      }),
  });
  const worker = createPreviewWorker(
    async () => database,
    async () => ({ ...objects, headObject }),
  );
  expect(await worker.tick("convert")).toEqual({ state: "rendered" });
  expect(headObject).not.toHaveBeenCalled();
  expect(timeoutSeen).toEqual(["30s", "1min"]);
  const state = (await service.index(person("manager"), "s1")).reviews.find(
    (x) => x.id === r.reviewId,
  )!;
  expect(state.pageCount).toBe(2);
  const rendered = {
    ...r,
    previewDigest: state.previewDigest!,
    pageCount: state.pageCount,
  };
  await approve(rendered);
  expect(await resource()).toMatchObject({ sha256: sha });
  const next = await prepare("use-a", "s1", queued);
  const old = (await worker.claim("old"))!;
  await f.pg.exec(
    "UPDATE learn_file_conversion_leases SET lease_until=statement_timestamp()-interval '1 second'",
  );
  const fresh = (await worker.claim("fresh"))!;
  expect(fresh.generation).toBe(2);
  await expect(worker.input(old)).rejects.toThrow();
  await expect(
    f.pg.query(
      "SELECT learn_finish_file_conversion($1,$2,$3,$4,$5::jsonb,$6)",
      [
        next.reviewId,
        old.worker,
        old.generation,
        next.fingerprint,
        "[]",
        "fake",
      ],
    ),
  ).rejects.toThrow();
  expect((await worker.input(fresh)).reviewId).toBe(next.reviewId);
});
it("F0503-FAIL actual failed conversion never registers pages or permits an original/ZIP fallback", async () => {
  const queued = createFileReviewService(async () => f.db, "real");
  await prepare("use-a", "s1", queued);
  const reportFailure = vi.fn(() => {
    throw new Error("synthetic log sink failure");
  });
  const worker = createPreviewWorker(
    async () => f.db,
    async () => objects,
    async () => {
      throw Object.assign(new Error("synthetic private path and token"), {
        code: "synthetic-private-code",
        cause: "synthetic private renderer output",
      });
    },
    reportFailure,
  );
  expect(await worker.tick("failure")).toEqual({ state: "failed" });
  expect(reportFailure).toHaveBeenCalledExactlyOnceWith({
    stage: "convert",
    code: "UNCLASSIFIED",
    failureUpdate: "completed",
  });
  expect((await service.index(person("manager"), "s1")).reviews[0].state).toBe(
    "failed",
  );
  await expect(resource()).rejects.toThrow();
  expect(
    (await f.pg.query("SELECT * FROM learn_file_review_pages")).rows,
  ).toHaveLength(0);
});
it("F0503-PREVIEW-INTEGRITY rejects a same-length source with the wrong digest before conversion", async () => {
  const queued = createFileReviewService(async () => f.db, "real");
  await prepare("use-a", "s1", queued);
  const convert = vi.fn(convertDocument);
  const reportFailure = vi.fn();
  const worker = createPreviewWorker(
    async () => f.db,
    async () => ({
      async getObjectStream() {
        return { stream: Readable.from([Buffer.alloc(pdf.length)]) };
      },
    }),
    convert,
    reportFailure,
  );

  expect(await worker.tick("integrity")).toEqual({ state: "failed" });
  expect(convert).not.toHaveBeenCalled();
  expect(reportFailure).toHaveBeenCalledExactlyOnceWith({
    stage: "verify_source",
    code: "REVIEW_SOURCE_UNAVAILABLE",
    failureUpdate: "completed",
  });
  expect(
    (await f.pg.query("SELECT * FROM learn_file_review_pages")).rows,
  ).toHaveLength(0);
});
it("F0503-PREVIEW-REGISTER reports a database timeout without exposing the query or error message", async () => {
  const queued = createFileReviewService(async () => f.db, "real");
  await prepare("use-a", "s1", queued);
  const database = createDatabase({
    transaction: (work) =>
      f.pg.transaction((tx) =>
        work({
          async query(text, params) {
            if (text.includes("learn_finish_file_conversion")) {
              throw Object.assign(
                new Error("canceling statement due to statement timeout"),
                {
                  code: "57014",
                  detail: "synthetic private document bytes",
                },
              );
            }
            return (tx as SqlConnection).query(text, params);
          },
        }),
      ),
  });
  const reportFailure = vi.fn();
  const worker = createPreviewWorker(
    async () => database,
    async () => objects,
    async () => output,
    reportFailure,
  );

  expect(await worker.tick("registration")).toEqual({ state: "failed" });
  expect(reportFailure).toHaveBeenCalledExactlyOnceWith({
    stage: "register_pages",
    code: "DATABASE_UNAVAILABLE",
    sqlState: "57014",
    cancelReason: "statement_timeout",
    statementTimeoutMs: 30_000,
    statementElapsedMs: expect.any(Number),
    failureUpdate: "completed",
  });
  expect(
    (await f.pg.query("SELECT * FROM learn_file_review_pages")).rows,
  ).toHaveLength(0);
});
it("F0503-SQL separate collector/conversion roles have only scoped functions; Web and ZIP Worker cannot share, retire, collect or register conversion", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime;END IF;CREATE ROLE learn_collector_runtime;CREATE ROLE learn_conversion_runtime;END $$;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  for (const role of ["learn_web_runtime", "learn_worker_runtime"]) {
    try {
      await f.pg.exec("SET ROLE " + role);
      for (const sql of [
        "SELECT * FROM learn_object_subjects",
        "SELECT learn_prepare_object_collection('learn/x','token')",
        "SELECT learn_share_course_object('pdf-a','s2')",
        "SELECT learn_claim_file_conversion('bad',120)",
      ])
        await expect(f.pg.query(sql)).rejects.toMatchObject({ code: "42501" });
    } finally {
      await f.pg.exec("RESET ROLE");
    }
  }
  const restricted = (role: string) =>
    createDatabase({
      transaction: (work) =>
        f.pg.transaction(async (tx) => {
          await tx.exec("SET LOCAL ROLE " + role);
          return work(tx as SqlConnection);
        }),
    });
  const queued = createFileReviewService(async () => f.db, "real");
  await prepare("use-a", "s1", queued);
  expect(
    await createPreviewWorker(
      async () => restricted("learn_conversion_runtime"),
      async () => objects,
    ).tick("restricted"),
  ).toEqual({ state: "rendered" });
  const collector = createObjectCollector(
    async () => restricted("learn_collector_runtime"),
    async () => {},
  );
  expect(await collector.collect(key)).toEqual({ state: "retained" });
});
it("F0503-PERSIST deletion ticket and tombstone survive actual SQL restart and retry without re-exposing bytes", async () => {
  const dir = path.join(folder, "db");
  let durable = await fixture(dir);
  const key = "learn/local/collect-after-restart";
  try {
    await reset(durable.pg);
    await durable.pg.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course','s1',$2,1,'ready')",
      [key, sha],
    );
    let c = createObjectCollector(
      async () => durable.db,
      async () => {},
    );
    const first = await c.prepare(key);
    await durable.pg.close();
    durable = await fixture(dir, false);
    c = createObjectCollector(
      async () => durable.db,
      async () => {},
    );
    expect(await c.prepare(key)).toEqual(first);
    expect(await c.collect(key)).toEqual({ state: "deleted" });
    await durable.pg.close();
    durable = await fixture(dir, false);
    expect(await c.collect(key)).toEqual({ state: "deleted" });
  } finally {
    await durable.pg.close();
  }
}, 20000);
it("F0503-FENCE shared references and deletion preparation mutate a separate serialization fence without invalidating file approval fingerprints", async () => {
  await approve(await prepare());
  const before = (
    await f.pg.query<{ generation: number }>(
      "SELECT generation FROM learn_object_reference_epochs WHERE object_key=$1",
      [key],
    )
  ).rows[0].generation;
  await share();
  const after = (
    await f.pg.query<{ generation: number }>(
      "SELECT generation FROM learn_object_reference_epochs WHERE object_key=$1",
      [key],
    )
  ).rows[0].generation;
  expect(Number(after)).toBeGreaterThan(Number(before));
  expect(await resource()).toMatchObject({ sha256: sha });
  const c = createObjectCollector(
    async () => f.db,
    async () => {},
  );
  expect(await c.prepare(key)).toBeNull();
  expect(
    Number(
      (
        await f.pg.query<{ generation: number }>(
          "SELECT generation FROM learn_object_reference_epochs WHERE object_key=$1",
          [key],
        )
      ).rows[0].generation,
    ),
  ).toBeGreaterThan(Number(after));
});
