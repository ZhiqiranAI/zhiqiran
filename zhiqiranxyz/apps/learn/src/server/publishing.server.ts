import {
  publicationIssues,
  visibleNodes,
} from "@zhiqiranxyz/core/courses/arrangement";
import { randomUUID } from "node:crypto";
import {
  publicationActionSchema,
  publishPlanSchema,
  type PublicationAction,
  type PublicationContext,
  type PublishPlan,
} from "@zhiqiranxyz/core/courses/publishing";
import { validateStudy } from "../../../../packages/core/src/courses/study";
import type { Course, LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import { parseCourse } from "./courses.server";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";

function markdownPlan(course: Course, plan: PublishPlan): PublishPlan {
  const metadata = course.markdownSource;
  if (
    !metadata ||
    (plan.target !== "formal" &&
      plan.releaseScope !== "L2-private-online-trial")
  )
    return plan;
  const offeringId = metadata.offeringId;
  if (plan.offeringIds.length !== 1 || plan.offeringIds[0] !== offeringId)
    throw new DataError("INVALID_PUBLICATION");
  const nodes = visibleNodes(course, "learner");
  const assets = metadata.media.map((asset) => ({ ...asset, ready: true }));
  const artifacts = [...plan.artifacts];
  for (const lesson of course.lessons) {
    const entries = nodes.filter((node) => node.lessonId === lesson.id);
    if (!entries.length) continue;
    const manifest = metadata.study.find(
      (item) => item.lessonId === lesson.id,
    )?.manifest;
    if (!manifest) throw new DataError("PUBLICATION_DEPENDENCY_BLOCKED");
    try {
      validateStudy(lesson, manifest, assets);
    } catch {
      throw new DataError("PUBLICATION_DEPENDENCY_BLOCKED");
    }
    for (const node of entries) {
      for (const assetId of new Set(
        manifest.video?.segments.map((segment) => segment.assetId),
      )) {
        const existing = artifacts.findIndex(
          (item) =>
            item.nodeId === node.id &&
            item.assetId === assetId &&
            item.purpose === "play" &&
            item.offeringId === offeringId,
        );
        const required = {
          assetId,
          nodeId: node.id,
          audience: "learner",
          purpose: "play",
          offeringId,
          release: "lesson",
          required: true,
        } as const;
        if (existing < 0) artifacts.push(required);
        else artifacts[existing] = required;
      }
    }
  }
  const complete = publishPlanSchema.safeParse({ ...plan, artifacts });
  if (!complete.success) throw new DataError("INVALID_PUBLICATION");
  return complete.data;
}

export async function publicationContext(
  db: LearnDatabase,
  principal: Principal,
  subjectId: string,
): Promise<PublicationContext> {
  return db.withIdentity(principal, "management", async (c) => {
    const rows = await c.query<{ data: PublicationContext }>(
      "SELECT public.learn_publication_context($1) AS data",
      [subjectId],
    );
    if (!rows.rows[0]?.data) throw new DataError("ACCESS_DENIED");
    return rows.rows[0].data;
  });
}
export async function publicationAction(
  db: LearnDatabase,
  principal: Principal,
  subjectId: string,
  input: unknown,
) {
  const parsed = publicationActionSchema.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_PUBLICATION");
  const action: PublicationAction = parsed.data;
  return db.withIdentity(principal, "management", async (c) => {
    if (action.action === "prepare") {
      // Re-validate the stored document at the trust boundary, in the same SQL
      // snapshot used to prepare the immutable candidate. No file/network I/O.
      const draft = await c.query<{ data: { payload: Course } }>(
        "SELECT public.learn_read_course_draft($1) AS data",
        [subjectId],
      );
      const course = parseCourse(draft.rows[0]?.data?.payload);
      if (
        course.lessons
          .filter((l) =>
            visibleNodes(course, "teacher").some((n) => n.lessonId === l.id),
          )
          .some(
            (l) =>
              (l.format !== "text" &&
                !l.blocks.some((b) => b.kind === "video")) ||
              (l.format === "mixed" &&
                !l.blocks.some((b) => b.kind === "text")),
          )
      )
        throw new DataError("INVALID_PUBLICATION");
      const plan = markdownPlan(course, action.plan);
      if (publicationIssues(course, plan).length)
        throw new DataError("PUBLICATION_DEPENDENCY_BLOCKED");
      const id = randomUUID(),
        nonce = randomUUID();
      const row = await c.query<{ digest: string }>(
        "SELECT public.learn_prepare_publish($1,$2,$3,$4::jsonb,$5,$6) AS digest",
        [
          subjectId,
          action.expectedDraftDigest,
          action.expectedCurrentDigest,
          JSON.stringify(plan),
          id,
          nonce,
        ],
      );
      return { candidateId: id, candidateDigest: row.rows[0].digest };
    }
    // A candidate ID cannot be moved between route subjects, even by someone
    // who holds duties in both courses. The SQL context returns no private keys.
    const scope = await c.query<{ data: PublicationContext }>(
      "SELECT public.learn_publication_context($1) AS data",
      [subjectId],
    );
    if (
      !scope.rows[0]?.data?.candidates.some(
        (candidate) => candidate.id === action.candidateId,
      )
    )
      throw new DataError("ACCESS_DENIED");
    if (action.action === "review" || action.action === "artifact-review") {
      await c.query(
        "SELECT public.learn_review_publish($1,$2,$3,$4,$5,$6,$7)",
        [
          action.candidateId,
          action.candidateDigest,
          action.action === "review" ? action.kind : "artifact",
          action.action === "artifact-review" ? action.targetId : null,
          action.action === "artifact-review" ? action.fingerprint : null,
          action.approved,
          action.evidence,
        ],
      );
      return { candidateId: action.candidateId, reviewed: true };
    }
    const row = await c.query<{
      data: {
        subjectId: string;
        currentDigest: string;
        siteState: string;
        publishNonce: string;
      };
    }>("SELECT public.learn_publish_subject($1,$2,$3,$4,$5,$6) AS data", [
      action.candidateId,
      action.candidateDigest,
      action.publishNonce,
      action.expectedDraftDigest,
      action.expectedCurrentDigest,
      action.expectedReviewRevision,
    ]);
    return row.rows[0].data;
  });
}
export async function candidatePreview(
  db: LearnDatabase,
  principal: Principal,
  subjectId: string,
  candidateId: string,
  candidateDigest: string,
  view: "management" | "learner" | "teacher",
) {
  return db.withIdentity(principal, "management", async (c) => {
    const scope = await c.query<{ data: PublicationContext }>(
      "SELECT public.learn_publication_context($1) AS data",
      [subjectId],
    );
    if (
      !scope.rows[0]?.data?.candidates.some(
        (candidate) => candidate.id === candidateId,
      )
    )
      throw new DataError("ACCESS_DENIED");
    const row = await c.query<{ data: Course }>(
      "SELECT public.learn_preview_publish_candidate($1,$2,$3) AS data",
      [candidateId, candidateDigest, view],
    );
    const course = parseCourse(row.rows[0]?.data);
    if (view === "management") return { view, course };
    const nodes = visibleNodes(course, view);
    const lessons = course.lessons
      .filter((l) => nodes.some((n) => n.lessonId === l.id))
      .map((lesson) => ({
        id: lesson.id,
        code: lesson.code,
        title: lesson.title,
        format: lesson.format,
        blocks: lesson.blocks
          .filter(
            (b) =>
              view === "teacher" ||
              (b.audience === "learner" && b.release !== "manual_stage"),
          )
          .map(({ id, title, kind, markdown }) => ({
            id,
            title,
            kind,
            markdown,
          })),
      }))
      .filter((l) => view === "teacher" || l.blocks.length);
    const dto: LearnerCourseDTO = {
      subject: course.subject,
      nodes: nodes.filter(
        (n) => !n.lessonId || lessons.some((l) => l.id === n.lessonId),
      ),
      lessons,
    };
    return { view, preview: dto };
  });
}
