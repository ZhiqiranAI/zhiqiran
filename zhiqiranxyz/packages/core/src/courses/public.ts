import { z } from "zod";
// Deliberately independent of the restricted course document contract.
const text = z.string().trim().min(1).max(2000);
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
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
      })
      .nullable(),
  }),
);
export type PublicCourseDTO = z.infer<typeof publicCatalogSchema>[number];
