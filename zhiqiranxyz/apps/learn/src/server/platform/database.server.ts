import type { Principal } from "../auth.server";
import type { PlatformPgTransaction } from "@zhiqiran/platform/database";
import type { CourseTiming } from "../measurements.server";

export type Row = Record<string, unknown>;
export interface SqlConnection {
  query<T extends Row = Row>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
}

export async function withStatementTimeout<T>(
  connection: SqlConnection,
  limitMs: number,
  work: (timeoutMs: number) => Promise<T>,
): Promise<T> {
  const {
    rows: [{ timeout }],
  } = await connection.query<{ timeout: number }>(
    "SELECT setting::integer AS timeout FROM pg_catalog.pg_settings WHERE name = 'statement_timeout'",
  );
  if (timeout > 0 && timeout <= limitMs) return work(timeout);
  const set = (ms: number) =>
    connection.query("SELECT set_config('statement_timeout',$1,true)", [
      `${ms}ms`,
    ]);
  await set(limitMs);
  // When the statement fails the transaction rolls back the local setting.
  // On success, restore it before the caller's archive work.
  const result = await work(limitMs);
  await set(timeout);
  return result;
}

export interface SecurityArchive {
  exclusive?<T>(work: () => Promise<T>): Promise<T>;
  assertReadable?(): Promise<void>;
  stage(checkpoint: unknown): Promise<string | null>;
  committed(token: string | null): Promise<void>;
}
export interface TransactionDriver {
  securityArchive?: SecurityArchive;
  transaction<T>(work: (connection: SqlConnection) => Promise<T>): Promise<T>;
}
export type QueryCancelReason =
  | "statement_timeout"
  | "user_request"
  | "unknown";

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
    retryable || code === "25P03" || code === "22P02" ? code : undefined;
  return new DataError("DATABASE_UNAVAILABLE", retryable, sqlState);
}
export type DatabasePhase =
  | "archive_lock"
  | "begin"
  | "setup"
  | "identity"
  | "operation"
  | "archive_snapshot"
  | "archive_stage"
  | "commit"
  | "archive_finalize";

export type DatabaseFailure = {
  phase: DatabasePhase;
  kind: "connection" | "transaction" | "sql" | "archive" | "unknown";
  driverCode?: string;
  sqlState?: string;
  cancelReason?: QueryCancelReason;
};
const connectionCodes = new Set([
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "CONNECTION_DESTROYED",
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "CERT_HAS_EXPIRED",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
]);
const transactionState = /^(?:25|2D|40)/;
const serverConnectionStates = new Set([
  "57P01",
  "57P02",
  "57P03",
  "57P04",
  "57P05",
]);
const archivePhases = new Set<DatabasePhase>([
  "archive_lock",
  "archive_snapshot",
  "archive_stage",
  "archive_finalize",
]);
function databaseFailure(
  error: unknown,
  phase: DatabasePhase,
): DatabaseFailure {
  if (archivePhases.has(phase) && phase !== "archive_snapshot")
    return { phase, kind: "archive" };
  const { code, severity } =
    (error as { code?: unknown; severity?: unknown } | null) ?? {};
  if (typeof code === "string") {
    if (connectionCodes.has(code))
      return { phase, kind: "connection", driverCode: code };
    // PostgreSQL errors carry a server severity. Driver and application codes
    // can have the same shape as a SQLSTATE without coming from PostgreSQL.
    if (
      /^[0-9A-Z]{5}$/.test(code) &&
      (severity === "ERROR" || severity === "FATAL" || severity === "PANIC")
    ) {
      if (transactionState.test(code) || code === "08007")
        return { phase, kind: "transaction", sqlState: code };
      if (code.startsWith("08") || serverConnectionStates.has(code))
        return { phase, kind: "connection", sqlState: code };
      return {
        phase,
        kind: "sql",
        sqlState: code,
        ...(code === "57014"
          ? { cancelReason: dataError(error).cancelReason }
          : {}),
      };
    }
  }
  const kind = archivePhases.has(phase)
    ? "archive"
    : phase === "commit"
      ? "transaction"
      : "unknown";
  return { phase, kind };
}

type MarkPhase = (phase: DatabasePhase) => void;
type ReportFailure = (failure: DatabaseFailure) => void;
const ignorePhase: MarkPhase = () => {};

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
    mark: MarkPhase = ignorePhase,
  ): Promise<T> {
    let ticket: string | null = null;
    mark("begin");
    const result = await driver.transaction(async (c) => {
      mark("setup");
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
        mark("archive_snapshot");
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
          mark("archive_stage");
          ticket = await driver.securityArchive.stage(state);
        }
      }
      mark("commit");
      return value;
    });
    // A crash/unknown commit leaves a durable pending intent. No automatic retry,
    // reset or deletion of that intent; recovery/latest checks remain closed.
    if (driver.securityArchive) {
      mark("archive_finalize");
      await driver.securityArchive.committed(ticket);
    }
    return result;
  }
  let archiveQueue: Promise<unknown> = Promise.resolve();
  function orderedArchive<T>(
    work: () => Promise<T>,
    mark: MarkPhase = ignorePhase,
  ): Promise<T> {
    const archive = driver.securityArchive;
    if (!archive) return work();
    const result = archiveQueue.then(() => {
      mark("archive_lock");
      return archive.exclusive ? archive.exclusive(work) : work();
    });
    archiveQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  function durableTransaction<T>(
    work: (connection: SqlConnection) => Promise<T>,
    mark: MarkPhase = ignorePhase,
  ): Promise<T> {
    return orderedArchive(() => performTransaction(work, mark), mark);
  }
  return {
    async readCourse<T>(
      principal: Principal | null,
      work: (connection: SqlConnection) => Promise<T>,
      timing: CourseTiming,
    ): Promise<T> {
      assertPrincipal(principal);
      const archive = driver.securityArchive;
      if (mode === "real" && !archive?.assertReadable)
        throw new DataError("SECURITY_ARCHIVE_REQUIRED");
      const guard = () =>
        timing.measure("course-archive-guard", async () => archive?.assertReadable?.());
      const read = async () => {
        // SQL enforces that a page read cannot create an archive event.
        // Check availability on both sides of the read, including any pending
        // commit or recovery quarantine, without entering the writer queue.
        await guard();
        const value = await driver.transaction(async (connection) => {
          await timing.measure("course-db-setup", async () => {
            await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
            await connection.query(
              `SELECT set_config('learn.runtime_mode',$1,true),
                      set_config('learn.actor_id',$2,true),
                      set_config('learn.surface',$3,true)`,
              [mode, principal?.userId ?? "", principal ? "learner" : "public_reader"],
            );
          });
          return timing.measure("course-query", () => work(connection));
        });
        await guard();
        return value;
      };
      try {
        // The browser fixture shares an in-process archive with its jobs.
        return await (mode === "fixture" ? orderedArchive(read) : read());
      } catch (error) {
        throw dataError(error);
      }
    },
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
      reportFailure?: ReportFailure,
    ): Promise<T> {
      assertPrincipal(principal);
      let phase: DatabasePhase = "begin";
      const mark: MarkPhase = reportFailure
        ? (value) => {
            phase = value;
          }
        : ignorePhase;
      try {
        return await durableTransaction(async (connection) => {
          mark("identity");
          // Transaction-local only: no identity can survive release to the pool.
          await connection.query(
            "SELECT set_config($1,$2,true),set_config($3,$4,true)",
            ["learn.actor_id", principal.userId, "learn.surface", surface],
          );
          await connection.query("SELECT public.learn_assert_actor()");
          mark("operation");
          return work(connection);
        }, mark);
      } catch (error) {
        if (
          reportFailure &&
          (!(error instanceof DataError) || archivePhases.has(phase))
        ) {
          try {
            reportFailure(databaseFailure(error, phase));
          } catch {
            // A failed log sink must not replace the operation error.
          }
        }
        throw dataError(error);
      }
    },
  };
}
function assertPrincipal(principal: Principal | null) {
  if (!principal) return;
  const expiry = Date.parse(principal.expiresAt);
  if (!principal.userId || !Number.isFinite(expiry) || expiry <= Date.now())
    throw new DataError("AUTH_REQUIRED");
}
export type LearnDatabase = ReturnType<typeof createDatabase>;

export function platformSqlConnection(
  tx: PlatformPgTransaction,
): SqlConnection {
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
      return {
        rows: Array.from(await tx.unsafe(text, bound as never[])) as T[],
      };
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
