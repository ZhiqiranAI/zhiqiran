import "server-only";

import type { FileAssetRecord } from "@zhiqiran/types/file-assets";
import {
  createAuditStamp,
  getSql,
  resolveActorUserId,
  shouldBypassOwnership,
  type RepositoryAccessContext,
} from "../client";

interface FileAssetRow {
  id: string;
  sha256: string;
  storage_path: string;
  original_filename: string;
  mime_type: string | null;
  file_ext: string | null;
  file_size: number;
  storage_provider: string;
  parse_status: string;
  metadata: Record<string, unknown>;
  created_by_user_id: string | null;
  created_at: string;
}

function mapFileAsset(row: FileAssetRow): FileAssetRecord {
  return {
    id: row.id,
    sha256: row.sha256,
    storagePath: row.storage_path,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    fileExt: row.file_ext,
    fileSize: row.file_size,
    storageProvider: row.storage_provider,
    parseStatus: row.parse_status,
    metadata: row.metadata,
    createdByUserId: row.created_by_user_id,
    createdAt: row.created_at,
  };
}

export async function getFileAssetById(input: {
  assetId: string;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const access = input.access;
  const actingUserId = access?.actingUserId ?? null;
  const [row] = await sql<FileAssetRow[]>`
    select
      id,
      sha256,
      storage_path,
      original_filename,
      mime_type,
      file_ext,
      file_size,
      storage_provider,
      parse_status,
      metadata,
      created_by_user_id,
      created_at
    from public.file_assets
    where id = ${input.assetId}
      and (${shouldBypassOwnership(access) ? null : actingUserId}::uuid is null or created_by_user_id = ${actingUserId})
    limit 1
  `;

  return row ? mapFileAsset(row) : null;
}

export async function getFileAssetBySha256(input: {
  sha256: string;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const access = input.access;
  const actingUserId = access?.actingUserId ?? null;
  const [row] = await sql<FileAssetRow[]>`
    select
      id,
      sha256,
      storage_path,
      original_filename,
      mime_type,
      file_ext,
      file_size,
      storage_provider,
      parse_status,
      metadata,
      created_by_user_id,
      created_at
    from public.file_assets
    where sha256 = ${input.sha256}
      and (${shouldBypassOwnership(access) ? null : actingUserId}::uuid is null or created_by_user_id = ${actingUserId})
    limit 1
  `;

  return row ? mapFileAsset(row) : null;
}

export async function createFileAsset(input: {
  sha256: string;
  storagePath: string;
  originalFilename: string;
  mimeType?: string | null;
  fileExt?: string | null;
  fileSize: number;
  storageProvider?: string;
  parseStatus?: string;
  metadata?: Record<string, unknown>;
  createdByUserId?: string | null;
  access?: RepositoryAccessContext;
}) {
  const sql = getSql();
  const actorUserId = resolveActorUserId(input.access);

  if (
    !shouldBypassOwnership(input.access) &&
    input.createdByUserId &&
    actorUserId &&
    input.createdByUserId !== actorUserId
  ) {
    throw new Error("非管理员上下文不得为其它用户写入共享文件资产。");
  }

  const metadata = {
    ...(input.metadata ?? {}),
    audit: createAuditStamp(input.access),
  };
  const createdByUserId = input.createdByUserId ?? actorUserId ?? null;
  const [row] = await sql<FileAssetRow[]>`
    insert into public.file_assets (
      sha256,
      storage_path,
      original_filename,
      mime_type,
      file_ext,
      file_size,
      storage_provider,
      parse_status,
      metadata,
      created_by_user_id
    )
    values (
      ${input.sha256},
      ${input.storagePath},
      ${input.originalFilename},
      ${input.mimeType ?? null},
      ${input.fileExt ?? null},
      ${input.fileSize},
      ${input.storageProvider ?? "cloudbase"},
      ${input.parseStatus ?? "pending"},
      ${JSON.stringify(metadata)}::jsonb,
      ${createdByUserId}
    )
    on conflict (sha256) do update
    set
      storage_path = excluded.storage_path,
      original_filename = excluded.original_filename,
      mime_type = excluded.mime_type,
      file_ext = excluded.file_ext,
      file_size = excluded.file_size,
      storage_provider = excluded.storage_provider,
      parse_status = excluded.parse_status,
      metadata = excluded.metadata,
      created_by_user_id = coalesce(excluded.created_by_user_id, public.file_assets.created_by_user_id)
    returning
      id,
      sha256,
      storage_path,
      original_filename,
      mime_type,
      file_ext,
      file_size,
      storage_provider,
      parse_status,
      metadata,
      created_by_user_id,
      created_at
  `;

  return mapFileAsset(row);
}

export async function listFileAssetsByIds(input: {
  assetIds: string[];
  access?: RepositoryAccessContext;
}) {
  if (input.assetIds.length === 0) {
    return [];
  }

  const sql = getSql();
  const access = input.access;
  const actingUserId = access?.actingUserId ?? null;
  const rows = await sql<FileAssetRow[]>`
    select
      id,
      sha256,
      storage_path,
      original_filename,
      mime_type,
      file_ext,
      file_size,
      storage_provider,
      parse_status,
      metadata,
      created_by_user_id,
      created_at
    from public.file_assets
    where id = any(${input.assetIds}::uuid[])
      and (${shouldBypassOwnership(access) ? null : actingUserId}::uuid is null or created_by_user_id = ${actingUserId})
    order by created_at desc
  `;

  return rows.map(mapFileAsset);
}
