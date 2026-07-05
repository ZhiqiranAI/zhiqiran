import "server-only";

import postgres from "postgres";

import { requireDatabaseUrl, requireDirectDatabaseUrl } from "./server-config";

declare global {
  var __zhiqiranPlatformPgPool: postgres.Sql | undefined;
}

export type PlatformPgPool = postgres.Sql;
export type PlatformPgTransaction = Parameters<PlatformPgPool["begin"]>[0] extends (
  tx: infer T,
) => Promise<unknown>
  ? T
  : never;

export function createPlatformPgPool() {
  return postgres(requireDatabaseUrl(), {
    prepare: false,
    max: 5,
  });
}

export function getPlatformPgPool() {
  if (!globalThis.__zhiqiranPlatformPgPool) {
    globalThis.__zhiqiranPlatformPgPool = createPlatformPgPool();
  }

  return globalThis.__zhiqiranPlatformPgPool;
}

export function createPlatformPgAdminConnection() {
  return postgres(requireDirectDatabaseUrl(), {
    prepare: false,
    max: 1,
  });
}

export async function withPlatformTransaction<T>(
  callback: (tx: PlatformPgTransaction) => Promise<T>,
) {
  const sql = getPlatformPgPool();
  return sql.begin(async (tx) => callback(tx as PlatformPgTransaction));
}
