import { createHash } from "node:crypto";
import { addAbortSignal, Readable } from "node:stream";
import {
  FILE_LIMIT,
  fileMetadata,
} from "../../../../packages/core/src/courses/attempts";
import { DataError } from "./platform/database.server";
import { validateDocx } from "./document-converter.server";
const textExtensions = new Set([
  "txt",
  "md",
  "csv",
  "json",
  "py",
  "js",
  "ts",
  "tsx",
  "jsx",
  "java",
  "c",
  "cpp",
  "h",
  "go",
  "rs",
  "sql",
  "sh",
  "html",
  "css",
]);
export function checkFileMetadata(input: unknown) {
  const parsed = fileMetadata.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_ATTEMPT");
  const ext = parsed.data.name.split(".").pop()!.toLowerCase();
  if (
    !textExtensions.has(ext) &&
    !["pdf", "docx", "png", "jpg", "jpeg"].includes(ext)
  )
    throw new DataError("INVALID_ATTEMPT");
  return parsed.data;
}
export function validateAttemptBytes(input: unknown, bytes: Buffer) {
  const m = checkFileMetadata(input),
    ext = m.name.split(".").pop()!.toLowerCase();
  if (
    bytes.length !== m.size ||
    bytes.length > FILE_LIMIT ||
    createHash("sha256").update(bytes).digest("hex") !== m.sha256
  )
    throw new DataError("INVALID_ATTEMPT");
  try {
    if (textExtensions.has(ext)) {
      const s = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s)) throw Error();
      if (ext === "json") JSON.parse(s);
    } else if (ext === "pdf") {
      if (
        !bytes
          .subarray(0, 8)
          .toString("ascii")
          .match(/^%PDF-1\.[0-9]/) ||
        !bytes.subarray(-1024).includes(Buffer.from("%%EOF"))
      )
        throw Error();
    } else if (ext === "docx") validateDocx(bytes, FILE_LIMIT);
    else if (ext === "png") {
      if (
        bytes.length < 33 ||
        bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
        bytes.toString("ascii", 12, 16) !== "IHDR" ||
        bytes.readUInt32BE(16) < 1 ||
        bytes.readUInt32BE(20) < 1
      )
        throw Error();
    } else if (
      bytes.length < 4 ||
      bytes[0] !== 255 ||
      bytes[1] !== 216 ||
      bytes[2] !== 255 ||
      bytes.at(-2) !== 255 ||
      bytes.at(-1) !== 217
    )
      throw Error();
  } catch {
    throw new DataError("INVALID_ATTEMPT");
  }
  return m;
}
export async function boundedBytes(
  input: ReadableStream<Uint8Array> | Readable | null,
  limit = FILE_LIMIT,
  signal?: AbortSignal,
): Promise<Buffer> {
  if (!input) throw new DataError("INVALID_ATTEMPT");
  const stream =
    input instanceof Readable ? input : Readable.fromWeb(input as never);
  if (signal) addAbortSignal(signal,stream);
  const chunks: Buffer[] = [];
  let n = 0;
  for await (const c of stream) {
    const b = Buffer.from(c);
    n += b.length;
    if (n > limit) {
      stream.destroy();
      throw new DataError("INVALID_ATTEMPT");
    }
    chunks.push(b);
  }
  return Buffer.concat(chunks, n);
}
