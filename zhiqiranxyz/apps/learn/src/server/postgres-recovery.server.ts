import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import {
  DataError,
  type LearnDatabase,
  type TransactionDriver,
} from "./platform/database.server";
import { securityCheckpoint, type RecoveryPort } from "./recovery.server";
import {
  digest,
  validateRestoreApproval,
  type OperationsConfig,
  type RestoreApproval,
} from "./operations-config.server";
import type { DeliveryObjects } from "./delivery-objects.server";
export type ToolRequest = {
  binary: string;
  args: string[];
  environment: Record<string, string>;
  directory: string;
};
export type ToolRunner = (r: ToolRequest) => Promise<string>;
export const runPostgresTool: ToolRunner = (request) => {
  if (
    process.env.LEARN_ADAPTER_MODE !== "real" ||
    process.env.LEARN_LOCAL_FIXTURE ||
    process.env.NODE_OPTIONS
  )
    throw new DataError("POSTGRES_TOOLS_DISABLED");
  return new Promise((resolve, reject) => {
    const child = spawn(request.binary, request.args, {
      cwd: request.directory,
      env: request.environment,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "",
      error = "",
      size = 0,
      failed = false;
    const timer = setTimeout(() => {
      failed = true;
      child.kill("SIGKILL");
    }, 600000);
    child.stdout.on("data", (b) => {
      size += b.length;
      if (size > 8 * 1024 * 1024) {
        failed = true;
        child.kill("SIGKILL");
      } else output += String(b);
    });
    child.stderr.on("data", (b) => {
      error = (error + String(b)).slice(0, 8192);
    });
    child.on("error", () => {
      clearTimeout(timer);
      reject(new DataError("POSTGRES_TOOL_FAILED"));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (failed || code !== 0 || error.trim())
        reject(new DataError("POSTGRES_TOOL_FAILED"));
      else resolve(output);
    });
  });
};
export function toolEnvironment(cfg: OperationsConfig, directory: string) {
  const u = new URL(cfg.databaseUrl);
  return {
    PGHOST: u.hostname,
    PGPORT: u.port || "5432",
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: cfg.caFile,
    PGPASSFILE: path.join(directory, "no-passfile"),
    PGSERVICEFILE: path.join(directory, "no-service"),
    PGSYSCONFDIR: directory,
    LC_ALL: "C.UTF-8",
  };
}
export function createPostgresRecoveryPort(input: {
  config: OperationsConfig;
  database: () => Promise<LearnDatabase>;
  rawTransaction: TransactionDriver["transaction"];
  objects: () => Promise<DeliveryObjects>;
  runner?: ToolRunner;
  approval?: () => RestoreApproval;
  permissions: () => Promise<Buffer>;
  markQuarantined: () => Promise<void>;
}): RecoveryPort {
  const cfg = input.config,
    run = input.runner ?? runPostgresTool;
  async function invoke(binary: string, args: string[], directory: string) {
    return run({
      binary,
      args,
      environment: toolEnvironment(cfg, directory),
      directory,
    });
  }
  async function verifyTools(directory: string) {
    for (const binary of Object.values(cfg.binaries)) {
      const v = await invoke(binary, ["--version"], directory);
      if (!new RegExp(`PostgreSQL\\) ${cfg.toolMajor}\\.`).test(v))
        throw new DataError("POSTGRES_TOOL_VERSION_MISMATCH");
    }
  }
  async function preflight(empty = false) {
    await input.rawTransaction(async (c) => {
      const r = (
        await c.query<{
          db: string;
          role: string;
          version: number;
          objects: number;
          functions: number;
          can_dump: boolean;
        }>(
          `SELECT current_database() db,current_user AS role,current_setting('server_version_num')::integer AS version,(SELECT count(*)::integer FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN('r','p','v','m','S','f')) objects,(SELECT count(*)::integer FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public') functions,(SELECT coalesce(bool_and(pg_get_userbyid(c.relowner)=current_user),true) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN('r','p')) can_dump`,
        )
      ).rows[0];
      const u = new URL(cfg.databaseUrl);
      if (
        r.db !== decodeURIComponent(u.pathname.slice(1)) ||
        r.role !== cfg.role ||
        Math.floor(Number(r.version) / 10000) !== cfg.toolMajor
      )
        throw new DataError("OPERATIONS_DATABASE_IDENTITY_MISMATCH");
      if (empty && (Number(r.objects) !== 0 || Number(r.functions) !== 0))
        throw new DataError("RESTORE_TARGET_NOT_EMPTY");
      if (!empty && !r.can_dump)
        throw new DataError("BACKUP_ROLE_CANNOT_DUMP_ALL_ROWS");
    });
  }
  async function objectBytes(key: string) {
    if (!key.startsWith("learn/") || key.includes(".."))
      throw new DataError("INVALID_BACKUP_OBJECT");
    const store = await input.objects(),
      meta = await store.headObject(key);
    if (
      !Number.isSafeInteger(meta.size) ||
      meta.size < 0 ||
      meta.size > 64 * 1024 * 1024
    )
      throw new DataError("BACKUP_OBJECT_LIMIT");
    const stream = (await store.getObjectStream(key)).stream;
    let size = 0;
    const chunks: Buffer[] = [];
    try {
      for await (const b of stream) {
        size += b.length;
        if (size > meta.size) throw new DataError("BACKUP_OBJECT_MISMATCH");
        chunks.push(Buffer.from(b));
      }
    } finally {
      stream.destroy();
    }
    if (size !== meta.size) throw new DataError("BACKUP_OBJECT_MISMATCH");
    return Buffer.concat(chunks);
  }
  return {
    async capture() {
      if (cfg.mode !== "backup") throw new DataError("CAPTURE_NOT_ENABLED");
      await preflight();
      const directory = await mkdtemp(path.join(tmpdir(), "learn-pgdump-"));
      try {
        await verifyTools(directory);
        return await input.rawTransaction(async (c) => {
          await c.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
          const snapshot = (
            await c.query<{ snapshot: string }>(
              "SELECT pg_export_snapshot() snapshot",
            )
          ).rows[0].snapshot;
          if (!/^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$/.test(snapshot))
            throw new DataError("INVALID_DATABASE_SNAPSHOT");
          const file = path.join(directory, "database.dump");
          await invoke(
            cfg.binaries.dump,
            [
              "--format=custom",
              "--no-owner",
              "--no-acl",
              "--schema=public",
              "--no-password",
              "--snapshot=" + snapshot,
              "--file=" + file,
            ],
            directory,
          );
          if ((await stat(file)).size > 256 * 1024 * 1024)
            throw new DataError("BACKUP_DATABASE_LIMIT");
          const database = await readFile(file);
          if (database.subarray(0, 5).toString() !== "PGDMP")
            throw new DataError("INVALID_DATABASE_ARCHIVE");
          const checkpoint = (
            await c.query<{
              data: Awaited<
                ReturnType<typeof securityCheckpoint>
              >["checkpoint"];
            }>("SELECT public.learn_recovery_checkpoint() data")
          ).rows[0].data;
          if (checkpoint.objects.length > 2000)
            throw new DataError("BACKUP_OBJECT_LIMIT");
          let total = 0;
          const objects = [];
          for (const o of checkpoint.objects) {
            const bytes = await objectBytes(o.key);
            total += bytes.length;
            if (
              total > 512 * 1024 * 1024 ||
              bytes.length !== Number(o.size) ||
              digest(bytes) !== o.sha256
            )
              throw new DataError("BACKUP_OBJECT_MISMATCH");
            objects.push({ key: o.key, bytes });
          }
          return {
            database,
            objects,
            provenance: {
              databaseFingerprint: cfg.databaseFingerprint,
              objectStoreFingerprint: cfg.objectStoreFingerprint,
            },
          };
        });
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    async install(database, objects, fence, provenance) {
      const approval = input.approval?.();
      const permissions = await input.permissions();
      if (!approval) throw new DataError("RESTORE_NOT_APPROVED");
      validateRestoreApproval(cfg, approval, database, permissions);
      if (
        provenance?.databaseFingerprint !== cfg.sourceDatabaseFingerprint ||
        provenance?.objectStoreFingerprint !== cfg.sourceObjectStoreFingerprint
      )
        throw new DataError("BACKUP_SOURCE_MISMATCH");
      if (database.subarray(0, 5).toString() !== "PGDMP")
        throw new DataError("INVALID_DATABASE_ARCHIVE");
      await preflight(true);
      await input.markQuarantined();
      const directory = await mkdtemp(path.join(tmpdir(), "learn-pgrestore-"));
      try {
        await verifyTools(directory);
        const file = path.join(directory, "database.dump"),
          list = path.join(directory, "restore.list"),
          sql = path.join(directory, "restore.sql");
        await writeFile(file, database, { mode: 0o600, flag: "wx" });
        const toc = await invoke(
          cfg.binaries.restore,
          ["--list", file],
          directory,
        );
        if (
          !/TABLE public learn_/.test(toc) ||
          / DATABASE | SCHEMA - (?!public\b)/.test(toc)
        )
          throw new DataError("INVALID_DATABASE_ARCHIVE");
        await writeFile(
          list,
          toc
            .split("\n")
            .filter((l) => !/^\d+;.* SCHEMA - public\b/.test(l))
            .join("\n"),
          { mode: 0o600, flag: "wx" },
        );
        await invoke(
          cfg.binaries.restore,
          [
            "--no-owner",
            "--no-acl",
            "--exit-on-error",
            "--use-list=" + list,
            "--file=" + sql,
            file,
          ],
          directory,
        );
        const body = await readFile(sql, "utf8"),
          p = permissions.toString();
        if (!/^BEGIN;$/m.test(p) || !/^COMMIT;\s*$/m.test(p))
          throw new DataError("INVALID_RECOVERY_PERMISSIONS");
        await writeFile(
          sql,
          body +
            "\nREVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;\nREVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;\nREVOKE CREATE ON SCHEMA public FROM PUBLIC;\n" +
            p.replace(/^BEGIN;$/m, "").replace(/^COMMIT;\s*$/m, "") +
            "\nSELECT public.learn_recovery_lock();\n",
          { mode: 0o600 },
        );
        await invoke(
          cfg.binaries.sql,
          [
            "--no-password",
            "--single-transaction",
            "--set=ON_ERROR_STOP=1",
            "--file=" + sql,
          ],
          directory,
        );
        const db = await input.database();
        await fence(db);
        const store = await input.objects();
        for (const o of objects) {
          const sent = await store.putObject(o.key, Readable.from([o.bytes]), {
            contentType: "application/octet-stream",
            maxBytes: o.bytes.length,
          });
          if (sent.sha256 !== digest(o.bytes) || sent.size !== o.bytes.length)
            throw new DataError("RECOVERY_OBJECT_MISMATCH");
        }
        return db;
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    readObject: objectBytes,
    async removeObject(key) {
      const store = await input.objects();
      if (!store.deleteObject) throw new DataError("DELETE_PORT_UNAVAILABLE");
      await store.deleteObject(key);
    },
  };
}
