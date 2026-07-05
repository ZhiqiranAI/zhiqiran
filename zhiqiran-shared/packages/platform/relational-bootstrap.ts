import type { PlatformRelationalClient } from "./relational-types";
import { PlatformRelationalOperationError } from "./relational-types";
import {
  getPlatformRelationalServerConfig,
  type PlatformRelationalServerConfig,
} from "./server-config";
import { verifyPlatformRelationalConnection } from "./relational-server";

const DEFAULT_TABLE = "platform_cloudbase_pg_sdk_checks";

export interface PlatformRelationalSqlExecutor {
  execute(sql: string): Promise<unknown>;
}

export interface PlatformRelationalBootstrapReport {
  table: string;
  existed: boolean;
  created: boolean;
  strategy: "existing" | "manager-node";
}

function normalizeManagerBootstrapError(error: unknown, table: string) {
  if (!(error instanceof Error)) {
    return error;
  }

  const cause = error as Error & {
    code?: string;
    requestId?: string;
    original?: {
      Code?: string;
      Message?: string;
    };
  };
  const code = cause.original?.Code ?? cause.code;
  const message = cause.original?.Message ?? cause.message;

  if (code === "AuthFailure.UnauthorizedOperation") {
    return new PlatformRelationalOperationError({
      code: "DB_TABLE_BOOTSTRAP_FAILED",
      table,
      operation: "bootstrap-table",
      message:
        "CloudBase 管理端凭证缺少自动建表所需权限，无法执行 executePGSql。请为当前 SecretId/SecretKey 补充 CloudBase 环境访问权限。",
      details: message,
    });
  }

  return new PlatformRelationalOperationError({
    code: "DB_TABLE_BOOTSTRAP_FAILED",
    table,
    operation: "bootstrap-table",
    message: "CloudBase 管理端自动建表失败。",
    details: message,
  });
}

function sanitizeIdentifier(input: string) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(input)) {
    throw new PlatformRelationalOperationError({
      code: "DB_TABLE_BOOTSTRAP_FAILED",
      table: input,
      operation: "bootstrap-table",
      message: `CloudBase PostgreSQL 表名不合法，无法自动建表：${input}`,
    });
  }

  return input;
}

function resolveTableNameParts(table: string) {
  const [schemaPart, tablePart] = table.includes(".")
    ? table.split(".", 2)
    : ["public", table];

  return {
    schema: sanitizeIdentifier(schemaPart ?? "public"),
    table: sanitizeIdentifier(tablePart ?? table),
  };
}

function readManagerConfig(
  config?: PlatformRelationalServerConfig | null,
): PlatformRelationalServerConfig | null {
  return config ?? getPlatformRelationalServerConfig();
}

function canUseManagerNode(
  config: PlatformRelationalServerConfig | null | undefined,
): config is PlatformRelationalServerConfig {
  return Boolean(config?.envId && config.secretId && config.secretKey);
}

function buildCheckTableExistsSql(table: string) {
  const target = resolveTableNameParts(table);

  return `select exists (
  select 1
  from information_schema.tables
  where table_schema = '${target.schema}'
    and table_name = '${target.table}'
) as table_exists;`;
}

export function buildCreatePlatformCloudbasePgSdkChecksTableSql(table = DEFAULT_TABLE) {
  const target = resolveTableNameParts(table);
  const qualifiedTable = `${target.schema}.${target.table}`;
  const statusIndex = `${target.table}_status_idx`;
  const createdAtIndex = `${target.table}_created_at_idx`;

  return `create table if not exists ${qualifiedTable} (
  id uuid primary key,
  label text not null,
  status text not null check (status in ('pending', 'verified', 'failed', 'archived')),
  payload jsonb not null default '{}'::jsonb,
  source text not null default 'cloudbase_js_sdk',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ${statusIndex}
  on ${qualifiedTable} (status);

create index if not exists ${createdAtIndex}
  on ${qualifiedTable} (created_at desc);`;
}

function parseTableExistsResult(result: unknown) {
  const rows = extractRows(result);

  if (rows.length === 0) {
    return false;
  }

  const firstRow = rows[0] as Record<string, unknown>;
  const rawValue =
    firstRow.table_exists ??
    firstRow.tableExists ??
    firstRow.exists ??
    firstRow.EXISTS ??
    null;

  return rawValue === true || rawValue === "t" || rawValue === "true" || rawValue === 1;
}

function extractRows(result: unknown) {
  if (!result || typeof result !== "object") {
    return [];
  }

  const record = result as Record<string, unknown>;
  const candidates = [
    record.Rows,
    record.rows,
    record.Data,
    record.data,
    record.Result,
    record.result,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.flatMap((item) => {
        if (typeof item === "string") {
          try {
            const parsed = JSON.parse(item);
            return Array.isArray(parsed) ? parsed : [parsed];
          } catch {
            return [];
          }
        }

        return [item];
      });
    }

    if (typeof candidate === "string") {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // Ignore invalid JSON and continue checking other result shapes.
      }
    }
  }

  return [];
}

export async function createPlatformRelationalSqlExecutor(
  config?: PlatformRelationalServerConfig | null,
): Promise<PlatformRelationalSqlExecutor> {
  const managerConfig = readManagerConfig(config);

  if (!canUseManagerNode(managerConfig)) {
    throw new PlatformRelationalOperationError({
      code: "DB_TABLE_BOOTSTRAP_FAILED",
      table: DEFAULT_TABLE,
      operation: "bootstrap-table",
      message:
        "缺少 CloudBase 管理端凭证，无法自动创建 PostgreSQL 表。请补充 PLATFORM_SECRET_ID 与 PLATFORM_SECRET_KEY。",
    });
  }

  const { default: CloudBase } = await import("@cloudbase/manager-node");
  const app = CloudBase.init({
    envId: managerConfig.envId,
    secretId: managerConfig.secretId ?? undefined,
    secretKey: managerConfig.secretKey ?? undefined,
    token: managerConfig.sessionToken ?? undefined,
    proxy: managerConfig.proxy ?? undefined,
    region: managerConfig.region ?? undefined,
  });

  return {
    async execute(sql: string) {
      try {
        return await app.database.executePGSql({
          EnvId: managerConfig.envId,
          Sql: sql,
        });
      } catch (error) {
        throw normalizeManagerBootstrapError(error, DEFAULT_TABLE);
      }
    },
  };
}

export async function ensurePlatformCloudbasePgSdkCheckTableReady(options?: {
  table?: string;
  client?: PlatformRelationalClient;
  config?: PlatformRelationalServerConfig | null;
  sqlExecutor?: PlatformRelationalSqlExecutor;
  verifyConnection?: typeof verifyPlatformRelationalConnection;
}) {
  const table = options?.table ?? DEFAULT_TABLE;
  const verifyConnection = options?.verifyConnection ?? verifyPlatformRelationalConnection;

  try {
    const connection = await verifyConnection({
      table,
      client: options?.client,
    });

    return {
      connection,
      bootstrap: {
        table,
        existed: true,
        created: false,
        strategy: "existing",
      } satisfies PlatformRelationalBootstrapReport,
    };
  } catch (error) {
    if (
      !(
        error instanceof PlatformRelationalOperationError &&
        error.code === "DB_RESOURCE_NOT_FOUND"
      )
    ) {
      throw error;
    }
  }

  const sqlExecutor =
    options?.sqlExecutor ?? (await createPlatformRelationalSqlExecutor(options?.config));
  const existed = parseTableExistsResult(
    await sqlExecutor.execute(buildCheckTableExistsSql(table)),
  );

  if (!existed) {
    await sqlExecutor.execute(buildCreatePlatformCloudbasePgSdkChecksTableSql(table));
  }

  const connection = await verifyConnection({
    table,
    client: options?.client,
  });

  return {
    connection,
    bootstrap: {
      table,
      existed,
      created: !existed,
      strategy: "manager-node",
    } satisfies PlatformRelationalBootstrapReport,
  };
}
