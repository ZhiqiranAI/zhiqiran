import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import { prerequisiteGraphSchema } from "../../../packages/core/src/courses/prerequisites";
import type { PracticeSession } from "../../../packages/core/src/courses/practice-session";
import { readAdpFdeCourse, seedAdpFdeCourse } from "../scripts/adp-fde-sample-fixture.mjs";
import { createAttempts } from "../src/server/attempts.server";
import { assessmentRemediation } from "../src/server/assessment-remediation.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createContinuation } from "../src/server/continuation.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { writeMockDelivery, readMockSnapshot } from "../src/server/mock-snapshot.server";
import { mockReport } from "../src/server/mock-report.server";
import { createPracticeSessions, practiceReview, readPracticeReport } from "../src/server/practice-session.server";
import { createPrerequisites } from "../src/server/prerequisites.server";
import { createRetestWorker } from "../src/server/retest-worker.server";
import { createReviews } from "../src/server/reviews.server";
import { createRuntime } from "../src/server/runtime.server";
import { studyView } from "../src/server/study.server";
import { fixture, person, reset } from "./platform-fixture";
import type { AssessmentPlan, AssessmentSuggestions } from "../../../packages/core/src/courses/assessment-remediation";

const origin = "http://127.0.0.1:3020";
const subject = "adp-fde";
const mediaLesson = "adp-fde.lesson.01-01";
const offering = "adp-fde.full";
const mentorTask = "adp-fde.branch.evaluation";
const pointId = "kp.model-basics";
const enrollment = (user: string) => offering + (user === "u1" ? ".enrollment" : ".second");
const context = (user = "u1") => ({ kind: "self_paced", enrollmentId: enrollment(user) });
const authTime = Date.UTC(2026, 10, 12);
const auth = createFixtureAuthority(() => authTime);
const cookies = Object.fromEntries(["u1", "u2", "teacher", "manager"].map((id) => [id, "zr_xyz_session=" + auth.login(id)]));
const utc = (time: number) => new Date(time).toISOString().replace(/\.\d{3}Z$/, "Z");

let dir: string;
let f: Awaited<ReturnType<typeof fixture>>;
let course: Awaited<ReturnType<typeof readAdpFdeCourse>>;
let graphFingerprint: string;
let baseTime: number;
let m1: string;
let m2: string;
let practiceId: string;
let planId: string;
const originals: string[] = [];
const db = async () => f.db;
const objects = async () => fixtureDeliveryObjects(dir);
const prerequisites = createPrerequisites(db);
const attempts = createAttempts(db, objects);
const reviews = createReviews(db, objects);
const worker = createRetestWorker(db);
const continuation = createContinuation(db);
const practice = createPracticeSessions(db);
const learner = person();
const teacher = person("teacher");
const editor = person("manager");

async function clock(at: number) {
  await f.pg.query("INSERT INTO learn_review_clock VALUES(true,$1) ON CONFLICT (id) DO UPDATE SET fixture_now=excluded.fixture_now",
    [utc(at)]);
}
function http(url: string, user: string, headers: Record<string, string> = {}, body?: BodyInit) {
  const runtime = createRuntime(readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    auth, async () => { throw Error("ADP fixture forbids outbound fetch"); }, db, undefined, objects);
  return runtime.api(new Request(new URL(url, origin), { headers: { cookie: cookies[user], ...headers },
    method: body === undefined ? "GET" : "POST", body }));
}
function view(lesson = mediaLesson, user = "u1") {
  return f.db.withIdentity(person(user), "learner", (connection) => studyView(connection, subject, lesson, context(user)));
}
beforeAll(async () => {
  vi.spyOn(Date, "now").mockReturnValue(authTime);
  const manifest = JSON.parse(await readFile(new URL(
    "../../../docs/execution/learn/L2-F07-02/attempt-01/fixture-fingerprints.json", import.meta.url), "utf8"));
  for (const [name, digest] of Object.entries(manifest)) {
    const file = await readFile(new URL("../content/fixtures/adp-fde-course/" + name, import.meta.url));
    expect(createHash("sha256").update(file).digest("hex")).toBe(digest);
  }
  dir = await mkdtemp(join(tmpdir(), "adp-fde-workflow-"));
  f = await fixture(join(dir, "db"));
  await reset(f.pg);
  course = await readAdpFdeCourse();
  await seedAdpFdeCourse(f.pg, "u1", "manager");
  baseTime = Date.parse((await f.pg.query<{ now: string }>("SELECT statement_timestamp()::text now")).rows[0].now) + 120000;
  await clock(baseTime);
  await f.pg.query(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES($1,'u2',$2,$3,'self_paced_online','2099-01-01')`, [enrollment("u2"), subject, offering]);
  await f.pg.query("INSERT INTO learn_publish_grants VALUES('teacher',$1,'artifact_review','2099-01-01',false),('manager',$1,'artifact_review','2099-01-01',false)", [subject]);
  await f.pg.query("INSERT INTO learn_people_admins VALUES('manager',$1,'2099-01-01',false)", [subject]);
  const graph = prerequisiteGraphSchema.parse(course.graph);
  graph.tasks.find((task) => task.id === mentorTask)!.kind = "mentor";
  await reviews.configure(editor, { action: "policy", requestId: randomUUID(), expectedRevision: 0, policy: {
    id: "adp-fde.fixture.mentor", subjectId: subject, offeringId: offering, taskId: mentorTask,
    title: "本地受控导师", kind: "mentor", enabled: true, rule: null, mentorId: "teacher", supervisorId: "manager",
    calendar: {
      id: "adp-fde.fixture.calendar", title: "本地受控日历", timezone: "UTC",
      days: Array.from({length: 45}, (_, i) => {
        const day = new Date(baseTime + (i - 1) * 86400000);
        return { date: day.toISOString().slice(0, 10), working: ![0, 6].includes(day.getUTCDay()) };
      }),
    },
  }});
  const admin = await prerequisites.admin(editor, subject);
  const saved = await prerequisites.save(editor, subject, {
    requestId: randomUUID(), expectedRevision: admin.offerings[0].revision, expectedSourceDigest: admin.sourceDigest, graph,
  });
  graphFingerprint = saved.fingerprint;
}, 40000);
afterAll(async () => {
  vi.restoreAllMocks();
  await f?.pg.close();
  if (dir) await rm(dir, { force: true, recursive: true });
});

async function startPractice(mode: "diagnostic" | "chapter", target: string | null) {
  return await practice(learner, subject, context(), null, { action: "start", sessionId: randomUUID(), mode, target }) as PracticeSession;
}
async function answerPractice(id: string, position: number, selected: string[]) {
  return await practice(learner, subject, context(), null, {
    action: "answer", sessionId: id, requestId: randomUUID(), position, selected,
  }) as PracticeSession;
}
const questionFor = (stem: string) => course.questions.find((q) => q.row.stem === stem)!.row;
const wrong = (stem: string) => {
  const row = questionFor(stem);
  const distractor = row.options.find((option) => !row.answer.includes(option.id));
  return distractor ? [distractor.id] : row.answer.slice(0, 1);
};
const answer = (stem: string) => questionFor(stem).answer;

// The full assessment sequence makes serial writes to the disk-backed fixture.
it("L20703-ASSESS completes diagnosis, reading, chapter practice, wrong-question review and two frozen mock reports", async () => {
  let diagnosis = await startPractice("diagnostic", null);
  expect(diagnosis.total).toBe(20);
  for (const q of diagnosis.questions) {
    diagnosis = await answerPractice(diagnosis.id, q.position, answer(q.stem));
    if (q.position < 20) expect(diagnosis.questions.every((item) => !item.response)).toBe(true);
  }
  expect(diagnosis).toMatchObject({ complete: true, score: 20 });
  const report = await readPracticeReport(f.db, learner, subject, context(), diagnosis.id);
  expect(report.points.find((p) => p.id === pointId)?.lessonIds).toContain(mediaLesson);
  expect(await view()).toMatchObject({ status: "ready", steps: expect.any(Array) });
  const coursePage = await http("/api/learner/courses/adp-fde/study/" + mediaLesson
    + "?context=" + encodeURIComponent(JSON.stringify(context())), "u1");
  expect(coursePage.status).toBe(200);
  expect(coursePage.headers.get("cache-control")).toContain("no-store");
  let chapter = await startPractice("chapter", mediaLesson);
  practiceId = chapter.id;
  const first = chapter.questions[0];
  for (const q of chapter.questions)
    chapter = await answerPractice(chapter.id, q.position, q.position === 1 ? wrong(q.stem) : answer(q.stem));
  expect(chapter).toMatchObject({ complete: true, score: 4 });
  expect(await practiceReview(f.db, learner, subject, context(), { target: pointId })).toMatchObject({
    errors: expect.arrayContaining([expect.objectContaining({ sourceId: chapter.id, position: first.position })]),
  });
  const drillId = randomUUID();
  const drillCommand = { action: "drill", sourceId: chapter.id, position: first.position, sessionId: drillId };
  expect(await practiceReview(f.db, learner, subject, context(), drillCommand))
    .toEqual(await practiceReview(f.db, learner, subject, context(), drillCommand));
  const drill = await practice(learner, subject, context(), drillId) as PracticeSession;
  expect(drill.questions.every((q) => questionFor(q.stem).pool === "practice")).toBe(true);

  for (const paper of ["m1", "m2"] as const) {
    const id = randomUUID();
    const open = await readMockSnapshot(f.db, learner, subject, context(), paper, id, 2);
    expect(open.questions).toHaveLength(60);
    expect(open.domains.map((d) => d.points)).toEqual([10, 7, 22, 25, 15, 11, 10]);
    expect(Date.parse(open.deadline!) - Date.parse(open.startedAt!)).toBe(5400000);
    expect(JSON.stringify(open.questions)).not.toMatch(/"answer"|"explanation"/);
    expect(await mockReport(f.db, learner, id, false)).not.toHaveProperty("scoreUnits");
    const q = open.questions![0];
    const response = await writeMockDelivery(f.db, learner, subject, context(), {
      action: "save", id, position: 1, expected: 0, selected: paper === "m1" ? wrong(q.stem) : answer(q.stem),
    });
    await writeMockDelivery(f.db, learner, subject, context(), { action: "submit", id, expected: response.answerRevision });
    expect(await mockReport(f.db, learner, id, false)).toMatchObject({
      validity: "valid", scoreUnits: paper === "m1" ? 0 : 3, answered: 1,
    });
    expect(await mockReport(f.db, learner, id, true)).toMatchObject({ items: expect.arrayContaining([
      expect.objectContaining({ explanation: questionFor(q.stem).explanation }),
    ]) });
    await expect(mockReport(f.db, person("u2"), id, true)).rejects.toThrow("ACCESS_DENIED");
    if (paper === "m1") m1 = id;
    else m2 = id;
  }
  const found = await assessmentRemediation(f.db, learner, m1) as AssessmentSuggestions;
  const weak = found.suggestions.find((s) => s.pointId === pointId)!;
  expect(weak).toMatchObject({ wrong: 1, resources: expect.arrayContaining([
    expect.objectContaining({ lessonId: mediaLesson }),
  ]) });
  planId = randomUUID();
  const dueAt = utc(baseTime + 600000);
  await assessmentRemediation(f.db, learner, null, {
    action: "confirm", planId, sourceId: m1, pointId, goal: { objective: "本地补弱核对模型基础" }, dueAt, timezone: "UTC",
  });
  const start = { action: "start", planId, expectedRevision: 1 };
  await expect(assessmentRemediation(f.db, learner, null, start)).rejects.toThrow("DATA_CONFLICT");
  await clock(baseTime + 601000);
  const { sessionId } = await assessmentRemediation(f.db, learner, null, start) as { sessionId: string };
  const retest = await practice(learner, subject, context(), sessionId) as PracticeSession;
  expect(retest.questions).toHaveLength(5);
  for (const q of retest.questions) {
    expect(questionFor(q.stem).pool).toBe("practice");
    await answerPractice(sessionId, q.position, answer(q.stem));
  }
  expect(await assessmentRemediation(f.db, learner, null) as AssessmentPlan[])
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: planId, state: "recorded", result: expect.objectContaining({ score: 5 }) })]));
}, 420000);

async function submit(user: string, task: string, text: string, isRetest = false) {
  const principal = person(user);
  const created = await attempts.command(principal, null, {
    action: "create", requestId: randomUUID(), goalId: user === "u1" ? "g1" : "g2",
    enrollmentId: enrollment(user), subjectId: subject, taskId: task, graphFingerprint,
  });
  const id = created.attemptId;
  const saved = await attempts.command(principal, id, {
    action: "save", requestId: randomUUID(), expectedRevision: 1, text, links: [],
    assistance: { ...EMPTY_ASSISTANCE, elapsedMinutes: 12, toolsUsed: "无",
      sourceKind: isRetest ? "independent_retest" : "own_work" },
  });
  await attempts.command(principal, id, {
    action: "submit", requestId: randomUUID(), expectedRevision: saved.revision, confirm: "SUBMIT_ORIGINAL_EVIDENCE",
  });
  return id;
}

function retestBrief(variant: "A" | "B") {
  const material = course.practice.materials.find((item) => item.file.endsWith("平行复测" + variant + "_学员材料.md"))!;
  const source = material.text;
  const inputs = source.split("## 学员可用材料")[1].split("## 要完成的任务")[0].trim();
  const rows = source.split("\n").filter((line) => line.startsWith("| RT-" + variant + "-")).slice(0, 7);
  expect(rows).toHaveLength(7);
  const fingerprint = createHash("sha256").update(source).digest("hex");
  const brief = [
    "RETEST-" + variant + " v1.1 · " + fingerprint,
    inputs,
    "| 样例 | 主体/输入 | 附加条件 |\n| --- | --- | --- |\n" + rows.join("\n"),
    "先独立记录预测，再核版本、身份、引用、拒答、人工接管及修订依据。记录帮助、暴露、执行层和间隔。真实运行待验证。",
  ].join("\n\n");
  expect(brief.length).toBeLessThanOrEqual(2000);
  return brief;
}

it("L20703-PRACTICE links six submissions, assigned mentor feedback, A/B schedules and a transfer without exposing private inputs", async () => {
  await clock(baseTime + 1200000);
  const practiceTexts = [
    "首期面向内部坐席；本人纸面基线保留缺资料判断。",
    "演示资料 D-01 v3.0 仅适用 AX-10；待核者隔离。",
    "纸面流程为先核型号和版本，再引用或转人工；真实运行待验证。",
    "正常输入核引用、缺失时拒答、冲突时按版本处理。",
    "本地纸面评测记录：先核样本和失败分布，再写修订建议。",
    "写明待约定复测时间、实际帮助及企业制度迁移的材料变化。",
  ];
  for (const [i, unit] of course.practice.units.entries()) {
    const id = await submit("u1", unit.id, practiceTexts[i]);
    if (unit.id === mentorTask) originals[0] = id;
    expect((await attempts.read(learner, id)).decision).toBe(unit.id === mentorTask ? "pending_mentor" : "submitted");
  }
  originals[1] = await submit("u2", mentorTask, "第二本地学员独立写下纸面评测边界与待验证项。");
  const plans = [];
  for (const [i, variant] of (["A", "B"] as const).entries()) {
    const user = i === 0 ? "u1" : "u2";
    const principal = person(user);
    const id = originals[i];
    await expect(reviews.read(person(user === "u1" ? "u2" : "u1"), id)).rejects.toThrow("ACCESS_DENIED");
    const assigned = await reviews.read(teacher, id);
    const command = {
      requestId: randomUUID(), expectedRevision: assigned.revision, assignmentRevision: assigned.assignmentRevision,
      result: "mentor_confirmed", publicFeedback: "本地导师核对纸面记录和修订依据。真实操作仍待验证。",
      internalNote: "仅导师可见的受控备注", reason: "按证据核对纸面评测范围",
      evidenceRefs: [{ kind: "text", start: 0, end: Array.from(assigned.text).length }],
      supersedesId: assigned.headId, confirm: "CONFIRM_EVIDENCE_BASED_REVIEW",
    };
    await expect(reviews.decide(editor, id, command)).rejects.toThrow("ACCESS_DENIED");
    await reviews.decide(teacher, id, command);
    const final = await reviews.status(principal, id);
    expect(final).toMatchObject({ currentResult: "mentor_confirmed", firstRetest: { state: "ready" } });
    expect(JSON.stringify(final)).not.toContain("仅导师可见的受控备注");
    await reviews.confirmFirstRetest(principal, id, {
      confirm: "CONFIRM_FIRST_RETEST", reviewId: final.headId, reviewRevision: final.revision,
    });
    const ready = (await reviews.status(principal, id)).retestSchedule!;
    const plan = await reviews.scheduleRetest(principal, id, {
      confirm: "UPDATE_FIRST_RETEST", action: "schedule", planId: ready.planId, expectedRevision: ready.revision,
      reviewId: ready.reviewId, reviewRevision: ready.reviewRevision, dueAt: utc(baseTime + 1800000),
      timezone: "UTC", variant: retestBrief(variant), assistance: "independent",
    });
    expect(plan.variant).toContain("RT-" + variant + "-07");
    expect(plan.variant).not.toContain("RT-" + (variant === "A" ? "B" : "A") + "-01");
    expect(await reviews.retestInbox(principal)).toEqual([]);
    plans.push({ user, variant, id, plan });
  }
  expect(await worker.claim()).toBeNull();
  await clock(baseTime + 1800001);
  expect(await worker.tick()).toBe(true);
  expect(await worker.tick()).toBe(true);
  expect(await worker.tick()).toBe(false);
  for (const { user, variant, id, plan } of plans) {
    const principal = person(user);
    const other = person(user === "u1" ? "u2" : "u1");
    expect(await reviews.retestInbox(principal)).toMatchObject([{ attemptId: id }]);
    await expect(reviews.status(other, id)).rejects.toThrow("ACCESS_DENIED");
    const target = await submit(user, mentorTask,
      "本地 " + variant + " 复测纸面结果：逐例预测，核对材料和角色，保留缺资料与越权分支。", true);
    const link = { confirm: "RECORD_PRACTICE_EVIDENCE", kind: "retest", targetAttemptId: target, planRevision: plan.revision };
    await expect(reviews.recordPracticeEvidence(other, id, link)).rejects.toThrow("ACCESS_DENIED");
    expect(await reviews.recordPracticeEvidence(principal, id, link)).toMatchObject({ attemptId: target });
    expect((await reviews.status(principal, id)).retestTodo).toMatchObject({ state: "recorded" });
  }
  const migration = await submit("u1", "adp-fde.practice.05-04",
    "本地企业制度迁移：将器具材料换为企业制度，重新核对岗位、版本、权限和拒答条件。");
  await reviews.recordPracticeEvidence(learner, originals[0], {
    confirm: "RECORD_PRACTICE_EVIDENCE", kind: "transfer", targetAttemptId: migration, planRevision: null,
  });
  const proof = await http("/api/personal/attempts/" + originals[0] + "?evidence=1", "u1");
  expect(proof.status).toBe(200);
  expect((await proof.json()).data.practice).toMatchObject([
    { kind: "retest", state: "available", conditionsChanged: false },
    { kind: "transfer", state: "available", conditionsChanged: true },
  ]);
  expect((await http("/api/personal/attempts/" + originals[0] + "?evidence=1", "u2")).status).toBe(403);
}, 150000);

it("L20703-MEDIA uses the editor to upload, independently approve, attach, replace and roll back media while preserving history", async () => {
  const base = "/api/manage/courses/" + subject + "/study";
  const mediaUrl = (id: string, part: string) => base + "?" + new URLSearchParams({ media: id, part });
  const management = async (user: string) => {
    const response = await http(base, user);
    expect(response.status).toBe(200);
    return (await response.json()).data;
  };
  const manager = await management("manager"), reviewer = await management("teacher");
  expect(manager.media).toMatchObject({ canEdit: true, canReview: true });
  expect(reviewer).toMatchObject({ lessons: [], media: { canEdit: false, canReview: true } });
  expect((await http(base, "u1")).status).toBe(403);
  const token = (user: string) => user === "teacher" ? reviewer.csrfToken : manager.csrfToken;
  async function command(body: object, user = "manager", status = 200) {
    const result = await http(base, user, { origin, "content-type": "application/json", "x-csrf-token": token(user) }, JSON.stringify(body));
    if (result.status !== status) throw Error("media command " + JSON.stringify(body) + " returned " + result.status + ": " + await result.text());
    return (await result.json()).data;
  }
  async function upload(id: string, part: string, mime: string, contents: Uint8Array<ArrayBuffer>, status = 200) {
    const result = await http(mediaUrl(id, part), "manager",
      { origin, "content-type": mime, "x-csrf-token": token("manager") }, contents);
    if (result.status !== status) throw Error("media upload " + part + " returned " + result.status + ": " + await result.text());
    return (await result.json()).data;
  }
  async function localFile(name: string) {
    return Uint8Array.from(await readFile(new URL("../content/fixtures/study-media/" + name, import.meta.url)));
  }
  const attach = (versionId: string, expectedRevision: number) => ({
    action: "attach", lessonId: mediaLesson, versionId, expectedRevision, requestId: randomUUID(),
  });
  const rollback = (targetRevision: number, expectedRevision: number) => ({
    action: "rollback", lessonId: mediaLesson, targetRevision, expectedRevision, requestId: randomUUID(),
  });
  async function stage(mode: 1 | 2) {
    const id = randomUUID();
    await command({ action: "create", lessonId: mediaLesson, versionId: id });
    await command({ action: "submit", versionId: id }, "manager", 409);
    expect((await http(mediaUrl(id, "video"), "teacher")).status).toBe(403);
    await upload(id, "video", "video/webm", Uint8Array.from(Buffer.from("plain text")), 400);
    const video = await localFile("segment-" + mode + ".webm");
    const saved = await upload(id, "video", "video/webm", video);
    expect(saved.sha256).toBe(createHash("sha256").update(video).digest("hex"));
    await upload(id, "video", "video/webm", video, 409);
    await upload(id, "caption", "text/vtt", await localFile("caption-" + mode + ".vtt"));
    await upload(id, "poster", "image/png", await localFile("poster.png"));
    await command({ action: "submit", versionId: id });
    await command(attach(id, mode - 1), "manager", 409);
    expect((await http(mediaUrl(id, "video"), "u1")).status).toBe(403);
    const preview = await http(mediaUrl(id, "video"), "teacher", { range: "bytes=0-31" });
    expect(preview.status).toBe(206);
    expect(Buffer.from(await preview.arrayBuffer())).toEqual(Buffer.from(video.slice(0, 32)));
    const review = { action: "review", versionId: id, approved: true, durationMs: 2000,
      evidence: "本地受控：核对测试视频、字幕、封面及来源。" };
    await command(review, "manager", 403);
    await command({ ...review, durationMs: 1999 }, "teacher", 400);
    await command(review, "teacher");
    await command(review, "teacher");
    return id;
  }
  const academic = async () => (await f.pg.query(`SELECT public.learn_qa_generation($1,$2) epoch,
    public.learn_prerequisite_source($2)->>'digest' academic FROM learn_subjects WHERE id=$2`,
    [enrollment("u1"), subject])).rows;
  const academicBefore = await academic();
  const original = await view();
  expect(original).toMatchObject({ status: "ready" });
  expect(original.video).toBeUndefined();
  await continuation.save(learner, subject, enrollment("u1"), {
    requestId: randomUUID(), lessonId: mediaLesson, expectedRevision: 0, fingerprint: original.fingerprint!,
    readingBlockId: original.steps![0].blockId, positionMs: null,
    draft: "保留原图文阅读位置与草稿", preparation: "drafting",
  });
  const readProgress = () => continuation.read(learner, subject, enrollment("u1"));
  const evidenceRows = () => f.pg.query("SELECT * FROM learn_practice_evidence ORDER BY 1, 2").then((result) => result.rows);
  const downloadApprovals = () => f.pg.query("SELECT * FROM learn_download_approvals ORDER BY target_id,approval_nonce").then((result) => result.rows);
  expect(await mockReport(f.db, learner, m1, false)).toMatchObject({ scoreUnits: 0 });
  const baseline = {
    first: await mockReport(f.db, learner, m1, false),
    second: await mockReport(f.db, learner, m2, false),
    chapter: await readPracticeReport(f.db, learner, subject, context(), practiceId),
    feedback: await reviews.status(learner, originals[0]),
    remediation: await assessmentRemediation(f.db, learner, null),
    progress: await readProgress(),
    evidence: await evidenceRows(),
    approvals: await downloadApprovals(),
  };
  const a = await stage(1);
  expect(await view()).toEqual(original);
  const attachA = attach(a, 0);
  expect(await command(attachA)).toMatchObject({ revision: 1, versionId: a });
  expect(await command(attachA)).toMatchObject({ revision: 1, versionId: a });
  const withA = await view();
  expect(withA).toMatchObject({ status: "ready", fingerprint: original.fingerprint,
    video: { durationMs: 2000, supplement: true, segments: expect.any(Array) } });
  expect((await readProgress()).lessons).toEqual(baseline.progress.lessons);
  expect(await mockReport(f.db, learner, m1, false)).toEqual(baseline.first);
  const urlA = withA.video!.segments[0].url;
  const responseA = await http(urlA, "u1", { range: "bytes=0-31" });
  expect(responseA.status).toBe(206);
  expect((await responseA.arrayBuffer()).byteLength).toBe(32);
  expect((await http(urlA, "u2")).status).toBe(403);
  expect((await http(withA.video!.segments[0].captionUrl, "u1")).status).toBe(200);
  expect((await http(withA.video!.poster, "u1")).status).toBe(200);
  const b = await stage(2);
  await command(attach(b, 0), "manager", 409);
  expect(await view()).toEqual(withA);
  expect(await command(attach(b, 1))).toMatchObject({ revision: 2, versionId: b });
  const urlB = (await view()).video!.segments[0].url;
  expect((await http(urlA, "u1")).status).toBe(403);
  expect((await http(withA.video!.segments[0].captionUrl, "u1")).status).toBe(403);
  expect((await http(withA.video!.poster, "u1")).status).toBe(403);
  expect(await readPracticeReport(f.db, learner, subject, context(), practiceId)).toEqual(baseline.chapter);
  const bytesB = Buffer.from(await (await http(urlB, "u1")).arrayBuffer());
  expect(createHash("sha256").update(bytesB).digest("hex")).toBe("47ec5bd4b0988b0d07a3378dff662a27a9b8f3177516edeaee2b6988f4970846");
  expect(await command(rollback(1, 2))).toMatchObject({ revision: 3, versionId: a });
  expect((await http(urlB, "u1")).status).toBe(403);
  const freshA = (await view()).video!.segments[0].url;
  expect((await http(freshA, "u1")).status).toBe(200);
  expect((await http(urlA, "u1")).status).toBe(403);
  await command({ action: "withdraw", versionId: a }, "teacher");
  expect((await http(freshA, "u1")).status).toBe(403);
  expect((await http(mediaUrl(a, "video"), "teacher")).status).toBe(403);
  expect(await view()).toEqual(original);
  await command(rollback(1, 3), "manager", 409);
  expect(await command(rollback(0, 3))).toMatchObject({ revision: 4, versionId: null });
  expect(await view()).toEqual(original);
  expect(await academic()).toEqual(academicBefore);
  expect((await management("manager")).media.history.map((item: { revision: number }) => item.revision)).toEqual([4, 3, 2, 1]);
  await command(attach(b, 4));
  const beforeReopen = await view();

  await f.pg.close();
  f = await fixture(join(dir, "db"), false);
  expect(await mockReport(f.db, learner, m1, false)).toEqual(baseline.first);
  expect(await mockReport(f.db, learner, m2, false)).toEqual(baseline.second);
  expect(await readPracticeReport(f.db, learner, subject, context(), practiceId)).toEqual(baseline.chapter);
  expect(await reviews.status(learner, originals[0])).toEqual(baseline.feedback);
  expect(await assessmentRemediation(f.db, learner, null)).toEqual(baseline.remediation);
  expect(await view()).toMatchObject({ status: "ready", steps: original.steps });
  expect(await view()).toEqual(beforeReopen);
  expect(await readProgress()).toEqual(baseline.progress);
  expect(baseline.evidence).toHaveLength(3);
  expect(await evidenceRows()).toEqual(baseline.evidence);
  expect(await downloadApprovals()).toEqual(baseline.approvals);
  expect((await management("manager")).media.history.map((item: { revision: number }) => item.revision)).toEqual([5, 4, 3, 2, 1]);
  await f.pg.query("UPDATE learn_publish_grants SET revoked=true WHERE subject_id=$1 AND user_id='teacher'", [subject]);
  expect((await http(mediaUrl(b, "video"), "teacher")).status).toBe(403);
  await command({ action: "withdraw", versionId: b }, "teacher", 403);
  expect(await academic()).toEqual(academicBefore);
  const lastUrl = (await view()).video!.segments[0].url;
  expect((await http(lastUrl, "u1")).status).toBe(200);
  await f.pg.query("UPDATE learn_enrollments SET active=false WHERE id=$1", [enrollment("u1")]);
  expect((await http(lastUrl, "u1")).status).toBe(403);
  expect(await view()).toMatchObject({ status: "blocked" });
  expect(await view(mediaLesson, "u2")).toMatchObject({ status: "ready" });
  await expect(readPracticeReport(f.db, learner, subject, context(), practiceId)).rejects.toThrow("ACCESS_DENIED");
  await expect(mockReport(f.db, learner, m1, true)).rejects.toThrow("ACCESS_DENIED");
  expect((await f.pg.query("SELECT count(*)::int n FROM learn_mock_attempts")).rows).toEqual([{ n: 2 }]);
}, 120000);
