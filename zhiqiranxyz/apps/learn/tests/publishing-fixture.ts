import { randomUUID } from "node:crypto";
import {
  classroomContext,
  classroomCommand,
} from "../src/server/classroom.server";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import type { Course } from "@zhiqiranxyz/core/courses";
import type {
  PublishPlan,
  PublishCandidate,
} from "@zhiqiranxyz/core/courses/publishing";
import type { SqlConnection } from "../src/server/platform/database.server";
import { fixture, person, reset } from "./platform-fixture";
import { importCourse } from "../src/server/courses.server";
import {
  publicationAction,
  publicationContext,
  candidatePreview,
} from "../src/server/publishing.server";
export type Store = Awaited<ReturnType<typeof fixture>>;
export type PublishingPort = {
  pg: SqlConnection & {exec(sql: string): Promise<unknown>}; db: Store["db"];
};
export const sha = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
export async function setupPublishing(f: Store) {
  await reset(f.pg);
  return seedPublishing(f);
}
export async function seedPublishing(f: PublishingPort, input?: { key: string; bytes: Buffer }) {
  const course: Course = JSON.parse(
    await readFile(
      new URL("../content/fixtures/sample-inquiry.json", import.meta.url),
      "utf8",
    ),
  );
  // One real text-only synthetic lesson; no fake media completes a publish gate.
  course.lessons = [course.lessons[0]];
  course.nodes = [course.nodes[0]];
  course.editorialState = "review_ready";
  await f.pg.exec(
    "INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false)",
  );
  const draft = await importCourse(f.db, person("manager"), course, null);
  await f.pg.exec(`
   INSERT INTO learn_accounts(user_id) VALUES('reviewer'),('publisher');
   INSERT INTO learn_offerings VALUES('publish-offline','sample-inquiry','offline_cohort');
   INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES('publish-class','sample-inquiry','publish-offline','2099-01-01');
   INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('publish-class','u1','2099-01-01'),('publish-class','u2','2099-01-01');
   INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES('publish-e1','u1','sample-inquiry','publish-offline','offline_cohort','publish-class','2099-01-01'),('publish-e2','u2','sample-inquiry','publish-offline','offline_cohort','publish-class','2099-01-01');
   INSERT INTO learn_subject_grants VALUES('teacher','sample-inquiry','teacher','read',false,'2099-01-01');
   INSERT INTO learn_trial_test_accounts VALUES('u1','2099-01-01',false),('teacher','2099-01-01',false);
   INSERT INTO learn_publish_grants SELECT 'reviewer','sample-inquiry',cap,'2099-01-01',false FROM unnest(ARRAY['content_review','safety_review','teaching_review','artifact_review']) cap;
   INSERT INTO learn_publish_grants VALUES('publisher','sample-inquiry','publish','2099-01-01',false);
  `);
  const bytes = input?.bytes ?? await readFile(
    new URL("../content/fixtures/publishing/input.txt", import.meta.url),
  );
  const fileSha = sha(bytes);
  const key = input?.key ?? "learn/local/publish-input";
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($3,'course','sample-inquiry',$1,$2,'ready')",
    [fileSha, bytes.length, key],
  );
  await f.pg.query(
    "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('publish-input','sample-inquiry',$2,$1,'text/plain','learner')",
    [fileSha,key],
  );
  const plan: PublishPlan = {
    target: "trial",
    releaseScope: "L1-offline-teaching",
    offeringIds: ["publish-offline"],
    trialUsers: [
      { userId: "u1", surface: "learner" },
      { userId: "teacher", surface: "teacher" },
    ],
    trialUntil: "2098-01-01T00:00:00Z",
    artifacts: [
      {
        assetId: "publish-input",
        nodeId: course.nodes[0].id,
        audience: "learner",
        purpose: "download",
        offeringId: "publish-offline",
        release: "lesson",
        required: true,
      },
    ],
  };
  return { course, draft, plan, fileSha };
}
export const context = {
  kind: "cohort",
  enrollmentId: "publish-e1",
  classId: "publish-class",
  teachingSessionId: "publish-session",
} as const;
export async function prepare(f: PublishingPort, plan: PublishPlan) {
  const draft = await f.pg.query<{ draft_digest: string }>(
    "SELECT draft_digest FROM learn_subject_drafts WHERE subject_id='sample-inquiry'",
  );
  const ctx = await publicationContext(
    f.db,
    person("manager"),
    "sample-inquiry",
  );
  const result = (await publicationAction(
    f.db,
    person("manager"),
    "sample-inquiry",
    {
      action: "prepare",
      expectedDraftDigest: draft.rows[0].draft_digest,
      expectedCurrentDigest: ctx.currentDigest,
      plan,
    },
  )) as { candidateId: string };
  return (
    await publicationContext(f.db, person("reviewer"), "sample-inquiry")
  ).candidates.find((c) => c.id === result.candidateId)!;
}
export async function approve(
  f: PublishingPort,
  candidate: PublishCandidate,
  artifacts = true,
  teaching = false,
) {
  await candidatePreview(
    f.db,
    person("reviewer"),
    "sample-inquiry",
    candidate.id,
    candidate.candidateDigest,
    "management",
  );
  for (const kind of ["content", "safety", ...(teaching ? ["teaching"] : [])])
    await publicationAction(f.db, person("reviewer"), "sample-inquiry", {
      action: "review",
      candidateId: candidate.id,
      candidateDigest: candidate.candidateDigest,
      kind,
      approved: true,
      evidence: "LOCAL_SYNTHETIC_REVIEW_ONLY",
    });
  if (artifacts)
    for (const target of candidate.targets)
      await publicationAction(f.db, person("reviewer"), "sample-inquiry", {
        action: "artifact-review",
        candidateId: candidate.id,
        candidateDigest: candidate.candidateDigest,
        targetId: target.id,
        fingerprint: target.fingerprint,
        approved: true,
        evidence: "LOCAL_FIXED_BYTES_INSPECTED:" + target.fileSha256,
      });
  return (
    await publicationContext(f.db, person("reviewer"), "sample-inquiry")
  ).candidates.find((c) => c.id === candidate.id)!;
}
export const publish = async (f: PublishingPort, c: PublishCandidate) => {
  const result = await publicationAction(
    f.db,
    person("publisher"),
    "sample-inquiry",
    {
      action: "publish",
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      publishNonce: c.publishNonce,
      expectedDraftDigest: c.draftDigest,
      expectedCurrentDigest: c.baseDigest,
      expectedReviewRevision: c.reviewRevision,
    },
  );
  if (!("currentDigest" in result)) throw new Error("PUBLISH_DID_NOT_COMMIT");
  return result;
};

// A new file/visibility policy retires classroom delivery independently of file review.
// Tests must explicitly confirm the current initial list through the real teacher command.
export async function confirmInitial(f: PublishingPort) {
  await f.pg.exec(
    "INSERT INTO learn_class_teachers VALUES('publish-class','teacher','2099-01-01',false) ON CONFLICT(class_id,user_id) DO NOTHING",
  );
  const c = await classroomContext(f.db, person("teacher"), "publish-class");
  return classroomCommand(f.db, person("teacher"), "publish-class", {
    action: "open_initial",
    sessionId: "publish-session",
    requestId: randomUUID(),
    expectedRevision: c.revision,
    expectedPolicy: c.policyFingerprint,
  });
}
