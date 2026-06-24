import { describe, expect, it } from "vitest";

import { createDocxExportDescriptor } from "../docx";
import { createExportManifest } from "../manifest";
import { renderMarkdownDocument } from "../markdown";
import { createPdfExportDescriptor } from "../pdf";

describe("@zhiqiran/export", () => {
  it("creates export manifest and descriptors", () => {
    const manifest = createExportManifest({
      title: "Weekly Report",
      format: "pdf",
      shareCode: "abc123",
      shareSite: "notebook",
    });

    expect(manifest.shareSite).toBe("notebook");
    expect(createPdfExportDescriptor(manifest).fileName).toBe("weekly-report.pdf");
    expect(createDocxExportDescriptor({ ...manifest, format: "docx" }).fileName).toBe(
      "weekly-report.docx",
    );
  });

  it("renders markdown document", () => {
    const manifest = createExportManifest({
      title: "Summary",
      format: "markdown",
    });

    expect(
      renderMarkdownDocument({
        manifest,
        body: "content",
      }),
    ).toContain("# Summary");
  });
});
