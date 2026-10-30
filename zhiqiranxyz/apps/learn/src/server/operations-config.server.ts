import path from "node:path";
import { createHash } from "node:crypto";
import {
  productionDatabaseFingerprint,
  archiveConfiguration,
  type Environment,
} from "./platform/production-database.server";
import { DataError } from "./platform/database.server";
export const digest = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
export const databaseIdentity = productionDatabaseFingerprint;
export function operationsConfiguration(env: Environment) {
  if (
    env.LEARN_ADAPTER_MODE !== "real" ||
    env.LEARN_LOCAL_FIXTURE ||
    env.LEARN_OPERATIONS_ENABLED !== "true"
  )
    throw new DataError("OPERATIONS_NOT_ENABLED");
  const archive = archiveConfiguration(env),
    mode = env.LEARN_OPERATIONS_MODE;
  if (!["backup", "restore"].includes(mode ?? ""))
    throw new DataError("INVALID_OPERATIONS_MODE");
  let db: URL;
  try {
    db = new URL(env.DATABASE_URL ?? "");
  } catch {
    throw new DataError("INVALID_OPERATIONS_DATABASE");
  }
  const role = env.LEARN_OPERATIONS_DATABASE_USER;
  if (
    !role ||
    !/^[a-z][a-z0-9_]{1,62}$/.test(role) ||
    decodeURIComponent(db.username) !== role ||
    /^(?:postgres|root|learn_(?:web|worker|collector|conversion|document|preview|identity)_runtime)$/.test(
      role,
    ) ||
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    !db.password ||
    db.search ||
    db.hash ||
    env.DB_SSL_MODE !== "verify-full" ||
    !env.DB_SSL_CA_FILE?.startsWith("/")
  )
    throw new DataError("INVALID_OPERATIONS_DATABASE");
  const backup = env.LEARN_BACKUP_DIRECTORY,
    backupStorageId = env.LEARN_BACKUP_STORAGE_ID,
    objectsId = env.LEARN_OPERATIONS_OBJECT_STORE_ID;
  if (
    !backup ||
    !path.isAbsolute(backup) ||
    !backupStorageId ||
    backupStorageId === archive.storageId ||
    !objectsId ||
    !/^[a-zA-Z0-9_-]{4,100}$/.test(backupStorageId + "") ||
    !/^\d{2}$/.test(env.LEARN_PG_TOOL_MAJOR ?? "")
  )
    throw new DataError("OPERATIONS_STORAGE_NOT_CONFIGURED");
  const backupDirectory = path.resolve(backup),
    a = archive.directory;
  const nested = (x: string, y: string) =>
    x === y || x.startsWith(y + path.sep) || y.startsWith(x + path.sep);
  if (nested(a, backupDirectory))
    throw new DataError("OPERATIONS_STORAGE_NOT_INDEPENDENT");
  const binaries = {
    dump: env.LEARN_PG_DUMP_BINARY ?? "/usr/bin/pg_dump",
    restore: env.LEARN_PG_RESTORE_BINARY ?? "/usr/bin/pg_restore",
    sql: env.LEARN_PSQL_BINARY ?? "/usr/bin/psql",
  };
  for (const [k, b] of Object.entries(binaries))
    if (
      !path.isAbsolute(b) ||
      path.basename(b) !==
        ({ dump: "pg_dump", restore: "pg_restore", sql: "psql" } as const)[
          k as "dump" | "restore" | "sql"
        ]
    )
      throw new DataError("INVALID_POSTGRES_TOOL");
  if (
    !env.LEARN_OSS_BUCKET ||
    !env.LEARN_OSS_ENDPOINT ||
    env.LEARN_OSS_ROOT_PREFIX !== "learn/"
  )
    throw new DataError("OPERATIONS_OBJECTS_NOT_CONFIGURED");
  const objectStoreFingerprint = digest(
    env.LEARN_OSS_BUCKET +
      "|" +
      new URL(env.LEARN_OSS_ENDPOINT).host +
      "|learn/",
  );
  const databaseFingerprint = databaseIdentity(env.DATABASE_URL!);
  let authorityDirectory = a;
  if (mode === "restore") {
    authorityDirectory = path.resolve(
      env.LEARN_RECOVERY_AUTHORITY_DIRECTORY ?? a,
    );
    if (
      env.LEARN_RECOVERY_TARGET_ISOLATED !== "true" ||
      !env.LEARN_RECOVERY_SOURCE_ARCHIVE_STORAGE_ID ||
      !env.LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT?.match(
        /^[a-f0-9]{64}$/,
      ) ||
      env.LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT === databaseFingerprint ||
      !env.LEARN_RECOVERY_SOURCE_OBJECT_STORE_ID ||
      env.LEARN_RECOVERY_SOURCE_OBJECT_STORE_ID === objectsId ||
      !env.LEARN_RECOVERY_SOURCE_OBJECT_STORE_FINGERPRINT?.match(
        /^[a-f0-9]{64}$/,
      ) ||
      env.LEARN_RECOVERY_SOURCE_OBJECT_STORE_FINGERPRINT ===
        objectStoreFingerprint ||
      nested(authorityDirectory, a) ||
      nested(authorityDirectory, backupDirectory)
    )
      throw new DataError("RESTORE_TARGET_NOT_ISOLATED");
  }
  return {
    mode: mode as "backup" | "restore",
    archive,
    backupDirectory,
    backupStorageId,
    objectsId,
    objectStoreFingerprint,
    databaseFingerprint,
    authorityDirectory,
    role,
    databaseUrl: env.DATABASE_URL!,
    caFile: env.DB_SSL_CA_FILE!,
    toolMajor: Number(env.LEARN_PG_TOOL_MAJOR),
    binaries,
    sourceDatabaseFingerprint: env.LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT,
    sourceArchiveStorageId: env.LEARN_RECOVERY_SOURCE_ARCHIVE_STORAGE_ID,
    sourceObjectStoreId: env.LEARN_RECOVERY_SOURCE_OBJECT_STORE_ID,
    sourceObjectStoreFingerprint:
      env.LEARN_RECOVERY_SOURCE_OBJECT_STORE_FINGERPRINT,
    permissionsFile:
      env.LEARN_RECOVERY_PERMISSIONS_FILE ??
      path.resolve("db/initialization/permissions.sql"),
  };
}
export type OperationsConfig = ReturnType<typeof operationsConfiguration>;
export type RestoreApproval = {
  version: 1;
  action: "restore";
  targetDatabaseFingerprint: string;
  sourceDatabaseFingerprint: string;
  targetObjectStoreId: string;
  sourceObjectStoreId: string;
  targetObjectStoreFingerprint: string;
  sourceObjectStoreFingerprint: string;
  databaseSha256: string;
  permissionsSha256: string;
  expectedAuthorityHead: string;
  isolatedEmptyTarget: true;
};
export function validateRestoreApproval(
  cfg: OperationsConfig,
  approval: RestoreApproval,
  bytes: Buffer,
  permissions: Buffer,
) {
  if (
    cfg.mode !== "restore" ||
    approval?.version !== 1 ||
    approval.action !== "restore" ||
    approval.isolatedEmptyTarget !== true ||
    approval.targetDatabaseFingerprint !== cfg.databaseFingerprint ||
    approval.sourceDatabaseFingerprint !== cfg.sourceDatabaseFingerprint ||
    approval.targetObjectStoreFingerprint !== cfg.objectStoreFingerprint ||
    approval.sourceObjectStoreFingerprint !==
      cfg.sourceObjectStoreFingerprint ||
    approval.targetObjectStoreId !== cfg.objectsId ||
    approval.sourceObjectStoreId !== cfg.sourceObjectStoreId ||
    approval.databaseSha256 !== digest(bytes) ||
    approval.permissionsSha256 !== digest(permissions) ||
    !/^[a-f0-9]{64}$/.test(approval.expectedAuthorityHead)
  )
    throw new DataError("RESTORE_NOT_APPROVED");
}
