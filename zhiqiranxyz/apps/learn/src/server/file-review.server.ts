import { fixtureDeliveryObjects } from "./delivery-objects.server";
import { createHash, randomUUID } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  fileReviewActionSchema,
  type FileReviewIndex,
  type ReviewPages,
} from "@zhiqiranxyz/core/courses/file-review";
import type { Principal } from "./auth.server";
import {
  DataError,
  type DatabaseFailure,
  type LearnDatabase,
  type SqlConnection,
} from "./platform/database.server";
import {
  convertDocument,
  type PreviewOutput,
  type PreviewInput,
} from "./document-converter.server";
export type ReviewSource = {
  reviewId: string;
  fingerprint: string;
  fileSha256: string;
  objectKey: string;
  mime: string;
  size: number;
};
type ReviewDatabaseOperation =
  | "read_page"
  | "management_index"
  | "prepare"
  | "prepare_index"
  | "prepare_metadata";

export type ReviewDatabaseFailure = DatabaseFailure & {
  operation: ReviewDatabaseOperation;
};

export type FileReviewDependencies = {
  registrar: () => Promise<LearnDatabase>;
  source: (ref: ReviewSource) => Promise<Buffer>;
  convert: (input: PreviewInput) => Promise<PreviewOutput>;
};
const pageReadTimeout = "30s";
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const validId = (v: string) => {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(v))
    throw new DataError("INVALID_FILE_REVIEW");
};
// Fixed fixture manifest, never concatenate an object key or browser path into a filename.
export async function fixtureReviewSource(ref: ReviewSource) {
  if (
    /^learn\/local-editions\/[a-f0-9]{64}\.(pdf|docx|txt|md)$/.test(
      ref.objectKey,
    ) ||
    /^learn\/documents\/[a-f0-9-]{36}\/source\.(pdf|docx)$/.test(ref.objectKey)
  ) {
    const store = fixtureDeliveryObjects();
    if (
      (await store.headObject(ref.objectKey)).size !== Number(ref.size) ||
      Number(ref.size) > 5242880
    )
      throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
    const stream = (await store.getObjectStream(ref.objectKey)).stream,
      chunks: Buffer[] = [];
    let size = 0;
    try {
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > Number(ref.size))
          throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
        chunks.push(Buffer.from(chunk));
      }
    } finally {
      stream.destroy();
    }
    const bytes = Buffer.concat(chunks);
    if (bytes.length !== Number(ref.size) || hash(bytes) !== ref.fileSha256)
      throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
    return bytes;
  }
  const root = path.resolve("content/fixtures/file-review"),
    manifest = JSON.parse(
      await readFile(path.join(root, "objects.json"), "utf8"),
    ) as Record<
      string,
      { file: string; sha256: string; size: number; mime: string }
    >;
  const item = manifest[ref.objectKey];
  if (
    !item ||
    !/^source\.(pdf|docx)$/.test(item.file) ||
    item.sha256 !== ref.fileSha256 ||
    item.size !== Number(ref.size) ||
    item.mime !== ref.mime
  )
    throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
  const source = path.join(root, item.file);
  if ((await stat(source)).size > 5 * 1024 * 1024)
    throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
  const bytes = await readFile(source);
  if (hash(bytes) !== item.sha256)
    throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
  return bytes;
}
export function createFileReviewService(
  database: () => Promise<LearnDatabase>,
  mode: "fixture" | "real",
  dependencies?: FileReviewDependencies,
  reportDatabaseFailure?: (failure: ReviewDatabaseFailure) => void,
) {
  const deps: FileReviewDependencies = dependencies ?? {
    registrar: async () => {
      if (mode !== "fixture")
        throw new DataError("PREVIEW_WORKER_NOT_CONFIGURED");
      return database();
    },
    source: async (ref) => {
      if (mode !== "fixture")
        throw new DataError("PREVIEW_WORKER_NOT_CONFIGURED");
      return fixtureReviewSource(ref);
    },
    convert: convertDocument,
  };
  const report =
    reportDatabaseFailure ??
    (mode === "real"
      ? (failure: ReviewDatabaseFailure) =>
          console.warn(
            JSON.stringify({
              event: "learn.file_review.database_failure",
              ...failure,
            }),
          )
      : undefined);

  async function queryIndex(
    c: SqlConnection,
    subject: string,
  ): Promise<FileReviewIndex> {
    return (
      await c.query<{ data: FileReviewIndex }>(
        "SELECT public.learn_file_review_index($1) data",
        [subject],
      )
    ).rows[0].data;
  }
  async function index(
    principal: Principal,
    subject: string,
  ): Promise<FileReviewIndex> {
    validId(subject);
    return (await database()).withIdentity(
      principal,
      "management",
      (c) => queryIndex(c, subject),
      report &&
        ((failure) => report({ operation: "management_index", ...failure })),
    );
  }
  async function queryMetadata(
    c: SqlConnection,
    subject: string,
    id: string,
  ): Promise<ReviewPages> {
    return (
      await c.query<{ data: ReviewPages }>(
        "SELECT public.learn_file_review_metadata($1,$2) data",
        [subject, id],
      )
    ).rows[0].data;
  }
  async function metadata(
    principal: Principal,
    subject: string,
    id: string,
  ): Promise<ReviewPages> {
    validId(subject);
    validId(id);
    return (await database()).withIdentity(principal, "management", (c) =>
      queryMetadata(c, subject, id),
    );
  }
  async function page(
    principal: Principal,
    subject: string,
    id: string,
    n: number,
  ) {
    validId(subject);
    validId(id);
    if (!Number.isInteger(n) || n < 1 || n > 12)
      throw new DataError("INVALID_FILE_REVIEW");
    const data = await (
      await database()
    ).withIdentity(
      principal,
      "management",
      async (c) => {
        const {
          rows: [setting],
        } = await c.query<{ timeout: string }>(
          "SELECT current_setting('statement_timeout') AS timeout",
        );
        await c.query("SELECT set_config('statement_timeout',$1,true)", [
          pageReadTimeout,
        ]);
        const {
          rows: [{ data }],
        } = await c.query<{ data: { png: string; digest: string } }>(
          "SELECT public.learn_read_file_review_page($1,$2,$3) data",
          [subject, id, n],
        );
        // Use the original timeout for the archive queries. An error in the
        // page query rolls back the transaction and its local setting.
        await c.query("SELECT set_config('statement_timeout',$1,true)", [
          setting.timeout,
        ]);
        return data;
      },
      report && ((failure) => report({ operation: "read_page", ...failure })),
    );
    const bytes = Buffer.from(data.png, "base64");
    if (hash(bytes) !== data.digest)
      throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
    return bytes;
  }
  async function action(principal: Principal, subject: string, input: unknown) {
    validId(subject);
    const parsed = fileReviewActionSchema.safeParse(input);
    if (!parsed.success) throw new DataError("INVALID_FILE_REVIEW");
    const command = parsed.data,
      db = await database();
    if (command.action !== "prepare")
      return db.withIdentity(
        principal,
        "management",
        async (c) =>
          (
            await c.query<{ data: unknown }>(
              "SELECT public.learn_decide_file_review($1,$2::jsonb) data",
              [subject, JSON.stringify(command)],
            )
          ).rows[0].data,
      );
    let operation: ReviewDatabaseOperation = "prepare";
    const prepared = await db.withIdentity(
      principal,
      "management",
      async (c): Promise<ReviewPages> => {
        const {
          rows: [{ data }],
        } = await c.query<{
          data: Pick<ReviewPages, "reviewId" | "fingerprint" | "approvalNonce">;
        }>("SELECT public.learn_prepare_file_review($1,$2::jsonb,$3,$4) data", [
          subject,
          JSON.stringify(command),
          randomUUID(),
          randomUUID(),
        ]);
        // The response check must succeed before the prepare transaction commits.
        // A replay still uses the live review state instead of the saved command result.
        operation = "prepare_index";
        const state = (await queryIndex(c, subject)).reviews.find(
          (r) => r.id === data.reviewId,
        )?.state;
        if (state === "rendered" || state === "approved") {
          operation = "prepare_metadata";
          validId(data.reviewId);
          return queryMetadata(c, subject, data.reviewId);
        }
        if (state !== "prepared") throw new DataError("DATA_CONFLICT");
        return { ...data, state, pageCount: 0, previewDigest: "" };
      },
      report && ((failure) => report({ operation, ...failure })),
    );
    if (prepared.state !== "prepared" || (mode === "real" && !dependencies))
      return prepared;
    const registrar = await deps.registrar();
    try {
      const ref = await registrar.transaction(
        async (c) =>
          (
            await c.query<{ data: ReviewSource }>(
              "SELECT public.learn_file_review_input($1) data",
              [prepared.reviewId],
            )
          ).rows[0].data,
      );
      if (Number(ref.size) > 5 * 1024 * 1024)
        throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
      const source = await deps.source(ref);
      if (source.length !== Number(ref.size) || hash(source) !== ref.fileSha256)
        throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
      const output = await deps.convert({ bytes: source, mime: ref.mime });
      await registrar.transaction((c) =>
        c.query(
          "SELECT public.learn_register_file_review($1,$2,$3::jsonb,$4)",
          [
            prepared.reviewId,
            prepared.fingerprint,
            JSON.stringify(
              output.pages.map((p) => ({
                png: p.png.toString("base64"),
                width: p.width,
                height: p.height,
              })),
            ),
            output.converter,
          ],
        ),
      );
      return await metadata(principal, subject, prepared.reviewId);
    } catch (error) {
      await registrar
        .transaction((c) =>
          c.query("SELECT public.learn_fail_file_review($1)", [
            prepared.reviewId,
          ]),
        )
        .catch(() => {});
      throw error;
    }
  }
  return { index, metadata, page, action };
}
