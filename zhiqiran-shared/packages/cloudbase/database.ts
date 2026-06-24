import "server-only";

import postgres from "postgres";

import { requireDatabaseUrl, requireDirectDatabaseUrl } from "./server-config";

declare global {
  var __ideatoneCloudbasePgPool: postgres.Sql | undefined;
}

export type CloudbasePgPool = postgres.Sql;
export type CloudbasePgTransaction = Parameters<CloudbasePgPool["begin"]>[0] extends (
  tx: infer T,
) => Promise<unknown>
  ? T
  : never;

export function createCloudbasePgPool() {
  return postgres(requireDatabaseUrl(), {
    prepare: false,
    max: 5,
  });
}

export function getCloudbasePgPool() {
  if (!globalThis.__ideatoneCloudbasePgPool) {
    globalThis.__ideatoneCloudbasePgPool = createCloudbasePgPool();
  }

  return globalThis.__ideatoneCloudbasePgPool;
}

export function createCloudbasePgAdminConnection() {
  return postgres(requireDirectDatabaseUrl(), {
    prepare: false,
    max: 1,
  });
}

export async function withCloudbaseTransaction<T>(
  callback: (tx: CloudbasePgTransaction) => Promise<T>,
) {
  const sql = getCloudbasePgPool();
  return sql.begin(async (tx) => callback(tx as CloudbasePgTransaction));
}
