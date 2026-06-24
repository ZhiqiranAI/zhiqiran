import "server-only";

import { getSql } from "../client";

export interface BackgroundJobRecord {
  id: string;
  bizModule: string;
  queueName: string;
  jobType: string;
  ownerType: string | null;
  ownerId: string | null;
  ownerUserId: string | null;
  status: string;
  priority: number;
  payload: Record<string, unknown>;
  result: Record<string, unknown>;
  errorMessage: string | null;
  scheduledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface BackgroundJobRow {
  id: string;
  biz_module: string;
  queue_name: string;
  job_type: string;
  owner_type: string | null;
  owner_id: string | null;
  owner_user_id: string | null;
  status: string;
  priority: number;
  payload: Record<string, unknown>;
  result: Record<string, unknown>;
  error_message: string | null;
  scheduled_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapBackgroundJob(row: BackgroundJobRow): BackgroundJobRecord {
  return {
    id: row.id,
    bizModule: row.biz_module,
    queueName: row.queue_name,
    jobType: row.job_type,
    ownerType: row.owner_type,
    ownerId: row.owner_id,
    ownerUserId: row.owner_user_id,
    status: row.status,
    priority: row.priority,
    payload: row.payload,
    result: row.result,
    errorMessage: row.error_message,
    scheduledAt: row.scheduled_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createBackgroundJob(input: {
  bizModule: string;
  queueName: string;
  jobType: string;
  ownerType?: string | null;
  ownerId?: string | null;
  ownerUserId?: string | null;
  priority?: number;
  payload?: Record<string, unknown>;
  scheduledAt?: string | null;
}) {
  const sql = getSql();
  const [row] = await sql<BackgroundJobRow[]>`
    insert into public.background_jobs (
      biz_module,
      queue_name,
      job_type,
      owner_type,
      owner_id,
      owner_user_id,
      priority,
      payload,
      scheduled_at
    )
    values (
      ${input.bizModule},
      ${input.queueName},
      ${input.jobType},
      ${input.ownerType ?? null},
      ${input.ownerId ?? null},
      ${input.ownerUserId ?? null},
      ${input.priority ?? 100},
      ${JSON.stringify(input.payload ?? {})}::jsonb,
      ${input.scheduledAt ?? null}
    )
    returning
      id,
      biz_module,
      queue_name,
      job_type,
      owner_type,
      owner_id,
      owner_user_id,
      status,
      priority,
      payload,
      result,
      error_message,
      scheduled_at,
      started_at,
      finished_at,
      created_at,
      updated_at
  `;

  return mapBackgroundJob(row);
}

export async function claimBackgroundJob(input: { jobId: string }) {
  const sql = getSql();
  const [row] = await sql<BackgroundJobRow[]>`
    update public.background_jobs
    set
      status = 'running',
      started_at = now(),
      updated_at = now()
    where id = ${input.jobId}
    returning
      id,
      biz_module,
      queue_name,
      job_type,
      owner_type,
      owner_id,
      owner_user_id,
      status,
      priority,
      payload,
      result,
      error_message,
      scheduled_at,
      started_at,
      finished_at,
      created_at,
      updated_at
  `;

  return row ? mapBackgroundJob(row) : null;
}

export async function completeBackgroundJob(input: {
  jobId: string;
  result?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<BackgroundJobRow[]>`
    update public.background_jobs
    set
      status = 'completed',
      result = ${JSON.stringify(input.result ?? {})}::jsonb,
      error_message = null,
      finished_at = now(),
      updated_at = now()
    where id = ${input.jobId}
    returning
      id,
      biz_module,
      queue_name,
      job_type,
      owner_type,
      owner_id,
      owner_user_id,
      status,
      priority,
      payload,
      result,
      error_message,
      scheduled_at,
      started_at,
      finished_at,
      created_at,
      updated_at
  `;

  return row ? mapBackgroundJob(row) : null;
}

export async function failBackgroundJob(input: {
  jobId: string;
  errorMessage: string;
}) {
  const sql = getSql();
  const [row] = await sql<BackgroundJobRow[]>`
    update public.background_jobs
    set
      status = 'failed',
      error_message = ${input.errorMessage},
      finished_at = now(),
      updated_at = now()
    where id = ${input.jobId}
    returning
      id,
      biz_module,
      queue_name,
      job_type,
      owner_type,
      owner_id,
      owner_user_id,
      status,
      priority,
      payload,
      result,
      error_message,
      scheduled_at,
      started_at,
      finished_at,
      created_at,
      updated_at
  `;

  return row ? mapBackgroundJob(row) : null;
}
