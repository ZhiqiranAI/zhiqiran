import "server-only";

import type { ResourceAttachmentRecord } from "@zhiqiran/types/file-assets";
import {
  createAuditStamp,
  getSql,
  resolveActorUserId,
  shouldBypassOwnership,
  type RepositoryAccessContext,
} from "../client";

interface ResourceAttachmentRow {
  id: string;
  biz_module: string;
  owner_type: string;
  owner_id: string;
  file_asset_id: string;
  role: string;
  sort_index: number;
  metadata: Record<string, unknown>;
  created_by_user_id: string | null;
  created_at: string;
}

function mapResourceAttachment(row: ResourceAttachmentRow): ResourceAttachmentRecord {
  return {
    id: row.id,
    bizModule: row.biz_module,
    ownerType: row.owner_type,
    ownerId: row.owner_id,
    fileAssetId: row.file_asset_id,
    role: row.role,
    sortIndex: row.sort_index,
    metadata: row.metadata,
    createdByUserId: row.created_by_user_id,
    createdAt: row.created_at,
  };
}

export async function attachResourceFile(input: {
  bizModule: string;
  ownerType: string;
  ownerId: string;
  fileAssetId: string;
  role?: string;
  sortIndex?: number;
  metadata?: Record<string, unknown>;
  createdByUserId?: string | null;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actorUserId = resolveActorUserId(input.access);
  const createdByUserId = input.createdByUserId ?? actorUserId ?? null;

  if (
    !shouldBypassOwnership(input.access) &&
    input.createdByUserId &&
    actorUserId &&
    input.createdByUserId !== actorUserId
  ) {
    throw new Error("非管理员上下文不得为其它用户挂载共享资源。");
  }

  const metadata = {
    ...(input.metadata ?? {}),
    audit: createAuditStamp(input.access),
  };
  const [row] = await sql<ResourceAttachmentRow[]>`
    insert into public.resource_attachments (
      biz_module,
      owner_type,
      owner_id,
      file_asset_id,
      role,
      sort_index,
      metadata,
      created_by_user_id
    )
    values (
      ${input.bizModule},
      ${input.ownerType},
      ${input.ownerId},
      ${input.fileAssetId},
      ${input.role ?? "primary"},
      ${input.sortIndex ?? 0},
      ${JSON.stringify(metadata)}::jsonb,
      ${createdByUserId}
    )
    on conflict (biz_module, owner_type, owner_id, file_asset_id, role, sort_index)
    do update
    set
      metadata = excluded.metadata,
      created_by_user_id = coalesce(excluded.created_by_user_id, public.resource_attachments.created_by_user_id)
    returning
      id,
      biz_module,
      owner_type,
      owner_id,
      file_asset_id,
      role,
      sort_index,
      metadata,
      created_by_user_id,
      created_at
  `;

  return mapResourceAttachment(row);
}

export async function listResourceAttachments(input: {
  bizModule: string;
  ownerType: string;
  ownerId: string;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actingUserId = input.access?.actingUserId ?? null;
  const rows = await sql<ResourceAttachmentRow[]>`
    select
      id,
      biz_module,
      owner_type,
      owner_id,
      file_asset_id,
      role,
      sort_index,
      metadata,
      created_by_user_id,
      created_at
    from public.resource_attachments
    where biz_module = ${input.bizModule}
      and owner_type = ${input.ownerType}
      and owner_id = ${input.ownerId}
      and (${shouldBypassOwnership(input.access) ? null : actingUserId}::uuid is null or created_by_user_id = ${actingUserId})
    order by sort_index asc, created_at asc
  `;

  return rows.map(mapResourceAttachment);
}

export async function detachResourceFile(input: {
  attachmentId?: string;
  bizModule?: string;
  ownerType?: string;
  ownerId?: string;
  fileAssetId?: string;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actingUserId = input.access?.actingUserId ?? null;

  if (input.attachmentId) {
    const [row] = await sql<ResourceAttachmentRow[]>`
      delete from public.resource_attachments
      where id = ${input.attachmentId}
        and (${shouldBypassOwnership(input.access) ? null : actingUserId}::uuid is null or created_by_user_id = ${actingUserId})
      returning
        id,
        biz_module,
        owner_type,
        owner_id,
        file_asset_id,
        role,
        sort_index,
        metadata,
        created_by_user_id,
        created_at
    `;

    return row ? mapResourceAttachment(row) : null;
  }

  if (!input.bizModule || !input.ownerType || !input.ownerId || !input.fileAssetId) {
    throw new Error("detachResourceFile 缺少必要定位参数。");
  }

  const [row] = await sql<ResourceAttachmentRow[]>`
    delete from public.resource_attachments
    where biz_module = ${input.bizModule}
      and owner_type = ${input.ownerType}
      and owner_id = ${input.ownerId}
      and file_asset_id = ${input.fileAssetId}
      and (${shouldBypassOwnership(input.access) ? null : actingUserId}::uuid is null or created_by_user_id = ${actingUserId})
    returning
      id,
      biz_module,
      owner_type,
      owner_id,
      file_asset_id,
      role,
      sort_index,
      metadata,
      created_by_user_id,
      created_at
  `;

  return row ? mapResourceAttachment(row) : null;
}
