import { z } from "zod";

export const generationAttemptStatusSchema = z.enum([
  "pending",
  "running",
  "succeeded",
  "failed",
  "aborted",
]);

export const validationReportStatusSchema = z.enum([
  "pending",
  "passed",
  "failed",
  "manual_review",
]);

export const validationSourceKindSchema = z.enum([
  "text",
  "vision",
  "render",
  "rule_engine",
]);

export const generationAttemptContractSchema = z.object({
  bizModule: z.string().min(1),
  ownerType: z.string().min(1),
  ownerId: z.string().uuid(),
  attemptNumber: z.number().int().positive(),
  modelKind: z.enum(["text", "vision"]),
  provider: z.string().min(1),
  modelName: z.string().min(1),
  status: generationAttemptStatusSchema,
  inputPayload: z.record(z.string(), z.unknown()).default({}),
  outputPayload: z.record(z.string(), z.unknown()).default({}),
  errorMessage: z.string().nullable().default(null),
});

export const validationReportContractSchema = z.object({
  bizModule: z.string().min(1),
  ownerType: z.string().min(1),
  ownerId: z.string().uuid(),
  sourceKind: validationSourceKindSchema,
  sourceRef: z.string().nullable().default(null),
  status: validationReportStatusSchema,
  score: z.number().min(0).max(1).nullable().default(null),
  summary: z.string().default(""),
  issues: z.array(z.record(z.string(), z.unknown())).default([]),
});
