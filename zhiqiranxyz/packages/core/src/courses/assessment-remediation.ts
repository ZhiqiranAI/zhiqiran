import { z } from "zod";
import { retestTimeFields } from "./reviews";

const uuid = z.uuid();
const pointId = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,127}$/);
const identity = { planId: uuid, expectedRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) };
export const assessmentRemediationCommand = z.union([
  z.strictObject({
    action: z.literal("confirm"), planId: uuid, sourceId: uuid, pointId,
    goal: z.union([z.strictObject({ id: pointId }), z.strictObject({ objective: z.string().trim().min(1).max(2000) })]),
    ...retestTimeFields,
  }),
  z.strictObject({ action: z.literal("decline"), planId: uuid, sourceId: uuid, pointId }),
  z.strictObject({ action: z.literal("replan"), sourceId: uuid, ...identity, ...retestTimeFields }),
  z.strictObject({ action: z.enum(["postpone","resume"]), ...identity, ...retestTimeFields }),
  z.strictObject({ action: z.enum(["pause","cancel","start"]), ...identity }),
]);
export const assessmentSourceId = uuid;

export type AssessmentPlan = {
  id: string;
  source: { kind: "assessment"; id: string };
  pointId: string;
  goalId: string | null;
  revision: number;
  state: "scheduled" | "paused" | "replan_pending" | "cancelled" | "declined" | "due" | "recorded";
  dueAt: string | null;
  timezone: string | null;
  result: { sessionId: string; seen: number; startedAt: string; completedAt: string | null;
    intervalSeconds: number | null; score: number | null } | null;
};
export type AssessmentSuggestions = {
  source: AssessmentPlan["source"];
  enrollmentId: string;
  goals: { id: string; objective: string }[];
  plans: AssessmentPlan[];
  suggestions: {
    pointId: string; label: string; wrong: number; blank: number; available: number; unseen: number;
    resources: { lessonId: string; stepId: string | null; stepTitle: string | null;
      videoStartMs: number | null; videoEndMs: number | null }[];
  }[];
};
