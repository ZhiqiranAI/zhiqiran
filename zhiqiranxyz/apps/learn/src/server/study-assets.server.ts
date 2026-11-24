import { createHash } from "node:crypto";
import { Readable, Transform } from "node:stream";
import { validateCaptions } from "../../../../packages/core/src/courses/study";
import { DataError } from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import { parseRange } from "./downloads.server";

export type StoredStudyPart = { objectKey: string; size: number; mime: string; sha256: string };

export async function captionBytes(
  objects: DeliveryObjects,
  asset: StoredStudyPart,
) {
  if (asset.size > 1024 * 1024) throw new DataError("INVALID_STUDY");
  const head = await objects.headObject(asset.objectKey);
  if (head.size !== Number(asset.size))
    throw new DataError("OBJECT_UNAVAILABLE");
  const { stream } = await objects.getObjectStream(asset.objectKey),
    chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > Number(asset.size) || size > 1024 * 1024)
        throw new DataError("OBJECT_UNAVAILABLE");
      chunks.push(Buffer.from(chunk));
    }
  } finally {
    stream.destroy();
  }
  const b = Buffer.concat(chunks);
  if (size !== Number(asset.size) || createHash("sha256").update(b).digest("hex") !== asset.sha256)
    throw new DataError("OBJECT_UNAVAILABLE");
  return b;
}
export async function respondStudyAsset(
  request: Request,
  objects: () => Promise<DeliveryObjects>,
  authorize: () => Promise<{ asset: StoredStudyPart; captionDuration?: number }>,
) {
  const { asset, captionDuration } = await authorize();
  const store = await objects();
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    Vary: "Cookie, Range",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Type": asset.mime,
    "Content-Disposition": "inline",
    "Accept-Ranges": "bytes",
  });
  const head = await store.headObject(asset.objectKey);
  if (head.size !== Number(asset.size))
    throw new DataError("OBJECT_UNAVAILABLE");
  const range = parseRange(
    request.headers.get("Range"),
    Number(asset.size),
  );
  if (range === false) {
    headers.set("Content-Range", "bytes */" + asset.size);
    return new Response(null, { status: 416, headers });
  }
  const size = range ? range.end - range.start + 1 : Number(asset.size);
  headers.set("Content-Length", String(size));
  if (range)
    headers.set(
      "Content-Range",
      `bytes ${range.start}-${range.end}/${asset.size}`,
    );
  if (request.method === "HEAD")
    return new Response(null, { status: range ? 206 : 200, headers });
  if (captionDuration !== undefined) {
    const bytes = await captionBytes(store, asset);
    try {
      validateCaptions(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
        captionDuration,
      );
    } catch {
      throw new DataError("OBJECT_UNAVAILABLE");
    }
    await authorize();
    return new Response(
      new Uint8Array(
        range ? bytes.subarray(range.start, range.end + 1) : bytes,
      ),
      { status: range ? 206 : 200, headers },
    );
  }
  const abort = new AbortController(),
    cancel = () => abort.abort();
  request.signal.addEventListener("abort", cancel, { once: true });
  if (request.signal.aborted) cancel();
  let stream: Readable | undefined,
    timer: ReturnType<typeof setInterval> | undefined;
  let checking = false;
  const meter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      void authorize()
        .then(() => {
          count += chunk.length;
          digest.update(chunk);
          callback(
            count > size ? new DataError("OBJECT_UNAVAILABLE") : null,
            chunk,
          );
        })
        .catch(() => callback(new DataError("ACCESS_DENIED")));
    },
    flush(callback) {
      callback(
        count !== size || (!range && digest.digest("hex") !== asset.sha256)
          ? new DataError("OBJECT_UNAVAILABLE")
          : undefined,
      );
    },
  });
  let count = 0;
  const digest = createHash("sha256");
  const cleanup = () => {
    abort.signal.removeEventListener("abort", onAbort);
    clearInterval(timer);
    request.signal.removeEventListener("abort", cancel);
    abort.abort();
    stream?.destroy();
  };
  meter.once("close", cleanup);
  meter.once("end", cleanup);
  const onAbort = () => meter.destroy(new DataError("OBJECT_UNAVAILABLE"));
  abort.signal.addEventListener("abort", onAbort, { once: true });
  try {
    const result = await store.getObjectStream(asset.objectKey, {
      range: range ? `bytes=${range.start}-${range.end}` : undefined,
      signal: abort.signal,
    });
    stream = result.stream;
    if (range && result.status !== undefined && result.status !== 206)
      throw Error();
    timer = setInterval(() => {
      if (checking) return;
      checking = true;
      void authorize()
        .catch(() => meter.destroy(new DataError("ACCESS_DENIED")))
        .finally(() => {
          checking = false;
        });
    }, 1000);
    stream.on("error", () =>
      meter.destroy(new DataError("OBJECT_UNAVAILABLE")),
    );
    stream.pipe(meter);
    return new Response(
      Readable.toWeb(meter) as ReadableStream<Uint8Array>,
      { status: range ? 206 : 200, headers },
    );
  } catch {
    cleanup();
    meter.destroy();
    throw new DataError("OBJECT_UNAVAILABLE");
  }
}
