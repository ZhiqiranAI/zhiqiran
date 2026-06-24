import type { ExportManifest } from "./manifest";

export interface DocxExportDescriptor {
  format: "docx";
  title: string;
  fileName: string;
  metadata: Record<string, unknown>;
}

export function createDocxExportDescriptor(
  manifest: ExportManifest,
): DocxExportDescriptor {
  return {
    format: "docx",
    title: manifest.title,
    fileName: `${manifest.title.trim().replace(/\s+/g, "-").toLowerCase() || "export"}.docx`,
    metadata: manifest.metadata,
  };
}
