import { it, expect } from "vitest";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { readFile } from "node:fs/promises";
import {
  attemptCommand,
  FILE_LIMIT,
} from "../../../packages/core/src/courses/attempts";
import {
  validateAttemptBytes,
  checkFileMetadata,
  boundedBytes,
} from "../src/server/attempt-files.server";
const meta = (b: Buffer, name = "a.txt") => ({
  name,
  size: b.length,
  sha256: createHash("sha256").update(b).digest("hex"),
});
it("L20301-TYPES UTF-8 text Markdown CSV JSON and inert source bytes are bounded and preserved", () => {
  for (const [name, text] of [
    ["note.txt", "原始文字"],
    ["work.md", "# Markdown"],
    ["data.csv", "a,b\n1,2"],
    ["data.json", '{"a":1}'],
    ["example.py", 'print("never execute")'],
    ["example.html", "<script>neverExecute()</script>"],
  ]) {
    const b = Buffer.from(text);
    expect(validateAttemptBytes(meta(b, name), b).name).toBe(name);
  }
});
it.each([
  "a.exe",
  "a.zip",
  "a.svg",
  "a.docm",
  "a.doc",
  "a.env",
  "a.key",
  ".env",
  "../a.txt",
  "a/b.txt",
  "a\\b.txt",
  "a\n.txt",
  " a.txt",
  "a.txt.",
])("L20301-TYPE-DENY unsupported or unsafe filename %s is rejected", (name) => {
  expect(() =>
    checkFileMetadata({ name, size: 1, sha256: "a".repeat(64) }),
  ).toThrow("INVALID_ATTEMPT");
});
it("L20301-BYTES actual size, hash, UTF-8, NUL and JSON syntax must agree with metadata", () => {
  const valid = Buffer.from("valid");
  for (const m of [
    { ...meta(valid), size: 4 },
    { ...meta(valid), sha256: "b".repeat(64) },
  ])
    expect(() => validateAttemptBytes(m, valid)).toThrow();
  for (const [name, b] of [
    ["a.txt", Buffer.from([0xff])],
    ["a.py", Buffer.from("a\0b")],
    ["a.json", Buffer.from("{invalid}")],
  ] as const)
    expect(() => validateAttemptBytes(meta(b, name), b)).toThrow();
  expect(() =>
    checkFileMetadata({
      name: "a.txt",
      size: FILE_LIMIT + 1,
      sha256: "a".repeat(64),
    }),
  ).toThrow();
});
it("L20301-BINARY PDF PNG JPEG signatures are checked and none are rendered or executed", async () => {
  const pdf = Buffer.from("%PDF-1.7\nopaque attachment\n%%EOF");
  expect(() => validateAttemptBytes(meta(pdf, "a.pdf"), pdf)).not.toThrow();
  for (const ext of ["pdf", "png", "jpg"]) {
    const b = Buffer.from("not this type");
    expect(() => validateAttemptBytes(meta(b, "wrong." + ext), b)).toThrow();
  }
  const png = await readFile(
    new URL("../content/fixtures/study-media/poster.png", import.meta.url),
  );
  expect(() =>
    validateAttemptBytes(meta(png, "poster.png"), png),
  ).not.toThrow();
  const jpg = Buffer.from([255, 216, 255, 224, 0, 0, 255, 217]);
  expect(() => validateAttemptBytes(meta(jpg, "image.jpg"), jpg)).not.toThrow();
});
it("L20301-DOCX-BINARY DOCX signatures are checked without rendering or executing attachments", async () => {
  const docx = await readFile(
    new URL("../content/fixtures/file-review/source.docx", import.meta.url),
  );
  expect(() =>
    validateAttemptBytes(meta(docx, "safe.docx"), docx),
  ).not.toThrow();
  const invalid = Buffer.from("not a DOCX");
  expect(() => validateAttemptBytes(meta(invalid, "wrong.docx"), invalid)).toThrow();
});
it("L20301-STREAM actual chunked upload bytes exceed the limit without trusting Content-Length", async () => {
  await expect(
    boundedBytes(Readable.from([Buffer.alloc(12), Buffer.alloc(12)]), 20),
  ).rejects.toThrow();
  expect(
    (
      await boundedBytes(
        Readable.from([Buffer.alloc(10), Buffer.alloc(10)]),
        20,
      )
    ).length,
  ).toBe(20);
  await expect(boundedBytes(null)).rejects.toThrow();
});
it("L20301-LINKS annotated https links remain inert references and ownership/result fields cannot be injected", () => {
  const base = {
    action: "save",
    requestId: "2c35b614-32e8-44aa-b74b-112c212c1999",
    expectedRevision: 1,
    text: "raw",
    assistance: {
      aiUsed: false,
      toolsUsed: "无",
      helpNotes: "",
      elapsedMinutes: 1,
      sourceKind: "own_work",
    },
  };
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,x",
    "file:///etc/passwd",
    "http://example.com",
    "https://user:secret@example.com",
    "https://localhost/a",
  ])
    expect(
      attemptCommand.safeParse({
        ...base,
        links: [{ url, description: "described" }],
      }).success,
    ).toBe(false);
  expect(
    attemptCommand.safeParse({
      ...base,
      links: [{ url: "https://example.invalid/a", description: "" }],
    }).success,
  ).toBe(false);
  for (const extra of [
    { userId: "other" },
    { snapshot: {} },
    { result: "passed" },
    { evidenceId: "forged" },
  ])
    expect(
      attemptCommand.safeParse({ ...base, links: [], ...extra }).success,
    ).toBe(false);
});
