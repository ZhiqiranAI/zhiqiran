import { z } from "zod";

export const zhiqishuUploadedImageSchema = z.object({
  fileAssetId: z.string().min(1),
  url: z.string().url(),
  originalFilename: z.string().min(1).optional(),
  mimeType: z.string().min(1).optional(),
  fileSize: z.number().positive().optional(),
});

export const zhiqishuAskStreamRequestSchema = z.object({
  sessionId: z.string().uuid().nullable().optional(),
  question: z.string().trim().min(1),
  mode: z.enum(["text_plus", "animation"]).default("text_plus"),
  subject: z.literal("math").default("math"),
  features: z.array(z.string().trim().min(1)).default([]),
  images: z.array(zhiqishuUploadedImageSchema).default([]),
  clientRequestId: z.string().trim().optional(),
});

export type ZhiqishuAskStreamRequest = z.infer<
  typeof zhiqishuAskStreamRequestSchema
>;
