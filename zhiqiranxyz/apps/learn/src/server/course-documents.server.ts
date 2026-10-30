import { createHash, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import {
  documentRequestSchema,
  type DocumentPreparation,
} from "@zhiqiranxyz/core/courses/documents";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import { renderCourseDocument } from "./course-document-renderer.server";
// Trusted local tooling uses the same bounded, network-denied native readers.
export {
  convertDocument,
  converterSandboxProfile,
} from "./document-converter.server";
export async function generateProductionDocument(input: unknown) {
  if (
    process.env.LEARN_ADAPTER_MODE !== "real" ||
    process.env.LEARN_LOCAL_FIXTURE
  )
    throw new Error("DOCUMENT_GENERATOR_REQUIRES_EXPLICIT_REAL");
  const { runtimeDatabase } = await import("./workspace.server");
  const { deliveryObjects } = await import("./delivery-objects.server");
  return createCourseDocuments(
    () => runtimeDatabase("real"),
    deliveryObjects("real"),
  ).generate(input);
}
// Trusted generator identity only; Web cannot read source models or register bytes.
export function createCourseDocuments(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
  render = renderCourseDocument,
) {
  async function rpc<T>(sql: string, args: unknown[]) {
    return (await database()).transaction(
      async (c) => (await c.query<{ data: T }>(sql, args)).rows[0].data,
    );
  }
  return {
    async generate(input: unknown) {
      const request = documentRequestSchema.safeParse(input);
      if (!request.success) throw new DataError("INVALID_DOCUMENT");
      const id = randomUUID();
      const prepared = await rpc<DocumentPreparation>(
        "SELECT public.learn_prepare_document($1::jsonb,$2) data",
        [JSON.stringify(request.data), id],
      );
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 90000);
      try {
        const bytes = await render(prepared.model);
        const hash = createHash("sha256").update(bytes).digest("hex");
        await rpc("SELECT public.learn_document_input($1) data", [id]);
        const store = await objects();
        const sent = await store.putObject(
          prepared.objectKey,
          Readable.from([bytes]),
          {
            contentType: prepared.mime,
            maxBytes: 5 * 1024 * 1024,
            signal: controller.signal,
          },
        );
        if (sent.size !== bytes.length || sent.sha256 !== hash)
          throw new DataError("INVALID_DOCUMENT_OUTPUT");
        return await rpc<{
          assetId: string;
          subjectId: string;
          nodeId: string;
          kind: string;
          audience: "learner" | "teacher";
          mime: string;
          sha256: string;
          size: number;
          generation: number;
          recipeDigest: string;
          requiresIndependentApproval: true;
        }>("SELECT public.learn_finish_document($1,$2,$3,$4) data", [
          id,
          hash,
          bytes.length,
          "course-document-v1",
        ]);
      } catch (e) {
        await rpc("SELECT public.learn_fail_document($1) data", [id]).catch(
          () => {},
        );
        throw e;
      } finally {
        clearTimeout(timer);
        controller.abort();
      }
    },
  };
}
