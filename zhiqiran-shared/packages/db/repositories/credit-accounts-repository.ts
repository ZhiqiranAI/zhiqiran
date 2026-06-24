import "server-only";

import type { CreditAccountRecord } from "@zhiqiran/types/credits";
import { getSql } from "../client";

interface CreditAccountRow {
  id: string;
  user_id: string;
  balance: number;
  total_earned: number;
  total_spent: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

function mapCreditAccount(row: CreditAccountRow): CreditAccountRecord {
  return {
    id: row.id,
    userId: row.user_id,
    balance: row.balance,
    totalEarned: row.total_earned,
    totalSpent: row.total_spent,
    metadata: row.metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCreditAccount(input: { userId: string }) {
  const sql = getSql();
  const [row] = await sql<CreditAccountRow[]>`
    select
      id,
      user_id,
      balance,
      total_earned,
      total_spent,
      metadata,
      created_at,
      updated_at
    from public.credit_accounts
    where user_id = ${input.userId}
    limit 1
  `;

  return row ? mapCreditAccount(row) : null;
}

export async function ensureCreditAccount(input: {
  userId: string;
  metadata?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<CreditAccountRow[]>`
    insert into public.credit_accounts (
      user_id,
      metadata
    )
    values (
      ${input.userId},
      ${JSON.stringify(input.metadata ?? {})}::jsonb
    )
    on conflict (user_id) do update
    set metadata = coalesce(public.credit_accounts.metadata, '{}'::jsonb) || excluded.metadata
    returning
      id,
      user_id,
      balance,
      total_earned,
      total_spent,
      metadata,
      created_at,
      updated_at
  `;

  return mapCreditAccount(row);
}

export async function applyCreditDelta(input: {
  userId: string;
  delta: number;
  metadataPatch?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<CreditAccountRow[]>`
    insert into public.credit_accounts (
      user_id,
      balance,
      total_earned,
      total_spent,
      metadata
    )
    values (
      ${input.userId},
      ${input.delta},
      ${input.delta > 0 ? input.delta : 0},
      ${input.delta < 0 ? Math.abs(input.delta) : 0},
      ${JSON.stringify(input.metadataPatch ?? {})}::jsonb
    )
    on conflict (user_id) do update
    set
      balance = public.credit_accounts.balance + ${input.delta},
      total_earned = public.credit_accounts.total_earned + ${input.delta > 0 ? input.delta : 0},
      total_spent = public.credit_accounts.total_spent + ${input.delta < 0 ? Math.abs(input.delta) : 0},
      metadata = coalesce(public.credit_accounts.metadata, '{}'::jsonb) || ${JSON.stringify(input.metadataPatch ?? {})}::jsonb,
      updated_at = now()
    returning
      id,
      user_id,
      balance,
      total_earned,
      total_spent,
      metadata,
      created_at,
      updated_at
  `;

  return mapCreditAccount(row);
}
