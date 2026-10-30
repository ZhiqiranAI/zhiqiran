import {
  mkdir,
  open,
  readFile,
  unlink,
  lstat,
  realpath,
} from "node:fs/promises";
import path from "node:path";
import { DataError, type TransactionDriver } from "./platform/database.server";
import {
  configuredProductionDatabase,
  productionTransaction,
  type Environment,
} from "./platform/production-database.server";
import {
  createProductionSecurityArchive,
  createFileSecurityArchive,
} from "../../scripts/security-archive.mjs";
import {
  createOperationsMaintenance,
  createRecoveryService,
} from "./recovery.server";
import {
  operationsConfiguration,
  digest,
  type RestoreApproval,
} from "./operations-config.server";
import {
  createPostgresRecoveryPort,
  type ToolRunner,
} from "./postgres-recovery.server";
import {
  deliveryObjects,
  type DeliveryObjects,
} from "./delivery-objects.server";
export type OperationsPorts = {
  environment: Environment;
  transaction: TransactionDriver["transaction"];
  objects: () => Promise<DeliveryObjects>;
  runner: ToolRunner;
  permissions?: () => Promise<Buffer>;
  now?: () => Date;
};
async function durableMarker(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const h = await open(file, "wx", 0o600);
  try {
    await h.writeFile(JSON.stringify(value));
    await h.sync();
  } finally {
    await h.close();
  }
  const d = await open(path.dirname(file), "r");
  try {
    await d.sync();
  } finally {
    await d.close();
  }
}
export async function createProductionOperations(ports?: OperationsPorts) {
  const environment = ports?.environment ?? process.env,
    cfg = operationsConfiguration(environment),
    archive = await createProductionSecurityArchive(cfg.archive.directory, {
      allowQuarantine: cfg.mode === "restore",
      identity: cfg.archive.storageId + ":" + cfg.databaseFingerprint,
    }),
    authority = createFileSecurityArchive(cfg.authorityDirectory),
    transaction = ports?.transaction ?? productionTransaction,
    objects = ports?.objects ?? deliveryObjects("real");
  const db = await configuredProductionDatabase({
      environment,
      transaction,
      archive,
      allowQuarantine: cfg.mode === "restore",
    }),
    database = async () => db;
  const permissions =
    ports?.permissions ?? (() => readFile(cfg.permissionsFile));
  const marker = path.join(cfg.archive.directory, "restore-quarantine.json");
  let approval: RestoreApproval | undefined;
  const port = createPostgresRecoveryPort({
    config: cfg,
    database,
    rawTransaction: transaction,
    objects,
    runner: ports?.runner,
    approval: () => {
      if (!approval) throw new DataError("RESTORE_NOT_APPROVED");
      return approval;
    },
    permissions,
    markQuarantined: () =>
      durableMarker(marker, {
        version: 1,
        state: "QUARANTINED",
        target: cfg.databaseFingerprint,
        backupSha256: approval?.databaseSha256,
      }),
  });
  const sourceDigest = digest(await readFile(new URL(import.meta.url)));
  const recovery = createRecoveryService({
    database,
    port,
    backupDirectory: cfg.backupDirectory,
    authority: () => latestAuthority(),
    sourceDigest,
    now: ports?.now,
  });
  async function checkStorage() {
    for (const folder of [cfg.backupDirectory, cfg.archive.directory]) {
      await mkdir(folder, { recursive: true, mode: 0o700 });
      if ((await realpath(folder)) !== folder)
        throw new DataError("OPERATIONS_STORAGE_UNSAFE");
    }
  }
  async function latestAuthority() {
    if (cfg.mode === "restore") {
      const label = JSON.parse(
        await readFile(
          path.join(cfg.authorityDirectory, "storage-identity.json"),
          "utf8",
        ),
      );
      if (
        label.identity !==
        cfg.sourceArchiveStorageId + ":" + cfg.sourceDatabaseFingerprint
      )
        throw new DataError("RECOVERY_AUTHORITY_WRONG_STORAGE");
    }
    return authority.latest();
  }
  const backup = () =>
    archive.exclusive(async () => {
      await checkStorage();
      return recovery.backup();
    });
  const maintenance = createOperationsMaintenance({
    database,
    backup,
    prune: () => recovery.prune(),
    removeObject: (k) => port.removeObject(k),
    now: ports?.now,
    archiveAuthority: async (seal) => {
      const current = await authority.latest();
      if (
        JSON.stringify(current.checkpoint.events) !==
          JSON.stringify(seal.checkpoint.events) ||
        JSON.stringify(Object.entries(current.checkpoint.current).sort()) !==
          JSON.stringify(Object.entries(seal.checkpoint.current).sort())
      )
        throw new DataError("SECURITY_ARCHIVE_NOT_CURRENT");
    },
  });
  return {
    configuration: {
      mode: cfg.mode,
      databaseFingerprint: cfg.databaseFingerprint,
      objectStoreFingerprint: cfg.objectStoreFingerprint,
      archiveStorageId: cfg.archive.storageId,
      backupStorageId: cfg.backupStorageId,
      sourceDigest,
    },
    async inspect() {
      const exists = async (file: string) => {
        try {
          await lstat(file);
          return true;
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
          throw e;
        }
      };
      const pending = await exists(
          path.join(cfg.archive.directory, "pending.json"),
        ),
        writerLocked = await exists(
          path.join(cfg.archive.directory, "writer.lock"),
        ),
        quarantined = await exists(marker);
      return {
        state:
          pending || writerLocked || quarantined
            ? "UNCERTAIN_OR_QUARANTINED"
            : "READY",
        pending,
        writerLocked,
        quarantined,
        configuration: this.configuration,
        queryOnly: true,
      };
    },
    async close() {
      if (!ports) {
        const pool = globalThis.__zhiqiranPlatformPgPool;
        if (pool) {
          await pool.end({ timeout: 5 });
          globalThis.__zhiqiranPlatformPgPool = undefined;
        }
      }
    },
    async backup() {
      if (cfg.mode !== "backup") throw new DataError("CAPTURE_NOT_ENABLED");
      return backup();
    },
    async maintenance(worker: string) {
      if (cfg.mode !== "backup" || !/^[a-zA-Z0-9_-]{1,80}$/.test(worker))
        throw new DataError("MAINTENANCE_NOT_ENABLED");
      return maintenance.tick(worker);
    },
    async run(
      worker: string,
      signal: AbortSignal,
      wait: (signal: AbortSignal) => Promise<void> = (s) =>
        new Promise((resolve) => {
          if (s.aborted) return resolve();
          const finish = () => {
            clearTimeout(timer);
            s.removeEventListener("abort", finish);
            resolve();
          };
          const timer = setTimeout(finish, 60000);
          s.addEventListener("abort", finish, { once: true });
        }),
    ) {
      while (!signal.aborted) {
        await this.maintenance(worker);
        if (!signal.aborted) await wait(signal);
      }
    },
    async restore(id: string, request: RestoreApproval) {
      if (cfg.mode !== "restore") throw new DataError("RESTORE_NOT_ENABLED");
      if (
        !request ||
        request.expectedAuthorityHead !== (await latestAuthority()).head
      )
        throw new DataError("RECOVERY_AUTHORITY_MISSING");
      approval = request;
      try {
        return await archive.exclusive(async () => {
          await checkStorage();
          try {
            await lstat(marker);
            throw new DataError("RECOVERY_QUARANTINED");
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
          }
          const result = await recovery.restore(
            id,
            request.expectedAuthorityHead,
          );
          if ((await latestAuthority()).head !== request.expectedAuthorityHead)
            throw new DataError("RECOVERY_AUTHORITY_CHANGED");
          await unlink(marker);
          const d = await open(cfg.archive.directory, "r");
          try {
            await d.sync();
          } finally {
            await d.close();
          }
          return result;
        });
      } finally {
        approval = undefined;
      }
    },
  };
}
