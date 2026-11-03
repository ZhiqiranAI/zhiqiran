import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import type { Principal } from "./auth.server";
import type { createAttempts } from "./attempts.server";
import type { createLearnEvidence } from "./tool-evidence.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import { zipEntries } from "./package-worker.server";

type File = { id: string; name: string; size: number; sha256: string };
type Projection = {
  revision: number;
  record: unknown;
  files: File[];
  omittedFiles: number;
  restrictedWork: boolean;
  hasCourse: boolean;
  allowToolReferences: boolean;
};
type Entry = {
  path: string;
  bytes: Buffer;
  origin: "learn_record" | "owner_upload" | "tool_artifact";
  originalName?: string;
};
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const json = (data: unknown) =>
  Buffer.from(JSON.stringify(data, null, 2) + "\n", "utf8");
const maxUploadBytes = 100 * 1024 * 1024;
const limits = { entries: 54, dataBytes: 105 * 1024 * 1024 };

export async function ownerEvidenceExport(
  db: LearnDatabase,
  p: Principal,
  id: string,
  attempts: Pick<ReturnType<typeof createAttempts>, "download">,
  evidence: Pick<ReturnType<typeof createLearnEvidence>, "view">,
) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
    throw new DataError("INVALID_ATTEMPT");
  const project = () =>
    db.withIdentity(
      p,
      "account",
      async (c) =>
        (
          await c.query<{ data: Projection }>(
            "SELECT public.learn_owner_evidence_export($1) data",
            [id],
          )
        ).rows[0].data,
    );
  const source = await project();
  if (
    source.files.length > 50 ||
    source.files.reduce((sum, f) => sum + f.size, 0) > maxUploadBytes
  )
    throw new DataError("ATTEMPT_LIMIT");
  const entries: Entry[] = [
    { path: "record.json", bytes: json(source.record), origin: "learn_record" },
  ];
  for (const file of source.files) {
    const { file: live, bytes } = await attempts.download(p, id, file.id);
    if (
      live.id !== file.id ||
      live.name !== file.name ||
      live.sha256 !== file.sha256 ||
      live.size !== file.size ||
      bytes.length !== file.size ||
      hash(bytes) !== file.sha256
    )
      throw new DataError("DATA_CONFLICT");
    // Unique archive paths use an ordinal and a validated suffix, never a user-supplied path.
    const ext = file.name.split(".").at(-1)!.toLowerCase();
    if (!/^[a-z0-9]{1,8}$/.test(ext)) throw new DataError("INVALID_ATTEMPT");
    entries.push({
      path: "upload-" + entries.length + "." + ext,
      bytes,
      origin: "owner_upload",
      originalName: file.name,
    });
  }
  const omissions = source.hasCourse
    ? [{ category: "course_conditions", reason: "restricted_snapshot" }]
    : [];
  if (source.restrictedWork)
    omissions.push({
      category: "work",
      reason: "non_original_or_unknown_source",
    });
  if (source.omittedFiles)
    omissions.push({
      category: "uploads",
      reason: "restricted_or_unavailable:" + source.omittedFiles,
    });
  if (source.allowToolReferences) {
    const linked = await evidence.view(p, id, "export");
    for (const item of linked.items) {
      if (item.artifact)
        entries.push({
          path: "tool-" + item.slot + ".json",
          bytes: json(item.artifact),
          origin: "tool_artifact",
        });
      else if ("filtered" in item)
        omissions.push({
          category: "tool-" + item.slot,
          reason: "restricted_or_unavailable",
        });
    }
  }
  const latest = await project();
  // No archive bytes are returned if ownership, source availability, or record content changes during collection.
  if (JSON.stringify(latest) !== JSON.stringify(source))
    throw new DataError("DATA_CONFLICT");
  const manifest = json({
    schema: "learn-owner-evidence-v1",
    attemptId: id,
    revision: source.revision,
    omissions,
    entries: entries.map(({ path, bytes, origin, originalName }) => ({
      path,
      origin,
      originalName,
      size: bytes.length,
      sha256: hash(bytes),
    })),
  });
  const total = entries.reduce(
    (sum, entry) => sum + entry.bytes.length,
    manifest.length,
  );
  if (total > limits.dataBytes - 32768 || entries.length + 1 > limits.entries)
    throw new DataError("ATTEMPT_LIMIT");
  async function* zipInput() {
    for (const { path, bytes } of [
      ...entries,
      { path: "manifest.json", bytes: manifest },
    ])
      yield {
        name: path,
        bytes: (async function* () {
          yield bytes;
        })(),
      };
  }
  return Readable.toWeb(Readable.from(zipEntries(zipInput(), limits)));
}
