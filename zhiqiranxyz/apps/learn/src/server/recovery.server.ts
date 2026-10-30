import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, readdir, rm, lstat } from "node:fs/promises";
import path from "node:path";
import { DataError, type LearnDatabase } from "./platform/database.server";
const sha = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
async function save(file: string, bytes: Buffer | string) {
  const h = await open(file, "wx", 0o600);
  try {
    await h.writeFile(bytes);
    await h.sync();
  } finally {
    await h.close();
  }
}
export type SecurityCheckpoint = {
  events: {
    seq: number;
    event: { table: string; operation: string; row: Record<string, unknown> };
  }[];
  current: Record<string, string>;
  objects: { key: string; sha256: string; size: number; state: string }[];
};
export type AuthoritySeal = { head: string; checkpoint: SecurityCheckpoint };
export type RecoveryProvenance = {
  databaseFingerprint: string;
  objectStoreFingerprint: string;
};
export interface RecoveryPort {
  // Provider must take a consistent DB+object snapshot and prevent concurrent writes.
  capture(): Promise<{
    database: Buffer;
    objects: { key: string; bytes: Buffer }[];
    provenance?: RecoveryProvenance;
  }>;
  // Restore into an isolated, unserved target. Execute fence before exposing its connection.
  install(
    database: Buffer,
    objects: { key: string; bytes: Buffer }[],
    fence: (db: LearnDatabase) => Promise<void>,
    provenance?: RecoveryProvenance,
  ): Promise<LearnDatabase>;
  readObject(key: string): Promise<Buffer>;
  removeObject(key: string): Promise<unknown>;
}
export async function securityCheckpoint(
  db: LearnDatabase,
): Promise<AuthoritySeal> {
  const checkpoint = await db.transaction(
    async (c) =>
      (
        await c.query<{ data: SecurityCheckpoint }>(
          "SELECT public.learn_recovery_checkpoint() data",
        )
      ).rows[0].data,
  );
  return { head: sha(JSON.stringify(checkpoint)), checkpoint };
}
export function validateSeal(seal: AuthoritySeal, expectedHead: string) {
  if (
    !/^[a-f0-9]{64}$/.test(expectedHead) ||
    seal.head !== expectedHead ||
    sha(JSON.stringify(seal.checkpoint)) !== expectedHead
  )
    throw new DataError("RECOVERY_AUTHORITY_MISSING");
  let last = 0;
  for (const e of seal.checkpoint.events) {
    if (
      !Number.isSafeInteger(e.seq) ||
      e.seq <= last ||
      (last !== 0 && e.seq !== last + 1)
    )
      throw new DataError("RECOVERY_JOURNAL_GAP");
    last = e.seq;
  }
}
export async function runRetention(
  db: LearnDatabase,
  remove: (key: string) => Promise<unknown>,
  now = () => new Date(),
) {
  const result = await db.transaction(
    async (c) =>
      (
        await c.query<{ data: unknown }>(
          "SELECT public.learn_retention_run($1) data",
          [now().toISOString()],
        )
      ).rows[0].data,
  );
  const pending = await db.transaction(
    async (c) =>
      (
        await c.query<{ object_key: string }>(
          "SELECT object_key FROM public.learn_personal_purge_pending()",
        )
      ).rows,
  );
  for (const r of pending) {
    await remove(r.object_key);
    await db.transaction(async (c) => {
      await c.query("SELECT public.learn_personal_purge_finish($1)", [
        r.object_key,
      ]);
    });
  }
  return { result, deletedObjects: pending.length };
}
// Privileged administrative service; Web/ZIP/converter receive none of these ports.
export function createRecoveryService(input: {
  database: () => Promise<LearnDatabase>;
  port: RecoveryPort;
  backupDirectory: string;
  authority: () => Promise<AuthoritySeal>;
  now?: () => Date;
  sourceDigest: string;
}) {
  const now = input.now ?? (() => new Date()),
    root = path.resolve(input.backupDirectory);
  if (!/^[a-f0-9]{64}$/.test(input.sourceDigest))
    throw new DataError("INVALID_RECOVERY_SOURCE");
  const rpc = (db: LearnDatabase, sql: string, args: unknown[] = []) =>
    db.transaction(async (c) => {
      await c.query(sql, args);
    });
  const loc = (id: string) => {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new DataError("INVALID_BACKUP");
    return path.join(root, id);
  };
  async function metadata(id: string, pruning = false) {
    const dir = loc(id);
    if ((await lstat(dir)).isSymbolicLink())
      throw new DataError("INVALID_BACKUP");
    const m = JSON.parse(
      await readFile(
        path.join(dir, pruning ? "attempt.json" : "manifest.json"),
        "utf8",
      ),
    );
    if (
      m.id !== id ||
      (!pruning && m.sourceDigest !== input.sourceDigest) ||
      !Number.isFinite(Date.parse(m.createdAt)) ||
      Date.parse(m.expiresAt) !== Date.parse(m.createdAt) + 30 * 86400000
    )
      throw new DataError("INVALID_BACKUP");
    return m;
  }
  return {
    async backup() {
      await mkdir(root, { recursive: true, mode: 0o700 });
      const id = randomUUID(),
        dir = loc(id),
        createdAt = now(),
        dates = {
          id,
          createdAt: createdAt.toISOString(),
          expiresAt: new Date(
            createdAt.getTime() + 30 * 86400000,
          ).toISOString(),
          sourceDigest: input.sourceDigest,
        };
      await mkdir(dir, { mode: 0o700 });
      await save(path.join(dir, "attempt.json"), JSON.stringify(dates));
      const db = await input.database(),
        seal = await securityCheckpoint(db),
        captured = await input.port.capture(),
        after = await securityCheckpoint(db);
      if (after.head !== seal.head) throw new DataError("BACKUP_CHANGED");
      const resources = [];
      for (const object of captured.objects) {
        const name = sha(object.key) + ".bin";
        await save(path.join(dir, name), object.bytes);
        resources.push({
          key: object.key,
          file: name,
          sha256: sha(object.bytes),
          size: object.bytes.length,
        });
      }
      for (const o of seal.checkpoint.objects) {
        const r = resources.find((r) => r.key === o.key);
        if (!r || r.sha256 !== o.sha256 || r.size !== Number(o.size))
          throw new DataError("BACKUP_OBJECT_MISSING");
      }
      await save(path.join(dir, "database.bin"), captured.database);
      const m = {
        ...dates,
        databaseSha256: sha(captured.database),
        ...(captured.provenance ? { provenance: captured.provenance } : {}),
        checkpointHead: seal.head,
        checkpointSeq: seal.checkpoint.events.at(-1)?.seq ?? 0,
        objects: resources,
      };
      await save(
        path.join(dir, "manifest.json"),
        JSON.stringify(m, null, 2) + "\n",
      );
      const h = await open(dir, "r");
      try {
        await h.sync();
      } finally {
        await h.close();
      }
      return m;
    },
    async restore(id: string, expectedAuthorityHead: string) {
      const m = await metadata(id);
      if (Date.parse(m.expiresAt) <= now().getTime())
        throw new DataError("BACKUP_EXPIRED");
      const database = await readFile(path.join(loc(id), "database.bin"));
      if (sha(database) !== m.databaseSha256)
        throw new DataError("BACKUP_CORRUPT");
      const objects = [];
      for (const r of m.objects) {
        if (r.file !== sha(r.key) + ".bin")
          throw new DataError("BACKUP_CORRUPT");
        const bytes = await readFile(path.join(loc(id), r.file));
        if (sha(bytes) !== r.sha256 || bytes.length !== r.size)
          throw new DataError("BACKUP_CORRUPT");
        objects.push({ key: r.key, bytes });
      }
      const db = await input.port.install(
        database,
        objects,
        (db) => rpc(db, "SELECT public.learn_recovery_lock()"),
        m.provenance,
      );
      // Failures after installation intentionally leave the isolated target fenced.
      const seal = await input.authority();
      validateSeal(seal, expectedAuthorityHead);
      if ((seal.checkpoint.events.at(-1)?.seq ?? 0) < m.checkpointSeq)
        throw new DataError("RECOVERY_JOURNAL_GAP");
      await rpc(db, "SELECT public.learn_recovery_replay($1::jsonb)", [
        JSON.stringify(seal.checkpoint),
      ]);
      const restored = await securityCheckpoint(db);
      if (
        JSON.stringify(Object.entries(restored.checkpoint.current).sort()) !==
        JSON.stringify(Object.entries(seal.checkpoint.current).sort())
      )
        throw new DataError("RECOVERY_CURRENT_MISMATCH");
      for (const o of restored.checkpoint.objects) {
        const bytes = await input.port.readObject(o.key);
        if (sha(bytes) !== o.sha256 || bytes.length !== Number(o.size))
          throw new DataError("RECOVERY_OBJECT_MISMATCH");
      }
      await runRetention(db, (k) => input.port.removeObject(k), now);
      await rpc(db, "SELECT public.learn_recovery_open($1)", [seal.head]);
      return {
        state: "RECOVERED_WITH_ACCESS_SUSPENDED",
        authorityHead: seal.head,
        sourceDigest: input.sourceDigest,
        rights: "FRESH_CONFIRMATION_REQUIRED",
        gate: "NOT_RUN",
      };
    },
    async prune() {
      let removed = 0;
      await mkdir(root, { recursive: true, mode: 0o700 });
      for (const e of await readdir(root, { withFileTypes: true })) {
        if (!e.isDirectory() || !/^[a-f0-9-]{36}$/.test(e.name)) continue;
        const m = await metadata(e.name, true);
        if (Date.parse(m.expiresAt) <= now().getTime()) {
          await rm(loc(e.name), { recursive: true });
          removed++;
        }
      }
      return { removed };
    },
  };
}

export function createOperationsMaintenance(input: {
  database: () => Promise<LearnDatabase>;
  backup: () => Promise<{ id: string }>;
  prune: () => Promise<unknown>;
  archiveAuthority: (seal: AuthoritySeal) => Promise<void>;
  removeObject: (key: string) => Promise<unknown>;
  now?: () => Date;
}) {
  const now = input.now ?? (() => new Date());
  return {
    async tick(worker: string) {
      const db = await input.database(),
        claim = await db.transaction(
          async (c) =>
            (
              await c.query<{
                data: {
                  day: string;
                  worker: string;
                  generation: number;
                } | null;
              }>("SELECT public.learn_claim_maintenance($1,$2) data", [
                worker,
                now().toISOString(),
              ])
            ).rows[0].data,
        );
      if (!claim) return null;
      const finish = (backup: string | null, ok: boolean) =>
        db.transaction(async (c) => {
          await c.query(
            "SELECT public.learn_finish_maintenance($1::jsonb,$2,$3,$4)",
            [JSON.stringify(claim), backup, ok, now().toISOString()],
          );
        });
      try {
        await runRetention(db, input.removeObject, now);
        // Independent storage port must survive restoration of the business volume.
        await input.archiveAuthority(await securityCheckpoint(db));
        const backup = await input.backup();
        await input.prune();
        await finish(backup.id, true);
        return { state: "succeeded", backupId: backup.id };
      } catch {
        await finish(null, false);
        return { state: "failed", code: "MAINTENANCE_FAILED" };
      }
    },
  };
}
