import "server-only";

import type { ExportProductRecord } from "@zhiqiran/types/export-products";
import {
  createAuditStamp,
  getSql,
  resolveActorUserId,
  shouldBypassOwnership,
  type RepositoryAccessContext,
} from "../client";
import { buildEdgeOneAssetUrl, buildSharePageUrl } from "@zhiqiran/cloudbase/edgeone";

interface ExportProductRow {
  id: string;
  biz_module: string;
  owner_type: string;
  owner_id: string | null;
  owner_user_id: string | null;
  project_id: string | null;
  type: string;
  subtype: string | null;
  title: string;
  content: string | null;
  options: Record<string, unknown>;
  metadata: Record<string, unknown>;
  format: string | null;
  file_url: string | null;
  created_at: string;
}

function mapExportProduct(row: ExportProductRow): ExportProductRecord {
  return {
    id: row.id,
    bizModule: row.biz_module,
    ownerType: row.owner_type,
    ownerId: row.owner_id,
    ownerUserId: row.owner_user_id,
    projectId: row.project_id,
    type: row.type,
    subtype: row.subtype,
    title: row.title,
    content: row.content,
    options: row.options,
    metadata: row.metadata,
    format: row.format,
    fileUrl: row.file_url,
    createdAt: row.created_at,
  };
}

export async function createExportProduct(input: {
  bizModule?: string;
  ownerType?: string;
  ownerId?: string | null;
  ownerUserId?: string | null;
  projectId?: string | null;
  type: string;
  subtype?: string | null;
  title: string;
  content?: string | null;
  options?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  format?: string | null;
  fileUrl?: string | null;
  storagePath?: string | null;
  shareCode?: string | null;
  shareSite?: "notebook" | "zhiqishu";
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actorUserId = resolveActorUserId(input.access);

  if (
    !shouldBypassOwnership(input.access) &&
    input.ownerUserId &&
    actorUserId &&
    input.ownerUserId !== actorUserId
  ) {
    throw new Error("非管理员上下文不得为其它用户写入导出产物。");
  }

  const fileUrl =
    input.fileUrl ??
    (() => {
      if (!input.storagePath) {
        return null;
      }

      try {
        return buildEdgeOneAssetUrl({
          storagePath: input.storagePath,
        });
      } catch {
        return null;
      }
    })();

  const metadata = {
    ...(input.metadata ?? {}),
    ...(input.storagePath ? { storagePath: input.storagePath } : {}),
    ...(input.shareCode && input.shareSite
      ? {
          sharePageUrl: buildSharePageUrl({
            shareCode: input.shareCode,
            site: input.shareSite,
          }),
        }
      : {}),
    audit: createAuditStamp(input.access),
  };
  const [row] = await sql<ExportProductRow[]>`
    insert into public.export_products (
      biz_module,
      owner_type,
      owner_id,
      owner_user_id,
      project_id,
      type,
      subtype,
      title,
      content,
      options,
      metadata,
      format,
      file_url
    )
    values (
      ${input.bizModule ?? "readabook"},
      ${input.ownerType ?? "project"},
      ${input.ownerId ?? null},
      ${input.ownerUserId ?? null},
      ${input.projectId ?? null},
      ${input.type},
      ${input.subtype ?? null},
      ${input.title},
      ${input.content ?? null},
      ${JSON.stringify(input.options ?? {})}::jsonb,
      ${JSON.stringify(metadata)}::jsonb,
      ${input.format ?? null},
      ${fileUrl}
    )
    returning
      id,
      biz_module,
      owner_type,
      owner_id,
      owner_user_id,
      project_id,
      type,
      subtype,
      title,
      content,
      options,
      metadata,
      format,
      file_url,
      created_at
  `;

  return mapExportProduct(row);
}

export async function listExportProducts(input: {
  bizModule: string;
  ownerType: string;
  ownerId?: string | null;
  ownerUserId?: string | null;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actingUserId = input.access?.actingUserId ?? null;
  const rows = await sql<ExportProductRow[]>`
    select
      id,
      biz_module,
      owner_type,
      owner_id,
      owner_user_id,
      project_id,
      type,
      subtype,
      title,
      content,
      options,
      metadata,
      format,
      file_url,
      created_at
    from public.export_products
    where biz_module = ${input.bizModule}
      and owner_type = ${input.ownerType}
      and (${input.ownerId ?? null}::uuid is null or owner_id = ${input.ownerId ?? null})
      and (${input.ownerUserId ?? null}::uuid is null or owner_user_id = ${input.ownerUserId ?? null})
      and (${shouldBypassOwnership(input.access) ? null : actingUserId}::uuid is null or owner_user_id = ${actingUserId})
    order by created_at desc
  `;

  return rows.map(mapExportProduct);
}

export async function getExportProductById(input: {
  exportProductId: string;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actingUserId = input.access?.actingUserId ?? null;
  const [row] = await sql<ExportProductRow[]>`
    select
      id,
      biz_module,
      owner_type,
      owner_id,
      owner_user_id,
      project_id,
      type,
      subtype,
      title,
      content,
      options,
      metadata,
      format,
      file_url,
      created_at
    from public.export_products
    where id = ${input.exportProductId}
      and (${shouldBypassOwnership(input.access) ? null : actingUserId}::uuid is null or owner_user_id = ${actingUserId})
    limit 1
  `;

  return row ? mapExportProduct(row) : null;
}
