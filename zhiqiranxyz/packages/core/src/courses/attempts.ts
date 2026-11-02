import { z } from "zod";
export const FILE_LIMIT = 20 * 1024 * 1024;
export const SUBMISSION_LIMIT = 100 * 1024 * 1024;
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const uuid = z.string().uuid();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const evidenceLink = z.strictObject({
  url: z
    .string()
    .max(2000)
    .refine((value) => {
      try {
        const u = new URL(value);
        return (
          u.protocol === "https:" &&
          !u.username &&
          !u.password &&
          !/^(localhost|127\.|0\.|\[|.*\.local$)/i.test(u.hostname)
        );
      } catch {
        return false;
      }
    }),
  description: z.string().trim().min(1).max(1000),
});
export const assistanceSchema = z.strictObject({
  aiUsed: z.boolean(),
  toolsUsed: z.string().max(2000),
  helpNotes: z.string().max(2000),
  elapsedMinutes: z.number().int().min(0).max(10080).nullable(),
  sourceKind: z.enum([
    "own_work",
    "tool_output",
    "teacher_example",
    "independent_retest",
  ]),
});
export const fileMetadata = z.strictObject({
  name: z
    .string()
    .min(1)
    .max(160)
    .refine(
      (v) =>
        !/[\/\\\x00-\x1f\x7f]/.test(v) &&
        !v.startsWith(".") &&
        !v.endsWith(".") &&
        v === v.trim(),
    ),
  size: z.number().int().min(1).max(FILE_LIMIT),
  sha256: digest,
});
const base = {
  requestId: uuid,
  expectedRevision: z.number().int().nonnegative(),
};
export const attemptCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create_personal"),
    requestId: uuid,
    goalId: id,
    instructions: z.string().trim().min(1).max(2000),
    requirements: z.string().trim().min(1).max(2000),
    rubric: z.string().trim().min(1).max(2000),
    allowedAssistance: z.string().trim().min(1).max(2000),
  }),
  z.strictObject({
    action: z.literal("create"),
    requestId: uuid,
    goalId: id,
    enrollmentId: id,
    subjectId: id,
    taskId: id,
    graphFingerprint: digest,
  }),
  z.strictObject({
    action: z.literal("save"),
    ...base,
    text: z.string().max(20000),
    links: z.array(evidenceLink).max(10),
    assistance: assistanceSchema,
  }),
  z.strictObject({ action: z.literal("reserve"), ...base, file: fileMetadata }),
  z.strictObject({ action: z.literal("remove"), ...base, fileId: uuid }),
  z.strictObject({ action: z.literal("reset"), ...base, fileId: uuid }),
  z.strictObject({
    action: z.literal("migrate"),
    ...base,
    targetFingerprint: digest,
    confirm: z.literal("MIGRATE_OWN_DRAFT"),
  }),
  z.strictObject({
    action: z.literal("reference"),
    ...base,
    sourceAttemptId: uuid.nullable(),
    confirm: z.literal("REFERENCE_OWN_EVIDENCE"),
  }),
  z.strictObject({
    action: z.literal("submit"),
    ...base,
    confirm: z.literal("SUBMIT_ORIGINAL_EVIDENCE"),
  }),
]);
export type AttemptCommand = z.infer<typeof attemptCommand>;
export type Assistance = z.infer<typeof assistanceSchema>;
export type AttemptFile = z.infer<typeof fileMetadata> & {
  id: string;
  state: "pending" | "uploading" | "ready" | "failed" | "removed";
  mime: string;
};
export type AttemptSnapshot = {
  goal: { id: string; revision: number; objective: string };
  task: {
    id: string;
    title: string;
    kind: "submission" | "rule" | "mentor";
    criterion: string;
  };
  instructions: string;
  requirements: string;
  rubric: string;
  allowedAssistance: string;
  graphFingerprint: string | null;
  offlineFingerprint?: string;
  offline?: { classId: string; sessionId: string; lessonId: string };
  materialDigests: { id: string; digest: string }[];
};
export type AttemptView = {
  id: string;
  goalId: string;
  subjectId: string | null;
  enrollmentId: string | null;
  taskId: string | null;
  revision: number;
  state: "draft" | "submitted";
  snapshot: AttemptSnapshot | null;
  snapshotRestricted: boolean;
  held?: boolean;
  conditionsChanged?: boolean;
  migrationFingerprint?: string | null;
  migrationRule?: import("./reviews").ReviewStatus["rule"];
  migrationTarget?: Omit<AttemptSnapshot, "goal"> | null;
  migratedFrom?: string | null;
  referenceAttemptId?: string | null;
  mode?: "personal" | "self_paced_online" | "offline_cohort";
  canWrite: boolean;
  text: string;
  links: z.infer<typeof evidenceLink>[];
  assistance: Assistance;
  files: AttemptFile[];
  createdAt: string;
  submittedAt: string | null;
  evidenceDigest: string | null;
  review?: import("./reviews").ReviewStatus;
  decision:
    | "not_submitted"
    | "submitted"
    | "pending_rule"
    | "pending_submission"
    | "pending_mentor"
    | "passed"
    | "failed"
    | "mentor_confirmed"
    | "rejected";
};
export type AttemptAck = {
  attemptId: string;
  revision: number;
  state: "draft" | "submitted";
  fileId?: string;
  evidenceDigest?: string;
  replayed?: boolean;
};
export const EMPTY_ASSISTANCE: Assistance = {
  aiUsed: false,
  toolsUsed: "",
  helpNotes: "",
  elapsedMinutes: null,
  sourceKind: "own_work",
};
