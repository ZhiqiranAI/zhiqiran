import "server-only";

import type { CreditTransactionRecord } from "@zhiqiran/types/credits";
import { getSql } from "../client";

interface CreditTransactionRow {
  id: string;
  account_id: string;
  user_id: string;
  direction: string;
  amount: number;
  biz_module: string;
  reference_type: string | null;
  reference_id: string | null;
  reason: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

function mapCreditTransaction(row: CreditTransactionRow): CreditTransactionRecord {
  return {
    id: row.id,
    accountId: row.account_id,
    userId: row.user_id,
    direction: row.direction,
    amount: row.amount,
    bizModule: row.biz_module,
    referenceType: row.reference_type,
    referenceId: row.reference_id,
    reason: row.reason,
    metadata: row.metadata,
    createdAt: row.created_at,
  };
}

export async function createCreditTransaction(input: {
  accountId: string;
  userId: string;
  direction: string;
  amount: number;
  bizModule: string;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string;
  metadata?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<CreditTransactionRow[]>`
    insert into public.credit_transactions (
      account_id,
      user_id,
      direction,
      amount,
      biz_module,
      reference_type,
      reference_id,
      reason,
      metadata
    )
    values (
      ${input.accountId},
      ${input.userId},
      ${input.direction},
      ${input.amount},
      ${input.bizModule},
      ${input.referenceType ?? null},
      ${input.referenceId ?? null},
      ${input.reason ?? ""},
      ${JSON.stringify(input.metadata ?? {})}::jsonb
    )
    returning
      id,
      account_id,
      user_id,
      direction,
      amount,
      biz_module,
      reference_type,
      reference_id,
      reason,
      metadata,
      created_at
  `;

  return mapCreditTransaction(row);
}

export async function listCreditTransactions(input: {
  userId: string;
  limit?: number;
}) {
  const sql = getSql();
  const rows = await sql<CreditTransactionRow[]>`
    select
      id,
      account_id,
      user_id,
      direction,
      amount,
      biz_module,
      reference_type,
      reference_id,
      reason,
      metadata,
      created_at
    from public.credit_transactions
    where user_id = ${input.userId}
    order by created_at desc
    limit ${input.limit ?? 20}
  `;

  return rows.map(mapCreditTransaction);
}
