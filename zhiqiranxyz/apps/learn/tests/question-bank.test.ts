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

beforeAll(async () => { f = await fixture(); }, 20000);
afterAll(async () => f.pg.close());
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
