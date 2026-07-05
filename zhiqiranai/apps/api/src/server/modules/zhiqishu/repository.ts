import { getSql } from "@zhiqiran/db/client";

import type { ZhiqishuSessionListItem } from "#/lib/contracts/zhiqishu";
import { hasDatabaseConfig } from "#/server/core/env";

interface SessionRow {
  id: string;
  title: string;
  mode: ZhiqishuSessionListItem["mode"];
  status: string;
  latest_question: string | null;
  created_at: string;
  updated_at: string;
}

export async function listZhiqishuSessions(userId: string) {
  if (!hasDatabaseConfig()) {
    return [] satisfies ZhiqishuSessionListItem[];
  }

  const sql = getSql();
  const rows = await sql<SessionRow[]>`
    select
      id,
      title,
      mode,
      status,
      latest_question,
      created_at,
      updated_at
    from public.zhiqishu_sessions
    where user_id = ${userId}
    order by updated_at desc
    limit 20
  `;

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    mode: row.mode,
    status: row.status,
    latestQuestion: row.latest_question,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
