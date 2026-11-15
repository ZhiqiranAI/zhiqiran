import { createHash, randomUUID } from "node:crypto";
import { fail, type Connection, type Json } from "@zhiqiranxyz/ai-execution";
import { identifier } from "@zhiqiranxyz/tool-contracts";
import {
  decodeCourseSource,
  documentQaContext,
  documentQaTool,
  maxDocumentBytes,
  maxDocumentTotalBytes,
  type CourseSource,
} from "../../../../packages/tool-contracts/src/document-qa";

type Metadata = { size: number; sha256: string; generation?: string };
type InputSource =
  | { kind: "text"; text: string }
  | { kind: "asset"; id: string }
  | { kind: "course"; ref: string };
type PreparedSource =
  | Exclude<InputSource, { kind: "course" }>
  | ({ kind: "course"; ref: string } & Metadata);
export type PreparedQa = { question: string; sources: PreparedSource[] };
type StoredAsset = {
  id: string;
  owner_id: string;
  file_name: string;
  object_id: string;
  size_bytes: number;
  sha256: string;
  body: string;
  revision: number;
};

const exact = (
  value: unknown,
  keys: string[],
): value is Record<string, unknown> =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  keys.every((key) => Object.hasOwn(value, key));
const sha = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

export function textMetadata(text: string): Metadata {
  const bytes = Buffer.from(text);
  if (bytes.length > maxDocumentBytes) return fail("DOCUMENT_TOO_LARGE", 413);
  if (
    !text.trim() ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text) ||
    bytes.toString("utf8") !== text
  )
    return fail("INVALID_DOCUMENT_TEXT", 400);
  return { size: bytes.length, sha256: sha(bytes) };
}
function fileName(name: string) {
  if (
    name.length > 160 ||
    name.trim() !== name ||
    !/^[^./\\\x00-\x1f\x7f][^/\\\x00-\x1f\x7f]*\.(txt|md|markdown)$/iu.test(
      name,
    )
  )
    fail("UNSUPPORTED_DOCUMENT_FORMAT", 400);
  return name;
}

export async function uploadText(request: Request, name: string) {
  fileName(name);
  const contentType = request.headers.get("content-type")?.split(";")[0];
  if (
    !["text/plain", "text/markdown", "application/octet-stream"].includes(
      contentType ?? "",
    )
  )
    return fail("UNSUPPORTED_DOCUMENT_FORMAT", 400);
  const length = request.headers.get("content-length");
  if (
    length !== null &&
    (!/^\d+$/.test(length) || Number(length) > maxDocumentBytes)
  )
    return fail("DOCUMENT_TOO_LARGE", 413);
  const reader = request.body?.getReader();
  if (!reader) return fail("INVALID_DOCUMENT_TEXT", 400);
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const parts: string[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxDocumentBytes) return fail("DOCUMENT_TOO_LARGE", 413);
      try {
        parts.push(decoder.decode(value, { stream: true }));
      } catch {
        return fail("INVALID_DOCUMENT_ENCODING", 400);
      }
    }
    try {
      parts.push(decoder.decode());
    } catch {
      return fail("INVALID_DOCUMENT_ENCODING", 400);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const text = parts.join("");
  textMetadata(text);
  return text;
}

function validMetadata(value: Metadata) {
  return (
    Number.isSafeInteger(value.size) &&
    value.size > 0 &&
    value.size <= maxDocumentBytes &&
    typeof value.sha256 === "string" &&
    /^[a-f0-9]{64}$/.test(value.sha256) &&
    (value.generation === undefined || (typeof value.generation === "string" && /^[a-f0-9]{64}$/.test(value.generation)))
  );
}
export function parseDocumentQaInput(input: unknown, prepared: boolean): PreparedQa {
  if (
    !exact(input, ["question", "sources"]) ||
    typeof input.question !== "string" ||
    !input.question.trim() ||
    input.question.length > 4000 ||
    !Array.isArray(input.sources) ||
    input.sources.length < 1 ||
    input.sources.length > 3
  )
    return fail("INVALID_QA_INPUT", 400);
  textMetadata(input.question);
  const refs = new Set<string>();
  const sources = input.sources.map((source: unknown) => {
    if (
      exact(source, ["kind", "text"]) &&
      source.kind === "text" &&
      typeof source.text === "string"
    ) {
      textMetadata(source.text);
      return source;
    }
    if (
      exact(source, ["kind", "id"]) &&
      source.kind === "asset" &&
      identifier(source.id)
    ) {
      if (refs.has(source.id)) return fail("DUPLICATE_DOCUMENT_SOURCE", 400);
      refs.add(source.id);
      return source;
    }
    if (
      exact(
        source,
        prepared && (source as {generation?:string})?.generation !== undefined
          ? ["kind","ref","size","sha256","generation"]
          : prepared ? ["kind", "ref", "size", "sha256"] : ["kind", "ref"],
      ) &&
      source.kind === "course" &&
      typeof source.ref === "string" &&
      decodeCourseSource(source.ref) &&
      (!prepared || validMetadata(source as Metadata))
    ) {
      if (refs.has(source.ref)) return fail("DUPLICATE_DOCUMENT_SOURCE", 400);
      refs.add(source.ref);
      return source;
    }
    return fail("INVALID_DOCUMENT_SOURCE", 400);
  });
  return { question: input.question, sources } as PreparedQa;
}

export async function prepareQa(
  input: unknown,
  resolveCourse: (ref: CourseSource) => Promise<Metadata>,
): Promise<PreparedQa> {
  const parsed = parseDocumentQaInput(input, false);
  return {
    question: parsed.question,
    sources: await Promise.all(
      (parsed.sources as InputSource[]).map(async (source) => {
        if (source.kind !== "course") return source;
        const ref = decodeCourseSource(source.ref);
        if (!ref || ref.classId !== undefined) return fail("COURSE_SOURCE_UNAVAILABLE", 403);
        const metadata = await resolveCourse(ref);
        if (!validMetadata(metadata))
          return fail("COURSE_SOURCE_UNAVAILABLE", 403);
        return { ...source, size: metadata.size, sha256: metadata.sha256,
          ...(metadata.generation === undefined ? {} : {generation:metadata.generation}) };
      }),
    ),
  };
}

const assetSelect = `
  SELECT a.id,a.owner_id,a.file_name,a.object_id,o.size_bytes,o.sha256,l.revision
  FROM tool_assets a JOIN tool_storage_objects o ON (o.id,o.owner_id)=(a.object_id,a.owner_id)
  JOIN tool_lifecycle_resources l ON l.id=a.id AND l.owner_id=a.owner_id
  WHERE a.owner_id=$1 AND l.tool_id='document-qa' AND l.kind='asset'
    AND l.deleted_at IS NULL AND NOT l.purged
`;
function assetDto(row: StoredAsset) {
  return {
    id: row.id,
    name: row.file_name,
    size: row.size_bytes,
    sha256: row.sha256,
    revision: row.revision,
  };
}

async function reclaim(c:Connection,id:string,at:number) {
  const asset = (await c.query<{object_id:string|null;owner_id:string}>(
    "SELECT object_id,owner_id FROM tool_assets WHERE id=$1",[id],
  )).rows[0];
  if (!asset?.object_id) return;
  await c.query("UPDATE tool_assets SET object_id=NULL,reclaimed_at=$2,file_name='[removed]' WHERE id=$1",[id,at]);
  await c.query("DELETE FROM tool_storage_objects WHERE id=$1 AND owner_id=$2",[asset.object_id,asset.owner_id]);
}
export function createDocumentQa(
  transaction: <T>(work: (c: Connection) => Promise<T>) => Promise<T>,
  retire: (work: (c: Connection) => Promise<void>) => Promise<void>,
  authorize: (c: Connection, owner: string, tool: string) => Promise<void>,
  now: () => number,
) {
  async function readAsset(c: Connection, owner: string, id: string) {
    if (!identifier(id)) return fail("NOT_FOUND", 404);
    const row = (
      await c.query<StoredAsset>(assetSelect + " AND a.id=$2", [owner, id])
    ).rows[0];
    if (!row) return fail("NOT_FOUND", 404);
    return row;
  }
  return {
    upload: (owner: string, name: string, text: string) =>
      transaction(async (c) => {
        await authorize(c, owner, documentQaTool);
        fileName(name);
        const meta = textMetadata(text);
        const id = randomUUID(),
          object = randomUUID();
        await c.query(
          "INSERT INTO tool_storage_objects VALUES($1,$2,$3,$4,$5)",
          [object, owner, meta.sha256, meta.size, text],
        );
        await c.query(
          "INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest) VALUES($1,$2,'document-qa','asset',1,$3,$4)",
          [id, owner, name, meta.sha256],
        );
        await c.query(
          "INSERT INTO tool_assets(id,owner_id,object_id,file_name,created_at) VALUES($1,$2,$3,$4,$5)",
          [id, owner, object, name, now()],
        );
        return { id, name, ...meta, revision: 1 };
      }),
    list: (owner: string) =>
      transaction(async (c) => {
        await authorize(c, owner, documentQaTool);
        return (
          await c.query<StoredAsset>(
            assetSelect + " ORDER BY a.created_at DESC,a.id LIMIT 100",
            [owner],
          )
        ).rows.map(assetDto);
      }),
    download: (owner: string, id: string) =>
      transaction(async (c) => {
        await authorize(c, owner, documentQaTool);
        const asset = await readAsset(c, owner, id);
        const stored = (
          await c.query<{ body: string }>(
            "SELECT body FROM tool_storage_objects WHERE id=$1 AND owner_id=$2",
            [asset.object_id, owner],
          )
        ).rows[0];
        if (!stored) return fail("NOT_FOUND", 404);
        const meta = textMetadata(stored.body);
        if (meta.sha256 !== asset.sha256 || meta.size !== asset.size_bytes)
          return fail("DOCUMENT_INTEGRITY", 503);
        return { ...assetDto(asset), text: stored.body };
      }),
    async remove(owner: string, id: string, revision: number) {
      if (!Number.isSafeInteger(revision) || revision < 1)
        return fail("INVALID_ASSET_REVISION", 400);
      await retire(async (c) => {
        await authorize(c, owner, documentQaTool);
        const asset = await readAsset(c, owner, id);
        if (asset.revision !== revision) fail("RESOURCE_REVISION_CONFLICT");
        await c.query(
          "UPDATE tool_lifecycle_resources SET revision=revision+1,deleted_at=$2,purged=true,label='[removed]',content_digest='' WHERE id=$1",
          [id, now()],
        );
        await reclaim(c,id,now());
      });
      return { id, reclaimed: true };
    },
    reclaim: (c:Connection,id:string) => reclaim(c,id,now()),
    async bind(c: Connection, owner: string, runId: string, input: Json) {
      const parsed = parseDocumentQaInput(input, true);
      const sources = [];
      for (const source of parsed.sources) {
        if (source.kind === "asset") {
          const asset = await readAsset(c, owner, source.id);
          sources.push({
            kind: source.kind,
            size: asset.size_bytes,
            sha256: asset.sha256,
          });
          await c.query(
            "INSERT INTO tool_resource_dependencies VALUES($1,$2,$3)",
            [runId, asset.id, asset.revision],
          );
        } else if (source.kind === "text") {
          sources.push({ kind: source.kind, ...textMetadata(source.text) });
        } else {
          sources.push({
            kind: source.kind,
            size: source.size,
            sha256: source.sha256,
          });
        }
      }
      const total = sources.reduce((sum, source) => sum + source.size, 0);
      if (total > maxDocumentTotalBytes) fail("DOCUMENT_TOTAL_TOO_LARGE", 413);
      if (
        total +
          Buffer.byteLength(parsed.question) +
          documentQaContext.assemblyAllowance +
          documentQaContext.reservedOutput >
        documentQaContext.window
      )
        fail("DOCUMENT_CONTEXT_LIMIT", 400);
      for (const [i, source] of sources.entries())
        await c.query(
          "INSERT INTO tool_qa_run_sources VALUES($1,$2,$3,$4,$5)",
          [runId, i + 1, source.kind, source.size, source.sha256],
        );
    },
  };
}
