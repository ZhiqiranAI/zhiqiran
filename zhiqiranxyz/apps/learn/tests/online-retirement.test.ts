import { afterAll, beforeAll, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { createHash } from "node:crypto";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createFileReviewService } from "../src/server/file-review.server";
import { convertDocument } from "../src/server/document-converter.server";
import { fixture, reset, self, cohort, person } from "./platform-fixture";

const origin = "http://127.0.0.1:3020";
const key = "learn/dev/objects/course.txt";
let f: Awaited<ReturnType<typeof fixture>>;
let migration: string;
let bytes: Buffer;
let digest: string;

beforeAll(async () => {
  f = await fixture();
  migration = await readFile(new URL("../db/initialization/048-retire-offline-teaching.sql", import.meta.url), "utf8");
  bytes = await readFile("content/fixtures/file-review/source.pdf");
  digest = createHash("sha256").update(bytes).digest("hex");
}, 30_000);
afterAll(async () => { await f?.pg.close(); });

async function registerBytes() {
  await f.pg.query("UPDATE learn_storage_objects SET sha256=$1,size=$2 WHERE object_key=$3", [digest, bytes.length, key]);
  await f.pg.query("UPDATE learn_assets SET current_sha256=$1,mime='application/pdf' WHERE id='course-file'", [digest]);
  await f.pg.query("UPDATE learn_download_targets SET file_sha256=$1,active=true", [digest]);
  await f.pg.exec("UPDATE learn_download_approvals SET approved=true");
}

function runtime() {
  const authority = createFixtureAuthority();
  const app = createRuntime(readConfig({}), authority, fetch, async () => f.db, undefined, async () => ({
    headObject: async (requested) => {
      expect(requested).toBe(key);
      return { size: bytes.length };
    },
    getObjectStream: async (requested, options) => {
      expect(requested).toBe(key);
      const range = options?.range?.match(/^bytes=(\d+)-(\d+)$/);
      const chunk = range ? bytes.subarray(Number(range[1]), Number(range[2]) + 1) : bytes;
      return { stream: Readable.from([chunk]), status: range ? 206 : 200 };
    },
    putObject: async () => { throw new Error("UNEXPECTED_WRITE"); },
  }));
  const user = authority.login("u1"), foreign = authority.login("teacher");
  return {
    call: (path: string, method = "GET", token: string | null = user, headers: Record<string, string> = {}) =>
      app.api(new Request(origin + path, { method, headers: { ...headers, ...(token ? { cookie: "zr_xyz_session=" + token } : {}) } })),
    foreign,
  };
}

function download(binding = "file-download", context: unknown = self) {
  return "/api/learner/assets/course-file/download?" + new URLSearchParams({
    bindingId: binding, context: JSON.stringify(context),
  });
}

it("L20802-RETIRE rejects retired paths and SQL capabilities after replaying the mixed-data migration", async () => {
  await reset(f.pg);
  await f.pg.exec(`
    INSERT INTO learn_access_bindings
    SELECT 'old-class-download',subject_id,site_state,content_id,asset_id,node_id,lesson_id,
      access_scope,'offline','offline_cohort',audience,purpose,'inherit_lesson',personal_condition,
      condition_digest,release_nonce,stage_key FROM learn_access_bindings WHERE id='file-download';
    INSERT INTO learn_download_targets VALUES('old-target','old-class-download','course-file',repeat('b',64),'cd','old-a',true);
    INSERT INTO learn_download_approvals VALUES('old-target','old-a',true);
    INSERT INTO learn_package_jobs(id,user_id,surface,subject_id,request_key,request_hash,inputs,context,source_digest,state,delegate_expires_at,worker,generation,lease_until)
    VALUES('old-job','u1','learner','s1','old','old','[]','{}','v1','running','2099-01-01','old-w',7,'2099-01-01');
    CREATE ROLE learn_web_runtime NOLOGIN;
    CREATE ROLE learn_worker_runtime NOLOGIN;
    GRANT EXECUTE ON FUNCTION learn_enqueue_package(text,text,jsonb,jsonb,integer,timestamptz),
      learn_classroom_command(text,jsonb,text) TO learn_web_runtime;
    GRANT EXECUTE ON FUNCTION learn_complete_package(text,text,bigint,text,text,bigint) TO learn_worker_runtime;
  `);
  await registerBytes();
  await f.pg.exec(migration);
  await f.pg.exec(migration);
  expect((await f.pg.query("SELECT id,active FROM learn_enrollments WHERE id IN ('e1','ec1') ORDER BY id")).rows)
    .toEqual([{ id: "e1", active: true }, { id: "ec1", active: false }]);
  expect((await f.pg.query("SELECT state,generation,lease_until FROM learn_package_jobs WHERE id='old-job'")).rows)
    .toEqual([{ state: "canceled", generation: 8, lease_until: null }]);
  expect((await f.pg.query("SELECT id,active FROM learn_download_targets ORDER BY id")).rows)
    .toEqual([{ id: "old-target", active: false }, { id: "target", active: true }]);
  expect((await f.pg.query(`SELECT
    has_function_privilege('learn_web_runtime','learn_classroom_command(text,jsonb,text)','EXECUTE') classroom,
    has_function_privilege('learn_worker_runtime','learn_complete_package(text,text,bigint,text,text,bigint)','EXECUTE') completion`)).rows)
    .toEqual([{ classroom: false, completion: false }]);

  const { call, foreign } = runtime();
  expect((await call("/api/workspace")).status).toBe(200);
  for (const path of ["/api/learner/classes", "/api/teacher/courses/s1", "/api/manage/classes",
    "/api/teacher/assets/course-file/download", "/api/projection/classes/class1/sessions/session1",
    "/api/learner/packages/old-job/download", "/api/learner/packages"]) {
    expect((await call(path)).status, path).toBe(404);
  }
  const original = await call(download());
  expect(original.status).toBe(200);
  expect(Buffer.from(await original.arrayBuffer())).toEqual(bytes);
  expect((await call(download(), "HEAD")).headers.get("content-length")).toBe(String(bytes.length));
  const partial = await call(download(), "GET", undefined, { range: "bytes=0-7" });
  expect(partial.status).toBe(206);
  expect(Buffer.from(await partial.arrayBuffer())).toEqual(bytes.subarray(0, 8));
  expect((await call(download(), "GET", null)).status).toBe(401);
  expect((await call(download(), "GET", foreign)).status).toBe(403);
  expect((await call(download("old-class-download"))).status).toBe(403);
  expect((await call(download("old-class-download", cohort))).status).toBe(400);
}, 30_000);

it("L20802-ORIGINAL preserves online PDF review, approval and revocation on the new schema", async () => {
  await reset(f.pg);
  await f.pg.exec(migration);
  await registerBytes();
  await f.pg.exec("UPDATE learn_download_targets SET active=false; INSERT INTO learn_publish_grants VALUES('manager','s1','artifact_review','2099-01-01',false)");
  const review = createFileReviewService(async () => f.db, "fixture", {
    registrar: async () => f.db,
    source: async (ref) => {
      expect(ref.fileSha256).toBe(digest);
      return bytes;
    },
    convert: convertDocument,
  });
  const reviewer = person("manager");
  const { call } = runtime();
  expect((await call(download())).status).toBe(403);
  const binding = (await review.index(reviewer, "s1")).bindings.find((b) => b.id === "file-download")!;
  expect(binding.canReview).toBe(true);
  const prepared = await review.action(reviewer, "s1", {
    action: "prepare", requestId: "online-prepare", bindingId: binding.id,
    expectedFingerprint: binding.fingerprint, deliveryMethod: "original_file",
  }) as import("@zhiqiranxyz/core/courses/file-review").ReviewPages;
  if (!("pageCount" in prepared)) throw new Error("Missing rendered review");
  for (let page = 1; page <= prepared.pageCount; page++)
    await review.page(reviewer, "s1", prepared.reviewId, page);
  const decision = { reviewId: prepared.reviewId, fingerprint: prepared.fingerprint,
    previewDigest: prepared.previewDigest, approvalNonce: prepared.approvalNonce,
    attested: true, note: "Reviewed the exact current original" };
  await review.action(reviewer, "s1", { ...decision, action: "approve", requestId: "online-approve" });
  expect((await call(download(), "HEAD")).status).toBe(200);
  const original = await call(download());
  expect(Buffer.from(await original.arrayBuffer())).toEqual(bytes);
  await review.action(reviewer, "s1", { ...decision, action: "revoke", requestId: "online-revoke" });
  expect((await call(download(), "GET", undefined, { range: "bytes=0-7" })).status).toBe(403);
  const reopened = (await review.action(reviewer, "s1", {
    action: "prepare", requestId: "online-redo", bindingId: binding.id,
    expectedFingerprint: (await review.index(reviewer, "s1")).bindings[0].fingerprint,
    deliveryMethod: "original_file",
  })) as import("@zhiqiranxyz/core/courses/file-review").ReviewPages;
  for (let page = 1; page <= reopened.pageCount; page++)
    await review.page(reviewer, "s1", reopened.reviewId, page);
  await review.action(reviewer, "s1", {
    ...decision, action: "approve", requestId: "online-reapprove", reviewId: reopened.reviewId,
    fingerprint: reopened.fingerprint, previewDigest: reopened.previewDigest, approvalNonce: reopened.approvalNonce,
  });
  expect((await call(download(), "HEAD")).status).toBe(200);
  await f.pg.exec(`
    INSERT INTO learn_storage_objects VALUES('learn/dev/objects/replacement.pdf','course','s1',repeat('c',64),7,'ready');
    UPDATE learn_assets SET object_key='learn/dev/objects/replacement.pdf',current_sha256=repeat('c',64) WHERE id='course-file';
  `);
  expect((await call(download(), "HEAD")).status).toBe(403);
  await f.pg.query("UPDATE learn_assets SET object_key=$1,current_sha256=$2 WHERE id='course-file'", [key, digest]);
  expect((await call(download(), "HEAD")).status).toBe(403);
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='e1'");
  expect((await call(download(), "HEAD")).status).toBe(403);
}, 45_000);

it("L20802-ONLINE-PUBLISH uses reviewed online candidates and preserves their approved original", async () => {
  const { setupPublishing, prepare, approve, publish } = await import("./publishing-fixture");
  const { createDownloads } = await import("../src/server/downloads.server");
  const { importCourse, currentCourse } = await import("../src/server/courses.server");
  const { course, plan, draft } = await setupPublishing(f);
  course.subject.deliveryModes = ["self_paced"];
  for (const lesson of course.lessons)
    lesson.blocks = lesson.blocks.filter((block) => block.audience === "learner" && block.release === "lesson");
  await importCourse(f.db, person("manager"), course, draft.draftDigest);
  await f.pg.exec(`
    INSERT INTO learn_offerings VALUES('publish-online','sample-inquiry','self_paced_online');
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES('pub-online','u1','sample-inquiry','publish-online','self_paced_online','2099-01-01');
  `);
  await f.pg.exec(migration);
  await expect(prepare(f, plan)).rejects.toBeDefined();
  const candidate = await prepare(f, {
    ...plan, releaseScope: "L2-self-paced-online", offeringIds: ["publish-online"],
    trialUsers: [{ userId: "u1", surface: "learner" }],
    artifacts: plan.artifacts.map((artifact) => ({ ...artifact, offeringId: "publish-online" })),
  });
  const approved = await approve(f, candidate);
  await publish(f, approved);
  const context = { kind: "self_paced", enrollmentId: "pub-online" } as const;
  const current = await currentCourse(f.db, person(), "learner", "sample-inquiry", context);
  expect(current.lessons[0].blocks.length).toBeGreaterThan(0);
  const downloads = createDownloads(async () => f.db, async () => { throw new Error("No storage required"); });
  const objects = await downloads.index(person(), "sample-inquiry", context);
  expect(objects).toHaveLength(1);
  expect(objects[0].assetId).toBe("publish-input");
  expect((await downloads.resource(person(), objects[0].assetId, objects[0].bindingId, context)).sha256)
    .toBe(candidate.targets[0].fileSha256);
  expect((await f.pg.query("SELECT DISTINCT delivery_mode FROM learn_access_bindings WHERE subject_id='sample-inquiry'")).rows)
    .toEqual([{ delivery_mode: "self_paced_online" }]);
}, 30_000);
