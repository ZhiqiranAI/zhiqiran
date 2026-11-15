import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { courseSchema } from "../../../packages/core/src/courses/contracts";
import { questionRow } from "../../../packages/core/src/courses/question-bank";
import { studyManifestSchema } from "../../../packages/core/src/courses/study";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import { readAdpFdeSample, seedAdpFdeSample } from "../scripts/adp-fde-sample-fixture.mjs";
import { adpCertification } from "../src/server/certification.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixture, reset } from "./platform-fixture";

const origin = "http://127.0.0.1:3020";
const context = { kind: "self_paced", enrollmentId: "adp-fde.sample.enrollment" };
const query = "context=" + encodeURIComponent(JSON.stringify(context));
const learner = "/api/learner/courses/adp-fde";
const practice = learner + "/prerequisites?practice=1&" + query;
const manager = "/api/manage/courses/adp-fde/prerequisites?questionBank=1";
const firstLesson = "adp-fde.lesson.04-01";
const auth = createFixtureAuthority();
let f: Awaited<ReturnType<typeof fixture>>;
let runtime: ReturnType<typeof createRuntime>;
let sample: Awaited<ReturnType<typeof readAdpFdeSample>>;
const tokens = Object.fromEntries(["u1", "u2", "manager"].map((id) => [id, auth.login(id)]));
const request = (url: string, user?: string, body?: object, csrf?: string) => runtime.api(new Request(origin + url, {
  method: body ? "POST" : "GET",
  headers: {
    ...(user ? { cookie: "zr_xyz_session=" + tokens[user] } : {}),
    ...(body ? { origin, "content-type": "application/json", "x-csrf-token": csrf ?? "" } : {}),
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
}));
async function data(url: string, user = "u1", body?: object, csrf?: string) {
  const res = await request(url, user, body, csrf);
  const payload = await res.json();
  expect(res.status, JSON.stringify(payload).slice(0, 400)).toBe(200);
  expect(res.headers.get("cache-control")).toContain("no-store");
  return payload.data;
}

beforeAll(async () => {
  f = await fixture();
  await reset(f.pg);
  sample = await readAdpFdeSample();
  await seedAdpFdeSample(f.pg, "u1", "manager");
  runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, async () => { throw Error("Sample does not use outbound fetch"); }, async () => f.db);
}, 20000);
afterAll(async () => { await f?.pg.close(); });

it("L20701-IMPORT keeps all 26 exact source revisions as draft and protects internal rows", async () => {
  expect(sample.specDigest).toBe(adpCertification.digest);
  expect(sample.questions).toHaveLength(26);
  expect(sample.questions.filter((q) => q.revision === 2)).toHaveLength(10);
  expect(new Set(sample.questions.map((q) => q.sourcePoint)).size).toBe(10);
  for (const [code, count] of [["04-01", 8], ["04-02", 8], ["04-03", 10]] as const) {
    const mapping = studyManifestSchema.parse(sample.maps[code]);
    const questions = sample.questions.filter((q) => q.lessonId.endsWith(code));
    expect(questions).toHaveLength(count);
    for (const q of questions) {
      expect(questionRow.parse(q.row).pool).toBe("practice");
      expect(q.row.id).toBe("q." + q.sourceId.toLowerCase());
      expect(mapping.steps.some((s) => s.id === q.reviewStepId)).toBe(true);
    }
  }
  const rows = await f.pg.query("SELECT id, revision::int, state FROM learn_questions ORDER BY id");
  expect(rows.rows).toEqual(sample.questions.map(({ row, revision }) => ({ id: row.id, revision, state: "draft" })));
  expect((await f.pg.query("SELECT count(*)::int AS n FROM learn_question_reviews")).rows).toEqual([{ n: 0 }]);
  expect((await request(manager, "u1")).status).toBe(403);
  expect(JSON.stringify(await data(manager, "manager"))).not.toMatch(/"answer"|"explanation"/);
  await seedAdpFdeSample(f.pg, "u1", "manager");
  expect((await f.pg.query("SELECT id, revision::int, state FROM learn_questions ORDER BY id")).rows).toEqual(rows.rows);
});

it("L20701-READ resolves three text lessons and review steps without a media asset", async () => {
  const course = courseSchema.parse(sample.course);
  expect(course.teachingCheck.state).toBe("NOT_RUN");
  const loaded = await data(learner + "?" + query);
  expect(JSON.stringify(loaded)).toContain("视频待补充");
  expect(JSON.stringify(loaded)).toContain("共用输入卡");
  expect(JSON.stringify(loaded)).not.toMatch(/"answer"|"explanation"|答案与命题记录/);
  for (const lesson of course.lessons) {
    const url = learner + "/study/" + lesson.id + "?" + query;
    const view = await data(url);
    expect(lesson.format).toBe("text");
    expect(view).toMatchObject({ status: "ready", steps: studyManifestSchema.parse(sample.maps[lesson.code]).steps });
    expect(view.video).toBeUndefined();
    expect(await data(url, "u2")).toMatchObject({ status: "blocked" });
    expect((await request(view.taskUrl, "u2")).status).toBe(403);
  }
  expect((await request(learner + "?" + query)).status).toBe(401);
});

it("L20701-PRACTICE grades source answers, restricts reveal, and links reports to current text lessons", async () => {
  const { csrfToken } = await data(practice);
  const start = (mode: string, target: string | null) => ({
    action: "start", sessionId: randomUUID(), mode, target,
  });
  const attempt = start("chapter", "adp-fde.lesson.04-03");
  const first = await data(practice, "u1", attempt, csrfToken);
  expect(first).toMatchObject({ total: 5, answered: 0, score: 0 });
  expect(JSON.stringify(first)).not.toMatch(/"answer"|"explanation"/);
  const byStem = new Map(sample.questions.map((q) => [q.row.stem, q]));
  let expectedScore = 0;
  for (const q of first.questions) {
    const item = byStem.get(q.stem)!;
    expect(item.lessonId).toBe(attempt.target);
    const selected = q.position === 1 ? item.row.options.filter((o) => !item.row.answer.includes(o.id)).slice(0, 1).map((o) => o.id)
      : [...item.row.answer].reverse();
    const response = (await data(practice, "u1", {
      action: "answer", sessionId: attempt.sessionId, requestId: randomUUID(), position: q.position, selected,
    }, csrfToken));
    if (q.position !== 1) expectedScore++;
    expect(response.score).toBe(expectedScore);
    expect(response.questions[q.position - 1].response).toMatchObject({
      correct: q.position !== 1, answer: item.row.answer, explanation: item.row.explanation,
    });
    expect(response.questions.slice(q.position).every((x: { response?: unknown }) => !x.response)).toBe(true);
  }
  const report = await data(practice + "&session=" + attempt.sessionId + "&report=1");
  expect(report).toMatchObject({ answered: 5, points: expect.arrayContaining([
    expect.objectContaining({ id: "kp.solution-tradeoffs", lessonIds: [attempt.target], correct: 4 }),
  ]) });
  expect((await request(practice + "&session=" + attempt.sessionId, "u2")).status).toBe(403);
  expect((await request(practice, "u1", start("diagnostic", null), csrfToken)).status).toBe(409);
  const blueprint = await f.pg.query<{ manifest: Record<string, unknown[]> }>(
    "SELECT manifest FROM learn_question_blueprints WHERE subject_id='adp-fde'");
  expect(blueprint.rows[0].manifest.practice).toHaveLength(26);
  expect(blueprint.rows[0].manifest).toMatchObject({ diagnostic: [], m1: [], m2: [] });
});

it("L20701-TASK opens the source-based assignment and persists a test submission separately from scoring", async () => {
  const view = await data(learner + "/study/" + firstLesson + "?" + query);
  expect(await data(view.taskUrl)).toMatchObject({ outcome: "NOT_ASSESSED", unit: { task: expect.stringContaining("需求清单") } });
  const prerequisites = await data(learner + "/prerequisites?" + query);
  const taskId = "adp-fde.practice.04-01";
  const url = "/api/personal/attempts";
  const { csrfToken } = await data(url);
  const { attemptId } = await data(url, "u1", {
    action: "create", requestId: randomUUID(), goalId: "g1", subjectId: "adp-fde",
    enrollmentId: context.enrollmentId, taskId, graphFingerprint: prerequisites.fingerprint,
  }, csrfToken);
  const draft = await data(url + "/" + attemptId, "u1", {
    action: "save", requestId: randomUUID(), expectedRevision: 1,
    text: "本地测试提交。首期用户为内部坐席。4分钟为待验证目标。IT确认权限，知识负责人核定资料版本。",
    links: [], assistance: { ...EMPTY_ASSISTANCE, toolsUsed: "无", elapsedMinutes: 12 },
  }, csrfToken);
  const submitted = await data(url + "/" + attemptId, "u1", {
    action: "submit", requestId: randomUUID(), expectedRevision: draft.revision, confirm: "SUBMIT_ORIGINAL_EVIDENCE",
  }, csrfToken);
  expect(submitted).toMatchObject({ state: "submitted" });
  expect(await data(url + "/" + attemptId)).toMatchObject({ decision: "submitted" });
  expect((await request(url + "/" + attemptId, "u2")).status).toBe(403);
});
