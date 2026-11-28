import { PGlite } from "@electric-sql/pglite";
import { createDatabase } from "../src/server/platform/database.server";
import { securityCheckpoint } from "../src/server/recovery.server";
import { assessmentRemediation } from "../src/server/assessment-remediation.server";
import type { AssessmentPlan, AssessmentSuggestions } from "../../../packages/core/src/courses/assessment-remediation";
import { mockReport, type MockHistoryEntry, type MockReport, type MockReview } from "../src/server/mock-report.server";
import { accountData, applyIdentityEvent, operationsCommand } from "../src/server/operations.server";
import { sweepMockDelivery } from "../src/server/mock-delivery-worker.server";
import { readMockSnapshot, writeMockDelivery } from "../src/server/mock-snapshot.server";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createPracticeSessions, readPracticeReport, practiceReview } from "../src/server/practice-session.server";
import { submittedMockReportPath, type PracticeSession } from "../../../packages/core/src/courses/practice-session";
import { beforeAll, beforeEach, afterAll, expect, it } from "vitest";
import { fixture, reset, person } from "./platform-fixture";
import { createQuestionBank } from "../src/server/question-bank.server";
import { adpCertification, resourceIds } from "../src/server/certification.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import type { QuestionRow } from "../../../packages/core/src/courses/question-bank";

let f: Awaited<ReturnType<typeof fixture>>;
const subject = "adp-fde";
const bank = createQuestionBank(async () => f.db);
const author = person("manager");
const reviewer = person("teacher");
const independent = person("u2");
const context = { kind: "self_paced", enrollmentId: "fde-user" };
const row = (id = "q.model", pool: QuestionRow["pool"] = "practice"): QuestionRow => ({
  id, type: "single", stem: "合成模型边界题 " + id,
  options: [{ id: "a", text: "合成选项 A" }, { id: "b", text: "合成选项 B" }],
  answer: ["b"], explanation: "仅管理明文 ANSWER_SENTINEL",
  pointId: "kp.model-basics", pool, difficulty: "basic", cognition: "apply",
  source: { url: "https://cloud.tencent.com/document/product/658/137832", locator: "知识域与考核重点" },
});

let directory: string;
beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "learn-question-bank-"));
  f = await fixture(directory);
}, 20000);
afterAll(async () => {
  await f.pg.close();
  await rm(directory, { recursive: true, force: true });
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(`
    INSERT INTO learn_subjects VALUES('adp-fde','合成题库课程','fixture');
    INSERT INTO learn_offerings VALUES('fde-online','adp-fde','self_paced_online');
    INSERT INTO learn_course_editors VALUES
      ('manager','adp-fde','2099-01-01',false),('teacher','adp-fde','2099-01-01',false),('u2','adp-fde','2099-01-01',false);
    INSERT INTO learn_question_review_grants VALUES
      ('adp-fde','manager','technical','2099-01-01',false),
      ('adp-fde','teacher','technical','2099-01-01',false),
      ('adp-fde','teacher','teaching','2099-01-01',false),
      ('adp-fde','teacher','independent','2099-01-01',false),
      ('adp-fde','u2','independent','2099-01-01',false);
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
      VALUES('fde-user','u1','adp-fde','fde-online','self_paced_online','2099-01-01');
  `);
  const refs = ["01-01","01-02"].map(resourceIds);
  const course = {
    subject: { id: subject, title: "合成题库课程", deliveryModes: ["self_paced"] },
    lessons: refs.map((r) => ({ id: r.lessonId, format: "text", unit: { knowledge: "合成起点", baseline: "合成基线" }, blocks: [{ id: r.blockId, kind: "text", audience: "learner" }] })),
    nodes: refs.map((r) => ({ id: r.lessonId + ".node", lessonId: r.lessonId, audience: "learner", hidden: false })),
  };
  await f.pg.query("INSERT INTO learn_current_courses VALUES($1,$2,repeat('1',64))", [subject, JSON.stringify(course)]);
  for (const r of refs) {
    await f.pg.query("INSERT INTO learn_lessons VALUES($1,$2)", [r.lessonId, subject]);
    await f.pg.query("INSERT INTO learn_nodes(id,subject_id,hidden)VALUES($1,$2,false)", [r.lessonId + ".node", subject]);
    await f.pg.query("INSERT INTO learn_content_items VALUES($1,$2,'learner','合成正文','digest','published',false)", [r.blockId, subject]);
    await f.pg.query(`INSERT INTO learn_access_bindings
      (id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)
      VALUES($1,$2,$1,$3,$4,'published','learner_delivery','fde-online','self_paced_online','learner','read','self_paced_prerequisite','condition','nonce')`,
      [r.blockId, subject, r.lessonId + ".node", r.lessonId]);
    const manifest = { schema: "lesson-study-v1", steps: [{ id: r.stepId, blockId: r.blockId, title: "合成步骤" }] };
    await f.pg.query(`INSERT INTO learn_study_maps
      SELECT $1,$2,1,$3::jsonb,public.learn_study_source($1,$2,$3)->>'sourceDigest','fixture','validated'`,
      [subject, r.lessonId, JSON.stringify(manifest)]);
  }
  const graph = {
    schema: "personal-prerequisites-v1", offeringId: "fde-online", lessonGates: [],
    tasks: refs.map((r) => ({
      id: r.taskId, title: "合成任务", kind: "submission", entryLessonId: r.lessonId,
      requiredBlockIds: [r.blockId], requires: [], criterion: "合成标准",
    })),
  };
  await f.pg.query(`INSERT INTO learn_prerequisite_graphs
    SELECT $1,'fde-online',1,$2,public.learn_prerequisite_source($1)->>'digest',repeat('f',64),'validated'`,
    [subject, JSON.stringify(graph)]);
});

const write = (body: object, p = author) => bank.write(p, subject, body);
const transition = (action: string, id = "q.model", expectedRevision = 1) => ({ action, id, expectedRevision });
const review = (role: string, id = "q.model", revision = 1, decision = "approve") => ({
  ...transition("review", id, revision), role, decision, note: "fixture 独立核对依据",
});

it("L21202-IMPORT validates rows without leaking payload and rolls back the complete batch", async () => {
  const first = row();
  const result = await write({ action: "import", rows: [
    first, first, { ...row("q.bad"), type: "multiple", answer: ["x"], pointId: "kp.invalid" },
    { ...row("q.other"), source: { url: "https://example.invalid/" } },
    { ...row("q.unknown"), pointId: "kp.invalid" },
  ] });
  expect(result).toMatchObject({ issues: expect.arrayContaining([
    { row: 2, field: "id", code: "DUPLICATE_ID" }, { row: 3, field: "answer", code: "INVALID_FIELD" },
    { row: 4, field: "source", code: "INVALID_FIELD" }, { row: 5, field: "pointId", code: "UNKNOWN_POINT" },
  ]), saved: [] });
  expect(JSON.stringify(result)).not.toContain("ANSWER_SENTINEL");
  expect(await bank.read(author, subject, null)).toEqual([]);
  expect(await write({ action: "preview", rows: [first] })).toEqual({ issues: [], saved: [] });
  expect(await write({ action: "import", rows: [first, row("q.second")] })).toMatchObject({ saved: [{ id: first.id }, { id: "q.second" }] });
  const conflicting = [row("q.rollback"), { ...row("q.dupe"), stem: first.stem }];
  expect(await write({ action: "import", rows: conflicting })).toEqual({
    issues: [{ row: 2, field: "stem", code: "DUPLICATE_STEM" }], saved: [],
  });
  await expect(f.db.withIdentity(author, "management", (c) =>
    c.query("SELECT public.learn_question_write($1,$2,NULL,$3)", [
      subject, JSON.stringify(conflicting), adpCertification.digest,
    ]),
  )).rejects.toThrow("DATA_CONFLICT");
  expect(await bank.read(author, subject, null)).toHaveLength(2);
});

it("L21202-REVIEW binds distinct roles to the exact revision and requires a separate mock reviewer", async () => {
  await write({ action: "edit", expectedRevision: null, row: row("q.model", "m1") });
  await write(transition("submit"));
  await expect(write(review("technical"))).rejects.toThrow("ACCESS_DENIED");
  await write(review("technical"), reviewer);
  await expect(write(transition("publish"))).rejects.toThrow("DATA_CONFLICT");
  await write(review("teaching"), reviewer);
  await expect(write(review("independent"), reviewer)).rejects.toThrow("ACCESS_DENIED");
  await expect(write(transition("publish"))).rejects.toThrow("DATA_CONFLICT");
  await write(review("independent"), independent);
  expect(await write(transition("publish"))).toMatchObject({ state: "published" });
  expect(await bank.practice(person(), subject, context)).toEqual([]);
  await write({ action: "edit", expectedRevision: 1, row: { ...row("q.model", "m1"), explanation: "修订理由" } });
  expect(await bank.read(author, subject, "q.model")).toMatchObject({ revision: 2, state: "needs_review", reviews: [] });
  await expect(write(review("technical"), reviewer)).rejects.toThrow("DATA_CONFLICT");
  await write(transition("submit", "q.model", 2));
  await write(review("technical", "q.model", 2, "reject"), reviewer);
  await expect(write(transition("submit", "q.model", 2))).rejects.toThrow("DATA_CONFLICT");
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_question_revisions")).rows).toEqual([{ n: 2 }]);
});

it("L21202-VISIBILITY only current practice questions are visible and answer fields never enter learner or list DTOs", async () => {
  await write({ action: "import", rows: [row()] });
  expect(await bank.practice(person(), subject, context)).toEqual([]);
  await write(transition("submit"));
  await write(review("technical"), reviewer);
  await write(review("teaching"), reviewer);
  await f.pg.exec("UPDATE learn_question_review_grants SET revoked=true WHERE reviewer='teacher' AND role='teaching'");
  await expect(write(transition("publish"))).rejects.toThrow("DATA_CONFLICT");
  await f.pg.exec("UPDATE learn_question_review_grants SET revoked=false WHERE reviewer='teacher' AND role='teaching'");
  await write(transition("publish"));
  const publicRows = await bank.practice(person(), subject, context);
  expect(publicRows).toEqual([{
    id: "q.model", revision: 1, stem: row().stem, type: "single", options: row().options, pointId: row().pointId,
  }]);
  expect(JSON.stringify(await bank.read(author, subject, null))).not.toMatch(/ANSWER_SENTINEL|answer|explanation/);
  expect(await bank.read(author, subject, "q.model")).toMatchObject({ row: { answer: ["b"] } });
  await expect(bank.read(person(), subject, "q.model")).rejects.toThrow("ACCESS_DENIED");
  await expect(bank.practice(person("u2"), subject, context)).rejects.toThrow("ACCESS_DENIED");
  await write(transition("retire"));
  expect(await bank.practice(person(), subject, context)).toEqual([]);
  expect(await bank.read(author, subject, "q.model")).toMatchObject({ state: "retired" });
  await expect(write(transition("publish"))).rejects.toThrow("DATA_CONFLICT");
});

it("L21202-HTTP rejects CSRF and cross-course attempts and serves authorized detail without cache", async () => {
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, fetch, async () => f.db);
  const url = origin + "/api/manage/courses/adp-fde/prerequisites?questionBank=1";
  const cookie = "zr_xyz_session=" + auth.login("manager");
  const get = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(get.headers.get("cache-control")).toContain("no-store");
  const { csrfToken } = (await get.json()).data;
  const post = (token: string) => runtime.api(new Request(url, { method: "POST",
    headers: { cookie, origin, "x-csrf-token": token, "content-type": "application/json" },
    body: JSON.stringify({ action: "import", rows: [row()] }),
  }));
  expect((await post("bad")).status).toBe(403);
  expect((await post(csrfToken)).status).toBe(200);
  expect((await runtime.api(new Request(url.replace("/adp-fde/", "/s1/"), { headers: { cookie } }))).status).toBe(403);
  const detail = await runtime.api(new Request(url + "&id=q.model", { headers: { cookie } }));
  expect((await detail.json()).data.bank.row.explanation).toContain("ANSWER_SENTINEL");
  await write(transition("submit"));
  await write(review("technical"), reviewer);
  await write(review("teaching"), reviewer);
  await write(transition("publish"));
  const learner = url.replace("/manage/", "/learner/") + "&context=" + encodeURIComponent(JSON.stringify(context));
  const response = await runtime.api(new Request(learner, {
    headers: { cookie: "zr_xyz_session=" + auth.login("u1") },
  }));
  expect(response.status).toBe(200);
  const body = await response.text();
  expect(body).toContain("q.model");
  expect(body).not.toMatch(/ANSWER_SENTINEL|answer|explanation|source/);
});

function blueprintFixture() {
  const candidates: import("../src/server/question-blueprint.server").BlueprintCandidate[] = [];
  function add(pool: string, pointId: string, type: "single" | "multiple") {
    const id = "q.blueprint-" + (candidates.length + 1);
    candidates.push({ id, revision: 1, pointId, type, pool, stem: "合成蓝图题 " + id });
    return { id, revision: 1 };
  }
  const practice = Array.from({ length: 240 }, () => add("practice", "kp.model-basics", "single"));
  const quotas = [
    ["ai-foundations",4,2], ["platform-boundaries",2,2], ["application-building",8,5],
    ["solution-design",10,5], ["industry-delivery",6,3], ["operations",6,1], ["responsible-ai",4,2],
  ] as const;
  const mock = (pool: string) => quotas.flatMap(([domain, single, multiple]) => {
    const points = adpCertification.spec.points.filter((p) => p.domain === domain);
    return Array.from({ length: single + multiple }, (_, index) =>
      add(pool, points[index % points.length].id, index < single ? "single" : "multiple"));
  });
  const manifest = { practice, diagnostic: practice.slice(0,20), m1: mock("m1"), m2: mock("m2") };
  return { candidates, manifest };
}

it("L21203-QUOTAS requires 240 practice, 20 pinned diagnostic entries and two disjoint 40+20 blueprints with every industry", async () => {
  const { validateBlueprint } = await import("../src/server/question-blueprint.server");
  const { candidates, manifest } = blueprintFixture();
  expect(validateBlueprint(manifest, candidates)).toEqual(manifest);
  const badCounts = { ...manifest, practice: manifest.practice.slice(1) };
  expect(() => validateBlueprint(badCounts, candidates)).toThrow("DATA_CONFLICT");
  const wrongDomain = candidates.map((q) => q.id === manifest.m1[0].id
    ? { ...q, pointId: "kp.requirements" } : q);
  expect(() => validateBlueprint(manifest, wrongDomain)).toThrow("DATA_CONFLICT");
  const noLegal = candidates.map((q) => q.pool === "m1" && q.pointId === "kp.legal"
    ? { ...q, pointId: "kp.finance" } : q);
  expect(() => validateBlueprint(manifest, noLegal)).toThrow("DATA_CONFLICT");
  const { mockBlueprint } = await import("../../../packages/core/src/courses/question-blueprint");
  expect(Object.entries(mockBlueprint.domains).map(([id,[s,m]]) => ({
    id, weight: (s * mockBlueprint.scoreUnits.single + m * mockBlueprint.scoreUnits.multiple) / 2,
  }))).toEqual(adpCertification.spec.domains.map(({ id, weight }) => ({ id, weight })));
});

it("L21203-ISOLATION rejects repeated IDs, normalized stems, wrong revisions and cross-purpose selections", async () => {
  const { validateBlueprint } = await import("../src/server/question-blueprint.server");
  const { candidates, manifest } = blueprintFixture();
  const duplicated = structuredClone(manifest);
  duplicated.m2[0] = duplicated.m1[0];
  expect(() => validateBlueprint(duplicated, candidates)).toThrow("DATA_CONFLICT");
  const crosses = structuredClone(manifest);
  [crosses.m2[0], crosses.practice[30]] = [crosses.practice[30], crosses.m2[0]];
  expect(() => validateBlueprint(crosses, candidates)).toThrow("DATA_CONFLICT");
  const wrongDiagnostic = structuredClone(manifest);
  wrongDiagnostic.diagnostic[0] = { ...manifest.practice[0], revision: 2 };
  expect(() => validateBlueprint(wrongDiagnostic, candidates)).toThrow("DATA_CONFLICT");
  wrongDiagnostic.diagnostic[0] = manifest.m1[0];
  expect(() => validateBlueprint(wrongDiagnostic, candidates)).toThrow("DATA_CONFLICT");
  const duplicates = candidates.map((q, i) => i === 1 ? { ...q, stem: "  合成蓝图题　Q.BLUEPRINT-1 " } : q);
  expect(() => validateBlueprint(manifest, duplicates)).toThrow("DATA_CONFLICT");
});

async function seedBlueprintRows(candidates: ReturnType<typeof blueprintFixture>["candidates"]) {
  await f.pg.query(`INSERT INTO learn_questions(subject_id,id,revision,state,published_source_digest)
    SELECT $1,x->>'id',1,'published',public.learn_prerequisite_source($1)->>'digest'
    FROM jsonb_array_elements($2::jsonb) x`, [subject, JSON.stringify(candidates)]);
  const fixtureRows = candidates.map((q) => ({
    ...row(q.id, q.pool as QuestionRow["pool"]),
    pointId: q.pointId, type: q.type, stem: q.stem, answer: q.type === "single" ? ["b"] : ["a","b"],
    ...(q.type === "multiple" && q.pool !== "practice" && {
      options: [...row().options, { id: "c", text: "合成干扰项 C" }],
    }),
  }));
  // Synthetic catalog for this contract; question review/publication is separately exercised above.
  await f.pg.query(`INSERT INTO learn_question_revisions(subject_id,id,revision,author,spec_digest,body)
    SELECT $1,x->>'id',1,'manager',$2,x FROM jsonb_array_elements($3::jsonb) x`,
    [subject, adpCertification.digest, JSON.stringify(fixtureRows)]);
  return fixtureRows;
}

it("L21203-SNAPSHOT publishes immutable scoped metadata and holds it after emergency retirement", async () => {
  const { candidates, manifest } = blueprintFixture();
  const publish = { action: "publish_blueprint", expectedRevision: null, manifest };
  await expect(bank.writeBlueprint(author, subject, publish)).rejects.toThrow("DATA_CONFLICT");
  const fixtureRows = await seedBlueprintRows(candidates);
  expect(await bank.writeBlueprint(author, subject, publish)).toEqual({ revision: 1 });
  await expect(bank.writeBlueprint(author, subject, publish)).rejects.toThrow("DATA_CONFLICT");
  const first = await bank.readBlueprint(author, subject, 1);
  expect(first).toMatchObject({ revision: 1, state: "available", manifest, rules: { minutes: 90, maxUnits: 200 } });
  expect(JSON.stringify(first)).not.toMatch(/ANSWER_SENTINEL|explanation|answer/);
  await expect(bank.readBlueprint(person(), subject, 1)).rejects.toThrow("ACCESS_DENIED");
  await expect(bank.readBlueprint(author, "s1", 1)).rejects.toThrow("ACCESS_DENIED");

  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, fetch, async () => f.db);
  const url = origin + "/api/manage/courses/adp-fde/prerequisites?questionBank=1&blueprint=1&revision=1";
  const get = (path: string, user: string) => runtime.api(new Request(path, {
    headers: { cookie: "zr_xyz_session=" + auth.login(user) },
  }));
  const response = await get(url, "manager");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect((await response.json()).data.blueprint).toEqual(first);
  expect((await get(url, "u1")).status).toBe(403);
  expect((await get(url.replace("/manage/", "/learner/"), "u1")).status).toBe(400);

  const edited = fixtureRows[0];
  await expect(write({ action: "edit", expectedRevision: 1, row: { ...edited, pool: "m2" } })).rejects.toThrow("DATA_CONFLICT");
  await write({ action: "edit", expectedRevision: 1, row: { ...edited, stem: "新修订的合成题" } });
  expect(await bank.readBlueprint(author, subject, 1)).toEqual(first);
  await expect(bank.writeBlueprint(author, subject, { ...publish, expectedRevision: 1 })).rejects.toThrow("DATA_CONFLICT");
  await bank.writeBlueprint(author, subject, { action: "retire_revision", ref: manifest.practice[0] });
  await bank.writeBlueprint(author, subject, { action: "retire_revision", ref: manifest.practice[0] });
  expect(await bank.readBlueprint(author, subject, 1)).toMatchObject({ state: "held", manifest });
  await write(transition("retire", manifest.m2[0].id));
  await expect(bank.writeBlueprint(author, subject, { ...publish, expectedRevision: 1 })).rejects.toThrow("DATA_CONFLICT");
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_question_blueprints")).rows).toEqual([{ n: 1 }]);
});

const practice = createPracticeSessions(async () => f.db);
async function publishPracticeFixture() {
  const { candidates, manifest } = blueprintFixture();
  candidates[0].type = "multiple";
  candidates[1].type = "multiple";
  await seedBlueprintRows(candidates);
  await bank.writeBlueprint(author, subject, { action: "publish_blueprint", expectedRevision: null, manifest });
  return manifest;
}
const startPractice = (mode = "diagnostic", target: string | null = null) => ({
  action: "start", sessionId: randomUUID(), mode, target,
});
const learnerWrite = async (command: object) =>
  await practice(person(), subject, context, null, command) as PracticeSession;
const learnerRead = async (id: string) =>
  await practice(person(), subject, context, id) as PracticeSession;

it("L21301-RESUME freezes questions and rules, reopens persisted answers, and rejects duplicate or out-of-order writes", async () => {
  const manifest = await publishPracticeFixture();
  const start = startPractice();
  const fresh = await learnerWrite(start);
  expect(fresh).toMatchObject({ total: 20, answered: 0, score: null, rules: { pointsPerCorrect: 1, multipleChoice: "all-or-nothing" } });
  expect(JSON.stringify(fresh)).not.toContain("ANSWER_SENTINEL");
  expect(await learnerWrite(start)).toEqual(fresh);
  const answer = { action: "answer", sessionId: start.sessionId, requestId: randomUUID(), position: 1, selected: ["a"] };
  await expect(learnerWrite({ ...answer, position: 2 })).rejects.toThrow("DATA_CONFLICT");
  await expect(learnerWrite({ ...answer, selected: ["a","a"] })).rejects.toThrow("DATA_CONFLICT");
  const partial = await learnerWrite(answer);
  expect(partial.answered).toBe(1);
  expect(partial.questions[0].response).toBeUndefined();
  expect(await learnerWrite(answer)).toEqual(partial);
  await expect(learnerWrite({ ...answer, selected: ["b"] })).rejects.toThrow("DATA_CONFLICT");
  await expect(learnerWrite({ ...answer, requestId: randomUUID() })).rejects.toThrow("DATA_CONFLICT");

  const old = manifest.diagnostic[0];
  await write({ action: "edit", expectedRevision: 1, row: {
    ...row(old.id), stem: "已经编辑的下一版", explanation: "新的解析",
  } });
  await f.pg.close();
  f = await fixture(directory, false);
  expect(await learnerRead(start.sessionId)).toEqual(partial);
  for (let position = 2; position <= 20; position++) {
    await learnerWrite({ ...answer, position, selected: position === 2 ? ["b","a"] : ["b"], requestId: randomUUID() });
  }
  const complete = await learnerRead(start.sessionId);
  expect(complete).toMatchObject({ complete: true, answered: 20, score: 19 });
  expect(complete.questions[0].response).toMatchObject({ selected: ["a"], correct: false, answer: ["a","b"], explanation: expect.stringContaining("ANSWER_SENTINEL") });
  expect(complete.questions[0].stem).toBe(fresh.questions[0].stem);
  expect(complete.questions[1].response).toMatchObject({ selected: ["a","b"], correct: true });
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_practice_answers")).rows).toEqual([{ n: 20 }]);
}, 30000);

it("L21301-MODES draws only frozen practice references and reveals only submitted practice items", async () => {
  await publishPracticeFixture();
  for (const [mode,target] of [["random",null],["chapter",resourceIds("01-01").lessonId],["focused","kp.model-basics"]] as const) {
    const start = startPractice(mode,target);
    const session = await learnerWrite(start);
    expect(session).toMatchObject({ mode, total: 5, answered: 0 });
    expect(JSON.stringify(session)).not.toMatch(/ANSWER_SENTINEL|explanation/);
    const q = session.questions[0];
    const next = await learnerWrite({ action: "answer", sessionId: session.id, requestId: randomUUID(),
      position: 1, selected: q.type === "multiple" ? ["b","a"] : ["b"] });
    expect(next.score).toBe(1);
    expect(next.questions[0].response?.correct).toBe(true);
    expect(next.questions.slice(1).every((item) => !item.response)).toBe(true);
  }
  await expect(learnerWrite(startPractice("focused","kp.finance"))).rejects.toThrow("DATA_CONFLICT");
  await expect(learnerWrite(startPractice("m1"))).rejects.toThrow("INVALID_REVIEW");
  const refs = await f.pg.query<{ eligible: boolean }>(`SELECT bool_and(r.body->>'pool'='practice') eligible
    FROM learn_practice_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.refs) x
    JOIN learn_question_revisions r ON r.subject_id=s.subject_id AND r.id=x->>'id' AND r.revision=(x->>'revision')::bigint`);
  expect(refs.rows[0].eligible).toBe(true);
});

it("L21301-ACCESS enforces owner, enrollment, retirement and no-cache HTTP access", async () => {
  const manifest = await publishPracticeFixture();
  const start = startPractice();
  await learnerWrite(start);
  await f.pg.exec(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES('fde-other','u2','adp-fde','fde-online','self_paced_online','2099-01-01')`);
  const other = { ...context, enrollmentId: "fde-other" };
  expect(await practice(person("u2"), subject, other, null)).toEqual([]);
  await expect(practice(person("u2"), subject, other, start.sessionId)).rejects.toThrow("ACCESS_DENIED");
  await expect(practice(person("u2"), subject, other, null, start)).rejects.toThrow("ACCESS_DENIED");

  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, fetch, async () => f.db);
  const url = origin + "/api/learner/courses/adp-fde/prerequisites?practice=1&context=" + encodeURIComponent(JSON.stringify(context));
  const cookie = "zr_xyz_session=" + auth.login("u1");
  const get = await runtime.api(new Request(url + "&session=" + start.sessionId, { headers: { cookie } }));
  expect(get.status).toBe(200);
  expect(get.headers.get("cache-control")).toContain("no-store");
  const { csrfToken, practice: data } = (await get.json()).data;
  expect(JSON.stringify(data)).not.toContain("ANSWER_SENTINEL");
  const post = (token: string) => runtime.api(new Request(url, { method: "POST",
    headers: { cookie, origin, "x-csrf-token": token, "content-type": "application/json" },
    body: JSON.stringify({ action: "answer", sessionId: start.sessionId, requestId: randomUUID(), position: 1, selected: ["a","b"] }),
  }));
  expect((await post("bad")).status).toBe(403);
  expect((await post(csrfToken)).status).toBe(200);
  await bank.writeBlueprint(author, subject, { action: "retire_revision", ref: manifest.diagnostic[0] });
  await expect(learnerRead(start.sessionId)).rejects.toThrow("DATA_CONFLICT");
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='fde-user'");
  await f.pg.exec("UPDATE learn_enrollments SET active=true WHERE id='fde-user'");
  await expect(learnerRead(start.sessionId)).rejects.toThrow("ACCESS_DENIED");
});

it("L21302-REPORT uses persisted counts, first and seen evidence, and scopes review links and report access", async () => {
  await publishPracticeFixture();
  const start = startPractice();
  await learnerWrite(start);
  const report = (id = start.sessionId) => readPracticeReport(f.db, person(), subject, context, id);
  expect(await report()).toMatchObject({ answered: 0, elapsedSeconds: 0, first: true, seen: 0 });
  await learnerWrite({ action: "answer", sessionId: start.sessionId, requestId: randomUUID(), position: 1, selected: ["a","b"] });
  await f.pg.query(`UPDATE learn_practice_answers SET answered_at=
    (SELECT created_at+interval '37 seconds' FROM learn_practice_sessions WHERE id=$1)
    WHERE session_id=$1`, [start.sessionId]);
  const partial = await report();
  expect(partial).toMatchObject({ answered: 1, elapsedSeconds: 37, first: true });
  expect(partial.points.find((p) => p.id === "kp.model-basics")).toMatchObject({
    answered: 1, correct: null, sufficient: false, lessonIds: ["adp-fde.lesson.01-01","adp-fde.lesson.01-02"],
  });
  expect(partial.domains.find((p) => p.id === "responsible-ai")).toMatchObject({ answered: 0, sufficient: false });
  expect(partial.points.find((p) => p.id === "kp.privacy-controls")?.lessonIds).toEqual([]);
  const second = startPractice();
  await learnerWrite(second);
  expect(await report(second.sessionId)).toMatchObject({ first: false, seen: 20, answered: 0 });
  expect(await report()).toEqual(partial);
  await f.pg.exec(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES('fde-report-other','u2','adp-fde','fde-online','self_paced_online','2099-01-01')`);
  await expect(readPracticeReport(f.db, person("u2"), subject, { ...context, enrollmentId: "fde-report-other" }, start.sessionId))
    .rejects.toThrow("ACCESS_DENIED");
  for (let position = 2; position <= 20; position++) {
    await learnerWrite({ action: "answer", sessionId: start.sessionId, requestId: randomUUID(),
      position, selected: position === 2 ? ["a","b"] : ["b"] });
  }
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, fetch, async () => f.db);
  const query = new URLSearchParams({ practice: "1", report: "1", session: start.sessionId, context: JSON.stringify(context) });
  const response = await runtime.api(new Request(origin + "/api/learner/courses/adp-fde/prerequisites?" + query, {
    headers: { cookie: "zr_xyz_session=" + auth.login("u1") },
  }));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  const { data } = await response.json();
  expect(data.points.find((p: { id: string }) => p.id === "kp.model-basics")).toMatchObject({ answered: 20, correct: 20, sufficient: true });
  expect(JSON.stringify(data)).not.toContain("ANSWER_SENTINEL");
});

it("L21303-REVIEW preserves original mistakes, isolates marks, and drills from the practice pool only", async () => {
  const manifest = await publishPracticeFixture();
  const start = startPractice("focused", "kp.model-basics");
  const session = await learnerWrite(start);
  const run = (body: unknown, actor = person(), scope = context) =>
    practiceReview(f.db, actor, subject, scope, body);
  const source = { sourceId: session.id, position: 1 };
  const drill = { action: "drill", sessionId: randomUUID(), ...source };
  await expect(run(drill)).rejects.toThrow("ACCESS_DENIED");
  await learnerWrite({ action: "answer", sessionId: session.id, requestId: randomUUID(),
    position: 1, selected: ["a"] });
  expect(await run({ target: "kp.finance" })).toMatchObject({ errors: [] });
  const history = await run({ target: "kp.model-basics" });
  expect(history).toMatchObject({ errors: [{ ...source, pointId: "kp.model-basics", available: true }] });
  expect(JSON.stringify(history)).not.toContain("ANSWER_SENTINEL");
  const next = await run(drill) as PracticeSession;
  expect(next).toMatchObject({ id: drill.sessionId, mode: "focused", answered: 0 });
  expect(await run(drill)).toEqual(next);
  expect(next.questions.every((q) => !q.response)).toBe(true);
  const mark = { action: "mark", enabled: true };
  await run({ ...mark, kind: "question", ...source });
  await run({ ...mark, kind: "lesson", target: resourceIds("01-01").lessonId });
  await run({ ...mark, kind: "self", target: "kp.model-basics" });
  expect(await run({ target: null })).toMatchObject({
    errors: [{ ...source }], marks: [{kind:"lesson"}, {kind:"question"}, {kind:"self"}],
  });
  expect((await learnerRead(session.id)).questions[0].response?.correct).toBe(false);
  await f.pg.exec(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES('fde-review-other','u2','adp-fde','fde-online','self_paced_online','2099-01-01')`);
  const other = { ...context, enrollmentId: "fde-review-other" };
  expect(await run({ target: null }, person("u2"), other)).toMatchObject({ errors: [], marks: [] });
  await expect(run(drill, person("u2"), other)).rejects.toThrow("ACCESS_DENIED");
  // Frozen mock report reference: it can navigate only to its own report contract,
  // and neither mock question IDs nor report IDs can create practice or favorites.
  const mockReport = { id: randomUUID(), owner: "u1", subject, submitted: true, question: manifest.m1[0] };
  const scope = { owner: "u1", subject, allowed: true };
  expect(submittedMockReportPath(mockReport, scope)).toBe("/learn/assessments/" + mockReport.id + "/report");
  expect(submittedMockReportPath(mockReport, { ...scope, owner: "u2" })).toBeNull();
  expect(submittedMockReportPath(mockReport, { ...scope, allowed: false })).toBeNull();
  expect(submittedMockReportPath({ ...mockReport, submitted: false }, scope)).toBeNull();
  await expect(run({ ...drill, sourceId: mockReport.id })).rejects.toThrow("ACCESS_DENIED");
  await expect(run({ ...mark, kind: "question", target: mockReport.question.id })).rejects.toThrow("INVALID_REVIEW");
  const ref = (await f.pg.query<{ ref: object }>("SELECT refs->0 ref FROM learn_practice_sessions WHERE id=$1", [session.id])).rows[0].ref;
  await bank.writeBlueprint(author, subject, { action: "retire_revision", ref });
  await expect(run(drill)).rejects.toThrow("ACCESS_DENIED");
  expect(await run({ target: null })).toMatchObject({ errors: [{ ...source, available: false }] });
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='fde-user'");
  await expect(run({ target: null })).rejects.toThrow("ACCESS_DENIED");
});

it("L21401-SNAPSHOT verifies both papers, exposure and stable frozen question revisions without answer data", async () => {
  const manifest = await publishPracticeFixture();
  const snapshot = (paper: string | null, id: string | null, expected?: number) =>
    readMockSnapshot(f.db, person(), subject, context, paper, id, expected);
  const preview = await snapshot("m1", null);
  expect(preview).toMatchObject({ id: null, blueprintRevision: 1, seen: 0, questions: null,
    rules: { minutes: 90, maxUnits: 200, unitsPerPoint: 2, scoreUnits: { single: 3, multiple: 4 } } });
  await expect(snapshot("m1", randomUUID(), 2)).rejects.toThrow("DATA_CONFLICT");
  const id = randomUUID();
  const m1 = await snapshot("m1", id, 1);
  const m2 = await snapshot("m2", randomUUID(), 1);
  for (const paper of [m1, m2]) {
    expect(paper.domains.map((d) => [d.single, d.multiple, d.count, d.points])).toEqual([
      [4,2,6,10],[2,2,4,7],[8,5,13,22],[10,5,15,25],[6,3,9,15],[6,1,7,11],[4,2,6,10],
    ]);
    expect(paper.questions).toHaveLength(60);
    expect(Date.parse(String(paper.deadline)) - Date.parse(String(paper.startedAt))).toBe(90 * 60_000);
    expect(JSON.stringify(paper.questions)).not.toMatch(/ANSWER_SENTINEL|explanation|pointId|catalog/);
  }
  expect(await snapshot("m1", id, 1)).toEqual(m1);
  expect((await snapshot("m1", null)).seen).toBe(60);
  expect(m2.seen).toBe(0);
  await f.pg.exec(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES('fde-mock-other','u2','adp-fde','fde-online','self_paced_online','2099-01-01')`);
  await expect(readMockSnapshot(f.db, person("u2"), subject, { ...context, enrollmentId: "fde-mock-other" }, null, id))
    .rejects.toThrow("ACCESS_DENIED");
  await write({ action: "edit", expectedRevision: 1,
    row: { ...row(manifest.m1[0].id, "m1"), stem: "新稿" } });
  expect(await snapshot(null, id)).toEqual(m1);
  await expect(snapshot("m2", id, 1)).rejects.toThrow("DATA_CONFLICT");
  await expect(snapshot("practice", randomUUID(), 1)).rejects.toThrow("INVALID_REVIEW");
  await bank.writeBlueprint(author, subject, { action: "retire_revision", ref: manifest.m1[0] });
  expect(await snapshot(null, id)).toMatchObject({ validity: "interrupted", questions: null, scoreUnits: null });
});

it("L21401-ACCESS denies short entitlement and concurrent revoke, accepts exactly ninety minutes, and hides expired paper", async () => {
  await publishPracticeFixture();
  await f.pg.exec(`INSERT INTO learn_review_clock(id,fixture_now) VALUES(true,statement_timestamp())
    ON CONFLICT(id) DO UPDATE SET fixture_now=excluded.fixture_now`);
  const expiry = (interval: string) => f.pg.query(
    "UPDATE learn_enrollments SET valid_until=(SELECT fixture_now FROM learn_review_clock)+$1::interval WHERE id='fde-user'",
    [interval],
  );
  const start = (id: string) => readMockSnapshot(f.db, person(), subject, context, "m1", id, 1);
  await expiry("89 minutes 59 seconds");
  expect((await readMockSnapshot(f.db, person(), subject, context, "m1", null)).canStart).toBe(false);
  await expect(start(randomUUID())).rejects.toThrow("DATA_CONFLICT");
  await expiry("90 minutes");
  const id = randomUUID();
  expect((await start(id)).questions).toHaveLength(60);
  // Extend the account only after starting a separate test attempt with a later expiry.
  await expiry("91 minutes");
  const expiring = randomUUID();
  await start(expiring);
  await f.pg.exec("UPDATE learn_review_clock SET fixture_now=fixture_now+interval '90 minutes'");
  expect((await readMockSnapshot(f.db, person(), subject, context, null, expiring)).questions).toBeNull();

  let release!: () => void;
  let locked!: () => void;
  const proceed = new Promise<void>((resolve) => { release = resolve; });
  const ready = new Promise<void>((resolve) => { locked = resolve; });
  const revoke = f.pg.transaction(async (tx) => {
    await tx.exec("UPDATE learn_enrollments SET active=false WHERE id='fde-user'");
    locked();
    await proceed;
  });
  await ready;
  const refused = expect(start(randomUUID())).rejects.toThrow("ACCESS_DENIED");
  release();
  await revoke;
  await refused;
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_mock_attempts")).rows).toEqual([{ n: 2 }]);
});

const mockRead = (id: string) => readMockSnapshot(f.db, person(), subject, context, null, id);
const mockWrite = (body: object) => writeMockDelivery(f.db, person(), subject, context, body);
const mockStart = (id = randomUUID(), paper = "m1") =>
  readMockSnapshot(f.db, person(), subject, context, paper, id, 1);
const clock = () => f.pg.exec(`SET learn.runtime_mode='fixture'; INSERT INTO learn_review_clock VALUES(true,statement_timestamp())
  ON CONFLICT(id) DO UPDATE SET fixture_now=excluded.fixture_now`);
const advance = (elapsed: string) =>
  f.pg.query("UPDATE learn_review_clock SET fixture_now=fixture_now+$1::interval", [elapsed]);
const setMockExpiry = (elapsed: string) => f.pg.query(`UPDATE learn_enrollments
  SET valid_until=(SELECT fixture_now FROM learn_review_clock)+$1::interval WHERE id='fde-user'`, [elapsed]);
const mockBlock = (id: string, scope: string, target: string, effective: string | null) =>
  f.pg.query("SELECT public.learn_mock_record_block($1,$2,$3,$4)", [id, scope, target, effective]);

it("L21402-SAVE confirms durable answers, rejects stale and invalid writes, and resumes after reconnect and DB reopen", async () => {
  await publishPracticeFixture();
  await clock();
  const id = randomUUID();
  const initial = await mockStart(id);
  const single = initial.questions!.find((q) => q.type === "single")!.position;
  const multiple = initial.questions!.find((q) => q.type === "multiple")!.position;
  const save = { action: "save", id, expected: 0, position: single, selected: ["b"] };
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, fetch, async () => f.db);
  const url = origin + "/api/learner/courses/adp-fde/prerequisites?" +
    new URLSearchParams({ practice: "1", mock: "1", context: JSON.stringify(context) });
  const restore = url + "&session=" + id;
  const cookie = "zr_xyz_session=" + auth.login("u1");
  const { data } = await (await runtime.api(new Request(restore, { headers: { cookie } }))).json();
  const post = (token: string) => runtime.api(new Request(url, { method: "POST", headers: {
    cookie, origin, "content-type": "application/json", "x-csrf-token": token,
  }, body: JSON.stringify(save) }));
  expect((await post("wrong")).status).toBe(403);
  const response = await post(data.csrfToken);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  const confirmed = (await response.json()).data;
  expect(confirmed).toMatchObject({ outcome: "confirmed", answerRevision: 1, answers: { [single]: ["b"] } });
  expect(await mockWrite(save)).toEqual(confirmed);
  const stale = { ...save, selected: ["a"] };
  expect(await mockWrite(stale)).toMatchObject({ outcome: "conflict", answerRevision: 1, answers: { [single]: ["b"] } });
  await expect(mockWrite({ ...save, expected: 1, selected: ["a", "b"] })).rejects.toThrow("DATA_CONFLICT");
  await expect(mockWrite({ ...save, expected: 1, selected: ["unknown"] })).rejects.toThrow("DATA_CONFLICT");
  expect(await mockWrite({ ...save, expected: 1, position: multiple, selected: ["b", "a"] }))
    .toMatchObject({ answerRevision: 2 });
  expect(await mockWrite(save)).toMatchObject({ outcome: "conflict", answerRevision: 2 });
  await expect(writeMockDelivery(f.db, person("u2"), subject, context, save)).rejects.toThrow("ACCESS_DENIED");

  expect((await runtime.api(new Request(restore))).status).toBe(401);
  await f.pg.close();
  f = await fixture(directory, false);
  await advance("15 minutes");
  const reconnected = await runtime.api(new Request(restore, { headers: { cookie: "zr_xyz_session=" + auth.login("u1") } }));
  expect(reconnected.status).toBe(200);
  const resumed = (await reconnected.json()).data.snapshot;
  expect(resumed).toMatchObject({ deadline: initial.deadline, answerRevision: 2,
    answers: { [single]: ["b"], [multiple]: ["a", "b"] } });
  expect(JSON.stringify(resumed)).not.toMatch(/ANSWER_SENTINEL|explanation/);
});

it("L21402-SUBMIT serializes manual and deadline submissions and scores only the persisted version", async () => {
  await publishPracticeFixture();
  await clock();
  const first = await mockStart();
  const id = first.id!;
  const single = first.questions!.find((q) => q.type === "single")!.position;
  const multiple = first.questions!.find((q) => q.type === "multiple")!.position;
  await mockWrite({ action: "save", id, position: single, selected: ["b"], expected: 0 });
  await mockWrite({ action: "save", id, position: multiple, selected: ["a"], expected: 1 });
  expect(await mockWrite({ action: "submit", id, expected: 1 })).toMatchObject({ outcome: "conflict" });
  const submit = { action: "submit", id, expected: 2 };
  const [submitted, retry] = await Promise.all([mockWrite(submit), mockWrite(submit)]);
  expect(submitted).toEqual(retry);
  expect(submitted).toMatchObject({ validity: "valid", closeReason: "manual", scoreUnits: 3,
    answers: null, questions: null });
  expect(await mockWrite({ action: "save", id, position: single, selected: [], expected: 2 }))
    .toMatchObject({ outcome: "closed", scoreUnits: 3 });

  await setMockExpiry("90 minutes");
  const timed = await mockStart();
  await mockWrite({ action: "save", id: timed.id, position: multiple, selected: ["a", "b"], expected: 0 });
  await f.pg.close();
  f = await fixture(directory, false);
  await advance("90 minutes");
  // No learner identity on the worker path, even after the account is stopped later.
  const [late] = await Promise.all([
    mockWrite({ action: "save", id: timed.id, position: multiple, selected: [], expected: 1 }),
    mockWrite({ action: "submit", id: timed.id, expected: 1 }),
    sweepMockDelivery(f.db),
  ]);
  expect(late).toMatchObject({ outcome: "closed", validity: "valid", scoreUnits: 4,
    closedAt: timed.deadline, closeReason: "timeout", answers: null, questions: null });
  expect((await f.pg.query(`SELECT count(*)::int n FROM learn_mock_validity_log WHERE validity='valid'`)).rows)
    .toEqual([{ n: 2 }]);
  expect(await sweepMockDelivery(f.db)).toBe(false);
});

it("L21402-ORDER uses effective time, exact-expiry and blocker tie rules, including a late validity correction", async () => {
  const manifest = await publishPracticeFixture();
  await clock();
  const first = await mockStart();
  const id = first.id!;
  const position = first.questions!.find((q) => q.type === "single")!.position;
  await mockWrite({ action: "save", id, position, selected: ["b"], expected: 0 });
  const submitted = await mockWrite({ action: "submit", id, expected: 1 });
  expect(submitted).toMatchObject({ scoreUnits: 3, validity: "valid" });
  await advance("1 second");
  const blockId = randomUUID();
  await mockBlock(blockId, "question", JSON.stringify([subject, manifest.m1[0].id, 1]), submitted.closedAt);
  expect(await sweepMockDelivery(f.db)).toBe(true);
  expect(await mockRead(id)).toMatchObject({ validity: "invalidated", scoreUnits: null, questions: null, answers: null });
  const stored = (await f.pg.query(`SELECT a.score_units, a.answers, l.effective_at=l.observed_at AS same,
      l.processed_at>=l.observed_at AS ordered
    FROM learn_mock_attempts a JOIN learn_mock_validity_log l ON l.attempt_id=a.id
    WHERE a.id=$1 AND l.block_id=$2`, [id, blockId])).rows;
  expect(stored).toEqual([{ score_units: 3, answers: { [position]: ["b"] }, same: false, ordered: true }]);

  const revoked = await mockStart(randomUUID(), "m2");
  await advance("20 minutes");
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='fde-user'");
  expect(await mockRead(revoked.id!)).toMatchObject({ validity: "interrupted", scoreUnits: null, questions: null });
  await f.pg.exec("UPDATE learn_enrollments SET active=true WHERE id='fde-user'");
  const tied = await mockStart(randomUUID(), "m2");
  await advance("90 minutes");
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  while (await sweepMockDelivery(f.db)) { /* Drain durable due and dirty records. */ }
  expect((await f.pg.query("SELECT validity,closed_at FROM learn_mock_attempts WHERE id=$1", [tied.id])).rows)
    .toEqual([{ validity: "interrupted", closed_at: null }]);
  await expect(mockRead(tied.id!)).rejects.toThrow("ACCESS_DENIED");

  await f.pg.exec(`UPDATE learn_accounts SET active=true WHERE user_id='u1';
    UPDATE learn_enrollments SET active=true WHERE id='fde-user'`);
  const elapsed = await mockStart(randomUUID(), "m2");
  await advance("91 minutes");
  const identity = { userId: "u1", revision: 1, status: "disabled" } as const;
  await applyIdentityEvent(f.db, identity);
  while (await sweepMockDelivery(f.db)) { /* Unknown effective time holds the grade. */ }
  expect((await f.pg.query("SELECT validity,score_units FROM learn_mock_attempts WHERE id=$1", [elapsed.id])).rows)
    .toEqual([{ validity: "pending_review", score_units: null }]);
  const effectiveAt = new Date(Date.parse(elapsed.deadline!) + 30_000).toISOString();
  await applyIdentityEvent(f.db, { ...identity, effectiveAt });
  while (await sweepMockDelivery(f.db)) { /* Drain durable due and dirty records. */ }
  expect((await f.pg.query("SELECT validity,close_reason,closed_at=deadline AS exact FROM learn_mock_attempts WHERE id=$1", [elapsed.id])).rows)
    .toEqual([{ validity: "valid", close_reason: "timeout", exact: true }]);
});

it("L21402-HOLD fences unknown and immediate emergency markers and reconciles the held attempt", async () => {
  const manifest = await publishPracticeFixture();
  await clock();
  const pending = await mockStart();
  const id = pending.id!;
  const unknown = randomUUID();
  await mockBlock(unknown, "enrollment", context.enrollmentId, null);
  expect(await mockRead(id)).toMatchObject({ validity: "pending_review", questions: null, scoreUnits: null });
  expect(await mockWrite({ action: "submit", id, expected: 0 })).toMatchObject({ outcome: "closed" });
  await expect(mockStart()).rejects.toThrow("DATA_CONFLICT");
  await advance("91 minutes");
  const observedAfterDeadline = new Date(Date.parse(pending.deadline!) + 30_000).toISOString();
  await mockBlock(unknown, "enrollment", context.enrollmentId, observedAfterDeadline);
  expect(await sweepMockDelivery(f.db)).toBe(true);
  expect(await mockRead(id)).toMatchObject({ validity: "valid", closeReason: "timeout", closedAt: pending.deadline });

  const m1 = await mockStart();
  const m2 = await mockStart(randomUUID(), "m2");
  // These markers are effective before the worker has processed the dirty attempts.
  await mockBlock(randomUUID(), "paper", JSON.stringify([subject, "m1", 1]), m1.startedAt);
  await bank.writeBlueprint(author, subject, { action: "retire_revision", ref: manifest.m2[0] });
  expect(await mockWrite({ action: "save", id: m1.id, position: 1, selected: ["b"], expected: 0 }))
    .toMatchObject({ outcome: "closed", validity: "interrupted", questions: null, answerRevision: 0 });
  expect(await mockWrite({ action: "submit", id: m2.id, expected: 0 }))
    .toMatchObject({ outcome: "closed", validity: "interrupted", questions: null, scoreUnits: null });
  await expect(mockStart()).rejects.toThrow("DATA_CONFLICT");
  await expect(mockStart(randomUUID(), "m2")).rejects.toThrow("DATA_CONFLICT");

  await f.pg.exec("CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime; CREATE ROLE learn_identity_runtime");
  await f.pg.exec(await readFile(new URL("../db/initialization/permissions.sql", import.meta.url), "utf8"));
  const grants = await f.pg.query(`SELECT
    has_function_privilege('learn_worker_runtime','learn_mock_sweep()','EXECUTE') AS sweep,
    has_function_privilege('learn_web_runtime','learn_mock_sweep()','EXECUTE') AS web_sweep,
    has_function_privilege('learn_worker_runtime','learn_mock_delivery(text,jsonb,uuid,jsonb)','EXECUTE') AS worker_delivery,
    has_function_privilege('learn_web_runtime','learn_mock_snapshot_internal(text,jsonb,uuid,text,jsonb,text,bigint)','EXECUTE') AS raw_snapshot,
    has_function_privilege('learn_web_runtime','learn_mock_record_block(uuid,text,text,timestamptz,boolean)','EXECUTE') AS write_block,
    has_table_privilege('learn_web_runtime','learn_mock_attempts','SELECT') AS raw_read,
    has_function_privilege('learn_identity_runtime','learn_mock_identity_event(text,bigint,text,timestamptz)','EXECUTE') AS identity_intake`);
  expect(grants.rows).toEqual([{ sweep: true, web_sweep: false, worker_delivery: false, raw_snapshot: false,
    write_block: false, raw_read: false, identity_intake: true }]);
});

const reportFor = (id: string) => mockReport(f.db, person(), id, false) as Promise<MockReport>;
const reviewMock = (id: string) => mockReport(f.db, person(), id, true) as Promise<MockReview>;

it("L21403-SCORE reports 100 and 0, exact group totals, elapsed time and frozen answer edge cases", async () => {
  const manifest = await publishPracticeFixture();
  await clock();
  for (const paper of ["m1", "m2"] as const) {
    const attempt = await mockStart(randomUUID(), paper);
    const id = attempt.id!;
    let expected = 0;
    for (const q of attempt.questions!) {
      const selected = paper === "m1" ? q.type === "single" ? ["b"] : ["a", "b"]
        : q.type === "single" ? ["a"] : expected % 2 === 0 ? ["a"] : ["a", "b", "c"];
      const result = await mockWrite({ action: "save", id, position: q.position, selected, expected });
      expect(result.answerRevision).toBe(++expected);
    }
    await advance("21 seconds");
    const submitted = await mockWrite({ action: "submit", id, expected });
    const result = await reportFor(id);
    expect(result).toMatchObject({ scoreUnits: paper === "m1" ? 200 : 0, unitsPerPoint: 2,
      maxUnits: 200, answered: 60, elapsedSeconds: 21, validity: "valid", repeated: false });
    expect(submitted.scoreUnits).toBe(result.scoreUnits);
    expect(result.domains!.map((d) => [d.total,d.maximum])).toEqual([[6,20],[4,14],[13,44],[15,50],[9,30],[7,22],[6,20]]);
    expect(result.types!.map((d) => [d.id,d.total,d.maximum])).toEqual([["single",40,120],["multiple",20,80]]);
    expect(result.domains!.reduce((sum, d) => sum + d.units, 0)).toBe(result.scoreUnits);
    expect(result.types!.reduce((sum, d) => sum + d.units, 0)).toBe(result.scoreUnits);
    expect(JSON.stringify(result)).not.toMatch(/ANSWER_SENTINEL|explanation|selected|合成蓝图题|q\.blueprint/);
  }
  const retake = await mockStart();
  const id = retake.id!;
  expect(await reportFor(id)).toMatchObject({ repeated: true, seen: 60, validity: "open" });
  const single = retake.questions!.find((q) => q.type === "single")!.position;
  const multi = retake.questions!.filter((q) => q.type === "multiple").map((q) => q.position);
  for (const [index, [position, selected]] of ([[single, ["b"]], [multi[0], []],
    [multi[1], ["a"]], [multi[2], ["a", "b", "c"]], [multi[3], ["b", "a"]]] as const).entries()) {
    await mockWrite({ action: "save", id, position, selected, expected: index });
  }
  // An ordinary edit makes a new draft and leaves the previous report's stem and key frozen.
  await write({ action: "edit", expectedRevision: 1,
    row: { ...row(manifest.m1[0].id, "m1"), stem: "新稿", answer: ["a"] } });
  await advance("90 minutes");
  const result = await reportFor(id);
  expect(result).toMatchObject({ scoreUnits: 7, answered: 4, elapsedSeconds: 5400, closeReason: "timeout",
    repeated: true, seen: 60, blueprintRevision: 1 });
  const review = await reviewMock(id);
  expect(review.items[single - 1]).toMatchObject({ stem: retake.questions![single - 1].stem, selected: ["b"], answer: ["b"], correct: true });
  expect(multi.slice(0,4).map((position) => review.items[position - 1].correct)).toEqual([false,false,false,true]);
  expect(review.items[multi[0] - 1].selected).toEqual([]);
}, 30000);

it("L21403-SCOPE preserves owner-only summaries and closes restricted review on expiry, revoke and emergency markers", async () => {
  await publishPracticeFixture();
  await clock();
  await setMockExpiry("90 minutes");
  const timed = await mockStart();
  await expect(reviewMock(timed.id!)).rejects.toThrow("ACCESS_DENIED");
  await advance("90 minutes");
  const summary = await reportFor(timed.id!);
  expect(summary).toMatchObject({ scoreUnits: 0, elapsedSeconds: 5400, validity: "valid", reviewAllowed: false });
  await expect(reviewMock(timed.id!)).rejects.toThrow("ACCESS_DENIED");
  await expect(mockReport(f.db, person("u2"), timed.id!, false)).rejects.toThrow("ACCESS_DENIED");
  expect(await mockReport(f.db, person("u2"), null, false)).toEqual([]);

  await advance("1 second");
  await setMockExpiry("3 hours");
  const next = await mockStart();
  const id = next.id!;
  await mockWrite({ action: "submit", id, expected: 0 });
  expect((await reviewMock(id)).items).toHaveLength(60);
  await advance("1 second");
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='fde-user'");
  expect(await reportFor(id)).toMatchObject({ validity: "valid", scoreUnits: 0, reviewAllowed: false });
  await expect(reviewMock(id)).rejects.toThrow("ACCESS_DENIED");
  await f.pg.exec("UPDATE learn_enrollments SET active=true WHERE id='fde-user'");
  await expect(reviewMock(id)).rejects.toThrow("ACCESS_DENIED");

  const pending = await mockStart(randomUUID(), "m2");
  const unknown = randomUUID();
  await mockBlock(unknown, "paper", JSON.stringify([subject,"m2",1]), null);
  expect(await reportFor(pending.id!)).toMatchObject({ validity: "pending_review", reviewAllowed: false });
  await expect(reviewMock(pending.id!)).rejects.toThrow("ACCESS_DENIED");
  await mockBlock(unknown, "paper", JSON.stringify([subject,"m2",1]), pending.startedAt);
  expect(await reportFor(pending.id!)).toMatchObject({ validity: "interrupted", reviewAllowed: false });
  await advance("1 second");
  const after = await mockStart();
  const manual = await mockWrite({ action: "submit", id: after.id, expected: 0 });
  await advance("1 second");
  await mockBlock(randomUUID(), "paper", JSON.stringify([subject,"m1",1]), manual.closedAt);
  // A marker after an older submission preserves its summary but stops all review.
  expect(await reportFor(id)).toMatchObject({ validity: "valid", reviewAllowed: false });
  await expect(reviewMock(id)).rejects.toThrow("ACCESS_DENIED");
  await expect(reviewMock(after.id!)).rejects.toThrow("ACCESS_DENIED");
  expect(await reportFor(after.id!)).toMatchObject({ validity: "invalidated", reviewAllowed: false });
  expect(await reportFor(after.id!)).not.toHaveProperty("scoreUnits");

  const history = await mockReport(f.db, person(), null, false) as MockHistoryEntry[];
  expect(history.map(({id, repeated}) => [id,repeated])).toEqual([
    [after.id,true],[pending.id,false],[next.id,true],[timed.id,false],
  ]);
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  await expect(reportFor(id)).rejects.toThrow("ACCESS_DENIED");
  await expect(mockReport(f.db, person(), null, false)).rejects.toThrow("ACCESS_DENIED");
});

it("L21403-REVIEW links actual mock mistakes only to current practice-pool drills and shared lesson favorites", async () => {
  const manifest = await publishPracticeFixture();
  await clock();
  const attempt = await mockStart();
  const id = attempt.id!;
  const position = (await f.pg.query<{ position: number }>(`SELECT x.n::int position FROM learn_mock_attempts a
    CROSS JOIN LATERAL jsonb_array_elements(a.refs) WITH ORDINALITY x(ref,n)
    JOIN learn_question_revisions q ON q.subject_id=a.subject_id AND q.id=x.ref->>'id' AND q.revision=(x.ref->>'revision')::int
    WHERE a.id=$1 AND q.body->>'pointId'='kp.model-basics' AND q.body->>'type'='single' LIMIT 1`, [id])).rows[0].position;
  await mockWrite({ action: "save", id, position, selected: ["a"], expected: 0 });
  await mockWrite({ action: "submit", id, expected: 1 });
  const item = (await reviewMock(id)).items[position - 1];
  expect(item).toMatchObject({ canDrill: true, correct: false, pointId: "kp.model-basics",
    explanation: expect.stringContaining("ANSWER_SENTINEL") });
  expect(item.lessonIds).toContain(resourceIds("01-01").lessonId);
  const lessonId = item.lessonIds[0];
  const sessionId = randomUUID();
  const command = { action: "drill", position, sessionId };
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }), auth, fetch, async () => f.db);
  const url = origin + "/api/learner/assessments?attempt=" + id;
  const cookie = "zr_xyz_session=" + auth.login("u1");
  const summary = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(summary.status).toBe(200);
  expect(summary.headers.get("cache-control")).toContain("no-store");
  const payload = (await summary.json()).data;
  expect(JSON.stringify(payload)).not.toMatch(/ANSWER_SENTINEL|合成蓝图题/);
  const post = (token: string, input: object) => runtime.api(new Request(url, { method: "POST", headers: {
    cookie, origin, "x-csrf-token": token, "content-type": "application/json",
  }, body: JSON.stringify(input) }));
  expect((await post("wrong", command)).status).toBe(403);
  for (let n=0; n<2; n++) {
    const response = await post(payload.csrfToken, command);
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({ sessionId, enrollmentId: context.enrollmentId });
  }
  const actual = (await f.pg.query<{ refs: { id: string; revision: number }[] }>(
    "SELECT refs FROM learn_practice_sessions WHERE id=$1", [sessionId])).rows[0].refs;
  expect(actual).toHaveLength(5);
  expect(actual.every((ref) => manifest.practice.some((candidate) => candidate.id === ref.id))).toBe(true);
  await expect(practiceReview(f.db, person(), subject, context,
    { action: "drill", position, sourceId: id, sessionId: randomUUID() })).rejects.toThrow("ACCESS_DENIED");
  await expect(practiceReview(f.db, person(), subject, context,
    { action: "mark", kind: "question", enabled: true, position, sourceId: id })).rejects.toThrow("ACCESS_DENIED");
  expect((await post(payload.csrfToken, { action: "favorite", position, lessonId, enabled: true })).status).toBe(200);
  expect((await reviewMock(id)).favoriteLessonIds).toEqual([lessonId]);
  expect(await practiceReview(f.db, person(), subject, context, { target: null }))
    .toMatchObject({ marks: [{ kind: "lesson", target: lessonId }] });
  expect((await post(payload.csrfToken, { action: "favorite", position, lessonId: "arbitrary.lesson", enabled: true })).status).toBe(403);
  expect((await post(payload.csrfToken, { action: "favorite", position, lessonId, enabled: false })).status).toBe(200);
  expect((await reviewMock(id)).favoriteLessonIds).toEqual([]);
});

const rem = (body: object) => assessmentRemediation(f.db, person(), null, body) as Promise<AssessmentPlan>;
const recommendations = (id: string) => assessmentRemediation(f.db, person(), id) as Promise<AssessmentSuggestions>;
const remediationTodos = () => assessmentRemediation(f.db, person(), null) as Promise<AssessmentPlan[]>;
const pointId = "kp.model-basics";
const timeAfter = (time: string, seconds: number) => ({
  dueAt: new Date(Date.parse(time) + seconds * 1000).toISOString().replace(/\.\d+Z$/, "Z"), timezone: "UTC",
});
async function wrongAssessment(paper = "m1") {
  const attempt = await mockStart(randomUUID(), paper);
  await mockWrite({ action: "save", id: attempt.id, position: 1, selected: ["a"], expected: 0 });
  const submitted = await mockWrite({ action: "submit", id: attempt.id, expected: 1 });
  return { id: submitted.id!, closedAt: submitted.closedAt! };
}

it("L21501-PLAN explains actual mistakes, explicitly creates or reuses a same-course goal, and persists personal schedule decisions", async () => {
  const mapped = resourceIds("01-01");
  for (const [name, mime, duration] of [["segment", "video/webm", 4000], ["caption", "text/vtt", null],
      ["poster", "image/png", null]] as const) {
    const asset = "remediation." + name;
    const key = "learn/remediation-fixtures/" + name;
    await f.pg.query("INSERT INTO learn_storage_objects VALUES($1,'course','adp-fde',repeat('a',64),100,'ready')", [key]);
    await f.pg.query(`INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,play_ready,classification)
      VALUES($1,'adp-fde',$2,repeat('a',64),$3,$4,'learner')`, [asset, key, mime, duration !== null]);
    await f.pg.query("SELECT learn_register_study_media($1,repeat('a',64),$2)", [asset, duration]);
  }
  await f.pg.query(`INSERT INTO learn_access_bindings
    (id,subject_id,asset_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)
    VALUES('remediation.play','adp-fde','remediation.segment',$1,$2,'published','learner_delivery','fde-online',
      'self_paced_online','learner','play','self_paced_prerequisite','condition','nonce')`, [mapped.lessonId + ".node", mapped.lessonId]);
  await f.pg.query("UPDATE learn_study_maps SET manifest=$1 WHERE lesson_id=$2", [JSON.stringify({
    schema: "lesson-study-v1",
    steps: [{ id: mapped.stepId, blockId: mapped.blockId, title: "合成步骤", startMs: 1000, endMs: 3000 }],
    video: { blockId: mapped.blockId, posterAssetId: "remediation.poster",
      segments: [{ assetId: "remediation.segment", captionAssetId: "remediation.caption" }] },
  }), mapped.lessonId]);
  await f.pg.exec(`WITH current AS (SELECT lesson_id,learn_study_source(subject_id,lesson_id,manifest)->>'sourceDigest' digest
      FROM learn_study_maps WHERE subject_id='adp-fde')
    UPDATE learn_study_maps m SET source_digest=c.digest,state='validated',manifest_digest=encode(sha256(convert_to(
      m.manifest::text||c.digest||m.revision::text,'UTF8')),'hex') FROM current c WHERE m.lesson_id=c.lesson_id;
    UPDATE learn_prerequisite_graphs SET source_digest=learn_prerequisite_source('adp-fde')->>'digest',state='validated'
      WHERE offering_id='fde-online'`);
  const manifest = await publishPracticeFixture();
  await clock();
  const assessment = await wrongAssessment();
  const current = await recommendations(assessment.id);
  expect(current.source).toEqual({ kind: "assessment", id: assessment.id });
  const weak = current.suggestions.find((item) => item.pointId === pointId)!;
  expect(weak).toMatchObject({ wrong: 1, available: 240, unseen: 240,
    resources: expect.arrayContaining([expect.objectContaining({
      lessonId: mapped.lessonId, stepId: mapped.stepId, stepTitle: "合成步骤", videoStartMs: 1000, videoEndMs: 3000,
    })]) });
  expect(JSON.stringify(current)).not.toMatch(/ANSWER_SENTINEL|合成蓝图题|q\.blueprint/);
  expect(await remediationTodos()).toEqual([]);

  const id = randomUUID();
  const initial = { action: "confirm", planId: id, sourceId: assessment.id, pointId,
    goal: { objective: "复习模型基础" }, ...timeAfter(assessment.closedAt, 600) };
  await expect(rem({ ...initial, timezone: "Asia/Shanghai" })).rejects.toThrow("DATA_CONFLICT");
  await expect(rem({ ...initial, goal: { id: "g1" } })).rejects.toThrow("ACCESS_DENIED");
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }), auth, fetch, async () => f.db);
  const url = origin + "/api/learner/remediation";
  const cookie = "zr_xyz_session=" + auth.login("u1");
  const response = await runtime.api(new Request(url + "?source=" + assessment.id, { headers: { cookie } }));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  const csrf = (await response.json()).data.csrfToken;
  const post = (token: string) => runtime.api(new Request(url, { method: "POST", headers: {
    origin, cookie, "content-type": "application/json", "x-csrf-token": token,
  }, body: JSON.stringify(initial) }));
  expect((await post("wrong")).status).toBe(403);
  const confirmed = await post(csrf);
  expect(confirmed.status).toBe(200);
  const plan = (await confirmed.json()).data as AssessmentPlan;
  expect(plan).toMatchObject({ id, state: "scheduled", revision: 1, source: current.source });
  expect(await rem(initial)).toEqual(plan);
  expect((await recommendations(assessment.id)).goals).toContainEqual({ id: plan.goalId, objective: "复习模型基础" });
  await expect(rem({ ...initial, planId: randomUUID() })).rejects.toThrow("DATA_CONFLICT");
  const otherPoint = current.suggestions.find((item) => item.available < 5)!;
  await expect(rem({ ...initial, planId: randomUUID(), pointId: otherPoint.pointId })).rejects.toThrow("DATA_CONFLICT");
  expect(await rem({ action: "decline", planId: randomUUID(), sourceId: assessment.id, pointId: otherPoint.pointId }))
    .toMatchObject({ state: "declined", goalId: null });

  const writePlan = (action: string, expectedRevision: number, time = {}) => rem({ action, planId: id, expectedRevision, ...time });
  await expect(writePlan("start", 1)).rejects.toThrow("DATA_CONFLICT");
  expect(await writePlan("pause", 1)).toMatchObject({ revision: 2, state: "paused" });
  expect(await writePlan("resume", 2, timeAfter(assessment.closedAt, 900))).toMatchObject({ revision: 3, state: "scheduled" });
  expect(await writePlan("postpone", 3, timeAfter(assessment.closedAt, 1200))).toMatchObject({ revision: 4, state: "scheduled" });
  await expect(writePlan("cancel", 3)).rejects.toThrow("DATA_CONFLICT");

  // Deliver all but two practice questions as prior exposure, independently of correctness.
  await f.pg.query(`INSERT INTO learn_practice_sessions(id,subject_id,enrollment_id,owner_id,access_generation,
    blueprint_revision,mode,refs,rules)
    SELECT gen_random_uuid(),'adp-fde','fde-user','u1',p.generation,1,'random',refs,
      '{"version":1,"pointsPerCorrect":1,"multipleChoice":"all-or-nothing"}'
    FROM learn_assessment_plans p CROSS JOIN LATERAL (
      SELECT jsonb_agg(value ORDER BY n) refs FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY x(value,n)
      GROUP BY (n-1)/5
    ) exposure WHERE p.id=$2`, [JSON.stringify(manifest.practice.slice(0,-2)), id]);
  expect((await recommendations(assessment.id)).suggestions.find((item) => item.pointId === pointId))
    .toMatchObject({ available: 240, unseen: 2 });

  await advance("1201 seconds");
  const start = { action: "start", planId: id, expectedRevision: 4 };
  const result = await assessmentRemediation(f.db, person(), null, start) as { sessionId: string };
  expect(await assessmentRemediation(f.db, person(), null, start)).toEqual(result);
  const refs = (await f.pg.query<{ refs: { id: string }[] }>("SELECT refs FROM learn_practice_sessions WHERE id=$1", [result.sessionId])).rows[0].refs;
  expect(refs).toHaveLength(5);
  expect(refs.slice(0,2)).toEqual(manifest.practice.slice(-2));
  expect(refs.every((r) => manifest.practice.some((q) => q.id === r.id))).toBe(true);
  for (const q of (await learnerRead(result.sessionId)).questions) {
    await learnerWrite({ action: "answer", sessionId: result.sessionId, position: q.position,
      requestId: randomUUID(), selected: q.type === "multiple" ? ["a","b"] : ["b"] });
  }
  expect((await remediationTodos()).find((p) => p.id === id)).toMatchObject({
    state: "recorded", result: { seen: 3, score: 5, intervalSeconds: 1201 },
  });
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_attempts")).rows).toEqual([{ n: 0 }]);
});

it("L21501-CORRECT fences old work and reuses one plan and goal after correction, cancellation and a database reopen", async () => {
  await publishPracticeFixture();
  await clock();
  const source = await wrongAssessment();
  const alternative = await wrongAssessment("m2");
  await f.pg.exec("INSERT INTO learn_goals(id,user_id,enrollment_id,objective) VALUES('fde-existing','u1','fde-user','原备考目标')");
  const id = randomUUID();
  const plan = await rem({ action: "confirm", planId: id, sourceId: source.id, pointId,
    goal: { id: "fde-existing" }, ...timeAfter(source.closedAt, 600) });
  expect(plan.goalId).toBe("fde-existing");
  await advance("601 seconds");
  const start = await assessmentRemediation(f.db, person(), null, { action: "start", planId: id, expectedRevision: 1 }) as { sessionId: string };
  await mockBlock(randomUUID(), "paper", JSON.stringify([subject, "m1", 1]), source.closedAt);
  expect((await remediationTodos())[0]).toMatchObject({ state: "replan_pending", result: null });
  await expect(learnerWrite({ action: "answer", sessionId: start.sessionId, position: 1,
    requestId: randomUUID(), selected: ["b"] })).rejects.toThrow("DATA_CONFLICT");
  await expect(recommendations(source.id)).rejects.toThrow("DATA_CONFLICT");
  expect(await reportFor(source.id)).toMatchObject({ validity: "invalidated" });

  await f.pg.close();
  f = await fixture(directory, false);
  const pending = (await remediationTodos())[0];
  expect(pending).toMatchObject({ id, state: "replan_pending", revision: 2 });
  await expect(rem({ action: "confirm", planId: randomUUID(), sourceId: alternative.id, pointId,
    goal: { id: "fde-existing" }, ...timeAfter(source.closedAt, 1800) })).rejects.toThrow("DATA_CONFLICT");
  const replan = { action: "replan", planId: id, sourceId: alternative.id, expectedRevision: pending.revision,
    ...timeAfter(source.closedAt, 1800) };
  const amended = await rem(replan);
  expect(amended).toMatchObject({ id, goalId: "fde-existing", state: "scheduled", revision: 3,
    source: { kind: "assessment", id: alternative.id } });
  expect(await rem(replan)).toEqual(amended);
  expect(await remediationTodos()).toHaveLength(1);
  expect(await assessmentRemediation(f.db, person("u2"), null)).toEqual([]);
  await expect(assessmentRemediation(f.db, person("u2"), alternative.id)).rejects.toThrow("ACCESS_DENIED");
  await expect(rem({ action: "start", planId: id, expectedRevision: 1 })).rejects.toThrow("DATA_CONFLICT");
  expect(await rem({ action: "cancel", planId: id, expectedRevision: 3 })).toMatchObject({ state: "cancelled", revision: 4 });
  await advance("30 minutes");
  await expect(rem({ action: "start", planId: id, expectedRevision: 4 })).rejects.toThrow("DATA_CONFLICT");
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_assessment_retests")).rows).toEqual([{ n: 1 }]);
});

it("L21502-CORRECTION records an independent correction, preserves submitted answers and scores, and reopens only a replacement blueprint", async () => {
  const manifest = await publishPracticeFixture();
  await clock();
  const overdue = await mockStart();
  await mockWrite({ action: "save", id: overdue.id, expected: 0, position: 1, selected: ["b"] });
  await advance("90 minutes");
  const started = await mockStart();
  const planSource = await wrongAssessment();
  const planId = randomUUID();
  await rem({ action: "confirm", planId, sourceId: planSource.id, pointId,
    goal: { objective: "用于纠错回归" }, ...timeAfter(planSource.closedAt, 600) });
  await mockWrite({ action: "save", id: started.id, position: 1, selected: ["b"], expected: 0 });

  const ref = manifest.m1[0];
  const original = await bank.read(author, subject, ref.id) as { row: QuestionRow };
  await write({ action: "edit", expectedRevision: 1, row: { ...original.row, stem: "替代修订题干" } });
  expect((await mockRead(started.id!)).questions![0].stem).toBe(started.questions![0].stem);
  await advance("1 second");
  const correctionId = randomUUID();
  const command = { action: "correct_revision", ref, reason: "复核确认本修订题意歧义", correctionId };
  await expect(bank.writeBlueprint(author, subject, command)).rejects.toThrow("ACCESS_DENIED");
  await expect(bank.readImpact(person(), subject, ref.id, 1)).rejects.toThrow("ACCESS_DENIED");
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }), auth, fetch, async () => f.db);
  const url = origin + "/api/manage/courses/adp-fde/prerequisites?questionBank=1&blueprint=1";
  const cookie = "zr_xyz_session=" + auth.login("u2");
  const preview = await runtime.api(new Request(url + "&impact=" + ref.id + "&revision=1", { headers: { cookie } }));
  expect(preview.status).toBe(200);
  expect(preview.headers.get("cache-control")).toContain("no-store");
  expect((await preview.json()).data.impact).toMatchObject({ retired: false,
    blueprints: [{ revision: 1, pool: "m1" }], counts: { submitted: 1, unsubmitted: 2, plans: 1 } });
  const csrf = (await (await runtime.api(new Request(url, { headers: { cookie } }))).json()).data.csrfToken;
  const post = (token: string) => runtime.api(new Request(url, { method: "POST", headers: {
    cookie, origin, "content-type": "application/json", "x-csrf-token": token,
  }, body: JSON.stringify(command) }));
  expect((await post("bad")).status).toBe(403);
  const response = await post(csrf);
  expect(response.status).toBe(200);
  const result = (await response.json()).data;
  expect(result).toMatchObject({ retired: true,
    correction: { id: correctionId, reviewer: "u2", reason: command.reason,
      impactAtCorrection: { submitted: 2, unsubmitted: 1, plans: 1 } } });
  expect(JSON.stringify(result)).not.toMatch(/ANSWER_SENTINEL|scoreUnits|selected|ownerId|u1/);
  expect((await (await post(csrf)).json()).data).toEqual(result);
  await expect(bank.writeBlueprint(independent, subject, { ...command, reason: "替换已归档原因" })).rejects.toThrow("DATA_CONFLICT");
  expect(await mockRead(started.id!)).toMatchObject({ validity: "interrupted", questions: null, scoreUnits: null });
  expect(await reportFor(overdue.id!)).toMatchObject({ validity: "invalidated", closeReason: "timeout" });
  expect(await reportFor(planSource.id)).not.toHaveProperty("scoreUnits");
  await expect(reviewMock(planSource.id)).rejects.toThrow("ACCESS_DENIED");
  expect((await remediationTodos()).find((p) => p.id===planId)).toMatchObject({ state: "replan_pending" });
  const preserved = (await f.pg.query(`SELECT validity,answers,score_units FROM learn_mock_attempts WHERE id=$1`, [overdue.id])).rows;
  expect(preserved).toEqual([{ validity: "invalidated", answers: { "1": ["b"] }, score_units: 3 }]);
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_mock_validity_log WHERE correction_id=$1", [correctionId])).rows)
    .toEqual([{ n: 3 }]);
  await expect(mockStart()).rejects.toThrow("DATA_CONFLICT");
  expect((await bank.readBlueprint(author, subject))?.state).toBe("held");
  expect((await mockStart(randomUUID(), "m2")).questions).toHaveLength(60);

  await write(transition("submit", ref.id, 2));
  await write(review("technical", ref.id, 2), reviewer);
  await write(review("teaching", ref.id, 2), reviewer);
  await write(review("independent", ref.id, 2), independent);
  await write(transition("publish", ref.id, 2));
  const updated = { ...manifest, m1: [{ id: ref.id, revision: 2 }, ...manifest.m1.slice(1)] };
  expect(await bank.writeBlueprint(author, subject, { action: "publish_blueprint", expectedRevision: 1, manifest: updated }))
    .toEqual({ revision: 2 });
  const reopened = await readMockSnapshot(f.db, person(), subject, context, "m1", randomUUID(), 2);
  expect(reopened.questions![0].stem).toBe("替代修订题干");
  expect(await reportFor(overdue.id!)).toMatchObject({ validity: "invalidated" });
});

it("L21502-LIFECYCLE rechecks owner export and fences the old retest across goal restore, expiry, account restore and erasure", async () => {
  await publishPracticeFixture();
  await clock();
  const source = await wrongAssessment();
  const planId = randomUUID();
  const plan = await rem({ action: "confirm", planId, sourceId: source.id, pointId,
    goal: { objective: "生命周期测试目标" }, ...timeAfter(source.closedAt, 600) });
  await advance("601 seconds");
  const started = await assessmentRemediation(f.db, person(), null,
    { action: "start", planId, expectedRevision: 1 }) as { sessionId: string };
  const before = await accountData(f.db, person(), true);
  expect(before.assessment?.reports).toMatchObject([{ id: source.id, scoreUnits: 0, originalScoreUnits: 0 }]);
  expect(JSON.stringify(before.assessment)).not.toMatch(/ANSWER_SENTINEL|q\.blueprint|selected|explanation|sessionId/);
  expect((await accountData(f.db, person("u2"), true)).assessment).toEqual({ reports: [], plans: [] });
  const privacy = (cmd: object) => operationsCommand(f.db, person(), "account", cmd);
  await privacy({ action: "delete_goal", id: plan.goalId, revision: 1, confirm: "DELETE_AFTER_30_DAYS" });
  const deleted = await accountData(f.db, person(), true);
  expect(deleted.assessment?.plans).toEqual([]);
  await expect(learnerRead(started.sessionId)).rejects.toThrow("ACCESS_DENIED");
  await privacy({ action: "restore", id: deleted.deletions.find((d) => d.kind === "goal")!.id });
  expect((await remediationTodos())[0]).toMatchObject({ state: "replan_pending", revision: 2 });
  await expect(learnerRead(started.sessionId)).rejects.toThrow("ACCESS_DENIED");

  // Natural expiry only revokes restricted use, while the valid owner's summary remains exportable.
  await setMockExpiry("1 second");
  await advance("2 seconds");
  expect((await accountData(f.db, person(), true)).assessment?.reports).toMatchObject([{ id: source.id, validity: "valid" }]);
  await expect(reviewMock(source.id)).rejects.toThrow("ACCESS_DENIED");
  await setMockExpiry("90 minutes");
  await expect(reviewMock(source.id)).rejects.toThrow("ACCESS_DENIED");
  await expect(learnerRead(started.sessionId)).rejects.toThrow("ACCESS_DENIED");

  await privacy({ action: "close_account", confirm: "DELETE_AFTER_30_DAYS" });
  await expect(accountData(f.db, person(), true)).rejects.toThrow("ACCESS_DENIED");
  const closed = await accountData(f.db, person());
  await privacy({ action: "restore", id: closed.deletions.find((d) => d.kind === "account")!.id });
  expect((await accountData(f.db, person(), true)).assessment?.reports).toHaveLength(1);
  await expect(reviewMock(source.id)).rejects.toThrow("ACCESS_DENIED");
  await privacy({ action: "close_account", confirm: "DELETE_AFTER_30_DAYS" });
  await f.pg.exec("SELECT learn_retention_run(statement_timestamp()+interval '31 days')");
  for (const table of ["learn_mock_attempts","learn_assessment_plans","learn_assessment_retests","learn_practice_sessions"]) {
    expect((await f.pg.query("SELECT count(*)::int n FROM " + table)).rows).toEqual([{ n: 0 }]);
  }
  await expect(accountData(f.db, person(), true)).rejects.toThrow("ACCESS_DENIED");
});

it("L21502-RECOVERY replays a later retirement and correction onto a real older local database snapshot", async () => {
  const manifest = await publishPracticeFixture();
  await clock();
  const source = await wrongAssessment();
  const old = await f.pg.dumpDataDir();
  const ref = manifest.m1[0];
  await advance("2 seconds");
  const command = { action: "correct_revision", ref, reason: "恢复前已复核的私有原因", correctionId: randomUUID() };
  await bank.writeBlueprint(independent, subject, command);
  const { checkpoint } = await securityCheckpoint(f.db);
  const journal = checkpoint.events.filter((e) => e.event.table === "learn_question_safety");
  expect(journal.at(-1)?.event.row).toMatchObject({ questionId: ref.id, correctionId: command.correctionId });
  expect(JSON.stringify(journal)).not.toContain(command.reason);

  const recovered = new PGlite({ loadDataDir: old });
  try {
    await recovered.waitReady;
    const db = createDatabase({ transaction: (work) => recovered.transaction(work) });
    // The restore clock must be at least as recent as the trusted restrictive events.
    await recovered.exec(`SET learn.runtime_mode='fixture';
      UPDATE learn_review_clock SET fixture_now=fixture_now+interval '2 seconds';
      SELECT learn_recovery_lock()`);
    await recovered.query("SELECT learn_recovery_replay($1)", [JSON.stringify(checkpoint)]);
    await recovered.query("SELECT learn_recovery_replay($1)", [JSON.stringify(checkpoint)]);
    expect((await recovered.query("SELECT state FROM learn_questions WHERE id=$1",[ref.id])).rows)
      .toEqual([{ state: "retired" }]);
    expect((await recovered.query("SELECT count(*)::int n FROM learn_mock_validity_log WHERE correction_id=$1",
      [command.correctionId])).rows).toEqual([{ n: 1 }]);
    await recovered.exec("SELECT learn_recovery_open(repeat('a',64))");
    await expect(mockReport(db, person(), source.id, false)).rejects.toThrow("ACCESS_DENIED");
    await applyIdentityEvent(db, { userId: "u1", revision: 1, status: "active" });
    await recovered.exec("SELECT learn_recovery_confirm_actor('u1')");
    expect((await accountData(db, person(), true)).assessment?.reports).toMatchObject([
      { id: source.id, validity: "invalidated", originalScoreUnits: 0, scoreUnits: null },
    ]);
    await expect(mockReport(db, person(), source.id, true)).rejects.toThrow("ACCESS_DENIED");
    // Even a fresh enrollment confirmation cannot revive the retired blueprint.
    await recovered.exec("UPDATE learn_enrollments SET active=true WHERE id='fde-user'");
    await expect(readMockSnapshot(db, person(), subject, context, "m1", randomUUID(), 1)).rejects.toThrow("DATA_CONFLICT");
  } finally {
    await recovered.close();
  }
}, 30000);

it("L21502-PRACTICE invalidates a retest whose practice revision is retired and keeps the unaffected mock grade", async () => {
  await publishPracticeFixture();
  await clock();
  const source = await wrongAssessment();
  const id = randomUUID();
  await rem({ action: "confirm", planId: id, sourceId: source.id, pointId,
    goal: { objective: "保留模考源成绩" }, ...timeAfter(source.closedAt, 60) });
  await advance("61 seconds");
  const old = await assessmentRemediation(f.db, person(), null, { action: "start", planId: id, expectedRevision: 1 }) as { sessionId: string };
  const ref = (await f.pg.query<{ ref: { id: string; revision: number } }>(
    "SELECT refs->0 ref FROM learn_practice_sessions WHERE id=$1", [old.sessionId])).rows[0].ref;
  const result = await bank.writeBlueprint(independent, subject, {
    action: "correct_revision", ref, correctionId: randomUUID(), reason: "练习解析需重新审定",
  });
  expect(result).toMatchObject({ counts: { submitted: 0, practice: 1, plans: 1 },
    plans: [{ id, state: "replan_pending" }] });
  expect(await reportFor(source.id)).toMatchObject({ validity: "valid", scoreUnits: 0 });
  await expect(learnerRead(old.sessionId)).rejects.toThrow("ACCESS_DENIED");
  expect(await rem({ action: "replan", planId: id, sourceId: source.id, expectedRevision: 2,
    ...timeAfter(source.closedAt, 120) })).toMatchObject({ state: "scheduled", revision: 3 });
  await advance("60 seconds");
  const fresh = await assessmentRemediation(f.db, person(), null,
    { action: "start", planId: id, expectedRevision: 3 }) as { sessionId: string };
  expect(fresh.sessionId).not.toBe(old.sessionId);
  expect((await f.pg.query("SELECT refs @> $2::jsonb AS retired FROM learn_practice_sessions WHERE id=$1",
    [fresh.sessionId, JSON.stringify([ref])])).rows).toEqual([{ retired: false }]);
});

it("L21503-FLOW traverses the synthetic course and closes feedback with the frozen revision and isolated operations counts", async () => {
  await f.pg.exec(`UPDATE learn_study_maps SET manifest_digest=encode(sha256(convert_to(
    manifest::text||source_digest||revision::text,'UTF8')),'hex') WHERE subject_id='adp-fde';
    UPDATE learn_prerequisite_graphs SET source_digest=learn_prerequisite_source('adp-fde')->>'digest',state='validated'
      WHERE offering_id='fde-online'`);
  const manifest = await publishPracticeFixture();
  await clock();
  const origin = "http://127.0.0.1:3020";
  const auth = createFixtureAuthority();
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }), auth, fetch, async () => f.db);
  const endpoint = (surface: string) => origin + "/api/" + surface + "/courses/adp-fde/prerequisites?certificationFeedback=1";
  const cookies = Object.fromEntries(["u1", "u2", "manager", "teacher"].map((user) =>
    [user, "zr_xyz_session=" + auth.login(user)]));
  const get = (url: string, user = "u1") => runtime.api(new Request(url, { headers: { cookie: cookies[user] } }));
  const learnerUrl = endpoint("learner"), manageUrl = endpoint("manage");
  const payload = async (response: Response) => {
    const body = await response.json();
    expect(response.status, JSON.stringify(body)).toBe(200);
    return body.data;
  };
  const tokens = Object.fromEntries(await Promise.all([
    ["u1", learnerUrl], ["u2", manageUrl], ["manager", manageUrl], ["teacher", manageUrl],
  ].map(async ([user, url]) => [user, (await payload(await get(url, user))).csrfToken])));
  const post = (url: string, body: object, user = "u1", token = tokens[user]) =>
    runtime.api(new Request(url, { method: "POST", headers: {
      cookie: cookies[user], origin, "content-type": "application/json", "x-csrf-token": token,
    }, body: JSON.stringify(body) }));

  const diagnostic = await learnerWrite(startPractice());
  const diagnosticFeedback = { action: "submit", id: randomUUID(), sourceKind: "practice",
    sourceId: diagnostic.id, position: 1, message: "合成反馈，诊断已开放后复核" };
  for (const q of diagnostic.questions) {
    const updated = await learnerWrite({ action: "answer", sessionId: diagnostic.id, position: q.position,
      requestId: randomUUID(), selected: ["a"] });
    if (q.position === 1) {
      expect(updated.questions[0].response).toBeUndefined();
      expect((await post(learnerUrl, diagnosticFeedback)).status).toBe(403);
    }
  }
  expect(await readPracticeReport(f.db, person(), subject, context, diagnostic.id)).toMatchObject({ mode: "diagnostic", answered: 20 });
  await payload(await post(learnerUrl, diagnosticFeedback));
  const mapped = resourceIds("01-01");
  const lesson = await get(origin + "/api/learner/courses/adp-fde/study/" + mapped.lessonId +
    "?context=" + encodeURIComponent(JSON.stringify(context)));
  expect(JSON.stringify(await payload(lesson))).toContain(mapped.stepId);

  const practiceSession = await learnerWrite(startPractice("focused", pointId));
  const source = { sourceId: practiceSession.id, position: 1 };
  await learnerWrite({ action: "answer", sessionId: practiceSession.id, position: 1,
    requestId: randomUUID(), selected: ["a"] });
  const reviewPractice = (body: object) => practiceReview(f.db, person(), subject, context, body);
  expect(await reviewPractice({ target: pointId })).toMatchObject({ errors: expect.arrayContaining([expect.objectContaining(source)]) });
  const drill = { ...source, action: "drill", sessionId: randomUUID() };
  expect(await reviewPractice(drill)).toEqual(await reviewPractice(drill));
  await reviewPractice({ ...source, action: "mark", kind: "question", enabled: true });
  const marks = await reviewPractice({ target: pointId });
  expect(marks).toMatchObject({ marks: [{ kind: "question" }] });
  expect(JSON.stringify(marks)).not.toMatch(/ANSWER_SENTINEL|explanation/);

  const first = await wrongAssessment();
  const grade = await reportFor(first.id);
  expect(grade).toMatchObject({ answered: 1, reviewAllowed: true, scoreUnits: 0 });
  const suggested = (await recommendations(first.id)).suggestions.find((item) => item.pointId === pointId);
  expect(suggested).toMatchObject({ wrong: 1, available: 240 });
  const planId = randomUUID();
  await rem({ action: "confirm", planId, sourceId: first.id, pointId,
    goal: { objective: "合成个人补弱" }, ...timeAfter(first.closedAt, 600) });
  await advance("601 seconds");
  const retest = await assessmentRemediation(f.db, person(), null,
    { action: "start", planId, expectedRevision: 1 }) as { sessionId: string };
  const refs = (await f.pg.query<{ refs: typeof manifest.practice }>(
    "SELECT refs FROM learn_practice_sessions WHERE id=$1", [retest.sessionId])).rows[0].refs;
  expect(refs).toHaveLength(5);
  expect(refs.every((ref) => manifest.practice.some((item) => item.id === ref.id))).toBe(true);
  for (const q of (await learnerRead(retest.sessionId)).questions) {
    await learnerWrite({ action: "answer", sessionId: retest.sessionId, position: q.position,
      requestId: randomUUID(), selected: q.type === "multiple" ? ["a","b"] : ["b"] });
  }
  expect((await remediationTodos())[0]).toMatchObject({ state: "recorded", result: { score: 5 } });

  const second = await mockStart();
  expect(second).toMatchObject({ seen: 60 });
  expect(await reportFor(second.id!)).toMatchObject({ repeated: true });
  expect(JSON.stringify(second)).not.toMatch(/ANSWER_SENTINEL|explanation/);
  const feedback = { action: "submit", id: randomUUID(), sourceKind: "mock",
    sourceId: first.id, position: 1, message: "PRIVATE_FEEDBACK_SENTINEL" };
  expect((await post(learnerUrl, { ...feedback, sourceId: second.id })).status).toBe(403);
  expect((await post(learnerUrl, feedback, "u1", "bad")).status).toBe(403);
  const opened = await payload(await post(learnerUrl, feedback));
  expect(opened).toMatchObject({ state: "open", revision: 1 });
  expect(await payload(await post(learnerUrl, feedback))).toEqual(opened);
  expect((await post(learnerUrl, { ...feedback, id: randomUUID() })).status).toBe(409);
  expect((await get(manageUrl)).status).toBe(403);
  expect((await payload(await get(learnerUrl + "&source=" + first.id, "u2"))).feedback).toEqual([]);
  expect((await post(learnerUrl, { ...feedback, id: randomUUID() }, "u2",
    (await payload(await get(learnerUrl, "u2"))).csrfToken)).status).toBe(403);
  const dashboard = await payload(await get(manageUrl, "u2"));
  expect(dashboard.feedback).toMatchObject({ pending: 2,
    cases: expect.arrayContaining([expect.objectContaining({ id: feedback.id, ref: manifest.m1[0] })]) });
  expect(JSON.stringify(dashboard.feedback)).not.toMatch(/PRIVATE_FEEDBACK_SENTINEL|ANSWER_SENTINEL|ownerId|sourceId/);
  expect((await payload(await get(manageUrl + "&case=" + feedback.id, "u2"))).feedback).toMatchObject({ message: feedback.message });
  const claim = { action: "claim", id: feedback.id, expectedRevision: 1 };
  expect(await payload(await post(manageUrl, claim, "manager"))).toMatchObject({ state: "reviewing" });
  expect((await post(manageUrl, claim, "u2")).status).toBe(409);
  const close = { action: "close", id: feedback.id, expectedRevision: 2,
    disposition: "corrected", message: "PRIVATE_REVIEW_SENTINEL" };
  expect((await post(manageUrl, close, "manager")).status).toBe(403);
  await f.pg.exec("UPDATE learn_course_editors SET revoked=true WHERE user_id='manager' AND subject_id='adp-fde'");
  expect(await payload(await post(manageUrl, { ...claim, expectedRevision: 2 }, "u2"))).toMatchObject({ revision: 3 });
  expect((await post(manageUrl, close, "u2")).status).toBe(409);
  const final = { ...close, expectedRevision: 3 };
  const closed = await payload(await post(manageUrl, final, "u2"));
  expect(closed).toMatchObject({ state: "closed", disposition: "corrected", correctionId: feedback.id });
  expect(await payload(await post(manageUrl, final, "u2"))).toEqual(closed);
  await payload(await post(manageUrl, { ...claim, id: diagnosticFeedback.id }, "teacher"));
  expect(await payload(await post(manageUrl, { ...close, id: diagnosticFeedback.id, disposition: "no_issue" }, "teacher")))
    .toMatchObject({ state: "closed", correctionId: null });

  expect(await reportFor(first.id)).toMatchObject({ validity: "invalidated", reviewAllowed: false });
  expect(await mockRead(second.id!)).toMatchObject({ validity: "interrupted", questions: null });
  expect((await remediationTodos())[0]).toMatchObject({ state: "replan_pending" });
  const history = (await payload(await get(learnerUrl + "&source=" + first.id))).feedback;
  expect(history).toMatchObject([{ state: "closed", disposition: "corrected" }]);
  expect(JSON.stringify(history)).not.toMatch(/PRIVATE_|ANSWER_SENTINEL|correctionId|questionId/);
  const exported = await accountData(f.db, person(), true);
  expect(exported.assessment?.reports).toEqual(expect.arrayContaining([expect.objectContaining(
    { id: first.id, validity: "invalidated", originalScoreUnits: 0 })]));
  expect(JSON.stringify(exported)).not.toMatch(/PRIVATE_|ANSWER_SENTINEL|explanation|selected/);
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_attempts")).rows).toEqual([{ n: 0 }]);

  const { feedback: overview } = await payload(await get(manageUrl, "u2"));
  expect(overview).toMatchObject({ pending: 0, metrics: {
    cohorts: [{ cohort: "test", starting: "below_half", people: 1,
      diagnosticStarted: 1, diagnosticSubmitted: 1, practiceStarted: 3, practiceSubmitted: 1,
      drillsStarted: 1, retestsStarted: 1, retestsSubmitted: 1,
      mockStarted: 2, firstMockStarted: 1, repeatMockStarted: 1, mockSubmitted: 1,
      mockInvalidated: 1, mockInterrupted: 1, feedbackOpened: 2, feedbackClosed: 2 }],
    catalog: { blueprint_published: 1, question_version: 360, question_corrected: 1, question_retired: 1 },
  } });
  await operationsCommand(f.db, person(), "account", { action: "close_account", confirm: "DELETE_AFTER_30_DAYS" });
  await f.pg.exec("SELECT learn_retention_run(statement_timestamp()+interval '31 days')");
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_question_feedback")).rows).toEqual([{ n: 0 }]);
  expect((await payload(await get(manageUrl, "u2"))).feedback.metrics.cohorts).toEqual([]);
}, 20000);

it("L21503-METRICS separates registered test accounts and learner starting bands without counting pre-migration submissions", async () => {
  // Exercise classification in the same local PGlite fixture, including the production label input.
  await f.pg.exec(`
    INSERT INTO learn_trial_test_accounts(user_id,expires_at) VALUES('teacher','2099-01-01');
    DO $$ BEGIN
      PERFORM set_config('learn.runtime_mode','real',true);
      PERFORM learn_certification_event('adp-fde','diag-a','practice_started','u1','diagnostic',1);
      PERFORM learn_certification_event('adp-fde','diag-a','practice_submitted','u1','diagnostic',1,8,20);
      PERFORM learn_certification_event('adp-fde','diag-b','practice_started','u2','diagnostic',1);
      PERFORM learn_certification_event('adp-fde','diag-b','practice_submitted','u2','diagnostic',1,15,20);
      PERFORM learn_certification_event('adp-fde','pre-migration','mock_submitted','u2','m2',1,160,200);
      PERFORM learn_certification_event('adp-fde','teacher-mock','mock_started','teacher','m1',1,NULL,NULL,false);
      PERFORM set_config('learn.runtime_mode','',true);
      PERFORM learn_certification_event('adp-fde','unknown','mock_started','manager','m1',1,NULL,NULL,false);
    END $$;`);
  const { rows: [{ metrics }] } = await f.pg.query<{ metrics: unknown }>("SELECT learn_certification_metrics('adp-fde') metrics");
  expect(metrics).toMatchObject({ cohorts: [
    { cohort: "learner", starting: "below_half", people: 1, diagnosticStarted: 1, diagnosticSubmitted: 1 },
    { cohort: "learner", starting: "half_or_more", people: 1, diagnosticStarted: 1, diagnosticSubmitted: 1,
      mockStarted: 0, mockSubmitted: 0 },
    { cohort: "test", starting: "unmeasured", people: 1, mockStarted: 1 },
    { cohort: "unclassified", starting: "unmeasured", people: 1, mockStarted: 1 },
  ], catalog: {} });
  expect(JSON.stringify(metrics)).not.toMatch(/u1|u2|teacher|manager|pre-migration/);
});

it("L20801-OLD-MOCK keeps preexisting scores and expired attempts inaccessible without worker settlement", async () => {
  await publishPracticeFixture();
  await clock();
  const completed = await wrongAssessment();
  const open = await mockStart();
  await advance("91 minutes");
  await f.pg.exec("UPDATE learn_runtime_boundary SET allow_local_controlled=false");
  await expect(reportFor(completed.id)).rejects.toThrow("ACCESS_DENIED");
  await expect(mockRead(open.id!)).rejects.toThrow("ACCESS_DENIED");
  expect(await sweepMockDelivery(f.db)).toBe(false);
  expect((await f.pg.query("SELECT closed_at,score_units FROM learn_mock_attempts WHERE id=$1", [open.id])).rows)
    .toEqual([{ closed_at: null, score_units: null }]);
  expect((await f.pg.query("SELECT score_units FROM learn_mock_attempts WHERE id=$1", [completed.id])).rows)
    .toEqual([{ score_units: 0 }]);
  expect((await accountData(f.db, person(), true)).assessment).toEqual({ reports: [], plans: [] });
});
