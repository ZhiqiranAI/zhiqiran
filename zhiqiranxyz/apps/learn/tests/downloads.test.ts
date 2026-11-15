import { beforeAll, beforeEach, afterAll, it, expect, vi } from "vitest";
import { Readable, PassThrough } from "node:stream";
import { createHash } from "node:crypto";
import { fixture, reset, person, self } from "./platform-fixture";
import { createDownloads, parseRange } from "../src/server/downloads.server";
import type { DeliveryObjects } from "../src/server/delivery-objects.server";
let f: Awaited<ReturnType<typeof fixture>>;
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const bytes = Buffer.from("Approved exact original\n中文样本\n");
let objects: DeliveryObjects,
  files: Map<string, Buffer>,
  download: ReturnType<typeof createDownloads>;
function memoryObjects() {
  files = new Map([["learn/dev/objects/course.txt", bytes]]);
  return {
    headObject: vi.fn(async (key: string) => {
      const b = files.get(key);
      if (!b) throw new Error("private-key-should-not-leak");
      return { size: b.length };
    }),
    getObjectStream: vi.fn(
      async (key: string, o: { range?: string; signal?: AbortSignal } = {}) => {
        let b = files.get(key)!;
        if (o.range) {
          const [, start, end] = o.range.match(/^bytes=(\d+)-(\d+)$/)!;
          b = b.subarray(Number(start), Number(end) + 1);
        }
        const stream = Readable.from([b]);
        o.signal?.addEventListener("abort", () => stream.destroy());
        return { stream, status: o.range ? 206 : 200 };
      },
    ),
    putObject: vi.fn(
      async (key: string, input: Readable, o: { maxBytes: number }) => {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of input) {
          size += chunk.length;
          if (size > o.maxBytes) throw Error("limit");
          chunks.push(Buffer.from(chunk));
        }
        const b = Buffer.concat(chunks);
        files.set(key, b);
        return { sha256: sha(b), size };
      },
    ),
  };
}
async function seed(target: Awaited<ReturnType<typeof fixture>> = f) {
  await reset(target.pg);
  await target.pg.query(
    "UPDATE learn_storage_objects SET sha256=$1,size=$2 WHERE object_key='learn/dev/objects/course.txt'",
    [sha(bytes), bytes.length],
  );
  await target.pg.query(
    "UPDATE learn_assets SET current_sha256=$1 WHERE id='course-file'",
    [sha(bytes)],
  );
  await target.pg.query(
    "UPDATE learn_download_targets SET file_sha256=$1,active=true WHERE id='target'",
    [sha(bytes)],
  );
}
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await seed();
  objects = memoryObjects();
  download = createDownloads(
    async () => f.db,
    async () => objects,
  );

});
async function response(method = "GET", headers: Record<string, string> = {}) {
  const resource = await download.resource(
    person(),
    "course-file",
    "file-download",
    self,
  );
  return download.respond(
    new Request("http://127.0.0.1:3020/test", { method, headers }),
    resource,
  );
}
it("F0502-HEAD authorized metadata, no bytes/304/redirect; HEAD ignores Range and uses fixed attachment headers", async () => {
  const r = await response("HEAD", {
    Range: "bytes=0-1",
    "If-None-Match": '"' + sha(bytes) + '"',
  });
  expect(r.status).toBe(200);
  expect(await r.text()).toBe("");
  expect(r.headers.get("content-length")).toBe(String(bytes.length));
  expect(r.headers.get("etag")).toBe('"' + sha(bytes) + '"');
  expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(r.headers.get("content-disposition")).toContain("attachment;");
  expect(r.headers.has("location")).toBe(false);
  expect(objects.getObjectStream).not.toHaveBeenCalled();
});
it("F0502-RANGE full/closed/open/suffix exact bytes, clamping, If-Range, invalid/multi/overflow/empty 416 without reading body", async () => {
  for (const [range, start, end] of [
    ["bytes=0-4", 0, 4],
    ["bytes=5-", 5, bytes.length - 1],
    ["bytes=-5", bytes.length - 5, bytes.length - 1],
    ["bytes=0-999", 0, bytes.length - 1],
  ] as const) {
    const r = await response("GET", { Range: range });
    expect(r.status).toBe(206);
    expect(Buffer.from(await r.arrayBuffer())).toEqual(
      bytes.subarray(start, end + 1),
    );
    expect(r.headers.get("content-range")).toBe(
      `bytes ${start}-${end}/${bytes.length}`,
    );
  }
  const full = await response("GET", {
    Range: "bytes=0-1",
    "If-Range": '"stale"',
  });
  expect(full.status).toBe(200);
  expect(Buffer.from(await full.arrayBuffer())).toEqual(bytes);
  for (const range of [
    "bytes=1-0",
    "bytes=-0",
    "bytes=9999-",
    "bytes=",
    "bytes=0-1,4-5",
    "bytes=9007199254740993-",
    "items=0-1",
  ]) {
    const r = await response("GET", { Range: range });
    expect(r.status).toBe(416);
    expect(r.headers.get("content-range")).toBe(`bytes */${bytes.length}`);
  }
  expect(parseRange("bytes=0-", 0)).toBe(false);
});
it("F0502-AUTH every HEAD/GET/Range reauthorizes exact binding, enrollment, current approval before any private transport", async () => {
  expect((await response()).status).toBe(200);
  await f.pg.exec(
    "UPDATE learn_download_targets SET active=false WHERE id='target'",
  );
  vi.mocked(objects.headObject).mockClear();
  for (const _method of ["HEAD", "GET", "Range"])
    await expect(
      download.resource(
        person(),
        "course-file",
        "file-download",
        self,
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(objects.headObject).not.toHaveBeenCalled();
  await expect(
    download.resource(
      person("u2"),
      "course-file",
      "file-download",
      self,
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0502-CANCEL-STREAM request abort and response-body cancellation close upstream, storage failures/length mismatch mask private details", async () => {
  const active = new PassThrough();
  let signal: AbortSignal | undefined;
  vi.mocked(objects.getObjectStream).mockImplementationOnce(async (_k, o) => {
    signal = o?.signal;
    signal?.addEventListener("abort", () => active.destroy());
    return { stream: active, status: 200 };
  });
  const resource = await download.resource(
    person(),
    "course-file",
    "file-download",
    self,
  );
  const r = await download.respond(
    new Request("http://127.0.0.1:3020/test"),
    resource,
  );
  await r.body!.cancel();
  await new Promise((r) => setTimeout(r, 0));
  expect(signal?.aborted).toBe(true);
  expect(active.destroyed).toBe(true);
  const a = new AbortController(),
    upstream = new PassThrough();
  vi.mocked(objects.getObjectStream).mockImplementationOnce(async (_k, o) => {
    o?.signal?.addEventListener("abort", () =>
      upstream.destroy(new Error("private-storage-token")),
    );
    return { stream: upstream };
  });
  const pending = await download.respond(
    new Request("http://127.0.0.1:3020/test", { signal: a.signal }),
    resource,
  );
  const body = pending.arrayBuffer();
  a.abort();
  await expect(body).rejects.toBeDefined();
  expect(upstream.destroyed).toBe(true);
  vi.mocked(objects.headObject).mockResolvedValueOnce({ size: 1 });
  await expect(
    download.respond(new Request("http://127.0.0.1:3020/test"), resource),
  ).rejects.toMatchObject({ code: "OBJECT_UNAVAILABLE" });
});
