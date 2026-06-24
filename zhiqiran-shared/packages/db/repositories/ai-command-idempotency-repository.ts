import "server-only";

import { getSql } from "../client";

export interface AiCommandIdempotencyRecord {
  idempotencyKey: string;
  scope: string;
  expiresAt: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface AiCommandIdempotencyRow {
  idempotency_key: string;
  scope: string;
  expires_at: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

function mapRecord(
  row: AiCommandIdempotencyRow,
): AiCommandIdempotencyRecord {
  return {
    idempotencyKey: row.idempotency_key,
    scope: row.scope,
    expiresAt: row.expires_at,
    metadata: row.metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function resolveScope(scope: string | undefined): string {
  return scope ?? "default";
}

export async function upsertAiCommandIdempotencyRecord(input: {
  idempotencyKey: string;
  scope?: string;
  expiresAt: string;
  metadata?: Record<string, unknown>;
}) {
  const sql = getSql();
  const scope = resolveScope(input.scope);
  const [row] = await sql<AiCommandIdempotencyRow[]>`
    insert into public.ai_command_idempotency_keys (
      idempotency_key,
      scope,
      expires_at,
      metadata
    )
    values (
      ${input.idempotencyKey},
      ${scope},
      ${input.expiresAt},
      ${JSON.stringify(input.metadata ?? {})}::jsonb
    )
    on conflict (scope, idempotency_key)
    do update set
      expires_at = excluded.expires_at,
      metadata = excluded.metadata,
      updated_at = now()
    returning
      idempotency_key,
      scope,
      expires_at,
      metadata,
      created_at,
      updated_at
  `;

  if (!row) {
    throw new Error("Failed to upsert ai command idempotency record");
  }

  return mapRecord(row);
}

export async function deleteAiCommandIdempotencyRecord(input: {
  idempotencyKey: string;
  scope?: string;
}) {
  const sql = getSql();
  const scope = resolveScope(input.scope);
  const rows = await sql<AiCommandIdempotencyRow[]>`
    delete from public.ai_command_idempotency_keys
    where scope = ${scope}
      and idempotency_key = ${input.idempotencyKey}
    returning
      idempotency_key,
      scope,
      expires_at,
      metadata,
      created_at,
      updated_at
  `;

  return rows[0] ? mapRecord(rows[0]) : null;
}

export async function listActiveAiCommandIdempotencyRecords(input?: {
  scope?: string;
  now?: string;
  limit?: number;
}) {
  const sql = getSql();
  const rows = await sql<AiCommandIdempotencyRow[]>`
    select
      idempotency_key,
      scope,
      expires_at,
      metadata,
      created_at,
      updated_at
    from public.ai_command_idempotency_keys
    where expires_at > ${input?.now ?? new Date().toISOString()}
      and (${input?.scope ?? null}::text is null or scope = ${input?.scope ?? null})
    order by expires_at asc
    limit ${input?.limit ?? 1000}
  `;

  return rows.map(mapRecord);
}

export async function purgeExpiredAiCommandIdempotencyRecords(input?: {
  scope?: string;
  now?: string;
}) {
  const sql = getSql();
  const rows = await sql<AiCommandIdempotencyRow[]>`
    delete from public.ai_command_idempotency_keys
    where expires_at <= ${input?.now ?? new Date().toISOString()}
      and (${input?.scope ?? null}::text is null or scope = ${input?.scope ?? null})
    returning
      idempotency_key,
      scope,
      expires_at,
      metadata,
      created_at,
      updated_at
  `;

  return rows.map(mapRecord);
}
