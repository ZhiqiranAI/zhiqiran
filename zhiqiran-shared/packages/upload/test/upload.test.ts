import { describe, expect, it } from "vitest";

import { createUploadDedupeKey, isDuplicateUploadCandidate } from "../dedupe";
import { extractFileMeta } from "../file-meta";
import { computeFileSha256 } from "../hashing";
import { inferMimeTypeFromFilename } from "../mime";

describe("@zhiqiran/upload", () => {
  it("computes sha256 and mime metadata", () => {
    const sha256 = computeFileSha256("hello world");
    const meta = extractFileMeta({
      filename: "report.md",
    });

    expect(sha256).toHaveLength(64);
    expect(meta.fileExt).toBe("md");
    expect(meta.mimeType).toBe("text/markdown");
    expect(inferMimeTypeFromFilename("report.pdf")).toBe("application/pdf");
  });

  it("builds stable dedupe keys", () => {
    const left = {
      sha256: "abc",
      fileSize: 10,
      mimeType: "text/plain",
      fileExt: "txt",
    };
    const right = {
      sha256: "ABC",
      fileSize: 10,
      mimeType: "text/plain",
      fileExt: "txt",
    };

    expect(createUploadDedupeKey(left)).toBe("abc:10:text/plain:txt");
    expect(isDuplicateUploadCandidate(left, right)).toBe(true);
  });
});
