import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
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

const attemptPath = "/api/personal/attempts";
const personalAttempt = (goalId: string) => ({
  action: "create_personal", requestId: randomUUID(), goalId,
  instructions: "核对合成记录", requirements: "保留证据", rubric: "说明限制", allowedAssistance: "无",
});

async function attemptHttp() {
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    authority, fetch, async () => f.db, undefined, async () => app.objects,
  );
  const cookie = "zr_xyz_session=" + authority.login("u1");
  const get = (path: string) => runtime.api(new Request(origin + path, { headers: { cookie } }));
  const session = (await (await get("/api/auth/session")).json()).data;
  return {
    get,
    post: (path: string, body: unknown) => runtime.api(new Request(origin + path, {
      method: "POST",
      headers: { cookie, origin, "content-type": "application/json", "x-csrf-token": session.csrfToken },
      body: JSON.stringify(body),
    })),
  };
}

async function submitPersonalAttempt(
  http: Awaited<ReturnType<typeof attemptHttp>>, id: string, revision: number, text: string,
) {
  const save = await http.post(attemptPath + "/" + id, {
    action: "save", requestId: randomUUID(), expectedRevision: revision,
    text, links: [], assistance: { ...EMPTY_ASSISTANCE, toolsUsed: "无", elapsedMinutes: 12 },
  });
  expect(save.status).toBe(200);
  const saved = (await save.json()).data;
  const submit = await http.post(attemptPath + "/" + id, {
    action: "submit", requestId: randomUUID(), expectedRevision: saved.revision, confirm: "SUBMIT_ORIGINAL_EVIDENCE",
  });
  expect(submit.status).toBe(200);
}

it("L20801-GOAL-FENCE denies creation from an old ADP goal without leaving an attempt or an idempotency receipt", async () => {
  const http = await attemptHttp();
  const command = personalAttempt("old-adp-goal");
  const denied = await http.post(attemptPath, command);
  expect(denied.status).toBe(403);
  expect(await denied.text()).not.toContain("PRIVATE_ADP_GOAL");
  expect((await f.pg.query("SELECT id FROM learn_attempts WHERE goal_id=$1", [command.goalId])).rows).toEqual([]);
  expect((await f.pg.query("SELECT request_id FROM learn_attempt_commands WHERE request_id=$1", [command.requestId])).rows).toEqual([]);
});

it("L20801-HISTORICAL-GOAL fences old personal attempts in detail, paging and both exports while preserving ordinary work", async () => {
  const http = await attemptHttp();
  const restricted = personalAttempt("old-adp-goal");
  // Create a historical row with the same missing course fields as the original defect.
  await f.pg.exec("UPDATE learn_runtime_boundary SET allow_local_controlled=true");
  const previous = await http.post(attemptPath, restricted);
  expect(previous.status).toBe(200);
  const oldId = (await previous.json()).data.attemptId as string;
  expect((await f.pg.query("SELECT subject_id,enrollment_id FROM learn_attempts WHERE id=$1", [oldId])).rows)
    .toEqual([{ subject_id: null, enrollment_id: null }]);
  const oldDraft = (await (await http.get(attemptPath + "/" + oldId)).json()).data;
  await submitPersonalAttempt(http, oldId, oldDraft.revision, "PRIVATE_ADP_WORK");
  await f.pg.query(`UPDATE learn_reviews SET public_feedback='合成旧反馈' WHERE attempt_id=$1`, [oldId]);
  await f.pg.query(`WITH planned AS (
    INSERT INTO learn_first_retests(attempt_id,review_id,review_revision,schedule_state,due_at,timezone)
    SELECT attempt_id,head_id,revision,'scheduled',statement_timestamp(),'UTC'
    FROM learn_review_states WHERE attempt_id=$1
    RETURNING id,revision
  ) INSERT INTO learn_retest_todos(plan_id,revision,lease,lease_until,delivered_at)
    SELECT id,revision,gen_random_uuid(),statement_timestamp(),statement_timestamp() FROM planned`, [oldId]);
  const before = (await (await http.get(attemptPath)).json()).data;
  expect(before.retestTodos).toEqual([expect.objectContaining({ attemptId: oldId })]);
  await f.pg.query(`INSERT INTO learn_attempts(id,user_id,goal_id,snapshot)
    SELECT 'ffffffff-ffff-ffff-ffff-'||lpad(n::text,12,'0'),a.user_id,a.goal_id,a.snapshot
    FROM learn_attempts a CROSS JOIN generate_series(1,50) n WHERE a.id=$1`, [oldId]);
  await f.pg.exec("UPDATE learn_runtime_boundary SET allow_local_controlled=false");
  // Applying the forward patch again must preserve the old evidence and the current permissions.
  await f.pg.exec(await readFile(new URL("../db/initialization/046-first-batch-attempt-provenance.sql", import.meta.url), "utf8"));
  expect((await http.post(attemptPath, restricted)).status).toBe(403);

  await f.pg.exec("INSERT INTO learn_goals(id,user_id,objective) VALUES('independent-goal','u1','普通无课目标')");
  const creation = await http.post(attemptPath, personalAttempt("independent-goal"));
  expect(creation.status).toBe(200);
  const id = (await creation.json()).data.attemptId as string;
  const detail = await http.get(attemptPath + "/" + id);
  expect(detail.status).toBe(200);
  const draft = (await detail.json()).data;
  expect(draft).toMatchObject({ goalId: "independent-goal", enrollmentId: null, subjectId: null });
  await submitPersonalAttempt(http, id, draft.revision, "普通无课成果");

  for (const path of [attemptPath + "/" + oldId, "/api/account/export?attemptId=" + oldId]) {
    const response = await http.get(path);
    expect(response.status, path).toBe(403);
    expect(await response.text()).not.toContain("PRIVATE_ADP_GOAL");
  }
  const list = await http.get(attemptPath);
  expect(list.status).toBe(200);
  expect((await list.json()).data).toMatchObject({
    attempts: [expect.objectContaining({ id, goalId: "independent-goal", state: "submitted" })],
    retestTodos: [],
  });
  const exported = await http.get("/api/account/export");
  expect(exported.status).toBe(200);
  const raw = await exported.text();
  expect(raw).not.toMatch(/PRIVATE_ADP_GOAL|PRIVATE_ADP_WORK|old-adp-goal/);
  expect(raw).not.toContain(oldId);
  expect(JSON.parse(raw).data.attempts).toEqual([expect.objectContaining({ id, text: "普通无课成果" })]);
  const zip = await http.get("/api/account/export?attemptId=" + id);
  expect(zip.status).toBe(200);
  expect(zip.headers.get("content-type")).toBe("application/zip");
  expect((await zip.arrayBuffer()).byteLength).toBeGreaterThan(0);
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_attempts WHERE goal_id='old-adp-goal'")).rows)
    .toEqual([{ n: 51 }]);
});
