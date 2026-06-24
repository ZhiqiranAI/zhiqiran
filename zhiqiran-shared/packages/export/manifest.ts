export type ExportFormat = "markdown" | "pdf" | "docx";
export type ExportShareSite = "notebook" | "zhiqishu";

export interface ExportManifestInput {
  title: string;
  format: ExportFormat;
  storagePath?: string | null;
  shareCode?: string | null;
  shareSite?: ExportShareSite;
  metadata?: Record<string, unknown>;
}

export interface ExportManifest {
  title: string;
  format: ExportFormat;
  storagePath: string | null;
  shareCode: string | null;
  shareSite: ExportShareSite | null;
  metadata: Record<string, unknown>;
}

export function createExportManifest(input: ExportManifestInput): ExportManifest {
  return {
    title: input.title.trim(),
    format: input.format,
    storagePath: input.storagePath ?? null,
    shareCode: input.shareCode ?? null,
    shareSite: input.shareSite ?? null,
    metadata: input.metadata ?? {},
  };
}
