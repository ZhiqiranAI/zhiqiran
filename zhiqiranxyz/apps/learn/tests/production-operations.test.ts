import { beforeAll, afterAll, beforeEach, afterEach, it, expect } from "vitest";
import {
  mkdtemp,
  readFile,
  writeFile,
  rm,
  mkdir,
  lstat,
  realpath,
  cp,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { Readable } from "node:stream";
import { fixture, reset, person } from "./platform-fixture";
import { runtimeDatabase } from "../src/server/workspace.server";
import {
  configuredProductionDatabase,
  archiveConfiguration,
} from "../src/server/platform/production-database.server";
import { operationsCommand } from "../src/server/operations.server";
import { createProductionOperations } from "../src/server/production-operations.server";
import {
  operationsConfiguration,
  databaseIdentity,
  digest,
  type RestoreApproval,
} from "../src/server/operations-config.server";
import {
  createPostgresRecoveryPort,
  toolEnvironment,
  runPostgresTool,
  type ToolRequest,
} from "../src/server/postgres-recovery.server";
import type { TransactionDriver } from "../src/server/platform/database.server";
import type { DeliveryObjects } from "../src/server/delivery-objects.server";
import {
  createProductionSecurityArchive,
  createFileSecurityArchive,
} from "../scripts/security-archive.mjs";
let f: Awaited<ReturnType<typeof fixture>>, dir: string;
const targets: PGlite[] = [],
  out = path.resolve(".artifacts/f0801-repair");
beforeAll(async () => {
  f = await fixture();
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime;CREATE ROLE learn_worker_runtime;",
  );
  await mkdir(out, { recursive: true });
}, 30000);
afterAll(async () => {
  await f.pg.close();
  for (const p of targets) await p.close();
});
beforeEach(async () => {
  await reset(f.pg);
  dir = await mkdtemp(path.join(await realpath(tmpdir()), "learn-ops-repair-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});
function env(mode = "backup") {
  return {
    LEARN_ADAPTER_MODE: "real",
    LEARN_OPERATIONS_ENABLED: "true",
    LEARN_OPERATIONS_MODE: mode,
    LEARN_OPERATIONS_DATABASE_USER: "backup_admin",
    DATABASE_URL:
      "postgres://backup_admin:fixture-password@rds.example.test/learn",
    DB_SSL_MODE: "verify-full",
    DB_SSL_CA_FILE: "/mounted/ca.pem",
    LEARN_SECURITY_ARCHIVE_DIRECTORY: path.join(dir, "source-archive"),
    LEARN_SECURITY_ARCHIVE_STORAGE_ID: "source-security-volume",
    LEARN_SECURITY_ARCHIVE_SHARED: "true",
    LEARN_BACKUP_DIRECTORY: path.join(dir, "backups"),
    LEARN_BACKUP_STORAGE_ID: "backup-volume",
    LEARN_OPERATIONS_OBJECT_STORE_ID: "source-objects",
    LEARN_PG_TOOL_MAJOR: "17",
    LEARN_OSS_BUCKET: "source-bucket",
    LEARN_OSS_ENDPOINT: "https://oss.example.test",
    LEARN_OSS_ROOT_PREFIX: "learn/",
  };
}
const local: TransactionDriver["transaction"] = (work) =>
  f.pg.transaction(work);
function store(map: Map<string, Buffer>): DeliveryObjects {
  return {
    async headObject(k) {
      if (!map.has(k)) throw Error("missing");
      return { size: map.get(k)!.length };
    },
    async getObjectStream(k) {
      return { stream: Readable.from([map.get(k)!]) };
    },
    async putObject(k, input) {
      const chunks = [];
      for await (const b of input) chunks.push(Buffer.from(b));
      const bytes = Buffer.concat(chunks);
      map.set(k, bytes);
      return { sha256: digest(bytes), size: bytes.length };
    },
    async deleteObject(k) {
      map.delete(k);
    },
  };
}
async function prepareObjects() {
  const map = new Map([
    ["learn/dev/objects/private.txt", Buffer.from("own bytes")],
    ["learn/dev/objects/course.txt", Buffer.from("course bytes")],
  ]);
  for (const [key, b] of map) {
    await f.pg.query(
      "UPDATE learn_storage_objects SET sha256=$1,size=$2 WHERE object_key=$3",
      [digest(b), b.length, key],
    );
    await f.pg.query(
      "UPDATE learn_assets SET current_sha256=$1 WHERE object_key=$2",
      [digest(b), key],
    );
  }
  return map;
}
function sqlPort(
  holder: { pg: PGlite },
  environment: ReturnType<typeof env>,
  empty = () => false,
): TransactionDriver["transaction"] {
  return (work) =>
    holder.pg.transaction((tx) =>
      work({
        async query(text, params = []) {
          if (text.includes("current_database() db"))
            return {
              rows: [
                {
                  db: new URL(environment.DATABASE_URL).pathname.slice(1),
                  role: "backup_admin",
                  version: 170000,
                  objects: empty() ? 0 : 1,
                  functions: empty() ? 0 : 1,
                  can_dump: true,
                },
              ] as never[],
            };
          if (text.includes("pg_export_snapshot"))
            return { rows: [{ snapshot: "00000001-00000001-1" }] as never[] };
          return tx.query(text, params) as never;
        },
      }),
    );
}
function tools(
  snapshot: Buffer,
  requests: ToolRequest[],
  restore?: (sql: string) => Promise<void>,
) {
  return async (r: ToolRequest) => {
    requests.push(r);
    expect(r.args.join(" ")).not.toContain("fixture-password");
    expect(Object.keys(r.environment)).not.toContain("HOME");
    expect(Object.keys(r.environment)).not.toContain("AWS_ACCESS_KEY_ID");
    if (r.args[0] === "--version") return "tool (PostgreSQL) 17.6\n";
    const file = r.args.find((s) => s.startsWith("--file="))?.slice(7);
    if (path.basename(r.binary) === "pg_dump") {
      expect(r.args).toContain("--snapshot=00000001-00000001-1");
      await writeFile(file!, snapshot, { mode: 0o600 });
    } else if (r.args[0] === "--list")
      return "1; 2615 2200 SCHEMA - public backup_admin\n2; 1259 1 TABLE public learn_accounts backup_admin\n";
    else if (path.basename(r.binary) === "pg_restore") {
      expect(r.args.some((a) => /clean|create|disable-triggers/.test(a))).toBe(
        false,
      );
      await writeFile(file!, "-- local injected protocol fixture\n", {
        mode: 0o600,
      });
    } else {
      expect(r.args).toContain("--single-transaction");
      expect(r.args).toContain("--set=ON_ERROR_STOP=1");
      const sql = await readFile(file!, "utf8");
      expect(sql).toContain("REVOKE ALL ON ALL FUNCTIONS");
      expect(sql).toContain("learn_recovery_lock()");
      await restore?.(sql);
    }
    return "";
  };
}
it("F0801-R2-INJECT runtime real factory now injects the configured durable archive; delete and close complete on actual local SQL", async () => {
  const e = env(),
    db = await runtimeDatabase("real", { environment: e, transaction: local });
  await operationsCommand(db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await operationsCommand(db, person("u2"), "account", {
    action: "close_account",
    confirm: "DELETE_AFTER_30_DAYS",
  });
  expect(
    (
      await f.pg.query<{ deleted: boolean }>(
        "SELECT deleted FROM learn_goals WHERE id='g1'",
      )
    ).rows[0].deleted,
  ).toBe(true);
  expect(
    (
      await f.pg.query<{ active: boolean }>(
        "SELECT active FROM learn_accounts WHERE user_id='u2'",
      )
    ).rows[0].active,
  ).toBe(false);
  const latest = await createFileSecurityArchive(
    e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
  ).latest();
  expect(latest.checkpoint.events.length).toBeGreaterThan(0);
  await writeFile(
    path.join(out, "injection.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_PRODUCTION_FACTORY_INJECTION",
        actions: ["delete_goal", "close_account"],
        head: latest.head,
        realCloudCalls: 0,
        gate: "FAIL_GF003_OPEN",
      },
      null,
      2,
    ),
  );
});
it("F0801-R2-CONFIG missing shared independent archive config fails before a database/credential transport is touched", async () => {
  const e = env();
  let calls = 0;
  for (const patch of [
    { LEARN_SECURITY_ARCHIVE_DIRECTORY: "" },
    { LEARN_SECURITY_ARCHIVE_STORAGE_ID: "" },
    { LEARN_SECURITY_ARCHIVE_SHARED: "false" },
  ])
    await expect(
      configuredProductionDatabase({
        environment: { ...e, ...patch },
        transaction: async () => {
          calls++;
          throw Error();
        },
      }),
    ).rejects.toMatchObject({ code: "SECURITY_ARCHIVE_NOT_CONFIGURED" });
  expect(calls).toBe(0);
  expect(() =>
    archiveConfiguration({
      ...e,
      LEARN_SECURITY_ARCHIVE_DIRECTORY: "relative",
    }),
  ).toThrow();
});
it("F0801-R2-ARCHIVE independent instances reject a busy writer; nested administrative snapshot can reuse its own lock", async () => {
  const root = path.join(dir, "lock"),
    a = await createProductionSecurityArchive(root),
    b = await createProductionSecurityArchive(root);
  await a.exclusive(async () => {
    expect(await a.exclusive(async () => 7)).toBe(7);
    await expect(b.exclusive(async () => 1)).rejects.toThrow(
      "SECURITY_ARCHIVE_BUSY_OR_UNCERTAIN",
    );
  });
  expect(await b.exclusive(async () => 9)).toBe(9);
  const identityA = await createProductionSecurityArchive(root, {
    identity: "database-A",
  });
  await identityA.exclusive(async () => 1);
  const identityB = await createProductionSecurityArchive(root, {
    identity: "database-B",
  });
  await expect(identityB.exclusive(async () => 1)).rejects.toThrow(
    "SECURITY_ARCHIVE_WRONG_STORAGE",
  );
  await mkdir(path.join(root, "writer.lock"));
  const restarted = await createProductionSecurityArchive(root);
  await expect(restarted.exclusive(async () => 1)).rejects.toThrow(
    "SECURITY_ARCHIVE_BUSY_OR_UNCERTAIN",
  );
});
it("F0801-R2-ARCHIVE waits for a short competing transaction before running work once", async () => {
  const root = path.join(dir, "short-lock"),
    first = await createProductionSecurityArchive(root),
    second = await createProductionSecurityArchive(root);
  const events: string[] = [];
  let entered!: () => void;
  let release!: () => void;
  const lockEntered = new Promise<void>((resolve) => { entered = resolve; });
  const released = new Promise<void>((resolve) => { release = resolve; });
  const writer = first.exclusive(async () => {
    events.push("entered");
    entered();
    await released;
    events.push("finished");
  });
  await lockEntered;
  const next = second.exclusive(async () => {
    events.push("next");
  });
  setTimeout(release, 60);
  await Promise.all([writer, next]);
  expect(events).toEqual(["entered", "finished", "next"]);
});
it("F0801-R2-ARCHIVE unknown confirmation persists pending and lock, refuses restart; no automatic cleanup", async () => {
  const e = env(),
    a = await createProductionSecurityArchive(
      e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
    ),
    db = await configuredProductionDatabase({
      environment: e,
      transaction: local,
      archive: {
        exclusive: a.exclusive,
        stage: a.stage,
        committed: async () => {
          throw Error("unknown fsync");
        },
      },
    });
  await expect(
    operationsCommand(db, person(), "account", {
      action: "delete_goal",
      id: "g1",
      revision: 1,
      confirm: "DELETE_AFTER_30_DAYS",
    }),
  ).rejects.toMatchObject({ code: "DATABASE_UNAVAILABLE" });
  expect(
    (
      await f.pg.query<{ deleted: boolean }>(
        "SELECT deleted FROM learn_goals WHERE id='g1'",
      )
    ).rows[0].deleted,
  ).toBe(true);
  expect(
    (
      await lstat(path.join(e.LEARN_SECURITY_ARCHIVE_DIRECTORY, "pending.json"))
    ).isFile(),
  ).toBe(true);
  const restarted = await runtimeDatabase("real", {
    environment: e,
    transaction: local,
  });
  await expect(restarted.transaction(async () => 1)).rejects.toMatchObject({
    code: "DATABASE_UNAVAILABLE",
  });
  const admin = await createProductionOperations({
    environment: e,
    transaction: local,
    objects: async () => store(new Map()),
    runner: async () => {
      throw Error("must not execute");
    },
  });
  expect(await admin.inspect()).toMatchObject({
    pending: true,
    writerLocked: true,
    queryOnly: true,
  });
  await cp(
    e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
    path.join(out, "unknown-archive"),
    { recursive: true },
  );
});
it("F0801-R2-CONFIG admin config refuses ordinary runtime roles, same/overlapping volumes and non-isolated physical restore target", () => {
  const e = env();
  for (const patch of [
    { LEARN_OPERATIONS_ENABLED: "false" },
    { LEARN_BACKUP_DIRECTORY: e.LEARN_SECURITY_ARCHIVE_DIRECTORY },
    { LEARN_BACKUP_STORAGE_ID: e.LEARN_SECURITY_ARCHIVE_STORAGE_ID },
    { LEARN_OPERATIONS_MODE: "restore" },
    { LEARN_PG_DUMP_BINARY: "/bin/sh" },
    {
      LEARN_OPERATIONS_DATABASE_USER: "learn_web_runtime",
      DATABASE_URL:
        "postgres://learn_web_runtime:fixture@rds.example.test/learn",
    },
  ])
    expect(() => operationsConfiguration({ ...e, ...patch })).toThrow();
});
it("F0801-R2-PG tool environment contains only explicit PostgreSQL/TLS config; native tools cannot launch from F", async () => {
  const e = env(),
    cfg = operationsConfiguration(e),
    child = toolEnvironment(cfg, dir);
  expect(child.PGSSLMODE).toBe("verify-full");
  expect(child.PGSSLROOTCERT).toBe("/mounted/ca.pem");
  expect(child.PGPASSWORD).toBe("fixture-password");
  expect(Object.keys(child)).not.toContain("NODE_OPTIONS");
  expect(() =>
    runPostgresTool({
      binary: cfg.binaries.dump,
      args: [],
      environment: child,
      directory: dir,
    }),
  ).toThrow("POSTGRES_TOOLS_DISABLED");
});
it("F0801-R2-PG actual production capture uses exported SQL snapshot and bounded current object bytes with provenance", async () => {
  const e = env(),
    map = await prepareObjects(),
    requests: ToolRequest[] = [],
    holder = { pg: f.pg };
  const service = await createProductionOperations({
    environment: e,
    transaction: sqlPort(holder, e),
    objects: async () => store(map),
    runner: tools(Buffer.from("PGDMP-local-controlled-transport"), requests),
  });
  const backup = await service.backup();
  expect(backup.objects).toHaveLength(2);
  expect(backup.provenance?.databaseFingerprint).toBe(
    databaseIdentity(e.DATABASE_URL),
  );
  expect(requests.some((r) => path.basename(r.binary) === "pg_dump")).toBe(
    true,
  );
  expect(backup.databaseSha256).toBe(
    digest(Buffer.from("PGDMP-local-controlled-transport")),
  );
  await writeFile(
    path.join(out, "backup-protocol.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_POSTGRES_PROTOCOL",
        manifest: backup,
        commands: requests.map((r) => ({
          binary: path.basename(r.binary),
          args: r.args,
          environmentKeys: Object.keys(r.environment),
        })),
        nativePgTools: "NOT_RUN",
        realCloudCalls: 0,
      },
      null,
      2,
    ),
  );
});
it("F0801-R2-PG version mismatch and wrong object hash fail without a restorable completed backup", async () => {
  const e = env(),
    map = await prepareObjects(),
    requests: ToolRequest[] = [],
    tx = sqlPort({ pg: f.pg }, e);
  let badVersion = true;
  const runner = tools(Buffer.from("PGDMP-ok"), requests);
  const s = await createProductionOperations({
    environment: e,
    transaction: tx,
    objects: async () => store(map),
    runner: async (r) =>
      r.args[0] === "--version" && badVersion
        ? "tool (PostgreSQL) 15.9"
        : runner(r),
  });
  await expect(s.backup()).rejects.toMatchObject({
    code: "POSTGRES_TOOL_VERSION_MISMATCH",
  });
  badVersion = false;
  map.set("learn/dev/objects/private.txt", Buffer.from("bad bytes"));
  await expect(s.backup()).rejects.toMatchObject({
    code: "BACKUP_OBJECT_MISMATCH",
  });
});
it("F0801-R2-MAINTENANCE daily production composition backs up once, persists across factory restart and stops new claims on shutdown", async () => {
  const e = env(),
    map = await prepareObjects(),
    requests: ToolRequest[] = [],
    ports = {
      environment: e,
      transaction: sqlPort({ pg: f.pg }, e),
      objects: async () => store(map),
      runner: tools(Buffer.from("PGDMP-maintenance"), requests),
    };
  const s = await createProductionOperations(ports);
  expect((await s.maintenance("worker-a"))?.state).toBe("succeeded");
  expect(
    await (await createProductionOperations(ports)).maintenance("worker-b"),
  ).toBeNull();
  expect(
    requests.filter(
      (r) => path.basename(r.binary) === "pg_dump" && r.args[0] !== "--version",
    ),
  ).toHaveLength(1);
  const abort = new AbortController();
  abort.abort();
  await s.run("worker-c", abort.signal, async () => {
    throw Error("must not wait");
  });
  await writeFile(
    path.join(out, "maintenance.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_PRODUCTION_MAINTENANCE",
        rows: (
          await f.pg.query(
            "SELECT day,state,attempts,backup_id FROM learn_maintenance_runs",
          )
        ).rows,
        realCloudCalls: 0,
      },
      null,
      2,
    ),
  );
});
it("F0801-R2-RESTORE formal restore composition isolates empty target, hardens in one transaction, replays late deletion and never restores old grants", async () => {
  const e = env(),
    map = await prepareObjects();
  await f.pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-file','goal','g1','1');INSERT INTO learn_current_courses VALUES('s1','{\"controlledCurrent\":true}',repeat('c',64));",
  );
  const bytes = Buffer.from(await (await f.pg.dumpDataDir()).arrayBuffer()),
    archiveBytes = Buffer.concat([Buffer.from("PGDMP"), bytes]),
    requests: ToolRequest[] = [];
  let clock = new Date(Date.now() + 15 * 86400000);
  const src = await createProductionOperations({
    environment: e,
    transaction: sqlPort({ pg: f.pg }, e),
    objects: async () => store(map),
    runner: tools(archiveBytes, requests),
    now: () => clock,
  });
  const backup = await src.backup();
  const sourceDb = await runtimeDatabase("real", {
    environment: e,
    transaction: local,
  });
  await operationsCommand(sourceDb, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  const authority = await createFileSecurityArchive(
    e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
  ).latest();
  clock = new Date(Date.now() + 31 * 86400000);
  const targetEnv = {
    ...e,
    LEARN_OPERATIONS_MODE: "restore",
    DATABASE_URL:
      "postgres://backup_admin:fixture-password@target.example.test/learn_restored",
    LEARN_SECURITY_ARCHIVE_DIRECTORY: path.join(dir, "target-archive"),
    LEARN_SECURITY_ARCHIVE_STORAGE_ID: "target-security-volume",
    LEARN_OPERATIONS_OBJECT_STORE_ID: "target-objects",
    LEARN_OSS_BUCKET: "target-bucket",
    LEARN_RECOVERY_TARGET_ISOLATED: "true",
    LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT: databaseIdentity(
      e.DATABASE_URL,
    ),
    LEARN_RECOVERY_SOURCE_OBJECT_STORE_ID: e.LEARN_OPERATIONS_OBJECT_STORE_ID,
    LEARN_RECOVERY_SOURCE_OBJECT_STORE_FINGERPRINT:
      operationsConfiguration(e).objectStoreFingerprint,
    LEARN_RECOVERY_SOURCE_ARCHIVE_STORAGE_ID:
      e.LEARN_SECURITY_ARCHIVE_STORAGE_ID,
    LEARN_RECOVERY_AUTHORITY_DIRECTORY: e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
  };
  const holder = { pg: new PGlite() };
  await holder.pg.waitReady;
  targets.push(holder.pg);
  let restored = false;
  const targetMap = new Map<string, Buffer>(),
    permissions = await readFile("db/initialization/permissions.sql");
  const restore = await createProductionOperations({
    environment: targetEnv,
    transaction: sqlPort(holder, targetEnv, () => !restored),
    objects: async () => store(targetMap),
    permissions: async () => permissions,
    now: () => clock,
    runner: tools(archiveBytes, requests, async (sql) => {
      holder.pg = new PGlite({
        loadDataDir: new Blob([new Uint8Array(bytes)]),
      });
      await holder.pg.waitReady;
      targets.push(holder.pg);
      await holder.pg.exec("BEGIN;" + sql + "COMMIT;");
      restored = true;
    }),
  });
  const approval: RestoreApproval = {
    version: 1,
    action: "restore",
    isolatedEmptyTarget: true,
    targetDatabaseFingerprint: databaseIdentity(targetEnv.DATABASE_URL),
    sourceDatabaseFingerprint: databaseIdentity(e.DATABASE_URL),
    targetObjectStoreId: targetEnv.LEARN_OPERATIONS_OBJECT_STORE_ID,
    sourceObjectStoreId: e.LEARN_OPERATIONS_OBJECT_STORE_ID,
    targetObjectStoreFingerprint:
      operationsConfiguration(targetEnv).objectStoreFingerprint,
    sourceObjectStoreFingerprint:
      operationsConfiguration(e).objectStoreFingerprint,
    databaseSha256: backup.databaseSha256,
    permissionsSha256: digest(permissions),
    expectedAuthorityHead: authority.head,
  };
  const result = await restore.restore(backup.id, approval);
  expect(result.state).toBe("RECOVERED_WITH_ACCESS_SUSPENDED");
  expect(
    (
      await holder.pg.query<{ active: boolean }>(
        "SELECT active FROM learn_accounts WHERE user_id='u1'",
      )
    ).rows[0].active,
  ).toBe(false);
  expect(
    (
      await holder.pg.query<{ objective: string }>(
        "SELECT objective FROM learn_goals WHERE id='g1'",
      )
    ).rows[0].objective,
  ).toBe("");
  expect(targetMap.has("learn/dev/objects/private.txt")).toBe(false);
  expect(targetMap.get("learn/dev/objects/course.txt")).toEqual(
    map.get("learn/dev/objects/course.txt"),
  );
  expect(
    (await holder.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(1);
  await expect(
    lstat(
      path.join(
        targetEnv.LEARN_SECURITY_ARCHIVE_DIRECTORY,
        "restore-quarantine.json",
      ),
    ),
  ).rejects.toMatchObject({ code: "ENOENT" });
  await writeFile(
    path.join(out, "restore-protocol.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_PRODUCTION_RESTORE_COMPOSITION",
        rights: result.rights,
        lateDeletionReplayed: true,
        actualObjectDeletion: true,
        currentRows: 1,
        nativeDataSnapshot: true,
        pgToolsTransport: "CONTROLLED_SUBSTITUTE_NOT_REAL_CLI",
        roleAndTlsFacts: "NOT_RUN",
        realCloudCalls: 0,
        gate: "FAIL_GF003_OPEN",
      },
      null,
      2,
    ),
  );
}, 30000);
it("F0801-R2-RESTORE missing explicit approval refuses before any install tool or object mutation", async () => {
  const cfg = operationsConfiguration(env()),
    runner = async () => {
      throw Error("must not run");
    };
  const port = createPostgresRecoveryPort({
    config: cfg,
    database: async () => f.db,
    rawTransaction: local,
    objects: async () => store(new Map()),
    runner,
    permissions: async () => readFile("db/initialization/permissions.sql"),
    markQuarantined: async () => {
      throw Error("must not mark");
    },
  });
  await expect(
    port.install(Buffer.from("PGDMP-any"), [], async () => {}),
  ).rejects.toMatchObject({ code: "RESTORE_NOT_APPROVED" });
});
it("F0801-R2-ENTRY production administrative CLI refuses fixture before reading a restore request or importing transports", () => {
  for (const args of [
    ["backup"],
    ["restore", "/must-not-read.json"],
    ["maintenance-once", "worker"],
  ]) {
    const r = spawnSync(
      process.execPath,
      ["scripts/production-operations.mjs", ...args],
      {
        encoding: "utf8",
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          LEARN_ADAPTER_MODE: "fixture",
        },
      },
    );
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("PRODUCTION_REQUIRES_REAL_WITHOUT_FIXTURE");
    expect(r.stderr).not.toContain("ENOENT");
  }
});

function restoreEnvironment(e: ReturnType<typeof env>) {
  return {
    ...e,
    LEARN_OPERATIONS_MODE: "restore",
    DATABASE_URL:
      "postgres://backup_admin:fixture-password@target.example.test/learn_restored",
    LEARN_SECURITY_ARCHIVE_DIRECTORY: path.join(dir, "failed-target-archive"),
    LEARN_SECURITY_ARCHIVE_STORAGE_ID: "target-security-volume",
    LEARN_OPERATIONS_OBJECT_STORE_ID: "target-objects",
    LEARN_OSS_BUCKET: "target-bucket",
    LEARN_RECOVERY_TARGET_ISOLATED: "true",
    LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT: databaseIdentity(
      e.DATABASE_URL,
    ),
    LEARN_RECOVERY_SOURCE_OBJECT_STORE_ID: e.LEARN_OPERATIONS_OBJECT_STORE_ID,
    LEARN_RECOVERY_SOURCE_OBJECT_STORE_FINGERPRINT:
      operationsConfiguration(e).objectStoreFingerprint,
    LEARN_RECOVERY_SOURCE_ARCHIVE_STORAGE_ID:
      e.LEARN_SECURITY_ARCHIVE_STORAGE_ID,
    LEARN_RECOVERY_AUTHORITY_DIRECTORY: e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
  };
}
it("F0801-R2-RESTORE a failed PostgreSQL tool leaves target quarantined, blocks a fresh runtime and refuses automatic restore retry", async () => {
  const e = env(),
    map = await prepareObjects(),
    requests: ToolRequest[] = [],
    source = await createProductionOperations({
      environment: e,
      transaction: sqlPort({ pg: f.pg }, e),
      objects: async () => store(map),
      runner: tools(Buffer.from("PGDMP-controlled-failure"), requests),
    }),
    backup = await source.backup(),
    authority = await createFileSecurityArchive(
      e.LEARN_SECURITY_ARCHIVE_DIRECTORY,
    ).latest(),
    target = restoreEnvironment(e),
    permissions = await readFile("db/initialization/permissions.sql"),
    cfg = operationsConfiguration(target);
  const approval: RestoreApproval = {
    version: 1,
    action: "restore",
    isolatedEmptyTarget: true,
    targetDatabaseFingerprint: cfg.databaseFingerprint,
    sourceDatabaseFingerprint: databaseIdentity(e.DATABASE_URL),
    targetObjectStoreId: cfg.objectsId,
    sourceObjectStoreId: e.LEARN_OPERATIONS_OBJECT_STORE_ID,
    targetObjectStoreFingerprint: cfg.objectStoreFingerprint,
    sourceObjectStoreFingerprint:
      operationsConfiguration(e).objectStoreFingerprint,
    databaseSha256: backup.databaseSha256,
    permissionsSha256: digest(permissions),
    expectedAuthorityHead: authority.head,
  };
  let toolCalls = 0;
  const service = await createProductionOperations({
    environment: target,
    transaction: sqlPort({ pg: f.pg }, target, () => true),
    objects: async () => store(new Map()),
    runner: async () => {
      toolCalls++;
      throw Error("controlled tool failure");
    },
    permissions: async () => permissions,
  });
  await expect(service.restore(backup.id, approval)).rejects.toThrow(
    "controlled tool failure",
  );
  expect(
    (
      await lstat(
        path.join(
          target.LEARN_SECURITY_ARCHIVE_DIRECTORY,
          "restore-quarantine.json",
        ),
      )
    ).isFile(),
  ).toBe(true);
  let reads = 0;
  const blocked = await runtimeDatabase("real", {
    environment: target,
    transaction: async () => {
      reads++;
      throw Error("must not read");
    },
  });
  await expect(blocked.transaction(async () => 1)).rejects.toMatchObject({
    code: "DATABASE_UNAVAILABLE",
  });
  expect(reads).toBe(0);
  await expect(service.restore(backup.id, approval)).rejects.toMatchObject({
    code: "RECOVERY_QUARANTINED",
  });
  expect(toolCalls).toBe(1);
  await writeFile(
    path.join(out, "restore-failure.json"),
    JSON.stringify(
      {
        result: "PASS_LOCAL_FAILED_RESTORE_QUARANTINE",
        normalRuntimeReads: reads,
        toolCalls,
        retryRefused: true,
        markerPreserved: true,
        realCloudCalls: 0,
      },
      null,
      2,
    ),
  );
});
it("F0801-R2-CONFIG restore registration compares actual database/object-store fingerprints, not only different labels", () => {
  const e = env(),
    t = restoreEnvironment(e);
  expect(() => operationsConfiguration(t)).not.toThrow();
  expect(() =>
    operationsConfiguration({
      ...t,
      LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT: databaseIdentity(
        t.DATABASE_URL,
      ),
    }),
  ).toThrow("RESTORE_TARGET_NOT_ISOLATED");
  expect(() =>
    operationsConfiguration({
      ...t,
      LEARN_RECOVERY_SOURCE_OBJECT_STORE_FINGERPRINT:
        operationsConfiguration(t).objectStoreFingerprint,
    }),
  ).toThrow("RESTORE_TARGET_NOT_ISOLATED");
});

it("F0801-R2-RESTORE mismatched approval/provenance or a nonempty target is rejected before tools or quarantine mutation", async () => {
  const e = env(),
    target = restoreEnvironment(e),
    cfg = operationsConfiguration(target),
    bytes = Buffer.from("PGDMP-controlled"),
    permissions = await readFile("db/initialization/permissions.sql");
  let marks = 0,
    calls = 0;
  const approval: RestoreApproval = {
    version: 1,
    action: "restore",
    isolatedEmptyTarget: true,
    targetDatabaseFingerprint: cfg.databaseFingerprint,
    sourceDatabaseFingerprint: databaseIdentity(e.DATABASE_URL),
    targetObjectStoreId: cfg.objectsId,
    sourceObjectStoreId: e.LEARN_OPERATIONS_OBJECT_STORE_ID,
    targetObjectStoreFingerprint: cfg.objectStoreFingerprint,
    sourceObjectStoreFingerprint:
      operationsConfiguration(e).objectStoreFingerprint,
    databaseSha256: digest(bytes),
    permissionsSha256: digest(permissions),
    expectedAuthorityHead: "a".repeat(64),
  };
  const provenance = {
    databaseFingerprint: databaseIdentity(e.DATABASE_URL),
    objectStoreFingerprint: operationsConfiguration(e).objectStoreFingerprint,
  };
  const port = createPostgresRecoveryPort({
    config: cfg,
    database: async () => f.db,
    rawTransaction: sqlPort({ pg: f.pg }, target),
    objects: async () => store(new Map()),
    permissions: async () => permissions,
    approval: () => approval,
    runner: async () => {
      calls++;
      return "";
    },
    markQuarantined: async () => {
      marks++;
    },
  });
  await expect(
    port.install(bytes, [], async () => {}, provenance),
  ).rejects.toMatchObject({ code: "RESTORE_TARGET_NOT_EMPTY" });
  await expect(
    port.install(bytes, [], async () => {}, {
      ...provenance,
      databaseFingerprint: cfg.databaseFingerprint,
    }),
  ).rejects.toMatchObject({ code: "BACKUP_SOURCE_MISMATCH" });
  approval.databaseSha256 = "f".repeat(64);
  await expect(
    port.install(bytes, [], async () => {}, provenance),
  ).rejects.toMatchObject({ code: "RESTORE_NOT_APPROVED" });
  expect(calls).toBe(0);
  expect(marks).toBe(0);
});
