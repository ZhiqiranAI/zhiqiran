import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  uuid = z.string().uuid();
export const reviewRule = z.strictObject({
  schema: z.literal("evidence-rule-v1"),
  textMinChars: z.number().int().min(0).max(20000),
  textIncludes: z.array(z.string().min(1).max(200)).max(20),
  fileExtensions: z
    .array(
      z.enum([
        "txt",
        "md",
        "pdf",
        "docx",
        "png",
        "jpg",
        "jpeg",
        "csv",
        "json",
        "py",
        "js",
        "ts",
        "tsx",
        "jsx",
        "java",
        "c",
        "cpp",
        "h",
        "go",
        "rs",
        "sql",
        "sh",
        "html",
        "css",
      ]),
    )
    .max(20),
  aiAllowed: z.boolean(),
  sourceKinds: z
    .array(
      z.enum([
        "own_work",
        "tool_output",
        "teacher_example",
        "independent_retest",
      ]),
    )
    .min(1)
    .max(4),
});
export const reviewCalendar = z
  .strictObject({
    id,
    title: z.string().trim().min(1).max(100),
    timezone: z.string().min(1).max(60),
    days: z
      .array(
        z.strictObject({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          working: z.boolean(),
        }),
      )
      .min(3)
      .max(730),
  })
  .superRefine((c, ctx) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: c.timezone });
    } catch {
      ctx.addIssue({ code: "custom", message: "INVALID_TIMEZONE" });
    }
    for (let i = 0; i < c.days.length; i++) {
      const d = c.days[i].date;
      const n = Date.parse(d + "T00:00:00Z");
      if (
        !Number.isFinite(n) ||
        new Date(n).toISOString().slice(0, 10) !== d ||
        (i > 0 &&
          n - Date.parse(c.days[i - 1].date + "T00:00:00Z") !== 86400000)
      )
        ctx.addIssue({
          code: "custom",
          message: "CALENDAR_MUST_COVER_CONSECUTIVE_DATES",
        });
    }
  });
export const reviewPolicy = z
  .strictObject({
    id,
    subjectId: id.nullable(),
    offeringId: id.nullable(),
    taskId: id.nullable(),
    title: z.string().trim().min(1).max(120),
    kind: z.enum(["rule", "mentor"]),
    enabled: z.boolean(),
    rule: reviewRule.nullable(),
    calendar: reviewCalendar.nullable(),
    mentorId: id.nullable(),
    supervisorId: id.nullable(),
  })
  .superRefine((p, c) => {
    if (
      (p.subjectId === null) !== (p.offeringId === null) ||
      (p.subjectId === null) !== (p.taskId === null) ||
      (p.kind === "rule" &&
        (!p.rule ||
          !p.subjectId ||
          p.calendar ||
          p.mentorId ||
          p.supervisorId)) ||
      (p.kind === "mentor" &&
        (p.rule ||
          !p.calendar ||
          !p.mentorId ||
          !p.supervisorId ||
          p.mentorId === p.supervisorId))
    )
      c.addIssue({ code: "custom", message: "INVALID_REVIEW_POLICY" });
  });
const base = {
  requestId: uuid,
  expectedRevision: z.number().int().nonnegative(),
};
export const evidenceReference = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("text"),
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
  }),
  z.strictObject({ kind: z.literal("file"), fileId: uuid }),
  z.strictObject({
    kind: z.literal("link"),
    index: z.number().int().min(0).max(9),
  }),
]);
const rawReviewAdminCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("policy"),
    ...base,
    policy: reviewPolicy,
  }),
  z.strictObject({
    action: z.literal("assign"),
    ...base,
    attemptId: uuid,
    mentorId: id,
    supervisorId: id,
    expiresAt: z.string().datetime({ offset: true }),
    calendarPolicyId: id.optional(),
    reason: z.string().trim().min(1).max(2000),
  }),
  z.strictObject({
    action: z.literal("revoke"),
    ...base,
    attemptId: uuid,
    reason: z.string().trim().min(1).max(2000),
  }),
]);
const rawReviewDecisionCommand = z.strictObject({
  requestId: uuid,
  expectedRevision: z.number().int().nonnegative(),
  assignmentRevision: z.number().int().positive(),
  result: z.enum([
    "submitted",
    "passed",
    "failed",
    "mentor_confirmed",
    "rejected",
  ]),
  publicFeedback: z.string().trim().min(1).max(6000),
  internalNote: z.string().max(6000),
  reason: z.string().trim().min(1).max(2000),
  evidenceRefs: z.array(evidenceReference).min(1).max(20),
  supersedesId: uuid.nullable(),
  confirm: z.literal("CONFIRM_EVIDENCE_BASED_REVIEW"),
});
const rawPersonalReviewRequest = z.strictObject({
  requestId: uuid,
  policyId: id,
  confirm: z.literal("REQUEST_ASSIGNED_MENTOR"),
});
export type ReviewPolicy = z.infer<typeof reviewPolicy>;
export type ReviewResult =
  | "submitted"
  | "passed"
  | "failed"
  | "mentor_confirmed"
  | "rejected";
export type ReviewFeedback = {
  id: string;
  method: "submission" | "rule" | "mentor";
  result: ReviewResult;
  publicFeedback: string;
  reason: string;
  evidenceRefs: (
    | z.infer<typeof evidenceReference>
    | { kind: "submission"; digest: string }
  )[];
  createdAt: string;
  supersedesId: string | null;
  valid: boolean;
  historicalOnly?: boolean;
  ruleReport?: { check: string; passed: boolean }[];
};
export const firstRetestConfirmation = z.strictObject({
  confirm: z.literal("CONFIRM_FIRST_RETEST"),
  reviewId: uuid,
  reviewRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});
export type FirstRetestStatus =
  | { state: "unavailable" | "needs_review" }
  | { state: "ready"; reviewId: string; reviewRevision: number }
  | { state: "confirmed"; planId: string; confirmedAt: string };

const scheduleIdentity = {
  confirm: z.literal("UPDATE_FIRST_RETEST"),
  planId: uuid,
  expectedRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
};
export const retestTimeFields = {
  dueAt: z.iso.datetime({ offset: true }).refine((value) => !value.includes(".")),
  timezone: z.string().min(1).max(100).refine((timeZone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone });
      return true;
    } catch {
      return false;
    }
  }),
};
const scheduleTime = {
  ...retestTimeFields,
  reviewId: uuid,
  reviewRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
};
export const retestScheduleCommand = z.union([
  z.strictObject({ ...scheduleIdentity, action: z.enum(["pause", "cancel"]) }),
  z.strictObject({
    ...scheduleIdentity, ...scheduleTime, action: z.enum(["resume", "postpone"]),
  }),
  z.strictObject({
    ...scheduleIdentity, ...scheduleTime, action: z.enum(["schedule", "replan"]),
    variant: z.string().trim().min(1).max(2000),
    assistance: z.enum(["independent", "original_limits"]),
  }),
]);
export type RetestSchedule = {
  planId: string;
  revision: number;
  state: "awaiting_schedule" | "scheduled" | "paused" | "replan_pending" | "cancelled";
  variant: string | null;
  assistance: "independent" | "original_limits" | null;
  dueAt: string | null;
  timezone: string | null;
  reviewId: string | null;
  reviewRevision: number | null;
  criterion: string | null;
  originalAssistance: string | null;
};

export const practiceEvidenceCommand = z.strictObject({
  confirm: z.literal("RECORD_PRACTICE_EVIDENCE"),
  targetAttemptId: uuid,
  kind: z.enum(["retest", "transfer"]),
  planRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
});
export type ReviewStatus = {
  retestTodo?: { state: "inactive" | "due" | "open" | "recorded" } | null;
  firstRetest?: FirstRetestStatus;
  retestSchedule?: RetestSchedule | null;
  rule?: z.infer<typeof reviewRule> | null;
  attemptId: string;
  revision: number;
  headId: string | null;
  requiredKind: "submission" | "rule" | "mentor";
  currentResult: ReviewResult | null;
  queue: null | {
    state: "waiting" | "escalated" | "answered" | "unassigned";
    submittedAt: string;
    dueAt: string;
    calendarTitle: string;
    timezone: string;
    workingDays: 2;
    escalatedAt: string | null;
    initialFeedbackAt: string | null;
    assignmentRevision: number;
  };
  feedback: ReviewFeedback[];
  services: {
    id: string;
    title: string;
    timezone: string;
    calendarTitle: string;
    workingDays: 2;
  }[];
};
export type ReviewQueueItem = {
  attemptId: string;
  taskId: string | null;
  subjectId: string | null;
  submittedAt: string;
  dueAt: string;
  state: string;
  revision: number;
  assignmentRevision: number;
  mentorId: string;
  supervisorId: string;
  escalatedAt: string | null;
  initialFeedbackAt: string | null;
};
export type ReviewEvidence = {
  attemptId: string;
  revision: number;
  headId: string | null;
  assignmentRevision: number;
  requiredKind: "submission" | "rule" | "mentor";
  allowedResults: ReviewResult[];
  snapshot: {
    task: { title: string; criterion: string };
    instructions: string;
    requirements: string;
    rubric: string;
    allowedAssistance: string;
  };
  text: string;
  links: { url: string; description: string }[];
  assistance: {
    aiUsed: boolean;
    toolsUsed: string;
    helpNotes: string;
    elapsedMinutes: number | null;
    sourceKind: string;
  };
  evidenceDigest: string;
  historicalOnly?: boolean;
  files: { id: string; name: string; size: number; sha256: string }[];
  rule: z.infer<typeof reviewRule> | null;
  feedback: (ReviewFeedback & { internalNote: string })[];
};
export type ReviewAdmin = {
  scopes: { id: string; title: string }[];
  personalAdministration: boolean;
  policies: { revision: number; policy: ReviewPolicy }[];
  queue: ReviewQueueItem[];
};

function hasNul(value: unknown): boolean {
  if (typeof value === "string") return value.includes("\0");
  if (Array.isArray(value)) return value.some(hasNul);
  if (value && typeof value === "object")
    return Object.values(value).some(hasNul);
  return false;
}
export const reviewAdminCommand = rawReviewAdminCommand.refine(
  (v) => !hasNul(v),
  "NUL_NOT_ALLOWED",
);
export const reviewDecisionCommand = rawReviewDecisionCommand.refine(
  (v) => !hasNul(v),
  "NUL_NOT_ALLOWED",
);
export const personalReviewRequest = rawPersonalReviewRequest.refine(
  (v) => !hasNul(v),
  "NUL_NOT_ALLOWED",
);
