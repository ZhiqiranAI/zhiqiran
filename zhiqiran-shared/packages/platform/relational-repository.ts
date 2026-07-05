import { randomUUID } from "node:crypto";

import {
  assertRelationalOperationResult,
  getPlatformRelationalServerClient,
} from "./relational-server";
import { ensurePlatformCloudbasePgSdkCheckTableReady } from "./relational-bootstrap";
import type {
  PlatformRelationalClient,
  PlatformRelationalStatus,
} from "./relational-types";

const DEFAULT_TABLE = "platform_cloudbase_pg_sdk_checks";

export interface PlatformCloudbasePgSdkCheckRecord {
  id: string;
  label: string;
  status: PlatformRelationalStatus;
  payload: Record<string, unknown>;
  source: string;
  createdAt: string;
  updatedAt: string;
}

interface PlatformCloudbasePgSdkCheckRow {
  id: string;
  label: string;
  status: PlatformRelationalStatus;
  payload: Record<string, unknown>;
  source: string;
  created_at: string;
  updated_at: string;
}

function mapRecord(row: PlatformCloudbasePgSdkCheckRow): PlatformCloudbasePgSdkCheckRecord {
  return {
    id: row.id,
    label: row.label,
    status: row.status,
    payload: row.payload,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getClient(client: PlatformRelationalClient | undefined) {
  return client ?? getPlatformRelationalServerClient();
}

function takeSingleRow(
  rows: PlatformCloudbasePgSdkCheckRow[] | null,
  message: string,
) {
  const row = Array.isArray(rows) ? rows[0] : null;

  if (!row) {
    throw new Error(message);
  }

  return row;
}

export async function createPlatformCloudbasePgSdkCheck(
  input: {
    label: string;
    status?: PlatformRelationalStatus;
    payload?: Record<string, unknown>;
    source?: string;
  },
  options?: {
    table?: string;
    client?: PlatformRelationalClient;
  },
) {
  const table = options?.table ?? DEFAULT_TABLE;
  const client = getClient(options?.client);
  const result = await client
    .from<PlatformCloudbasePgSdkCheckRow>(table)
    .insert({
      id: randomUUID(),
      label: input.label,
      status: input.status ?? "pending",
      payload: input.payload ?? {},
      source: input.source ?? "cloudbase_js_sdk",
    })
    .select("*");

  assertRelationalOperationResult(result, {
    operation: "insert",
    table,
  });

  return mapRecord(
    takeSingleRow(result.data, "CloudBase PostgreSQL SDK 新增验证记录失败。"),
  );
}

export async function getPlatformCloudbasePgSdkCheckById(
  id: string,
  options?: {
    table?: string;
    client?: PlatformRelationalClient;
  },
) {
  const table = options?.table ?? DEFAULT_TABLE;
  const client = getClient(options?.client);
  const result = await client
    .from<PlatformCloudbasePgSdkCheckRow>(table)
    .select("*")
    .eq("id", id)
    .limit(1);

  assertRelationalOperationResult(result, {
    operation: "select",
    table,
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapRecord(row) : null;
}

export async function listPlatformCloudbasePgSdkChecks(
  input?: {
    limit?: number;
    status?: PlatformRelationalStatus;
  },
  options?: {
    table?: string;
    client?: PlatformRelationalClient;
  },
) {
  const table = options?.table ?? DEFAULT_TABLE;
  const client = getClient(options?.client);
  const baseQuery = client
    .from<PlatformCloudbasePgSdkCheckRow>(table)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(input?.limit ?? 20);

  const query = input?.status ? baseQuery.eq("status", input.status) : baseQuery;
  const result = await query;

  assertRelationalOperationResult(result, {
    operation: "list",
    table,
  });

  return Array.isArray(result.data) ? result.data.map(mapRecord) : [];
}

export async function updatePlatformCloudbasePgSdkCheck(
  id: string,
  input: {
    label?: string;
    status?: PlatformRelationalStatus;
    payload?: Record<string, unknown>;
  },
  options?: {
    table?: string;
    client?: PlatformRelationalClient;
  },
) {
  const table = options?.table ?? DEFAULT_TABLE;
  const client = getClient(options?.client);
  const result = await client
    .from<PlatformCloudbasePgSdkCheckRow>(table)
    .update({
      ...(input.label ? { label: input.label } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.payload ? { payload: input.payload } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*");

  assertRelationalOperationResult(result, {
    operation: "update",
    table,
  });

  return mapRecord(
    takeSingleRow(result.data, "CloudBase PostgreSQL SDK 更新验证记录失败。"),
  );
}

export async function deletePlatformCloudbasePgSdkCheck(
  id: string,
  options?: {
    table?: string;
    client?: PlatformRelationalClient;
  },
) {
  const table = options?.table ?? DEFAULT_TABLE;
  const client = getClient(options?.client);
  const result = await client
    .from<PlatformCloudbasePgSdkCheckRow>(table)
    .delete()
    .eq("id", id)
    .select("*");

  assertRelationalOperationResult(result, {
    operation: "delete",
    table,
  });

  return mapRecord(
    takeSingleRow(result.data, "CloudBase PostgreSQL SDK 删除验证记录失败。"),
  );
}

export async function runPlatformCloudbasePgSdkCrudVerification(options?: {
  table?: string;
  client?: PlatformRelationalClient;
}) {
  const table = options?.table ?? DEFAULT_TABLE;
  const client = getClient(options?.client);

  const { connection, bootstrap } = await ensurePlatformCloudbasePgSdkCheckTableReady({
    table,
    client,
  });

  const created = await createPlatformCloudbasePgSdkCheck(
    {
      label: "cloudbase-sdk-connectivity-check",
      status: "pending",
      payload: {
        phase: "create",
      },
    },
    { table, client },
  );

  const fetched = await getPlatformCloudbasePgSdkCheckById(created.id, {
    table,
    client,
  });

  const updated = await updatePlatformCloudbasePgSdkCheck(
    created.id,
    {
      status: "verified",
      payload: {
        phase: "update",
      },
    },
    { table, client },
  );

  const listed = await listPlatformCloudbasePgSdkChecks(
    {
      limit: 5,
      status: "verified",
    },
    { table, client },
  );

  const removed = await deletePlatformCloudbasePgSdkCheck(created.id, {
    table,
    client,
  });

  return {
    verifiedAt: new Date().toISOString(),
    bootstrap,
    connection,
    created,
    fetched,
    updated,
    listedCount: listed.length,
    removed,
  };
}
