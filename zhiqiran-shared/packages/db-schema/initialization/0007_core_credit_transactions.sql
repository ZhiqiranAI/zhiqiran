create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.credit_accounts(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  direction text not null,
  amount bigint not null,
  biz_module text not null,
  reference_type text,
  reference_id uuid,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
