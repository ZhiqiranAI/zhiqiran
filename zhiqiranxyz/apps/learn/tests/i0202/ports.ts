import type { ReviewHttpDiagnostic } from "./page-response";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { scopeI0202, type Batch, type Role } from "../../scripts/i0202-admission.mjs";
import type { LearnDatabase, SqlConnection } from "../../src/server/platform/database.server";
import type { ReviewDatabaseFailure } from "../../src/server/file-review.server";
import type { PreviewFailure } from "../../src/server/preview-worker.server";
import type { DeliveryObjects } from "../../src/server/delivery-objects.server";

export type Input = { key: string; file: string; bytes: number; sha256: string; mime: string };
export type Admin = SqlConnection & { exec(sql: string): Promise<unknown> };
export type Ports = {
  batch: Batch;
  admin: Admin;
  peer: Admin;
  db(role: Role): LearnDatabase;
  objects(role: Role): DeliveryObjects;
  reportPreviewFailure?: (failure: PreviewFailure) => void;
  reportReviewDatabaseFailure?: (failure: ReviewDatabaseFailure) => void;
  reportReviewHttp?: (event: ReviewHttpDiagnostic) => void;
  claimOutput(role: Role, name: string): void;
  physical(role: Role, name: string): Promise<Buffer>;
  restartWorker(): Promise<void>;
  referenceFirst<T>(mutate: (tx: SqlConnection) => Promise<unknown>, collect: () => Promise<T>): Promise<T>;
  failArchive<T>(work: () => Promise<T>): Promise<T>;
};
export const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
export const fixtureInputs = async (b: Batch): Promise<Input[]> =>
  JSON.parse(await readFile(new URL("../../acceptance/i0202/fixtures.json", import.meta.url), "utf8"))[b.batch];
export const fileBytes = (file: string) => readFile(new URL("../../" + file, import.meta.url));
export const seed = async (p: Ports) => p.admin.exec((await fileBytes(`acceptance/i0202/sql/seed-${p.batch.batch === "B" ? "b" : "ac"}.sql`)).toString());
export const objectKey = (b: Batch, name: string) => {
  const key = b.keys.find((x) => x.endsWith("/" + name));
  assert.ok(key, "I0202_UNKNOWN_FIXED_KEY");
  return key;
};
export async function collectBytes(source: Awaited<ReturnType<DeliveryObjects["getObjectStream"]>>) {
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of source.stream) {
      const b = Buffer.from(chunk);
      size += b.length;
      assert.ok(size <= scopeI0202.outputCapBytes, "I0202_OBJECT_SIZE");
      chunks.push(b);
    }
  } finally { source.stream.destroy(); }
  return Buffer.concat(chunks);
}

type ObjectEvent = { role: Role; key: string; action: "put-intent" | "put-confirmed" | "delete-intent" | "delete-confirmed"; sha256?: string; size?: number };
export function scopedObjects(batch: Batch, adapter: (role: Role) => DeliveryObjects, inWindow: () => void,
  record: (event: ObjectEvent) => void = () => {}) {
  const assigned = new Map<string, string>();
  const reserved = new Set<string>();
  const next = new Map<Role, string>();
  function authorize(role: Role, action: string, key: string) {
    inWindow();
    assert.ok(batch.ossPermissionDraft[role]?.[action]?.includes(key), "I0202_OBJECT_SCOPE");
    return key;
  }
  function readKey(role: Role, key: string) { return authorize(role, "oss:GetObject", assigned.get(key) ?? key); }
  return {
    claimOutput(role: Role, name: string) {
      const key = authorize(role, "oss:PutObject", objectKey(batch, name));
      assert.ok(!reserved.has(key) && !next.has(role), "I0202_OUTPUT_ALREADY_ASSIGNED");
      next.set(role, key);
      reserved.add(key);
    },
    physical(role: Role, name: string) {
      return collectBytesFrom(adapter(role), readKey(role, objectKey(batch, name)));
    },
    objects(role: Role): DeliveryObjects {
      return {
        headObject: (key) => adapter(role).headObject(readKey(role, key)),
        getObjectStream: (key, options) => adapter(role).getObjectStream(readKey(role, key), options),
        async putObject(key, input, options) {
          const slot = next.get(role);
          assert.ok(slot && !assigned.has(key) && (
            (role === "worker" && /^learn\/packages\/[a-f0-9-]{36}\/\d+\.zip$/.test(key)) ||
            (role === "document" && /^learn\/documents\/[a-f0-9-]{36}\/source\.pdf$/.test(key))
          ), "I0202_OUTPUT_SCOPE");
          next.delete(role);
          assigned.set(key, slot);
          authorize(role, "oss:PutObject", slot);
          record({ role, key: slot, action: "put-intent" });
          const result = await adapter(role).putObject(slot, input,
            { ...options, maxBytes: Math.min(options.maxBytes, scopeI0202.outputCapBytes) });
          record({ role, key: slot, action: "put-confirmed", ...result });
          return result;
        },
        async deleteObject(key) {
          const remove = adapter(role).deleteObject;
          assert.ok(remove, "I0202_NO_DELETE_PORT");
          const slot = authorize(role, "oss:DeleteObject", assigned.get(key) ?? key);
          record({ role, key: slot, action: "delete-intent" });
          const result = await remove(slot);
          record({ role, key: slot, action: "delete-confirmed" });
          return result;
        },
      };
    },
  };
}
async function collectBytesFrom(adapter: DeliveryObjects, key: string) {
  return collectBytes(await adapter.getObjectStream(key));
}
