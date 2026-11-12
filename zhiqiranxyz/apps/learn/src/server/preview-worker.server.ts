import { createHash } from "node:crypto";
import type { LearnDatabase, QueryCancelReason } from "./platform/database.server";
import { DataError } from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import {
  convertDocument,
  type PreviewInput,
  type PreviewOutput,
} from "./document-converter.server";
import type { ReviewSource } from "./file-review.server";
export type ConversionLease = {
  reviewId: string;
  worker: string;
  generation: number;
};
const previewWorkBudgetMs = 110_000;
const pageRegistrationTimeoutMs = 30_000;

type PreviewStage =
  | "claim"
  | "read_lease"
  | "read_source"
  | "verify_source"
  | "convert"
  | "recheck_lease"
  | "register_pages";

export type PreviewFailure = {
  stage: PreviewStage;
  code: string;
  sqlState?: string;
  cancelReason?: QueryCancelReason;
  statementTimeoutMs?: number;
  statementElapsedMs?: number;
  failureUpdate: "not_attempted" | "completed" | "failed";
};

const previewFailureCodes = new Set([
  "ACCESS_DENIED",
  "DATA_CONFLICT",
  "DATABASE_UNAVAILABLE",
  "SECURITY_ARCHIVE_REQUIRED",
  "REVIEW_SOURCE_UNAVAILABLE",
  "DOCUMENT_CONVERSION_BLOCKED",
  "DOCUMENT_UNSUPPORTED",
  "CONVERTER_NOT_CONFIGURED",
  "OSS_NOT_FOUND",
  "OSS_ACCESS_DENIED",
  "OSS_CREDENTIALS_INVALID",
  "OSS_REQUEST_FAILED",
  "OSS_STREAM_CLOSED",
  "OSS_ABORTED",
]);

function previewFailure(
  stage: PreviewStage,
  error: unknown,
  failureUpdate: PreviewFailure["failureUpdate"],
  statement?: Pick<PreviewFailure, "statementTimeoutMs" | "statementElapsedMs">,
): PreviewFailure {
  const candidate = (error as { code?: unknown } | null)?.code;
  const sqlState = error instanceof DataError ? error.sqlState : undefined;
  const cancelReason = error instanceof DataError ? error.cancelReason : undefined;
  return {
    stage,
    code:
      typeof candidate === "string" && previewFailureCodes.has(candidate)
        ? candidate
        : "UNCLASSIFIED",
    ...(sqlState ? { sqlState } : {}),
    ...(cancelReason ? { cancelReason } : {}),
    ...statement,
    failureUpdate,
  };
}

export function createPreviewWorker(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<Pick<DeliveryObjects, "getObjectStream">>,
  convert: (input: PreviewInput) => Promise<PreviewOutput> = convertDocument,
  reportFailure?: (failure: PreviewFailure) => void,
  disabled = process.env.LEARN_FILE_PREVIEW_DISABLED === "true",
) {
  async function rpc<T>(sql: string, params: unknown[]) {
    return (await database()).transaction(
      async (c) => (await c.query<{ data: T }>(sql, params)).rows[0].data,
    );
  }
  const input = (l: ConversionLease) =>
    rpc<ReviewSource>(
      "SELECT public.learn_read_file_conversion($1,$2,$3) data",
      [l.reviewId, l.worker, l.generation],
    );
  return {
    claim: (worker: string, seconds = 120) =>
      disabled ? Promise.resolve(null) : rpc<ConversionLease | null>(
        "SELECT public.learn_claim_file_conversion($1,$2) data",
        [worker, seconds],
      ),
    input,
    async tick(worker: string) {
      const workDeadline = performance.now() + previewWorkBudgetMs;
      const l = await this.claim(worker).catch((error: unknown) => {
        reportFailure?.(previewFailure("claim", error, "not_attempted"));
        throw error;
      });
      if (!l) return null;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), previewWorkBudgetMs);
      let stage: PreviewStage = "read_lease";
      let statementTimeoutMs: number | undefined;
      let statementElapsedMs: number | undefined;
      try {
        const ref = await input(l);
        const expectedSize = Number(ref.size);
        stage = "verify_source";
        if (
          !Number.isSafeInteger(expectedSize) ||
          expectedSize <= 0 ||
          expectedSize > 5 * 1024 * 1024
        ) {
          throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
        }
        // The lease binds the original byte count and SHA-256. Verify the
        // bounded GET body directly so an optional HEAD length cannot stop a preview.
        stage = "read_source";
        const store = await objects();
        const source = await store.getObjectStream(ref.objectKey, {
          signal: controller.signal,
        });
        let size = 0;
        const chunks: Buffer[] = [];
        try {
          for await (const chunk of source.stream) {
            size += chunk.length;
            if (size > expectedSize)
              throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
            chunks.push(Buffer.from(chunk));
          }
        } finally {
          source.stream.destroy();
        }
        stage = "verify_source";
        const bytes = Buffer.concat(chunks);
        if (
          bytes.length !== expectedSize ||
          createHash("sha256").update(bytes).digest("hex") !== ref.fileSha256
        )
          throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
        stage = "convert";
        const output = await convert({ bytes, mime: ref.mime });
        stage = "recheck_lease";
        await input(l);
        stage = "register_pages";
        const pages = JSON.stringify(
          output.pages.map((p) => ({
            png: p.png.toString("base64"),
            width: p.width,
            height: p.height,
          })),
        );
        await (await database()).transaction(async (connection) => {
          const { rows: [settings] } = await connection.query<{ timeout: string }>(
            "SELECT current_setting('statement_timeout') AS timeout",
          );
          const timeoutMs = Math.min(
            pageRegistrationTimeoutMs,
            Math.floor(workDeadline - performance.now()),
          );
          if (timeoutMs <= 0) throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
          // Extended-protocol registration includes the page payload transfer.
          // A local setting rolls back on failure and is restored before the
          // transaction wrapper runs its security-archive queries.
          await connection.query("SELECT set_config('statement_timeout',$1,true)", [
            `${timeoutMs}ms`,
          ]);
          statementTimeoutMs = timeoutMs;
          const startedAt = performance.now();
          try {
            await connection.query(
              "SELECT public.learn_finish_file_conversion($1,$2,$3,$4,$5::jsonb,$6) data",
              [l.reviewId, l.worker, l.generation, ref.fingerprint, pages, output.converter],
            );
          } finally {
            statementElapsedMs = Math.round(performance.now() - startedAt);
          }
          await connection.query("SELECT set_config('statement_timeout',$1,true)", [
            settings.timeout,
          ]);
        });
        return { state: "rendered" };
      } catch (error) {
        const failureUpdate = await rpc(
          "SELECT public.learn_fail_file_conversion($1,$2,$3) data",
          [l.reviewId, l.worker, l.generation],
        ).then(() => "completed" as const, () => "failed" as const);
        reportFailure?.(
          previewFailure(
            stage,
            error,
            failureUpdate,
            statementTimeoutMs === undefined
              ? undefined
              : { statementTimeoutMs, statementElapsedMs },
          ),
        );
        return { state: "failed" };
      } finally {
        clearTimeout(timeout);
        controller.abort();
      }
    },
  };
}
