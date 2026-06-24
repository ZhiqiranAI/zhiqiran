import type { ExportManifest } from "./manifest";

export function renderMarkdownDocument(input: {
  manifest: ExportManifest;
  body: string;
}) {
  const title = input.manifest.title.trim();
  const body = input.body.trim();

  return `# ${title}\n\n${body}\n`;
}
