import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);

export const downloadContextSchema = z.object({
  kind: z.literal("self_paced"),
  enrollmentId: id,
}).strict();

export type DownloadItem = {
  assetId: string;
  bindingId: string;
  title: string;
};

export type DownloadPanelData = {
  items: DownloadItem[];
  context: z.infer<typeof downloadContextSchema>;
};
