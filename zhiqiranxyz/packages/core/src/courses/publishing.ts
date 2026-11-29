import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const note = z.string().trim().min(1).max(2000);
export const publishPlanSchema = z
  .strictObject({
    target: z.enum(["trial", "formal"]),
    releaseScope: z.enum([
      "L2-self-paced-online",
      "L2-private-online-trial",
      "L1-offline-teaching",
    ]),
    offeringIds: z.array(id).min(1).max(50),
    trialUsers: z
      .array(
        z.strictObject({ userId: id, surface: z.enum(["learner", "teacher"]) }),
      )
      .max(100),
    trialUntil: z.iso.datetime(),
    artifacts: z
      .array(
        z.strictObject({
          assetId: id,
          nodeId: id,
          audience: z.enum(["learner", "teacher"]),
          purpose: z.enum(["download", "play"]),
          offeringId: id.nullable(),
          release: z.enum(["lesson", "manual_stage"]),
          stageKey: id.optional(),
          required: z.boolean(),
        }),
      )
      .max(300),
  })
  .superRefine((plan, ctx) => {
    if (
      plan.releaseScope === "L2-private-online-trial" &&
      plan.target !== "trial"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["releaseScope"],
        message: "Private online scope requires a trial",
      });
    }
    if (
      new Set(plan.offeringIds).size !== plan.offeringIds.length ||
      new Set(plan.trialUsers.map((u) => u.userId + ":" + u.surface)).size !==
        plan.trialUsers.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Duplicate offering or audience",
      });
    if (plan.target === "trial" && !plan.trialUsers.length)
      ctx.addIssue({
        code: "custom",
        message: "Trial requires an explicit audience",
      });
    if (plan.target === "formal" && plan.trialUsers.length)
      ctx.addIssue({
        code: "custom",
        message: "Formal audience comes from existing entitlements",
      });
  });
export const publicationActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("prepare"),
    expectedDraftDigest: digest,
    expectedCurrentDigest: note,
    plan: publishPlanSchema,
  }),
  z.strictObject({
    action: z.literal("review"),
    candidateId: id,
    candidateDigest: digest,
    kind: z.enum(["content", "safety", "teaching"]),
    approved: z.boolean(),
    evidence: note,
  }),
  z.strictObject({
    action: z.literal("artifact-review"),
    candidateId: id,
    candidateDigest: digest,
    targetId: id,
    fingerprint: digest,
    approved: z.boolean(),
    evidence: note,
  }),
  z.strictObject({
    action: z.literal("publish"),
    candidateId: id,
    candidateDigest: digest,
    publishNonce: id,
    expectedDraftDigest: digest,
    expectedCurrentDigest: note,
    expectedReviewRevision: z.number().int().min(0),
  }),
]);
export type PublishPlan = z.infer<typeof publishPlanSchema>;
export type PublicationAction = z.infer<typeof publicationActionSchema>;
export type PublishTarget = {
  id: string;
  assetId: string;
  bindingId: string;
  nodeId: string;
  lessonId: string;
  fileSha256: string;
  conditionDigest: string;
  approvalNonce: string;
  fingerprint: string;
  audience: "learner" | "teacher";
  purpose: "download" | "play";
  required: boolean;
  reuse: boolean;
  approved: boolean;
};
export type PublishCandidate = {
  id: string;
  subjectId: string;
  candidateDigest: string;
  publishNonce: string;
  draftDigest: string;
  baseDigest: string;
  state: "prepared" | "published" | "stale";
  reviewRevision: number;
  plan: PublishPlan;
  targets: PublishTarget[];
  reviews: {
    kind: string;
    approved: boolean;
    evidence: string;
    reviewer: string;
  }[];
  formalAdmitted: boolean;
};
export type PublicationContext = {
  subjectId: string;
  currentDigest: string;
  siteState: "draft" | "trial" | "formal";
  capabilities: string[];
  canPrepare: boolean;
  offerings: { id: string; mode: string }[];
  assets: {
    id: string;
    mime: string;
    classification: string;
    sha256: string;
  }[];
  candidates: PublishCandidate[];
};
