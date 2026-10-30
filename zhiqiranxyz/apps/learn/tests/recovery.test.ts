import { readFileSync } from "node:fs";
import { beforeAll, afterAll, beforeEach, afterEach, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { mkdir, rm, writeFile, readFile, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fixture, reset, person } from "./platform-fixture";
import { createDatabase } from "../src/server/platform/database.server";
import {
  createOperationsMaintenance,
  createRecoveryService,
  securityCheckpoint,
  runRetention,
  type AuthoritySeal,
  type RecoveryPort,
} from "../src/server/recovery.server";
import {
  operationsCommand,
  accountData,
  applyIdentityEvent,
} from "../src/server/operations.server";
const sha = (b: Buffer | string) =>
    createHash("sha256").update(b).digest("hex"),
  root = path.resolve(".artifacts/f0801-recovery");
let f: Awaited<ReturnType<typeof fixture>>,
  targets: PGlite[] = [],
  target: PGlite,
  clock: Date,
  serial = 0;
const recoverySourceDigest = sha(readFileSync("src/server/recovery.server.ts"));
const file = (key: string) => path.join(root, "objects", sha(key) + ".bin");
beforeAll(async () => {
  f = await fixture();
  await rm(root, { recursive: true, force: true });
}, 30000);
afterAll(async () => {
  await f?.pg.close();
});
afterEach(async () => {
  for (const p of targets) await p.close();
  targets = [];
});
beforeEach(async () => {
  await reset(f.pg);
  await rm(path.join(root, "objects"), { recursive: true, force: true });
  await mkdir(path.join(root, "objects"), { recursive: true });
  clock = new Date();
  for (const [key, body] of [
    ["learn/dev/objects/private.txt", "hello"],
    ["learn/dev/objects/course.txt", "world"],
  ]) {
    await writeFile(file(key), body);
    await f.pg.query(
      "UPDATE learn_storage_objects SET sha256=$1 WHERE object_key=$2",
      [sha(body), key],
    );
    await f.pg.query(
      "UPDATE learn_assets SET current_sha256=$1 WHERE object_key=$2",
      [sha(body), key],
    );
  }
});
function service() {
  const directory = path.join(root, "backups-" + ++serial);
  let current = f.db;
  const port: RecoveryPort = {
    async capture() {
      return {
        database: Buffer.from(await (await f.pg.dumpDataDir()).arrayBuffer()),
        objects: await Promise.all(
          (
            await f.pg.query<{ object_key: string }>(
              "SELECT object_key FROM learn_storage_objects WHERE state='ready'",
            )
          ).rows.map(async (r) => ({
            key: r.object_key,
            bytes: await readFile(file(r.object_key)),
          })),
        ),
      };
    },
    async install(bytes, objects, fence) {
      target = new PGlite(path.join(root, "restored-" + ++serial), {
        loadDataDir: new Blob([new Uint8Array(bytes)]),
      });
      await target.waitReady;
      targets.push(target);
      current = createDatabase({
        transaction: (work) => target.transaction(work),
      });
      await fence(current);
      for (const o of objects) await writeFile(file(o.key), o.bytes);
      return current;
    },
    readObject: (key) => readFile(file(key)),
    async removeObject(key) {
      await unlink(file(key)).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    },
  };
  const recovery = createRecoveryService({
    database: async () => current,
    port,
    backupDirectory: directory,
    authority: async () =>
      JSON.parse(
        await readFile(path.join(root, "independent-authority.json"), "utf8"),
      ) as AuthoritySeal,
    now: () => clock,
    sourceDigest: recoverySourceDigest,
  });
  return { recovery, directory, port };
}
async function seal() {
  const s = await securityCheckpoint(f.db);
  await writeFile(
    path.join(root, "independent-authority.json"),
    JSON.stringify(s),
  );
  return s;
}
it("F0801-RECOVERY actual native database/object restore replays deletion and revocation; old approvals, jobs and permissions stay suspended", async () => {
  await f.pg.exec(
    "INSERT INTO learn_invitations(id,subject_id,class_id,recipient_id,issued_by,token_hash,access_until,invite_until) VALUES('old-invite','s1','class1','u1','teacher',repeat('e',64),'2099-01-01','2090-01-01')",
  );
  await operationsCommand(f.db, person("u2"), "account", {
    action: "close_account",
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await f.pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-file','goal','g1','1')",
  );
  clock = new Date(Date.now() + 15 * 86400000);
  const { recovery } = service(),
    backup = await recovery.backup();
  await operationsCommand(f.db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='e1'");
  clock = new Date(Date.now() + 31 * 86400000);
  await runRetention(
    f.db,
    async (key) => {
      await unlink(file(key)).catch(() => {});
    },
    () => clock,
  );
  const authority = await seal();
  await writeFile(
    path.join(root, "restore-authority.json"),
    JSON.stringify(authority, null, 2) + "\n",
  );
  const result = await recovery.restore(backup.id, authority.head);
  expect(result.state).toBe("RECOVERED_WITH_ACCESS_SUSPENDED");
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT quarantined FROM learn_recovery_boundary",
      )
    ).rows[0].quarantined,
  ).toBe(false);
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT * FROM learn_accounts WHERE user_id='u2'",
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT objective FROM learn_goals WHERE id='g1'",
      )
    ).rows[0].objective,
  ).toBe("");
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT * FROM learn_enrollments WHERE active",
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT * FROM learn_download_targets WHERE active",
      )
    ).rows,
  ).toEqual([]);
  await expect(
    readFile(file("learn/dev/objects/private.txt")),
  ).rejects.toMatchObject({ code: "ENOENT" });
  const db = createDatabase({
    transaction: (work) => target.transaction(work),
  });
  await expect(accountData(db, person())).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await applyIdentityEvent(db, {
    userId: "u1",
    revision: 100,
    status: "active",
  });
  await db.transaction(async (c) => {
    await c.query("SELECT learn_recovery_confirm_actor('u1')");
  });
  expect((await accountData(db, person())).goals).toEqual([]);
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT active FROM learn_enrollments WHERE id='e1'",
      )
    ).rows[0].active,
  ).toBe(false);
  expect(
    (
      await target.query<{ state: string }>(
        "SELECT state FROM learn_invitations WHERE id='old-invite'",
      )
    ).rows[0].state,
  ).toBe("revoked");
  expect(
    (
      await target.query(
        "SELECT id FROM learn_classes WHERE state='active' OR alumni_access_enabled",
      )
    ).rows,
  ).toEqual([]);
  await writeFile(
    path.join(root, "restore-receipt.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_ACTUAL_RESTORE",
        verificationId: process.env.LEARN_VERIFICATION_ID ?? null,
        backupId: backup.id,
        databaseSha256: backup.databaseSha256,
        authorityHead: authority.head,
        deletedAccountAbsent: true,
        goalBodyErased: true,
        oldRightsSuspended: true,
        oldApprovalsSuspended: true,
        actualObjectDeletion: true,
        realCloudCalls: 0,
        performance: "NOT_RUN",
        gate: "NOT_RUN",
      },
      null,
      2,
    ) + "\n",
  );
}, 30000);
it("F0801-RESTORE-RESTORED latest restored personal records are not re-deleted by an older pending journal entry", async () => {
  await operationsCommand(f.db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  const d = (await accountData(f.db, person())).deletions[0];
  await operationsCommand(f.db, person(), "account", {
    action: "restore",
    id: d.id,
  });
  const { recovery } = service(),
    backup = await recovery.backup(),
    a = await seal();
  await recovery.restore(backup.id, a.head);
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT deleted,objective FROM learn_goals WHERE id='g1'",
      )
    ).rows[0],
  ).toEqual({ deleted: false, objective: "private goal" });
}, 30000);
it("F0801-FENCE missing/stale authority, journal gaps or changed current content leave installed targets quarantined", async () => {
  const { recovery } = service(),
    backup = await recovery.backup(),
    a = await seal();
  await expect(
    recovery.restore(backup.id, "0".repeat(64)),
  ).rejects.toMatchObject({ code: "RECOVERY_AUTHORITY_MISSING" });
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT quarantined FROM learn_recovery_boundary",
      )
    ).rows[0].quarantined,
  ).toBe(true);
  const bad = structuredClone(a);
  bad.checkpoint.events.splice(1, 1);
  bad.head = sha(JSON.stringify(bad.checkpoint));
  await writeFile(
    path.join(root, "independent-authority.json"),
    JSON.stringify(bad),
  );
  await expect(recovery.restore(backup.id, bad.head)).rejects.toMatchObject({
    code: "RECOVERY_JOURNAL_GAP",
  });
  a.checkpoint.current.unrestored = "a".repeat(64);
  a.head = sha(JSON.stringify(a.checkpoint));
  await writeFile(
    path.join(root, "independent-authority.json"),
    JSON.stringify(a),
  );
  await expect(recovery.restore(backup.id, a.head)).rejects.toMatchObject({
    code: "RECOVERY_CURRENT_MISMATCH",
  });
  expect(
    (
      await target.query<Record<string, any>>(
        "SELECT quarantined FROM learn_recovery_boundary",
      )
    ).rows[0].quarantined,
  ).toBe(true);
}, 30000);
it("F0801-BACKUPS actual snapshot hash rejects corruption; controlled 30-day pruning keeps younger backup then physically removes expired archive", async () => {
  const { recovery, directory } = service(),
    backup = await recovery.backup(),
    p = path.join(directory, backup.id, "database.bin"),
    original = await readFile(p);
  await writeFile(p, "bad");
  await expect(
    recovery.restore(backup.id, "0".repeat(64)),
  ).rejects.toMatchObject({ code: "BACKUP_CORRUPT" });
  await writeFile(p, original);
  clock = new Date(Date.parse(backup.expiresAt) - 1);
  expect((await recovery.prune()).removed).toBe(0);
  clock = new Date(backup.expiresAt);
  await expect(
    recovery.restore(backup.id, "0".repeat(64)),
  ).rejects.toMatchObject({ code: "BACKUP_EXPIRED" });
  expect((await recovery.prune()).removed).toBe(1);
  await expect(readFile(p)).rejects.toMatchObject({ code: "ENOENT" });
}, 30000);
it("F0801-DAILY actual daily maintenance composes native backup, independent authority and pruning once across worker restarts", async () => {
  const { recovery, port, directory } = service(),
    make = () =>
      createOperationsMaintenance({
        database: async () => f.db,
        backup: () => recovery.backup(),
        prune: () => recovery.prune(),
        archiveAuthority: async (s) => {
          await writeFile(
            path.join(root, "maintenance-authority.json"),
            JSON.stringify(s),
          );
        },
        removeObject: (k) => port.removeObject(k),
        now: () => clock,
      });
  const result = await make().tick("daily-worker");
  expect(result?.state).toBe("succeeded");
  if (result?.state !== "succeeded" || !result.backupId)
    throw Error("missing actual backup");
  const manifest = JSON.parse(
    await readFile(
      path.join(directory, result.backupId, "manifest.json"),
      "utf8",
    ),
  );
  const body = await readFile(
    path.join(directory, result.backupId, "database.bin"),
  );
  expect(sha(body)).toBe(manifest.databaseSha256);
  expect(await make().tick("restarted-worker")).toBe(null);
  await writeFile(
    path.join(root, "daily-receipt.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_ACTUAL_DAILY_BACKUP",
        backupId: result.backupId,
        databaseSha256: sha(body),
        independentAuthority: true,
        secondWorker: "NO_DUPLICATE",
        realCloudCalls: 0,
        rpo: "NOT_RUN",
        rto: "NOT_RUN",
      },
      null,
      2,
    ) + "\n",
  );
}, 30000);
it("F0801-IDENTITY-REPLAY latest central disable is replayed; stale active identity from an old snapshot cannot confirm the restored actor", async () => {
  await applyIdentityEvent(f.db, {
    userId: "u2",
    revision: 1,
    status: "active",
  });
  const { recovery } = service(),
    backup = await recovery.backup();
  await applyIdentityEvent(f.db, {
    userId: "u2",
    revision: 2,
    status: "disabled",
  });
  const a = await seal();
  await recovery.restore(backup.id, a.head);
  expect(
    (
      await target.query<{ status: string }>(
        "SELECT status FROM learn_account_events WHERE user_id='u2'",
      )
    ).rows[0].status,
  ).toBe("disabled");
  await expect(
    target.query("SELECT learn_recovery_confirm_actor('u2')"),
  ).rejects.toMatchObject({ code: "42501" });
}, 30000);
it("F0801-BACKUPS partial snapshot failure stays non-restorable and expires even after source revision changes", async () => {
  const { port, directory } = service();
  const recovery = createRecoveryService({
    database: async () => f.db,
    port: {
      ...port,
      capture: async () => {
        throw Error("capture failed");
      },
    },
    backupDirectory: directory,
    authority: seal,
    now: () => clock,
    sourceDigest: "b".repeat(64),
  });
  await expect(recovery.backup()).rejects.toThrow("capture failed");
  const { readdir } = await import("node:fs/promises"),
    id = (await readdir(directory))[0];
  await expect(recovery.restore(id, "0".repeat(64))).rejects.toMatchObject({
    code: "ENOENT",
  });
  clock = new Date(clock.getTime() + 30 * 86400000);
  const newer = createRecoveryService({
    database: async () => f.db,
    port,
    backupDirectory: directory,
    authority: seal,
    now: () => clock,
    sourceDigest: "c".repeat(64),
  });
  expect((await newer.prune()).removed).toBe(1);
}, 30000);
