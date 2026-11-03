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
