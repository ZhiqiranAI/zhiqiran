import path from "node:path";
import { createHash } from "node:crypto";
export function productionDatabaseFingerprint(url: string) {
  const u = new URL(url);
  return createHash("sha256")
    .update(
      u.hostname + ":" + (u.port || "5432") + decodeURIComponent(u.pathname),
    )
    .digest("hex");
}
import { createProductionSecurityArchive } from "../../../scripts/security-archive.mjs";
import {
  createDatabase,
  DataError,
  type TransactionDriver,
  type SecurityArchive,
} from "./database.server";
export type Environment = Record<string, string | undefined>;
export type ProductionDatabasePorts = {
  environment: Environment;
  transaction: TransactionDriver["transaction"];
  archive?: SecurityArchive;
  allowQuarantine?: boolean;
};
export function archiveConfiguration(env: Environment) {
  const directory = env.LEARN_SECURITY_ARCHIVE_DIRECTORY,
    storageId = env.LEARN_SECURITY_ARCHIVE_STORAGE_ID;
  if (
    !directory ||
    !path.isAbsolute(directory) ||
    path.resolve(directory) === path.parse(directory).root ||
    !storageId ||
    !/^[a-zA-Z0-9_-]{4,100}$/.test(storageId) ||
    env.LEARN_SECURITY_ARCHIVE_SHARED !== "true"
  )
    throw new DataError("SECURITY_ARCHIVE_NOT_CONFIGURED");
  return { directory: path.resolve(directory), storageId };
}
export async function productionTransaction<T>(
  work: Parameters<TransactionDriver["transaction"]>[0],
): Promise<T> {
  if (
    process.env.LEARN_ADAPTER_MODE !== "real" ||
    process.env.LEARN_LOCAL_FIXTURE
  )
    throw new DataError("REAL_DATABASE_DISABLED");
  const { withPlatformTransaction } =
    await import("@zhiqiran/platform/database");
  return withPlatformTransaction(async (tx) =>
    work({
      query: async (text, params = []) => ({
        rows: Array.from(await tx.unsafe(text, params as never[])) as never[],
      }),
    }),
  ) as Promise<T>;
}
export async function configuredProductionDatabase(
  ports?: ProductionDatabasePorts,
) {
  const env = ports?.environment ?? process.env;
  if (env.LEARN_ADAPTER_MODE !== "real" || env.LEARN_LOCAL_FIXTURE)
    throw new DataError("REAL_DATABASE_DISABLED");
  const cfg = archiveConfiguration(env);
  const archive =
    ports?.archive ??
    (await createProductionSecurityArchive(cfg.directory, {
      allowQuarantine: ports?.allowQuarantine,
      identity:
        cfg.storageId +
        ":" +
        productionDatabaseFingerprint(env.DATABASE_URL ?? ""),
    }));
  const transaction = ports?.transaction ?? productionTransaction;
  return createDatabase({ transaction, securityArchive: archive }, "real");
}
