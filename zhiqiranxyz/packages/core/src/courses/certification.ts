import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9.-]{0,127}$/);
const pointId = z.string().regex(/^kp\.[a-z][a-z0-9-]{1,60}$/);
const label = z.string().trim().min(1).max(180);
const resource = z.strictObject({ lessonId: id, stepId: id, blockId: id, taskId: id });
export const certificationSpecification = z.strictObject({
  schema: z.literal(1),
  certificationId: id,
  subjectId: id,
  revision: z.number().int().positive(),
  outlineVersion: z.string().regex(/^\d+\.\d+$/),
  source: z.strictObject({
    url: z.url({ protocol: /^https$/ }),
    pageUpdatedOn: z.iso.date(),
    reviewedOn: z.iso.date(),
  }),
  exam: z.strictObject({
    mode: id, language: z.string().min(2).max(24),
    minutes: z.number().int().positive(), singleChoice: z.number().int().positive(),
    multipleChoice: z.number().int().positive(), passScore: z.number().int().positive(),
    maxScore: z.number().int().positive(), multipleChoiceScoring: z.literal("all-or-nothing"),
    officialPerItemScores: z.null(),
  }),
  domains: z.array(z.strictObject({ id, label, weight: z.number().int().min(1).max(100) })).min(1).max(20),
  points: z.array(z.strictObject({
    id: pointId, domain: id, label,
    requires: z.array(pointId).max(64), resources: z.array(resource).min(1).max(64),
  })).min(1).max(500),
});
