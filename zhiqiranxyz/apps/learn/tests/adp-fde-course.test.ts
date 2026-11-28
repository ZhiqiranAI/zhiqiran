import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { questionRow } from "../../../packages/core/src/courses/question-bank";
import { mockBlueprint } from "../../../packages/core/src/courses/question-blueprint";
import { prerequisiteGraphSchema, validateGraph } from "../../../packages/core/src/courses/prerequisites";
import { studyManifestSchema } from "../../../packages/core/src/courses/study";
import { readAdpFdeCourse, readAdpFdeSample, seedAdpFdeCourse, seedAdpFdeSample } from "../scripts/adp-fde-sample-fixture.mjs";
import { adpCertification } from "../src/server/certification.server";
import { parseCourse } from "../src/server/courses.server";
import { validateBlueprint } from "../src/server/question-blueprint.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixture, reset } from "./platform-fixture";

const origin = "http://127.0.0.1:3020";
const learner = "/api/learner/courses/adp-fde";
const manage = "/api/manage/courses/adp-fde";
const context = "context=" + encodeURIComponent(JSON.stringify({
  kind: "self_paced", enrollmentId: "adp-fde.full.enrollment",
}));
const practice = learner + "/prerequisites?practice=1&" + context;
const mock = practice + "&mock=1";
const now = Date.UTC(2026, 10, 12);
const auth = createFixtureAuthority(() => now);
const tokens = Object.fromEntries(["u1", "u2", "manager"].map((id) => [id, auth.login(id)]));

let directory: string;
let f: Awaited<ReturnType<typeof fixture>>;
let runtime: ReturnType<typeof createRuntime>;
let course: Awaited<ReturnType<typeof readAdpFdeCourse>>;
let mockHistoryId: string;

beforeAll(async () => {
  vi.spyOn(Date, "now").mockReturnValue(now);
  directory = await mkdtemp(join(tmpdir(), "adp-fde-full-test-"));
  f = await fixture(directory);
  await reset(f.pg);
  course = await readAdpFdeCourse();
  await seedAdpFdeCourse(f.pg, "u1", "manager");
  runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, async () => { throw Error("ADP fixture does not use outbound fetch"); }, async () => f.db);
}, 30000);
afterAll(async () => {
  vi.restoreAllMocks();
  await f?.pg.close();
  if (directory) await rm(directory, { force: true, recursive: true });
});

const request = (url: string, user: string, body?: object, csrf?: string) => runtime.api(new Request(origin + url, {
  method: body ? "POST" : "GET",
  headers: { cookie: "zr_xyz_session=" + tokens[user],
    ...(body ? { origin, "content-type": "application/json", "x-csrf-token": csrf ?? "" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
}));
async function data(url: string, user = "u1", body?: object, csrf?: string) {
  const response = await request(url, user, body, csrf);
  const payload = await response.json();
  expect(response.status, JSON.stringify(payload).slice(0, 300)).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  return payload.data;
}

it("L20702-CONTENT resolves all text lessons, certification references and restricted practice materials", async () => {
  const bundle = parseCourse(course.course);
  const graph = prerequisiteGraphSchema.parse(course.graph);
  validateGraph(graph);
  expect(bundle.lessons).toHaveLength(40);
  expect(bundle.teachingCheck.state).toBe("NOT_RUN");
  expect(course.practice.units).toHaveLength(6);
  for (const unit of course.practice.units) {
    expect(unit.status).toBe("NOT_RUN");
    expect(graph.tasks.find((t) => t.id === unit.id)?.entryLessonId).toBe("adp-fde.lesson." + unit.entryLesson);
    expect(unit.lessons.every((code) => bundle.lessons.some((lesson) => lesson.code === code))).toBe(true);
  }
  const view = await data(learner + "?" + context);
  expect(view.lessons).toHaveLength(40);
  for (const lesson of bundle.lessons) {
    const received = view.lessons.find((row: { id: string }) => row.id === lesson.id);
    expect(received.blocks).toHaveLength(lesson.blocks.length);
    expect(received.study).toMatchObject({ status: "ready" });
    expect(received.study.video).toBeUndefined();
    expect(received.blocks[0].markdown).toContain("视频待补充");
  }
  expect(JSON.stringify(view)).not.toMatch(/restricted-material-|平行复测_内部评价依据\.md|正确答案：/);
  const editor = await data(manage, "manager");
  const restricted = parseCourse(editor.course).lessons.flatMap((l) =>
    l.blocks.filter((b) => b.audience === "internal_answer"));
  expect(restricted).toHaveLength(7);
  expect(restricted.filter((b) => /平行复测[AB]_学员材料/.test(b.title))).toHaveLength(2);
  expect((await request(manage, "u1")).status).toBe(403);
  const mapping = await data(manage + "/prerequisites?certification=1", "manager");
  expect(mapping).toMatchObject({ ready: true, gaps: [], digest: course.specDigest });
}, 120000);

it("L20702-BLUEPRINT binds original revisions, diagnosis refs, domains and industry without approving drafts", async () => {
  expect(course.specDigest).toBe(adpCertification.digest);
  const { manifest, rules, papers } = course.blueprint;
  const rows = course.questions.map(({ row, revision }) => ({ ...questionRow.parse(row), revision }));
  expect(validateBlueprint(manifest, rows)).toEqual(manifest);
  expect(rules).toEqual(mockBlueprint);
  expect([papers.m1.revision, papers.m2.revision]).toEqual([2, 2]);
  const frozen = await data(manage + "/prerequisites?questionBank=1&blueprint=1&revision=2", "manager");
  expect(frozen.blueprint).toMatchObject({ revision: 2, manifest, rules });
  expect(rows).toHaveLength(360);
  for (const [pool, second] of [["practice", 73], ["m1", 44], ["m2", 24]] as const)
    expect(rows.filter((q) => q.pool === pool && q.revision === 2)).toHaveLength(second);

  const sample = await readAdpFdeSample();
  expect(course.questions.filter((q) => sample.questions.some((a) => a.sourceId === q.sourceId))).toEqual(sample.questions);
  const lessons = parseCourse(course.course).lessons;
  const maps = Object.fromEntries(Object.entries(course.maps).map(([code, map]) => [code, studyManifestSchema.parse(map)]));
  for (const q of course.questions) {
    const lesson = lessons.find((l) => l.id === q.lessonId)!;
    expect(lesson, q.sourceId).toBeDefined();
    expect(maps[lesson.code].steps.find((step) => step.id === q.reviewStepId), q.sourceId).toBeDefined();
    if (q.row.pool === "practice") expect(q.sourceId.split("-")[2]).toBe(lesson.code.replace("-", ""));
    expect(adpCertification.spec.points.find((p) => p.id === q.row.pointId)?.resources
      .some((r) => r.lessonId === lesson.id), q.sourceId).toBe(true);
  }
  expect(() => validateBlueprint({ ...manifest, diagnostic: [manifest.m1[0], ...manifest.diagnostic.slice(1)] }, rows)).toThrow();
  expect(() => validateBlueprint({ ...manifest, m2: manifest.m1 }, rows)).toThrow();
  const management = manage + "/prerequisites?questionBank=1&blueprint=1";
  const { csrfToken } = await data(management, "manager");
  expect((await request(management, "manager",
    { action: "publish_blueprint", expectedRevision: 2, manifest }, csrfToken)).status).toBe(409);
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_question_reviews")).rows).toEqual([{ n: 0 }]);
  expect((await f.pg.query("SELECT state,count(*)::int n FROM learn_questions GROUP BY state")).rows)
    .toEqual([{ state: "draft", n: 360 }]);
}, 15000);

it("L20702-DELIVERY takes the real diagnosis and two papers through local scoring and review endpoints", async () => {
  const { manifest } = course.blueprint;
  const questions = new Map(course.questions.map((q) => [q.row.id, q.row]));
  const { csrfToken } = await data(practice);
  const start = (mode: "diagnostic" | "chapter", target: string | null) => ({
    action: "start", sessionId: randomUUID(), mode, target,
  });
  const diagnostic = start("diagnostic", null);
  let result = await data(practice, "u1", diagnostic, csrfToken);
  expect(result).toMatchObject({ total: 20, answered: 0, score: null });
  expect(result.questions.map((q: { stem: string }) => q.stem)).toEqual(manifest.diagnostic.map((r) => questions.get(r.id)?.stem));
  for (const [i, ref] of manifest.diagnostic.slice(0, 2).entries()) {
    result = await data(practice, "u1", {
      action: "answer", sessionId: diagnostic.sessionId, position: i + 1,
      requestId: randomUUID(), selected: questions.get(ref.id)!.answer,
    }, csrfToken);
    expect(JSON.stringify(result)).not.toMatch(/"explanation"|"answer"/);
  }
  expect(result).toMatchObject({ total: 20, answered: 2, score: null });
  const report = await data(practice + "&session=" + diagnostic.sessionId + "&report=1");
  expect(report.points.find((p: { id: string }) => p.id === "kp.model-basics").lessonIds).toContain("adp-fde.lesson.01-01");
  const chapter = await data(practice, "u1", start("chapter", "adp-fde.lesson.05-01"), csrfToken);
  const eligible = new Set(course.questions.filter((q) => q.lessonId === "adp-fde.lesson.05-01" && q.row.pool === "practice")
    .map((q) => q.row.stem));
  expect(chapter.questions).toHaveLength(5);
  expect(chapter.questions.every((q: { stem: string }) => eligible.has(q.stem))).toBe(true);
  for (const paper of ["m1", "m2"] as const) {
    const peek = await data(mock + "&paper=" + paper);
    expect(peek.snapshot).toMatchObject({ questions: null, blueprintRevision: 2, canStart: true, rules: mockBlueprint });
    expect(peek.snapshot.domains.map((x: { points: number }) => x.points)).toEqual([10,7,22,25,15,11,10]);
    const id = randomUUID();
    const open = await data(mock, "u1", { id, paper, expected: 2 }, peek.csrfToken);
    expect(open.questions.map((q: { stem: string }) => q.stem)).toEqual(manifest[paper].map((r) => questions.get(r.id)?.stem));
    expect(JSON.stringify(open.questions)).not.toMatch(/"explanation"|"answer"/);
    expect(Date.parse(open.deadline) - Date.parse(open.startedAt)).toBe(90 * 60 * 1000);
    let expected = 0;
    for (const [i, ref] of manifest[paper].entries()) {
      if (![0, 40, 41].includes(i)) continue;
      const keys = questions.get(ref.id)!.answer;
      const selected = paper === "m2" && i === 41 ? keys.slice(0, 1) : keys;
      const saved = await data(mock, "u1", { action: "save", id, expected, position: i + 1, selected }, peek.csrfToken);
      expected = saved.answerRevision;
    }
    const closed = await data(mock, "u1", { action: "submit", id, expected }, peek.csrfToken);
    expect(closed).toMatchObject({ validity: "valid", scoreUnits: paper === "m1" ? 11 : 7 });
    if (paper === "m2") mockHistoryId = id;
  }
}, 300000);

it("L20702-PERSIST preserves full-course snapshots across reopen and rejects replacing them with the sample", async () => {
  expect(mockHistoryId).toBeTruthy();
  await f.pg.close();
  f = await fixture(directory, false);
  await seedAdpFdeCourse(f.pg, "u1", "manager");
  await expect(seedAdpFdeSample(f.pg, "u1", "manager")).rejects.toThrow("FRESH_FIXTURE_DATABASE");
  const existing = await data(mock + "&session=" + mockHistoryId);
  expect(existing.snapshot).toMatchObject({ validity: "valid", blueprintRevision: 2, scoreUnits: 7 });
  expect((await request(mock + "&session=" + mockHistoryId, "u2")).status).toBe(403);
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_mock_attempts")).rows).toEqual([{ n: 2 }]);
});
