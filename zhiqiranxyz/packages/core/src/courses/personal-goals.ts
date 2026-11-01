import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  text = (n: number) => z.string().max(n),
  required = (n: number) => text(n).refine((v) => v.trim().length > 0);
export const goalProfileSchema = z.strictObject({
  objective: required(2000),
  minutesPerWeek: z.number().int().min(0).max(10080).nullable(),
  scenario: text(2000),
  audience: text(1000),
  deliverable: text(2000),
  criteria: text(2000),
  timeNotes: text(2000),
});
export const manualBaselineSchema = z
  .strictObject({
    prompt: required(4000),
    state: z.enum(["completed", "unable", "incomplete"]),
    work: text(20000),
    elapsedMinutes: z.number().int().min(0).max(10080).nullable(),
    allowedTools: required(2000),
    usedTools: text(2000),
    attested: z.literal(true),
  })
  .superRefine((v, c) => {
    if (
      v.state === "completed" &&
      (!v.work.trim() || v.elapsedMinutes === null)
    )
      c.addIssue({ code: "custom", message: "完成自述需保留原始文本和耗时" });
  });
const requestId = z.string().uuid(),
  expectedRevision = z.number().int().positive();
export const personalGoalCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create"),
    requestId,
    profile: goalProfileSchema,
    enrollmentId: id.nullable(),
  }),
  z.strictObject({
    action: z.literal("update"),
    requestId,
    goalId: id,
    expectedRevision,
    profile: goalProfileSchema,
    enrollmentId: id.nullable(),
  }),
  z.strictObject({
    action: z.literal("baseline"),
    requestId,
    goalId: id,
    expectedRevision,
    entry: manualBaselineSchema,
  }),
]);
export type GoalProfile = z.infer<typeof goalProfileSchema>;
export type ManualBaseline = {
  id: string;
  seq: number;
  goalRevision: number;
  goalSnapshot: GoalProfile & { enrollmentId: string | null };
  prompt: string;
  state: "completed" | "unable" | "incomplete";
  work: string;
  elapsedMinutes: number | null;
  allowedTools: string;
  usedTools: string;
  entryMethod: "self_reported_manual";
  createdAt: string;
};
export type PersonalGoal = {
  id: string;
  revision: number;
  enrollmentId: string | null;
  objective: string;
  profile: GoalProfile | null;
  baselineCount: number;
};
export type GoalIndex = {
  userId: string;
  goals: PersonalGoal[];
  nextCursor: string | null;
  courses: { enrollmentId: string; subjectId: string; title: string }[];
};
export type GoalDetail = PersonalGoal & {
  baselines: ManualBaseline[];
  nextBefore: number | null;
};

export type GoalExport = {
  plans: PersonalGoal[];
  baselines: (ManualBaseline & { goalId: string })[];
};
