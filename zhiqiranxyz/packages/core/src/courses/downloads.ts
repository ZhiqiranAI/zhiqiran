import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
export const downloadContextSchema = z.union([
  z.object({ kind: z.literal("self_paced"), enrollmentId: id }).strict(),
  z
    .object({
      kind: z.literal("cohort"),
      enrollmentId: id,
      classId: id,
      teachingSessionId: id,
    })
    .strict(),
  z.object({}).strict(),
]);
export const packageInputSchema = z
  .object({ assetId: id, bindingId: id })
  .strict();
export const packageRequestSchema = z
  .object({
    requestId: id,
    inputs: z.array(packageInputSchema).min(1).max(16),
    context: downloadContextSchema,
    delegateSeconds: z.number().int().min(1).max(900).default(600),
  })
  .strict();
export type PackageRequest = z.infer<typeof packageRequestSchema>;
export type PackageStatus = {
  id: string;
  state: "queued" | "running" | "succeeded" | "failed" | "canceled";
  canDownload: boolean;
};
export type DownloadItem = {
  assetId: string;
  bindingId: string;
  title: string;
};

export type DownloadPanelData = {
  items: DownloadItem[];
  context: z.infer<typeof downloadContextSchema>;
  csrfToken: string;
};
