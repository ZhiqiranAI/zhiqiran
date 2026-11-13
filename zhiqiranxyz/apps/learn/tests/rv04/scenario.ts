import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CourseManager } from "../../src/course-manager";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { PublishCandidate, PublishPlan } from "@zhiqiranxyz/core/courses/publishing";
import type { RV04Actor, RV04Admission, RV04Input, RV04Job } from "../../scripts/i0202-rv04-admission.mjs";
import { createAuthAdapter, createFixtureAuthority, csrfToken, type AuthConfig, type Principal, type Transport } from "../../src/server/auth.server";
import { classroomCommand, classroomContext } from "../../src/server/classroom.server";
import { importCourse } from "../../src/server/courses.server";
import type { DeliveryObjects } from "../../src/server/delivery-objects.server";
import { createPackageWorker } from "../../src/server/package-worker.server";
import type { LearnDatabase, TransactionDriver } from "../../src/server/platform/database.server";
import { createPreviewWorker } from "../../src/server/preview-worker.server";
import { candidatePreview, publicationAction, publicationContext } from "../../src/server/publishing.server";
import { createRuntime } from "../../src/server/runtime.server";

export const actorSlots = ["editor", "reviewer", "publisher", "teacher", "active-1", "active-2", "alumni"] as const;
export const sha = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
export const historicalPage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXu0AAAAASUVORK5CYII=",
  "base64",
);
const pdfMime = "application/pdf";
const limit = 5 * 1024 * 1024;
type StoreRole = "intake" | "web" | "zipWorker";
type User = RV04Actor | "anonymous";
type Target = PublishCandidate["targets"][number];
type Artifact = PublishPlan["artifacts"][number];
type Context = { kind: "cohort"; classId: string; enrollmentId: string; teachingSessionId: string };

export type Ports = {
  owner: TransactionDriver;
  web: LearnDatabase;
  worker: LearnDatabase;
  objects: Record<StoreRole, DeliveryObjects>;
  auth: AuthConfig;
  transport: Transport;
  authority?: ReturnType<typeof createFixtureAuthority>;
  cookies: Record<RV04Actor, string>;
  actors: Record<RV04Actor, string>;
  approvalDigest: string;
  inWindow(): void;
  absent(role: StoreRole, key: string): Promise<void>;
  anonymousReadDenied(key: string): Promise<void>;
  record(event: string, data: object): void;
};

export async function objectBytes(store: DeliveryObjects, key: string, maxBytes: number) {
  const { stream } = await store.getObjectStream(key, { signal: AbortSignal.timeout(15_000) });
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of stream) {
      const bytes = Buffer.from(chunk);
      size += bytes.length;
      assert(size <= maxBytes, "RV04_OBJECT_LIMIT");
      chunks.push(bytes);
    }
  } finally {
    stream.destroy();
  }
  return Buffer.concat(chunks);
}

function zipEntries(bytes: Buffer) {
  return JSON.parse(execFileSync("python3", ["-I", "-c", `
import hashlib,io,json,sys,zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    assert z.testzip() is None
    m=json.loads(z.read("manifest.json"))
    assert len(m["files"]) == 1 and len(z.namelist()) == 2
    f=m["files"][0]
    assert z.namelist().count(f["name"]) == 1
    b=z.read(f["name"])
    assert hashlib.sha256(b).hexdigest() == f["sha256"] and len(b) == f["size"]
    print(json.dumps(f))
`], { input: bytes, timeout: 5000, maxBuffer: 65536 }).toString());
}

export async function rv04Scenario(packet: RV04Admission, teacher: RV04Input, p: Ports) {
  const { courseId: subject, offeringId: offering, cohorts, packageJobs } = packet.resources;
  const owner = p.owner;
  const sql = <T extends Record<string, unknown>>(query: string, values?: unknown[]) =>
    owner.transaction(c => c.query<T>(query, values));
  const [a, b] = packet.inputs;
  const expiresAt = packet.cleanupEndsAt;
  const byJob = new Map(packageJobs.map(j => [j.requestId, j]));
  const worker = createPackageWorker(async () => p.worker, async () => p.objects.zipWorker);
  const runtime = createRuntime(p.auth, p.authority, p.transport, async () => p.web,
    undefined, async () => p.objects.web, undefined, {
      manualWorker: true,
      jobId(id) {
        const job = byJob.get(id);
        assert(job, "RV04_UNREGISTERED_JOB_REQUEST");
        return job.jobId;
      },
    });
  const adapter = createAuthAdapter(p.auth, p.auth.mode === "fixture" ? p.authority!.transport : p.transport);
  const template: Course = JSON.parse(await readFile(new URL(
    "../../content/fixtures/sample-inquiry.json", import.meta.url), "utf8"));
  const lesson = subject + ".d02";
  const node = lesson + ".node";
  const source = lesson + ".learner";
  const teacherSource = lesson + ".teacher";
  const course: Course = {
    ...template, editorialState: "review_ready",
    subject: { ...template.subject, id: subject, deliveryModes: ["cohort"], contentStatus: "authored" },
    lessons: [{ ...template.lessons[0], id: lesson, code: "D02", blocks: [
      { ...template.lessons[0].blocks[0], id: source, markdown: a.source },
      { ...template.lessons[0].blocks.find(x => x.audience === "teacher")!,
        id: teacherSource, markdown: teacher.source },
    ] }],
    nodes: [{ ...template.nodes[0], id: node, lessonId: lesson, code: "D02", parentId: null }],
    deliveryRules: [],
  };
  let draft: string | null = null;
  const contexts: Context[] = cohorts.map(({ classId }) => ({
    kind: "cohort", classId, enrollmentId: classId + ".rv04-e", teachingSessionId: classId + ".rv04-s",
  }));
  const learner = (i: number) => cohorts[i].slot as RV04Actor;
  const principal = new Map<RV04Actor, Principal>();
  const pkgCount = async () => Number((await sql("SELECT count(*) n FROM learn_package_jobs")).rows[0].n);

  function request(actor: User, route: string, method = "GET", range?: string, body?: object) {
    const headers = new Headers();
    if (actor !== "anonymous") headers.set("Cookie", p.cookies[actor]);
    if (range) headers.set("Range", range);
    if (body && actor !== "anonymous") {
      headers.set("Origin", p.auth.origin);
      headers.set("X-CSRF-Token", csrfToken(principal.get(actor)!.sessionId, p.auth));
      headers.set("Content-Type", "application/json");
    }
    return new Request(p.auth.origin + route, { method, headers,
      body: body ? JSON.stringify(body) : undefined });
  }

  async function hit(actor: User, label: string, route: string, status: number,
    method = "GET", range?: string, body?: object) {
    p.inWindow();
    const response = await runtime.api(request(actor, route, method, range, body));
    const bytes = Buffer.from(await response.arrayBuffer());
    const mime = response.headers.get("content-type");
    let code: string | undefined, requestId: string | undefined;
    if (mime?.includes("application/json")) {
      const value = JSON.parse(bytes.toString());
      code = value.error?.code;
      requestId = value.requestId;
    }
    p.record("http", { actor, route: label, method, range, status: response.status, requestId,
      code, mime, size: bytes.length, ...(response.ok ? { sha256: sha(bytes) } : {}) });
    assert.equal(response.status, status, label);
    assert(response.headers.get("cache-control")?.includes("no-store"), label);
    if (status >= 400) {
      assert(mime?.includes("application/json"), label);
      assert(!response.headers.has("Location") && !response.headers.has("Content-Range"), label);
      const json = JSON.parse(bytes.toString());
      assert(json.error && !json.data && Object.keys(json).every(k => ["error", "requestId"].includes(k)), label);
      assert(!/(?:%PDF-|iVBORw0K|objectKey|securityToken|previewDigest|https?:\/\/|Signature=)/i.test(bytes.toString()), label);
    }
    return bytes;
  }

  function file(target: Target, surface: "learner" | "teacher", ctx?: Context) {
    const query = new URLSearchParams({ bindingId: target.bindingId });
    if (ctx) query.set("context", JSON.stringify(ctx));
    return "/api/" + surface + "/assets/" + target.assetId + "/download?" + query;
  }

  async function denyFile(actor: User, label: string, route: string) {
    for (const [method, range] of [["GET", undefined], ["HEAD", undefined], ["GET", "bytes=0-7"]] as const)
      await hit(actor, label, route, 403, method, range);
  }

  function input(target: Target, i: number, job: RV04Job) {
    return { requestId: job.requestId, inputs: [{ assetId: target.assetId, bindingId: target.bindingId }],
      context: contexts[i], delegateSeconds: 120 };
  }

  async function saveSource(value: RV04Input) {
    course.lessons[0].blocks[0].markdown = value.source;
    draft = (await importCourse(p.web, principal.get("editor")!, course, draft)).draftDigest;
  }

  async function importPdf(value: RV04Input): Promise<Artifact> {
    const classification = value.version === "teacher" ? "teacher" : "learner";
    const sourceId = classification === "teacher" ? teacherSource : source;
    const assetId = subject + "." + value.version;
    assert.equal(sha(value.pdf), value.fileSha256);
    assert.equal(sha(value.source), value.sourceSha256);
    const draft = (await sql<{ payload: Course }>(
      "SELECT payload FROM learn_subject_drafts WHERE subject_id=$1", [subject])).rows[0]?.payload;
    const block = draft?.lessons[0].blocks.find(x => x.id === sourceId);
    assert.equal(block?.markdown, value.source);
    assert.equal(block?.audience, classification);
    await p.absent("intake", value.key);
    const written = await p.objects.intake.putObject(value.key, Readable.from(value.pdf), {
      contentType: pdfMime, maxBytes: limit, signal: AbortSignal.timeout(15_000),
    });
    assert.deepEqual(written, { size: value.pdf.length, sha256: value.fileSha256 });
    assert.equal(sha(await objectBytes(p.objects.web, value.key, limit)), value.fileSha256);
    await owner.transaction(async c => {
      await c.query("INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready')",
        [value.key, subject, value.fileSha256, value.pdf.length]);
      await c.query("INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,$2,$3,$4,$5,$6)",
        [assetId, subject, value.key, value.fileSha256, pdfMime, classification]);
      await c.query("INSERT INTO learn_artifact_dependencies VALUES($1,'content',$2,$3)", [assetId, sourceId, value.sourceSha256]);
      await c.query("SELECT learn_register_artifact_generation($1,$2)", [assetId, value.fileSha256]);
      await c.query("INSERT INTO learn_audit_events(actor_user_id,action,target_id) VALUES($1,'rv04.licensed.intake',$2)",
        [p.actors.editor, assetId]);
    });
    p.record("input", { version: value.version, classification, fileSha256: value.fileSha256,
      sourceSha256: value.sourceSha256, permitSha256: value.permitSha256, size: value.pdf.length });
    return { assetId, nodeId: node, offeringId: classification === "teacher" ? null : offering,
      audience: classification, required: true, release: "lesson", purpose: "download" };
  }

  async function candidate(artifacts: Artifact[], approvals: RV04Input[]) {
    const editor = principal.get("editor")!, reviewer = principal.get("reviewer")!;
    const before = await publicationContext(p.web, editor, subject);
    const plan: PublishPlan = {
      target: "formal", releaseScope: "L1-offline-teaching",
      offeringIds: [offering], trialUsers: [], trialUntil: expiresAt, artifacts,
    };
    const { candidateId } = await publicationAction(p.web, editor, subject, {
      action: "prepare", expectedDraftDigest: draft!, expectedCurrentDigest: before.currentDigest, plan,
    }) as { candidateId: string };
    const readCandidate = async () => {
      const c = (await publicationContext(p.web, reviewer, subject)).candidates.find(x => x.id === candidateId);
      assert(c, "RV04_PUBLICATION_CANDIDATE");
      return c;
    };
    const c = await readCandidate();
    await candidatePreview(p.web, reviewer, subject, c.id, c.candidateDigest, "management");
    for (const kind of ["content", "safety", "teaching"] as const)
      await publicationAction(p.web, reviewer, subject, {
        action: "review", kind, candidateId: c.id, candidateDigest: c.candidateDigest,
        approved: true, evidence: "RV04_SCRATCH_APPROVAL:" + p.approvalDigest,
      });
    for (const approved of approvals) {
      const target = c.targets.find(t => t.assetId === subject + "." + approved.version);
      assert(target && artifacts.some(x => x.assetId === target.assetId));
      assert.equal(target.fileSha256, approved.fileSha256);
      assert.equal(sha(await objectBytes(p.objects.web, approved.key, limit)), approved.fileSha256);
      const selection = { candidateId: c.id, candidateDigest: c.candidateDigest,
        targetId: target.id, fingerprint: target.fingerprint };
      const reviewDigest = sha(JSON.stringify([p.approvalDigest, selection, approved.permitSha256,
        approved.fileSha256, approved.sourceSha256, reviewer.userId]));
      await publicationAction(p.web, reviewer, subject, {
        action: "artifact-review", ...selection, approved: true, evidence: "RV04_OFFLINE:" + reviewDigest,
      });
      p.record("approval", { version: approved.version, ...selection, reviewDigest,
        permitSha256: approved.permitSha256, fileSha256: approved.fileSha256, reviewer: "reviewer" });
    }
    return readCandidate();
  }

  async function publish(c: PublishCandidate) {
    await sql(`INSERT INTO learn_publish_formal_admissions VALUES($1,$2,$3,'L1-offline-teaching',
      $4,$4,$4,$4,$5,$6,false)`,
      [c.id, c.candidateDigest, c.publishNonce, p.approvalDigest, p.actors.reviewer, expiresAt]);
    await publicationAction(p.web, principal.get("publisher")!, subject, {
      action: "publish", candidateId: c.id, candidateDigest: c.candidateDigest,
      publishNonce: c.publishNonce, expectedDraftDigest: c.draftDigest,
      expectedCurrentDigest: c.baseDigest, expectedReviewRevision: c.reviewRevision,
    });
  }

  async function open(i: number) {
    const ctx = contexts[i];
    const t = principal.get("teacher")!;
    const view = await classroomContext(p.web, t, ctx.classId);
    await classroomCommand(p.web, t, ctx.classId, { action: "open_initial",
      sessionId: ctx.teachingSessionId, requestId: randomUUID(), expectedRevision: view.revision,
      expectedPolicy: view.policyFingerprint });
  }

  const reviewRoute = "/api/manage/courses/" + subject + "/file-reviews";
  async function seedHistory(t: Target) {
    const id = randomUUID();
    await owner.transaction(async c => {
      await c.query(`INSERT INTO learn_file_review_requests(id,subject_id,binding_id,asset_id,actor_id,
        file_sha256,condition_digest,audience,purpose,delivery_method,fingerprint,approval_nonce,state)
        SELECT $1,$2,b.id,b.asset_id,$3,$4,b.condition_digest,b.audience,b.purpose,'original_file',
          public.learn_file_review_fingerprint(b.id),$5,'prepared' FROM learn_access_bindings b WHERE b.id=$6`,
        [id, subject, p.actors.reviewer, t.fileSha256, randomUUID(), t.bindingId]);
      const fp = (await c.query<{ fingerprint: string }>(
        "SELECT fingerprint FROM learn_file_review_requests WHERE id=$1", [id])).rows[0].fingerprint;
      await c.query("SELECT public.learn_register_file_review($1,$2,$3::jsonb,$4)", [id, fp,
        JSON.stringify([{ png: historicalPage.toString("base64"), width: 1, height: 1 }]), "rv04-offline-probe"]);
    });
    return id;
  }

  async function historyReadback(id: string, current: boolean) {
    const row = (await sql(`SELECT public.learn_file_review_current(r.id) current,
      r.state, p.digest FROM learn_file_review_requests r JOIN learn_file_review_pages p ON p.review_id=r.id
      WHERE r.id=$1 AND p.page_no=1`, [id])).rows[0];
    assert.deepEqual(row, { current, state: "rendered", digest: sha(historicalPage) });
    p.record("historical-page", { current, state: row.state, pageSha256: row.digest });
  }

  const previewCounts = async () => (await sql(`SELECT
    (SELECT count(*)::int FROM learn_file_review_requests) reviews,
    (SELECT count(*)::int FROM learn_file_review_commands) commands,
    (SELECT count(*)::int FROM learn_file_review_reads) reads,
    (SELECT count(*)::int FROM learn_file_conversion_leases) leases`)).rows[0];

  async function teacherDenied(t: Target, version: "A" | "B") {
    const jobsBefore = await pkgCount();
    for (const [i, ctx] of contexts.entries()) {
      const actor = learner(i);
      await hit(actor, "teacher-original", file(t, "teacher"), 403);
      await hit(actor, "learner-replayed-teacher-binding", file(t, "learner", ctx), 403);
      const job = packageJobs.find(j => j.version === version && j.cohort === actor)!;
      await hit(actor, "teacher-zip-denial", "/api/learner/packages", 403, "POST", undefined, input(t, i, job));
      const listing = await runtime.course(request(actor, "/"), "learner", subject, ctx);
      assert(listing.delivery.items.every(item => item.bindingId !== t.bindingId && item.assetId !== t.assetId));
    }
    assert.equal(await pkgCount(), jobsBefore);
  }

  async function positiveZip(i: number, t: Target, version: "A" | "B", teacherTarget: Target) {
    const actor = learner(i);
    const job = packageJobs.find(j => j.version === version && j.cohort === actor)!;
    const queued = JSON.parse((await hit(actor, "learner-zip-enqueue", "/api/learner/packages",
      202, "POST", undefined, input(t, i, job))).toString());
    assert.equal(queued.data.id, job.jobId);
    p.inWindow();
    assert.deepEqual(await worker.tick("rv04-zip-worker"), { state: "succeeded" });
    const link = "/api/learner/packages/" + job.jobId + "/download";
    const bytes = await hit(actor, "learner-zip", link, 200);
    const entry = zipEntries(bytes);
    assert.equal(entry.sha256, t.fileSha256);
    assert.equal(entry.distribution.bindingId, t.bindingId);
    assert.equal(entry.distribution.classification, "learner");
    assert.notEqual(entry.distribution.bindingId, teacherTarget.bindingId);
    assert.notEqual(entry.sha256, teacher.fileSha256);
    const row = (await sql("SELECT generation,output_key,state FROM learn_package_jobs WHERE id=$1", [job.jobId])).rows[0];
    assert.deepEqual({ ...row, generation: Number(row.generation) },
      { generation: job.generation, output_key: job.key, state: "succeeded" });
    p.record("zip", { cohort: actor, version, jobId: job.jobId, generation: job.generation,
      outputSha256: sha(bytes), entrySha256: entry.sha256, crc: "PASS" });
    return { link, digest: sha(bytes) };
  }

  async function pre() {
    assert.equal(p.auth.filePreviewDisabled, true);
    await hit("anonymous", "health", "/api/health", 200);
    for (const slot of actorSlots) {
      const who = await adapter.session(request(slot, "/"));
      assert(who && who.userId === p.actors[slot] && Date.parse(who.expiresAt) >= Date.parse(packet.runnerStopsAt),
        "RV04_ACTOR_SESSION");
      principal.set(slot, who);
    }
    const existing = (await sql(`SELECT
      (SELECT count(*)::int FROM learn_accounts) accounts,
      (SELECT count(*)::int FROM learn_subjects) subjects,
      (SELECT count(*)::int FROM learn_storage_objects) objects,
      (SELECT count(*)::int FROM learn_package_jobs) jobs`)).rows[0];
    assert.deepEqual(existing, { accounts: 0, subjects: 0, objects: 0, jobs: 0 });
    for (const value of [a, b, teacher]) await p.absent("web", value.key);
    for (const job of packageJobs) await p.absent("web", job.key);
    p.record("pre", { actorSlots, cohorts: cohorts.map(x => x.slot),
      inputSlots: ["A", "B", "teacher"], absentZipKeys: packageJobs.length,
      historicalPageSha256: sha(historicalPage), filePreviewDisabled: true });
  }

  async function run(closedPreview = false) {
    assert.equal(principal.size, actorSlots.length, "RV04_PRE_REQUIRED");
    await owner.transaction(async c => {
      for (const slot of actorSlots) await c.query("INSERT INTO learn_accounts(user_id) VALUES($1)", [p.actors[slot]]);
      await c.query("INSERT INTO learn_course_creators VALUES($1,$2,false)", [p.actors.editor, expiresAt]);
    });
    await saveSource(a);
    await owner.transaction(async c => {
      await c.query("INSERT INTO learn_offerings VALUES($1,$2,'offline_cohort')", [offering, subject]);
      await c.query(`INSERT INTO learn_publish_grants SELECT $1,$2,cap,$3,false
        FROM unnest(ARRAY['content_review','safety_review','teaching_review','artifact_review']) cap`,
        [p.actors.reviewer, subject, expiresAt]);
      await c.query("INSERT INTO learn_publish_grants VALUES($1,$2,'publish',$3,false)", [p.actors.publisher, subject, expiresAt]);
      await c.query("INSERT INTO learn_subject_grants VALUES($1,$2,'teacher','read',false,$3)", [p.actors.teacher, subject, expiresAt]);
      for (const [i, ctx] of contexts.entries()) {
        await c.query("INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES($1,$2,$3,$4)", [ctx.classId, subject, offering, expiresAt]);
        await c.query("INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES($1,$2,$3)", [ctx.classId, p.actors[learner(i)], expiresAt]);
        await c.query("INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES($1,$2,$3,$4,'offline_cohort',$5,$6)",
          [ctx.enrollmentId, p.actors[learner(i)], subject, offering, ctx.classId, expiresAt]);
        await c.query("INSERT INTO learn_class_teachers VALUES($1,$2,$3,false)", [ctx.classId, p.actors.teacher, expiresAt]);
      }
    });
    const teach = await importPdf(teacher);
    const oldSpec = await importPdf(a);
    const old = await candidate([teach, oldSpec], [teacher, a]);
    await publish(old);
    const t = old.targets.find(x => x.assetId === teach.assetId)!;
    assert.equal(sha(await hit("teacher", "teacher-original", file(t, "teacher"), 200)), teacher.fileSha256);
    const classes = (await sql(`SELECT a.classification asset, s.classification source, o.classification object
      FROM learn_assets a JOIN learn_source_classifications s ON s.sha256=a.current_sha256
      JOIN learn_object_security o ON o.object_key=a.object_key WHERE a.id=$1`, [teach.assetId])).rows[0];
    assert.deepEqual(classes, { asset: "teacher", source: "teacher", object: "teacher" });
    p.record("teacher-classification", classes);
    await owner.transaction(async c => {
      for (const ctx of contexts) await c.query(
        "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES($1,$2,$3,$4,$5,false)",
        [ctx.teachingSessionId, ctx.classId, subject, offering, lesson]);
    });
    for (const i of [0, 1, 2]) await open(i);
    await sql("UPDATE learn_classes SET state='archived',alumni_access_enabled=true WHERE id=$1", [contexts[2].classId]);
    const assertAlumni = async () => assert.deepEqual((await sql(
      "SELECT state,alumni_access_enabled FROM learn_classes WHERE id=$1", [contexts[2].classId])).rows,
      [{ state: "archived", alumni_access_enabled: true }]);
    if (closedPreview) await teacherDenied(t, "A");

    const at = old.targets.find(x => x.assetId === oldSpec.assetId)!;
    const oldHistory = await seedHistory(at);
    await historyReadback(oldHistory, true);
    for (const i of [0, 1]) await open(i);
    await assertAlumni();
    const oldZips = [];
    for (const [i, ctx] of contexts.entries()) {
      assert.equal(sha(await hit(learner(i), "A-original", file(at, "learner", ctx), 200)), a.fileSha256);
      oldZips.push(await positiveZip(i, at, "A", t));
    }

    await saveSource(b);
    for (const [i, ctx] of contexts.entries()) {
      assert.equal(sha(await hit(learner(i), "A-during-B-draft", file(at, "learner", ctx), 200)), a.fileSha256);
      assert.equal(sha(await hit(learner(i), "A-zip-during-B-draft", oldZips[i].link, 200)), oldZips[i].digest);
    }
    await publish(await candidate([teach], [teacher]));
    for (const i of [0, 1]) await open(i);
    assert.equal(sha(await objectBytes(p.objects.web, a.key, limit)), a.fileSha256);
    await historyReadback(oldHistory, false);
    for (const [i, ctx] of contexts.entries()) {
      await denyFile(learner(i), "stale-A-original", file(at, "learner", ctx));
      await denyFile(learner(i), "stale-A-zip", oldZips[i].link);
      const job = packageJobs.find(j => j.version === "A" && j.cohort === learner(i))!;
      assert.equal(sha(await objectBytes(p.objects.web, job.key, 32 * 1024 * 1024)), oldZips[i].digest);
    }

    const freshSpec = await importPdf(b);
    const unapproved = await candidate([teach, freshSpec], [teacher]);
    await assert.rejects(() => publish(unapproved), { code: "DATA_CONFLICT" });
    const pending = await candidate([teach, { ...freshSpec, required: false }], [teacher]);
    await publish(pending);
    const bt = pending.targets.find(x => x.assetId === freshSpec.assetId)!;
    assert.equal(bt.approved, false);
    for (const i of [0, 1]) await open(i);
    await assertAlumni();
    const currentHistory = await seedHistory(bt);
    await historyReadback(currentHistory, true);
    const counts = await previewCounts();
    if (closedPreview) {
      const view = await runtime.courseManagement(request("editor", "/manage/courses"));
      assert(view.subjects.some(row => row.id === subject), "RV07_MANAGEMENT_COURSE_MISSING");
      const render = (filePreviewDisabled: boolean) => renderToStaticMarkup(
        createElement(CourseManager, { data: { ...view, filePreviewDisabled } }),
      );
      const href = `href="/manage/courses/${subject}/file-reviews"`;
      assert(render(false).includes(href), "RV07_UI_CONTROL_MISSING");
      assert.equal(view.filePreviewDisabled, true);
      assert(!render(view.filePreviewDisabled).includes(href), "RV07_UI_PREVIEW_VISIBLE");
      p.record("preview-ui", { coursePresent: true, enabledControlHasLink: true, disabledHasLink: false });
    }
    for (const id of [oldHistory, currentHistory]) {
      for (const actor of ["reviewer", "active-1", "anonymous"] as const)
        await hit(actor, "historical-preview", reviewRoute + "/" + id + "/pages/1", 404);
    }
    await hit("reviewer", "preview-index", reviewRoute, 404);
    await assert.rejects(() => runtime.fileReviewManagement(request("reviewer", reviewRoute), subject), { code: "NOT_FOUND" });
    await hit("reviewer", "preview-prepare", reviewRoute, 404, "POST", undefined, {
      action: "prepare", requestId: randomUUID(), bindingId: bt.bindingId,
      expectedFingerprint: (await sql<{ fingerprint: string }>(
        "SELECT public.learn_file_review_fingerprint($1) fingerprint", [bt.bindingId])).rows[0].fingerprint,
      deliveryMethod: "original_file",
    });
    await hit("reviewer", "pending-review-original", reviewRoute + "/" + currentHistory + "/original", 404);
    let conversionCalls = 0;
    const disabledPort = async (): Promise<never> => {
      conversionCalls++;
      throw Error("RV04_PREVIEW_DISPATCHED");
    };
    const preview = createPreviewWorker(disabledPort, disabledPort, disabledPort, undefined, p.auth.filePreviewDisabled);
    assert.equal(await preview.tick("rv04-disabled"), null);
    assert.deepEqual(await previewCounts(), counts);
    assert.equal(conversionCalls, 0);
    p.record("preview-denial", { before: counts, after: await previewCounts(), conversionCalls, managementSsrDenied: true });

    await p.anonymousReadDenied(b.key);
    assert.equal(sha(await objectBytes(p.objects.web, b.key, limit)), b.fileSha256);
    await hit("anonymous", "pending-original", file(bt, "learner", contexts[0]), 401);
    for (const [i, ctx] of contexts.entries()) {
      await hit(learner(i), "pending-original", file(bt, "learner", ctx), 403);
      if (i === 0) {
        await hit(learner(i), "pending-original", file(bt, "learner", ctx), 403, "HEAD");
        await hit(learner(i), "pending-original", file(bt, "learner", ctx), 403, "GET", "bytes=0-7");
      }
      const job = packageJobs.find(j => j.version === "B" && j.cohort === learner(i))!;
      await hit(learner(i), "pending-zip", "/api/learner/packages", 403, "POST", undefined, input(bt, i, job));
      await p.absent("web", job.key);
    }
    assert.equal(await pkgCount(), 3);
    const approved = await candidate([teach, freshSpec], [teacher, b]);
    await publish(approved);
    const next = approved.targets.find(x => x.assetId === freshSpec.assetId)!;
    const nextTeacher = approved.targets.find(x => x.assetId === teach.assetId)!;
    for (const i of [0, 1]) await open(i);
    await assertAlumni();
    if (closedPreview) await teacherDenied(nextTeacher, "B");
    const deliveredZips: string[] = [];
    for (const [i, ctx] of contexts.entries()) {
      const actor = learner(i), url = file(next, "learner", ctx);
      assert.equal(sha(await hit(actor, "approved-B", url, 200)), b.fileSha256);
      await hit(actor, "approved-B", url, 200, "HEAD");
      assert.deepEqual(await hit(actor, "approved-B", url, 206, "GET", "bytes=0-7"), b.pdf.subarray(0, 8));
      deliveredZips.push((await positiveZip(i, next, "B", nextTeacher)).link);
      await hit(actor, "stale-A-original", file(at, "learner", ctx), 403);
      await hit(actor, "stale-A-zip", oldZips[i].link, 403);
    }
    await hit("active-2", "cross-cohort", file(next, "learner", contexts[0]), 403);
    await sql("UPDATE learn_classes SET alumni_access_enabled=false WHERE id=$1", [contexts[2].classId]);
    await hit("alumni", "alumni-revoked", file(next, "learner", contexts[2]), 403);
    await denyFile("alumni", "revoked-alumni-zip", deliveredZips[2]);
    if (closedPreview) {
      await p.anonymousReadDenied(a.key);
      await p.anonymousReadDenied(teacher.key);
      await p.anonymousReadDenied(packageJobs[0].key);
    }
    assert.equal(await pkgCount(), 6);
  }
  return { pre, run };
}
