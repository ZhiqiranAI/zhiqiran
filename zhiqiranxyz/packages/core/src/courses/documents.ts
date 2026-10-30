import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
export const documentRequestSchema = z.strictObject({
  subjectId: id,
  nodeId: id,
  kind: z.enum(["slides_pdf", "guide_pdf", "template_docx", "handout_pdf"]),
  blockIds: z
    .array(id)
    .min(1)
    .max(30)
    .refine((v) => new Set(v).size === v.length),
});
export type DocumentRequest = z.infer<typeof documentRequestSchema>;
export type DocumentModel = {
  version: 1;
  subjectId: string;
  nodeId: string;
  lessonId: string;
  title: string;
  kind: DocumentRequest["kind"];
  audience: "learner" | "teacher";
  sections: {
    id: string;
    title: string;
    markdown: string;
    digest: string;
    release: string;
    stageKey: string | null;
  }[];
};
export type DocumentPreparation = {
  id: string;
  objectKey: string;
  assetId: string;
  mime: string;
  model: DocumentModel;
  recipeDigest: string;
};
