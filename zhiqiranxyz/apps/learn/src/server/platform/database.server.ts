import type { Principal } from "../auth.server";

export type Row = Record<string, unknown>;
export interface SqlConnection {
  query<T extends Row = Row>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
}
export interface TransactionDriver {
  transaction<T>(work: (connection: SqlConnection) => Promise<T>): Promise<T>;
}
export class DataError extends Error {
  constructor(
    readonly code: string,
    readonly retryable = false,
  ) {
    super(code);
  }
}
export function dataError(error: unknown): DataError {
  if (error instanceof DataError) return error;
  const code = (error as { code?: string })?.code;
  if (code === "42501") return new DataError("ACCESS_DENIED");
  if (
    code === "23505" ||
    code === "23503" ||
    code === "23514" ||
    code === "22023"
  )
    return new DataError("DATA_CONFLICT");
  return new DataError(
    "DATABASE_UNAVAILABLE",
    code === "40001" || code === "40P01",
  );
}
export type Surface =
  | "learner"
  | "teacher"
  | "management"
  | "reviewer"
  | "operator"
  | "projection";
export function createDatabase(
  driver: TransactionDriver,
  mode: "fixture" | "real" = "fixture",
) {
  return {
    async transaction<T>(
      work: (connection: SqlConnection) => Promise<T>,
    ): Promise<T> {
      try {
        return await driver.transaction(async (connection) => {
          await connection.query(
            "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
          );
          await connection.query(
            "SELECT set_config('learn.runtime_mode',$1,true)",
            [mode],
          );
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
        return await driver.transaction(async (connection) => {
          await connection.query(
            "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
          );
          await connection.query(
            "SELECT set_config('learn.runtime_mode',$1,true)",
            [mode],
          );
          // Transaction-local only: no identity can survive release to the pool.
          await connection.query(
            "SELECT set_config($1,$2,true),set_config($3,$4,true)",
            ["learn.actor_id", principal.userId, "learn.surface", surface],
          );
          return work(connection);
        });
      } catch (error) {
        throw dataError(error);
      }
    },
  };
}
export type LearnDatabase = ReturnType<typeof createDatabase>;

// No env read, pool, SDK or remote probe on import/construction in fixture mode.
export function createRealDatabase(mode: "fixture" | "real") {
  return createDatabase(
    {
      async transaction(work) {
        if (mode !== "real" || process.env.LEARN_ADAPTER_MODE !== "real")
          throw new DataError("REAL_DATABASE_DISABLED");
        const { withPlatformTransaction } =
          await import("@zhiqiran/platform/database");
        return withPlatformTransaction(async (tx) =>
          work({
            query: async <T extends Row>(
              text: string,
              params: unknown[] = [],
            ) => ({
              rows: Array.from(await tx.unsafe(text, params as never[])) as T[],
            }),
          }),
        );
      },
    },
    "real",
  );
}
