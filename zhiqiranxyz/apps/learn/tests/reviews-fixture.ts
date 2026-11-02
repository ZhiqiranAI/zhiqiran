import { randomUUID } from "node:crypto";
import { fixture, reset, person } from "./platform-fixture";
import { seedStudy, manifestFor, studyContext } from "./study-fixture";
import { createStudy } from "../src/server/study.server";
import { createPrerequisites } from "../src/server/prerequisites.server";
import { prerequisiteGraphSchema } from "../../../packages/core/src/courses/prerequisites";
import graphInput from "../content/fixtures/study-media/prerequisites.json";
import { createAttempts } from "../src/server/attempts.server";
import { createReviews } from "../src/server/reviews.server";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
export async function seedReviews(
  f: Awaited<ReturnType<typeof fixture>>,
  directory: string,
) {
  await reset(f.pg);
  const seed = await seedStudy(f),
    study = createStudy(
      async () => f.db,
      async () => seed.objects,
    );
  for (const kind of ["text", "video", "mixed"] as const) {
    const a = await study.admin(person("manager"), "study"),
      l = a.lessons.find((l) => l.lessonId === "study." + kind)!;
    await study.save(person("manager"), "study", {
      lessonId: l.lessonId,
      expectedRevision: l.revision,
      expectedLessonDigest: l.lessonDigest,
      requestId: randomUUID(),
      manifest: manifestFor(kind),
    });
  }
  const pre = createPrerequisites(async () => f.db),
    a = await pre.admin(person("manager"), "study"),
    graph = prerequisiteGraphSchema.parse(structuredClone(graphInput));
  graph.tasks.forEach((t) => {
    t.requires = [];
    t.entryLessonId = "study.text";
    t.requiredBlockIds = ["study.text.body"];
  });
  graph.lessonGates = [];
  await pre.save(person("manager"), "study", {
    requestId: randomUUID(),
    expectedRevision: a.offerings[0].revision,
    expectedSourceDigest: a.sourceDigest,
    graph,
  });
  const objects = fixtureDeliveryObjects(directory),
    attempts = createAttempts(
      async () => f.db,
      async () => objects,
    ),
    reviews = createReviews(
      async () => f.db,
      async () => objects,
    );
  async function start(task = "study.mentor") {
    const v = await pre.view(person(), "study", studyContext);
    return (
      await attempts.command(person(), null, {
        action: "create",
        requestId: randomUUID(),
        goalId: "g1",
        enrollmentId: "study-u1",
        subjectId: "study",
        taskId: task,
        graphFingerprint: v.fingerprint,
      })
    ).attemptId;
  }
  async function submit(id: string, text = "本人核对完成，保存原始事实") {
    let a = await attempts.read(person(), id);
    await attempts.command(person(), id, {
      action: "save",
      requestId: randomUUID(),
      expectedRevision: a.revision,
      text,
      links: [],
      assistance: { ...EMPTY_ASSISTANCE, elapsedMinutes: 12, toolsUsed: "无" },
    });
    a = await attempts.read(person(), id);
    return attempts.command(person(), id, {
      action: "submit",
      requestId: randomUUID(),
      expectedRevision: a.revision,
      confirm: "SUBMIT_ORIGINAL_EVIDENCE",
    });
  }
  async function decision(
    id: string,
    user = "teacher",
    extra: Record<string, unknown> = {},
  ) {
    const a = await reviews.read(person(user), id);
    return {
      requestId: randomUUID(),
      expectedRevision: a.revision,
      assignmentRevision: a.assignmentRevision,
      result:
        a.requiredKind === "rule"
          ? "passed"
          : a.requiredKind === "submission"
            ? "submitted"
            : "mentor_confirmed",
      publicFeedback: "已依据提交原件核对关键事实。",
      internalNote: "内部复核提示，仅分配导师可见",
      reason: "按当前固定标准核对",
      evidenceRefs: [
        { kind: "text", start: 0, end: Array.from(a.text).length },
      ],
      supersedesId: a.headId,
      confirm: "CONFIRM_EVIDENCE_BASED_REVIEW",
      ...extra,
    };
  }
  return { objects, attempts, reviews, pre, start, submit, decision };
}
