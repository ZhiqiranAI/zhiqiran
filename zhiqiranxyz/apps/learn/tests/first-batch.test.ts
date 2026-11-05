import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import manifest from "../content/fixtures/first-batch.json";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";
import { studyContext } from "./study-fixture";
import { currentCourse } from "../src/server/courses.server";
import { claimSelf, commandSelf, selfIndex } from "../src/server/self-entitlements.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { accountData, operationsData } from "../src/server/operations.server";
import { sweepMockDelivery } from "../src/server/mock-delivery-worker.server";
import { workspaceSummary } from "../src/server/workspace.server";

let f: Awaited<ReturnType<typeof fixture>>;
let app: Awaited<ReturnType<typeof seedReviews>>;
let directory: string;
const approved = manifest.selfStudy;
const origin = "http://127.0.0.1:3020";
const enroll = { kind: "self_paced", enrollmentId: "old-adp" } as const;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "learn-first-batch-"));
  f = await fixture();
  app = await seedReviews(f, directory);
  await f.pg.exec(`
    INSERT INTO learn_subjects VALUES('adp-fde','PRIVATE_ADP_TITLE',repeat('b',64));
    INSERT INTO learn_offerings VALUES('adp-online','adp-fde','self_paced_online');
    INSERT INTO learn_people_admins VALUES ('manager','study','2099-01-01',false),('manager','adp-fde','2099-01-01',false);
    INSERT INTO learn_course_editors VALUES('manager','adp-fde','2099-01-01',false);
    INSERT INTO learn_current_courses VALUES('adp-fde','{"subject":{"id":"adp-fde","title":"PRIVATE_ADP_TITLE","deliveryModes":["self_paced"]},"lessons":[]}',repeat('b',64));
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
      VALUES('old-adp','u1','adp-fde','adp-online','self_paced_online','2099-01-01');
    INSERT INTO learn_self_policies VALUES('study.online','login_claim',7,1),('adp-online','login_claim',7,1);
    INSERT INTO learn_goals(id,user_id,enrollment_id,objective) VALUES('old-adp-goal','u1','old-adp','PRIVATE_ADP_GOAL');
    INSERT INTO learn_operations_grants VALUES('manager','2099-01-01',false);
    INSERT INTO learn_lessons VALUES('adp-fde.lesson','adp-fde');
    INSERT INTO learn_nodes(id,subject_id,hidden) VALUES('adp-fde.node','adp-fde',false);
    INSERT INTO learn_storage_objects VALUES('learn/test/private-adp.txt','course','adp-fde',repeat('c',64),5,'ready');
    INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification)
      VALUES('old-adp-file','adp-fde','learn/test/private-adp.txt',repeat('c',64),'text/plain','learner');
    INSERT INTO learn_access_bindings(id,subject_id,asset_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)
      VALUES('old-adp-download','adp-fde','old-adp-file','adp-fde.node','adp-fde.lesson','published','learner_delivery',
        'adp-online','self_paced_online','learner','download','self_paced_prerequisite','adp-condition','adp-nonce');
    UPDATE learn_subjects SET current_digest=repeat('d',64) WHERE id='study';
    UPDATE learn_runtime_boundary SET allow_local_controlled=false;
  `);
  await f.pg.query(`INSERT INTO learn_first_batch_offerings
    SELECT $1,content_digest,$2,'2099-01-01' FROM learn_current_courses WHERE subject_id=$3`,
    [approved.offeringId, approved.reviewRef, approved.subjectId]);
  await f.pg.query(`INSERT INTO learn_first_batch_audience
    SELECT $1,unnest($2::text[]),'2099-01-01'`, [approved.offeringId, approved.learnerIds]);
}, 20000);
afterEach(async () => {
  await f?.pg.close();
  await rm(directory, { recursive: true, force: true });
});

it("L20801-SELF admits only the registered digest and audience through study and assigned mentor feedback", async () => {
  for (const [path, digest] of Object.entries(approved.sources))
    expect(createHash("sha256").update(await readFile(new URL("../content/" + path, import.meta.url))).digest("hex")).toBe(digest);
  expect(manifest.formalContent).toEqual([]);
  expect(manifest.formalAudience).toEqual([]);
  const learner = person(approved.learnerIds[0]);
  expect((await selfIndex(f.db, learner)).offerings.map((o) => o.id)).toEqual([approved.offeringId]);
  expect((await selfIndex(f.db, person("u2"))).offerings).toEqual([]);
  expect(await workspaceSummary(f.db, learner)).toMatchObject({ selfPaced: 1, cohort: 1 });
  expect(await claimSelf(f.db, learner, { offeringId: approved.offeringId, expectedPolicyRevision: 1 }))
    .toMatchObject({ enrollmentId: studyContext.enrollmentId });
  await expect(claimSelf(f.db, person("u2"), { offeringId: approved.offeringId, expectedPolicyRevision: 1 }))
    .rejects.toThrow("ACCESS_DENIED");

  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }), auth,
    fetch, async () => f.db, undefined, async () => app.objects);
  const cookie = "zr_xyz_session=" + auth.login(learner.userId);
  for (const kind of approved.lessonKinds) {
    const response = await runtime.api(new Request(origin + "/api/learner/courses/study/study/" +
      "study." + kind + "?context=" + encodeURIComponent(JSON.stringify(studyContext)), { headers: { cookie } }));
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({ status: "ready" });
  }

  expect((await operationsData(f.db, person(approved.managerId))).firstBatch).toMatchObject({
    learners: 1, started: 0, confirmedRetests: 0, startsByDay: [],
  });
  const attempt = await app.start();
  await app.submit(attempt);
  expect((await app.reviews.queue(person(approved.mentorId)))[0]).toMatchObject({ attemptId: attempt });
  await expect(app.reviews.read(person("u2"), attempt)).rejects.toThrow("ACCESS_DENIED");
  await app.reviews.decide(person(approved.mentorId), attempt, await app.decision(attempt, approved.mentorId));
  expect(await app.reviews.status(learner, attempt)).toMatchObject({
    currentResult: "mentor_confirmed",
    feedback: [expect.objectContaining({ publicFeedback: "已依据提交原件核对关键事实。" })],
  });
  expect(JSON.stringify(await app.reviews.status(learner, attempt))).not.toContain("内部复核提示");
  expect((await app.pre.view(learner, approved.subjectId, studyContext)).tasks)
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: "study.mentor", satisfied: true })]));
  const feedback = await app.reviews.status(learner, attempt);
  expect(feedback.headId).toBeTruthy();
  await app.reviews.confirmFirstRetest(learner, attempt, {
    confirm: "CONFIRM_FIRST_RETEST", reviewId: feedback.headId, reviewRevision: feedback.revision,
  });
  const metrics = (await operationsData(f.db, person(approved.managerId))).firstBatch;
  expect(metrics).toMatchObject({ learners: 1, started: 1, confirmedRetests: 1, scheduledRetests: 0,
    recordedRetests: 0, startsByDay: [{ day: expect.any(String), learners: 1 }] });
  expect(JSON.stringify(metrics)).not.toMatch(/u1|study-u1|依据提交原件/);
  await expect(operationsData(f.db, learner)).rejects.toThrow("ACCESS_DENIED");
  await f.pg.exec("UPDATE learn_first_batch_offerings SET content_digest=repeat('f',64)");
  await expect(currentCourse(f.db, learner, "learner", approved.subjectId, studyContext)).rejects.toThrow("ACCESS_DENIED");
});

it("L20801-CLOSED rejects old ADP grants, direct certification paths and privileged mutations before dispatch", async () => {
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }), auth,
    fetch, async () => f.db, undefined, async () => app.objects);
  const learner = person();
  const ctx = encodeURIComponent(JSON.stringify(enroll));
  const get = (path: string, who?: string) => runtime.api(new Request(origin + path, {
    headers: who ? { cookie: "zr_xyz_session=" + auth.login(who) } : {},
  }));
  const course = "/api/learner/courses/adp-fde";
  expect((await get(course + "?context=" + ctx)).status).toBe(401);
  for (const path of [
    course + "?context=" + ctx,
    course + "/prerequisites?questionBank=1&context=" + ctx,
    course + "/prerequisites?practice=1&mock=1&paper=m1&context=" + ctx,
    course + "/prerequisites?certificationFeedback=1",
    "/api/learner/assets/old-adp-file/download?bindingId=old-adp-download&context=" + ctx,
    "/api/learner/assessments",
    "/api/learner/remediation",
  ]) expect((await get(path, "u1")).status, path).toBe(403);
  for (const query of ["certification=1", "questionBank=1", "questionBank=1&blueprint=1", "certificationFeedback=1"])
    expect((await get("/api/manage/courses/adp-fde/prerequisites?" + query, "manager")).status).toBe(403);
  await expect(claimSelf(f.db, learner, { offeringId: "adp-online", expectedPolicyRevision: 1 }))
    .rejects.toThrow("ACCESS_DENIED");
  await expect(commandSelf(f.db, person("manager"), { action: "policy", offeringId: "adp-online",
    expectedRevision: 1, claimMode: "login_claim", durationDays: 7, requestId: randomUUID(),
  })).rejects.toThrow("ACCESS_DENIED");
  const editorCookie = "zr_xyz_session=" + auth.login("manager");
  const { data: session } = await (await runtime.api(new Request(origin + "/api/auth/session", {
    headers: { cookie: editorCookie },
  }))).json();
  const response = await runtime.api(new Request(origin + "/api/manage/courses/adp-fde/prerequisites?questionBank=1&blueprint=1", {
    method: "POST",
    headers: { cookie: editorCookie, origin, "content-type": "application/json", "x-csrf-token": session.csrfToken },
    body: JSON.stringify({ action: "retire_revision", ref: { id: "q.closed", revision: 1 } }),
  }));
  expect(response.status).toBe(403);
  const exported = await accountData(f.db, learner, true);
  expect(exported.assessment).toEqual({ reports: [], plans: [] });
  expect(JSON.stringify(exported)).not.toMatch(/PRIVATE_ADP_|old-adp/);
  expect(await sweepMockDelivery(f.db)).toBe(false);
  await expect(f.db.withIdentity(learner, "learner", (c) =>
    c.query("SELECT learn_qa_generation('old-adp','adp-fde') generation")))
    .resolves.toMatchObject({ rows: [{ generation: null }] });
});

it("L20801-ROLES keeps prior SQL bodies private and leaves recovery closed until admission is re-entered", async () => {
  await f.pg.exec("CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime");
  expect((await f.pg.query(`WITH setting AS MATERIALIZED (SELECT set_config('learn.runtime_mode','real',true))
    SELECT public.learn_first_batch_enforced() enforced FROM setting`)).rows).toEqual([{ enforced: true }]);
  await f.pg.exec(await readFile(new URL("../db/initialization/permissions.sql", import.meta.url), "utf8"));
  expect((await f.pg.query(`SELECT
    has_table_privilege('learn_web_runtime','learn_first_batch_audience','INSERT') web_register,
    has_table_privilege('learn_worker_runtime','learn_first_batch_offerings','SELECT') worker_list,
    has_function_privilege('learn_web_runtime','learn_mock_report_pre_batch(uuid,boolean,jsonb,jsonb,text)','EXECUTE') raw_report,
    has_function_privilege('learn_worker_runtime','learn_mock_sweep_pre_batch()','EXECUTE') raw_sweep`)).rows)
    .toEqual([{ web_register: false, worker_list: false, raw_report: false, raw_sweep: false }]);
  for (const name of ["017-self-entitlements", "019-personal-prerequisites", "021-account-continuation", "022-continuation-recovery"]) {
    await f.pg.exec(await readFile(new URL("../db/initialization/" + name + ".sql", import.meta.url), "utf8"));
  }
  await expect(claimSelf(f.db, person("u2"), { offeringId: approved.offeringId, expectedPolicyRevision: 1 }))
    .rejects.toThrow("ACCESS_DENIED");
  expect(JSON.stringify(await accountData(f.db, person(), true))).not.toMatch(/PRIVATE_ADP_|old-adp/);
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=true; UPDATE learn_recovery_boundary SET quarantined=false");
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_first_batch_audience")).rows).toEqual([{ n: 0 }]);
  await expect(currentCourse(f.db, person(), "learner", approved.subjectId, studyContext)).rejects.toThrow("ACCESS_DENIED");
});
