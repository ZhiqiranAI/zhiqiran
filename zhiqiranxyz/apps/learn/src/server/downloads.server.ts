import { Readable } from "node:stream";
import { Transform } from "node:stream";
import { randomUUID } from "node:crypto";
import {
  packageRequestSchema,
  downloadContextSchema,
  type PackageStatus,
  type DownloadItem,
} from "@zhiqiranxyz/core/courses/downloads";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
export type DeliveryResource = {
  id: string;
  objectKey: string;
  sha256: string;
  size: number;
  mime: string;
  bindingId?: string;
  entryName?: string;
  distribution?: {
    audience: "learner" | "teacher";
    classification: string;
    mayDistributeToLearner: boolean;
    lessonId: string;
    releaseMode: string;
    stageKey: string | null;
    bindingId: string;
    notice: string;
  };
};
export type PackageLease = { id: string; worker: string; generation: number };
export type DownloadSurface = "learner" | "teacher";
const id = (v: string) => {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(v))
    throw new DataError("INVALID_DOWNLOAD");
  return v;
};
export function parseRange(value: string | null, size: number) {
  if (value === null) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!m || (!m[1] && !m[2]) || size === 0) return false;
  let start: number, end: number;
  if (!m[1]) {
    const suffix = Number(m[2]);
    if (!Number.isSafeInteger(suffix) || suffix < 1) return false;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Number(m[2]) : size - 1;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start >= size ||
      end < start
    )
      return false;
    end = Math.min(end, size - 1);
  }
  return { start, end };
}
export function createDownloads(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
  packageJobId: (requestId: string) => string = () => randomUUID(),
) {
  async function call<T>(
    p: Principal,
    s: DownloadSurface,
    sql: string,
    params: unknown[],
  ) {
    return (await database()).withIdentity(
      p,
      s,
      async (c) => (await c.query<{ data: T }>(sql, params)).rows[0].data,
    );
  }
  return {
    index(p: Principal, s: DownloadSurface, subject: string, context: unknown) {
      return call<DownloadItem[]>(
        p,
        s,
        "SELECT public.learn_download_index($1,$2::jsonb) data",
        [id(subject), JSON.stringify(context ?? {})],
      );
    },
    async resource(
      p: Principal,
      s: DownloadSurface,
      asset: string,
      binding: string,
      context: unknown,
    ): Promise<DeliveryResource> {
      const parsed = downloadContextSchema.safeParse(context);
      if (!parsed.success) throw new DataError("INVALID_DOWNLOAD");
      return call(
        p,
        s,
        "SELECT public.learn_download_resource($1,$2,$3::jsonb) data",
        [id(asset), id(binding), JSON.stringify(parsed.data)],
      );
    },
    async enqueue(p: Principal, s: DownloadSurface, input: unknown) {
      const parsed = packageRequestSchema.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_PACKAGE");
      const v = parsed.data;
      return call<PackageStatus>(
        p,
        s,
        "SELECT public.learn_enqueue_package($1,$2,$3::jsonb,$4::jsonb,$5,$6) data",
        [
          packageJobId(v.requestId),
          v.requestId,
          JSON.stringify(v.inputs),
          JSON.stringify(v.context),
          v.delegateSeconds,
          p.expiresAt,
        ],
      );
    },
    status(p: Principal, s: DownloadSurface, job: string) {
      return call<PackageStatus>(
        p,
        s,
        "SELECT public.learn_package_status($1) data",
        [id(job)],
      );
    },
    async cancel(p: Principal, s: DownloadSurface, job: string) {
      await call(p, s, "SELECT public.learn_cancel_package($1) data", [
        id(job),
      ]);
      return { id: job, state: "canceled" };
    },
    packageResource(p: Principal, s: DownloadSurface, job: string) {
      return call<DeliveryResource>(
        p,
        s,
        "SELECT public.learn_package_download($1) data",
        [id(job)],
      );
    },
    async respond(
      request: Request,
      resource: DeliveryResource,
    ): Promise<Response> {
      let store: DeliveryObjects, meta: { size: number };
      try {
        store = await objects();
        meta = await store.headObject(resource.objectKey);
      } catch {
        throw new DataError("OBJECT_UNAVAILABLE");
      }
      if (
        !Number.isSafeInteger(meta.size) ||
        meta.size !== Number(resource.size)
      )
        throw new DataError("OBJECT_UNAVAILABLE");
      const headers = new Headers({
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Type": resource.mime,
        "Content-Disposition": `attachment; filename="${id(resource.id)}${resource.mime === "application/zip" ? ".zip" : resource.mime === "application/pdf" ? ".pdf" : resource.mime.includes("wordprocessingml") ? ".docx" : ".bin"}"`,
        "Accept-Ranges": "bytes",
        ETag: '"' + resource.sha256 + '"',
      });
      // Never return 304. If-Range mismatch requests a full currently-authorized response.
      let range =
        request.method === "GET" ? request.headers.get("Range") : null;
      if (
        request.headers.has("If-Range") &&
        request.headers.get("If-Range") !== headers.get("ETag")
      )
        range = null;
      const parsed = parseRange(range, meta.size);
      if (parsed === false) {
        headers.set("Content-Range", `bytes */${meta.size}`);
        headers.set("Content-Length", "0");
        return new Response(null, { status: 416, headers });
      }
      const size = parsed ? parsed.end - parsed.start + 1 : meta.size;
      headers.set("Content-Length", String(size));
      if (parsed)
        headers.set(
          "Content-Range",
          `bytes ${parsed.start}-${parsed.end}/${meta.size}`,
        );
      const status = parsed ? 206 : 200;
      if (request.method === "HEAD")
        return new Response(null, { status, headers });
      const controller = new AbortController();
      const abort = () => controller.abort();
      request.signal.addEventListener("abort", abort, { once: true });
      if (request.signal.aborted) controller.abort();
      let stream: Readable | undefined;
      try {
        const result = await store.getObjectStream(resource.objectKey, {
          range: parsed ? `bytes=${parsed.start}-${parsed.end}` : undefined,
          signal: controller.signal,
        });
        stream = result.stream;
        if (parsed && result.status !== undefined && result.status !== 206)
          throw new DataError("OBJECT_UNAVAILABLE");
        let count = 0;
        const meter = new Transform({
          transform(chunk: Buffer, _e, cb) {
            count += chunk.length;
            cb(
              count > size ? new DataError("OBJECT_UNAVAILABLE") : null,
              chunk,
            );
          },
          flush(cb) {
            cb(
              count !== size ? new DataError("OBJECT_UNAVAILABLE") : undefined,
            );
          },
        });
        stream.on("error", () =>
          meter.destroy(new DataError("OBJECT_UNAVAILABLE")),
        );
        const cleanup = () => {
          request.signal.removeEventListener("abort", abort);
          controller.abort();
          stream?.destroy();
        };
        meter.once("close", cleanup);
        meter.once("end", cleanup);
        stream.pipe(meter);
        return new Response(
          Readable.toWeb(meter) as ReadableStream<Uint8Array>,
          { status, headers },
        );
      } catch (e) {
        request.signal.removeEventListener("abort", abort);
        controller.abort();
        stream?.destroy();
        throw new DataError("OBJECT_UNAVAILABLE");
      }
    },
  };
}
