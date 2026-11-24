import { z } from "zod";
// Deliberately independent of the restricted course document contract.
const text = z.string().trim().min(1).max(2000);
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const learnId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
export const publicCatalogSchema = z.array(
  z.strictObject({
    id,
    title: text,
    introduction: text,
    objectives: z.array(text).min(1),
    audience: text,
    prerequisites: text,
    state: z.literal("preparing"),
    synthetic: z.boolean(),
    preview: z
      .strictObject({
        id,
        title: text,
        paragraphs: z.array(text).min(1),
        publication: z.literal("approved_public"),
        approvalRef: text,
        learnLesson: z
          .strictObject({
            courseId: learnId,
            lessonId: learnId,
            approvalRef: text,
          })
          .optional(),
      })
      .nullable(),
  }),
);
export type PublicCourseDTO = z.infer<typeof publicCatalogSchema>[number];
