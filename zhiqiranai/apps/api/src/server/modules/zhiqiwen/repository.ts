import { getSql } from "@zhiqiran/db/client";

import type { ZhiqiwenSessionListItem } from "#/lib/contracts/zhiqiwen";
import { hasDatabaseConfig } from "#/server/core/env";

interface SessionRow {
  id: string;
  title: string;
  task_type: ZhiqiwenSessionListItem["taskType"];
  status: string;
  latest_question: string | null;
  created_at: string;
  updated_at: string;
}

export async function listZhiqiwenSessions(userId: string) {
  if (!hasDatabaseConfig()) {
    return [] satisfies ZhiqiwenSessionListItem[];
  }

  const sql = getSql();
  const rows = await sql<SessionRow[]>`
    select
      id,
      title,
      task_type,
      status,
      latest_question,
      created_at,
      updated_at
    from public.zhiqiwen_sessions
    where user_id = ${userId}
    order by updated_at desc
    limit 20
  `;

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    taskType: row.task_type,
    status: row.status,
    latestQuestion: row.latest_question,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
