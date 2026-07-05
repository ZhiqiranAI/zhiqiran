export type PlatformRelationalStatus = "pending" | "verified" | "failed" | "archived";

export interface PlatformRelationalOperationContext {
  readonly operation: string;
  readonly table: string;
}

export interface PlatformRelationalOperationResult<T> {
  readonly data: T | null;
  readonly error: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: string;
    readonly hint?: string;
    readonly status?: number;
  } | null;
  readonly count?: number | null;
  readonly status?: number;
  readonly statusText?: string;
}

export interface PlatformRelationalSelectBuilder<T = Record<string, unknown>>
  extends PromiseLike<PlatformRelationalOperationResult<T[]>> {
  eq(column: string, value: unknown): PlatformRelationalSelectBuilder<T>;
  order(
    column: string,
    options?: {
      ascending?: boolean;
    },
  ): PlatformRelationalSelectBuilder<T>;
  limit(value: number): PlatformRelationalSelectBuilder<T>;
}

export interface PlatformRelationalQueryBuilder<T = Record<string, unknown>> {
  select(
    columns?: string,
    options?: { count?: "exact"; head?: boolean },
  ): PlatformRelationalSelectBuilder<T>;
  insert(
    values: Record<string, unknown> | Array<Record<string, unknown>>,
  ): {
    select(columns?: string): PlatformRelationalSelectBuilder<T>;
  };
  update(values: Record<string, unknown>): {
    eq(column: string, value: unknown): {
      select(columns?: string): PlatformRelationalSelectBuilder<T>;
    };
  };
  delete(): {
    eq(column: string, value: unknown): {
      select(columns?: string): PlatformRelationalSelectBuilder<T>;
    };
  };
  eq(column: string, value: unknown): PlatformRelationalQueryBuilder<T>;
  order(
    column: string,
    options?: {
      ascending?: boolean;
    },
  ): PlatformRelationalQueryBuilder<T>;
  limit(value: number): PlatformRelationalQueryBuilder<T>;
}

export interface PlatformRelationalClient {
  from<T = Record<string, unknown>>(table: string): PlatformRelationalQueryBuilder<T>;
}

export class PlatformRelationalOperationError extends Error {
  readonly code: string;
  readonly table: string;
  readonly operation: string;
  readonly details?: string;
  readonly hint?: string;
  readonly status?: number;

  constructor(input: {
    code: string;
    table: string;
    operation: string;
    message: string;
    details?: string;
    hint?: string;
    status?: number;
  }) {
    super(input.message);
    this.name = "PlatformRelationalOperationError";
    this.code = input.code;
    this.table = input.table;
    this.operation = input.operation;
    this.details = input.details;
    this.hint = input.hint;
    this.status = input.status;
  }
}
