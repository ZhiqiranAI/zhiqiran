import { readMockSnapshot } from "../src/server/mock-snapshot.server";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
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
    lessons: refs.map((r) => ({ id: r.lessonId, blocks: [{ id: r.blockId, audience: "learner" }] })),
    nodes: refs.map((r) => ({ id: r.lessonId + ".node", lessonId: r.lessonId, audience: "learner" })),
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
});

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
  await expect(snapshot(null, id)).rejects.toThrow("DATA_CONFLICT");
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
