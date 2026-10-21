import type postgres from "postgres";

import { getPlatformPgPool } from "./database";
import {
  type PlatformRelationalOperationContext,
  type PlatformRelationalOperationResult,
  type PlatformRelationalClient,
  PlatformRelationalOperationError,
} from "./relational-types";

// The repository facade is provider-neutral. SQL identifiers are validated and
// values remain bound parameters; no database SDK or public database client exists.
function identifier(value: string, qualified = false): string {
  const parts = value.split(".");
  if (
    (!qualified && parts.length !== 1) ||
    parts.length > 2 ||
    parts.some((part) => !/^[a-z_][a-z0-9_]*$/i.test(part))
  ) {
    throw new Error(`Invalid SQL identifier: ${value}`);
  }
  return parts.map((part) => `"${part}"`).join(".");
}

function projection(value: string): string {
  return value === "*"
    ? "*"
    : value
        .split(",")
        .map((part) => identifier(part.trim()))
        .join(", ");
}

type BoundValue = { column: string; value: unknown };

export function createPlatformRelationalServerClient(
  getSql: () => postgres.Sql = getPlatformPgPool,
): PlatformRelationalClient {
  class Query<T> {
    private operation: "select" | "insert" | "update" | "delete" = "select";
    private columns = "*";
    private rows: Record<string, unknown>[] = [];
    private filters: BoundValue[] = [];
    private ordering: string[] = [];
    private rowLimit: number | undefined;
    private exactCount = false;
    private head = false;
    private result: Promise<PlatformRelationalOperationResult<T[]>> | undefined;
    private readonly table: string;

    constructor(table: string) {
      this.table = identifier(table, true);
    }

    select(columns = "*", options?: { count?: "exact"; head?: boolean }) {
      this.columns = projection(columns);
      this.exactCount = options?.count === "exact";
      this.head = options?.head ?? false;
      return this;
    }
    insert(values: Record<string, unknown> | Record<string, unknown>[]) {
      this.operation = "insert";
      this.rows = Array.isArray(values) ? values : [values];
      return this;
    }
    update(values: Record<string, unknown>) {
      this.operation = "update";
      this.rows = [values];
      return this;
    }
    delete() {
      this.operation = "delete";
      return this;
    }
    eq(column: string, value: unknown) {
      identifier(column);
      if (value === undefined) throw new Error("Undefined SQL filter value");
      this.filters.push({ column, value });
      return this;
    }
    order(column: string, options?: { ascending?: boolean }) {
      this.ordering.push(
        `${identifier(column)} ${options?.ascending === false ? "desc" : "asc"}`,
      );
      return this;
    }
    limit(value: number) {
      if (!Number.isSafeInteger(value) || value < 0)
        throw new Error("Invalid SQL limit");
      this.rowLimit = value;
      return this;
    }
    then<TResult1 = PlatformRelationalOperationResult<T[]>, TResult2 = never>(
      onfulfilled?:
        | ((
            value: PlatformRelationalOperationResult<T[]>,
          ) => TResult1 | PromiseLike<TResult1>)
        | null,
      onrejected?:
        | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
        | null,
    ): Promise<TResult1 | TResult2> {
      this.result ??= this.execute();
      return this.result.then(onfulfilled, onrejected);
    }
    private async execute(): Promise<PlatformRelationalOperationResult<T[]>> {
      const parameters: BoundValue[] = [];
      const bind = (column: string, value: unknown) => {
        if (value === undefined)
          throw new Error(`Undefined SQL value: ${column}`);
        parameters.push({ column, value });
        return `$${parameters.length}`;
      };
      try {
        let statement: string;
        if (this.operation === "insert") {
          const columns = Object.keys(this.rows[0] ?? {});
          if (
            !columns.length ||
            this.rows.some(
              (row) =>
                Object.keys(row).length !== columns.length ||
                columns.some((column) => !(column in row)),
            )
          ) {
            throw new Error("Insert rows must have the same nonempty columns");
          }
          statement = `insert into ${this.table} (${columns.map((column) => identifier(column)).join(", ")}) values `;
          statement += this.rows
            .map(
              (row) =>
                `(${columns.map((column) => bind(column, row[column])).join(", ")})`,
            )
            .join(", ");
        } else if (this.operation === "update") {
          const entries = Object.entries(this.rows[0] ?? {});
          if (!entries.length) throw new Error("Empty update");
          statement = `update ${this.table} set ${entries.map(([column, value]) => `${identifier(column)} = ${bind(column, value)}`).join(", ")}`;
        } else {
          statement =
            this.operation === "delete"
              ? `delete from ${this.table}`
              : `select ${this.columns} from ${this.table}`;
        }
        if (
          (this.operation === "update" || this.operation === "delete") &&
          !this.filters.length
        ) {
          throw new Error("Update and delete require an explicit filter");
        }
        const where = this.filters.length
          ? " where " +
            this.filters
              .map(({ column, value }) =>
                value === null
                  ? `${identifier(column)} is null`
                  : `${identifier(column)} = ${bind(column, value)}`,
              )
              .join(" and ")
          : "";
        statement += where;
        const sql = getSql();
        const values = () =>
          parameters.map(({ column, value }) => {
            if (
              value !== null &&
              typeof value === "object" &&
              !(value instanceof Date) &&
              !(value instanceof Uint8Array)
            ) {
              return Array.isArray(value) &&
                ["redirect_uris", "allowed_scopes"].includes(column)
                ? sql.array(value as string[], 25)
                : sql.json(value as postgres.JSONValue);
            }
            return value;
          });
        let count: number | undefined;
        if (this.exactCount && this.operation === "select") {
          const counts = await sql.unsafe(
            `select count(*)::integer as count from ${this.table}${where}`,
            values() as never[],
          );
          count = Number(counts[0]?.count ?? 0);
        }
        if (this.head) return { data: [], error: null, count };
        if (this.operation === "select") {
          if (this.ordering.length)
            statement += " order by " + this.ordering.join(", ");
          if (this.rowLimit !== undefined)
            statement += ` limit ${bind("limit", this.rowLimit)}`;
        } else {
          statement += ` returning ${this.columns}`;
        }
        const rows = await sql.unsafe(statement, values() as never[]);
        return { data: Array.from(rows) as T[], error: null, count };
      } catch (error) {
        const cause = error as {
          code?: string;
          message?: string;
          detail?: string;
          hint?: string;
        };
        return {
          data: null,
          error: {
            code: cause.code ?? "DB_OPERATION_FAILED",
            message: cause.message ?? "PostgreSQL operation failed",
            details: cause.detail,
            hint: cause.hint,
          },
        };
      }
    }
  }
  return {
    from<T>(table: string) {
      return new Query<T>(table);
    },
  };
}

let client: PlatformRelationalClient | undefined;
export function getPlatformRelationalServerClient() {
  return (client ??= createPlatformRelationalServerClient());
}

export function assertRelationalOperationResult<T>(
  result: PlatformRelationalOperationResult<T>,
  context: PlatformRelationalOperationContext,
) {
  if (!result.error) return result;
  throw new PlatformRelationalOperationError({
    code: result.error.code ?? "DB_OPERATION_FAILED",
    ...context,
    message: result.error.message ?? "RDS PostgreSQL 数据库操作失败。",
    details: result.error.details,
    hint: result.error.hint,
    status: result.error.status ?? result.status,
  });
}

export async function verifyPlatformRelationalConnection(input?: {
  table?: string;
  client?: PlatformRelationalClient;
}) {
  const table = input?.table ?? "user_profiles";
  const result = await (input?.client ?? getPlatformRelationalServerClient())
    .from(table)
    .select("id", { count: "exact", head: true });
  assertRelationalOperationResult(result, {
    operation: "verify-connection",
    table,
  });
  return { ok: true as const, table, count: result.count ?? null };
}
