import { afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { createHash } from "node:crypto";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createFileReviewService } from "../src/server/file-review.server";
import { convertDocument } from "../src/server/document-converter.server";
import { createDatabase, type SecurityArchive, type SqlConnection } from "../src/server/platform/database.server";
import { createFileSecurityArchive } from "../scripts/security-archive.mjs";
import { fixture, reset, self, cohort, person } from "./platform-fixture";
import { seedStudy, studyContext } from "./study-fixture";

const origin = "http://127.0.0.1:3020";
const key = "learn/dev/objects/course.txt";
let f: Awaited<ReturnType<typeof fixture>>;
let retire: string, fence: string, permissions: string;
let courseMigrations: string[];
let bytes: Buffer;
let digest: string;
let archiveDirectory: string | undefined;

beforeAll(async () => {
  const sql = new URL("../db/initialization/", import.meta.url);
  [retire, fence, permissions] = await Promise.all([
    "048-retire-offline-teaching.sql", "049-online-retirement-fence.sql", "permissions.sql",
  ].map((file) => readFile(new URL(file, sql), "utf8")));
  courseMigrations = await Promise.all((await readdir(sql)).filter((file) => /^05[0-4]-.*\.sql$/.test(file))
    .sort().map((file) => readFile(new URL(file, sql), "utf8")));
  expect(courseMigrations).toHaveLength(5);
  bytes = await readFile(new URL("../content/fixtures/file-review/source.pdf", import.meta.url));
  digest = createHash("sha256").update(bytes).digest("hex");
}, 30_000);
beforeEach(async () => { f = await fixture(); }, 30_000);
afterEach(async () => {
  await f?.pg.close();
  if (archiveDirectory) await rm(archiveDirectory, { recursive: true, force: true });
  archiveDirectory = undefined;
});

async function migrate() {
  await f.pg.exec(retire);
  await f.pg.exec(fence);
}

async function installCourseMigrations() {
  for (const migration of courseMigrations) await f.pg.exec(migration);
}

async function provision() {
  await f.pg.exec(`
    CREATE ROLE learn_web_runtime NOLOGIN;
    CREATE ROLE learn_worker_runtime NOLOGIN;
    CREATE ROLE learn_preview_runtime NOLOGIN;
    CREATE ROLE learn_conversion_runtime NOLOGIN;
  `);
}

function roleDb(
  role: "learn_web_runtime" | "learn_preview_runtime",
  mode: "fixture" | "real" = "fixture",
  securityArchive?: SecurityArchive,
) {
  return createDatabase({
    securityArchive,
    transaction: (work) => f.pg.transaction(async (tx) => {
      await tx.exec("SET LOCAL ROLE " + role);
      return work(tx as SqlConnection);
    }),
  }, mode);
}

async function registerBytes() {
  await f.pg.query("UPDATE learn_storage_objects SET sha256=$1,size=$2 WHERE object_key=$3", [digest, bytes.length, key]);
  await f.pg.query("UPDATE learn_assets SET current_sha256=$1,mime='application/pdf' WHERE id='course-file'", [digest]);
  await f.pg.query("UPDATE learn_download_targets SET file_sha256=$1,active=true", [digest]);
  await f.pg.exec("UPDATE learn_download_approvals SET approved=true");
}

function runtime(db = f.db) {
  const authority = createFixtureAuthority();
  const app = createRuntime(readConfig({}), authority, fetch, async () => db, undefined, async () => ({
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

it("L20802-EMPTY installs the online schema and least-privilege grants from an empty database", async () => {
  expect((await f.pg.query("SELECT count(*)::int AS n FROM public.learn_accounts")).rows).toEqual([{ n: 0 }]);
  await provision();
  await migrate();
  await installCourseMigrations();
  await f.pg.exec(permissions);
  await f.pg.exec("CREATE ROLE learn_document_runtime NOLOGIN");
  await f.pg.exec(permissions);
  expect((await f.pg.query(`SELECT
    to_regprocedure('public.learn_prepare_document(jsonb,text)') IS NULL AS document_retired,
    has_function_privilege('learn_document_runtime','public.learn_security_archive_state()','EXECUTE') AS document_archive,
    has_function_privilege('learn_web_runtime','public.learn_download_resource(text,text,jsonb)','EXECUTE') AS web_download,
    has_function_privilege('learn_preview_runtime','public.learn_file_review_input(text)','EXECUTE') AS preview_input,
    has_function_privilege('learn_conversion_runtime','public.learn_claim_file_conversion(text,integer)','EXECUTE') AS conversion_claim,
    has_function_privilege('learn_web_runtime','public.learn_online_legacy_target(text,text)','EXECUTE') AS web_course_legacy,
    has_function_privilege('learn_web_runtime','public.learn_install_markdown_release(text,jsonb,jsonb)','EXECUTE') AS web_install,
    has_function_privilege('learn_web_runtime','public.learn_run_test_payment_checks(integer)','EXECUTE') AS web_scan,
    has_function_privilege('learn_worker_runtime','public.learn_run_test_payment_checks(integer)','EXECUTE') AS worker_scan
  `)).rows).toEqual([{
    document_retired: true, document_archive: false, web_download: true, preview_input: true, conversion_claim: true,
    web_course_legacy: true, web_install: false, web_scan: false, worker_scan: true,
  }]);
}, 30_000);

it("L20802-RETIRE rejects retired paths and SQL capabilities after replaying the mixed-data migration", async () => {
  await reset(f.pg);
  await provision();
  await f.pg.exec(`
    INSERT INTO learn_access_bindings
    SELECT 'old-class-download',subject_id,site_state,content_id,asset_id,node_id,lesson_id,
      access_scope,'offline','offline_cohort',audience,purpose,'inherit_lesson',personal_condition,
      condition_digest,release_nonce,stage_key FROM learn_access_bindings WHERE id='file-download';
    INSERT INTO learn_download_targets VALUES('old-target','old-class-download','course-file',repeat('b',64),'cd','old-a',true);
    INSERT INTO learn_download_approvals VALUES('old-target','old-a',true);
    INSERT INTO learn_package_jobs(id,user_id,surface,subject_id,request_key,request_hash,inputs,context,source_digest,state,delegate_expires_at,worker,generation,lease_until)
    VALUES('old-job','u1','learner','s1','old','old','[]','{}','v1','running','2099-01-01','old-w',7,'2099-01-01');
    INSERT INTO learn_storage_objects VALUES('learn/documents/old/source.pdf','course','s1',repeat('0',64),0,'writing');
    INSERT INTO learn_document_exports(id,subject_id,request,source_current_digest,model,recipe_digest,asset_id,object_key,mime)
    VALUES('old-document','s1','{}','v1','{}','recipe','old-document-asset','learn/documents/old/source.pdf','application/pdf');
    GRANT EXECUTE ON FUNCTION learn_enqueue_package(text,text,jsonb,jsonb,integer,timestamptz),
      learn_classroom_command(text,jsonb,text) TO learn_web_runtime;
    GRANT EXECUTE ON FUNCTION learn_complete_package(text,text,bigint,text,text,bigint) TO learn_worker_runtime;
  `);
  await registerBytes();
  await migrate();
  await migrate();
  await installCourseMigrations();
  await f.pg.exec(permissions);
  expect((await f.pg.query("SELECT id,active FROM learn_enrollments WHERE id IN ('e1','ec1') ORDER BY id")).rows)
    .toEqual([{ id: "e1", active: true }, { id: "ec1", active: false }]);
  expect((await f.pg.query("SELECT state,generation,lease_until FROM learn_package_jobs WHERE id='old-job'")).rows)
    .toEqual([{ state: "canceled", generation: 8, lease_until: null }]);
  expect((await f.pg.query("SELECT id,active FROM learn_download_targets ORDER BY id")).rows)
    .toEqual([{ id: "old-target", active: false }, { id: "target", active: true }]);
  expect((await f.pg.query("SELECT target_id,approved FROM learn_download_approvals ORDER BY target_id")).rows)
    .toEqual([{ target_id: "old-target", approved: false }, { target_id: "target", approved: true }]);
  expect((await f.pg.query(`SELECT d.state, o.state AS object_state
    FROM learn_document_exports d JOIN learn_storage_objects o USING (object_key) WHERE d.id='old-document'`)).rows)
    .toEqual([{ state: "failed", object_state: "writing" }]);
  expect((await f.pg.query(`SELECT
    to_regprocedure('public.learn_classroom_command(text,jsonb,text)') IS NOT NULL AS classroom,
    to_regprocedure('public.learn_complete_package(text,text,bigint,text,text,bigint)') IS NOT NULL AS completion`)).rows)
    .toEqual([{ classroom: false, completion: false }]);

  const { call, foreign } = runtime(roleDb("learn_web_runtime"));
  expect((await call("/api/workspace")).status).toBe(200);
  for (const path of ["/api/learner/classes", "/api/teacher/courses/s1", "/api/manage/classes",
    "/api/teacher/assets/course-file/download", "/api/projection/classes/class1/sessions/session1",
    "/api/learner/packages/old-job/download", "/api/learner/packages"]) {
    expect((await call(path)).status, path).toBe(404);
  }
  const original = await call(download());
  expect(original.status).toBe(200);
  expect(Buffer.from(await original.arrayBuffer())).toEqual(bytes);
  const head = await call(download(), "HEAD");
  expect(head.status).toBe(200);
  expect(head.headers.get("content-length")).toBe(String(bytes.length));
  expect((await head.arrayBuffer()).byteLength).toBe(0);
  const partial = await call(download(), "GET", undefined, { range: "bytes=0-7" });
  expect(partial.status).toBe(206);
  expect(Buffer.from(await partial.arrayBuffer())).toEqual(bytes.subarray(0, 8));
  expect((await call(download(), "GET", null)).status).toBe(401);
  expect((await call(download(), "GET", foreign)).status).toBe(403);
  expect((await call(download("old-class-download"))).status).toBe(403);
  expect((await call(download("old-class-download", cohort))).status).toBe(400);
}, 30_000);

it("L20802-ROLLBACK removes older RPCs and rejects transactional re-grants after upgrade", async () => {
  await provision();
  await f.pg.exec(`
    CREATE ROLE learn_document_runtime NOLOGIN;
    CREATE ROLE legacy_document_login NOLOGIN INHERIT;
    GRANT learn_document_runtime TO legacy_document_login;
    GRANT EXECUTE ON FUNCTION public.learn_prepare_document(jsonb,text), public.learn_document_input(text),
      public.learn_finish_document(text,text,bigint,text), public.learn_fail_document(text),
      public.learn_security_archive_state(), public.learn_security_archive_version() TO learn_document_runtime;
    GRANT EXECUTE ON FUNCTION public.learn_people_index(), public.learn_classroom_command(text,jsonb,text)
      TO learn_web_runtime;
    GRANT EXECUTE ON FUNCTION public.learn_complete_package(text,text,bigint,text,text,bigint)
      TO learn_worker_runtime;
  `);
  const archiveGrant = () => f.pg.query(`SELECT
    has_function_privilege('legacy_document_login','public.learn_security_archive_state()','EXECUTE') AS state,
    has_function_privilege('legacy_document_login','public.learn_security_archive_version()','EXECUTE') AS version`);
  expect((await archiveGrant()).rows).toEqual([{ state: true, version: true }]);
  await migrate();
  await f.pg.exec(permissions);
  expect((await archiveGrant()).rows).toEqual([{ state: false, version: false }]);

  for (const [role, signature, call] of [
    ["learn_web_runtime", "learn_people_index()", "learn_people_index()"],
    ["learn_web_runtime", "learn_classroom_command(text,jsonb,text)", "learn_classroom_command(NULL,NULL,NULL)"],
    ["learn_worker_runtime", "learn_complete_package(text,text,bigint,text,text,bigint)", "learn_complete_package(NULL,NULL,NULL,NULL,NULL,NULL)"],
    ["learn_document_runtime", "learn_prepare_document(jsonb,text)", "learn_prepare_document(NULL,NULL)"],
    ["learn_document_runtime", "learn_document_input(text)", "learn_document_input(NULL)"],
    ["learn_document_runtime", "learn_finish_document(text,text,bigint,text)", "learn_finish_document(NULL,NULL,NULL,NULL)"],
    ["learn_document_runtime", "learn_fail_document(text)", "learn_fail_document(NULL)"],
  ]) {
    await expect(f.pg.transaction(async (tx) => {
      await tx.exec("GRANT EXECUTE ON FUNCTION public.learn_security_archive_state() TO learn_document_runtime");
      await tx.exec("GRANT EXECUTE ON FUNCTION public." + signature + " TO " + role);
    })).rejects.toMatchObject({ code: "42883" });
    await expect(f.pg.transaction(async (tx) => {
      await tx.exec("SET LOCAL ROLE " + (role === "learn_document_runtime" ? "legacy_document_login" : role));
      await tx.query("SELECT public." + call);
    })).rejects.toMatchObject({ code: "42883" });
  }
  expect((await archiveGrant()).rows).toEqual([{ state: false, version: false }]);
}, 30_000);

it("L20802-FIRST-BATCH preserves current course admission across both migrations and a 048 replay", async () => {
  await reset(f.pg);
  await seedStudy(f);
  await provision();
  await f.pg.exec(permissions);
  await f.pg.exec("UPDATE learn_subjects SET current_digest=repeat('d',64) WHERE id='study'");
  archiveDirectory = await mkdtemp(join(tmpdir(), "learn-retirement-archive-"));
  const web = roleDb("learn_web_runtime", "real", createFileSecurityArchive(archiveDirectory));
  const { call } = runtime(web);
  const query = new URLSearchParams({ context: JSON.stringify(studyContext) });
  const course = "/api/learner/courses/study?" + query;
  const read = () => web.withIdentity(person(), "learner", (c) =>
    c.query("SELECT public.learn_current_course_snapshot('study',$1::jsonb) AS snapshot", [JSON.stringify(studyContext)]));
  expect((await call(course)).status).toBe(403);
  await migrate();
  expect((await call(course)).status).toBe(403);
  await expect(read()).rejects.toMatchObject({ code: "ACCESS_DENIED", sqlState: "42501" });
  await f.pg.exec(retire);
  expect((await call(course)).status).toBe(403);
  await installCourseMigrations();
  await f.pg.exec(permissions);
  const adp = await call("/api/courses/adp-fde");
  expect(adp.status).toBe(404);
  expect(await adp.json()).toMatchObject({ data: { state: "not_found" } });

  await f.pg.exec(`
    INSERT INTO learn_first_batch_offerings VALUES('study.online',repeat('d',64),'local-review','2099-01-01');
    INSERT INTO learn_first_batch_audience VALUES('study.online','u1','2099-01-01');
  `);
  await expect(read()).resolves.toMatchObject({ rows: [{ snapshot: { course: { subject: { id: "study" } } } }] });
  const approvedCourse = await call(course);
  expect(approvedCourse.status).toBe(200);
  expect(await approvedCourse.json()).toMatchObject({ data: { subject: { id: "study" } } });
  await expect(web.withIdentity(person(), "learner", (c) => c.query(
    "SELECT public.learn_read_current_course_before_controlled('study',$1::jsonb)", [JSON.stringify(studyContext)],
  ))).rejects.toMatchObject({ code: "ACCESS_DENIED", sqlState: "42501" });

  await f.pg.exec("UPDATE learn_subjects SET current_digest=repeat('e',64) WHERE id='study'");
  expect((await call(course)).status).toBe(403);
  await f.pg.exec(`
    UPDATE learn_subjects SET current_digest=repeat('d',64) WHERE id='study';
    UPDATE learn_first_batch_audience SET valid_until='2000-01-01' WHERE user_id='u1';
    UPDATE learn_enrollments SET active=true WHERE id='study-u1';
  `);
  expect((await call(course)).status).toBe(403);
  await f.pg.exec(`
    UPDATE learn_first_batch_audience SET valid_until='2099-01-01' WHERE user_id='u1';
    UPDATE learn_enrollments SET active=true WHERE id='study-u1';
  `);
  expect((await call(course)).status).toBe(200);
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=true; UPDATE learn_recovery_boundary SET quarantined=false");
  expect((await call(course)).status).toBe(403);
}, 30_000);

async function checkOnlineOriginal(convert: typeof convertDocument) {
  await reset(f.pg);
  await provision();
  await migrate();
  await f.pg.exec(permissions);
  await registerBytes();
  await f.pg.exec("UPDATE learn_download_targets SET active=false; INSERT INTO learn_publish_grants VALUES('manager','s1','artifact_review','2099-01-01',false)");
  const web = roleDb("learn_web_runtime");
  const review = createFileReviewService(async () => web, "fixture", {
    registrar: async () => roleDb("learn_preview_runtime"),
    source: async (ref) => {
      expect(ref.fileSha256).toBe(digest);
      return bytes;
    },
    convert,
  });
  const reviewer = person("manager");
  const { call, foreign } = runtime(web);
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
  expect((await call(download(), "GET", foreign)).status).toBe(403);
  expect((await call(download(), "GET", null)).status).toBe(401);
  const original = await call(download());
  expect(original.status).toBe(200);
  expect(Buffer.from(await original.arrayBuffer())).toEqual(bytes);
  const range = { range: "bytes=0-7" };
  const partial = await call(download(), "GET", undefined, range);
  expect(partial.status).toBe(206);
  expect(partial.headers.get("content-range")).toBe("bytes 0-7/" + bytes.length);
  expect(Buffer.from(await partial.arrayBuffer())).toEqual(bytes.subarray(0, 8));
  await review.action(reviewer, "s1", { ...decision, action: "revoke", requestId: "online-revoke" });
  expect((await call(download())).status).toBe(403);
  expect((await call(download(), "HEAD")).status).toBe(403);
  expect((await call(download(), "GET", undefined, range)).status).toBe(403);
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
}

it("L20802-ORIGINAL preserves online PDF review, approval and revocation on the new schema", async () => {
  await checkOnlineOriginal(convertDocument);
}, 45_000);

it("L2I01DEV-ORIGINAL verifies approval and original byte delivery with an injected preview", async () => {
  const png = await readFile(new URL("../content/fixtures/study-media/poster.png", import.meta.url));
  await checkOnlineOriginal(async (input) => {
    expect(input.mime).toBe("application/pdf");
    expect(input.bytes).toEqual(bytes);
    return {
      pages: [{ png, width: png.readUInt32BE(16), height: png.readUInt32BE(20) }],
      converter: "fixture",
    };
  });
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
  await migrate();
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
