import { createPlatformPgAdminConnection } from "./database";

export interface PlatformRelationalSqlExecutor {
  execute(statement: string): Promise<unknown>;
  close(): Promise<void>;
}

// Explicit administrative tools only. Runtime repositories never execute DDL.
export async function createPlatformRelationalSqlExecutor(): Promise<PlatformRelationalSqlExecutor> {
  const sql = createPlatformPgAdminConnection();
  return {
    execute: (statement) => sql.unsafe(statement),
    close: () => sql.end(),
  };
}
