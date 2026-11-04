import { z } from "zod";
import { questionId } from "./question-bank";

const revision = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const ref = z.strictObject({ id: questionId, revision });
export const blueprintManifest = z.strictObject({
  practice: z.array(ref).length(240),
  diagnostic: z.array(ref).length(20),
  m1: z.array(ref).length(60),
  m2: z.array(ref).length(60),
});
export const blueprintCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("publish_blueprint"),
    expectedRevision: revision.nullable(),
    manifest: blueprintManifest,
  }),
  z.strictObject({ action: z.literal("retire_revision"), ref }),
  z.strictObject({ action: z.literal("correct_revision"), ref,
    correctionId: z.uuid(), reason: z.string().trim().min(1).max(1200) }),
]);
export type BlueprintManifest = z.infer<typeof blueprintManifest>;

export const mockBlueprint = {
  minutes: 90,
  scoreUnits: { single: 3, multiple: 4 },
  maxUnits: 200,
  unitsPerPoint: 2,
  multipleChoiceScoring: "all-or-nothing",
  domains: {
    "ai-foundations": [4, 2],
    "platform-boundaries": [2, 2],
    "application-building": [8, 5],
    "solution-design": [10, 5],
    "industry-delivery": [6, 3],
    operations: [6, 1],
    "responsible-ai": [4, 2],
  },
} as const;


export type QuestionImpact = {
  ref: { id: string; revision: number };
  retired: boolean;
  correction: { id: string; recordedAt: string; reviewer: string; reason: string | null; reasonDigest: string;
    impactAtCorrection: QuestionImpact["counts"] | null } | null;
  blueprints: { revision: number; pool: string }[];
  counts: { submitted: number; unsubmitted: number; practice: number; plans: number };
  attempts: { id: string; paper: string; validity: string; submitted: boolean }[];
  practice: { id: string; mode: string }[];
  plans: { id: string; state: string }[];
};
