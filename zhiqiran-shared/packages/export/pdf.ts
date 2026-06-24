import type { ExportManifest } from "./manifest";

export interface PdfExportDescriptor {
  format: "pdf";
  title: string;
  fileName: string;
  metadata: Record<string, unknown>;
}

export function createPdfExportDescriptor(
  manifest: ExportManifest,
): PdfExportDescriptor {
  return {
    format: "pdf",
    title: manifest.title,
    fileName: `${manifest.title.trim().replace(/\s+/g, "-").toLowerCase() || "export"}.pdf`,
    metadata: manifest.metadata,
  };
}
