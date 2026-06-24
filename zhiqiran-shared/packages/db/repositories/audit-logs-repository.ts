import "server-only";

import { getSql } from "../client";

export interface AuditLogRecord {
  id: string;
  bizModule: string;
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  severity: "info" | "warn" | "error";
  payload: Record<string, unknown>;
  createdAt: string;
}

interface AuditLogRow {
  id: string;
  biz_module: string;
  actor_user_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  severity: "info" | "warn" | "error";
  payload: Record<string, unknown>;
  created_at: string;
}

function mapAuditLog(row: AuditLogRow): AuditLogRecord {
  return {
    id: row.id,
    bizModule: row.biz_module,
    actorUserId: row.actor_user_id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    severity: row.severity,
    payload: row.payload,
    createdAt: row.created_at,
  };
}

export async function writeAuditLog(input: {
  bizModule: string;
  actorUserId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  severity?: "info" | "warn" | "error";
  payload?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<AuditLogRow[]>`
    insert into public.audit_logs (
      biz_module,
      actor_user_id,
      action,
      target_type,
      target_id,
      severity,
      payload
    )
    values (
      ${input.bizModule},
      ${input.actorUserId ?? null},
      ${input.action},
      ${input.targetType},
      ${input.targetId ?? null},
      ${input.severity ?? "info"},
      ${JSON.stringify(input.payload ?? {})}::jsonb
    )
    returning
      id,
      biz_module,
      actor_user_id,
      action,
      target_type,
      target_id,
      severity,
      payload,
      created_at
  `;

  if (!row) {
    throw new Error("Failed to write audit log");
  }

  return mapAuditLog(row);
}

export async function listAuditLogs(input: {
  bizModule: string;
  targetType?: string;
  targetId?: string | null;
  limit?: number;
}) {
  const sql = getSql();
  const rows = await sql<AuditLogRow[]>`
    select
      id,
      biz_module,
      actor_user_id,
      action,
      target_type,
      target_id,
      severity,
      payload,
      created_at
    from public.audit_logs
    where biz_module = ${input.bizModule}
      and (${input.targetType ?? null}::text is null or target_type = ${input.targetType ?? null})
      and (${input.targetId ?? null}::uuid is null or target_id = ${input.targetId ?? null})
    order by created_at desc
    limit ${input.limit ?? 20}
  `;

  return rows.map(mapAuditLog);
}
