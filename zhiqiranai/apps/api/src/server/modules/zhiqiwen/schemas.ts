import { z } from "zod";

export const zhiqiwenUploadedImageSchema = z.object({
  fileAssetId: z.string().min(1),
  url: z.string().url(),
});

export const zhiqiwenAskStreamRequestSchema = z.object({
  sessionId: z.string().uuid().nullable().optional(),
  taskType: z.enum([
    "modern_reading",
    "classical_chinese",
    "essay_coaching",
    "language_training",
  ]),
  question: z.string().trim().min(1),
  sourceText: z.string().trim().optional(),
  images: z.array(zhiqiwenUploadedImageSchema).default([]),
  options: z
    .object({
      audience: z.enum(["student", "parent", "teacher"]).optional(),
      needStandardAnswer: z.boolean().optional(),
      needCitations: z.boolean().optional(),
      needSummary: z.boolean().optional(),
    })
    .default({}),
  clientRequestId: z.string().trim().optional(),
});

export type ZhiqiwenAskStreamRequest = z.infer<
  typeof zhiqiwenAskStreamRequestSchema
>;
