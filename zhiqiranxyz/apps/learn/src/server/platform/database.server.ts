import type { Principal } from "../auth.server";
import type { PlatformPgTransaction } from "@zhiqiran/platform/database";

export type Row = Record<string, unknown>;
export interface SqlConnection {
  query<T extends Row = Row>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
}
export interface SecurityArchive {
  exclusive?<T>(work: () => Promise<T>): Promise<T>;
  stage(checkpoint: unknown): Promise<string | null>;
  committed(token: string | null): Promise<void>;
}
export interface TransactionDriver {
  securityArchive?: SecurityArchive;
  transaction<T>(work: (connection: SqlConnection) => Promise<T>): Promise<T>;
}
export type QueryCancelReason = "statement_timeout" | "user_request" | "unknown";

export class DataError extends Error {
  constructor(
    readonly code: string,
    readonly retryable = false,
    readonly sqlState?: string,
    readonly cancelReason?: QueryCancelReason,
  ) {
    super(code);
  }
}
export function dataError(error: unknown): DataError {
  if (error instanceof DataError) return error;
  const { code, message } =
    (error as { code?: string; message?: string } | null) ?? {};
  if (code === "57014") {
    const reason =
      message === "canceling statement due to statement timeout"
        ? "statement_timeout"
        : message === "canceling statement due to user request"
          ? "user_request"
          : "unknown";
    return new DataError("DATABASE_UNAVAILABLE", false, code, reason);
  }
  if (code === "42501") return new DataError("ACCESS_DENIED", false, code);
  if (
    code === "23505" ||
    code === "23503" ||
    code === "23514" ||
    code === "22023"
  )
    return new DataError("DATA_CONFLICT", false, code);
  const retryable = code === "40001" || code === "40P01";
  const sqlState =
    retryable || code === "25P03" || code === "22P02"
      ? code
      : undefined;
  return new DataError("DATABASE_UNAVAILABLE", retryable, sqlState);
}
export type Surface =
  | "learner"
  | "teacher"
  | "management"
  | "reviewer"
  | "operator"
  | "projection"
  | "account";
export function createDatabase(
  driver: TransactionDriver,
  mode: "fixture" | "real" = "fixture",
) {
  async function performTransaction<T>(
    work: (connection: SqlConnection) => Promise<T>,
  ): Promise<T> {
    let ticket: string | null = null;
    const result = await driver.transaction(async (c) => {
      await c.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      await c.query("SELECT set_config('learn.runtime_mode',$1,true)", [mode]);
      const before =
        mode === "real" || driver.securityArchive
          ? (
              await c.query<{ v: number }>(
                "SELECT public.learn_security_archive_version() v",
              )
            ).rows[0].v
          : null;
      const value = await work(c);
      if (before !== null) {
        const after = (
          await c.query<{ v: number }>(
            "SELECT public.learn_security_archive_version() v",
          )
        ).rows[0].v;
        if (after !== before && !driver.securityArchive)
          throw new DataError("SECURITY_ARCHIVE_REQUIRED");
        if (driver.securityArchive) {
          const state = (
            await c.query<{ data: unknown }>(
              "SELECT public.learn_security_archive_state() data",
            )
          ).rows[0].data;
          ticket = await driver.securityArchive.stage(state);
        }
      }
      return value;
    });
    // A crash/unknown commit leaves a durable pending intent. No automatic retry,
    // reset or deletion of that intent; recovery/latest checks remain closed.
    if (driver.securityArchive) await driver.securityArchive.committed(ticket);
    return result;
  }
  let archiveQueue: Promise<unknown> = Promise.resolve();
  function durableTransaction<T>(
    work: (connection: SqlConnection) => Promise<T>,
  ): Promise<T> {
    if (!driver.securityArchive) return performTransaction(work);
    const result = archiveQueue.then(() =>
      driver.securityArchive?.exclusive
        ? driver.securityArchive.exclusive(() => performTransaction(work))
        : performTransaction(work),
    );
    archiveQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  return {
    async transaction<T>(
      work: (connection: SqlConnection) => Promise<T>,
    ): Promise<T> {
      try {
        return await durableTransaction(async (connection) => {
          return work(connection);
        });
      } catch (error) {
        throw dataError(error);
      }
    },
    async withIdentity<T>(
      principal: Principal,
      surface: Surface,
      work: (connection: SqlConnection) => Promise<T>,
    ): Promise<T> {
      if (
        !principal.userId ||
        Date.parse(principal.expiresAt) <= Date.now() ||
        !Number.isFinite(Date.parse(principal.expiresAt))
      )
        throw new DataError("AUTH_REQUIRED");
      try {
        return await durableTransaction(async (connection) => {
          // Transaction-local only: no identity can survive release to the pool.
          await connection.query(
            "SELECT set_config($1,$2,true),set_config($3,$4,true)",
            ["learn.actor_id", principal.userId, "learn.surface", surface],
          );
          await connection.query("SELECT public.learn_assert_actor()");
          return work(connection);
        });
      } catch (error) {
        throw dataError(error);
      }
    },
  };
}
export type LearnDatabase = ReturnType<typeof createDatabase>;

export function platformSqlConnection(tx: PlatformPgTransaction): SqlConnection {
  return {
    async query<T extends Row>(text: string, params: unknown[] = []) {
      const jsonTextParameters = new Set(
        Array.from(
          text.matchAll(/\$(\d+)\s*::\s*jsonb?\b/gi),
          ([, index]) => Number(index) - 1,
        ),
      );
      // Learn callers supply JSON text. Bind it as text and let the explicit
      // SQL cast decode it without a second JSON serialization by postgres.js.
      const bound = params.map((value, index) =>
        typeof value === "string" && jsonTextParameters.has(index)
          ? tx.typed(value, 25)
          : value,
      );
      return { rows: Array.from(await tx.unsafe(text, bound as never[])) as T[] };
    },
  };
}

// No env read, pool, SDK or remote probe on import/construction in fixture mode.
export function createRealDatabase(
  mode: "fixture" | "real",
  securityArchive?: SecurityArchive,
) {
  return createDatabase(
    {
      securityArchive,
      async transaction(work) {
        if (mode !== "real" || process.env.LEARN_ADAPTER_MODE !== "real")
          throw new DataError("REAL_DATABASE_DISABLED");
        const { withPlatformTransaction } =
          await import("@zhiqiran/platform/database");
        return withPlatformTransaction((tx) => work(platformSqlConnection(tx)));
      },
    },
    "real",
  );
}
