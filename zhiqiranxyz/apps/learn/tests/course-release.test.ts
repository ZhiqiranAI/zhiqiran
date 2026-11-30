import { createHash, randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Course } from "@zhiqiranxyz/core/courses";
import type {
  PublishCandidate,
  PublishPlan,
} from "@zhiqiranxyz/core/courses/publishing";
import { reviewPolicy } from "../../../packages/core/src/courses/reviews";
import type { OnlineCoursePage } from "../src/online-course";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import { compileMarkdownCourse } from "../scripts/markdown-course";
import { createFileSecurityArchive } from "../scripts/security-archive.mjs";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { createRetestWorker } from "../src/server/retest-worker.server";
import { fixture, reset } from "./platform-fixture";

const root = resolve("content/fixtures");
const origin = "http://127.0.0.1:3020";
const subject = "prompt-basics";
const offering = "prompt-basics.online";
const first = "prompt-basics.what-is-a-prompt";
const second = "prompt-basics.model-demo";
const third = "prompt-basics.rewrite-a-prompt";
const taskUrl = (id: string) => "/api/personal/attempts/" + id;
const lessonPath = (id: string) => "/courses/" + subject + "/lessons/" + id;
const editor = "manager",
  reviewer = "fixture-reviewer",
  publisher = "fixture-publisher";
const learner = "fixture-other",
  unpaid = "fixture-learner",
  mentor = "teacher";
const managerPath = "/api/manage/courses";
const publicationPath = managerPath + "/" + subject + "/publication";
const authority = createFixtureAuthority();
const login = (id: string) => "zr_xyz_session=" + authority.login(id);
const cookies = new Map(
  [editor, reviewer, publisher, learner, unpaid, mentor].map((id) => [
    id,
    login(id),
  ]),
);
let f: Awaited<ReturnType<typeof fixture>>;
let directory: string;
let manuscript: string;
let fileBytes: Buffer;
const db = (role: string, mode: "fixture" | "real" = "fixture") =>
  createDatabase(
    {
      transaction: (work) =>
        f.pg.transaction(async (connection) => {
          await connection.exec("SET LOCAL ROLE " + role);
          return work(connection as SqlConnection);
        }),
      ...(mode === "real" && {
        securityArchive: createFileSecurityArchive(join(directory, "archive")),
      }),
    },
    mode,
  );
const web = db("learn_web_runtime");
const config = readConfig({ LEARN_TEST_CHECKOUT: "1" });
let runtime = createRuntime(config, authority, fetch, async () => web);
const hash = (value: Buffer) =>
  createHash("sha256").update(value).digest("hex");

beforeEach(async () => {
  runtime = createRuntime(config, authority, fetch, async () => web);
  const artifacts = resolve(".artifacts");
  await mkdir(artifacts, { recursive: true });
  directory = await mkdtemp(join(artifacts, "course-release-"));
  manuscript = join(directory, "manuscript");
  await cp(join(root, subject), manuscript, { recursive: true });
  for (const [slug, task] of [
    ["what-is-a-prompt", "study.rule"],
    ["model-demo", "study.mentor"],
  ]) {
    const path = join(manuscript, "lessons", slug + ".md");
    const source = await readFile(path, "utf8");
    await writeFile(
      path,
      source.replace(/\nformat: [^\n]+/, "$&\ntaskId: " + task),
    );
  }
  f = await fixture(join(directory, "db"));
  await reset(f.pg);
  for (const name of [
    "048-retire-offline-teaching.sql",
    "049-online-retirement-fence.sql",
    "050-online-course-reader.sql",
    "051-course-test-orders.sql",
    "052-course-test-payments.sql",
    "053-course-payment-reconciliation.sql",
    "054-markdown-course-release.sql",
    "055-i01-private-online-trial.sql",
    "056-i02-development-trial.sql",
    "057-p01-private-markdown.sql",
  ])
    await f.pg.exec(await readFile(resolve("db/initialization", name), "utf8"));
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime",
  );
  await f.pg.exec(
    await readFile(resolve("db/initialization/permissions.sql"), "utf8"),
  );
  await f.pg.exec(`
    INSERT INTO learn_accounts(user_id) VALUES ('fixture-other'),('fixture-learner'),('fixture-reviewer'),('fixture-publisher');
    INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false);
  `);
  fileBytes = await readFile(join(root, "file-review/source.pdf"));
}, 20000);

afterEach(async () => {
  await f?.pg.close();
});

async function request(
  path: string,
  user?: string,
  body?: object,
  init: RequestInit = {},
) {
  const headers = new Headers(init.headers);
  if (user) headers.set("Cookie", cookies.get(user) ?? user);
  if (body) {
    const session = await runtime.api(
      new Request(origin + "/api/auth/session", { headers }),
    );
    headers.set("Origin", origin);
    headers.set("Content-Type", "application/json");
    headers.set("X-CSRF-Token", (await session.json()).data.csrfToken);
  }
  const result = await runtime.api(
    new Request(origin + path, {
      ...init,
      headers,
      method: body ? "POST" : init.method,
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
  expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  return result;
}

async function json(path: string, user?: string, body?: object, status = 200) {
  const response = await request(path, user, body);
  const payload = await response.json();
  expect(
    response.status,
    path + " " + JSON.stringify(payload.error ?? {}),
  ).toBe(status);
  return payload.data;
}

async function compile() {
  const course = await compileMarkdownCourse(
    manuscript,
    join(root, "study-media/prerequisites.json"),
  );
  course.editorialState = "review_ready";
  return course;
}

const plan: PublishPlan = {
  target: "formal",
  releaseScope: "L2-self-paced-online",
  offeringIds: [offering],
  trialUsers: [],
  trialUntil: "2098-01-01T00:00:00Z",
  artifacts: [
    {
      assetId: "prompt-basics.original",
      nodeId: third + ".node",
      audience: "learner",
      purpose: "download",
      offeringId: offering,
      release: "lesson",
      required: true,
    },
  ],
};

function command(candidate: PublishCandidate) {
  return {
    action: "publish",
    candidateId: candidate.id,
    candidateDigest: candidate.candidateDigest,
    publishNonce: candidate.publishNonce,
    expectedDraftDigest: candidate.draftDigest,
    expectedCurrentDigest: candidate.baseDigest,
    expectedReviewRevision: candidate.reviewRevision,
  };
}

async function prepare(expectedDraftDigest: string, course: Course) {
  const current = await json(publicationPath, editor);
  const { candidateId, candidateDigest } = await json(publicationPath, editor, {
    action: "prepare",
    expectedDraftDigest,
    expectedCurrentDigest: current.currentDigest,
    plan,
  });
  const preview =
    publicationPath +
    "?" +
    new URLSearchParams({ candidateId, candidateDigest, view: "management" });
  await json(preview, unpaid, undefined, 403);
  expect((await json(preview, reviewer)).course.markdownSource).toEqual(
    course.markdownSource,
  );
  const findCandidate = async (): Promise<PublishCandidate> =>
    (await json(publicationPath, publisher)).candidates.find(
      (item: PublishCandidate) => item.id === candidateId,
    );
  await json(publicationPath, publisher, command(await findCandidate()), 409);
  for (const kind of ["content", "safety", "teaching"])
    await json(publicationPath, reviewer, {
      action: "review",
      candidateId,
      candidateDigest,
      kind,
      approved: true,
      evidence: "合成样课本地核对",
    });
  const target = await findCandidate();
  for (const entry of target.targets.filter((item) => !item.approved))
    await json(publicationPath, reviewer, {
      action: "artifact-review",
      candidateId,
      candidateDigest,
      targetId: entry.id,
      fingerprint: entry.fingerprint,
      approved: true,
      evidence: "合成媒体或原件本地复核",
    });
  // The fixture owner records an admission for this exact nonce and digest.
  await f.pg.query(
    `INSERT INTO learn_publish_formal_admissions VALUES(
    $1,$2,$3,'L2-self-paced-online','fixture','fixture','fixture','fixture',$4,'2099-01-01',false)`,
    [candidateId, candidateDigest, target.publishNonce, publisher],
  );
  return findCandidate();
}

async function seedResources(course: Course) {
  await f.pg.exec(`
    INSERT INTO learn_offerings VALUES('prompt-basics.online','prompt-basics','self_paced_online');
    INSERT INTO learn_course_sales VALUES('prompt-basics',1990,'CNY',true,1);
    INSERT INTO learn_publish_grants SELECT 'fixture-reviewer','prompt-basics',cap,'2099-01-01',false
      FROM unnest(ARRAY['content_review','safety_review','teaching_review','artifact_review']) cap;
    INSERT INTO learn_publish_grants VALUES('fixture-publisher','prompt-basics','publish','2099-01-01',false);
  `);
  for (const asset of course.markdownSource!.media) {
    const key = "learn/" + subject + "/" + asset.file;
    await f.pg.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready')",
      [key, subject, asset.sha256, asset.size],
    );
    await f.pg.query(
      `INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,play_ready,classification)
      VALUES($1,$2,$3,$4,$5,$6,'learner')`,
      [
        asset.id,
        subject,
        key,
        asset.sha256,
        asset.mime,
        asset.durationMs !== null,
      ],
    );
    await f.pg.query("SELECT learn_register_study_media($1,$2,$3)", [
      asset.id,
      asset.sha256,
      asset.durationMs,
    ]);
  }
  const key = "learn/local/review/source.pdf";
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready')",
    [key, subject, hash(fileBytes), fileBytes.length],
  );
  await f.pg.query(
    `INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification)
    VALUES('prompt-basics.original',$1,$2,$3,'application/pdf','learner')`,
    [subject, key, hash(fileBytes)],
  );
  const policies = reviewPolicy
    .array()
    .parse(
      JSON.parse(
        await readFile(join(root, "study-media/review-policies.json"), "utf8"),
      ),
    );
  for (const item of policies.filter(
    (policy) => policy.subjectId === "study",
  )) {
    const policy = { ...item, subjectId: subject, offeringId: offering };
    if (policy.kind === "mentor") {
      policy.mentorId = mentor;
      policy.supervisorId = editor;
    }
    await f.pg.query(
      "INSERT INTO learn_review_policies VALUES($1,$2,$3,$4,1,$5::jsonb)",
      [policy.id, subject, offering, policy.taskId, JSON.stringify(policy)],
    );
  }
}

async function buy() {
  const path = "/api/courses/" + subject + "/checkout";
  const { checkout } = await json(path + "?lessonId=" + second, learner);
  const { order } = await json(
    path,
    learner,
    { lessonId: second, quote: checkout.quote },
    201,
  );
  expect(
    await json(
      "/api/orders/" + order.orderNo + "/confirm-payment",
      learner,
      {},
    ),
  ).toMatchObject({ status: "paid", returnPath: lessonPath(second) });
  return order.orderNo as string;
}

it("L20803-COURSE-RELEASE publishes, revises, learns and exports the same synthetic course through current APIs", async () => {
  const original = await compile();
  const draft = await json(managerPath, editor, {
    course: original,
    expectedDigest: null,
  });
  await seedResources(original);
  await json("/api" + lessonPath(third), undefined, undefined, 404);
  const v1 = await prepare(draft.draftDigest, original);
  const real = createRuntime(config, authority, fetch, async () =>
    db("learn_web_runtime", "real"),
  );
  const session = await json("/api/auth/session", publisher);
  const rejected = await real.api(
    new Request(origin + publicationPath, {
      method: "POST",
      headers: {
        cookie: cookies.get(publisher)!,
        origin,
        "Content-Type": "application/json",
        "X-CSRF-Token": session.csrfToken,
      },
      body: JSON.stringify(command(v1)),
    }),
  );
  expect(rejected.status).toBe(409);
  await json(publicationPath, publisher, command(v1));
  const orderNo = await buy();

  const lesson = "/api" + lessonPath(third);
  for (const user of [undefined, unpaid, learner]) {
    expect(await json(lesson, user)).toMatchObject({
      state: "ready",
      lesson: { id: third },
    });
  }
  const before = await json(lesson, learner);
  const enrollmentId = before.continuationEnrollmentId;
  const continuation =
    "/api/learner/courses/" +
    subject +
    "/continuation?enrollmentId=" +
    enrollmentId;
  const saved = await json(continuation, learner, {
    action: "save",
    requestId: randomUUID(),
    lessonId: third,
    readingBlockId: third + ".body",
    positionMs: null,
    preparation: "drafting",
    draft: "同一组会议记录（本地测试）",
    expectedRevision: 0,
    expectedSessionRevision: 0,
    fingerprint: before.lesson.study.fingerprint,
  });
  expect(saved).toMatchObject({ revision: 1 });
  const file = before.downloads.items[0];
  const download =
    "/api/learner/assets/" +
    file.assetId +
    "/download?" +
    new URLSearchParams({
      bindingId: file.bindingId,
      context: JSON.stringify(before.downloads.context),
    });
  expect(
    Buffer.from(await (await request(download, learner)).arrayBuffer()),
  ).toEqual(fileBytes);

  const initialDatabase = join(directory, "initial-db");
  await f.pg.close();
  await cp(join(directory, "db"), initialDatabase, { recursive: true });
  f = await fixture(join(directory, "db"), false);
  const courseMd = join(manuscript, "course.md");
  await writeFile(
    courseMd,
    (await readFile(courseMd, "utf8")).replace(
      "publicLessons: [what-is-a-prompt, rewrite-a-prompt]",
      "publicLessons: [what-is-a-prompt]",
    ),
  );
  const thirdMd = join(manuscript, "lessons/rewrite-a-prompt.md");
  await writeFile(
    thirdMd,
    (await readFile(thirdMd, "utf8")) + "\n仅合成修订版可见。\n",
  );
  const revised = await compile();
  const revision = await json(managerPath, editor, {
    course: revised,
    expectedDigest: draft.draftDigest,
  });
  expect((await json(lesson)).state).toBe("ready");
  const v2 = await prepare(revision.draftDigest, revised);
  expect(
    v2.targets.find((target) => target.purpose === "download"),
  ).toMatchObject({ reuse: true, approved: true });
  await json(publicationPath, publisher, command(v2));
  for (const user of [undefined, unpaid]) {
    const locked = await json(lesson, user);
    expect(locked).toMatchObject({ state: "purchase_required" });
    expect(locked).not.toHaveProperty("lesson");
    expect(locked).not.toHaveProperty("continuationEnrollmentId");
  }
  const updated = await json(lesson, learner);
  expect(updated).toMatchObject({
    state: "ready",
    continuationEnrollmentId: enrollmentId,
  });
  expect(JSON.stringify(updated)).toContain("仅合成修订版可见。");
  const newDevice = login(learner);
  expect(
    (await json(continuation + "&lessonId=" + third, newDevice)).lessons,
  ).toMatchObject([{
    lessonId: third,
    revision: 1,
    readingBlockId: third + ".body",
    draft: "同一组会议记录（本地测试）",
  }]);
  expect(
    (await json(continuation + "&lessonId=" + second, newDevice)).lessons,
  ).toEqual([]);
  expect(await runtime.legacyCourseTarget(subject, third + ".node")).toEqual({
    href: lessonPath(third),
    missing: false,
  });
  expect(await runtime.legacyCourseTarget(subject, third + ".body")).toEqual({
    href: lessonPath(third) + "#" + third + ".body",
    missing: false,
  });
  expect(
    await runtime.legacyCourseTarget(subject, "withdrawn.node"),
  ).toMatchObject({ href: "/courses/" + subject, missing: true });
  expect(
    (await request(download, learner, undefined, { method: "HEAD" })).status,
  ).toBe(200);
  expect(
    (
      await request(download, learner, undefined, {
        headers: { Range: "bytes=0-7" },
      })
    ).status,
  ).toBe(206);
  expect((await request(download, unpaid)).status).toBe(403);

  const broken = structuredClone(revised);
  broken.lessons[2].blocks.find((block) => block.kind === "text")!.markdown +=
    "\n不应发布的失败修订。";
  const invalid = await json(managerPath, editor, {
    course: broken,
    expectedDigest: revision.draftDigest,
  });
  const v3 = await prepare(invalid.draftDigest, broken);
  await json(publicationPath, publisher, {
    ...command(v3),
    expectedReviewRevision: v3.reviewRevision + 1,
  }, 409);
  expect((await json(publicationPath, editor)).currentDigest).toBe(
    v2.candidateDigest,
  );
  expect(await json(lesson, learner)).toEqual(updated);
  expect(
    (await request(download, learner, undefined, { method: "HEAD" })).status,
  ).toBe(200);

  const practice = await completeCourse(updated, enrollmentId);
  const receipt = {
    subject,
    offering,
    orderNo,
    enrollmentId,
    first,
    second,
    third,
    database: join(directory, "db"),
    initialDatabase,
    revisions: {
      initial: v1.candidateDigest,
      current: v2.candidateDigest,
      refused: v3.candidateDigest,
    },
    download,
    practice,
  };
  const path = join(directory, "receipt.json");
  await writeFile(path, JSON.stringify(receipt, null, 2) + "\n");
  const output = process.env.LEARN_FIRST_BATCH_EVIDENCE;
  if (output)
    await writeFile(
      join(output, "course-release-fixture.json"),
      JSON.stringify(
        {
          verificationId: process.env.LEARN_VERIFICATION_ID,
          receipt: path,
          ...receipt,
        },
        null,
        2,
      ) + "\n",
    );
  console.log("Course release fixture evidence " + path);
}, 45000);

type LessonWithTasks = Extract<OnlineCoursePage, { entitled: boolean }>;

async function completeCourse(lesson: LessonWithTasks, enrollmentId: string) {
  // The sample keeps its original submission task. The fixture also uses the
  // existing rule and mentor tasks with their original dependency sequence.
  const goalId = "prompt-basics.fixture-goal";
  await f.pg.query(
    "INSERT INTO learn_goals(id,user_id,objective,enrollment_id) VALUES($1,$2,'练习核对提示词（测试）',$3)",
    [goalId, learner, enrollmentId],
  );
  async function attempt(
    entry: LessonWithTasks,
    taskId: string,
    text: string,
    isRetest = false,
  ) {
    const task = entry.tasks?.find((item) => item.id === taskId);
    if (!task) throw new Error("Missing visible task " + taskId);
    const endpoint = new URL(task.url, origin).searchParams.get("task")!;
    await json(endpoint, unpaid, undefined, 403);
    const contract = await json(endpoint, learner);
    const { attemptId } = await json("/api/personal/attempts", learner, {
      action: "create",
      requestId: randomUUID(),
      goalId,
      enrollmentId,
      subjectId: subject,
      taskId,
      graphFingerprint: contract.graphFingerprint,
    });
    const p = taskUrl(attemptId);
    const before = await json(p, learner);
    const saved = await json(p, learner, {
      action: "save",
      requestId: randomUUID(),
      expectedRevision: before.revision,
      text,
      links: [],
      assistance: {
        ...EMPTY_ASSISTANCE,
        elapsedMinutes: 12,
        toolsUsed: "无",
        ...(isRetest ? { sourceKind: "independent_retest" } : {}),
      },
    });
    await json(p, learner, {
      action: "submit",
      requestId: randomUUID(),
      expectedRevision: saved.revision,
      confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    });
    return attemptId as string;
  }
  const text =
    "我记录了同一组输入、原始输出和改写后的输出，逐项核对约束与证据，核对完成。\n需要人工复核遗漏的日期。";
  const submitted = await attempt(lesson, "study.submit", text);
  expect(
    (await json(taskUrl(submitted) + "/feedback", learner)).currentResult,
  ).toBe("submitted");
  const rule = await attempt(
    await json("/api" + lessonPath(first), learner),
    "study.rule",
    text,
  );
  expect((await json(taskUrl(rule) + "/feedback", learner)).currentResult).toBe(
    "passed",
  );
  const started = "2026-11-24T08:00:00Z";
  await f.pg.query("UPDATE learn_review_clock SET fixture_now=$1", [started]);
  const entry = await json("/api" + lessonPath(second), learner);
  const originalAttempt = await attempt(entry, "study.mentor", text);
  const feedback = taskUrl(originalAttempt) + "/feedback";
  async function mentorReview(attemptId: string) {
    const mentorPath = "/api/mentor/reviews/" + attemptId;
    const detail = await json(mentorPath, mentor);
    await json(mentorPath, unpaid, undefined, 403);
    await json(mentorPath, mentor, {
      requestId: randomUUID(),
      expectedRevision: detail.revision,
      assignmentRevision: detail.assignmentRevision,
      result: "mentor_confirmed",
      publicFeedback: "已用相同输入核对约束（测试）。",
      internalNote: "仅导师可见的测试备注",
      reason: "依据原始输出核对",
      evidenceRefs: [{ kind: "text", start: 0, end: 11 }],
      supersedesId: detail.headId,
      confirm: "CONFIRM_EVIDENCE_BASED_REVIEW",
    });
  }
  await mentorReview(originalAttempt);
  const review = await json(feedback, learner);
  expect(review).toMatchObject({
    currentResult: "mentor_confirmed",
    firstRetest: { state: "ready" },
  });
  expect(JSON.stringify(review)).not.toContain("仅导师可见的测试备注");
  await json(feedback, learner, {
    confirm: "CONFIRM_FIRST_RETEST",
    reviewId: review.headId,
    reviewRevision: review.revision,
  });
  const pending = (await json(feedback, learner)).retestSchedule;
  const dueAt = "2026-11-24T08:10:00Z";
  const schedule = await json(feedback, learner, {
    confirm: "UPDATE_FIRST_RETEST",
    planId: pending.planId,
    expectedRevision: pending.revision,
    action: "schedule",
    reviewId: pending.reviewId,
    reviewRevision: pending.reviewRevision,
    variant: "用另一组客户调查记录重复比较原版和修改版",
    assistance: "independent",
    dueAt,
    timezone: "UTC",
  });
  await f.pg.query("UPDATE learn_review_clock SET fixture_now=$1", [dueAt]);
  const worker = createRetestWorker(async () => db("learn_worker_runtime"));
  const job = await worker.claim();
  expect(job?.planId).toBe(schedule.planId);
  expect(await worker.deliver(job!)).toBe(true);
  const retest = await attempt(
    entry,
    "study.mentor",
    "用另一组客户调查记录验证约束，已记录两版输出，确认仍须人工核对遗漏。",
    true,
  );
  await mentorReview(retest);
  await json(feedback, learner, {
    confirm: "RECORD_PRACTICE_EVIDENCE",
    kind: "retest",
    targetAttemptId: retest,
    planRevision: schedule.revision,
  });
  expect((await json(feedback, learner)).retestTodo?.state).toBe("recorded");
  const comparison = await json(
    taskUrl(originalAttempt) + "?evidence=1",
    learner,
  );
  expect(comparison.practice).toMatchObject([
    {
      kind: "retest",
      state: "available",
      attemptId: retest,
      feedback: [{ method: "mentor", result: "mentor_confirmed" }],
    },
  ]);
  const archive = await request(
    "/api/account/export?attemptId=" + originalAttempt,
    learner,
  );
  expect(archive.status).toBe(200);
  expect(archive.headers.get("Content-Type")).toBe("application/zip");
  const bytes = Buffer.from(await archive.arrayBuffer());
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await writeFile(join(directory, "personal-evidence.zip"), bytes);
  expect(
    (await request("/api/account/export?attemptId=" + originalAttempt, unpaid))
      .status,
  ).toBe(403);
  return {
    submitted,
    rule,
    originalAttempt,
    retest,
    dueAt,
    export: "personal-evidence.zip",
  };
}

async function publishPrivateTrial(development: boolean) {
  runtime = createRuntime(config, authority, fetch, async () =>
    db("learn_web_runtime", "real"),
  );
  const course = await compile();
  const markdown = course.markdownSource!;
  if (development) {
    markdown.publicLessons = [first];
  } else {
    course.lessons = course.lessons.filter((lesson) => lesson.id === third);
    course.nodes = course.nodes.filter((node) => node.lessonId === third);
    markdown.access = "paid";
    markdown.publicLessons = [];
    markdown.media = markdown.media.filter((asset) =>
      ["poster", "caption-2", "segment-2"].some((name) => asset.id === subject + "." + name),
    );
    markdown.study = markdown.study.filter((item) => item.lessonId === third);
  }
  const graph = markdown.prerequisites!;
  graph.tasks = graph.tasks.filter((task) => task.entryLessonId === third);
  graph.lessonGates = [];
  const { draftDigest } = await json(managerPath, editor, {
    course,
    expectedDigest: null,
  });
  await seedResources(course);
  await f.pg.exec(
    "DELETE FROM learn_course_sales WHERE subject_id='prompt-basics'",
  );
  const expires = "2098-01-01T00:00:00Z";
  await f.pg.query(
    "INSERT INTO learn_trial_test_accounts VALUES ($1,$3,false),($2,$3,false)",
    [learner, mentor, expires],
  );
  const enrollmentId = "i01.sample";
  await f.pg.query(
    "INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until) VALUES($1,$2,$3,$4,'self_paced_online',$5)",
    [enrollmentId, learner, subject, offering, expires],
  );
  await f.pg.query(
    "INSERT INTO learn_i01_private_trials VALUES($1,$2,$3,$4,$5,$6)",
    [subject, offering, draftDigest, learner, mentor, expires],
  );
  const trialPlan: PublishPlan = {
    ...plan,
    target: "trial",
    releaseScope: "L2-private-online-trial",
    trialUsers: [{ userId: learner, surface: "learner" }],
    trialUntil: expires,
    artifacts: plan.artifacts.map((item) => ({ ...item, required: false })),
  };
  const publish = {
    action: "prepare",
    expectedDraftDigest: draftDigest,
    expectedCurrentDigest: "unpublished",
    plan: trialPlan,
  };
  await json(
    publicationPath,
    editor,
    {
      ...publish,
      plan: {
        ...trialPlan,
        trialUsers: [{ userId: mentor, surface: "learner" }],
      },
    },
    409,
  );
  if (development) {
    await json(publicationPath, editor, publish, 409);
    await f.pg.query(
      "INSERT INTO learn_i02_development_trials(subject_id,draft_digest,valid_until,video_until) VALUES($1,$2,$3,$3)",
      [subject, draftDigest, expires],
    );
  }
  const ids = await json(publicationPath, editor, publish);
  const { candidateId, candidateDigest } = ids;
  const preview =
    publicationPath +
    "?" +
    new URLSearchParams({ candidateId, candidateDigest, view: "management" });
  await json(preview, reviewer);
  for (const kind of ["content", "safety"])
    await json(publicationPath, reviewer, {
      action: "review",
      candidateId,
      candidateDigest,
      kind,
      approved: true,
      evidence: "验证第三节私有试用",
    });
  const getCandidate = async (): Promise<PublishCandidate> =>
    (await json(publicationPath, publisher)).candidates.find(
      (item: PublishCandidate) => item.id === candidateId,
    );
  const pending = await getCandidate();
  for (const item of pending.targets)
    await json(publicationPath, reviewer, {
      action: "artifact-review",
      candidateId,
      candidateDigest,
      targetId: item.id,
      fingerprint: item.fingerprint,
      approved: true,
      evidence: "核对素材绑定",
    });
  await json(publicationPath, publisher, command(await getCandidate()));

  return enrollmentId;
}

it("P01 private Markdown requires the exact roster, denies outsiders, and permits personal continuation", async () => {
  const trial = "p01-markdown-trial";
  const offer = trial + ".online";
  const slugs = ["check-required-fields", "check-missing-fields"];
  const people = Array.from(
    { length: 20 },
    (_, index) => "fixture-p01-" + String(index).padStart(2, "0"),
  );
  const courseDir = join(directory, trial);
  await mkdir(join(courseDir, "lessons"), { recursive: true });
  const originalCourse = await readFile(
    join(root, subject, "course.md"),
    "utf8",
  );
  await writeFile(
    join(courseDir, "course.md"),
    originalCourse
      .replace("id: prompt-basics", "id: " + trial)
      .replace("access: mixed", "access: paid")
      .replace(/^lessons: .*$/m, "lessons: [" + slugs.join(", ") + "]")
      .replace(/^publicLessons: .*$/m, "publicLessons: []"),
  );
  const text = await readFile(
    join(root, subject, "lessons/what-is-a-prompt.md"),
    "utf8",
  );
  for (const slug of slugs)
    await writeFile(
      join(courseDir, "lessons", slug + ".md"),
      text.replace("id: what-is-a-prompt", "id: " + slug),
    );
  const course = await compileMarkdownCourse(courseDir);
  course.editorialState = "review_ready";
  const { draftDigest } = await json(managerPath, editor, {
    course,
    expectedDigest: null,
  });
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await f.pg.query(
    "INSERT INTO learn_offerings VALUES($1,$2,'self_paced_online')",
    [offer, trial],
  );
  await f.pg.query(
    "INSERT INTO learn_accounts(user_id) SELECT unnest($1::text[])",
    [people],
  );
  await f.pg.query(
    "INSERT INTO learn_trial_test_accounts SELECT unnest($1::text[]),$2::timestamptz,false",
    [people, expires],
  );
  await f.pg.query(
    `INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
     SELECT u||'.study',u,$2,$3,'self_paced_online',$4::timestamptz FROM unnest($1::text[]) u`,
    [people, trial, offer, expires],
  );
  await f.pg.query(
    `INSERT INTO learn_publish_grants
     SELECT 'fixture-reviewer',$1,cap,$2::timestamptz,false
     FROM unnest(ARRAY['content_review','safety_review']) cap
     UNION ALL SELECT 'fixture-publisher',$1,'publish',$2::timestamptz,false`,
    [trial, expires],
  );
  await f.pg.query(
    `INSERT INTO learn_p01_private_trial(subject_id,offering_id,draft_digest,learner_ids,valid_until)
     VALUES($1,$2,$3,$4,$5)`,
    [trial, offer, draftDigest, people, expires],
  );
  for (const id of people) cookies.set(id, login(id));
  const publication = managerPath + "/" + trial + "/publication";
  const privatePlan: PublishPlan = {
    target: "trial",
    releaseScope: "L2-private-online-trial",
    offeringIds: [offer],
    trialUsers: people.map((userId) => ({ userId, surface: "learner" })),
    trialUntil: expires,
    artifacts: [],
  };
  const prepareTrial = {
    action: "prepare",
    expectedDraftDigest: draftDigest,
    expectedCurrentDigest: "unpublished",
    plan: privatePlan,
  };
  await json(
    publication,
    editor,
    {
      ...prepareTrial,
      plan: { ...privatePlan, trialUsers: privatePlan.trialUsers.slice(1) },
    },
    409,
  );
  await json(
    publication,
    editor,
    {
      ...prepareTrial,
      plan: {
        ...privatePlan,
        target: "formal",
        releaseScope: "L2-self-paced-online",
        trialUsers: [],
      },
    },
    409,
  );
  const { candidateId, candidateDigest } = await json(
    publication,
    editor,
    prepareTrial,
  );
  const preview =
    publication +
    "?" +
    new URLSearchParams({ candidateId, candidateDigest, view: "management" });
  await json(preview, reviewer);
  for (const kind of ["content", "safety"]) {
    await json(publication, reviewer, {
      action: "review",
      candidateId,
      candidateDigest,
      kind,
      approved: true,
      evidence: "两节私有 Markdown",
    });
  }
  const current = (await json(publication, publisher)).candidates.find(
    (item: PublishCandidate) => item.id === candidateId,
  );
  await json(publication, publisher, command(current));
  const catalog = "/api/courses/" + trial;
  const lesson = trial + "." + slugs[0];
  await json(catalog, undefined, undefined, 404);
  await json(catalog + "/lessons/" + lesson, unpaid, undefined, 404);
  const enrolled = people[0] + ".study";
  const page = await json(catalog + "/lessons/" + lesson, people[0]);
  expect(page).toMatchObject({
    state: "ready",
    continuationEnrollmentId: enrolled,
  });
  expect(page.directory.map(({ id }: { id: string }) => id)).toEqual(
    slugs.map((slug) => trial + "." + slug),
  );
  expect(
    (await json(catalog + "/lessons/" + trial + "." + slugs[1], people[19]))
      .state,
  ).toBe("ready");
  const progress =
    "/api/learner/courses/" + trial + "/continuation?enrollmentId=" + enrolled;
  await json(progress, people[19], undefined, 403);
  await json(progress, people[0], {
    action: "save",
    requestId: randomUUID(),
    lessonId: lesson,
    readingBlockId: lesson + ".body",
    positionMs: null,
    preparation: "drafting",
    draft: "仅本人可见的续学记录",
    expectedRevision: 0,
    expectedSessionRevision: 0,
    fingerprint: page.lesson.study.fingerprint,
  });
  expect((await json(progress, people[0])).lessons[0].draft).toBe(
    "仅本人可见的续学记录",
  );
  await f.pg.query(
    "UPDATE learn_trial_test_accounts SET revoked=true WHERE user_id=$1",
    [people[0]],
  );
  await json(catalog + "/lessons/" + lesson, people[0], undefined, 404);
  await json(progress, people[0], undefined, 403);
  await f.pg.exec(`
    UPDATE learn_p01_private_trial
    SET valid_from=statement_timestamp()-interval '2 hours',
        valid_until=statement_timestamp()-interval '1 hour';
  `);
  await json(catalog, people[19], undefined, 404);
});

it("I0103-PRIVATE-TRIAL admits only the named accounts and only the learner can resume", async () => {
  const enrollmentId = await publishPrivateTrial(false);
  const lesson = "/api" + lessonPath(third);
  await json(lesson, undefined, undefined, 404);
  await json(lesson, unpaid, undefined, 404);
  await json("/api" + lessonPath(first), learner, undefined, 404);
  const current = await json(lesson, learner);
  expect(current).toMatchObject({
    state: "ready",
    continuationEnrollmentId: enrollmentId,
    lesson: { id: third },
  });
  const mentorView = await json(lesson, mentor);
  expect(mentorView).toMatchObject({ state: "ready", lesson: { id: third } });
  expect(mentorView).not.toHaveProperty("continuationEnrollmentId");
  const row = await f.pg.query<{ id: string }>(
    "SELECT id FROM learn_access_bindings WHERE subject_id=$1 AND purpose='download'",
    [subject],
  );
  const download =
    "/api/learner/assets/prompt-basics.original/download?" +
    new URLSearchParams({
      bindingId: row.rows[0].id,
      context: JSON.stringify({ kind: "self_paced", enrollmentId }),
    });
  await json(download, learner, undefined, 403);
  await json(download, mentor, undefined, 403);
  const continuation =
    "/api/learner/courses/" +
    subject +
    "/continuation?enrollmentId=" +
    enrollmentId;
  const saved = await json(continuation, learner, {
    action: "save",
    requestId: randomUUID(),
    lessonId: third,
    readingBlockId: third + ".body",
    positionMs: 650,
    preparation: "drafting",
    draft: "同一组会议记录（仅试用）",
    expectedRevision: 0,
    expectedSessionRevision: 0,
    fingerprint: current.lesson.study.fingerprint,
  });
  expect(saved.revision).toBe(1);
  await json(continuation, mentor, undefined, 403);
  await f.pg.exec(
    "UPDATE learn_i01_private_trials SET valid_until=statement_timestamp()",
  );
  await json(lesson, learner, undefined, 404);
  await json(lesson, mentor, undefined, 404);
  await json(continuation, learner, undefined, 403);
}, 25000);


it("L2I0201-DEV-TRIAL opens the article and verifies the paid video and private lesson on the development reader", async () => {
  const enrollmentId = await publishPrivateTrial(true);
  const configure = (learnOrigin: string) => {
    const dev = readConfig({
      LEARN_ADAPTER_MODE: "real",
      LEARN_ORIGIN: learnOrigin,
      LEARN_AUTH_ORIGIN: "https://auth-dev.zhiqiran.xyz",
      LEARN_CSRF_SECRET: "controlled-development-trial-fixture-secret",
    });
    runtime = createRuntime(
      dev,
      authority,
      (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        return authority.transport(new URL(url.pathname, "https://fixture-auth.invalid").href, init ?? {});
      },
      async () => db("learn_web_runtime", "real"),
      undefined,
      async () => fixtureDeliveryObjects(directory),
    );
  };
  const article = "/api" + lessonPath(first);
  const video = "/api" + lessonPath(second);
  const privateLesson = "/api" + lessonPath(third);
  const devOrigin = "https://learn-dev.zhiqiran.xyz";
  configure("https://learn.zhiqiran.xyz");
  await json(article, undefined, undefined, 404);
  await json(video, learner, undefined, 404);
  configure(devOrigin);

  const guest = await json(article);
  expect(guest).toMatchObject({ state: "ready", lesson: { id: first } });
  expect(guest.directory.map((lesson: { id: string }) => lesson.id)).toEqual([first, second]);
  expect(guest.lesson.study?.video).toBeUndefined();
  expect(guest).not.toHaveProperty("downloads");
  expect(guest).not.toHaveProperty("continuationEnrollmentId");

  for (const actor of [undefined, unpaid, mentor]) {
    const locked = await json(video, actor);
    expect(locked.state).toBe("purchase_required");
    expect(locked).not.toHaveProperty("lesson");
    expect(locked).not.toHaveProperty("continuationEnrollmentId");
  }
  for (const actor of [undefined, unpaid]) await json(privateLesson, actor, undefined, 404);
  for (const actor of [learner, mentor]) expect(await json(privateLesson, actor)).toMatchObject({
    state: "ready",
    lesson: { id: third },
  });
  const entitled = await json(video, learner);
  expect(entitled).toMatchObject({ state: "ready", lesson: { id: second } });
  const { url, captionUrl } = entitled.lesson.study.video.segments[0];
  const segment = await request(url, learner, undefined, { headers: { Range: "bytes=0-7" } });
  expect(segment.status).toBe(206);
  expect(Buffer.from(await segment.arrayBuffer())).toEqual(
    (await readFile(join(root, subject, "media/segment-1.webm"))).subarray(0, 8),
  );
  const caption = await request(captionUrl, learner);
  expect(caption.status).toBe(200);
  expect(await caption.text()).toContain("WEBVTT");
  for (const actor of [undefined, unpaid, mentor]) expect((await request(url, actor)).status).toBe(403);
  await json("/api/courses/" + subject + "/checkout", learner, undefined, 404);
  await json("/api/courses/adp-fde", learner, undefined, 404);

  const context = JSON.stringify({ kind: "self_paced", enrollmentId });
  const legacy = await db("learn_web_runtime", "real").withIdentity(
    {
      userId: learner,
      sessionId: "controlled-legacy-read",
      expiresAt: "2098-01-01T00:00:00Z",
      displayName: "测试学员",
    },
    "learner",
    async (connection) => {
      const course = await connection.query<{ data: Course }>(
        "SELECT public.learn_read_current_course($1,$2) AS data", [subject, context],
      );
      const study = await connection.query<{ data: { status: string } }>(
        "SELECT public.learn_study_read($1,$2,$3) AS data", [subject, second, context],
      );
      return { course: course.rows[0].data, study: study.rows[0].data };
    },
  );
  expect(legacy.course.lessons.map((lesson) => lesson.id)).toEqual([third]);
  expect(legacy.course.markdownSource?.media.map((asset) => asset.id)).not.toContain(subject + ".segment-1");
  expect(legacy.study.status).toBe("blocked");

  await f.pg.exec("UPDATE learn_i02_development_trials SET video_until=statement_timestamp()");
  expect(await json(video, learner)).toMatchObject({ state: "purchase_required" });
  expect((await request(url, learner)).status).toBe(403);
  expect(await json(privateLesson, learner)).toMatchObject({ state: "ready" });
  await f.pg.exec("UPDATE learn_i02_development_trials SET database_name='another-database'");
  await json(article, undefined, undefined, 404);
  await json(video, learner, undefined, 404);
}, 25000);
