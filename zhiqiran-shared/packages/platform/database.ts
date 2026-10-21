import { readFileSync } from "node:fs";
import postgres from "postgres";

import {
  requireDatabaseUrl,
  requireDirectDatabaseUrl,
  PlatformCoreConfigError,
} from "./server-config";

declare global {
  var __zhiqiranPlatformPgPool: postgres.Sql | undefined;
}
export type PlatformPgPool = postgres.Sql;
export type PlatformPgTransaction = postgres.TransactionSql;

function positiveInteger(key: string, fallback: number) {
  const raw = process.env[key]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new PlatformCoreConfigError(`无效的 ${key}`);
  return value;
}

export function getPlatformPgOptions(admin = false) {
  const mode = process.env.DB_SSL_MODE?.trim() || "verify-full";
  if (!["verify-full", "disable"].includes(mode))
    throw new PlatformCoreConfigError(
      "DB_SSL_MODE 必须为 verify-full 或 disable",
    );
  const caPath = process.env.DB_SSL_CA_FILE?.trim();
  const prepare = process.env.DB_PREPARE?.trim() || "false";
  if (!["true", "false"].includes(prepare))
    throw new PlatformCoreConfigError("DB_PREPARE 必须为 true 或 false");
  return {
    prepare: prepare === "true",
    max: admin ? 1 : positiveInteger("DB_POOL_MAX", 5),
    idle_timeout: positiveInteger("DB_IDLE_TIMEOUT_MS", 20000) / 1000,
    connect_timeout: positiveInteger("DB_CONNECT_TIMEOUT_MS", 10000) / 1000,
    connection: {
      statement_timeout: positiveInteger("DB_QUERY_TIMEOUT_MS", 30000),
    },
    ssl:
      mode === "disable"
        ? false
        : {
            rejectUnauthorized: true,
            ...(caPath ? { ca: readFileSync(caPath, "utf8") } : {}),
          },
    // Existing repositories and API DTOs expose timestamps as ISO strings.
    types: {
      timestamp: {
        to: 1184,
        from: [1082, 1114, 1184],
        serialize: (value: unknown) =>
          value instanceof Date ? value.toISOString() : String(value),
        parse: (value: string) => value,
      },
    },
  };
}

export function createPlatformPgPool() {
  return postgres(requireDatabaseUrl(), getPlatformPgOptions());
}
export function getPlatformPgPool() {
  return (globalThis.__zhiqiranPlatformPgPool ??= createPlatformPgPool());
}
export function createPlatformPgAdminConnection() {
  return postgres(requireDirectDatabaseUrl(), getPlatformPgOptions(true));
}
export async function withPlatformTransaction<T>(
  callback: (tx: PlatformPgTransaction) => Promise<T>,
) {
  return getPlatformPgPool().begin(async (tx) => callback(tx)) as Promise<T>;
}
