import { createHash } from "node:crypto";
import type { LearnDatabase } from "./platform/database.server";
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
export function createPreviewWorker(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<
    Pick<DeliveryObjects, "getObjectStream" | "headObject">
  >,
  convert: (input: PreviewInput) => Promise<PreviewOutput> = convertDocument,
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
      rpc<ConversionLease | null>(
        "SELECT public.learn_claim_file_conversion($1,$2) data",
        [worker, seconds],
      ),
    input,
    async tick(worker: string) {
      const l = await this.claim(worker);
      if (!l) return null;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 110000);
      try {
        const ref = await input(l);
        if (Number(ref.size) > 5 * 1024 * 1024)
          throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
        const store = await objects();
        const meta = await store.headObject(ref.objectKey);
        if (meta.size !== Number(ref.size))
          throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
        const source = await store.getObjectStream(ref.objectKey, {
          signal: controller.signal,
        });
        let size = 0;
        const chunks: Buffer[] = [];
        try {
          for await (const chunk of source.stream) {
            size += chunk.length;
            if (size > Number(ref.size))
              throw new DataError("DOCUMENT_CONVERSION_BLOCKED");
            chunks.push(Buffer.from(chunk));
          }
        } finally {
          source.stream.destroy();
        }
        const bytes = Buffer.concat(chunks);
        if (
          bytes.length !== Number(ref.size) ||
          createHash("sha256").update(bytes).digest("hex") !== ref.fileSha256
        )
          throw new DataError("REVIEW_SOURCE_UNAVAILABLE");
        const output = await convert({ bytes, mime: ref.mime });
        await input(l);
        await rpc(
          "SELECT public.learn_finish_file_conversion($1,$2,$3,$4,$5::jsonb,$6) data",
          [
            l.reviewId,
            l.worker,
            l.generation,
            ref.fingerprint,
            JSON.stringify(
              output.pages.map((p) => ({
                png: p.png.toString("base64"),
                width: p.width,
                height: p.height,
              })),
            ),
            output.converter,
          ],
        );
        return { state: "rendered" };
      } catch {
        await rpc("SELECT public.learn_fail_file_conversion($1,$2,$3) data", [
          l.reviewId,
          l.worker,
          l.generation,
        ]).catch(() => {});
        return { state: "failed" };
      } finally {
        clearTimeout(timeout);
        controller.abort();
      }
    },
  };
}
