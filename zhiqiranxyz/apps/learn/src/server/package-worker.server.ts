import { Readable } from "node:stream";
import { createHash } from "node:crypto";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import type { PackageLease, DeliveryResource } from "./downloads.server";
// ZIP32 STORE, streaming data descriptors, UTF-8 names; bounded to 16 files / 64 MiB.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function updateCrc(crc: number, data: Buffer) {
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return crc;
}
export async function* zipEntries(
  entries: AsyncIterable<{ name: string; bytes: AsyncIterable<Buffer> }>,
  limits = { entries: 17, dataBytes: 68157440 },
) {
  const central: Buffer[] = [];
  let offset = 0,
    count = 0;
  for await (const entry of entries) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(entry.name) || ++count > limits.entries)
      throw new DataError("PACKAGE_LIMIT");
    const name = Buffer.from(entry.name),
      start = offset,
      header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x808, 6);
    header.writeUInt16LE(33, 12);
    header.writeUInt16LE(name.length, 26);
    yield header;
    yield name;
    offset += header.length + name.length;
    let crc = 0xffffffff,
      size = 0;
    for await (const data of entry.bytes) {
      size += data.length;
      offset += data.length;
      if (offset > limits.dataBytes) throw new DataError("PACKAGE_LIMIT");
      crc = updateCrc(crc, data);
      yield data;
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(0x08074b50);
    descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(size, 8);
    descriptor.writeUInt32LE(size, 12);
    yield descriptor;
    offset += 16;
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x808, 8);
    c.writeUInt16LE(33, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(size, 20);
    c.writeUInt32LE(size, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(start, 42);
    central.push(c, name);
  }
  const start = offset;
  for (const b of central) {
    yield b;
    offset += b.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(offset - start, 12);
  end.writeUInt32LE(start, 16);
  yield end;
}
export function createPackageWorker(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
) {
  async function rpc<T>(sql: string, params: unknown[]) {
    return (await database()).transaction(
      async (c) => (await c.query<{ data: T }>(sql, params)).rows[0].data,
    );
  }
  const input = (l: PackageLease) =>
    rpc<DeliveryResource[]>(
      "SELECT public.learn_package_input($1,$2,$3) data",
      [l.id, l.worker, l.generation],
    );
  return {
    claim: (worker: string, seconds = 60) =>
      rpc<PackageLease | null>(
        "SELECT public.learn_claim_package($1,$2) data",
        [worker, seconds],
      ),
    input,
    complete: (l: PackageLease, key: string, sha: string, size: number) =>
      rpc<{ state: string }>(
        "SELECT public.learn_complete_package($1,$2,$3,$4,$5,$6) data",
        [l.id, l.worker, l.generation, key, sha, size],
      ),
    async tick(worker: string) {
      const claimed = await this.claim(worker);
      if (!claimed) return null;
      const l: PackageLease = claimed;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 55000);
      let active: Readable | undefined;
      try {
        const manifest = await input(l),
          store = await objects();
        async function* entries() {
          for (const file of manifest) {
            await input(l);
            const meta = await store.headObject(file.objectKey);
            if (meta.size !== Number(file.size))
              throw new DataError("OBJECT_UNAVAILABLE");
            const result = await store.getObjectStream(file.objectKey, {
              signal: controller.signal,
            });
            active = result.stream;
            const current = active;
            async function* bytes() {
              const hash = createHash("sha256");
              let size = 0;
              try {
                for await (const chunk of current) {
                  await input(l);
                  const data = Buffer.from(chunk);
                  size += data.length;
                  if (size > Number(file.size))
                    throw new DataError("OBJECT_UNAVAILABLE");
                  hash.update(data);
                  yield data;
                }
                if (
                  size !== Number(file.size) ||
                  hash.digest("hex") !== file.sha256
                )
                  throw new DataError("OBJECT_UNAVAILABLE");
              } finally {
                current.destroy();
              }
            }
            yield { name: file.entryName!, bytes: bytes() };
          }
          const safe = manifest.map(
            ({ id, entryName, sha256, size, distribution }) => ({
              assetId: id,
              name: entryName,
              sha256,
              size,
              distribution,
            }),
          );
          yield {
            name: "manifest.json",
            bytes: (async function* () {
              yield Buffer.from(
                JSON.stringify({ version: 1, files: safe }) + "\n",
              );
            })(),
          };
        }
        let size = 0;
        const hash = createHash("sha256");
        async function* metered() {
          for await (const chunk of zipEntries(entries())) {
            size += chunk.length;
            hash.update(chunk);
            yield chunk;
          }
        }
        const key = await rpc<string>(
          "SELECT public.learn_reserve_package_output($1,$2,$3) data",
          [l.id, l.worker, l.generation],
        );
        const written = await store.putObject(key, Readable.from(metered()), {
          contentType: "application/zip",
          maxBytes: 68157440,
          signal: controller.signal,
        });
        const sha = hash.digest("hex");
        if (written.sha256 !== sha || written.size !== size)
          throw new DataError("OBJECT_UNAVAILABLE");
        return await this.complete(l, key, sha, size);
      } catch {
        controller.abort();
        active?.destroy();
        await rpc("SELECT public.learn_fail_package($1,$2,$3) data", [
          l.id,
          l.worker,
          l.generation,
        ]).catch(() => {});
        return { state: "failed" };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
